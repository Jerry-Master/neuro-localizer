// Stage 9: the certainty ladder (summary.ts): relative weights of all fired hypotheses summed up system → level → side →
// region → structure, then clamped so no rung claims more than the result can (multifocal, approximate, capped, time cap,
// contested, tie), and the system + side frame when the engine abstains on the height.
import { RANK_RULE } from "../rules.ts";
import { ladder, CONFIDENT } from "../summary.ts";
import { TIME_CAP } from "../temporal.ts";
import { render, type Locale } from "../i18n.ts";
import { CONTESTED_CAP, type Ranked } from "./rank.ts";
import type { Status } from "./status.ts";
import type { Warn } from "./score.ts";
import type { TextFns } from "./text.ts";

export const certaintyLadder = (rk: Ranked, st: Status, locale: Locale, tx: TextFns, warn: Warn) => {
  const { specific, coarseH, key, NULL_KEY, TEMP, mf, kept, capOn, contested } = rk;
  const { top, status, approxTop, tieIdx } = st;
  const { tplParams } = tx;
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
    // an approximate (low_confidence) leader never gets the «seguro» rung (NeuroQA: «seguro» 99 % for a leg monoparesis).
    if (approxTop && status === "low_confidence") summary.confident = null;
    // the structure rung of a CAPPED leader never claims more than its cap (MedBot 0.9.1: «seguro 0.99» next to a 0.80 cap): clamp it and re-pick the confident rung.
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
    // tie: no single «most likely»; a confident rung that fixes a side/structure the tied hypotheses disagree on is dropped (keeps the shared system).
    if (tieIdx.length > 1) {
      summary.most_likely = null;
      const sides = new Set(tieIdx.map((i) => kept[i].h.lesion));
      const c = summary.confident;
      if (c && (sides.size > 1 || tieIdx.some((i) => kept[i].h.tpl.level !== kept[tieIdx[0]].h.tpl.level)) && c.scope !== "system") summary.confident = (summary.ladder ?? []).find((x: any) => x.scope === "system" && x.probability >= CONFIDENT) ?? null;
    }
    // abstaining, but a characteristic pattern fixes system + side → say so (height open) instead of «no sé».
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
  return summary;
};
