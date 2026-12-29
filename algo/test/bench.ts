// Synthetic calibration bench (0.4.0). Positives: every golden case with a known answer (top rule + lesion side), plus
// seeded perturbations that mimic real exams — partial examination (abnormal and normal findings dropped), one unrelated
// abnormal finding added, and the mirror image. Negatives: exams where the right answer is «no lo sé» (fixtures/undetermined
// and single non-localizing findings from the battery). Synthetic ≠ clinical: this measures internal consistency of the
// confidence, not real-world accuracy.
import { readdirSync } from "node:fs";
import { localize } from "../src/index.ts";
import { normalize } from "../src/normalize.ts";
import { LEAVES } from "../src/data/leaves.ts";
import { CASES, EXPECTED_TOP, REGISTRY, ROOT, goldenOf, load } from "./helpers.ts";

export interface Item { id: string; exam: any; truth?: { rule: string; side: string }; kind: "full" | "drop" | "noise" | "mirror" | "negative" }

/** Deterministic PRNG (mulberry32). */
export const rng = (seed: number) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const del = (o: any, ptr: string) => {
  const ks = ptr.split("/").slice(1); let c = o;
  for (const k of ks.slice(0, -1)) { c = c?.[k]; if (c === undefined) return; }
  delete c[ks[ks.length - 1]];
};
const set = (o: any, ptr: string, v: unknown) => {
  const ks = ptr.split("/").slice(1); let c = o;
  for (const k of ks.slice(0, -1)) c = c[k] ??= {};
  c[ks[ks.length - 1]] = v;
};
const SWAP: Record<string, string> = { L: "R", R: "L", lateralizes_L: "lateralizes_R", lateralizes_R: "lateralizes_L", lateral_l: "lateral_r", lateral_r: "lateral_l" };
const mirror = (x: any): any => Array.isArray(x) ? x.map(mirror) : x && typeof x === "object"
  ? Object.fromEntries(Object.entries(x).map(([k, v]) => [SWAP[k] ?? k, mirror(v)])) : typeof x === "string" ? SWAP[x] ?? x : x;
const leafPtrs = (e: any): string[] => [...normalize(e).facts.keys()];

/** FNV-1a: per-case seed, so adding a golden never changes the perturbations of the others (0.13.0). */
const hash = (s: string) => { let h = 0x811c9dc5; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193); return h >>> 0; };

export function bench(seed = 7): Item[] {
  let r = rng(seed);
  const out: Item[] = [];
  const pick = <X>(xs: X[]) => xs[Math.floor(r() * xs.length)];
  for (const name of CASES) {
    r = rng(seed ^ hash(name));
    const input = load(`fixtures/${name}.input.json`);
    const truth = { rule: EXPECTED_TOP[name], side: goldenOf(name).top[0].split(" ")[1] }; // golden.json top: "<rules> <side> …"
    out.push({ id: name, exam: input, truth, kind: "full" });
    const abn = normalize(input).abnormal.map((f) => f.pointer), all = leafPtrs(input);
    for (const rate of [0.25, 0.5, 0.75]) for (let k = 0; k < 4; k++) {
      const e = structuredClone(input);
      const drop = all.filter((p) => r() < (abn.includes(p) ? rate : rate / 2));
      const keepOne = abn.filter((p) => !drop.includes(p)).length ? null : pick(abn);
      for (const p of drop) if (p !== keepOne) del(e, p);
      out.push({ id: `${name}~drop${rate}#${k}`, exam: e, truth, kind: "drop" });
    }
    for (let k = 0; k < 3; k++) {
      const e = structuredClone(input);
      const leaf = pick(LEAVES.filter((l) => l.a.length && !all.includes(l.p) && !all.some((p) => p.startsWith(l.p + "/") || l.p.startsWith(p + "/"))));
      set(e, leaf.p, pick(leaf.a as unknown[]));
      out.push({ id: `${name}~noise#${k}`, exam: e, truth, kind: "noise" });
    }
    if (input.mental_status?.language?.aphasia_type === undefined || input.mental_status.language.aphasia_type === "none") {
      const e = mirror(structuredClone(input)); e.meta = input.meta;
      const side = SWAP[truth.side] ?? truth.side;
      out.push({ id: `${name}~mirror`, exam: e, truth: { ...truth, side }, kind: "mirror" });
    }
  }
  r = rng(seed);
  for (const f of readdirSync(ROOT + "fixtures/undetermined").filter((x) => x.endsWith(".input.json")).sort())
    out.push({ id: `und/${f}`, exam: load(`fixtures/undetermined/${f}`), kind: "negative" });
  // single non-localizing findings: battery leaves whose exam fires no specific rule
  const leaves = LEAVES.filter((l) => l.a.length);
  for (let k = 0; k < 120; k++) {
    const l = pick(leaves), e: any = { schema_version: "0.3.0", meta: { exam_id: `neg${k}`, locale: "es", input_methods: ["form"], confirmed_by_user: true, provenance: {} } };
    set(e, l.p, pick(l.a as unknown[]));
    const o = localize(e, { registry: REGISTRY });
    if (o.hypotheses.length && o.hypotheses.every((h: any) => h.specificity === "coarse")) out.push({ id: `neg:${l.p}`, exam: e, kind: "negative" });
  }
  return out;
}

export interface Scored { item: Item; status: string; top?: { rule: string; side: string; c: number }; correct?: boolean }
export const score = (items: Item[]): Scored[] => items.map((item) => {
  const o = localize(item.exam, { registry: REGISTRY });
  const h = o.hypotheses[0];
  const top = h ? { rule: h.rule_ids[0], side: h.side, c: h.confidence } : undefined;
  return { item, status: o.status, top, correct: item.truth ? !!top && top.rule === item.truth.rule && top.side === item.truth.side : undefined };
});
export const ABSTAIN = new Set(["undetermined", "insufficient_data"]);

/** Reliability: 10 bins of top confidence; ECE = Σ |acc − conf| · n_bin / N; Brier = mean (c − correct)². */
export function reliability(s: Scored[]) {
  const pos = s.filter((x) => x.item.truth && x.top);
  const bins = Array.from({ length: 10 }, (_, i) => ({ lo: i / 10, n: 0, conf: 0, acc: 0 }));
  let brier = 0;
  for (const x of pos) {
    const c = x.top!.c, y = x.correct ? 1 : 0, b = bins[Math.min(9, Math.floor(c * 10))];
    b.n++; b.conf += c; b.acc += y; brier += (c - y) ** 2;
  }
  const ece = bins.reduce((a, b) => a + (b.n ? Math.abs(b.acc / b.n - b.conf / b.n) * b.n : 0), 0) / pos.length;
  const neg = s.filter((x) => x.item.kind === "negative");
  const full = s.filter((x) => x.item.kind === "full");
  return {
    n: pos.length, ece, brier: brier / pos.length, accuracy: pos.filter((x) => x.correct).length / pos.length,
    bins: bins.filter((b) => b.n).map((b) => ({ range: `${b.lo.toFixed(1)}–${(b.lo + 0.1).toFixed(1)}`, n: b.n, conf: b.conf / b.n, acc: b.acc / b.n })),
    abstainNeg: neg.filter((x) => ABSTAIN.has(x.status)).length / neg.length, nNeg: neg.length,
    abstainFull: full.filter((x) => ABSTAIN.has(x.status)).length / full.length,
    fullBelowHalf: full.filter((x) => (x.top?.c ?? 0) < 0.5).map((x) => x.item.id),
    // selective prediction: how often it answers (does not abstain) and how often it is right when it answers
    coverage: pos.filter((x) => !ABSTAIN.has(x.status)).length / pos.length,
    answeredAccuracy: pos.filter((x) => !ABSTAIN.has(x.status) && x.correct).length / Math.max(1, pos.filter((x) => !ABSTAIN.has(x.status)).length),
    abstainedWrong: pos.filter((x) => ABSTAIN.has(x.status)).filter((x) => !x.correct).length / Math.max(1, pos.filter((x) => ABSTAIN.has(x.status)).length),
  };
}
