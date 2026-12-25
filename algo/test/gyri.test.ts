// 0.25.0: a cortical result is named after the gyri its findings point to, and says which finding goes to which gyrus.
import { test } from "node:test";
import assert from "node:assert/strict";
import { localize } from "../src/index.ts";
import { GYRI } from "../src/gyri.ts";
import { REGISTRY } from "./helpers.ts";
import { exam } from "./battery.ts";

const run = (o: Record<string, unknown>) => localize(exam("gyri", Object.entries(o).map(([ptr, value]) => ({ ptr, value })) as any), { registry: REGISTRY }) as any;
const arm = (s: string, v = "2") => Object.fromEntries(["shoulder_abduction", "elbow_flexion", "finger_abduction"].map((m) => [`/motor/groups/${m}/${s}`, v]));
const leg = (s: string, v = "2") => Object.fromEntries(["hip_flexion", "ankle_dorsiflexion"].map((m) => [`/motor/groups/${m}/${s}`, v]));
const face = (s: string) => ({ [`/cranial_nerves/VII/lower_face/${s}`]: "weak" });
const APH = "/mental_status/language/aphasia_type";
const ids = (h: any) => (h.parts ?? []).map((p: any) => p.atlas_id);

test("Broca with face, arm and leg: inferior frontal and precentral gyri; the leg goes to the white matter", () => {
  const h = run({ [APH]: "broca", ...face("R"), ...arm("R"), ...leg("R", "4"), "/reflexes/plantar/R": { response: "extensor" } }).hypotheses[0];
  assert.deepEqual(ids(h), ["ctx.l.parsopercularis", "ctx.l.precentral.face", "ctx.l.precentral.hand", "wm.l.corona_radiata"]);
  assert.match(h.structure.label, /giro frontal inferior .* y giro precentral \(cara, mano y brazo\)$/);
});
test("only what was found is named: Broca and face, without an arm", () => {
  const h = run({ [APH]: "broca", ...face("R") }).hypotheses[0];
  assert.match(h.structure.label, /giro precentral \(cara\)$/);
});
test("medial frontal: the leg is the paracentral lobule, the arm is not the lateral precentral gyrus", () => {
  const h = run({ ...leg("R"), ...arm("R", "4"), "/reflexes/plantar/R": { response: "extensor" }, "/reflexes/frontal_release/grasp/R": "present", "/mental_status/executive/abulia": "present" }).hypotheses[0];
  assert.deepEqual(ids(h), ["ctx.l.paracentral.m1_leg", "ctx.l.superiorfrontal", "ctx.l.caudalanteriorcingulate", "wm.l.corona_radiata"]);
});
test("gaze palsy points to the posterior middle frontal gyrus, neglect to the inferior parietal lobule", () => {
  const p = { "/reflexes/plantar/R": { response: "extensor" } };
  assert.ok(ids(run({ "/cranial_nerves/eom/horizontal_gaze_palsy": "R", ...face("R"), ...arm("R"), ...p }).hypotheses[0]).includes("ctx.l.caudalmiddlefrontal"));
  assert.ok(ids(run({ "/mental_status/neglect": { side: "L" }, ...face("L"), ...arm("L") }).hypotheses[0]).includes("ctx.r.inferiorparietal"));
});
test("an unclassified aphasia does not separate gyri: general name and no parts", () => {
  const h = run({ "/mental_status/language/fluency": "nonfluent", [APH]: "unclassified" }).hypotheses[0];
  assert.equal(h.parts, undefined); assert.match(h.structure.label, /perisilviana/);
});
test("parts only cite findings the hypothesis explains, and every gyrus is in the atlas", () => {
  for (const o of [{ [APH]: "global", ...face("R"), ...arm("R"), ...leg("R") }, { [APH]: "wernicke" }, { [APH]: "conduction" }, { [APH]: "transcortical_motor" }])
    for (const h of run(o).hypotheses) for (const p of h.parts ?? []) for (const f of p.findings) assert.ok(h.explains.includes(f), `${p.atlas_id} ${f}`);
  const reg = JSON.stringify(REGISTRY);
  for (const g of GYRI) for (const a of g.atlas) assert.ok(reg.includes(a), a);
});
