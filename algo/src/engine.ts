// NeuroLoc engine: normalize → derive signs → localize → discriminators → rank → output (localization schema 0.2.1).
// Deterministic: rule order, side order (L, R) and stable sorting fix every tie.
import { normalize, opp, SIDES, get, type Side, type Fact } from "./normalize.ts";
import { PREDICATES, dominantHemisphere, type Ctx, type Sign, type Params } from "./predicates.ts";
import { DERIVE, LOCALIZE, RANK_RULE, NRM_RULE, type Cond, type LocRule, type HypTemplate } from "./rules.ts";
import { DISCRIMINATORS } from "./discriminators.ts";
import { RADIC_ROOTS } from "./data/roots.ts";
import { MUSCLES } from "./data/muscles.ts";
import { segIndex, segShift, segToken } from "./segments.ts";
import { APHASIA_NAME, NERVE_NAME, SIDE_F, SIDE_LADO, SIDE_WORD, TOWARD, T, W, render, type Locale } from "./i18n.ts";

export const SCHEMA_VERSION = "0.2.1";
export const ENGINE_VERSION = "0.2.0";
export const RULESET_VERSION = "0.2.1";
/** Fallback when no registry is passed (= pinned version; explicit bump to 0.4.2-draft). */
export const DEFAULT_REGISTRY_VERSION = "0.4.2-draft";
/** Registry version the test suite is pinned to. Bump only with an explicit change and green tests (VP P3). */
export const TESTED_REGISTRY_VERSION = "0.4.2-draft";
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
const cordSpan = (ctx: Ctx, dcSides: Side[], sttSides: Side[]): { from: string; to: string } | null => {
  const pick = (mods: string[], sides: Side[]) => sides.flatMap((s) => mods.map((m) => ctx.norm.levels[m]?.[s]?.segment)).filter(Boolean)
    .sort((a, b) => segIndex(a!) - segIndex(b!))[0];
  const dc = pick(["vibration", "proprioception"], dcSides), stt = pick(["pain_temp"], sttSides);
  if (stt && dc) {
    const lo = segShift(stt, -2), hi = segIndex(segShift(stt, -1)) < segIndex(dc) ? segShift(stt, -1) : dc;
    return segIndex(lo) <= segIndex(hi) ? { from: lo, to: hi } : { from: dc, to: dc };
  }
  if (stt) return { from: segShift(stt, -2), to: segShift(stt, -1) };
  if (dc) return { from: dc, to: dc };
  const lt = pick(["light_touch"], ["L", "R"]);
  return lt ? { from: segShift(lt, -1), to: lt } : null;
};

interface DiscHit { id: string; weight: number; label: string; findings: string[]; }
interface Hyp {
  rule: LocRule; order: number; S?: Side; root?: string; tpl: HypTemplate; lesion: SideCode; span?: { from: string; to: string };
  explains: string[]; unexplained: string[]; contradicting: string[]; signIds: string[]; cites: string[]; discs: DiscHit[];
  breakdown: { explained: number; unexplained: number; hard: number; incompatible: number; soft: number; discriminators: number };
  fit: number; prior: number; params: Params; ctx: Ctx;
}

export const localize = (exam: any, options: Options = {}): any => {
  const locale: Locale = exam?.meta?.locale === "en" ? "en" : "es";
  const sw = SIDE_WORD[locale];
  const norm = normalize(exam);
  const signs: Sign[] = [];
  const base: Ctx = { exam, norm, signs };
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

  // ---- derive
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

  // ---- localize
  const dom = dominantHemisphere(exam);
  const abnormalSet = new Set(norm.abnormal.map((f) => f.pointer));
  const hyps: Hyp[] = [];
  LOCALIZE.forEach((rule, order) => {
    const binds: (Side | undefined)[] = rule.forEach === "side" ? [...SIDES] : [undefined];
    for (const S of binds) {
      const ctx: Ctx = { ...base, S, root: rule.root };
      const r = evalCond(rule.when, ctx);
      if (!r.ok) continue;
      let tpl: HypTemplate = rule.hyp;
      for (const v of rule.variants ?? []) if (evalCond(v.when, ctx).ok) { tpl = { ...tpl, ...v.set }; break; }
      const lesion: SideCode = tpl.lesionSide === "ipsi" ? S! : tpl.lesionSide === "contra" ? opp(S!) : tpl.lesionSide === "bilateral" ? "bilateral"
        : tpl.lesionSide === "midline" ? "midline" : dom.side;
      if (tpl.lesionSide === "dominant" && S && lesion !== opp(S)) { warn("CROSSED_APHASIA", {}, r.cites.filter((p) => p.startsWith("/mental_status"))); continue; }
      let span: Hyp["span"];
      if (typeof tpl.span === "object") span = { ...tpl.span };
      if (tpl.span === "root") span = { from: rule.root!, to: rule.root! };
      if (tpl.span === "hemicord") span = cordSpan(ctx, [S!], [opp(S!)]) ?? undefined;
      if (tpl.span === "transverse") span = cordSpan(ctx, ["L", "R"], ["L", "R"]) ?? undefined;
      if (tpl.span && !span) continue;
      const rootMuscles = rule.root ? MUSCLES.filter((m) => m.roots.includes(rule.root!)).map((m) => m.id) : [];
      const globs = tpl.explains.flatMap((g) => g.includes("{ROOT_MUSCLES}") ? rootMuscles.map((m) => g.replace("{ROOT_MUSCLES}", m)) : [g]).map((g) => subSide(g, S));
      const bd = { explained: 0, unexplained: 0, hard: 0, incompatible: 0, soft: 0, discriminators: 0 };
      const contra: string[] = [];
      for (const c of tpl.contradicts) {
        const e = evalCond(c.when, ctx);
        if (!e.ok) continue;
        // incompatible = abnormal findings the hypothesis cannot produce; soft/hard = expected finding examined and normal.
        const cites = uniq(e.cites).filter((p) => norm.facts.has(p) && (c.kind === "incompatible" ? abnormalSet.has(p) : !abnormalSet.has(p)));
        contra.push(...cites);
        if (c.kind === "incompatible") bd.incompatible += Math.max(1, cites.length);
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
        const findings = uniq(e.cites).filter((p) => norm.facts.has(p));
        discs.push({ id: d.id, weight: d.weight, label: def[locale], findings });
        bd.discriminators += d.weight;
        // never strips findings the hypothesis itself explains (they stay explained).
        if (d.weight < 0) contra.push(...findings.filter((p) => !matches(globs, p)));
      }
      bd.discriminators = r2(bd.discriminators);
      const contraSet = new Set(contra);
      const explains = norm.abnormal.filter((f: Fact) => !contraSet.has(f.pointer) && matches(globs, f.pointer)).map((f) => f.pointer);
      const unexplained = norm.abnormal.filter((f) => !contraSet.has(f.pointer) && !explains.includes(f.pointer)).map((f) => f.pointer);
      bd.explained = explains.length; bd.unexplained = unexplained.length;
      const w = RANK_RULE.weights;
      const fit = r2(bd.explained * w.explained - bd.unexplained * w.unexplained - bd.hard * w.hard - bd.incompatible * w.incompatible - bd.soft * w.soft + bd.discriminators);
      hyps.push({ rule, order, S, root: rule.root, tpl, lesion, span, explains, unexplained, contradicting: uniq(contra), signIds: uniq(r.signIds),
        cites: uniq(r.cites), discs, breakdown: bd, fit, prior: tpl.prior, params: { ...r.params }, ctx });
    }
  });

  // ---- rank (RNK-PARS-001 rev. MedBot recheck): key = fit + prior·w (log-odds, w = 1, ⚑ order of magnitude);
  // ties → rule order → side. Confidence = relative weight (softmax), capped at 0.95; always ≥ 2 hypotheses if ≥ 2 fired.
  const key = (h: Hyp) => h.fit + RANK_RULE.weights.prior * h.prior;
  hyps.sort((a, b) => key(b) - key(a) || a.order - b.order || (a.S ?? "").localeCompare(b.S ?? ""));
  const ws = hyps.map((h) => Math.exp(key(h) - (hyps.length ? key(hyps[0]) : 0)));
  const total = ws.reduce((x, y) => x + y, 0);
  const conf = ws.map((x) => Math.min(RANK_RULE.maxConfidence, r2(x / total)));
  const kept = hyps.map((h, i) => ({ h, c: conf[i] })).filter((x, i) => i < 2 || x.c >= 0.01).slice(0, 4);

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
    const label: Params = { s: sw[h.lesion], s_f: SIDE_F[locale][h.lesion], s_lado: SIDE_LADO[locale][h.lesion], ...(h.root ? { root: h.root } : {}), ...(h.span ? { range: h.span.from === h.span.to ? h.span.from : `${h.span.from}–${h.span.to}` } : {}) };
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
  const hypotheses = kept.map(({ h, c }, i) => {
    const id = `h${i + 1}`;
    const { atlas, label } = tplParams(h);
    const A = (t: string) => render(t, atlas), L = (t: string) => render(t, label);
    const structureLabel = L(h.tpl.structure[locale]);
    for (const hl of h.tpl.highlight) {
      if (hl.when && !evalCond(hl.when, h.ctx).ok) continue;
      const role = i === 0 ? hl.role : hl.role === "lesion" ? "candidate" : hl.role === "territory" ? "territory" : null;
      if (!role) continue;
      const isLes = role === "lesion" || role === "candidate";
      regions.push({ atlas_id: A(hl.atlas_id), role, ...(isLes ? { lesion_type: "unspecified", confidence: c } : {}), hypothesis: id,
        ...(isLes ? { label: structureLabel } : {}), ...(hl.order !== undefined && role === "pathway" ? { order: hl.order } : {}) });
    }
    for (const spn of h.tpl.spans ?? []) {
      const role = i === 0 ? spn.role : spn.role === "lesion" ? "candidate" : null;
      if (!role) continue;
      const lat = spn.side === "s" ? atlas.s : atlas.o;
      spans.push({ atlas_id: `sc.${lat}.${spn.tract}`, from: spn.whole ? "c1" : atlas.from, to: spn.whole ? "s5" : atlas.to, role,
        ...(role !== "pathway" ? { lesion_type: "unspecified" } : {}), hypothesis: id });
    }
    return {
      id, rank: i + 1, level: h.tpl.level, ...(h.tpl.sublevel ? { sublevel: h.tpl.sublevel } : {}),
      ...(h.span ? { span: { from: segToken(h.span.from), to: segToken(h.span.to) } } : {}),
      side: h.lesion, structure: { atlas_id: A(h.tpl.structure.atlas_id), label: structureLabel },
      syndrome: h.tpl.syndrome ? { code: h.tpl.syndrome.code, label: h.tpl.syndrome[locale] } : null,
      vascular_territory: h.tpl.territory ? { atlas_id: A(h.tpl.territory.atlas_id), label: L(h.tpl.territory[locale]) } : null,
      lesion_pattern: h.tpl.lesion_pattern, lesion_type: "unspecified",
      score: h.fit, prior: h.prior, score_breakdown: { ...h.breakdown }, discriminators: h.discs,
      confidence: c, explains: h.explains, unexplained: h.unexplained, contradicting: h.contradicting,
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
  if (top && top.tpl.level === "spinal_cord") {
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
  let status = norm.abnormal.length === 0 ? "insufficient_data" : kept.length === 0 ? "no_rule_matched" : "localized";
  if (top && top.unexplained.length >= 3) { status = "inconsistent_findings"; warn("MULTIFOCAL_OR_UNEXPLAINED", { n: top.unexplained.length }, top.unexplained); }

  // ---- suggested exams (h1 only; pointers not present in input)
  const suggested = (top?.tpl.suggest ?? []).filter((x) => get(exam, x.pointer) === undefined).map((x) => ({ pointer: x.pointer, reason: x[locale] }));

  const registry_version = options.registry?.registry_version ?? DEFAULT_REGISTRY_VERSION;
  const h1 = kept[0];
  const camera = h1 ? { focus: render(h1.h.tpl.camera.focus, tplParams(h1.h).atlas), view: render(h1.h.tpl.camera.view, tplParams(h1.h).atlas) } : undefined;
  return {
    schema_version: SCHEMA_VERSION, registry_version, exam_id: exam?.meta?.exam_id ?? "unknown",
    engine: { version: ENGINE_VERSION, ruleset_version: RULESET_VERSION }, status,
    derived_signs: signs.map((x) => ({ id: x.id, code: x.code, ...(x.bodySide ? { body_side: x.bodySide } : {}), supporting_findings: x.cites, rule_id: x.ruleId })),
    hypotheses, reasoning_chain: chain,
    highlight: { schema: "neuroloc.highlight/0.1", registry_version, case_id: exam?.meta?.exam_id ?? "unknown", regions,
      ...(spans.length ? { spans } : {}), ...(camera ? { camera_hint: camera } : {}), ...(h1 ? { layers_hint: h1.h.tpl.layers } : {}) },
    suggested_exams: suggested, warnings,
  };
};
