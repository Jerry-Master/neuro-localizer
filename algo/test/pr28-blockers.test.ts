// PR #28 review blockers (NeuroAlgo review, 2026-12-15; D-0.13.1): sensory distribution for the height-open anterior cord,
// "unexamined" is not "preserved", a lone pyramidal sign does not veto the cauda equina, myopathy is not stolen by early GBS.
import { test } from "node:test";
import assert from "node:assert/strict";
import { localize } from "../src/index.ts";
import { REGISTRY, load } from "./helpers.ts";
import { b03Exam, CASES_B03 } from "./b03/run.ts";

const run = (e: any) => localize(e, { registry: REGISTRY });
const LEGS = ["hip_flexion", "knee_extension", "knee_flexion", "ankle_dorsiflexion", "ankle_plantarflexion"];
const ARMS = ["shoulder_abduction", "elbow_flexion", "elbow_extension", "wrist_extension", "finger_abduction"];
const groups = (leg: Record<string, string> | string, arm = "5") => Object.fromEntries([...ARMS.map((g) => [g, { L: arm, R: arm }]),
  ...LEGS.map((g) => [g, typeof leg === "string" ? { L: leg, R: leg } : { L: leg[g] ?? "5", R: leg[g] ?? "5" }])]);
const ex = (o: any) => ({ schema_version: "0.3.0", meta: { exam_id: "t", locale: "es" }, ...o });
const hyp = (o: any, id: string) => o.hypotheses.find((h: any) => h.rule_ids[0] === id);
const top = (o: any) => o.hypotheses[0].rule_ids[0];
const PT_ONLY = { pain_temp: "abnormal", light_touch: "normal", vibration: "normal", proprioception: "normal" };

/** Incomplete cauda equina: asymmetric flaccid leg weakness, absent ankle jerks, saddle PINPRICK loss only (touch normal), retention. */
const cesIncomplete = () => ex({ motor: { groups: { ...groups("5"), knee_flexion: { L: "4", R: "3" }, ankle_plantarflexion: { L: "4", R: "3" }, ankle_dorsiflexion: { L: "4", R: "3" } },
    tone: { lower_limb: { L: "reduced", R: "reduced" } } },
  reflexes: { deep_tendon: { patellar: { L: "2+", R: "2+" }, achilles: { L: "0", R: "0" }, biceps: { L: "2+", R: "2+" } }, plantar: { L: { response: "flexor" }, R: { response: "flexor" } } },
  sensory: { overall: PT_ONLY, patterns: { saddle: { side: "bilateral", modalities: ["pain_temp"], value: "hypo" } } },
  sphincters: { bladder: "retention", anal_tone: "reduced" } });
/** Acute anterior spinal artery syndrome without a mapped level (as the golden asa_infarct_day0_flaccid). */
const asa = (over: any = {}) => ex({ motor: { groups: groups("0"), tone: { lower_limb: { L: "reduced", R: "reduced" } } },
  reflexes: { deep_tendon: { patellar: { L: "0", R: "0" }, achilles: { L: "0", R: "0" }, biceps: { L: "2+", R: "2+" } }, plantar: { L: { response: "mute" }, R: { response: "mute" } } },
  sensory: { overall: PT_ONLY }, sphincters: { bladder: "retention", bowel: "incontinence" }, ...over });

test("B1: incomplete cauda equina (saddle pinprick only, touch normal) is NOT the anterior cord", () => {
  const o = run(cesIncomplete());
  assert.equal(hyp(o, "LOC-SC-005"), undefined, "no anterior-cord hypothesis from a saddle pattern");
  assert.ok(["LOC-CE-001", "LOC-SC-003"].includes(top(o)), top(o));
  assert.notEqual(o.headline.label, "Médula anterior torácica");
});

test("B1: the same exam without the saddle pattern but with sacral-only regions is not the cord either", () => {
  const e = cesIncomplete(); delete e.sensory.patterns;
  e.sensory.regions = { pain_temp: { S3: { L: "hypo", R: "hypo" }, S4: { L: "hypo", R: "hypo" } } };
  assert.equal(hyp(run(e), "LOC-SC-005"), undefined);
});

test("B1: «unexamined» vibration/position does not count as preserved (pinprick-only, touch normal, weak legs)", () => {
  const e = asa(); e.sensory = { overall: { pain_temp: "abnormal", light_touch: "normal" } };
  // round 2 (MedBot after N15): SC-005 may return as a RIVAL when vibration/position are unexamined, but never as a confident
  // localization: at most 0.6, low_confidence, and not named alone (the headline is the cauda/cord tie).
  const chk = (o: any) => { const sc = hyp(o, "LOC-SC-005"); assert.ok(!sc || sc.confidence <= 0.6, "SC-005 " + sc?.confidence);
    assert.notEqual(o.status, "localized"); assert.notEqual(o.headline.label, "Médula anterior torácica, altura no determinable"); };
  chk(run(e));
  const e2 = asa(); e2.sensory = { overall: { pain_temp: "abnormal", light_touch: "normal", vibration: "normal" } };
  chk(run(e2)); // position unexamined
});

test("B1: stocking pinprick loss with distal weakness (small-fibre neuropathy) is not the anterior cord", () => {
  const e = ex({ motor: { groups: groups({ ankle_dorsiflexion: "4", ankle_plantarflexion: "4" }) },
    reflexes: { deep_tendon: { patellar: { L: "2+", R: "2+" }, achilles: { L: "0", R: "0" } } },
    sensory: { overall: PT_ONLY, patterns: { stocking: { side: "bilateral", modalities: ["pain_temp"], value: "hypo" } } } });
  const o = run(e);
  assert.equal(hyp(o, "LOC-SC-005"), undefined);
});

test("B1: bilateral pinprick loss in a segmental ROOT pattern (L5–S1 only) is not the cord", () => {
  const e = asa(); e.motor.groups = groups({ ankle_dorsiflexion: "3", ankle_plantarflexion: "3" }); e.reflexes.deep_tendon.patellar = { L: "2+", R: "2+" };
  e.sensory = { overall: PT_ONLY, regions: { pain_temp: { L5: { L: "hypo", R: "hypo" }, S1: { L: "hypo", R: "hypo" } } } }; e.sphincters = {};
  assert.equal(hyp(run(e), "LOC-SC-005"), undefined);
});

test("B1 (control): a true anterior cord syndrome still localizes to the cord", () => {
  const o = run(asa());
  assert.equal(top(o), "LOC-SC-005");
  assert.equal(o.status, "localized");
  assert.ok(o.hypotheses[0].confidence >= 0.7 && o.hypotheses[0].confidence <= 0.8);
  const o2 = run(load("fixtures/anterior_cord_t10.input.json"));
  assert.equal(top(o2), "LOC-SC-005");
  // distribution given and cord-compatible: bilateral thoracic + lumbosacral pinprick loss
  const e = asa(); e.sensory = { overall: PT_ONLY, regions: { pain_temp: { T10: { L: "hypo", R: "hypo" }, L1: { L: "hypo", R: "hypo" }, L5: { L: "hypo", R: "hypo" }, S1: { L: "hypo", R: "hypo" } } } };
  assert.equal(top(run(e)), "LOC-SC-005");
});

test("B1 (control): pinprick + touch loss in the saddle stays the cauda (existing behaviour)", () => {
  const e = cesIncomplete(); e.sensory.overall = { ...PT_ONLY, light_touch: "abnormal" }; e.sensory.patterns.saddle.modalities = ["pain_temp", "light_touch"];
  assert.equal(top(run(e)), "LOC-CE-001");
});

test("I1: a lone brisk/asymmetric reflex or lone Hoffmann does not veto a classic cauda equina", () => {
  const e = cesIncomplete(); e.sensory.overall = { ...PT_ONLY, light_touch: "abnormal" }; e.sensory.patterns.saddle.modalities = ["pain_temp", "light_touch"];
  e.reflexes.deep_tendon.biceps = { L: "2+", R: "3+" };
  const o = run(e);
  assert.equal(top(o), "LOC-CE-001");
  assert.ok(o.hypotheses[0].confidence >= 0.9, String(o.hypotheses[0].confidence));
  assert.equal(o.status, "localized");
  const e2 = structuredClone(e); e2.reflexes.deep_tendon.biceps = { L: "2+", R: "2+" }; e2.reflexes.pyramidal_signs = { hoffmann: { L: "absent", R: "present" } };
  assert.ok(run(e2).hypotheses[0].confidence >= 0.9);
});

test("I1: a solid pyramidal sign (extensor plantar, or two supporting signs) still vetoes the cauda", () => {
  const e = cesIncomplete(); e.sensory.overall = { ...PT_ONLY, light_touch: "abnormal" }; e.sensory.patterns.saddle.modalities = ["pain_temp", "light_touch"];
  const e1 = structuredClone(e); e1.reflexes.plantar = { L: { response: "flexor" }, R: { response: "extensor" } };
  assert.notEqual(run(e1).status, "localized", "extensor plantar: cauda + conus, not a single confident cauda");
  const e2 = structuredClone(e); e2.reflexes.deep_tendon.biceps = { L: "2+", R: "3+" }; e2.reflexes.pyramidal_signs = { hoffmann: { L: "absent", R: "present" } };
  const ce2 = hyp(run(e2), "LOC-CE-001"); assert.ok(!ce2 || ce2.confidence <= 0.5, "brisk + Hoffmann on one side");
});

test("I2: proximal myopathy (batch-03 M04) keeps its confidence; early-GBS branch needs proximal AND distal weakness", () => {
  const m04 = CASES_B03.find((c: any) => c.id === "M04_miopatia_proximal");
  const o = run(b03Exam(m04, "conf"));
  assert.equal(top(o), "LOC-MUS-001");
  assert.ok(o.hypotheses[0].confidence >= 0.9, String(o.hypotheses[0].confidence));
  const g = hyp(o, "LOC-PNP-002"); assert.ok(!g || g.confidence < 0.05, JSON.stringify(g?.confidence));
});

test("I2: bilateral foot drop with normal reflexes is the peroneal nerves, not early GBS", () => {
  const e = ex({ motor: { groups: groups({ ankle_dorsiflexion: "3" }) }, reflexes: { deep_tendon: { patellar: { L: "2+", R: "2+" }, achilles: { L: "2+", R: "2+" } } } });
  const o = run(e);
  assert.notEqual(top(o), "LOC-PNP-002");
  const g = hyp(o, "LOC-PNP-002"); assert.ok(!g || g.confidence < 0.2);
});

test("I2: early GBS with reflexes kept (proximal + distal weakness) is still proposed", () => {
  const o = run(load("fixtures/guillain_barre_early_reflexes_kept.input.json"));
  assert.equal(top(o), "LOC-PNP-002");
  assert.ok(o.hypotheses[0].confidence <= 0.5);
});

test("M1: the height-open anterior cord headline keeps its caveat; the shock warning does not invent a level", () => {
  const o = run(asa());
  assert.match(o.headline.label, /altura/i);
  const w = o.warnings.find((x: any) => x.code === "SPINAL_SHOCK_POSSIBLE");
  assert.ok(w);
  assert.doesNotMatch(w.text, /con nivel sensitivo/);
});
