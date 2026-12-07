// NeuroLoc engine: normalize → derive signs → localize → discriminators → rank → output (localization schema 0.4.2).
// Deterministic: rule order, side order (L, R) and stable sorting fix every tie.
import { normalize, opp, SIDES, get, mrc, type Side, type Fact } from "./normalize.ts";
import { PREDICATES, dominantHemisphere, type Ctx, type Sign, type Params } from "./predicates.ts";
import { DERIVE, LOCALIZE, RANK_RULE, NRM_RULE, type Cond, type LocRule, type HypTemplate } from "./rules.ts";
import { DISCRIMINATORS } from "./discriminators.ts";
import { CATCH_ALL } from "./rules-coarse.ts";
import { RADIC_ROOTS } from "./data/roots.ts";
import { MUSCLES } from "./data/muscles.ts";
import { segIndex, segShift, segToken } from "./segments.ts";
import { findMultifocal, type MfHyp } from "./multifocal.ts";
import { ladder, CONFIDENT } from "./summary.ts";
import { DISC_MAX, DISC_CANDIDATES, DISC_MIN_GAIN, DISC_COMPETE, clueGlobs, globRe, examTemplate, shortLabel, entropy } from "./discriminate.ts";
import { LEAVES } from "./data/leaves.ts";
import { APHASIA_NAME, NERVE_NAME, SIDE_F, SIDE_LADO, SIDE_WORD, TOWARD, T, W, render, type Locale } from "./i18n.ts";

/** Weight of one abnormal finding as evidence: weak evidence counts half. MedBot ronda 3 (RNK-PARS-001): MRC 4+/5−; 0.3.0: "mild" cognitive severity. */
export const evidenceWeight = (exam: any, ptr: string): number => {
  if (ptr.startsWith("/motor/groups/") || ptr.startsWith("/cranial_nerves/XI/")) { const m = mrc(get(exam, ptr)); return m && !m.definite ? 0.5 : 1; }
  return ptr.startsWith("/mental_status/") && get(exam, ptr) === "mild" ? 0.5 : 1;
};
/** Two specific hypotheses closer than this are a tie: low_confidence, the headline names both, most_likely null (0.4.3 / 0.9.2). */
const TIE_EPS = 0.10;
export const SCHEMA_VERSION = "0.4.3";
export const ENGINE_VERSION = "0.6.0";
export const RULESET_VERSION = "0.9.2";
/** Coarse fallback (0.2.2): confidence cap when only coarse hypotheses exist, and fixed weight of a coarse hypothesis appended after specific ones. */
export const COARSE_CAP = 0.5;
export const COARSE_APPENDED = 0.05;
/** Fallback when no registry is passed (= pinned version; explicit bump to 0.4.3-draft). */
export const DEFAULT_REGISTRY_VERSION = "0.4.3-draft";
/** Registry version the test suite is pinned to. Bump only with an explicit change and green tests (VP P3). */
export const TESTED_REGISTRY_VERSION = "0.4.3-draft";
export interface Options { registry?: { registry_version: string; regions: any[] }; }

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
const matches = (globs: string[], p: string) => globs.some((g) => globMatch(g.split("/").slice(1), p.split("/").slice(1)));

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
  explains: string[]; unexplained: string[]; contradicting: string[]; signIds: string[]; cites: string[]; discs: DiscHit[];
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
export const deriveSigns = (examIn: any) => {
  const exam = stripDefaults(examIn);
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
  const warnings: { code: string; text: string; pointers?: string[] }[] = [];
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
      if (tpl.span === "transverse") span = cordSpan(ctx, ["L", "R"], ["L", "R"]) ?? undefined;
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
      const contraSet = new Set(contra);
      const explains = norm.abnormal.filter((f: Fact) => !contraSet.has(f.pointer) && matches(globs, f.pointer)).map((f) => f.pointer);
      const unexplained = norm.abnormal.filter((f) => !contraSet.has(f.pointer) && !explains.includes(f.pointer)).map((f) => f.pointer);
      // MedBot ronda 3 (RNK-PARS-001): findings that are only weak evidence (MRC 4+/5−) weigh 0.5.
      bd.explained = r2(explains.reduce((a, x) => a + wt(x), 0)); bd.unexplained = r2(unexplained.reduce((a, x) => a + wt(x), 0));
      const w = RANK_RULE.weights;
      const fit = r2(bd.explained * w.explained - bd.unexplained * w.unexplained - bd.hard * w.hard - bd.incompatible * w.incompatible - bd.soft * w.soft + bd.discriminators);
      return { rule, order, S, root: rule.root, tpl, lesion, span, explains, unexplained, contradicting: uniq(contra), signIds: uniq(r.signIds),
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
  const TEMP = RANK_RULE.temperature, NULL_KEY = RANK_RULE.nullKey;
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
    return ranked.filter((x, i) => i < 2 || x.c >= minC).slice(0, 4);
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
  let mf: ReturnType<typeof findMultifocal> = null, mfConf = 0;
  if (specific.length >= 2 && kept.length) {
    const cands: MfHyp[] = specific.map((h) => ({ idx: hyps.indexOf(h), key: key(h), prior: h.prior, explains: h.explains, hard: h.breakdown.hard,
      soft: h.breakdown.soft, incClauses: h.incClauses, discs: h.disc, site: `${h.rule.id}:${h.S ?? "-"}` }));
    mf = findMultifocal(cands, abnormalPtrs, key(kept[0].h), wt, RANK_RULE.weights);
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
    return step("localize", h.rule.id.toLowerCase().replaceAll("-", "."), render(h.rule.text[locale], { ...renderParams(stored), ...label }) + discText(h),
      uniq([...h.cites, ...h.discs.flatMap((d) => d.findings)]), [h.rule.id], { supporting_steps: deps }, stored);
  });
  const ranking = kept.map(({ h, c }) => `${h.rule.id}:${h.fit}:${h.prior}:${c}`).join(",");
  const rankStep = kept.length ? step("rank", "rnk.pars.001", render(T["rnk.pars.001"][locale], {}), uniq(kept.flatMap(({ h }) => h.contradicting)),
    [RANK_RULE.id, ...(kept.some(({ h }) => h.discs.length) ? [RANK_RULE.discId] : [])], { supporting_steps: locSteps }, { ranking }) : undefined;

  // ---- hypotheses + highlight
  const regions: any[] = [], spans: any[] = [];
  const hypotheses = kept.map(({ h, c, coarse }, i) => {
    const id = `h${i + 1}`;
    const { atlas, label } = tplParams(h);
    const A = (t: string) => render(t, atlas), L = (t: string) => render(t, label);
    const structureLabel = L(h.tpl.structure[locale]);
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
      side: h.lesion, structure: { ...(h.tpl.structure.atlas_id ? { atlas_id: A(h.tpl.structure.atlas_id) } : {}), label: structureLabel, short_label: shortLabel(structureLabel) },
      compatibility: bucket(kept[i], i), specificity: coarse ? "coarse" : "specific",
      syndrome: h.tpl.syndrome ? { code: h.tpl.syndrome.code, label: h.tpl.syndrome[locale] } : null,
      vascular_territory: h.tpl.territory ? { atlas_id: A(h.tpl.territory.atlas_id), label: L(h.tpl.territory[locale]) } : null,
      lesion_pattern: h.tpl.lesion_pattern, lesion_type: "unspecified",
      score: h.fit, prior: h.prior, score_breakdown: { ...h.breakdown }, discriminators: h.discs,
      confidence: c, explains: h.explains, unexplained: mf && i < nLesions ? mf.unexplained : h.unexplained,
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
  for (const S of SIDES) {
    const has = (code: string) => signs.some((x) => x.code === code && x.bound === S);
    const central = PREDICATES.weakIn(base, { side: S, limb: "arm" }).ok && PREDICATES.weakIn(base, { side: S, limb: "leg" }).ok;
    if (central && !has("SIGN.UMN_PATTERN") && !has("SIGN.LMN_PATTERN")) warn("ACUTE_PHASE_UMN_MAY_BE_FLACCID", {}, PREDICATES.weakIn(base, { side: S }).cites);
  }
  if (top && top.tpl.level === "spinal_cord" && top.tpl.sublevel !== "conus") {
    const fl = SIDES.flatMap((S) => PREDICATES.flaccid(base, { side: S, limb: "leg" }).cites);
    if (fl.length && !signs.some((x) => x.code === "SIGN.UMN_PATTERN")) warn("SPINAL_SHOCK_POSSIBLE", {}, fl);
    if (top.span) {
      const reg = options.registry?.regions?.find((r: any) => r.id === `sc.${segToken(top.span!.from)}.m.cord`);
      const reg2 = options.registry?.regions?.find((r: any) => r.id === `sc.${segToken(top.span!.to)}.m.cord`);
      const vr = reg?.vertebral_range && reg2?.vertebral_range ? `${reg.vertebral_range[0].toUpperCase()}–${reg2.vertebral_range[1].toUpperCase()}` : (locale === "es" ? "ver registro" : "see registry");
      warn("SEGMENT_NOT_VERTEBRAL", { seg: top.span.from === top.span.to ? top.span.from : `${top.span.from}–${top.span.to}`, vert: vr });
    }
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
  if (top && !specific.length) warn("COARSE_LOCALIZATION_ONLY", {}, top.explains);
  if (!norm.abnormal.length) warn("NO_ABNORMAL_FINDINGS");
  // 0.9.0: an «approximate» leading rule (MedBot PR #8: LEMS without facilitation, ocular MG without fatigability) is shown
  // as approximate (low_confidence), not localized; it still abstains below 0.3.
  const approxTop = !mf && !!top?.tpl.approximate && specific.length > 0;
  if (approxTop && c1 >= 0.3) status = "low_confidence";
  // 0.9.2 (MedBot 0.9.1 §4c): a TIE is not a localization. Two specific hypotheses with c1 − c2 < TIE_EPS (0.10), or c1 < 0.5 with different levels
  // and a real competitor (c1 < 2·c2, as in DISCRIMINATE's specMode), → low_confidence; the headline names them all; most_likely null.
  const spec2 = kept.map((k, i) => ({ k, i })).filter((x) => !x.k.coarse);
  let tieIdx: number[] = [];
  if (!mf && spec2.length >= 2 && (status === "localized" || status === "low_confidence") && !(abstain && !approxTop)) {
    const [a, b] = [spec2[0], spec2[1]], d = a.k.c - b.k.c;
    if (d < TIE_EPS) tieIdx = spec2.slice(0, 3).filter((x) => a.k.c - x.k.c < TIE_EPS).map((x) => x.i);
    else if (a.k.c < 0.5 && a.k.h.tpl.level !== b.k.h.tpl.level && a.k.c < 2 * b.k.c) tieIdx = [a.i, b.i];
    if (tieIdx.length > 1 && status === "localized") status = "low_confidence";
  }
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
  const ids = kept.map((k, i) => ({ ...k, id: `h${i + 1}` }));
  const comp = ids.filter((k) => !k.coarse && k.h.rule.id !== CATCH_ALL).slice(0, DISC_COMPETE);
  const boundOf = (h: { rule: LocRule; S?: Side }) => (h.rule.forEach !== "side" ? undefined : h.S);
  const specMode = !mf && comp.length >= 2 && (comp[0].c < 2 * comp[1].c || status === "undetermined");
  const coarseMode = !mf && (!specific.length || (approxTop && status === "low_confidence")) && norm.abnormal.length > 0;
  if (specMode || coarseMode) {
    // the differential: (rule, template, bound side, hypothesis id if it fired)
    let diff: { rule: LocRule; tpl: HypTemplate; S?: Side; id?: string }[];
    if (specMode) diff = comp.map((k) => ({ rule: k.h.rule, tpl: k.h.tpl, S: boundOf(k.h), id: k.id }));
    // approximate leader: its own differential (fired specific rules) says which unexamined finding would confirm it
    else if (specific.length) diff = comp.map((k) => ({ rule: k.h.rule, tpl: k.h.tpl, S: boundOf(k.h), id: k.id }));
    else {
      const ab = norm.abnormal.map((f) => f.pointer);
      const near: { rule: LocRule; tpl: HypTemplate; S?: Side; n: number; order: number }[] = [];
      LOCALIZE.forEach((rule, order) => {
        if (rule.coarse) return;
        for (const S of (rule.forEach === "side" ? [...SIDES] : [undefined]) as (Side | undefined)[]) {
          const globs = rule.hyp.explains.filter((g) => !g.includes("{ROOT_MUSCLES}") && g !== "/**").map((g) => subSide(g, S));
          const n = ab.filter((p) => matches(globs, p)).length;
          if (n) near.push({ rule, tpl: rule.hyp, S, n, order });
        }
      });
      near.sort((x, y) => y.n - x.n || y.tpl.prior - x.tpl.prior || x.order - y.order || (x.S ?? "").localeCompare(y.S ?? ""));
      diff = near.slice(0, DISC_COMPETE);
    }
    const clues = diff.map((d) => clueGlobs(d.rule, d.tpl, d.S)).map((m) => [...m].map(([g, w]) => ({ re: globRe(g), w })));
    const refs = (p: string) => diff.map((d, i) => ({ d, w: clues[i].reduce((a, c) => Math.max(a, c.re.test(p) ? c.w : 0), 0) })).filter((x) => x.w > 0);
    const already = new Set(suggested.map((x) => x.pointer));
    const cands = LEAVES.filter((x) => get(exam, x.p) === undefined && !already.has(x.p))
      .map((x) => { const r = refs(x.p); const by = new Map<string, number>(); for (const y of r) by.set(y.d.rule.id, Math.max(by.get(y.d.rule.id) ?? 0, y.w));
        return { x, r, s: [...by.values()].reduce((a, w) => a + w, 0) }; })
      .filter((c) => c.s > 0).sort((a, b) => b.s - a.s || (a.x.p < b.x.p ? -1 : 1)).slice(0, DISC_CANDIDATES);
    const setPtr = (o: any, ptr: string, v: unknown) => {
      const ks = ptr.split("/").slice(1); let c = o;
      for (const k of ks.slice(0, -1)) c = c[k] = c[k] && typeof c[k] === "object" ? c[k] : {};
      c[ks[ks.length - 1]] = structuredClone(v);
    };
    const lab = (rule: LocRule, tpl: HypTemplate, S?: Side) => {
      const lesion: SideCode = tpl.lesionSide === "ipsi" ? S! : tpl.lesionSide === "contra" ? opp(S!) : tpl.lesionSide === "bilateral" ? "bilateral" : tpl.lesionSide === "midline" ? "midline" : S ? opp(S) : "midline";
      const L: Params = { s: sw[lesion], s_f: SIDE_F[locale][lesion], s_lado: SIDE_LADO[locale][lesion], ...(rule.root ? { root: rule.root } : {}), ...(S ? { S: sw[S], S_f: SIDE_F[locale][S], S_lado: SIDE_LADO[locale][S], O: sw[opp(S)], O_f: SIDE_F[locale][opp(S)] } : {}) };
      // near-miss templates may need span/root params that only exist once the rule fires: drop unresolved placeholders
      return shortLabel(render(tpl.structure[locale], L).replace(/\s*\{[A-Za-z_]+\}/g, ""));
    };
    const hlab = (id: string | null) => { const k = comp.find((x) => x.id === id); return k ? shortLabel(render(k.h.tpl.structure[locale], tplParams(k.h).label)) : "—"; };
    const es = locale === "es";
    const picks: any[] = [];
    if (specMode) {
      const H0 = entropy(comp.map(({ h }) => key(h)), TEMP);
      const outcome = (p: string, v: unknown) => {
        const e2 = structuredClone(exam); setPtr(e2, p, v);
        const d2 = deriveSigns(e2); // re-derive signs: a hypothetical finding can create one (e.g. Babinski → UMN)
        const sc = scorer(d2.base, d2.norm, d2.exam, true);
        const ks = comp.map(({ h }) => { const h2 = sc(h.rule, h.order, h.S); return h2 ? key(h2) : -Infinity; });
        const best = ks.reduce((bi, k, i) => (k > ks[bi] ? i : bi), 0);
        return { H: entropy(ks, TEMP), top: Number.isFinite(ks[best]) ? comp[best].id : null };
      };
      for (const c of cands) {
        const on = outcome(c.x.p, c.x.n), oa = outcome(c.x.p, c.x.a[0]);
        const gain = r2(H0 - 0.5 * on.H - 0.5 * oa.H);
        if (gain >= DISC_MIN_GAIN) picks.push({ ...c, gain, on, oa });
      }
      picks.sort((a, b) => b.gain - a.gain || (a.x.p < b.x.p ? -1 : 1));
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
      if (specMode) suggested.push({ ...base,
        reason: es ? `Ayuda a distinguir «${hlab(comp[0].id)}» de «${hlab(comp[1].id)}»: si es normal → ${hlab(pk.on.top)}; si está alterado → ${hlab(pk.oa.top)}.`
          : `Helps tell «${hlab(comp[0].id)}» from «${hlab(comp[1].id)}»: if normal → ${hlab(pk.on.top)}; if abnormal → ${hlab(pk.oa.top)}.`,
        discriminates: comp.map((k) => k.id), expected_gain: pk.gain,
        ...(pk.on.top ? { if_normal: pk.on.top } : {}), ...(pk.oa.top ? { if_abnormal: pk.oa.top } : {}) });
      else {
        const names = uniq(pk.r.map((y: any) => lab(y.d.rule, y.d.tpl, y.d.S) as string)).slice(0, 2).map((x) => `«${x}»`).join(es ? " o " : " or ");
        suggested.push({ ...base, reason: es ? `Hallazgo que la exploración aún no permite localizar: esta prueba orienta hacia ${names} o lo descarta.` : `The exam cannot localize yet: this test points towards ${names} or argues against it.` });
      }
    }
  }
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
    if (mf) summary.lesions = mf.members.length;
    // 0.9.0: an approximate (low_confidence) leader never gets the «seguro» rung (NeuroQA: «seguro» 99 % for a leg monoparesis).
    if (approxTop && status === "low_confidence") summary.confident = null;
    // 0.9.2: the structure rung of a CAPPED leader never claims more than its cap (MedBot 0.9.1: «seguro 0.99» next to a 0.80 cap): clamp it and re-pick the confident rung.
    if (!mf && !approxTop && top && top.tpl.cap !== undefined && top.tpl.cap < RANK_RULE.maxConfidence) {
      const st = summary.ladder.find((x: any) => x.scope === "structure");
      if (st && st.probability > top.tpl.cap) { st.probability = top.tpl.cap; summary.confident = [...summary.ladder].reverse().find((x: any) => x.probability >= CONFIDENT) ?? null; }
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
