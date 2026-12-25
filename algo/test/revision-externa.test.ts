// 0.21.0: cases reported by an external review, each reproduced before the fix.
import { test } from "node:test";
import assert from "node:assert/strict";
import { localize } from "../src/index.ts";
import { REGISTRY, validateExam, errs } from "./helpers.ts";
import { exam } from "./battery.ts";

const run = (o: Record<string, unknown>) => {
  const e = exam("rev", Object.entries(o).map(([ptr, value]) => ({ ptr, value })) as any);
  assert.ok((validateExam as any)(e), errs(validateExam));
  return localize(e, { registry: REGISTRY }) as any;
};
const both = (p: string, v: unknown) => ({ [`${p}/L`]: v, [`${p}/R`]: v });
const M = "/motor/groups/", D = "/reflexes/deep_tendon/", C = "/cranial_nerves/";
const has = (o: any, id: string) => o.hypotheses.find((h: any) => h.rule_ids[0] === id);
const DISTAL = { ...both(`${M}ankle_dorsiflexion`, "3"), ...both(`${M}ankle_plantarflexion`, "3"), ...both(`${M}hallux_extension`, "3"), ...both(`${D}patellar`, "2+") };
const BABINSKI = { "/reflexes/plantar/L/response": "extensor", "/reflexes/plantar/R/response": "extensor" };

test("epiconus: not with brisk ankle jerks; possible, less certain, without upper motor neuron signs", () => {
  assert.equal(has(run({ ...DISTAL, ...both(`${D}achilles`, "3+"), ...BABINSKI }), "LOC-SC-013"), undefined);
  assert.equal(run({ ...DISTAL, ...both(`${D}achilles`, "0"), ...BABINSKI }).hypotheses[0].rule_ids[0], "LOC-SC-013");
  const lmn = run({ ...DISTAL, ...both(`${D}achilles`, "0") });
  assert.equal(lmn.hypotheses[0].rule_ids[0], "LOC-SC-013"); assert.ok(lmn.hypotheses[0].confidence <= 0.4); assert.notEqual(lmn.status, "multifocal");
  assert.ok(has(run({ ...both(`${M}hallux_extension`, "3"), ...both(`${D}patellar`, "2+"), ...BABINSKI }), "LOC-SC-013"), "the great toe counts");
});

test("cavernous sinus, superior orbital fissure and orbital apex are told apart", () => {
  const eye = { [`${C}eom/cn3_palsy/R`]: "complete", [`${C}eom/cn6_palsy/R`]: "complete", [`${C}V/sensation/light_touch/V1/R`]: "hypo" };
  const cheek = { [`${C}V/sensation/light_touch/V2/R`]: "hypo" }, vision = { [`${C}II/rapd`]: "R", [`${C}II/acuity/R`]: "reduced" };
  const label = (o: any) => { assert.deepEqual(o.hypotheses[0].unexplained, []); return o.hypotheses[0].structure.label; };
  assert.match(label(run(eye)), /cavernoso o fisura/);
  assert.match(label(run({ ...eye, ...cheek })), /^Seno cavernoso \(/);
  assert.match(label(run({ ...eye, ...vision })), /^Vértice de la órbita/);
  assert.match(label(run({ ...eye, ...cheek, ...vision })), /extensión al vértice/);
});

test("a sixth nerve palsy with urinary retention is not the pontine tegmentum; a gaze palsy may be", () => {
  assert.equal(has(run({ [`${C}eom/cn6_palsy/R`]: "complete", "/sphincters/bladder": "retention" }), "LOC-BS-038"), undefined);
  assert.ok(has(run({ [`${C}eom/horizontal_gaze_palsy`]: "R", "/sphincters/bladder": "retention" }), "LOC-BS-038"));
});

test("medial medulla: the position loss must be on the weak side", () => {
  const hemi = { [`${M}elbow_extension/R`]: "3", [`${M}finger_abduction/R`]: "3", [`${M}hip_flexion/R`]: "3", [`${M}ankle_dorsiflexion/R`]: "3", "/reflexes/plantar/R/response": "extensor", [`${C}VII/lower_face/R`]: "normal" };
  const dc = (s: string) => ({ [`/sensory/regions/vibration/L4/${s}`]: "hypo", [`/sensory/regions/pain_temp/L4/${s}`]: "normal", "/sensory/overall/vibration": "abnormal", "/sensory/overall/pain_temp": "normal" });
  assert.ok(has(run({ ...hemi, ...dc("R") }), "LOC-BS-037")); assert.equal(has(run({ ...hemi, ...dc("L") }), "LOC-BS-037"), undefined);
});

test("brisk reflexes argue against muscle disease", () => {
  const prox = { ...both(`${M}hip_flexion`, "3"), ...both(`${M}hip_extension`, "3"), ...both(`${M}shoulder_abduction`, "3") };
  assert.ok(run(prox).hypotheses[0].confidence > 0.9);
  const o = run({ ...prox, ...both(`${D}patellar`, "4+") }); assert.notEqual(o.status, "localized"); assert.ok(has(o, "LOC-MUS-001").confidence <= 0.4);
  assert.ok(has(o, "LOC-MUS-001").contradicting.includes(`${D}patellar/L`));
});

test("IX, X and XI plus XII: Collet-Sicard", () => {
  const cn = { [`${C}IX_X/gag/R`]: "reduced", [`${C}IX_X/palate_elevation/R`]: "weak", [`${C}XI/trapezius/R`]: "3" };
  assert.match(run(cn).hypotheses[0].structure.label, /^Agujero yugular/);
  assert.match(run({ ...cn, [`${C}XII/atrophy/R`]: "present" }).hypotheses[0].structure.label, /canal del hipogloso/);
});
