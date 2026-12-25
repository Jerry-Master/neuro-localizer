// 0.22.0: cases reported by the third QA round, each reproduced before the fix.
import { test } from "node:test";
import assert from "node:assert/strict";
import { localize, shownLevels, whyNotLevels } from "../src/index.ts";
import { CASES, REGISTRY, load, validateExam, errs } from "./helpers.ts";
import { exam } from "./battery.ts";

const run = (o: Record<string, unknown>) => {
  const e = exam("qa3", Object.entries(o).map(([ptr, value]) => ({ ptr, value })) as any);
  assert.ok((validateExam as any)(e), errs(validateExam));
  return localize(e, { registry: REGISTRY }) as any;
};
const both = (p: string, v: unknown) => ({ [`${p}/L`]: v, [`${p}/R`]: v });
const M = "/motor/groups/", D = "/reflexes/deep_tendon/", C = "/cranial_nerves/", RG = "/sensory/regions/";
const top = (o: any) => o.hypotheses[0], id = (o: any) => top(o).rule_ids[0];
const has = (o: any, r: string) => o.hypotheses.find((h: any) => h.rule_ids[0] === r);
const EYE = { [`${C}eom/cn3_palsy/R`]: "complete", [`${C}eom/cn6_palsy/R`]: "complete", [`${C}V/sensation/light_touch/V1/R`]: "hypo" };

test("an afferent defect of the other eye neither makes an orbital apex nor is explained by it", () => {
  const same = run({ ...EYE, [`${C}II/rapd`]: "R" }), other = run({ ...EYE, [`${C}II/rapd`]: "L" });
  assert.match(top(same).structure.label, /^Vértice de la órbita/); assert.deepEqual(top(same).unexplained, []);
  assert.doesNotMatch(top(other).structure.label, /Vértice/); assert.deepEqual(top(other).unexplained, [`${C}II/rapd`]);
});

test("orbital apex explains the field loss of its own eye: one lesion, not two", () => {
  const o = run({ ...EYE, [`${C}II/visual_fields`]: { pattern: "central_scotoma", eye: "R" } });
  assert.notEqual(o.status, "multifocal"); assert.match(top(o).structure.label, /^Vértice de la órbita/); assert.deepEqual(top(o).unexplained, []);
});

const HEMI = Object.fromEntries(["elbow_extension", "finger_abduction", "hip_flexion", "ankle_dorsiflexion"].map((k) => [`${M}${k}/R`, "3"]).concat([["/reflexes/plantar/R/response", "extensor"]]));
const DC = (side: string) => ({ "/sensory/patterns/hemibody": { side, modalities: ["vibration", "proprioception"], value: "hypo", includes_face: false } });
test("weakness and position loss: same side is medial medulla or upper cord, opposite side stays unexplained", () => {
  const same = run({ ...HEMI, ...DC("R") });
  assert.equal(id(same), "LOC-BS-037"); assert.match(top(same).structure.label, /Bulbo medial izquierdo.*médula cervical/);
  const other = run({ ...HEMI, ...DC("L") });
  assert.equal(has(other, "LOC-BS-037"), undefined);
  for (const h of other.hypotheses.filter((x: any) => x.rule_ids[0] === "LOC-SUB-001")) assert.ok(h.unexplained.includes("/sensory/patterns/hemibody"));
  assert.ok(top(other).confidence < 0.9, `${id(other)} ${top(other).confidence}`);
});

test("cauda equina reads the same with the lost ankle jerk on either side", () => {
  const legs = { ...both(`${M}ankle_plantarflexion`, "4"), ...both(`${M}ankle_dorsiflexion`, "4"), "/sphincters/bladder": "retention", "/sensory/patterns/saddle": { side: "bilateral", modalities: ["pain_temp"], value: "hypo" } };
  const none = { "/sphincters/bladder": "retention", "/sensory/patterns/saddle": { side: "bilateral", modalities: ["pain_temp"], value: "hypo" } };
  for (const base of [legs, none]) {
    const l = run({ ...base, [`${D}achilles/L`]: "0", [`${D}achilles/R`]: "2+" }), r = run({ ...base, [`${D}achilles/R`]: "0", [`${D}achilles/L`]: "2+" });
    assert.equal(id(l), "LOC-CE-001"); assert.equal(id(r), "LOC-CE-001"); assert.equal(top(l).confidence, top(r).confidence);
  }
});

test("aphasia does not explain a hemianopia of its own hemisphere's side, nor paint that radiation", () => {
  const f = (h: string) => run({ "/mental_status/language/fluency": "nonfluent", "/mental_status/language/comprehension": "intact", "/mental_status/language/repetition": "impaired", [`${C}II/visual_fields`]: { pattern: "homonymous_hemianopia", hemifield: h } });
  const painted = (o: any) => o.hypotheses.filter((h: any) => h.rule_ids[0] === "LOC-CTX-003").flatMap((h: any) => h.highlight.map((x: any) => x.atlas_id));
  assert.ok(!painted(f("L")).includes("wm.l.optic_radiation_meyer"));
});

test("lateral medulla explains crossed pain loss recorded by body area", () => {
  const o = run({ [`${C}V/sensation/pain_temp/V1/L`]: "hypo", [`${C}V/sensation/pain_temp/V2/L`]: "hypo", [`${C}IX_X/palate_elevation/L`]: "weak", "/coordination/finger_nose/L": "dysmetria",
    [`${C}pupils/size/L`]: "miotic", [`${C}eyelids/ptosis/L`]: "partial", "/sensory/areas/pain_temp/hand/R": "hypo", "/sensory/areas/pain_temp/foot/R": "hypo" });
  assert.equal(id(o), "LOC-BS-031"); assert.deepEqual(top(o).unexplained, []);
});

const S1 = (s: string) => ({ [`${M}ankle_plantarflexion/${s}`]: "3", [`${D}achilles/${s}`]: "0", [`${RG}pain_temp/S1/${s}`]: "hypo" });
const L5 = (s: string) => ({ [`${M}hallux_extension/${s}`]: "3", [`${M}ankle_dorsiflexion/${s}`]: "4", [`${RG}pain_temp/L5/${s}`]: "hypo" });
test("two roots are not a polyneuropathy", () => {
  const two = run({ ...L5("R"), ...S1("L"), [`${D}achilles/R`]: "2+" });
  assert.equal(has(two, "LOC-PNP-001"), undefined); assert.equal(two.status, "multifocal");
  const same = run({ ...S1("L"), ...S1("R") });
  assert.ok(top(same).confidence <= 0.5); assert.match(top(same).structure.label, /raíces/);
});

test("a brisk ankle jerk goes against the S1 root", () => {
  const o = run({ [`${M}ankle_plantarflexion/R`]: "3", [`${RG}pain_temp/S1/R`]: "hypo", [`${RG}light_touch/S1/R`]: "hypo", [`${D}achilles/R`]: "4+", [`${D}achilles/L`]: "2+" });
  assert.notEqual(o.status, "localized");
  const h = has(o, "LOC-RAD-061"); if (h) { assert.ok(h.confidence <= 0.5); assert.ok(h.contradicting.includes(`${D}achilles/R`)); }
});

const PROX = { ...both(`${M}shoulder_abduction`, "4"), ...both(`${M}hip_flexion`, "4"), "/sensory/overall/light_touch": "normal", "/sensory/overall/pain_temp": "normal", "/sensory/overall/vibration": "normal", "/sensory/overall/proprioception": "normal" };
test("myotonia supports muscle; post-exercise facilitation, Lambert-Eaton", () => {
  const dtr = Object.assign({}, ...["biceps", "patellar", "achilles"].map((k) => both(`${D}${k}`, "2+")));
  const plain = run({ ...PROX, ...dtr }), myo = run({ ...PROX, ...dtr, "/signs/movement/myotonia": "present" });
  assert.equal(id(myo), "LOC-MUS-001"); assert.ok(top(myo).confidence >= top(plain).confidence); assert.deepEqual(top(myo).unexplained, []);
  const abs = Object.assign({}, ...["biceps", "patellar", "achilles"].map((k) => both(`${D}${k}`, "0")));
  const no = has(run({ ...PROX, ...abs }), "LOC-NMJ-002"), yes = run({ ...PROX, ...abs, "/signs/maneuvers/facilitation": "present" });
  assert.ok(no.confidence <= 0.5); assert.equal(id(yes), "LOC-NMJ-002"); assert.ok(top(yes).confidence > 0.5); assert.deepEqual(top(yes).unexplained, []);
});

test("a level offered by the first hypothesis is never listed as ruled out", () => {
  const WORD: Record<string, RegExp> = { cortex: /corteza|hemisferio/i, subcortical: /cápsula|tálamo|ganglios basales/i, brainstem: /tronco|bulbo|protuberancia|mesencéfalo/i, spinal_cord: /médula/i, neuromuscular_junction: /unión neuromuscular/i, muscle: /músculo/i };
  for (const n of CASES) {
    const e = load(`fixtures/${n}.input.json`), o = localize(e, { registry: REGISTRY }) as any; if (!o.hypotheses.length) continue;
    for (const w of whyNotLevels(e, shownLevels(o.hypotheses))) assert.ok(!WORD[w.level]?.test(top(o).structure.label), `${n}: «${top(o).structure.label}» vs ${w.level}`);
  }
});

test("a suggestion names two different answers or says it only adds weight; labels keep whole parentheses", () => {
  for (const n of CASES) {
    const o = localize(load(`fixtures/${n}.input.json`), { registry: REGISTRY }) as any;
    for (const s of o.suggested_exams) if (s.code === "DISCRIMINATE") { assert.ok(!s.if_normal || s.if_normal !== s.if_abnormal, n); assert.doesNotMatch(s.reason, /«—»/, n); }
    for (const h of o.hypotheses) { const l = h.structure.short_label ?? ""; assert.equal(l.split("(").length, l.split(")").length, `${n}: ${l}`); }
  }
});
