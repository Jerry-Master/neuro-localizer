// Next best exam (0.3.0, PENDING clinical review). For the hypotheses that still compete (and specific rules that nearly
// fired), simulate each relevant finding that was NOT examined (one normal value, one or two abnormal values from
// data/leaves.ts), re-run the engine and rank the findings by the expected gain in localization specificity:
//   U(result) = depth of the confident ladder step (system 1 … structure 4) + expected depth of the ladder chain (0.4.0)
//               + weight of the top specific structure
//   gain = Σ_o w(o)·U(o) − U(now),  w(normal) = ½, abnormal values share ½ (no likelihood model: symmetric on purpose)
// A suggestion must change the conclusion for at least one outcome. Each says what the engine would conclude if the finding
// is normal and if it is abnormal. Deterministic.
import { localize, stripDefaults, type Options } from "./engine.ts";
import { LOCALIZE } from "./rules.ts";
import { CATCH_ALL } from "./rules-coarse.ts";
import { DISCRIMINATORS } from "./discriminators.ts";
import { LEAVES } from "./data/leaves.ts";
import { isArea } from "./sensory.ts";
import { MUSCLES } from "./data/muscles.ts";
import { RADIC_ROOTS } from "./data/roots.ts";
import { get, normalize } from "./normalize.ts";
import type { Cond } from "./dsl.ts";

export interface Outcome { value: unknown; abnormal: boolean; top: { label: string; level: string; side: string; confidence: number } | null; confident: string | null; status: string }
export interface NextExam { pointer: string; gain: number; outcomes: Outcome[] }
export interface NextOptions extends Options { max?: number; maxCandidates?: number }

const DEPTH: Record<string, number> = { system: 1, system_side: 1.5, level: 2, side: 3, region: 3.5, structure: 4 };
/** Localization specificity of one engine result (higher = more specific and more certain). */
export const utility = (o: any): number => {
  if (o.multifocal) return 4 + o.multifocal.confidence;
  const top = (o.hypotheses ?? []).find((h: any) => h.specificity !== "coarse");
  const d = dist(o); const p = top ? d.get(`${top.rule_ids[0]}:${top.side}`) ?? 0 : 0;
  // 0.4.0: with the open-world null term the ladder rarely crosses the 0.7 threshold on sparse exams, so the threshold
  // depth alone is flat; add the expected depth of the best ladder chain (Σ depth increment × step probability).
  let prev = 0, expDepth = 0;
  for (const st of o.summary?.ladder ?? []) { const dd = DEPTH[st.scope] ?? prev; if (dd > prev) { expDepth += (dd - prev) * st.probability; prev = dd; } }
  return (DEPTH[o.summary?.confident?.scope] ?? 0) + expDepth + p;
};
/** Distribution over ranked locations from the ranking key (score + prior), not the capped confidence: coarse-only results
 *  are all capped at 0.5 and would hide any change. Appended coarse fallbacks do not compete with specific hypotheses. */
const dist = (o: any): Map<string, number> => {
  const m = new Map<string, number>();
  if (o.multifocal) { m.set(`MF:${o.multifocal.lesions.map((id: string) => o.hypotheses.find((h: any) => h.id === id)?.rule_ids[0]).join("+")}`, 1); return m; }
  const all = o.hypotheses ?? [];
  const hs = all.some((h: any) => h.specificity !== "coarse") ? all.filter((h: any) => h.specificity !== "coarse") : all;
  if (!hs.length) return m;
  const k = hs.map((h: any) => (h.score ?? 0) + (h.prior ?? 0)); const k0 = Math.max(...k);
  const w = k.map((x: number) => Math.exp(x - k0)); const t = w.reduce((a: number, b: number) => a + b, 0);
  hs.forEach((h: any, i: number) => { const key = `${h.rule_ids[0]}:${h.side}`; m.set(key, (m.get(key) ?? 0) + w[i] / t); });
  return m;
};
const setPtr = (o: any, ptr: string, v: unknown) => {
  const ks = ptr.split("/").slice(1); let c = o;
  for (const k of ks.slice(0, -1)) c = c[k] = c[k] && typeof c[k] === "object" ? c[k] : {};
  c[ks[ks.length - 1]] = structuredClone(v);
};
const condPointers = (c: Cond, out: string[]) => {
  if ("all" in c) c.all.forEach((x) => condPointers(x, out));
  else if ("any" in c) c.any.forEach((x) => condPointers(x, out));
  else if ("atLeast" in c) c.of.forEach((x) => condPointers(x, out));
  else if ("not" in c) condPointers(c.not, out);
  else if ("val" in c) out.push(c.val);
  else if ("fn" in c) for (const it of ((c.args as any)?.items ?? []) as { g: string }[]) out.push(it.g);
};
const globRe = (g: string) => new RegExp("^" + g.split("#")[0].split("/").slice(1).map((s) => (s === "**" ? "(?:/[^/]+)*" : s === "*" ? "/[^/]+" : "/" + s.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))).join("") + "$");

/** Globs (with {S}/{O} bound to both sides) relevant to one rule. Specific clues first. */
function relevant(h: { rule_ids: string[] }, sides: ("L" | "R")[] = ["L", "R"]): { strong: string[]; weak: string[] } {
  const rule = LOCALIZE.find((r) => r.id === h.rule_ids[0]);
  if (!rule) return { strong: [], weak: [] };
  const strong: string[] = [], weak: string[] = [];
  const tpls = [rule.hyp, ...(rule.variants ?? []).map((v) => ({ ...rule.hyp, ...v.set }))];
  for (const t of tpls) {
    for (const s of t.suggest ?? []) strong.push(s.pointer);
    // 0.5.1: a broad contradictor (e.g. MN/NMJ «/sensory/**») would make a whole system a candidate: only specific ones count
    for (const c of t.contradicts) { const ps: string[] = []; condPointers(c.when, ps); strong.push(...ps.filter((x) => !x.endsWith("/**"))); }
    for (const d of t.discriminators ?? []) { const def = DISCRIMINATORS[d.id]; if (def) condPointers(def.when, strong); }
    weak.push(...t.explains);
  }
  condPointers(rule.when, strong);
  if (rule.root) {
    for (const m of MUSCLES) if (m.roots.includes(rule.root)) strong.push(`/motor/groups/${m.id}/{S}`);
    for (const r of RADIC_ROOTS.find((x) => x.root === rule.root)?.reflexes ?? []) strong.push(`/reflexes/deep_tendon/${r}/{S}`);
  }
  const bind = (xs: string[]) => [...new Set(xs.flatMap((g) => g.includes("{ROOT_MUSCLES}") ? [] : sides.map((S) => g.replaceAll("{S}", S).replaceAll("{O}", S === "L" ? "R" : "L"))))];
  // phase 3: a whole-section glob («/sensory/**», e.g. «any objective sensory change» against MN/NMJ) is not a specific clue
  return { strong: bind(strong.filter((g) => !g.endsWith("/**"))), weak: bind(weak) };
}

/** The leading result does not explain this finding, or is contradicted by it (ALG-B-06). */
export const leftOver = (o: any, p: string): boolean => {
  const t = o.hypotheses?.[0];
  return !!t && (o.multifocal ? o.multifocal.unexplained : [...(t.unexplained ?? []), ...(t.contradicting ?? [])]).includes(p);
};
export function nextExams(examIn: any, options: NextOptions = {}): NextExam[] {
  const base: any = localize(examIn, options);
  if (!base.hypotheses?.length || base.status === "insufficient_data") return [];
  const u0 = utility(base);
  if (base.summary?.confident?.scope === "structure" && base.summary.confident.probability >= 0.9) return [];
  const exam = stripDefaults(examIn);
  const prov = { ...(exam?.meta?.provenance ?? {}) };
  // UMN vs LMN on each side with weakness: plantar and tone always help separate central from peripheral
  const sides = new Set<string>(base.hypotheses.map((h: any) => h.side).filter((s: string) => s === "L" || s === "R"));
  const generic = [...sides].flatMap((S) => [`/reflexes/plantar/${S}`, `/reflexes/plantar/${S === "L" ? "R" : "L"}`, `/motor/tone/upper_limb/${S}`, `/motor/tone/lower_limb/${S}`]);
  // ALG-B-06: bilateral and midline hypotheses (cord, cauda, conus, parasagittal) need the same UMN-vs-LMN clues on both legs.
  if (base.hypotheses.some((h: any) => h.specificity !== "coarse" && (h.side === "bilateral" || h.side === "midline")))
    for (const S of ["L", "R"]) generic.push(`/reflexes/plantar/${S}`, `/motor/tone/lower_limb/${S}`);
  const score = new Map<string, number>();
  // phase 3 (NeuroQA F3): a candidate must be REFERENCED by some rule of the differential (trigger, contradiction,
  // discriminator, suggest), not only tolerated by an «explains» glob (that let unrelated cutaneous nerves through).
  const strongG = new Set<string>();
  /** body side {S} a fired rule was bound to: lesion side for ipsilateral templates, the opposite one for contralateral */
  const boundSides = (h: any): ("L" | "R")[] => {
    const r = LOCALIZE.find((x) => x.id === h.rule_ids[0]);
    if (r?.forEach !== "side" || (h.side !== "L" && h.side !== "R")) return ["L", "R"];
    const ls = r.hyp.lesionSide;
    return ls === "ipsi" ? [h.side] : ls === "contra" || ls === "dominant" || ls === "nondominant" ? [h.side === "L" ? "R" : "L"] : ["L", "R"];
  };
  for (const h of base.hypotheses) {
    // phase 3 (NeuroQA F3): the catch-all «level not determinable» explains every finding; its clues would make any leaf
    // (e.g. an unrelated cutaneous nerve) a candidate.
    if (h.rule_ids[0] === CATCH_ALL) continue;
    const { strong, weak } = relevant(h, boundSides(h));
    const w = h.specificity === "coarse" ? 0.5 : 1;
    for (const g of strong) { score.set(g, (score.get(g) ?? 0) + 2 * w); strongG.add(g); }
    for (const g of weak) score.set(g, (score.get(g) ?? 0) + 0.5 * w);
  }
  for (const g of new Set(generic)) { score.set(g, (score.get(g) ?? 0) + 1); strongG.add(g); }
  // near-misses: specific rules that did not fire but would explain a current abnormal finding (what would make them fire?)
  const abnormal = normalize(exam).abnormal.map((f) => f.pointer);
  const fired = new Set(base.hypotheses.map((h: any) => h.rule_ids[0]));
  for (const r of LOCALIZE) {
    if (r.coarse || fired.has(r.id)) continue;
    for (const S of (r.forEach === "side" ? ["L", "R"] : ["L"]) as ("L" | "R")[]) {
      const { strong, weak } = relevant({ rule_ids: [r.id] }, r.forEach === "side" ? [S] : ["L", "R"]);
      if (!weak.some((g) => abnormal.some((p) => globRe(g).test(p)))) continue;
      for (const g of strong) { score.set(g, (score.get(g) ?? 0) + 1); strongG.add(g); }
      for (const g of weak) score.set(g, (score.get(g) ?? 0) + 0.25);
    }
  }
  const res = [...score].map(([g, s]) => ({ re: globRe(g), s }));
  const strongRe = [...strongG].map(globRe);
  const cands = LEAVES.filter((x) => !isArea(x.p) && get(exam, x.p) === undefined && strongRe.some((re) => re.test(x.p)))
    .map((x) => ({ x, s: res.reduce((a, r) => a + (r.re.test(x.p) ? r.s : 0), 0) }))
    .filter((c) => c.s > 0).sort((a, b) => b.s - a.s || (a.x.p < b.x.p ? -1 : 1)).slice(0, options.maxCandidates ?? 48);
  const out: NextExam[] = [];
  for (const { x } of cands) {
    const outcomes: (Outcome & { u: number })[] = [];
    for (const [v, abnormal] of [[x.n, false], ...x.a.map((a) => [a, true])] as [unknown, boolean][]) {
      const e = structuredClone(exam); setPtr(e, x.p, v);
      e.meta = { ...(e.meta ?? {}), provenance: { ...prov, [x.p]: "form" } };
      const o: any = localize(e, options);
      const t = o.hypotheses?.[0];
      // ALG-B-06: a simulated sign that the leading hypothesis cannot explain (or that contradicts it) points somewhere else: it is
      // not information in favour of that hypothesis, so the outcome is worth nothing, however certain the engine sounds.
      const incoherent = abnormal && leftOver(o, x.p);
      outcomes.push({ value: v, abnormal, u: incoherent ? Math.min(u0, utility(o)) : utility(o), status: o.status, confident: o.summary?.confident?.label ?? null,
        top: t ? { label: t.structure.label, level: t.level, side: t.side, confidence: t.confidence } : null });
    }
    const nAbn = outcomes.length - 1;
    const gain = Math.round((outcomes.reduce((acc, o) => acc + (o.abnormal ? 0.5 / nAbn : 0.5) * o.u, 0) - u0) * 100) / 100;
    const tops = new Set(outcomes.map((o) => (o.top ? `${o.top.label}|${o.top.side}` : o.status)));
    if (gain >= 0.15 && tops.size > 1) out.push({ pointer: x.p, gain, outcomes: outcomes.map(({ u: _u, ...rest }) => rest) });
  }
  // diversity: one suggestion per finding family (same test on the other side adds little), and the first pass takes at most
  // one per kind of test (a reflex, a muscle, the plantar, a sensory area) so the doctor gets complementary options
  out.sort((a, b) => b.gain - a.gain || (a.pointer < b.pointer ? -1 : 1));
  const fam = (p: string) => p.replace(/\/(L|R)$/, "").replace(/^\/sensory\/(regions|areas)\/[^/]+\//, "/sensory/$1/*/");
  const kind = (p: string) => p.split("/").slice(0, 3).join("/");
  const max = options.max ?? 3; const seen = new Set<string>(), kinds = new Set<string>(); const pick: NextExam[] = [];
  for (const pass of [0, 1]) for (const n of out) {
    if (pick.length >= max || seen.has(fam(n.pointer)) || (pass === 0 && kinds.has(kind(n.pointer)))) continue;
    seen.add(fam(n.pointer)); kinds.add(kind(n.pointer)); pick.push(n);
  }
  pick.sort((a, b) => b.gain - a.gain || (a.pointer < b.pointer ? -1 : 1));
  return pick;
}
