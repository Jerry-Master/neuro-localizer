// Cord vs cauda equina vs conus (ruleset 0.13.0): central markers override flaccidity (ALG-F-09 a–c), the cauda equina
// carries no upper motor neuron signs and every sensory modality (ALG-B-03, B-04, B-07), thoracic level threshold (ALG-B-05).
import { test } from "node:test";
import assert from "node:assert/strict";
import { localize } from "../src/index.ts";
import { deriveSigns } from "../src/engine.ts";
import { PREDICATES } from "../src/predicates.ts";
import { REGISTRY, load } from "./helpers.ts";

const run = (e: any) => localize(e, { registry: REGISTRY });
const LEGS = ["hip_flexion", "knee_extension", "knee_flexion", "ankle_dorsiflexion", "ankle_plantarflexion"];
const ARMS = ["shoulder_abduction", "elbow_flexion", "elbow_extension", "wrist_extension", "finger_abduction"];
const groups = (leg: string, arm = "5") => Object.fromEntries([...ARMS.map((g) => [g, { L: arm, R: arm }]), ...LEGS.map((g) => [g, { L: leg, R: leg }])]);
const ex = (o: any) => ({ schema_version: "0.3.0", meta: { exam_id: "t", locale: "es" }, ...o });
const hyp = (o: any, id: string) => o.hypotheses.find((h: any) => h.rule_ids[0] === id);
const discIds = (h: any) => (h?.discriminators ?? []).map((d: any) => d.id);
const DISSOC = { pain_temp: "abnormal", light_touch: "normal", vibration: "normal", proprioception: "normal" };

/** Acute anterior spinal artery infarct examined in spinal shock, before a level was mapped (ALG-B-03). */
const asaDay0 = () => ex({ motor: { groups: groups("0"), tone: { lower_limb: { L: "reduced", R: "reduced" } } },
  reflexes: { deep_tendon: { patellar: { L: "0", R: "0" }, achilles: { L: "0", R: "0" }, biceps: { L: "2+", R: "2+" } }, plantar: { L: { response: "mute" }, R: { response: "mute" } } },
  sensory: { overall: DISSOC }, sphincters: { bladder: "retention", bowel: "incontinence" } });

test("ALG-B-03: flaccid paraplegia + dissociated loss without a level → anterior thoracic cord (height open, capped), not cauda or GBS", () => {
  const o = run(asaDay0());
  assert.notEqual(o.status, "multifocal");
  assert.equal(o.hypotheses[0].rule_ids[0], "LOC-SC-005");
  assert.ok(o.hypotheses[0].confidence <= 0.8, String(o.hypotheses[0].confidence));
  assert.match(o.hypotheses[0].structure.label, /altura no determinable/);
  const ce = hyp(o, "LOC-CE-001");
  assert.ok(!ce || ce.confidence < 0.1, JSON.stringify(ce?.confidence));
  assert.ok(discIds(ce).includes("DSC-DISSOCIATED_SENSORY"));
  // areflexia with a central marker is not lower motor neuron evidence (F-09 a)
  assert.ok(!discIds(ce).includes("DSC-PATELLAR_REDUCED") && !discIds(ce).includes("DSC-POLYRADICULAR"), JSON.stringify(discIds(ce)));
  assert.ok(o.suggested_exams.some((s: any) => s.pointer === "/sensory/level/pain_temp"), "asks for the level");
});

test("ALG-B-03: the height-open arm needs touch spared — saddle pinprick + touch loss with vibration spared stays a cauda pattern", () => {
  const e = asaDay0();
  e.sensory = { overall: { pain_temp: "abnormal", light_touch: "abnormal", vibration: "normal", proprioception: "normal" }, patterns: { saddle: { side: "bilateral", modalities: ["pain_temp", "light_touch"], value: "hypo" } } };
  e.motor.groups = groups("3"); e.reflexes.deep_tendon.patellar = { L: "1+", R: "2+" }; e.reflexes.plantar = { L: { response: "flexor" }, R: { response: "flexor" } };
  e.sphincters = { bladder: "retention", anal_tone: "reduced" };
  const o = run(e);
  assert.equal(hyp(o, "LOC-SC-005"), undefined);
  assert.equal(o.hypotheses[0].rule_ids[0], "LOC-CE-001");
});

test("ALG-B-04: the cauda equina explains leg hypotonia", () => {
  const o = run(load("fixtures/cauda_equina_symmetric_central_disc.input.json"));
  const ce = hyp(o, "LOC-CE-001");
  assert.ok(ce.explains.includes("/motor/tone/lower_limb/L") && ce.explains.includes("/motor/tone/lower_limb/R"), JSON.stringify(ce.explains));
});

test("ALG-B-05: a level at T12 written as «last normal» (first abnormal L1) argues against the cauda", () => {
  const e = asaDay0();
  e.sensory = { overall: DISSOC, level: { pain_temp: { L: "T12", R: "T12" } }, level_convention: "last_normal" };
  const o = run(e);
  assert.equal(o.hypotheses[0].level, "spinal_cord");
  const ce = hyp(o, "LOC-CE-001");
  assert.ok(!ce || discIds(ce).includes("DSC-THORACIC_LEVEL"), JSON.stringify(discIds(ce)));
});

test("ALG-B-07: spastic paraparesis with bilateral Babinski is never the cauda equina; each pyramidal sign is incompatible", () => {
  const e = ex({ motor: { groups: groups("3"), tone: { lower_limb: { L: "spastic", R: "spastic" } } },
    reflexes: { deep_tendon: { patellar: { L: "4+", R: "4+" }, achilles: { L: "4+", R: "4+" }, biceps: { L: "2+", R: "2+" } }, plantar: { L: { response: "extensor" }, R: { response: "extensor" } } },
    sensory: { overall: DISSOC }, sphincters: { bladder: "retention", bowel: "incontinence" } });
  const o = run(e);
  assert.notEqual(o.hypotheses[0].rule_ids[0], "LOC-CE-001");
  assert.equal(o.hypotheses[0].level, "spinal_cord");
  const ce = hyp(o, "LOC-CE-001");
  if (ce) {
    assert.ok(ce.score_breakdown.incompatible >= 4, JSON.stringify(ce.score_breakdown));
    for (const p of ["/reflexes/plantar/L", "/reflexes/plantar/R", "/motor/tone/lower_limb/L", "/motor/tone/lower_limb/R"]) assert.ok(ce.contradicting.includes(p), p);
  }
});

test("ALG-B-07: a weak leg without reflex data is not «polyradicular LMN» when the other leg is spastic", () => {
  const e = load("fixtures/brown_sequard_incomplete_left_sphincters.input.json");
  const d = deriveSigns(e);
  assert.ok(!d.signs.some((s) => s.code === "SIGN.POLYRADICULAR_LMN"));
  assert.ok(PREDICATES.centralMarker(d.base, {}).ok);
});

test("ALG-F-09 a: leg areflexia does not count against a transverse cord lesion when there is a thoracic level", () => {
  const e = asaDay0();
  e.sensory = { overall: { pain_temp: "abnormal", light_touch: "abnormal", vibration: "abnormal", proprioception: "abnormal" }, level: { pain_temp: { L: "T6", R: "T6" }, light_touch: { L: "T6", R: "T6" } }, level_convention: "first_abnormal" };
  const sc = hyp(run(e), "LOC-SC-001");
  assert.ok(sc, "transverse cord fires");
  assert.ok(!discIds(sc).includes("DSC-LEG_AREFLEXIA") && !discIds(sc).includes("DSC-LMN_BILATERAL_NO_UMN"), JSON.stringify(discIds(sc)));
});

test("ALG-F-09 b: atrophy, fasciculations and disc pallor examined ABSENT change nothing (absence never argues against LMN or the optic nerve)", () => {
  const base = load("fixtures/cauda_equina_symmetric_central_disc.input.json");
  const e = structuredClone(base);
  e.motor.atrophy = Object.fromEntries(LEGS.map((g) => [g, { L: "absent", R: "absent" }]));
  e.motor.fasciculations = Object.fromEntries(LEGS.map((g) => [g, { L: "absent", R: "absent" }]));
  const a = run(base), b = run(e);
  assert.deepEqual(b.hypotheses.map((h: any) => [h.rule_ids[0], h.confidence, h.score]), a.hypotheses.map((h: any) => [h.rule_ids[0], h.confidence, h.score]));
  const on = load("fixtures/cn3_pupil_right.input.json");
  const on2 = structuredClone(on); on2.cranial_nerves.II = { ...(on2.cranial_nerves.II ?? {}), fundus: { L: "normal", R: "normal" } };
  assert.deepEqual(run(on2).hypotheses.map((h: any) => [h.rule_ids[0], h.score]), run(on).hypotheses.map((h: any) => [h.rule_ids[0], h.score]));
});

test("ALG-F-09 c: early Guillain-Barré with reflexes still present is proposed (approximate, capped), never bilateral cortex", () => {
  const o = run(load("fixtures/guillain_barre_early_reflexes_kept.input.json"));
  assert.equal(o.status, "low_confidence");
  assert.notEqual(o.status, "multifocal");
  const h = o.hypotheses[0];
  assert.equal(h.rule_ids[0], "LOC-PNP-002");
  assert.ok(h.confidence <= 0.5);
  assert.ok(h.score_breakdown.soft >= 1, "kept reflexes count as soft, not hard");
});

// ---- 0.14.0: cord without a level, parasagittal, sacral sparing (ALG-B-07, F-08, F-10)
const spasticNoLevel = () => load("fixtures/spastic_paraparesis_no_level.input.json");

test("ALG-B-07: spastic paraparesis with normal arms and no level is thoracic cord, height open, capped at 0.7", () => {
  const o: any = localize(spasticNoLevel(), { registry: REGISTRY });
  assert.equal(o.hypotheses[0].rule_ids[0], "LOC-SC-011");
  assert.ok(o.hypotheses[0].confidence <= 0.7);
  assert.ok(o.hypotheses.every((h: any) => h.rule_ids[0] !== "LOC-CE-001" || h.confidence < 0.05));
});

test("ALG-F-10: frontal release flips the same paraparesis to both paracentral lobules; a sensory level flips it back", () => {
  const e = spasticNoLevel();
  e.reflexes.frontal_release = { grasp: { R: "present", L: "present" } };
  assert.equal(localize(e, { registry: REGISTRY }).hypotheses[0].rule_ids[0], "LOC-CTX-012");
  e.sensory = { overall: { pain_temp: "abnormal", light_touch: "abnormal", vibration: "normal", proprioception: "normal" }, level: { pain_temp: { R: "T8", L: "T8" } }, level_convention: "first_abnormal" };
  const o: any = localize(e, { registry: REGISTRY });
  assert.equal(o.hypotheses[0].level, "spinal_cord");
  assert.ok(!o.hypotheses.some((h: any) => h.rule_ids[0] === "LOC-CTX-012" && h.confidence > 0.05));
});

test("ALG-F-10: one paracentral lobule no longer pairs with the other when both legs are weak", () => {
  const e = spasticNoLevel();
  e.reflexes.frontal_release = { grasp: { R: "present", L: "present" } };
  const o: any = localize(e, { registry: REGISTRY });
  assert.notEqual(o.status, "multifocal");
});

test("ALG-F-08: S3–S5 spared with leg loss counts against the cauda and the conus", () => {
  const e = load("fixtures/cauda_equina.input.json");
  e.sensory.regions ??= {};
  e.sensory.regions.pain_temp = { ...(e.sensory.regions.pain_temp ?? {}), S3: { R: "normal", L: "normal" }, S4: { R: "normal", L: "normal" }, S5: { R: "normal", L: "normal" } };
  e.sensory.regions.pain_temp.L5 = { R: "hypo", L: "hypo" };
  delete e.sensory.patterns;
  // 0.14.1: the fixture's reduced anal tone / voluntary contraction is NOT sparing (MedBot B-1 (a)); examine the whole perineum (tone, contraction, anal and bulbocavernosus reflexes) as normal here.
  e.sphincters = { anal_tone: "normal", voluntary_anal_contraction: "normal", bladder: "retention", bowel: "normal" };
  e.reflexes.superficial = { anal: { L: "normal", R: "normal" }, bulbocavernosus: { L: "normal", R: "normal" } };
  const o: any = localize(e, { registry: REGISTRY });
  const ce = o.hypotheses.find((h: any) => h.rule_ids[0] === "LOC-CE-001");
  assert.ok(ce?.discriminators.some((d: any) => d.id === "DSC-SACRAL_SPARING" && d.weight < 0));
});
