// 0.23.0: cases reported by the fourth QA round, each reproduced before the fix.
import { test } from "node:test";
import assert from "node:assert/strict";
import { localize } from "../src/index.ts";
import { REGISTRY, validateExam, errs } from "./helpers.ts";
import { exam, oneSigns, twoSigns } from "./battery.ts";
import { SWEEP } from "./tier.ts";

const run = (o: Record<string, unknown>) => {
  const e = exam("qa4", Object.entries(o).map(([ptr, value]) => ({ ptr, value })) as any);
  assert.ok((validateExam as any)(e), errs(validateExam));
  return localize(e, { registry: REGISTRY }) as any;
};
const both = (p: string, v: unknown) => ({ [`${p}/L`]: v, [`${p}/R`]: v });
const M = "/motor/groups/", D = "/reflexes/deep_tendon/", C = "/cranial_nerves/", RG = "/sensory/regions/", AR = "/sensory/areas/";
const top = (o: any) => o.hypotheses[0], id = (o: any) => top(o).rule_ids[0];
const SIDES = ["L", "R"] as const;

test("foot drop with the sensory loss written by area: peroneal nerve or L5 root, on either side", () => {
  for (const s of SIDES) for (const mod of ["light_touch", "pain_temp"]) {
    const o = run({ [`${M}ankle_dorsiflexion/${s}`]: "1", [`${AR}${mod}/foot/${s}`]: "hypo", [`${D}patellar/${s}`]: "2+" });
    assert.equal(id(o), "LOC-PN-014"); assert.equal(top(o).side, s); assert.deepEqual(top(o).unexplained, []); assert.ok(top(o).confidence <= 0.6);
  }
  // a second weak peroneal muscle or an extensor plantar is another picture
  assert.notEqual(id(run({ [`${M}ankle_dorsiflexion/R`]: "1", [`${M}ankle_eversion/R`]: "2", [`${AR}light_touch/foot/R`]: "hypo" })), "LOC-PN-014");
  assert.notEqual(id(run({ [`${M}ankle_dorsiflexion/R`]: "1", [`${AR}light_touch/foot/R`]: "hypo", "/reflexes/plantar/R": { response: "extensor" } })), "LOC-PN-014");
});

test("T1 and L3 roots need their dermatome or two nerves", () => {
  for (const s of SIDES) {
    assert.equal(id(run({ [`${M}finger_abduction/${s}`]: "3", [`${M}thumb_abduction/${s}`]: "3", [`${RG}light_touch/T1/${s}`]: "hypo" })), "LOC-RAD-019");
    assert.equal(id(run({ [`${M}knee_extension/${s}`]: "3", [`${RG}pain_temp/L3/${s}`]: "hypo", [`${D}patellar/${s}`]: "1+" })), "LOC-RAD-031");
    assert.ok(!run({ [`${M}finger_abduction/${s}`]: "3" }).hypotheses.some((h: any) => h.rule_ids[0] === "LOC-RAD-019"));
  }
});

test("red desaturation is an optic nerve sign: orbital apex", () => {
  const o = run({ [`${C}eom/cn3_palsy/R`]: "complete", [`${C}eom/cn6_palsy/R`]: "complete", "/signs/cn/red_desaturation/R": "present" });
  assert.match(top(o).structure.label, /^Vértice de la órbita/);
  assert.ok(!o.reasoning_chain.some((s: any) => /ojo (derecha|izquierda)\b/.test(s.text)));
});

test("myotonia argues against Lambert-Eaton, even with facilitation", () => {
  const w = { ...both(`${M}hip_flexion`, "3"), ...both(`${M}shoulder_abduction`, "3"), ...both(`${D}patellar`, "0"), ...both(`${D}biceps`, "0"), "/signs/maneuvers/facilitation": "present" };
  assert.equal(id(run(w)), "LOC-NMJ-002"); assert.equal(id(run({ ...w, "/signs/movement/myotonia": "present" })), "LOC-MUS-001");
});

test("vibration and position loss in both feet: nerves or posterior columns, unless the ankle jerks are reduced", () => {
  const w = { ...both(`${AR}vibration/foot`, "hypo"), ...both(`${AR}proprioception/foot`, "hypo") };
  const o = run(w); assert.match(top(o).structure.label, /cordones posteriores/); assert.ok(top(o).confidence <= 0.5);
  assert.doesNotMatch(top(run({ ...w, ...both(`${D}achilles`, "0") })).structure.label, /cordones/);
});

test("position loss written zone by zone counts like the hemibody pattern, only on the weak side", () => {
  const w = Object.fromEntries(["elbow_extension", "finger_abduction", "hip_flexion", "ankle_dorsiflexion"].map((k) => [`${M}${k}/R`, "3"] as [string, unknown]).concat([["/reflexes/plantar/R", { response: "extensor" }]]));
  const dc = (s: string) => ({ [`${AR}proprioception/hand/${s}`]: "hypo", [`${AR}proprioception/foot/${s}`]: "hypo" });
  assert.equal(id(run({ ...w, ...dc("R") })), "LOC-BS-037"); assert.notEqual(id(run({ ...w, ...dc("L") })), "LOC-BS-037");
});

test("something that is not an exam is «not enough data»", () => {
  for (const x of [null, [], "x", {}, { motor: null }, { motor: [] }, { motor: "x" }, { motor: { groups: null } }]) {
    const o = localize(x as any) as any; assert.equal(o.status, "insufficient_data", JSON.stringify(x)); assert.deepEqual(o.hypotheses, []);
  }
});

test("texts: the crossed straight leg raise names its leg; one acute phase notice", () => {
  const o = run({ "/signs/maneuvers/crossed_lasegue/L": "present" });
  assert.ok(o.reasoning_chain.some((s: any) => /Lasègue cruzado al levantar la pierna izquierda/.test(s.text)));
  const w = run({ ...both(`${M}hip_flexion`, "3"), ...both(`${M}shoulder_abduction`, "3") });
  assert.ok(w.warnings.filter((x: any) => x.code === "ACUTE_PHASE_UMN_MAY_BE_FLACCID").length <= 1);
});

test("battery sample: the first hypothesis has the highest confidence, both sides of a tie are kept, no option is compared with itself", SWEEP, () => {
  const all = twoSigns(oneSigns()).filter((_, i) => i % 40 === 0);
  for (const p of all) {
    const o = localize(exam("s", p), { registry: REGISTRY }) as any, tag = JSON.stringify(p);
    assert.ok(o.hypotheses.every((h: any) => h.confidence <= o.hypotheses[0].confidence), tag);
    for (const x of o.suggested_exams) { const m = /«(.+?)» (?:de|frente a) «(.+?)»/.exec(x.reason ?? ""); assert.ok(!m || m[1] !== m[2], tag); }
  }
  const o = run({ [`${RG}light_touch/C5/L`]: "hyper", [`${RG}light_touch/C6/R`]: "hyper" });
  assert.deepEqual(o.hypotheses.filter((h: any) => h.rule_ids[0] === "LOC-CRS-010").map((h: any) => h.side).sort(), ["L", "R"]);
});
