// 0.17.0: corrections made after checking every rule against its sources (docs/CHANGELOG-ruleset.md).
import { test } from "node:test";
import assert from "node:assert/strict";
import { localize } from "../src/index.ts";
import { REGISTRY } from "./helpers.ts";

const run = (x: any) => localize({ schema_version: "0.3.0", meta: { exam_id: "t", confirmed_by_user: true, locale: "es", input_methods: ["form"], provenance: {} }, ...x }, { registry: REGISTRY }) as any;
const top = (o: any) => o.hypotheses.filter((h: any) => h.level !== "undetermined")[0] ?? o.hypotheses[0];
const all = (o: any) => JSON.stringify(o.hypotheses);

test("quadrantanopia: the occipital cortex comes first", () => {
  const o = run({ cranial_nerves: { II: { visual_fields: { pattern: "homonymous_superior_quadrantanopia", hemifield: "R" } } } });
  assert.match(top(o).structure.label, /^Corteza occipital izquierda/);
});
test("tongue deviation without atrophy: the opposite corticolingual pathway beats the hypoglossal nerve", () => {
  const o = run({ cranial_nerves: { XII: { deviation: "R" } } });
  assert.equal(top(o).level, "hemisphere"); assert.equal(top(o).side, "L");
});
test("an isolated frontal release sign does not localize nor mean diffuse disease", () => {
  const o = run({ reflexes: { frontal_release: { snout: "present" } } });
  assert.notEqual(o.status, "localized"); assert.match(all(o), /frecuente en personas sanas/); assert.doesNotMatch(all(o), /ambos hemisferios/);
});
test("isolated abduction deficit: nerve or fascicle, never the nucleus", () => {
  const o = run({ cranial_nerves: { eom: { cn6_palsy: { L: "complete" } } } });
  assert.doesNotMatch(all(o), /"bs\.pons\.l\.abducens_nucleus"/);
});
const weak = (gs: string[], v = "3") => Object.fromEntries(gs.map((g) => [g, { L: v, R: v }]));
const PROX = ["shoulder_abduction", "hip_flexion", "elbow_flexion"], DIST = ["finger_abduction", "ankle_dorsiflexion"];
test("mildly reduced reflexes do not argue against muscle; absent ones do", () => {
  const dtr = (v: string) => Object.fromEntries(["biceps", "triceps", "patellar", "achilles"].map((r) => [r, { L: v, R: v }]));
  const c = (v: string) => run({ motor: { groups: { ...weak(PROX), ...weak(DIST, "5") } }, reflexes: { deep_tendon: dtr(v) }, sensory: { overall: { pain_temp: "normal", light_touch: "normal", vibration: "normal" } } })
    .hypotheses.filter((h: any) => h.level === "muscle").reduce((a: number, h: any) => a + h.confidence, 0);
  assert.ok(c("1+") > c("0"), `${c("1+")} > ${c("0")}`);
});
test("Wallenberg with weakness on the same side is one lesion (Opalski)", () => {
  const g = (v: string) => ({ R: v, L: "5" });
  const o = run({ cranial_nerves: { V: { sensation: { pain_temp: { V1: { R: "hypo", L: "normal" }, V2: { R: "hypo", L: "normal" } } } }, pupils: { size: { R: "miotic", L: "normal" } }, eyelids: { ptosis: { R: "partial", L: "none" } }, IX_X: { palate_elevation: { R: "weak", L: "normal" }, dysphagia: "present" }, eom: { nystagmus: { present: "present" } } },
    sensory: { regions: { pain_temp: Object.fromEntries(["C6", "T4", "T10", "L4"].map((x) => [x, { L: "hypo", R: "normal" }])) } },
    motor: { groups: { shoulder_abduction: g("4"), finger_abduction: g("4-"), hip_flexion: g("4"), ankle_dorsiflexion: g("4-") } }, reflexes: { plantar: { R: { response: "extensor" }, L: { response: "flexor" } } } });
  assert.notEqual(o.status, "multifocal"); assert.equal(top(o).sublevel, "medulla"); assert.match(all(o), /Opalski/);
});
test("upgaze palsy alone suggests the dorsal midbrain without asserting it", () => {
  const o = run({ cranial_nerves: { eom: { vertical_gaze_palsy: "upgaze" } } });
  assert.equal(top(o).sublevel, "midbrain"); assert.ok(top(o).confidence <= 0.45);
});
