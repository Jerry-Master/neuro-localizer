// DISCRIMINATE (localization 0.4.1, PENDING clinical review): «evidencia adicional». When the result is uncertain (top-1 not
// ≥ 2× top-2 among the competing hypotheses, coarse-only, or «no lo sé»), list the unexamined findings that best separate the
// competing hypotheses. Computed from the rules themselves (explains / contradicts / discriminators / suggest of each
// competing rule give the candidate findings; the engine's own scorer re-scores those hypotheses on the exam plus one
// hypothetical finding, normal or abnormal). Expected gain = entropy reduction (bits) over the competing set with the two
// outcomes weighted ½ / ½ (no likelihood model: symmetric on purpose, like next.ts). Deterministic. Pure helpers here; the
// re-scoring lives in engine.ts (it needs the scorer closure).
import type { Cond } from "./dsl.ts";
import { LOCALIZE, type LocRule, type HypTemplate } from "./rules.ts";
import { CATCH_ALL } from "./rules-coarse.ts";
import { LEAVES } from "./data/leaves.ts";
import { isArea } from "./sensory.ts";
import { opp, SIDES, get } from "./normalize.ts";
import { SIDE_F, SIDE_LADO, render, type Locale } from "./i18n.ts";
import type { Params } from "./predicates.ts";
import { DISCRIMINATORS } from "./discriminators.ts";
import { MUSCLES } from "./data/muscles.ts";
import { RADIC_ROOTS } from "./data/roots.ts";

export const DISC_MAX = 3;            // suggestions returned
export const DISC_CANDIDATES = 12;    // findings re-scored (cost bound: 2 outcomes × ≤3 hypotheses each)
export const DISC_MIN_GAIN = 0.1;     // bits
export const DISC_COMPETE = 3;        // competing hypotheses considered
export const DISC_REACH = 2 * DISC_COMPETE; // coarse near-misses checked for compatibility (ALG-B-02)

const condPointers = (c: Cond, out: string[]) => {
  if ("all" in c) c.all.forEach((x) => condPointers(x, out));
  else if ("any" in c) c.any.forEach((x) => condPointers(x, out));
  else if ("atLeast" in c) c.of.forEach((x) => condPointers(x, out));
  else if ("not" in c) condPointers(c.not, out);
  else if ("val" in c) out.push(c.val);
  else if ("fn" in c) {
    const a: any = c.args ?? {};
    for (const it of (a.items ?? []) as { g: string }[]) out.push(it.g);
    for (const p of (a.pointers ?? []) as string[]) out.push(p);
    for (const g of [a.group, ...(a.groups ?? []), ...(a.than ?? [])].filter((x) => typeof x === "string")) out.push(`/motor/groups/${g}/{S}`);
    for (const r of [a.reflex, ...(a.reflexes ?? [])].filter((x) => typeof x === "string")) out.push(`/reflexes/deep_tendon/${r}/{S}`);
    for (const r of (a.regions ?? []) as string[]) out.push(`/sensory/regions/*/${r}/{S}`);
  }
};

export interface RuleLike {
  root?: string; when: Cond;
  hyp: { explains: string[]; contradicts: { when: Cond }[]; discriminators?: { id: string }[]; suggest?: { pointer: string }[] };
}
/** Candidate globs for one rule binding (rule, template, bound side): what the rule REFERENCES (trigger 2, contradictions,
 *  discriminators, suggest, root muscles/reflexes 2). The plain explains list is not a clue (it would let any finding the rule
 *  merely tolerates, e.g. a cutaneous nerve, become a «discriminating» exam). */
export function clueGlobs(rule: RuleLike, tpl: RuleLike["hyp"], S: "L" | "R" | undefined): Map<string, number> {
  const strong: string[] = [];
  for (const s of tpl.suggest ?? []) strong.push(s.pointer);
  for (const c of tpl.contradicts) { const ps: string[] = []; condPointers(c.when, ps); strong.push(...ps.filter((x) => !x.endsWith("/**"))); }
  for (const d of tpl.discriminators ?? []) { const def = DISCRIMINATORS[d.id]; if (def) condPointers(def.when, strong); }
  condPointers(rule.when, strong);
  if (rule.root) {
    for (const m of MUSCLES) if (m.roots.includes(rule.root)) strong.push(`/motor/groups/${m.id}/{S}`);
    for (const r of RADIC_ROOTS.find((x) => x.root === rule.root)?.reflexes ?? []) strong.push(`/reflexes/deep_tendon/${r}/{S}`);
  }
  const sides: ("L" | "R")[] = S ? [S] : ["L", "R"];
  const out = new Map<string, number>();
  const add = (g: string, w: number) => {
    if (g.includes("{ROOT_MUSCLES}")) return;
    for (const s of sides) { const b = g.replaceAll("{S}", s).replaceAll("{O}", s === "L" ? "R" : "L"); out.set(b, Math.max(out.get(b) ?? 0, w)); }
  };
  // a whole-section glob («/sensory/**», e.g. «any objective sensory change» against MN/NMJ) is not a specific clue
  strong.filter((g) => !g.endsWith("/**")).forEach((g) => add(g, 2));
  return out;
}
export const globRe = (g: string) => new RegExp("^" + g.split("#")[0].split("/").slice(1).map((s) => (s === "**" ? "(?:/[^/]+)*" : s === "*" ? "/[^/]+" : "/" + s.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))).join("") + "$");

/** Typed exam template for the UI (i18n): never free text. */
export function examTemplate(p: string): { template_id: string; params: Record<string, string> } {
  const k = p.split("/").slice(1);
  const last = k[k.length - 1];
  const side: Record<string, string> = last === "L" || last === "R" ? { side: last } : {};
  const body = side.side ? k.slice(0, -1) : k;
  if (body[0] === "motor" && body[1] === "groups" && body.length === 3) return { template_id: "EXAM.MUSCLE", params: { group: body[2], ...side } };
  if (body[0] === "reflexes" && body[1] === "deep_tendon" && body.length === 3) return { template_id: "EXAM.REFLEX", params: { reflex: body[2], ...side } };
  if (body[0] === "reflexes" && body[1] === "plantar") return { template_id: "EXAM.PLANTAR", params: { ...side } };
  if (body[0] === "sensory" && body[1] === "regions" && body.length === 4) return { template_id: "EXAM.SENSORY_AREA", params: { modality: body[2], area: body[3], ...side } };
  if (body[0] === "cranial_nerves") return { template_id: "EXAM.CRANIAL_NERVE", params: { item: body.slice(1).join("."), ...side } };
  return { template_id: "EXAM.FINDING", params: { section: body[0], item: body.slice(1).join("."), ...side } };
}

/** Short structure label (0.4.1 structure.short_label): the label up to the first «;», without long parenthetical asides
 *  (short ones such as «(III)» stay), capitalized. Deterministic. */
export function shortLabel(label: string): string {
  let s = label, prev = "";
  while (prev !== s) { prev = s; s = s.replace(/\s*\(([^()]{9,})\)/g, ""); }
  s = s.split(/;\s/)[0]; // after the asides: a «;» inside a parenthesis is not a cut
  s = s.replace(/\s{2,}/g, " ").replace(/\s+([,.:])/g, "$1").trim().replace(/[,:]$/, "");
  return s ? s[0].toLocaleUpperCase() + s.slice(1) : label;
}

export const entropy = (keys: number[], temp: number): number => {
  const fin = keys.filter((k) => Number.isFinite(k));
  if (fin.length < 2) return 0;
  const k0 = Math.max(...fin); const w = fin.map((k) => Math.exp((k - k0) / temp)); const t = w.reduce((a, b) => a + b, 0);
  return -w.reduce((a, x) => a + (x / t) * Math.log2(x / t), 0);
};

// ---- the DISCRIMINATE pass (moved out of localize()). The engine passes its scorer as callbacks so this module never
// imports engine.ts. Specific mode: re-score the competing hypotheses on the exam plus one hypothetical finding (normal /
// abnormal); expected_gain = entropy reduction (bits), ½ / ½. Coarse mode: the differential = specific rules that would
// explain the abnormal findings but did not fire (near-misses), ranked by how many of them reference the finding.
type Side = "L" | "R";
type SideCode = Side | "bilateral" | "midline";
interface Fired { h: { rule: LocRule; tpl: HypTemplate; S?: Side; order: number }; c: number; coarse: boolean }
export interface DiscInput {
  kept: Fired[]; nSpecific: number; status: string; multifocal: boolean; approxTop: boolean; abnormal: string[]; exam: any;
  already: Set<string>; locale: Locale; sw: Record<string, string>; key: (h: any) => number; temp: number;
  subSide: (t: string, S?: Side) => string; matches: (globs: string[], p: string) => boolean;
  hypLabel: (h: Fired["h"]) => string;
  /** score function for the exam plus `p = v` (signs re-derived); returns −∞ when the rule no longer fires */
  rescore: (p: string, v: unknown) => (h: Fired["h"]) => number;
  /** score function for a fresh exam holding only the findings `[p, v]` (signs derived); −∞ when the rule does not fire */
  scoreOnly: (set: [string, unknown][]) => (h: Fired["h"]) => number;
}

export const setPtr = (o: any, ptr: string, v: unknown) => {
  const ks = ptr.split("/").slice(1); let c = o;
  for (const k of ks.slice(0, -1)) c = c[k] = c[k] && typeof c[k] === "object" ? c[k] : {};
  c[ks[ks.length - 1]] = structuredClone(v);
};
const uniq = <X>(xs: X[]): X[] => [...new Set(xs)];
const r2 = (x: number) => Math.round(x * 100) / 100;

/** ALG-B-02: is the finding `p = v` compatible with this rule binding? It is when the rule fires on a fresh exam holding
 *  only that finding plus every finding the rule is triggered by or explains set abnormal (those it excludes, under «not»
 *  or in its contradictions, left out). Exam-independent, so cached for the process: one derivation per (rule, side, p, v). */
const COMPAT = new Map<string, boolean>();
function compatible(d: { rule: LocRule; tpl: HypTemplate; S?: Side; order: number }, p: string, v: unknown, scoreOnly: DiscInput["scoreOnly"]): boolean {
  const k = `${d.rule.id}|${d.S ?? ""}|${p}|${JSON.stringify(v)}`;
  let ok = COMPAT.get(k);
  if (ok === undefined) {
    const sub = (gs: string[]) => gs.filter((g) => !g.includes("{ROOT_MUSCLES}") && !g.endsWith("/**")).map((g) => globRe(d.S ? g.replaceAll("{S}", d.S).replaceAll("{O}", opp(d.S)) : g));
    const trig: string[] = [], neg: string[] = [];
    const negs = (c: Cond): void => { if ("all" in c) c.all.forEach(negs); else if ("any" in c) c.any.forEach(negs); else if ("atLeast" in c) c.of.forEach(negs); else if ("not" in c) condPointers(c.not, neg); };
    condPointers(d.rule.when, trig); negs(d.rule.when); for (const c of d.tpl.contradicts) condPointers(c.when, neg);
    const res = sub([...trig, ...d.tpl.explains]), no = sub(neg);
    const set: [string, unknown][] = [[p, v], ...LEAVES.filter((x) => x.p !== p && res.some((re) => re.test(x.p)) && !no.some((re) => re.test(x.p))).map((x): [string, unknown] => [x.p, x.a[0]])];
    COMPAT.set(k, (ok = Number.isFinite(scoreOnly(set)(d))));
  }
  return ok;
}

export function discriminate(i: DiscInput): any[] {
  const { kept, nSpecific, status, multifocal, approxTop, abnormal, exam, already, locale, sw, key, temp, subSide, matches, hypLabel, rescore, scoreOnly } = i;
  const out: any[] = [];
  const ids = kept.map((k, i) => ({ ...k, id: `h${i + 1}` }));
  // equal candidates: the side where the exam already is abnormal goes first, not «L» by alphabet
  const sideHits = (S?: string) => (S ? abnormal.filter((p) => p.endsWith("/" + S)).length : 0);
  const bare = (p: string) => p.replace(/\/(L|R)$/, "");
  const sameTest = (a: string, b: string) => (bare(a) !== bare(b) ? (bare(a) < bare(b) ? -1 : 1) : sideHits(/\/(L|R)$/.exec(b)?.[1]) - sideHits(/\/(L|R)$/.exec(a)?.[1]));
  const comp = ids.filter((k) => !k.coarse && k.h.rule.id !== CATCH_ALL).slice(0, DISC_COMPETE);
  const boundOf = (h: { rule: LocRule; S?: Side }) => (h.rule.forEach !== "side" ? undefined : h.S);
  const specMode = !multifocal && comp.length >= 2 && (comp[0].c < 2 * comp[1].c || status === "undetermined");
  const coarseMode = !multifocal && (!nSpecific || (approxTop && status === "low_confidence")) && abnormal.length > 0;
  if (specMode || coarseMode) {
    // the differential: (rule, template, bound side, hypothesis id if it fired)
    let diff: { rule: LocRule; tpl: HypTemplate; S?: Side; id?: string }[];
    if (specMode) diff = comp.map((k) => ({ rule: k.h.rule, tpl: k.h.tpl, S: boundOf(k.h), id: k.id }));
    // approximate leader: its own differential (fired specific rules) says which unexamined finding would confirm it
    else if (nSpecific) diff = comp.map((k) => ({ rule: k.h.rule, tpl: k.h.tpl, S: boundOf(k.h), id: k.id }));
    else {
      const ab = abnormal;
      const nearMiss: { rule: LocRule; tpl: HypTemplate; S?: Side; n: number; order: number; hit: string[] }[] = [];
      LOCALIZE.forEach((rule, order) => {
        if (rule.coarse) return;
        for (const S of (rule.forEach === "side" ? [...SIDES] : [undefined]) as (Side | undefined)[]) {
          const raw = rule.hyp.explains.filter((g) => !g.includes("{ROOT_MUSCLES}") && g !== "/**");
          // ALG-B-02: a side-free glob («/cranial_nerves/pupils/**») must not tie a finding on one side to this rule bound to the other
          const sided = raw.filter((g) => /\{[SO]\}/.test(g)).map((g) => subSide(g, S));
          const free = raw.filter((g) => !/\{[SO]\}/.test(g));
          const other = (p: string) => S !== undefined && /\/(L|R)$/.test(p) && !p.endsWith("/" + S);
          const hit = ab.filter((p) => matches(sided, p) || (!other(p) && matches(free, p)));
          if (hit.length) nearMiss.push({ rule, tpl: rule.hyp, S, n: hit.length, order, hit });
        }
      });
      nearMiss.sort((x, y) => y.n - x.n || y.tpl.prior - x.tpl.prior || x.order - y.order || sideHits(y.S) - sideHits(x.S) || (x.S ?? "").localeCompare(y.S ?? ""));
      // ALG-B-02: matching by pointer alone let a VALUE that rules the rule out count (mydriasis → Horner, which needs miosis):
      // a near-miss is kept only if each finding it matched is compatible with it (lazy, cached across calls).
      diff = [];
      for (const d of nearMiss.slice(0, DISC_REACH)) {
        if (diff.length >= DISC_COMPETE) break;
        if (d.hit.every((p) => compatible(d, p, get(exam, p), scoreOnly))) diff.push(d);
      }
    }
    const clues = diff.map((d) => clueGlobs(d.rule, d.tpl, d.S)).map((m) => [...m].map(([g, w]) => ({ re: globRe(g), w })));
    const refs = (p: string) => diff.map((d, i) => ({ d, w: clues[i].reduce((a, c) => Math.max(a, c.re.test(p) ? c.w : 0), 0) })).filter((x) => x.w > 0);
        const cands = LEAVES.filter((x) => !isArea(x.p) && get(exam, x.p) === undefined && !already.has(x.p))
      .map((x) => { const r = refs(x.p); const by = new Map<string, number>(); for (const y of r) by.set(y.d.rule.id, Math.max(by.get(y.d.rule.id) ?? 0, y.w));
        return { x, r, s: [...by.values()].reduce((a, w) => a + w, 0) }; })
      .filter((c) => c.s > 0).sort((a, b) => b.s - a.s || sameTest(a.x.p, b.x.p) || (a.x.p < b.x.p ? -1 : 1)).slice(0, DISC_CANDIDATES);
    const lab = (rule: LocRule, tpl: HypTemplate, S?: Side) => {
      const lesion: SideCode = tpl.lesionSide === "ipsi" ? S! : tpl.lesionSide === "contra" ? opp(S!) : tpl.lesionSide === "bilateral" ? "bilateral" : tpl.lesionSide === "midline" ? "midline" : S ? opp(S) : "midline";
      const L: Params = { s: sw[lesion], s_f: SIDE_F[locale][lesion], s_lado: SIDE_LADO[locale][lesion], ...(rule.root ? { root: rule.root } : {}), ...(S ? { S: sw[S], S_f: SIDE_F[locale][S], S_lado: SIDE_LADO[locale][S], O: sw[opp(S)], O_f: SIDE_F[locale][opp(S)] } : {}) };
      // near-miss templates may need span/root params that only exist once the rule fires: drop unresolved placeholders
      return shortLabel(render(tpl.structure[locale], L).replace(/\s*\{[A-Za-z_]+\}/g, ""));
    };
    const es = locale === "es";
    const hlab = (id: string | null) => { const k = comp.find((x) => x.id === id); if (!k) return es ? "ninguna de las dos" : "neither";
      // two candidates with the same structure label (a weak arm without more data): the syndrome tells them apart
      const name = hypLabel(k.h);
      return comp.some((x) => x.id !== id && hypLabel(x.h) === name) ? k.h.tpl.syndrome?.[locale] ?? name : name; };
    const picks: any[] = [];
    if (specMode) {
      const H0 = entropy(comp.map(({ h }) => key(h)), temp);
      const outcome = (p: string, v: unknown) => {
        const score = rescore(p, v);
        const ks = comp.map(({ h }) => score(h));
        const best = ks.reduce((bi, k, i) => (k > ks[bi] ? i : bi), 0);
        return { H: entropy(ks, temp), top: Number.isFinite(ks[best]) ? comp[best].id : null };
      };
      for (const c of cands) {
        const on = outcome(c.x.p, c.x.n), oa = outcome(c.x.p, c.x.a[0]);
        const gain = r2(H0 - 0.5 * on.H - 0.5 * oa.H);
        if (gain >= DISC_MIN_GAIN) picks.push({ ...c, gain, on, oa });
      }
      picks.sort((a, b) => b.gain - a.gain || sameTest(a.x.p, b.x.p) || (a.x.p < b.x.p ? -1 : 1));
    } else picks.push(...cands);
    // diversity (as next.ts): one per finding family (other side adds little); first pass at most one per kind of test
    const fam = (p: string) => p.replace(/\/(L|R)$/, "");
    const kind = (p: string) => p.split("/").slice(0, 3).join("/");
    const seen = new Set<string>(), kinds = new Set<string>(), chosen: any[] = [];
    for (const pass of [0, 1]) for (const pk of picks) {
      if (chosen.length >= DISC_MAX || seen.has(fam(pk.x.p)) || (pass === 0 && kinds.has(kind(pk.x.p)))) continue;
      seen.add(fam(pk.x.p)); kinds.add(kind(pk.x.p)); chosen.push(pk);
    }
    chosen.sort((a, b) => picks.indexOf(a) - picks.indexOf(b));
    for (const pk of chosen) {
      const rule_ids = uniq(pk.r.map((y: any) => y.d.rule.id as string));
      const base = { pointer: pk.x.p, code: "DISCRIMINATE", ...examTemplate(pk.x.p), rule_ids };
      if (specMode) out.push({ ...base,
        reason: pk.on.top === pk.oa.top ? (es ? `No cambia la primera opción, pero aclara cuánto pesa «${hlab(comp[1].id)}» frente a «${hlab(comp[0].id)}».` : `Does not change the first option, but tells how much «${hlab(comp[1].id)}» weighs against «${hlab(comp[0].id)}».`)
          : es ? `Ayuda a distinguir «${hlab(comp[0].id)}» de «${hlab(comp[1].id)}»: si es normal → ${hlab(pk.on.top)}; si está alterado → ${hlab(pk.oa.top)}.`
          : `Helps tell «${hlab(comp[0].id)}» from «${hlab(comp[1].id)}»: if normal → ${hlab(pk.on.top)}; if abnormal → ${hlab(pk.oa.top)}.`,
        discriminates: comp.map((k) => k.id), expected_gain: pk.gain,
        ...(pk.on.top && pk.on.top !== pk.oa.top ? { if_normal: pk.on.top } : {}), ...(pk.oa.top && pk.on.top !== pk.oa.top ? { if_abnormal: pk.oa.top } : {}) });
      else {
        const names = uniq(pk.r.map((y: any) => lab(y.d.rule, y.d.tpl, y.d.S) as string)).slice(0, 2).map((x) => `«${x}»`).join(es ? " o " : " or ");
        out.push({ ...base, reason: es ? `Hallazgo que la exploración aún no permite localizar: esta prueba orienta hacia ${names} o lo descarta.` : `The exam cannot localize yet: this test points towards ${names} or argues against it.` });
      }
    }
  }
  return out;
}
