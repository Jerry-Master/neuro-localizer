// NeuroLoc engine: normalize → derive signs → localize → discriminators → rank → output.
// Deterministic: rule order, side order (L, R) and stable sorting fix every tie.
import { gyriOf, type GyrusPart } from "./gyri.ts";
import { normalize, opp, SIDES, get, mrc, type Side, type Fact } from "./normalize.ts";
import { signNotices, signWeight } from "./signs-data.ts";
import { PREDICATES, dominantHemisphere, type Ctx, type Sign, type Params } from "./predicates.ts";
import { DERIVE, LOCALIZE, RANK_RULE, NRM_RULE, type Cond, type LocRule, type HypTemplate } from "./rules.ts";
import { DISCRIMINATORS } from "./discriminators.ts";
import { CATCH_ALL } from "./rules-coarse.ts";
import { RADIC_ROOTS } from "./data/roots.ts";
import { MUSCLES } from "./data/muscles.ts";
import { segIndex, segShift, segToken } from "./segments.ts";
import { findMultifocal, findVetoed, type MfHyp, type MfResult } from "./multifocal.ts";
import { ladder, CONFIDENT } from "./summary.ts";
import { discriminate, setPtr, shortLabel } from "./discriminate.ts";
import { acuteReading, SHOCK_WINDOW_DAYS, REASSESS_DAYS, TIME_CAP, type Timing } from "./temporal.ts";
import { APHASIA_NAME, NERVE_NAME, SIDE_F, SIDE_LADO, SIDE_WORD, TOWARD, T, W, render, type Locale } from "./i18n.ts";

/** Weight of one abnormal finding as evidence: weak evidence counts half. MedBot ronda 3 (RNK-PARS-001): MRC 4+/5−; 0.3.0: "mild" cognitive severity. */
export const evidenceWeight = (exam: any, ptr: string): number => {
  if (ptr.startsWith("/signs/")) return signWeight(ptr);
  if (ptr.startsWith("/motor/groups/") || ptr.startsWith("/cranial_nerves/XI/")) { const m = mrc(get(exam, ptr)); return m && !m.definite ? 0.5 : 1; }
  return ptr.startsWith("/mental_status/") && get(exam, ptr) === "mild" ? 0.5 : 1;
};
/** Two specific hypotheses closer than this are a tie: low_confidence, the headline names both, most_likely null (0.4.3 / 0.9.2). */
const TIE_EPS = 0.10;
/** A single lesion that wins only because the multifocal gate vetoed a better-scoring pair is CONTESTED (PR #27 review I-03): never above this confidence. */
const CONTESTED_CAP = 0.6;
export const SCHEMA_VERSION = "0.5.0";
export const ENGINE_VERSION = "0.17.0";
export const RULESET_VERSION = "0.27.0";
/** Indices (into `kept`) of tied specific hypotheses, or [] (D-0.9.2): top two closer than TIE_EPS (up to three tied), or top-1
 *  below 0.5 with a different level and a real competitor (c1 < 2·c2). */
const findTie = (kept: { c: number; coarse: boolean; h: { tpl: { level: string } } }[]): number[] => {
  const spec = kept.map((k, i) => ({ k, i })).filter((x) => !x.k.coarse);
  if (spec.length < 2) return [];
  const [a, b] = spec;
  if (a.k.c - b.k.c < TIE_EPS) return spec.slice(0, 3).filter((x) => a.k.c - x.k.c < TIE_EPS).map((x) => x.i);
  if (a.k.c < 0.5 && a.k.h.tpl.level !== b.k.h.tpl.level && a.k.c < 2 * b.k.c) return [a.i, b.i];
  return [];
};
/** Coarse fallback (0.2.2): confidence cap when only coarse hypotheses exist, and fixed weight of a coarse hypothesis appended after specific ones. */
export const COARSE_CAP = 0.5;
export const COARSE_APPENDED = 0.05;
/** Fallback when no registry is passed (= pinned version; explicit bump to 0.4.4-draft). */
export const DEFAULT_REGISTRY_VERSION = "0.4.5-draft";
/** Registry version the test suite is pinned to. Bump only with an explicit change and green tests (VP P3). */
export const TESTED_REGISTRY_VERSION = "0.4.5-draft";
export interface Options { registry?: { registry_version: string; regions: any[] };
  /** Days since onset when known (localizeSeries). Without it the exam is read without presuming any time. */ timing?: Timing; }

/** Normalized side code shared across the contract (01 §2). */
export type SideCode = "L" | "R" | "bilateral" | "midline";
/** Neuro3D highlight payload keeps the registry convention: L→l, R→r, bilateral/midline→m. */
export const toAtlasLat = (x: SideCode): "l" | "r" | "m" => (x === "L" ? "l" : x === "R" ? "r" : "m");

interface Ev { ok: boolean; cites: string[]; signIds: string[]; params: Params; }
const FAIL: Ev = { ok: false, cites: [], signIds: [], params: {} };
const subSide = (t: string, S?: Side): string => (S ? t.replaceAll("{S}", S).replaceAll("{O}", opp(S)) : t);
const merge = (a: Ev, b: Ev) => { a.cites.push(...b.cites); a.signIds.push(...b.signIds); Object.assign(a.params, b.params); };
const uniq = <X>(xs: X[]): X[] => [...new Set(xs)];
const r2 = (x: number) => Math.round(x * 100) / 100;

export const evalCond = (c: Cond, ctx: Ctx): Ev => {
  if ("all" in c) {
    const acc: Ev = { ok: true, cites: [], signIds: [], params: {} };
    for (const x of c.all) { const r = evalCond(x, ctx); if (!r.ok) return FAIL; merge(acc, r); }
    return acc;
  }
  if ("any" in c) { for (const x of c.any) { const r = evalCond(x, ctx); if (r.ok) return r; } return FAIL; }
  if ("atLeast" in c) {
    const acc: Ev = { ok: false, cites: [], signIds: [], params: {} };
    let n = 0;
    for (const x of c.of) { const r = evalCond(x, ctx); if (r.ok) { n++; merge(acc, r); } }
    return n >= c.atLeast ? { ...acc, ok: true } : FAIL;
  }
  if ("not" in c) return evalCond(c.not, ctx).ok ? FAIL : { ok: true, cites: [], signIds: [], params: {} };
  if ("val" in c) {
    const p = subSide(c.val, ctx.S);
    const v = get(ctx.exam, p);
    const allowed = c.in.map((x) => (typeof x === "string" ? subSide(x, ctx.S) : x));
    if (v === undefined || !allowed.includes(v)) return FAIL;
    const cite = ctx.norm.facts.has(p) ? p : p.split("/").slice(0, -1).join("/");
    return { ok: true, cites: [cite], signIds: [], params: {} };
  }
  if ("sign" in c) {
    const want = c.side ?? "S";
    const s = ctx.signs.find((x) => x.code === c.sign && (want === "any" || x.bound === (want === "O" ? opp(ctx.S!) : ctx.S)));
    return s ? { ok: true, cites: [...s.cites], signIds: [s.id], params: { ...s.params } } : FAIL;
  }
  const f = PREDICATES[c.fn];
  if (!f) throw new Error(`Unknown predicate ${c.fn}`);
  const r = f(ctx, c.args ?? {});
  return r.ok ? { ok: true, cites: r.cites, signIds: [], params: r.params ?? {} } : FAIL;
};

/** Glob over pointer segments: '*' = one segment, '**' = zero or more. */
const globMatch = (pat: string[], seg: string[]): boolean => {
  if (!pat.length) return !seg.length;
  if (pat[0] === "**") return globMatch(pat.slice(1), seg) || (seg.length > 0 && globMatch(pat, seg.slice(1)));
  return seg.length > 0 && (pat[0] === "*" || pat[0] === seg[0]) && globMatch(pat.slice(1), seg.slice(1));
};
/** A whole-system glob (`/motor/**`, `/sensory/**`, `/**`): it says «this lesion can coexist with any such finding», not «it produces it». The multifocal gate
 *  (PR #27, ALG-B-09) only counts what a rule explains through a narrower glob as covered by the best single lesion. */
const BROAD_GLOB = /^(\/(motor|reflexes|sensory|coordination|gait))?\/\*\*$/;
const matches = (globs: string[], p: string) => globs.some((g) => globMatch(g.split("#")[0].split("/").slice(1), p.split("/").slice(1)));
/** ALG-B-08: «/pointer#R» explains a compound finding (e.g. the hemibody pattern) only when its own `side` is that one. */
const sideAgrees = (g: string, value: unknown) => {
  const s = g.split("#")[1]; if (!s) return true;
  // the value itself is a side (rapd), or carries it: a pattern (`side`), a visual field (`eye`, or `hemifield` when homonymous)
  if (typeof value === "string") return value === s || value === "both" || value === "bilateral";
  const v = value as any, k = v?.side ?? v?.eye ?? v?.hemifield;
  return k === undefined || k === s || k === "both" || k === "bilateral";
};
/** `never` globs: «#R» needs that side and no other («bilateral» is not excluded: half of it is this lesion's). */
const neverBy = (globs: string[], f: Fact) => globs.some((g) => {
  const s = g.split("#")[1], v = f.value as any;
  const only = g.split("=")[1]; // «…=a|b»: only when the value (or its `pattern`) is one of these
  if (only) return matches([g.split("=")[0]], f.pointer) && only.split("|").includes(typeof v === "string" ? v : v?.pattern);
  return matches([g], f.pointer) && (!s || (typeof v === "string" ? v : v?.side ?? v?.eye ?? v?.hemifield) === s);
});
/** 0.24.0: lesions beyond the anterior horn (and the conus) lower a tendon reflex, they never leave it at 4+. A 3+ is only left unexplained: it can be normal. */
const LMN_LEVELS = new Set(["root", "plexus", "peripheral_nerve", "nmj", "muscle"]);
const briskFor = (tpl: { level: string; sublevel?: string }, f: Fact) => (LMN_LEVELS.has(tpl.level) || tpl.sublevel === "conus")
  && f.pointer.startsWith("/reflexes/deep_tendon/") && (f.value === "3+" || f.value === "4+");
const INCOMPATIBLE_CAP = 0.6;
const explainedBy = (globs: string[], f: Fact) => globs.some((g) => sideAgrees(g, f.value) && matches([g], f.pointer));

/** Cord span from sensory levels (first-abnormal segments). STT level → lesion 1–2 segments
 * rostral; posterior-column level → lesion at or rostral; intersection when both (±1). */
const cordSpan = (ctx: Ctx, dcSides: Side[], sttSides: Side[]): { from: string; to: string; sens: string } | null => {
  const pick = (mods: string[], sides: Side[]) => sides.flatMap((s) => mods.map((m) => ctx.norm.levels[m]?.[s]?.segment)).filter(Boolean)
    .sort((a, b) => segIndex(a!) - segIndex(b!))[0];
  const dc = pick(["vibration", "proprioception"], dcSides), stt = pick(["pain_temp"], sttSides);
  if (stt && dc) {
    const lo = segShift(stt, -2), hi = segIndex(segShift(stt, -1)) < segIndex(dc) ? segShift(stt, -1) : dc;
    return segIndex(lo) <= segIndex(hi) ? { from: lo, to: hi, sens: stt } : { from: dc, to: dc, sens: dc };
  }
  // `sens` (0.9.0, MedBot PR #8 S01b): the sensory level itself — the lesion is at that segment or rostral to it.
  if (stt) return { from: segShift(stt, -2), to: segShift(stt, -1), sens: stt };
  if (dc) return { from: dc, to: dc, sens: dc };
  const lt = pick(["light_touch"], ["L", "R"]);
  return lt ? { from: segShift(lt, -1), to: lt, sens: lt } : null;
};

/** Height-open cord span (0.9.0, NeuroQA Brown-Séquard): no sensory level, but legs affected and BOTH arms examined normal and
 *  free of sensory change → somewhere T1–T12 (above the conus, below the cervical enlargement). Never claims a segment. */
const F = (n: string, args: any): Cond => ({ fn: n, args } as Cond);
const openCordSpan = (ctx: Ctx): { from: string; to: string; sens: string } | null => {
  const armsOk = evalCond({ all: [{ not: F("weakIn", { side: "L", limb: "arm", definite: false }) }, { not: F("weakIn", { side: "R", limb: "arm", definite: false }) },
    { not: F("sensIs", { side: "L", regions: ["C5", "C6", "C7", "C8", "T1"], is: "abnormal" }) }, { not: F("sensIs", { side: "R", regions: ["C5", "C6", "C7", "C8", "T1"], is: "abnormal" }) }] }, ctx).ok;
  const legs = evalCond({ any: [F("weakIn", { side: "L", limb: "leg", definite: false }), F("weakIn", { side: "R", limb: "leg", definite: false }), F("sensIs", { side: "L", regions: ["L2", "L3", "L4", "L5", "S1"], is: "abnormal" }), F("sensIs", { side: "R", regions: ["L2", "L3", "L4", "L5", "S1"], is: "abnormal" })] }, ctx).ok;
  return armsOk && legs ? { from: "T1", to: "T12", sens: "T12" } : null;
};

interface DiscHit { id: string; weight: number; label: string; findings: string[]; }
interface Hyp {
  rule: LocRule; order: number; S?: Side; root?: string; tpl: HypTemplate; lesion: SideCode; span?: { from: string; to: string; sens?: string };
  explains: string[]; /** subset of explains matched by a non-broad glob (PR #27 gate) */ explainsSpecific: string[]; unexplained: string[]; contradicting: string[]; signIds: string[]; cites: string[]; discs: DiscHit[];
  /** cortical findings by gyrus */ parts: GyrusPart[];
  /** only findings of the other side are left unexplained */ otherSide: boolean;
  breakdown: { explained: number; unexplained: number; hard: number; incompatible: number; soft: number; discriminators: number };
  fit: number; prior: number; params: Params; ctx: Ctx;
  /** abnormal findings cited by each "incompatible" clause (multifocal: a partner lesion may explain them) */
  incClauses: string[][]; disc: { weight: number; findings: string[] }[];
}

/** exam 0.2.2: values whose meta.provenance is "default" (pre-filled by the form) are NOT examined: removed before
 * scoring, so they never count as normal/against/spared evidence nor as abnormal. Provenance keys may be a leaf or an
 * ancestor pointer (nearest wins). Empty objects left behind are pruned. */
export const stripDefaults = (exam: any): any => {
  const prov: Record<string, string> = exam?.meta?.provenance ?? {};
  if (!Object.values(prov).includes("default")) return exam;
  const method = (p: string): string | undefined => {
    for (let q = p; q; q = q.slice(0, q.lastIndexOf("/"))) if (q in prov) return prov[q];
    return undefined;
  };
  const walk = (node: any, p: string): any => {
    if (p === "/meta" || p === "/schema_version") return node;
    if (method(p) === "default") return undefined;
    if (node === null || typeof node !== "object" || Array.isArray(node)) return node;
    const out: any = {};
    for (const k of Object.keys(node)) { const v = walk(node[k], `${p}/${k}`); if (v !== undefined) out[k] = v; }
    return Object.keys(out).length || p === "" ? out : undefined;
  };
  return walk(exam, "");
};
/** Top-level exam sections suggested when nothing abnormal was found (not examined or only form defaults). */
const SECTIONS = ["mental_status", "speech", "cranial_nerves", "motor", "reflexes", "sensory", "coordination", "gait"];

/** Strip form defaults, normalize and derive the clinical signs (shared by localize and traceRules). */
/** Something that is not an exam (null, a list, a text) or a section without content is «nothing examined», never a finding. */
const isDoc = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const dropNull = (x: any): any => {
  if (!isDoc(x)) return x;
  if (!Object.values(x).some((v) => v === null || isDoc(v))) return x;
  return Object.fromEntries(Object.entries(x).filter(([, v]) => v !== null).map(([k, v]) => [k, dropNull(v)]));
};
const readable = (x: unknown): any => (isDoc(x) ? dropNull(Object.fromEntries(Object.entries(x).filter(([k, v]) => k === "schema_version" || isDoc(v)))) : {});
export const deriveSigns = (examIn: any) => {
  const exam = stripDefaults(readable(examIn));
  const norm = normalize(exam);
  const signs: Sign[] = [];
  const base: Ctx = { exam, norm, signs };
  for (const rule of DERIVE) {
    const binds: { S?: Side; root?: string }[] = rule.forEach === "none" ? [{}] : rule.forEach === "side" ? SIDES.map((S) => ({ S }))
      : SIDES.flatMap((S) => RADIC_ROOTS.map((r) => ({ S, root: r.root })));
    for (const b of binds) {
      const ctx: Ctx = { ...base, ...b };
      const r = evalCond(rule.when, ctx);
      if (!r.ok) continue;
      const params: Params = { ...r.params, ...(b.root ? { root: b.root } : {}) };
      const bodySide = rule.bodySide === "none" || !b.S ? undefined : rule.bodySide === "S" ? b.S : opp(b.S);
      signs.push({ id: `D${signs.length + 1}`, code: rule.code.replace("{ROOT}", b.root ?? ""), ruleId: rule.id, bound: b.S, bodySide,
        cites: uniq(r.cites), params });
    }
  }

  return { exam, norm, signs, base };
};

export const localize = (examIn: any, options: Options = {}): any => {
  const { exam, norm, signs, base } = deriveSigns(examIn);
  const locale: Locale = exam?.meta?.locale === "en" ? "en" : "es";
  const sw = SIDE_WORD[locale];
  const warnings: { code: string; text: string; pointers?: string[]; time?: any }[] = [];
  const warn = (code: string, params: Params = {}, pointers?: string[]) => {
    if (!warnings.some((w) => w.code === code && JSON.stringify(w.pointers ?? []) === JSON.stringify(pointers ?? [])))
      warnings.push({ code, text: render(W[code][locale], params), ...(pointers?.length ? { pointers } : {}) });
  };
  for (const w of norm.warnings) warn(w.code, { detail: w.text }, w.pointers);

  /** Stored params hold codes/numbers only; rendering maps codes to localized words (01 §3). */
  const renderParams = (p: Params): Params => {
    const out: Params = { ...p };
    const sides: [string, string][] = [["side", "S"], ["opposite_side", "O"], ["lesion_side", "s"]];
    for (const [k, ph] of sides) if (typeof p[k] === "string") {
      const v = p[k] as string;
      out[ph] = sw[v]; out[`${ph}_f`] = SIDE_F[locale][v]; out[`${ph}_lado`] = SIDE_LADO[locale][v];
    }
    if (typeof p.toward === "string") out.toward = TOWARD[locale][p.toward];
    if (typeof p.face === "boolean") out.face = p.face ? (locale === "es" ? "sí" : "yes") : "no";
    if (typeof p.type === "string" && APHASIA_NAME[locale][p.type]) out.type = APHASIA_NAME[locale][p.type];
    if (typeof p.nerves === "string") out.nerves = p.nerves.split(",").map((n) => NERVE_NAME[locale][n] ?? n).join(", ");
    if (typeof p.roots === "string") out.roots = p.roots.replaceAll(",", ", ");
    return out;
  };
  const sideParams = (S?: Side): Params => (S ? { side: S, opposite_side: opp(S) } : {});

  // ---- localize
  const dom = dominantHemisphere(exam);
  const wt = (ptr: string) => evidenceWeight(exam, ptr);
  // Scores one (rule, side) binding against an exam state. Factored out (0.4.1) so DISCRIMINATE can re-score the competing
  // hypotheses on a hypothetical exam (one extra finding) with exactly the same arithmetic. quiet = no warnings.
  const scorer = (base: Ctx, norm: ReturnType<typeof normalize>, exam: any, quiet: boolean) => {
    const abnormalSet = new Set(norm.abnormal.map((f) => f.pointer));
    const wt = (ptr: string) => evidenceWeight(exam, ptr);
    return (rule: LocRule, order: number, S: Side | undefined): Hyp | null => {
      const ctx: Ctx = { ...base, S, root: rule.root };
      const r = evalCond(rule.when, ctx);
      if (!r.ok) return null;
      let tpl: HypTemplate = rule.hyp;
      for (const v of rule.variants ?? []) if (evalCond(v.when, ctx).ok) tpl = { ...tpl, ...v.set }; // 0.9.2: ALL matching variants apply, in order (later ones override)
      const lesion: SideCode = tpl.lesionSide === "ipsi" ? S! : tpl.lesionSide === "contra" ? opp(S!) : tpl.lesionSide === "bilateral" ? "bilateral"
        : tpl.lesionSide === "midline" ? "midline" : tpl.lesionSide === "nondominant" ? opp(dom.side) : dom.side;
      if (tpl.lesionSide === "dominant" && S && lesion !== opp(S)) { if (!quiet) warn("CROSSED_APHASIA", {}, r.cites.filter((p) => p.startsWith("/mental_status"))); return null; }
      let span: Hyp["span"];
      if (typeof tpl.span === "object") span = { ...tpl.span };
      if (tpl.span === "root") span = { from: rule.root!, to: rule.root! };
      if (tpl.span === "hemicord") span = cordSpan(ctx, [S!], [opp(S!)]) ?? openCordSpan(ctx) ?? undefined;
      // ALG-B-03: no sensory level → open thoracic height (T1–T12) when both arms are spared, as for the hemicord.
      if (tpl.span === "transverse") span = cordSpan(ctx, ["L", "R"], ["L", "R"]) ?? openCordSpan(ctx) ?? undefined;
      if (tpl.span === "params" && typeof r.params.span_from === "string" && typeof r.params.span_to === "string") span = { from: r.params.span_from, to: r.params.span_to };
      if (tpl.span && !span) return null;
      const rootMuscles = rule.root ? MUSCLES.filter((m) => m.roots.includes(rule.root!)).map((m) => m.id) : [];
      const globs = tpl.explains.flatMap((g) => g.includes("{ROOT_MUSCLES}") ? rootMuscles.map((m) => g.replace("{ROOT_MUSCLES}", m)) : [g]).map((g) => subSide(g, S));
      const bd = { explained: 0, unexplained: 0, hard: 0, incompatible: 0, soft: 0, discriminators: 0 };
      const contra: string[] = [];
      const incClauses: string[][] = [];
      for (const c of tpl.contradicts) {
        const e = evalCond(c.when, ctx);
        if (!e.ok) continue;
        // incompatible = abnormal findings the hypothesis cannot produce; soft/hard = expected finding examined and normal.
        const cites = uniq(e.cites).filter((p) => norm.facts.has(p) && (c.kind === "incompatible" ? abnormalSet.has(p) : !abnormalSet.has(p)));
        contra.push(...cites);
        if (c.kind === "incompatible") { bd.incompatible += Math.max(1, cites.length); incClauses.push(cites); }
        else bd[c.kind] += c.perFinding ? Math.max(1, cites.length) : 1;
      }
      // RNK-DISC-001: weighted discriminators (+ supports, − against). Abnormal findings cited by a negative
      // discriminator are accounted for by its weight, not again as "unexplained".
      const discs: DiscHit[] = [];
      for (const d of tpl.discriminators ?? []) {
        const def = DISCRIMINATORS[d.id];
        if (!def) throw new Error(`Unknown discriminator ${d.id}`);
        const e = evalCond(def.when, ctx);
        if (!e.ok) continue;
        const findings = uniq(e.cites).filter((p) => norm.facts.has(p)).sort(); // sorted: independent of key order in the exam
        discs.push({ id: d.id, weight: d.weight, label: def[locale], findings });
        bd.discriminators += d.weight;
        // never strips findings the hypothesis itself explains (they stay explained).
        if (d.weight < 0) contra.push(...findings.filter((p) => !matches(globs, p)));
      }
      bd.discriminators = r2(bd.discriminators);
      const never = (tpl.never ?? []).map((g) => subSide(g, S));
      const clonic = norm.abnormal.filter((f: Fact) => f.value === "4+" && briskFor(tpl, f) && !contra.includes(f.pointer) && explainedBy(globs, f)).map((f) => f.pointer);
      if (clonic.length) { contra.push(...clonic); bd.incompatible += clonic.length; incClauses.push(clonic); }
      // 0.26.0: also when the 4+ is another reflex, or one the rule already counts against itself: there is an upper motor neuron lesion somewhere.
      if (norm.abnormal.some((f: Fact) => f.value === "4+" && briskFor(tpl, f))) {
        tpl = { ...tpl, cap: Math.min(tpl.cap ?? 1, 0.5), approximate: true };
      }
      // One lesion with an examined finding it cannot produce is never a sure answer (a second lesion may explain it: `mf` has its own confidence).
      if (incClauses.some((c) => c.length)) tpl = { ...tpl, cap: Math.min(tpl.cap ?? 1, INCOMPATIBLE_CAP), approximate: true };
      const contraSet = new Set(contra);
      const explains = norm.abnormal.filter((f: Fact) => !contraSet.has(f.pointer) && explainedBy(globs, f) && !neverBy(never, f) && !briskFor(tpl, f)).map((f) => f.pointer);
      const specGlobs = globs.filter((g) => !BROAD_GLOB.test(g));
      const explainsSpecific = norm.abnormal.filter((f: Fact) => explains.includes(f.pointer) && explainedBy(specGlobs, f)).map((f) => f.pointer);
      const unexplained = norm.abnormal.filter((f) => !contraSet.has(f.pointer) && !explains.includes(f.pointer)).map((f) => f.pointer);
      let parts: GyrusPart[] = [];
      if (tpl.gyri && (lesion === "L" || lesion === "R")) {
        const g = gyriOf(norm.abnormal.filter((f: Fact) => explains.includes(f.pointer)), S ?? opp(lesion), lesion, locale, tpl.gyri.medial ?? false);
        parts = g.parts;
        const sparingZones = (have: { atlas_id: string }[]) => (g.sparing?.atlas ?? []).map((a) => `ctx.${lesion.toLowerCase()}.${a}`)
          .filter((id) => !have.some((h) => subSide(h.atlas_id, S).replace("{s}", lesion.toLowerCase()) === id)).map((atlas_id) => ({ atlas_id, role: "candidate" as const }));
        // 0.27.0: only specific findings name and draw a lesion; with none of them the rule keeps its own name and lesion.
        if (!g.named) {
          // QA3-65-04: a gyrus with only supporting signs is a candidate in 3D too, even when the rule draws it as its own lesion.
          const sup = new Set(g.atlas.map((a) => a.atlas_id)), at = (id: string) => subSide(id, S).replace("{s}", lesion.toLowerCase());
          // I-65-R2-01: and with no weakness of face or arm (lateral rule), the precentral gyrus is only possible too; the white matter is shown as possible.
          const noM1 = !g.faceArm && !(tpl.gyri.medial ?? false), m1 = (id: string) => /^ctx\.[lr]\.precentral/.test(id);
          // I-65-R3-01: an aphasia that spares Broca and Wernicke draws them as possible, never as the lesion.
          const lang = (id: string) => /grp_broca|grp_wernicke|parsopercularis|parstriangularis|superiortemporal|bankssts|insula/.test(id);
          // M-65-R4-01: the frontal eye field and the middle frontal gyrus are supporting zones: with only supporting signs they are
          // possible, never the only lesion under a name that points elsewhere (gaze deviation with a transcortical sensory aphasia).
          const support = (id: string) => /\.(grp_fef|caudalmiddlefrontal|rostralmiddlefrontal)$/.test(id);
          const own = tpl.highlight.map((h) => ((sup.has(at(h.atlas_id)) || support(at(h.atlas_id)) || (noM1 && m1(at(h.atlas_id))) || (g.sparing && lang(at(h.atlas_id)))) && h.role === "lesion" ? { ...h, role: "candidate" as const } : h));
          // R5-7: one short name; the white matter stays in `parts` and in 3D as possible.
          if (g.sparing && !(tpl.gyri.medial ?? false)) tpl = { ...tpl, structure: { ...tpl.structure, es: g.sparing.es, en: g.sparing.en } };
          const extra = g.atlas.filter((a) => !tpl.highlight.some((h) => at(h.atlas_id) === a.atlas_id));
          const wm = parts.filter((p) => p.atlas_id.startsWith("wm.") && !tpl.highlight.some((h) => at(h.atlas_id) === p.atlas_id)).map((p) => ({ atlas_id: p.atlas_id, role: "candidate" as const }));
          // M-65-R5-01: the typical zones of the aphasia come first; Broca and Wernicke, which it spares, last.
          const spared = (h: { atlas_id: string }) => !!g.sparing && lang(at(h.atlas_id));
          tpl = { ...tpl, highlight: [...sparingZones(own), ...own.filter((h) => !spared(h)), ...extra, ...wm, ...own.filter(spared)] };
          // R5-3: nothing left as the lesion in the cortex (lateral rule) → the findings may come from more than one lesion or a border zone.
          if (!(tpl.gyri?.medial ?? false) && !tpl.highlight.some((h: any) => h.role === "lesion" && h.atlas_id.startsWith("ctx.") && !h.when)) {
            const t = tpl.text ?? rule.text;
            tpl = { ...tpl, cap: Math.min(tpl.cap ?? 1, 0.6), approximate: true,
              text: { es: `${t.es} Ninguna zona cortical es segura: los hallazgos pueden deberse a más de una lesión o a una zona frontera.`, en: `${t.en} No cortical zone is certain: the findings may come from more than one lesion or a border zone.` } };
          }
        } else if (parts.length) {
          const base = tpl.gyri, known = new Set(g.atlas.map((a) => a.atlas_id));
          const has = (x: string) => g.atlas.some((a) => a.atlas_id.includes(x));
          if (has(".precentral.")) known.add(`ctx.${lesion.toLowerCase()}.precentral`);
          if (has(".parsopercularis")) known.add(`ctx.${lesion.toLowerCase()}.grp_broca`);
          const area = (id: string) => subSide(id, S).replace("{s}", lesion.toLowerCase());
          // 3D: the gyri with a finding are the lesion; the rest of the rule's cortex stays as a candidate
          // 0.27.0: an aphasia without its own gyrus keeps the rule's language cortex as the lesion.
          // R5-10: an unclassified aphasia keeps Broca and Wernicke as the lesion; the insula, less typical, is only possible.
          const lang = (id: string) => /grp_broca|grp_wernicke|parsopercularis|parstriangularis|superiortemporal/.test(id);
          const rest = tpl.highlight.filter((h) => !known.has(area(h.atlas_id))).map((h) => (h.role === "lesion" && h.atlas_id.startsWith("ctx.") && !(g.aphasiaUnplaced && lang(h.atlas_id)) ? { ...h, role: "candidate" as const } : h));
          // M-65-01 / I-65-01: the rule's base is used only when it says more than a region (alternatives, extensive lesion).
          const pure = { es: /^Corteza( [a-zé ]+)? \{s_f\}$/.test(base.es), en: /^\{s\}( [a-z ]+)? cortex$/.test(base.en) };
          // I-65-R2-02: the aphasia that spares Broca and Wernicke is said in the name too.
          const also = g.sparing && !(base.medial ?? false) ? g.sparing.also : null;
          const es0 = pure.es && g.titled.es ? g.titled.es : `${base.es}: ${g.name.es}`, en0 = pure.en && g.titled.en ? g.titled.en : `${base.en}: ${g.name.en}`;
          const es = also ? `${es0}, y ${also.es}` : es0, en = also ? `${en0}, and ${also.en}` : en0;
          rest.push(...sparingZones([...g.atlas, ...rest]));

          tpl = { ...tpl, structure: { ...tpl.structure, es, en, region: { es: pure.es && g.region.es ? g.region.es : base.es, en: pure.en && g.region.en ? g.region.en : base.en } } as any, highlight: [...g.atlas, ...rest] };
        }
      }
      // a sign that localizes on its own stays valid with something of the other side left over, but is not sure any more
      const otherSide = !!tpl.clearSign && unexplained.length > 0 && norm.abnormal.filter((f) => unexplained.includes(f.pointer)).every((f) => neverBy(never, f));
      if (otherSide) tpl = { ...tpl, cap: Math.min(tpl.cap ?? 1, INCOMPATIBLE_CAP), approximate: true };
      // MedBot ronda 3 (RNK-PARS-001): findings that are only weak evidence (MRC 4+/5−) weigh 0.5.
      bd.explained = r2(explains.reduce((a, x) => a + wt(x), 0)); const same = unexplained.filter((p) => matches(tpl.once ?? [], p));
      bd.unexplained = r2(unexplained.filter((p) => !same.includes(p)).reduce((a, x) => a + wt(x), 0) + (same.length ? Math.max(...same.map(wt)) : 0));
      const w = RANK_RULE.weights;
      const fit = r2(bd.explained * w.explained - bd.unexplained * w.unexplained - bd.hard * w.hard - bd.incompatible * w.incompatible - bd.soft * w.soft + bd.discriminators
        + Math.max(0, same.length - 1) * w.explained); // `once`: the other fields of the same sign do not favour a rival that explains it either
      return { rule, order, S, root: rule.root, otherSide, parts, tpl, lesion, span, explains, explainsSpecific, unexplained, contradicting: uniq(contra), signIds: uniq(r.signIds),
        cites: uniq(r.cites), discs, breakdown: bd, fit, prior: tpl.prior, params: { ...r.params }, ctx,
        incClauses, disc: discs.map((d) => ({ weight: d.weight, findings: d.findings })) };
    };
  };
  const scoreOne = scorer(base, norm, exam, false);
  const hyps: Hyp[] = [];
  LOCALIZE.forEach((rule, order) => {
    const binds: (Side | undefined)[] = rule.forEach === "side" ? [...SIDES] : [undefined];
    for (const S of binds) { const h = scoreOne(rule, order, S); if (h) hyps.push(h); }
  });

  // ---- rank (RNK-PARS-001 rev. MedBot recheck): key = fit + prior·w (log-odds, w = 1, ⚑ order of magnitude);
  // ties → rule order → side. Confidence = relative weight (softmax), capped at 0.95; always ≥ 2 hypotheses if ≥ 2 fired.
  // 0.2.2: specific rules always outrank coarse fallback rules (rules-coarse.ts). Coarse hypotheses are ranked on their own
  // (cap COARSE_CAP) only when no specific rule fired; otherwise up to 2 are appended (weight COARSE_APPENDED) for
  // abnormal findings that no kept specific hypothesis explains.
  // 0.4.0: the catch-all «nervous system, level not determinable» explains every finding by construction; it carries no
  // localizing evidence, so its key is its prior only (it never outranks the unmodelled alternative).
  const key = (h: Hyp) => (h.rule.id === CATCH_ALL ? 0 : h.fit) + RANK_RULE.weights.prior * h.prior;
  const sortH = (xs: Hyp[]) => xs.sort((a, b) => key(b) - key(a) || a.order - b.order || (a.S ?? "").localeCompare(b.S ?? ""));
  // 0.4.0 open world: a null term (key = nullKey) competes in the denominator; temperature T scales every key.
  const TEMP = RANK_RULE.temperature;
  // ALG-F-13: a sign that localizes on its own (INO, one ocular nerve, homonymous hemianopia; `clearSign`) and leaves nothing unexplained needs no
  // second concordant finding: the null term weighs less for that exam only.
  const best = sortH(hyps.filter((h) => !h.rule.coarse))[0];
  const NULL_KEY = best?.tpl.clearSign && (!best.unexplained.length || best.otherSide) ? RANK_RULE.nullKeyClear : RANK_RULE.nullKey;
  let unknown = 1;
  const rankSet = (xs: Hyp[], cap: number, minC: number) => {
    sortH(xs);
    const k0 = Math.max(xs.length ? key(xs[0]) : NULL_KEY, NULL_KEY);
    const ws = xs.map((h) => Math.exp((key(h) - k0) / TEMP));
    const wNull = Math.exp((NULL_KEY - k0) / TEMP);
    const total = ws.reduce((x, y) => x + y, 0) + wNull;
    const ranked = xs.map((h, i) => ({ h, c: Math.min(cap, h.tpl.cap ?? 1, r2(ws[i] / total)), coarse: !!h.rule.coarse }));
    // what the capped/listed hypotheses do not claim is reported as unknown too (the 0.95 cap = never more than 95 % sure)
    unknown = Math.max(r2(wNull / total), r2(1 - ranked.reduce((a, x) => a + x.c, 0)));
    // the cut at two never keeps one side and drops its equal on the other side
    const twin = (x: { h: Hyp }) => ranked.slice(0, 2).some((y) => y.h.rule.id === x.h.rule.id && key(y.h) === key(x.h));
    return ranked.filter((x, i) => i < 2 || x.c >= minC || (x.c > 0 && twin(x))).slice(0, 4);
  };
  const specific = hyps.filter((h) => !h.rule.coarse), coarseH = hyps.filter((h) => h.rule.coarse);
  let kept: { h: Hyp; c: number; coarse: boolean }[];
  if (specific.length) {
    kept = rankSet(specific, RANK_RULE.maxConfidence, 0.01);
    const covered = new Set(kept.flatMap(({ h }) => h.explains));
    const open = norm.abnormal.map((f) => f.pointer).filter((p) => !covered.has(p));
    const cand = sortH(coarseH.filter((h) => h.explains.some((p) => open.includes(p))));
    const gain = (h: Hyp) => h.explains.filter((p) => open.includes(p)).length;
    cand.sort((a, b) => gain(b) - gain(a));
    const nonCatch = cand.filter((h) => h.rule.id !== CATCH_ALL);
    for (const h of (nonCatch.length ? nonCatch : cand).slice(0, 2)) kept.push({ h, c: COARSE_APPENDED, coarse: true });
  } else kept = rankSet(coarseH, COARSE_CAP, 0.05);
  // ---- multifocal (0.3.0): can 2–3 lesions at distinct sites explain the exam clearly better than one?
  const abnormalPtrs = norm.abnormal.map((f) => f.pointer);
  let mf: ReturnType<typeof findMultifocal> = null, mfConf = 0, contested: MfResult | null = null;
  if (specific.length >= 2 && kept.length) {
    const cands: MfHyp[] = specific.map((h) => ({ idx: hyps.indexOf(h), key: key(h), prior: h.prior, explains: h.explains, hard: h.breakdown.hard,
      soft: h.breakdown.soft, incClauses: h.incClauses, discs: h.disc, site: `${h.rule.id}:${h.S ?? "-"}` }));
    mf = findMultifocal(cands, abnormalPtrs, key(kept[0].h), wt, RANK_RULE.weights, kept[0].h.explainsSpecific, kept[0].h.explains);
    if (!mf && !kept[0].coarse) {
      contested = findVetoed(cands, abnormalPtrs, key(kept[0].h), wt, RANK_RULE.weights, kept[0].h.explainsSpecific);
      if (contested) { kept[0].c = Math.min(kept[0].c, CONTESTED_CAP); unknown = Math.max(unknown, r2(1 - kept.reduce((a, k) => a + k.c, 0))); }
    }
    if (mf) {
      const k0 = Math.max(mf.key, NULL_KEY);
      const ws = [Math.exp((mf.key - k0) / TEMP), ...specific.map((h) => Math.exp((key(h) - k0) / TEMP))], wNull = Math.exp((NULL_KEY - k0) / TEMP);
      const tot = ws.reduce((a, b) => a + b, 0) + wNull;
      mfConf = Math.min(RANK_RULE.maxConfidence, r2(ws[0] / tot)); unknown = r2(wNull / tot);
      const members = mf.members.map((i) => hyps[i]);
      const rest = kept.filter((k) => !members.includes(k.h)).map((k) => ({ ...k, c: r2(k.c * (1 - mfConf)) }));
      kept = [...members.map((h) => ({ h, c: mfConf, coarse: false })), ...rest].slice(0, Math.max(4, members.length + 2));
    }
  }
  const nLesions = mf ? mf.members.length : 1;
  // ---- ALG-F-09 d: the result rests on reading flaccidity / areflexia as the acute phase of a central lesion (or, with the
  // cauda leading, on NOT reading it so). Only a second exam settles it: the confidence is capped while the acute phase is still plausible.
  const acute = kept[0] && !kept[0].coarse ? acuteReading(base, kept[0].h) : null;
  // How long THESE limbs have been flaccid (the shortest one decides): a recent flaccid limb is acute however old the onset is.
  const lasted = (acute?.limbs ?? []).map((k) => options.timing?.flaccid?.[k]).sort((a, b) => (a?.days ?? 0) - (b?.days ?? 0))[0];
  const pastWindow = (lasted?.days ?? 0) > SHOCK_WINDOW_DAYS;
  const capOn = !!acute?.cap && !(pastWindow && acute.lead === "pns");
  const timeCapped = capOn && kept[0].c > TIME_CAP;
  if (timeCapped) {
    for (const k of kept.slice(0, nLesions)) k.c = Math.min(k.c, TIME_CAP);
    if (mf) mfConf = Math.min(mfConf, TIME_CAP);
    unknown = Math.max(unknown, r2(1 - TIME_CAP - kept.slice(nLesions).filter((k) => !k.coarse).reduce((a, k) => a + k.c, 0)));
  }
  // 0.23.0: a cap on the leader (or the fixed weight of an appended coarse hypothesis) never leaves a later one with more confidence.
  for (let i = nLesions; i < kept.length; i++) kept[i].c = Math.min(kept[i].c, kept[i - 1].c);
  if (!mf) unknown = Math.max(unknown, r2(1 - kept.reduce((a, k) => a + k.c, 0)));
  // UI buckets (01 §6.2): most = rank 1 and near-ties (≥ 0.8 × top); also = ≥ 0.15; less = the rest and appended coarse.
  const c1 = kept[0]?.c ?? 0;
  const bucket = (k: { c: number; coarse: boolean }, i: number) =>
    i < nLesions && mf ? "most" : k.coarse && specific.length ? "less" : i === 0 || k.c >= 0.8 * c1 ? "most" : k.c >= 0.15 ? "also" : "less";

  // ---- reasoning chain
  const chain: any[] = [];
  const step = (stage: string, template_id: string, text: string, supporting_findings: string[], rule_ids: string[], extra: any = {}, params: Params = {}) => {
    const id = `S${chain.length + 1}`;
    chain.push({ id, stage, template_id, params, text, supporting_findings: uniq(supporting_findings), rule_ids, ...extra });
    return id;
  };
  const count = (k: string) => norm.abnormal.filter((f) => (k === "head" ? f.region === "head" : k === "global" ? f.region === "global" : f.region === "body" && f.side === k)).length;
  const nParams = { n_abnormal: norm.abnormal.length, n_head: count("head"), n_L: count("L"), n_R: count("R"), n_global: count("global") };
  const s1 = step("normalize", "nrm.side.001", render(T["nrm.side.001"][locale], nParams), norm.abnormal.map((f) => f.pointer), [NRM_RULE.id], {}, nParams);
  const signStep = new Map<string, string>();
  for (const sg of signs) {
    const rule = DERIVE.find((r) => r.id === sg.ruleId)!;
    const params = { ...sideParams(sg.bound), ...sg.params };
    signStep.set(sg.id, step("derive", rule.id.toLowerCase().replaceAll("-", "."), render(rule.text[locale], renderParams(params)), sg.cites, [rule.id], { derived_sign_ids: [sg.id] }, params));
  }
  const tplParams = (h: Hyp): { atlas: Params; label: Params } => {
    const sp: Params = h.span ? { from: segToken(h.span.from), to: segToken(h.span.to) } : {};
    const lat = toAtlasLat(h.lesion);
    const label: Params = { s: sw[h.lesion], s_f: SIDE_F[locale][h.lesion], s_lado: SIDE_LADO[locale][h.lesion], ...(h.root ? { root: h.root } : {}), ...(h.span ? { range: h.span.from === h.span.to ? h.span.from : `${h.span.from}–${h.span.to}`, sens: h.span.sens ?? h.span.to, from_seg: h.span.from } : {}),
      ...(h.S ? { S: sw[h.S], S_f: SIDE_F[locale][h.S], S_lado: SIDE_LADO[locale][h.S], O: sw[opp(h.S)], O_f: SIDE_F[locale][opp(h.S)] } : {}) };
    return { atlas: { s: lat, o: lat === "l" ? "r" : lat === "r" ? "l" : "m", ...sp, ...(h.root ? { root: h.root.toLowerCase() } : {}) }, label };
  };
  // Weights stay in params.discriminators / hypotheses[].discriminators (technical); the sentence only says for/against.
  const discText = (h: Hyp) => {
    const pro = h.discs.filter((d) => d.weight > 0).map((d) => d.label), con = h.discs.filter((d) => d.weight < 0).map((d) => d.label);
    const es = locale === "es";
    return (pro.length ? ` ${es ? "A favor" : "For"}: ${pro.join("; ")}.` : "") + (con.length ? ` ${es ? "En contra" : "Against"}: ${con.join("; ")}.` : "");
  };
  const locSteps = kept.map(({ h }) => {
    const { label } = tplParams(h);
    const stored: Params = { ...sideParams(h.S), ...h.params, lesion_side: h.lesion, ...(h.root ? { root: h.root } : {}),
      ...(h.span ? { from: h.span.from, to: h.span.to } : {}), ...(h.discs.length ? { discriminators: h.discs.map((d) => `${d.id}:${d.weight}`).join(",") } : {}) };
    const deps = h.signIds.map((d) => signStep.get(d)!).filter(Boolean);
    return step("localize", h.rule.id.toLowerCase().replaceAll("-", "."), render((h.tpl.text ?? h.rule.text)[locale], { ...renderParams(stored), ...label }) + discText(h),
      uniq([...h.cites, ...h.discs.flatMap((d) => d.findings)]), [h.rule.id], { supporting_steps: deps }, stored);
  });
  const ranking = kept.map(({ h, c }) => `${h.rule.id}:${h.fit}:${h.prior}:${c}`).join(",");
  const rankStep = kept.length ? step("rank", "rnk.pars.001", render(T["rnk.pars.001"][locale], {}), uniq(kept.flatMap(({ h }) => h.contradicting)),
    [RANK_RULE.id, ...(kept.some(({ h }) => h.discs.length) ? [RANK_RULE.discId] : [])], { supporting_steps: locSteps }, { ranking }) : undefined;

  // ---- hypotheses + highlight
  const regions: any[] = [], spans: any[] = [];
  const regionOf = new Map<number, string>(); // the rule's own region of a hypothesis named by its gyri (for ties)
  const hypotheses = kept.map(({ h, c, coarse }, i) => {
    const id = `h${i + 1}`;
    const { atlas, label } = tplParams(h);
    const A = (t: string) => render(t, atlas), L = (t: string) => render(t, label);
    const structureLabel = L(h.tpl.structure[locale]);
    const region = (h.tpl.structure as any).region?.[locale]; if (region) regionOf.set(i, shortLabel(L(region)));
    for (const hl of h.tpl.highlight) {
      if (!hl.atlas_id || (hl.when && !evalCond(hl.when, h.ctx).ok)) continue;
      const role = i === 0 ? hl.role : i < nLesions && hl.role === "lesion" ? "lesion" : hl.role === "lesion" || hl.role === "candidate" ? "candidate" : hl.role === "territory" ? "territory" : null;
      if (!role) continue;
      const isLes = role === "lesion" || role === "candidate";
      regions.push({ atlas_id: A(hl.atlas_id), role, ...(isLes ? { lesion_type: "unspecified", confidence: c } : {}), hypothesis: id,
        ...(isLes ? { label: structureLabel } : {}), ...(hl.order !== undefined && role === "pathway" ? { order: hl.order } : {}) });
    }
    for (const spn of h.tpl.spans ?? []) {
      const role = i === 0 ? spn.role : spn.role === "lesion" ? (i < nLesions ? "lesion" : "candidate") : null;
      if (!role) continue;
      const lat = spn.side === "l" || spn.side === "r" ? spn.side : spn.side === "s" ? atlas.s : atlas.o;
      spans.push({ atlas_id: `sc.${lat}.${spn.tract}`, from: spn.whole ? "c1" : atlas.from, to: spn.whole ? "s5" : atlas.to, role,
        ...(role !== "pathway" ? { lesion_type: "unspecified" } : {}), hypothesis: id });
    }
    return {
      id, rank: i + 1, level: h.tpl.level, ...(h.tpl.sublevel ? { sublevel: h.tpl.sublevel } : {}),
      ...(h.span ? { span: { from: segToken(h.span.from), to: segToken(h.span.to) } } : {}),
      side: h.lesion, structure: { ...(h.tpl.structure.atlas_id ? { atlas_id: A(h.tpl.structure.atlas_id) } : {}), label: structureLabel, short_label: shortLabel(structureLabel), ...(regionOf.has(i) ? { region: regionOf.get(i) } : {}) },
      compatibility: bucket(kept[i], i), specificity: coarse ? "coarse" : "specific",
      syndrome: h.tpl.syndrome ? { code: h.tpl.syndrome.code, label: h.tpl.syndrome[locale] } : null,
      vascular_territory: h.tpl.territory ? { atlas_id: A(h.tpl.territory.atlas_id), label: L(h.tpl.territory[locale]) } : null,
      lesion_pattern: h.tpl.lesion_pattern, lesion_type: "unspecified",
      score: h.fit, prior: h.prior, score_breakdown: { ...h.breakdown }, discriminators: h.discs,
      confidence: c, explains: h.explains, ...(h.parts.length ? { parts: h.parts } : {}), unexplained: mf && i < nLesions ? mf.unexplained : h.unexplained,
      contradicting: mf && i < nLesions ? h.contradicting.filter((p) => !mf!.explains.includes(p)) : h.contradicting,
      reasoning_step_ids: uniq([s1, ...h.signIds.map((d) => signStep.get(d)!), locSteps[i], ...(rankStep ? [rankStep] : [])]),
      rule_ids: [h.rule.id, RANK_RULE.id, ...(h.discs.length ? [RANK_RULE.discId] : [])],
    };
  });

  // ---- warnings (engine-level)
  const top = kept[0]?.h;
  const aphasia = signs.find((x) => x.code === "SIGN.APHASIA");
  if (aphasia && dom.assumed && !signs.some((x) => x.code === "SIGN.UMN_PATTERN" || x.code.startsWith("SIGN.HEMIPARESIS")) && get(exam, "/cranial_nerves/II/visual_fields/hemifield") === undefined)
    warn("ASSUMPTION_LEFT_LANGUAGE_DOMINANCE", {}, aphasia.cites);
  for (const sg of signs) if (sg.code === "SIGN.NEGLECT" && sg.bound && dom.side === opp(sg.bound)) warn("NEGLECT_IN_DOMINANT_HEMISPHERE", {}, sg.cites);
  const maybeFlaccid: string[] = [];
  for (const S of SIDES) {
    const has = (code: string) => signs.some((x) => x.code === code && x.bound === S);
    const central = PREDICATES.weakIn(base, { side: S, limb: "arm" }).ok && PREDICATES.weakIn(base, { side: S, limb: "leg" }).ok;
    if (central && !has("SIGN.UMN_PATTERN") && !has("SIGN.LMN_PATTERN")) maybeFlaccid.push(...PREDICATES.weakIn(base, { side: S }).cites);
  }
  if (maybeFlaccid.length) warn("ACUTE_PHASE_UMN_MAY_BE_FLACCID", {}, maybeFlaccid); // both sides: one notice
  if (top && top.tpl.level === "spinal_cord" && top.tpl.sublevel !== "conus") {
    if (top.span) {
      const reg = options.registry?.regions?.find((r: any) => r.id === `sc.${segToken(top.span!.from)}.m.cord`);
      const reg2 = options.registry?.regions?.find((r: any) => r.id === `sc.${segToken(top.span!.to)}.m.cord`);
      const vr = reg?.vertebral_range && reg2?.vertebral_range ? `${reg.vertebral_range[0].toUpperCase()}–${reg2.vertebral_range[1].toUpperCase()}` : (locale === "es" ? "ver registro" : "see registry");
      warn("SEGMENT_NOT_VERTEBRAL", { seg: top.span.from === top.span.to ? top.span.from : `${top.span.from}–${top.span.to}`, vert: vr });
    }
  }
  if (acute && pastWindow && acute.lead === "cns") warn("FLACCID_PERSISTS", { d: Math.round(lasted!.days / 7), since: T[lasted!.fromOnset ? "time.since.onset" : "time.since.seen"][locale] }, acute.findings);
  else if (acute && !pastWindow) {
    warn("TIME_DEPENDENT", {}, acute.findings);
    const w = warnings.find((x) => x.code === "TIME_DEPENDENT")!;
    w.time = { reading: acute.lead === "cns" ? "acute_central" : "lower_motor_neuron", would_change: T[`time.change.${acute.lead}`][locale], reexamine: acute.reexamine,
      reassess_days: [...REASSESS_DAYS], ...(options.timing?.sinceOnset !== undefined ? { days_since_onset: options.timing.sinceOnset } : {}) };
    // same message, less specific: the structured notice replaces it
    const i = warnings.findIndex((x) => x.code === "ACUTE_PHASE_UMN_MAY_BE_FLACCID");
    if (i >= 0) warnings.splice(i, 1);
  }
  for (const sg of signs) if (sg.code === "SIGN.APPENDICULAR_ATAXIA" && sg.params.sensory_checked === 0) warn("SENSORY_ATAXIA_NOT_EXCLUDED", {}, sg.cites);
  // MedBot ronda 3 Q3: fixed imaging note whenever saddle or sphincter findings exist (conus vs cauda not separable by exam).
  const sac = signs.filter((x) => x.code === "SIGN.SADDLE_SENSORY_LOSS" || x.code === "SIGN.SPHINCTER_DYSFUNCTION");
  if (sac.length) warn("CONUS_CAUDA_IMAGING", {}, uniq(sac.flatMap((x) => x.cites)));
  const mening = norm.abnormal.filter((x) => x.pointer.startsWith("/meningeal/")).map((x) => x.pointer);
  if (mening.length) warn("MENINGEAL_SIGNS", {}, mening);
  let status = norm.abnormal.length === 0 ? "insufficient_data" : kept.length === 0 ? "no_rule_matched" : specific.length ? "localized" : "low_confidence";
  // 0.4.0 «no lo sé»: the best hypothesis is weak in absolute terms or does not beat the unmodelled alternative.
  const abstain = kept.length > 0 && (c1 < RANK_RULE.abstainBelow || unknown >= c1);
  if (mf) {
    status = "multifocal";
    warn("MULTIFOCAL_LESIONS", { n: mf.members.length }, mf.explains);
    if (mf.unexplained.length) warn("UNEXPLAINED_FINDINGS", { n: mf.unexplained.length }, mf.unexplained);
  } else if (top && top.unexplained.length >= 3) { if (specific.length) status = "inconsistent_findings"; warn("MULTIFOCAL_OR_UNEXPLAINED", { n: top.unexplained.length }, top.unexplained); }
  else if (top && top.unexplained.length) warn("UNEXPLAINED_FINDINGS", { n: top.unexplained.length }, top.unexplained);
  if (contested && top) {
    const lab = (h: Hyp) => shortLabel(render(h.tpl.structure[locale], tplParams(h).label));
    warn("SINGLE_LESION_CONTESTED", { a: lab(top), b: contested.members.map((i) => lab(hyps[i])).join(" + ") }, contested.unique.flat());
  }
  if (top && !specific.length) warn("COARSE_LOCALIZATION_ONLY", {}, top.explains);
  for (const n of signNotices(exam, norm.abnormal.map((f) => f.pointer))) warn(n.code, {}, n.pointers);
  if (!norm.abnormal.length) warn("NO_ABNORMAL_FINDINGS");
  // 0.9.0: an «approximate» leading rule (MedBot PR #8: LEMS without facilitation, ocular MG without fatigability) is shown
  // as approximate (low_confidence), not localized; it still abstains below 0.3.
  const approxTop = !mf && !!top?.tpl.approximate && specific.length > 0;
  if (approxTop && c1 >= 0.3) status = "low_confidence";
  // 0.9.2 (MedBot 0.9.1 §4c): a TIE is not a localization. Two specific hypotheses with c1 − c2 < TIE_EPS (0.10), or c1 < 0.5 with different levels
  // and a real competitor (c1 < 2·c2, as in DISCRIMINATE's specMode), → low_confidence; the headline names them all; most_likely null.
  const tieIdx = !mf && (status === "localized" || status === "low_confidence") && !(abstain && !approxTop) ? findTie(kept) : [];
  if (tieIdx.length > 1 && status === "localized") status = "low_confidence";
  if (contested && status === "localized") status = "low_confidence";
  // Tied hypotheses are candidates for the 3D view, none of them «lesion».
  if (tieIdx.length > 1) { const ids = new Set(tieIdx.map((i) => `h${i + 1}`)); for (const r of [...regions, ...spans]) if (ids.has(r.hypothesis) && r.role === "lesion") r.role = "candidate"; }
  if (approxTop && c1 >= 0.3) { /* status already set */ }
  else if (abstain && !mf) { status = "undetermined"; warn("UNDETERMINED", { p: Math.round(c1 * 100), u: Math.round(unknown * 100) }); }
  // 0.9.0 MedBot PR #8 (AUT-001 d): any Horner → rule out carotid dissection if acute with neck/face pain.
  const horn = signs.filter((x) => x.code === "SIGN.HORNER");
  if (horn.length) warn("HORNER_CAROTID_DISSECTION", {}, uniq(horn.flatMap((x) => x.cites)));

  // ---- suggested exams (h1 only; pointers not present in input)
  const topS = top?.rule.forEach === "side" ? top.S : undefined;
  const suggested: any[] = (top?.tpl.suggest ?? []).map((x) => ({ ...x, pointer: subSide(x.pointer, topS) }))
    .filter((x) => (x.always || get(exam, x.pointer) === undefined) && (!x.with || kept.slice(1).some((k) => x.with!.includes(k.h.rule.id) && k.c >= 0.25)))
    .map((x) => ({ pointer: x.pointer, reason: x[locale] }));
  // 0.4.1 DISCRIMINATE («evidencia adicional», discriminate.ts): uncertain result → unexamined findings that separate the
  // differential. Candidates are ONLY findings that the competing rules themselves reference (trigger, contradictions,
  // discriminators, suggest, root muscles/reflexes; never the mere «explains» list, never the catch-all), so a suggestion is
  // always traceable to rule_ids of the differential.
  //  · specific mode (≥ 2 specific hypotheses, top-1 < 2× top-2 or «no lo sé»): each candidate is re-scored with the same
  //    scorer on the exam plus that finding (normal / abnormal); expected_gain = entropy reduction (bits), ½ / ½.
  //  · coarse mode (only coarse rules fired): the differential = the specific rules that would explain the current abnormal
  //    findings but did not fire (near-misses); candidates are ranked by how many of them reference the finding.
  const scoreOn = (e2: any) => { // re-derive signs: a hypothetical finding can create one (e.g. Babinski → UMN)
    const d2 = deriveSigns(e2); const sc = scorer(d2.base, d2.norm, d2.exam, true);
    return (h: { rule: any; order: number; S?: Side }) => { const h2 = sc(h.rule, h.order, h.S); return h2 ? key(h2) : -Infinity; };
  };
  suggested.push(...discriminate({
    kept, nSpecific: specific.length, status, multifocal: !!mf, approxTop, abnormal: norm.abnormal.map((f) => f.pointer), exam,
    already: new Set(suggested.map((x) => x.pointer)), locale, sw, key, temp: TEMP, subSide, matches,
    hypLabel: (h) => shortLabel(render(h.tpl.structure[locale], tplParams(h as Hyp).label)),
    rescore: (p, v) => { const e2 = structuredClone(exam); setPtr(e2, p, v); return scoreOn(e2); },
    scoreOnly: (set) => { const e2 = {}; for (const [p, v] of set) setPtr(e2, p, v); return scoreOn(e2); },
  }));
  // 0.2.2: zero abnormal findings → what to examine next (sections not examined, or only form defaults).
  if (!norm.abnormal.length) for (const sec of SECTIONS) if (exam?.[sec] === undefined)
    suggested.push({ pointer: `/${sec}`, reason: T[`sec.${sec}`][locale], code: "EXAMINE_SECTION" });

  // ---- certainty ladder (0.3.0): relative weights of all fired hypotheses summed up system → level → side → region → structure
  const pool = specific.length ? specific : coarseH;
  let summary: any = null;
  if (pool.length) {
    const k0 = Math.max(...pool.map(key));
    const kk = Math.max(k0, NULL_KEY);
    const lh = pool.map((h) => ({ level: h.tpl.level, sublevel: h.tpl.sublevel, side: h.lesion, span: h.span, coarse: !!h.rule.coarse,
      structure: render(h.tpl.structure[locale], tplParams(h).label), weight: Math.exp((key(h) - kk) / TEMP) }));
    summary = ladder(lh, locale, Math.exp((NULL_KEY - kk) / TEMP));
    // ALG-B-10: the ladder ranks single lesions; with a multifocal result no single-lesion rung may claim certainty (the
    // headline says «A + B» while a «seguro» rung named one structure).
    if (mf) { summary.lesions = mf.members.length; summary.confident = null; summary.most_likely = null; }
    // 0.9.0: an approximate (low_confidence) leader never gets the «seguro» rung (NeuroQA: «seguro» 99 % for a leg monoparesis).
    if (approxTop && status === "low_confidence") summary.confident = null;
    // 0.9.2: the structure rung of a CAPPED leader never claims more than its cap (MedBot 0.9.1: «seguro 0.99» next to a 0.80 cap): clamp it and re-pick the confident rung.
    // D-0.13.1: also for an APPROXIMATE capped leader (approxTop skipped it: N24 showed the cauda at 0.94 next to a 0.60 cap).
    // Only the structure rung is clamped (as in 0.9.2); level/side/region rungs keep the aggregate share, and ties are left to the tie handling.
    if (!mf && top && top.tpl.cap !== undefined && top.tpl.cap < RANK_RULE.maxConfidence && tieIdx.length <= 1) {
      const capTop = Math.min(top.tpl.cap, kept[0].c);
      let clamped = false;
      for (const st of summary.ladder) if (st.scope === "structure" && st.probability > capTop) { st.probability = capTop; clamped = true; }
      if (clamped && !approxTop) summary.confident = [...summary.ladder].reverse().find((x: any) => x.probability >= CONFIDENT) ?? null;
    }
    // ALG-F-09 d: no rung may claim more than the capped leader when only a later exam can settle the reading.
    if (capOn && !mf) for (const st of summary.ladder) if (st.probability > TIME_CAP) st.probability = TIME_CAP; // central vs peripheral: even the system is open
    // PR #27 review I-03: a CONTESTED single lesion keeps only a system-level «seguro» rung; its structure rung never exceeds the contested cap.
    if (contested) {
      summary.most_likely = null;
      const st = summary.ladder.find((x: any) => x.scope === "structure");
      if (st && st.probability > CONTESTED_CAP) st.probability = CONTESTED_CAP;
      summary.confident = (summary.ladder ?? []).find((x: any) => x.scope === "system" && x.probability >= CONFIDENT) ?? null;
    }
    // 0.9.2 tie: no single «most likely»; a confident rung that fixes a side/structure the tied hypotheses disagree on is dropped (keeps the shared system).
    if (tieIdx.length > 1) {
      summary.most_likely = null;
      const sides = new Set(tieIdx.map((i) => kept[i].h.lesion));
      const c = summary.confident;
      if (c && (sides.size > 1 || tieIdx.some((i) => kept[i].h.tpl.level !== kept[tieIdx[0]].h.tpl.level)) && c.scope !== "system") summary.confident = (summary.ladder ?? []).find((x: any) => x.scope === "system" && x.probability >= CONFIDENT) ?? null;
    }
    // 0.6.0: abstaining, but a characteristic pattern fixes system + side → say so (height open) instead of «no sé».
    if (status === "undetermined" && !mf) {
      // ALG-R-01: the frame leaves the null out ON PURPOSE. We only get here because the null won; the frame asks whether the
      // fired patterns agree on system + side. With the null it can never be reached (bench: 2 → 0 frames; central facial
      // palsy loses its frame). The cap keeps it from reading as certain. Pinned in test/frame-null.test.ts.
      const fr = top?.tpl.frame ? ladder(lh, locale, 0).ladder.find((x: any) => x.scope === "system_side") : null;
      if (fr && fr.probability >= CONFIDENT) {
        summary.frame = { ...fr, probability: Math.min(RANK_RULE.maxConfidence, fr.probability) };
        summary.indeterminate = "height";
        warn("HEIGHT_UNDETERMINED", { where: fr.label });
      } else summary.indeterminate = "side_system";
    }
  }
  // 0.4.1 headline (status → display table, docs/decisions.md): what the result title may say. Never a structure together with
  // «no puedo localizar»: undetermined → no label (height-undetermined → the system + side frame only, not a structure).
  const view = status === "insufficient_data" ? "insufficient" : status === "multifocal" ? "multifocal"
    : status === "undetermined" || status === "no_rule_matched" ? (summary?.indeterminate === "height" ? "undetermined_height" : "undetermined")
    : status === "low_confidence" ? "approximate" : "localized";
  // 0.4.3/0.9.2: a TIE (see tieIdx above) must not pick one: label = «A o B» and headline.alternatives = the tied short labels.
  const tied: string[] = [];
  if ((view === "localized" || view === "approximate") && tieIdx.length > 1) for (const i of tieIdx) { const lb = hypotheses[i]?.structure?.short_label as string | undefined; if (lb && !tied.includes(lb)) tied.push(lb); }
  // 0.25.0: «A, B y C o D» is ambiguous, so a tie names the region of a cortical lesion without its gyri (unless two regions are the same)
  const tieRegions = tieIdx.map((i) => { const h: any = hypotheses[i]; return regionOf.get(i) ?? (h?.parts ? h.structure.short_label.split(": ")[0] : h?.structure?.short_label); });
  if (tied.length > 1 && tied.length === tieIdx.length && new Set(tieRegions).size === tied.length) tied.splice(0, tied.length, ...tieRegions);
  const lcFirst = (t: string) => (/^[A-ZÁÉÍÓÚÑ][a-záéíóúñ]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);
  const tieLabel = tied.length > 1 ? tied.map((t, i) => (i ? lcFirst(t) : t)).reduce((a, b, i, arr) => (i === 0 ? b : `${a}${i === arr.length - 1 ? (locale === "es" ? " o " : " or ") : ", "}${b}`), "") : null;
  const headline: any = { view, label: view === "localized" || view === "approximate" ? tieLabel ?? hypotheses[0]?.structure.short_label ?? null
    : view === "multifocal" ? hypotheses.slice(0, nLesions).map((h: any) => h.structure.short_label).join(" + ")
    : view === "undetermined_height" ? summary?.frame?.label ?? null : null,
    ...(tied.length > 1 ? { alternatives: tied } : {}) };
  const registry_version = options.registry?.registry_version ?? DEFAULT_REGISTRY_VERSION;
  const h1 = kept[0];
  const camera = h1 && h1.h.tpl.camera.focus ? { focus: render(h1.h.tpl.camera.focus, tplParams(h1.h).atlas), view: render(h1.h.tpl.camera.view, tplParams(h1.h).atlas) } : undefined;
  return {
    schema_version: SCHEMA_VERSION, registry_version, exam_id: examIn?.meta?.exam_id ?? "unknown",
    engine: { version: ENGINE_VERSION, ruleset_version: RULESET_VERSION }, status, headline,
    derived_signs: signs.map((x) => ({ id: x.id, code: x.code, ...(x.bodySide ? { body_side: x.bodySide } : {}), supporting_findings: x.cites, rule_id: x.ruleId })),
    hypotheses, reasoning_chain: chain,
    highlight: { schema: "neuroloc.highlight/0.1", registry_version, case_id: exam?.meta?.exam_id ?? "unknown", regions,
      ...(spans.length ? { spans } : {}), ...(camera ? { camera_hint: camera } : {}), ...(h1 ? { layers_hint: h1.h.tpl.layers } : {}) },
    suggested_exams: suggested, warnings, ...(kept.length ? { unknown_mass: unknown } : {}),
    ...(mf ? { multifocal: { lesions: mf.members.map((_, i) => `h${i + 1}`), confidence: mfConf, score: mf.fit, prior: mf.prior,
      explains: mf.explains, unexplained: mf.unexplained, unique: mf.unique } } : {}),
    ...(summary ? { summary } : {}),
  };
};
