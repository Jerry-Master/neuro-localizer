// Stage 7: engine-level warnings and the result status (localized, low_confidence, undetermined, multifocal…), including
// ties (TIE_EPS) and contested single lesions. The order of the warnings is part of the output: keep it.
import { get, opp, SIDES } from "../normalize.ts";
import { signNotices } from "../signs-data.ts";
import { PREDICATES, dominantHemisphere } from "../predicates.ts";
import { RANK_RULE } from "../rules.ts";
import { segToken } from "../segments.ts";
import { REASSESS_DAYS, type Timing } from "../temporal.ts";
import { T, render, type Locale } from "../i18n.ts";
import { shortLabel } from "../discriminate.ts";
import { uniq } from "./eval.ts";
import type { Hyp, Warn } from "./score.ts";
import type { Ranked } from "./rank.ts";
import type { Built } from "./hypotheses.ts";
import type { TextFns } from "./text.ts";
import type { Derived } from "./derive.ts";

/** Two specific hypotheses closer than this are a tie: low_confidence, the headline names both, most_likely null (D-0.9.2). */
const TIE_EPS = 0.10;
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

export interface Warning { code: string; text: string; pointers?: string[]; time?: any }
export interface StatusInput {
  d: Derived; dom: ReturnType<typeof dominantHemisphere>; hyps: Hyp[]; rk: Ranked; built: Built; locale: Locale; tx: TextFns;
  warn: Warn; warnings: Warning[]; registry?: { regions?: any[] }; timing?: Timing;
}

export const resultStatus = (i: StatusInput) => {
  const { d: { exam, norm, signs, base }, dom, hyps, locale, warn, warnings } = i;
  const { kept, specific, unknown, mf, contested, acute, lasted, pastWindow, c1 } = i.rk;
  const { regions, spans } = i.built;
  const { tplParams } = i.tx;
  const options = { registry: i.registry, timing: i.timing };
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
  // «no lo sé»: the best hypothesis is weak in absolute terms or does not beat the unmodelled alternative.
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
  // an «approximate» leading rule (MedBot PR #8: LEMS without facilitation, ocular MG without fatigability) is shown
  // as approximate (low_confidence), not localized; it still abstains below 0.3.
  const approxTop = !mf && !!top?.tpl.approximate && specific.length > 0;
  if (approxTop && c1 >= 0.3) status = "low_confidence";
  // (MedBot 0.9.1 §4c): a TIE is not a localization. Two specific hypotheses with c1 − c2 < TIE_EPS (0.10), or c1 < 0.5 with different levels
  // and a real competitor (c1 < 2·c2, as in DISCRIMINATE's specMode), → low_confidence; the headline names them all; most_likely null.
  const tieIdx = !mf && (status === "localized" || status === "low_confidence") && !(abstain && !approxTop) ? findTie(kept) : [];
  if (tieIdx.length > 1 && status === "localized") status = "low_confidence";
  if (contested && status === "localized") status = "low_confidence";
  // Tied hypotheses are candidates for the 3D view, none of them «lesion».
  if (tieIdx.length > 1) { const ids = new Set(tieIdx.map((i) => `h${i + 1}`)); for (const r of [...regions, ...spans]) if (ids.has(r.hypothesis) && r.role === "lesion") r.role = "candidate"; }
  if (approxTop && c1 >= 0.3) { /* status already set */ }
  else if (abstain && !mf) { status = "undetermined"; warn("UNDETERMINED", { p: Math.round(c1 * 100), u: Math.round(unknown * 100) }); }
  // MedBot PR #8 (AUT-001 d): any Horner → rule out carotid dissection if acute with neck/face pain.
  const horn = signs.filter((x) => x.code === "SIGN.HORNER");
  if (horn.length) warn("HORNER_CAROTID_DISSECTION", {}, uniq(horn.flatMap((x) => x.cites)));
  return { top, status, abstain, approxTop, tieIdx };
};
export type Status = ReturnType<typeof resultStatus>;
