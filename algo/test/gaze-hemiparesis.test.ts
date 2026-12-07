// Gaze palsy + hemiparesis: the direction of the palsy decides the level (Blumenfeld 3e, KCC 13.10 and Table 14.8;
// evidence/rules/LOC-BS-023.json, LOC-CTX-010.json). Left hemiparesis + Babinski in both cases.
import { test } from "node:test";
import assert from "node:assert/strict";
import { localize } from "../src/index.ts";
import { REGISTRY } from "./helpers.ts";
import { b03Exam } from "./b03/run.ts";

const W = Object.fromEntries(["shoulder_abduction", "elbow_extension", "wrist_extension", "finger_abduction", "hip_flexion", "knee_flexion", "ankle_dorsiflexion"].map((g) => [g, { R: "5", L: "3" }]));
const run = (palsy: "L" | "R", v: "min" | "conf") => localize(b03Exam({ id: `gaze-${palsy}`, patch: {
  motor: { groups: W }, reflexes: { plantar: { R: { response: "flexor" }, L: { response: "extensor" } } }, cranial_nerves: { eom: { horizontal_gaze_palsy: palsy } } } }, v), { registry: REGISTRY });

for (const v of ["min", "conf"] as const) {
  test(`wrong-way eyes (palsy toward the lesion, away from the weak side) → ipsilateral pons, Foville (${v})`, () => {
    const h = run("R", v).hypotheses[0];
    assert.equal(h.rule_ids[0], "LOC-BS-023"); assert.equal(h.level, "brainstem"); assert.equal(h.side, "R"); assert.ok(h.confidence >= 0.5);
  });
  test(`right-way eyes (palsy toward the weak side) → contralateral frontal cortex (${v})`, () => {
    const h = run("L", v).hypotheses[0];
    assert.equal(h.rule_ids[0], "LOC-CTX-010"); assert.equal(h.level, "cortex"); assert.equal(h.side, "R"); assert.ok(h.confidence >= 0.5);
  });
}
