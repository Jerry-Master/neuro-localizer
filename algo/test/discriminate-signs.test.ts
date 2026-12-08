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

// ALG-B-02: coarse near-misses must be reachable with one more finding. Mydriasis rules Horner out (it needs miosis),
// so it must not point to the oculosympathetic pathway or C8–T1; miosis still must.
import { exam } from "./battery.ts";
const disc = (v: string) => {
  const o = localize(exam("p", [{ ptr: "/cranial_nerves/pupils/size/R", value: v, family: "cranial" }]), { registry: REGISTRY });
  return { o, d: o.suggested_exams.filter((s: any) => s.code === "DISCRIMINATE") };
};
test("ALG-B-02: plain mydriasis R suggests no Horner discriminators", () => {
  const { o, d } = disc("mydriatic");
  assert.match(o.hypotheses[0].structure.label, /anisocoria aislada/);
  const rules = d.flatMap((s: any) => s.rule_ids);
  assert.ok(!rules.includes("LOC-AUT-001"), JSON.stringify(rules));
  assert.ok(!d.some((s: any) => /finger_abduction|sensory/.test(s.pointer)), JSON.stringify(d.map((s: any) => s.pointer)));
  assert.ok(rules.includes("LOC-CN-003"));
});
test("ALG-B-02: plain miosis R keeps Horner discriminators", () => {
  const { d } = disc("miotic");
  assert.ok(d.some((s: any) => s.rule_ids.includes("LOC-AUT-001")), JSON.stringify(d));
});
