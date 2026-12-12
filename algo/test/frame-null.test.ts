// ALG-R-01: the height-undetermined frame (summary.frame, «sistema + lado, altura abierta») is computed WITHOUT the
// open-world null term on purpose. The frame only exists when status is «undetermined», i.e. when the null already won
// the structure question; it answers a different question: «among the patterns that fired, do they agree on system + side?».
// Letting the frame compete with the null would make it unreachable (the null wins by definition here): on the synthetic
// bench (836 items) the 2 frames drop to 0 and no status/top-1/ECE changes. The probability is capped at
// RANK_RULE.maxConfidence so the frame never reads as certain.
import { test } from "node:test";
import assert from "node:assert/strict";
import { localize } from "../src/index.ts";
import { RANK_RULE } from "../src/rules.ts";
import { load } from "./helpers.ts";

test("frame ignores the null term and is capped at maxConfidence (left MCA, partial exam)", () => {
  // the exam of bench item «left_mca~drop0.75#3» as generated before per-case seeding (0.13.0), frozen here
  const o: any = localize(load("test/data/frame-left-mca-partial.json"));
  assert.equal(o.status, "undetermined");
  assert.equal(o.summary.indeterminate, "height");
  assert.equal(o.summary.frame.code, "cns.L");
  assert.equal(o.summary.frame.probability, RANK_RULE.maxConfidence);
  // with the null in the denominator the same rung is below CONFIDENT: the main ladder shows it
  const ss = o.summary.ladder.find((x: any) => x.scope === "system_side");
  assert.ok(!ss || ss.probability < 0.7);
});
