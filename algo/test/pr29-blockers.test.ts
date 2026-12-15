// PR #29 review blockers (NeuroAlgo review pr-29-neuroalgo.md B1, I1–I3; MedBot pr-29-medbot.md B-1, I-2, I-5). Ruleset 0.14.1.
// Each test failed on 0.14.0 (cda0a36) and passes now.
import { test } from "node:test";
import assert from "node:assert/strict";
import { localize } from "../src/index.ts";
import { REGISTRY, load } from "./helpers.ts";

const run = (e: any) => localize(e, { registry: REGISTRY }) as any;
const F = (n: string) => structuredClone(load(`fixtures/${n}.input.json`));
const ids = (o: any) => o.hypotheses.map((h: any) => h.rule_ids[0]);
const conf = (o: any, id: string) => o.hypotheses.find((h: any) => h.rule_ids[0] === id)?.confidence ?? 0;
const grasp = (e: any, sides: ("R" | "L")[] = ["R", "L"]) => { e.reflexes.frontal_release = { grasp: Object.fromEntries(sides.map((s) => [s, "present"])) }; return e; };
const S35 = (e: any, sides: ("R" | "L")[] = ["R", "L"]) => { // S3–S5 explicitly normal + L5 hypoesthesia (a typical «normal perineum» cauda exam)
  const r = (e.sensory ??= {}).regions ??= {}; const pt = r.pain_temp ??= {};
  for (const seg of ["S3", "S4", "S5"]) pt[seg] = Object.fromEntries(sides.map((s) => [s, "normal"]));
  pt.L5 = { R: "hypo", L: "hypo" }; delete e.sensory.patterns; return e; };
/** Flaccid, areflexic paraparesis with arms normal, no sensory level (spastic_paraparesis_no_level turned into a cauda picture). */
const caudaLike = (sph: any) => { const e = F("spastic_paraparesis_no_level");
  e.motor.tone.lower_limb = { R: "reduced", L: "reduced" }; e.reflexes.deep_tendon.patellar = { R: "1+", L: "1+" }; e.reflexes.deep_tendon.achilles = { R: "0", L: "0" };
  e.reflexes.plantar = { R: { response: "flexor" }, L: { response: "flexor" } }; delete e.reflexes.clonus; e.gait = { pattern: "unable" };
  e.sphincters = sph; return S35(e); };

// ---- B1: LOC-CTX-012 capped; one frontal sign never flips the cord into a 0.95 cortex
test("B1: spastic paraparesis + bilateral grasp only is an approximate call (cortex capped 0.6), never a 0.95 or «seguro» cortex (probe 1)", () => {
  const o = run(grasp(F("spastic_paraparesis_no_level")));
  const c12 = o.hypotheses.find((h: any) => h.rule_ids[0] === "LOC-CTX-012");
  assert.ok(c12 && c12.confidence <= 0.6, `CTX-012 ${c12?.confidence}`);
  assert.notEqual(o.status, "localized");
  assert.notEqual(o.summary.confident?.scope, "structure");
  assert.equal(o.status, "low_confidence"); assert.equal(o.headline.view, "approximate");
  const o1 = run(grasp(F("spastic_paraparesis_no_level"), ["R"]));
  assert.ok(conf(o1, "LOC-CTX-012") <= 0.6);
});
test("B1: two independent frontal signs (grasp + abulia) keep the golden parasagittal call", () => {
  const o = run(F("parasagittal_meningioma"));
  assert.equal(o.hypotheses[0].rule_ids[0], "LOC-CTX-012"); assert.ok(o.hypotheses[0].confidence >= 0.9); assert.equal(o.status, "localized");
});

// ---- SC-011 needs upper motor neuron signs (MedBot B-1 (b)) and supraspinal findings contradict it (I-5, review I1)
test("SC-011: a sphincter sign without UMN signs does not make a thoracic cord (flaccid cauda picture, S3–S5 normal)", () => {
  for (const sph of [{ bladder: "retention", bowel: "normal" }, { anal_tone: "reduced", bladder: "normal" }, { bowel: "incontinence", bladder: "normal" }]) {
    const o = run(caudaLike(sph));
    assert.equal(o.hypotheses[0].rule_ids[0], "LOC-CE-001", JSON.stringify(sph) + " → " + ids(o).slice(0, 3));
    assert.ok(o.hypotheses[0].confidence >= 0.7, String(o.hypotheses[0].confidence));
    assert.ok(conf(o, "LOC-SC-011") < 0.2, "SC-011 " + conf(o, "LOC-SC-011"));
  }
});
test("SC-011: dysarthria, bilateral facial weakness or arm dysmetria contradict a thoracic cord (probe 2)", () => {
  const mods: Record<string, (e: any) => void> = {
    dysarthria: (e) => { e.speech = { dysarthria: "present" }; },
    bilateral_face: (e) => { e.cranial_nerves.VII.lower_face = { R: "weak", L: "weak" }; },
    arm_dysmetria: (e) => { e.coordination.finger_nose = { R: "ataxic", L: "ataxic" }; },
  };
  for (const [k, f] of Object.entries(mods)) {
    const e = F("spastic_paraparesis_no_level"); f(e); const o = run(e);
    assert.ok(conf(o, "LOC-SC-011") < 0.35, `${k}: SC-011 ${conf(o, "LOC-SC-011")}`);
    assert.notEqual(o.hypotheses[0].rule_ids[0] === "LOC-SC-011" && o.status === "localized", true, `${k}: still a localized thoracic cord`);
  }
});

// ---- sacralSparing: needs a real sparing, never a single S3 box, never with sacral function impaired (MedBot B-1 (a))
const hasSparing = (o: any, id: string) => !!o.hypotheses.find((h: any) => h.rule_ids[0] === id)?.discriminators?.some((d: any) => d.id === "DSC-SACRAL_SPARING");
test("sacralSparing: a single normal S3 box is not sacral sparing", () => {
  const e = F("cauda_equina"); e.sensory.regions.pain_temp = { L5: { L: "hypo", R: "hypo" }, S3: { L: "normal" } }; delete e.sensory.patterns;
  assert.ok(!hasSparing(run(e), "LOC-CE-001"));
});
test("sacralSparing: reduced anal tone / absent anal reflex / weak voluntary contraction cancel it", () => {
  for (const sph of [{ anal_tone: "reduced" }, { voluntary_anal_contraction: "reduced" }]) {
    const e = F("cauda_equina"); S35(e); e.sensory.regions.pain_temp.S1 = { L: "hypo", R: "hypo" }; e.sphincters = { ...e.sphincters, ...sph, bladder: "retention" };
    assert.ok(!hasSparing(run(e), "LOC-CE-001"), JSON.stringify(sph));
  }
  const e = F("cauda_equina"); S35(e); e.sphincters = { anal_tone: "normal", bladder: "retention" }; e.reflexes.superficial = { anal: { R: "absent", L: "absent" } };
  assert.ok(!hasSparing(run(e), "LOC-CE-001"));
});
test("sacralSparing: S3–S5 normal on both sides with a leg deficit and normal anal tone still counts (central_cord_sacral_sparing golden)", () => {
  const o = run(F("central_cord_sacral_sparing"));
  assert.ok(hasSparing(o, "LOC-SC-006"));
});

// ---- I2: the other leg is «clearly» weak only at ≤ 3/5
test("CTX-005: a 4/5 other leg does not exclude the ACA hemisphere; 3/5 does (bilateral)", () => {
  const e = F("aca_left_crural"); const g = e.motor.groups;
  for (const k of Object.keys(g)) if (/hip|knee|ankle/.test(k)) g[k].L = "4";
  assert.equal(run(e).hypotheses[0].rule_ids[0], "LOC-CTX-005");
  for (const k of Object.keys(g)) if (/hip|knee|ankle/.test(k)) g[k].L = "3";
  assert.ok(conf(run(e), "LOC-CTX-005") < 0.2);
});

// ---- I3: one medial frontal lesion explains the leg sensory loss: no «cord + cortex» pair from a single grasp (probe 3)
test("CTX-012: grasp + bilateral leg hypoesthesia without a level is not multifocal cord + both paracentral lobules (probe 3)", () => {
  const e = grasp(F("spastic_paraparesis_no_level"));
  e.sensory = { overall: { pain_temp: "abnormal", light_touch: "abnormal", vibration: "normal", proprioception: "normal" }, regions: { pain_temp: { L4: { R: "hypo", L: "hypo" }, L5: { R: "hypo", L: "hypo" }, S1: { R: "hypo", L: "hypo" } } } };
  const o = run(e);
  assert.notEqual(o.status, "multifocal");
  assert.ok(!(o.hypotheses.filter((h: any) => ["LOC-SC-011", "LOC-CTX-012"].includes(h.rule_ids[0]) && h.confidence > 0.5).length >= 2));
});
