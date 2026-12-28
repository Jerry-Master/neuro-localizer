// Stage 4: rank the fired hypotheses (RNK-PARS-001): key = fit + prior, softmax against the unmodelled alternative (null
// term), caps, coarse fallback, multifocal search, the acute-phase time cap and the UI buckets.
import type { Ctx } from "../predicates.ts";
import { RANK_RULE } from "../rules.ts";
import { CATCH_ALL } from "../rules-coarse.ts";
import { findMultifocal, findVetoed, type MfHyp, type MfResult } from "../multifocal.ts";
import { acuteReading, SHOCK_WINDOW_DAYS, TIME_CAP, type Timing } from "../temporal.ts";
import { r2 } from "./eval.ts";
import type { Hyp } from "./score.ts";
import type { Normalized } from "../normalize.ts";

/** A single lesion that wins only because the multifocal gate vetoed a better-scoring pair is CONTESTED (PR #27 review I-03): never above this confidence. */
export const CONTESTED_CAP = 0.6;
/** Coarse fallback: confidence cap when only coarse hypotheses exist, and fixed weight of a coarse hypothesis appended after specific ones. */
export const COARSE_CAP = 0.5;
export const COARSE_APPENDED = 0.05;

export interface Kept { h: Hyp; c: number; coarse: boolean }

export const rank = (hyps: Hyp[], norm: Normalized, base: Ctx, timing: Timing | undefined, wt: (ptr: string) => number) => {
  const options = { timing };
  // ---- rank (RNK-PARS-001 rev. MedBot recheck): key = fit + prior·w (log-odds, w = 1, ⚑ order of magnitude);
  // ties → rule order → side. Confidence = relative weight (softmax), capped at 0.95; always ≥ 2 hypotheses if ≥ 2 fired.
  // specific rules always outrank coarse fallback rules (rules-coarse.ts). Coarse hypotheses are ranked on their own
  // (cap COARSE_CAP) only when no specific rule fired; otherwise up to 2 are appended (weight COARSE_APPENDED) for
  // abnormal findings that no kept specific hypothesis explains.
  // the catch-all «nervous system, level not determinable» explains every finding by construction; it carries no
  // localizing evidence, so its key is its prior only (it never outranks the unmodelled alternative).
  const key = (h: Hyp) => (h.rule.id === CATCH_ALL ? 0 : h.fit) + RANK_RULE.weights.prior * h.prior;
  const sortH = (xs: Hyp[]) => xs.sort((a, b) => key(b) - key(a) || a.order - b.order || (a.S ?? "").localeCompare(b.S ?? ""));
  // open world: a null term (key = nullKey) competes in the denominator; temperature T scales every key.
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
  // a cap on the leader (or the fixed weight of an appended coarse hypothesis) never leaves a later one with more confidence.
  for (let i = nLesions; i < kept.length; i++) kept[i].c = Math.min(kept[i].c, kept[i - 1].c);
  if (!mf) unknown = Math.max(unknown, r2(1 - kept.reduce((a, k) => a + k.c, 0)));
  // UI buckets (01 §6.2): most = rank 1 and near-ties (≥ 0.8 × top); also = ≥ 0.15; less = the rest and appended coarse.
  const c1 = kept[0]?.c ?? 0;
  const bucket = (k: { c: number; coarse: boolean }, i: number) =>
    i < nLesions && mf ? "most" : k.coarse && specific.length ? "less" : i === 0 || k.c >= 0.8 * c1 ? "most" : k.c >= 0.15 ? "also" : "less";
  return { key, sortH, TEMP, NULL_KEY, unknown, specific, coarseH, kept, mf, mfConf, contested, nLesions, acute, lasted, pastWindow, capOn, c1, bucket };
};
export type Ranked = ReturnType<typeof rank>;
