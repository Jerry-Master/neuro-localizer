// Findings that are explained, left over or used to rule a level out: ALG-B-06, B-08, B-12, B-13, F-11, F-14.
import { test } from "node:test";
import assert from "node:assert/strict";
import { localize, nextExams, whyNotLevels, LEVEL_CLAUSES } from "../src/index.ts";
import { load, validateExam, errs } from "./helpers.ts";
import { leftOver } from "../src/next.ts";
import { setPtr } from "../src/discriminate.ts";

const fixture = (id: string, extra: Record<string, unknown> = {}) => { const e = structuredClone(load(`fixtures/${id}.input.json`)); for (const [p, v] of Object.entries(extra)) setPtr(e, p, v); return e; };
const empty = (extra: Record<string, unknown>) => { const e: any = { schema_version: "0.3.0", meta: { exam_id: "t", locale: "es", input_methods: ["form"], confirmed_by_user: true, provenance: { "/motor": "form" } } }; for (const [p, v] of Object.entries(extra)) setPtr(e, p, v); return e; };

test("ALG-B-13: one stray fasciculation in the arm does not add a second disease to a cauda equina", () => {
  const p = "/motor/fasciculations/shoulder_abduction/L";
  const o: any = localize(fixture("cauda_equina_symmetric_central_disc", { [p]: "present" }));
  assert.notEqual(o.status, "multifocal");
  assert.equal(o.hypotheses[0].rule_ids[0], "LOC-CE-001");
  assert.ok(o.hypotheses[0].unexplained.includes(p), "the stray finding stays visible");
});
test("ALG-B-13: a leg fasciculation is explained by the cauda equina", () => {
  const o: any = localize(fixture("cauda_equina_symmetric_central_disc", { "/motor/fasciculations/hip_flexion/L": "present" }));
  assert.equal(o.hypotheses[0].rule_ids[0], "LOC-CE-001");
  assert.deepEqual(o.hypotheses[0].unexplained, []);
});
test("ALG-B-12: a mydriasis nobody explains is reported as unexplained", () => {
  const p = "/cranial_nerves/pupils/size/R";
  const o: any = localize(fixture("anterior_cord_t10", { [p]: "mydriatic" }));
  assert.ok(o.hypotheses[0].unexplained.includes(p));
});
test("ALG-F-14: face, arm and hand sensory loss with face-arm weakness is one lesion of the opposite hemisphere", () => {
  const e = empty({ "/motor/groups/shoulder_abduction/R": "3", "/motor/groups/elbow_extension/R": "3", "/motor/groups/finger_extension/R": "2", "/cranial_nerves/VII/forehead/R": "normal", "/cranial_nerves/VII/lower_face/R": "weak", "/mental_status/language/aphasia_type": "broca",
    "/sensory/areas/light_touch/face/R": "hypo", "/sensory/areas/light_touch/arm/R": "hypo", "/sensory/areas/light_touch/hand/R": "hypo" });
  assert.ok((validateExam as any)(e), errs(validateExam));
  const o: any = localize(e);
  assert.notEqual(o.status, "multifocal");
  assert.equal(o.hypotheses[0].side, "L");
  assert.deepEqual(o.hypotheses[0].unexplained, []);
});
test("ALG-F-11: every level clause can be reached and never speaks about a level that is in the result", () => {
  assert.equal(new Set(LEVEL_CLAUSES.map((c) => c.id)).size, LEVEL_CLAUSES.length);
  const e = fixture("anterior_cord_t10"); const o: any = localize(e);
  const w = whyNotLevels(e, o.hypotheses.map((h: any) => h.level));
  assert.ok(!w.some((x) => x.level === "spinal_cord"));
  for (const lv of ["neuromuscular_junction", "muscle", "root_plexus_nerve"]) assert.equal(w.find((x) => x.level === lv)?.strength, "excludes", lv);
  assert.ok(w.every((x) => x.reasons.every((r) => r.findings.length > 0 && r.text)));
});
test("ALG-B-06: a simulated finding the leading result cannot explain is recognised as incoherent with it", () => {
  const legs = { "/motor/groups/hip_flexion/L": "3", "/motor/groups/hip_flexion/R": "3", "/motor/groups/knee_extension/L": "3", "/motor/groups/knee_extension/R": "3", "/reflexes/plantar/L": { response: "extensor" }, "/reflexes/plantar/R": { response: "extensor" },
    "/sensory/level/pain_temp/L": "T10", "/sensory/level/pain_temp/R": "T10", "/sensory/level/light_touch/L": "T10", "/sensory/level/light_touch/R": "T10" };
  const p = "/cranial_nerves/pupils/size/R";
  assert.ok(leftOver(localize(empty({ ...legs, [p]: "mydriatic" })), p));
  assert.ok(!leftOver(localize(empty(legs)), "/motor/groups/hip_flexion/L"));
  for (const n of nextExams(empty(legs)) as any[]) assert.ok(n.gain > 0);
});
test("Broca aphasia with right face and arm weakness is the left perisylvian cortex, not two cervical roots", () => {
  const o: any = localize(empty({ "/motor/groups/shoulder_abduction/R": "3", "/motor/groups/elbow_extension/R": "3", "/motor/groups/finger_extension/R": "2", "/cranial_nerves/VII/lower_face/R": "weak", "/cranial_nerves/VII/forehead/R": "normal", "/mental_status/language/aphasia_type": "broca" }));
  assert.equal(o.hypotheses[0].rule_ids[0], "LOC-CTX-001"); assert.equal(o.hypotheses[0].side, "L");
});
test("ALG-F-22: neglect with a proportional flaccid hemiplegia is the right hemisphere", () => {
  const arm = ["shoulder_abduction", "elbow_extension", "finger_extension"], leg = ["hip_flexion", "knee_extension", "ankle_dorsiflexion"];
  const o: any = localize(empty({ "/mental_status/neglect": { side: "L" }, ...Object.fromEntries([...arm, ...leg].map((g) => [`/motor/groups/${g}/L`, "1"])), "/reflexes/deep_tendon/patellar/L": "0", "/motor/tone/upper_limb/L": "reduced" }));
  assert.equal(o.hypotheses[0].rule_ids[0], "LOC-CTX-002"); assert.equal(o.hypotheses[0].side, "R");
});
test("ALG-B-13: cervical myelopathy with a distal polyneuropathy names both", () => {
  const both = (p: string, v: unknown) => ({ [`${p}/L`]: v, [`${p}/R`]: v });
  const o: any = localize(empty({ ...both("/motor/groups/finger_abduction", "4"), ...both("/motor/groups/hip_flexion", "4"), ...both("/reflexes/deep_tendon/patellar", "3+"), ...both("/reflexes/deep_tendon/achilles", "0"), ...both("/reflexes/plantar", { response: "extensor" }), ...both("/reflexes/pathological/hoffmann", "present"),
    "/sensory/patterns/stocking": { side: "bilateral", modalities: ["vibration", "pain_temp"], value: "hypo" } }));
  assert.equal(o.status, "multifocal"); assert.deepEqual(o.hypotheses.slice(0, 2).map((h: any) => h.rule_ids[0]).sort(), ["LOC-PNP-001", "LOC-SC-004"]);
});
