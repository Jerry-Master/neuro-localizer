import { test } from "node:test";
import assert from "node:assert/strict";
import { localize, RULES } from "../src/index.ts";
import { RANK_RULE, DISC_RULE } from "../src/rules.ts";
import { DISCRIMINATORS } from "../src/discriminators.ts";
import { mrc, isWeak } from "../src/normalize.ts";
import { load, validateOut, errs, REGISTRY } from "./helpers.ts";

const ID = /^((NRM|DRV|LOC|RNK)-[A-Z0-9]+-[0-9]{3}|COG-[A-Z]+-[A-Z]+(-[A-Z]+)?)$/;
test("rule IDs: format, unique, validation status + review reference", () => {
  const ids = RULES.map((r: any) => r.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const r of RULES as any[]) {
    assert.match(r.id, ID);
    assert.ok(["approved", "corrected_pending_recheck", "pending"].includes(r.validation), r.id);
    assert.ok(r.review, r.id);
  }
});

test("MedBot statuses: 31 approved derive/localize rules after the PR #8 review (+ NRM-SIDE-001); unreviewed rules pending", () => {
  const by = (v: string) => (RULES as any[]).filter((r) => r.validation === v).map((r) => r.id);
  assert.equal(by("approved").length, 31);
  for (const id of ["LOC-SUB-002", "LOC-CTX-003", "LOC-PN-011", "LOC-PN-020", "LOC-PN-030", "LOC-PN-040", "LOC-SC-003", "LOC-CE-001", "LOC-SC-002", "LOC-BS-031", "LOC-SC-008", "LOC-SC-009", "LOC-CTX-009", "LOC-SC-010", "LOC-SUB-001", "LOC-PLX-010", "DRV-MOT-006", "LOC-RAD-015", "LOC-RAD-016", "LOC-RAD-017", "LOC-RAD-018"])
    assert.equal((RULES as any[]).find((r) => r.id === id)?.validation, "pending", id);
  // PR #8 «aprobada con cambio» (change applied) → corrected_pending_recheck; «aprobada» → approved.
  for (const id of ["LOC-AUT-001", "LOC-AUT-002", "LOC-NMJ-003", "LOC-NMJ-002", "LOC-MUS-002", "LOC-BS-040", "LOC-PN-061"])
    assert.equal((RULES as any[]).find((r) => r.id === id)?.validation, "corrected_pending_recheck", id);
  for (const id of ["LOC-PN-070", "LOC-CN-004", "LOC-CN-011", "DRV-CRB-001"]) assert.equal((RULES as any[]).find((r) => r.id === id)?.validation, "approved", id);
  assert.equal(DISC_RULE.validation, "pending");
  assert.equal(RANK_RULE.maxConfidence, 0.95);
});

test("every discriminator referenced by a rule is defined (and every definition is used)", () => {
  const used = new Set((RULES as any[]).flatMap((r) => (r.hyp?.discriminators ?? []).map((d: any) => d.id)));
  for (const id of used) assert.ok(DISCRIMINATORS[id as string], id as string);
  assert.deepEqual(Object.keys(DISCRIMINATORS).filter((id) => !used.has(id)), []);
});

test("MRC normalization {base, sub}", () => {
  assert.deepEqual([mrc("3+")!.base, mrc("2+")!.base, mrc("5-")!.base, mrc("5-")!.sub], [3, 2, 5, -1]);
  assert.equal(isWeak(mrc("5-")), true);
  assert.equal(mrc("5-")!.definite, false);
  assert.equal(isWeak(mrc("5")), false);
});

const minimal = () => structuredClone(load("fixtures/common_peroneal_left.input.json"));

test("empty exam → insufficient_data, schema-valid", () => {
  const out = localize({ schema_version: "0.2.1", meta: { exam_id: "empty", locale: "en", provenance: { "/meta": "form" } } } as any);
  assert.equal(out.status, "insufficient_data");
  assert.ok(validateOut(out), errs(validateOut));
});

test("informal subgrade emits MRC_SUBGRADE_NORMALIZED; 4+ never implies clonus", () => {
  const ex = minimal();
  ex.motor.groups.ankle_dorsiflexion.L = "3+";
  ex.motor.groups.knee_extension = { L: "4+", R: "5" };
  const out = localize(ex, { registry: REGISTRY });
  assert.ok(out.warnings.some((w: any) => w.code === "MRC_SUBGRADE_NORMALIZED"));
  assert.ok(!out.derived_signs.some((d: any) => d.code === "SIGN.UMN_PATTERN"));
  assert.ok(validateOut(out), errs(validateOut));
});

test("unexamined findings never contradict (omission ≠ normal)", () => {
  const ex = minimal();
  const before = localize(ex, { registry: REGISTRY }).hypotheses.find((h: any) => h.rule_ids[0] === "LOC-PN-010");
  delete ex.motor.groups.ankle_inversion;
  const after = localize(ex, { registry: REGISTRY }).hypotheses.find((h: any) => h.rule_ids[0] === "LOC-PN-010");
  assert.ok(before && after);
  assert.equal(after.contradicting.length, 0);
  assert.equal(after.score_breakdown.soft + after.score_breakdown.hard + after.score_breakdown.incompatible, 0);
});

test("locale en renders English text; template_id + params kept", () => {
  const ex = minimal();
  ex.meta.locale = "en";
  const out = localize(ex, { registry: REGISTRY });
  assert.match(out.hypotheses[0].structure.label, /common peroneal/);
  for (const s of out.reasoning_chain) { assert.match(s.template_id, /^[a-z0-9_.]+$/); assert.equal(typeof s.params, "object"); }
});

test("mirror symmetry: right-sided peroneal case localizes right", () => {
  const ex = minimal();
  const swap = (o: any): any => Array.isArray(o) ? o.map(swap) : o && typeof o === "object"
    ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k === "L" ? "R" : k === "R" ? "L" : k, typeof v === "string" && (v === "L" || v === "R") ? (v === "L" ? "R" : "L") : swap(v)])) : o;
  const m = swap(ex);
  const out = localize(m, { registry: REGISTRY });
  assert.equal(out.hypotheses[0].side, "R");
  assert.equal(out.hypotheses[0].structure.atlas_id, "pns.lumbosacral.r.common_peroneal");
});

// ---- near-miss tests (VP: don't overfit the goldens)
const top = (ex: any) => localize(ex, { registry: REGISTRY }).hypotheses[0].rule_ids[0];
const fx = (n: string) => structuredClone(load(`fixtures/${n}.input.json`));

test("near-miss: peroneal exam + weak inversion and hip abduction → L5 root", () => {
  const ex = minimal();
  ex.motor.groups.ankle_inversion.L = "3"; ex.motor.groups.hip_abduction.L = "4";
  assert.equal(top(ex), "LOC-RAD-051");
});
test("near-miss: peroneal exam + weak hamstrings and reduced ankle jerk → sciatic", () => {
  const ex = minimal();
  ex.motor.groups.knee_flexion.L = "4"; ex.reflexes.deep_tendon.achilles.L = "1+";
  assert.equal(top(ex), "LOC-PN-012");
});
test("near-miss: pure deep-peroneal pattern (eversion and dorsum of foot spared) → deep peroneal", () => {
  const ex = minimal();
  ex.motor.groups.ankle_eversion.L = "5";
  ex.sensory.regions.light_touch["n.superficial_peroneal"].L = "normal"; ex.sensory.regions.pain_temp["n.superficial_peroneal"].L = "normal";
  assert.equal(top(ex), "LOC-PN-011");
});
test("near-miss: ulnar hand pattern with FDP IV–V/FCU and dorsal ulnar skin spared → Guyon", () => {
  const ex = fx("ulnar_elbow_left");
  ex.motor.groups.finger_flexion_ulnar.L = "5"; ex.motor.groups.wrist_flexion_ulnar.L = "5";
  ex.sensory.regions.pain_temp["n.ulnar_dorsal_cutaneous"].L = "normal";
  assert.equal(top(ex), "LOC-PN-031");
});
test("near-miss: median hand pattern + weak FPL/FDP II–III and thenar sensory loss → proximal median", () => {
  const ex = fx("median_cts_right");
  ex.motor.groups.thumb_flexion.R = "4"; ex.motor.groups.finger_flexion_median.R = "4";
  ex.sensory.regions.pain_temp["n.median_palmar_cutaneous"].R = "hypo";
  assert.equal(top(ex), "LOC-PN-021");
});
test("near-miss: finger drop, brachioradialis and superficial radial skin spared → posterior interosseous", () => {
  const ex = fx("radial_spiral_groove_right");
  ex.motor.groups.wrist_extension.R = "4"; ex.motor.groups.elbow_flexion_brachioradialis.R = "5";
  ex.reflexes.deep_tendon.brachioradialis.R = "2+"; ex.sensory.regions.light_touch["n.radial_superficial"].R = "normal";
  ex.sensory.overall.light_touch = "normal";
  assert.equal(top(ex), "LOC-PN-041");
});
test("near-miss: conus case made asymmetric and radicular (L knee jerk lost, L L4–L5 weakness) → cauda equina", () => {
  const ex = fx("conus_medullaris");
  Object.assign(ex.motor.groups, { knee_extension: { L: "4", R: "5" }, ankle_dorsiflexion: { L: "3", R: "5" }, hallux_extension: { L: "3", R: "5" } });
  ex.motor.groups.ankle_plantarflexion.L = "3";
  ex.reflexes.deep_tendon.patellar.L = "0";
  assert.equal(top(ex), "LOC-CE-001");
});
test("robustness: conus case with bilateral extensor plantars (UMN signs possible in conus) stays conus", () => {
  const ex = fx("conus_medullaris");
  ex.reflexes.plantar = { L: { response: "extensor" }, R: { response: "extensor" } };
  assert.equal(top(ex), "LOC-SC-003");
});
test("dominance check: left neglect with known right language dominance warns NEGLECT_IN_DOMINANT_HEMISPHERE", () => {
  const mk = (dom: string) => ({ schema_version: "0.2.1", meta: { exam_id: "neg", locale: "en", provenance: { "/mental_status": "form" } },
    mental_status: { neglect: { side: "L" }, language: { dominant_hemisphere: dom } } });
  const has = (o: any) => o.warnings.some((w: any) => w.code === "NEGLECT_IN_DOMINANT_HEMISPHERE");
  const a = localize(mk("R") as any, { registry: REGISTRY }), b = localize(mk("L") as any, { registry: REGISTRY });
  assert.ok(has(a)); assert.ok(!has(b));
  assert.ok(validateOut(a), errs(validateOut));
});

// ---- 0.4.0 near-miss tests for the new confusable pairs (pending clinical review)
test("near-miss: Bell's palsy with forehead spared → not a peripheral VII (central face)", () => {
  const ex = fx("bell_palsy_right");
  ex.cranial_nerves.VII.forehead.R = "normal";
  assert.notEqual(top(ex), "LOC-CN-007");
});
test("near-miss: vestibular neuritis + skew deviation (central HINTS) → no longer vestibular nerve", () => {
  const ex = fx("vestibular_neuritis_right");
  ex.cranial_nerves.eom.skew_deviation = "present";
  assert.notEqual(top(ex), "LOC-CN-008");
});
test("near-miss: cerebellar case with an abnormal head impulse on that side and no limb ataxia → vestibular nerve", () => {
  const ex = fx("cerebellar_left");
  ex.coordination = { finger_nose: { R: "normal", L: "normal" }, heel_shin: { R: "normal", L: "normal" } };
  ex.cranial_nerves.VIII.head_impulse.L = "abnormal";
  ex.cranial_nerves.eom.nystagmus = { present: "present", type: "horizontal", fast_phase: "R" };
  assert.equal(top(ex), "LOC-CN-008");
});
test("near-miss: ALS case with hand numbness and no tongue signs → cervical myelopathy", () => {
  const ex = fx("als");
  delete ex.cranial_nerves.XII; delete ex.reflexes.jaw_jerk; ex.speech = { dysarthria: "absent" };
  ex.motor.fasciculations = {}; ex.motor.atrophy = { finger_abduction: { R: "present", L: "present" } };
  ex.reflexes.plantar.L = { response: "extensor" };
  ex.sensory = { overall: { light_touch: "abnormal", pain_temp: "normal", vibration: "abnormal", proprioception: "normal" }, regions: { light_touch: { C7: { R: "hypo", L: "hypo" } } } };
  assert.equal(top(ex), "LOC-SC-004");
});
test("near-miss: Guillain-Barré pattern with a thoracic sensory level → cord, not polyradiculoneuropathy", () => {
  const ex = fx("guillain_barre");
  ex.sensory = { overall: { pain_temp: "abnormal" }, level: { pain_temp: { L: "T10", R: "T10" } } };
  assert.notEqual(top(ex), "LOC-PNP-002");
});
test("near-miss: myasthenia pattern with a dilated pupil and a CN III palsy → third nerve", () => {
  const ex = fx("myasthenia_gravis");
  delete ex.fatigability;
  ex.cranial_nerves.eom.cn3_palsy = { L: "complete", R: "none" }; ex.cranial_nerves.pupils.size.L = "mydriatic";
  assert.equal(top(ex), "LOC-CN-003");
});
test("near-miss: transverse myelitis with vibration and position preserved → anterior cord", () => {
  const ex = fx("transverse_myelitis_t6");
  Object.assign(ex.sensory.overall, { vibration: "normal", proprioception: "normal", light_touch: "normal" });
  delete ex.sensory.level.light_touch;
  assert.equal(top(ex), "LOC-SC-005");
});
test("near-miss: pure motor lacunar case + homolateral hemisensory loss with face → not pure motor", () => {
  const ex = fx("lacunar_pure_motor_right");
  ex.sensory.patterns = { hemibody: { side: "R", modalities: ["pain_temp", "light_touch"], value: "hypo", includes_face: true } };
  ex.sensory.overall.pain_temp = "abnormal";
  assert.notEqual(top(ex), "LOC-SUB-001");
});
