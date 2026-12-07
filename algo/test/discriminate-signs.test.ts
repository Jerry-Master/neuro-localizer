// DISCRIMINATE re-scores each hypothetical finding with signs re-derived from the hypothetical exam.
// Regression: with stale signs, ankle eversion (creates the L5-root sign) was never suggested for an L4 root picture.
import { test } from "node:test";
import assert from "node:assert/strict";
import { localize } from "../src/index.ts";
import { REGISTRY } from "./helpers.ts";
import { b03Exam, CASES_B03 } from "./b03/run.ts";

for (const v of ["min", "conf"] as const) test(`DISCRIMINATE re-derives signs: P05_L4_L ${v} suggests ankle eversion first`, () => {
  const c = CASES_B03.find((x) => x.id === "P05_L4_L");
  assert.ok(c);
  const o = localize(b03Exam(c, v), { registry: REGISTRY });
  const d = o.suggested_exams.filter((s: any) => s.code === "DISCRIMINATE");
  assert.equal(d[0]?.pointer, "/motor/groups/ankle_eversion/L", JSON.stringify(d.map((s: any) => s.pointer)));
  assert.ok(d[0].expected_gain >= 0.4);
});
