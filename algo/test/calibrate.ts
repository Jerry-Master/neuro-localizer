// Fit the open-world constants (src/calibration.ts) on the synthetic bench: node test/calibrate.ts
// Grid over temperature T and null key; objective = Brier score of the top confidence on positives, subject to
// abstaining on ≥ 80 % of the «no lo sé» negatives and on no complete golden case. Prints the reliability table.
import { RANK_RULE } from "../src/rules.ts";
import { CALIBRATION } from "../src/calibration.ts";
import { bench, score, reliability } from "./bench.ts";

const items = bench();
const rows: any[] = [];
for (const T of [0.4, 0.5, 0.6, 0.75, 0.9, 1, 1.25, 1.5, 2]) for (const K of [0.5, 1, 1.5, 2, 2.5, 3, 3.5]) {
  RANK_RULE.temperature = T; RANK_RULE.nullKey = K;
  const r = reliability(score(items));
  rows.push({ T, K, ...r, ok: r.abstainNeg >= 0.8 && r.abstainFull === 0 });
}
rows.sort((a, b) => Number(b.ok) - Number(a.ok) || a.brier - b.brier);
console.log("T     null   brier  ece    acc    abst.neg  abst.full ok    coverage  acc.answered");
for (const r of rows.slice(0, 12)) console.log(`${r.T.toFixed(2)}  ${r.K.toFixed(2)}   ${r.brier.toFixed(3)}  ${r.ece.toFixed(3)}  ${r.accuracy.toFixed(3)}  ${r.abstainNeg.toFixed(2)}      ${r.abstainFull.toFixed(2)}      ${r.ok}  ${r.coverage.toFixed(2)}      ${r.answeredAccuracy.toFixed(3)}`);
const best = rows[0];
console.log(`\nbest: temperature ${best.T}, nullKey ${best.K} (current: ${CALIBRATION.temperature}, ${CALIBRATION.nullKey}); positives ${best.n}, negatives ${best.nNeg}`);
console.table(best.bins.map((b: any) => ({ range: b.range, n: b.n, confidence: b.conf.toFixed(2), accuracy: b.acc.toFixed(2) })));
if (best.fullBelowHalf.length) console.log("complete goldens below 0.5:", best.fullBelowHalf.join(", "));
