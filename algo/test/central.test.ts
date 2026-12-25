// 0.18.0: central sensory distributions, syndromes with a rule of their own, bladder without sacral signs, clear signs and the way back of reflexes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { localize, localizeSeries } from "../src/index.ts";
import { REGISTRY } from "./helpers.ts";

const meta = (id = "t") => ({ schema_version: "0.3.0", meta: { exam_id: id, confirmed_by_user: true, locale: "es", input_methods: ["form"], provenance: {} } });
const run = (x: any) => localize({ ...meta(), ...x }, { registry: REGISTRY }) as any;
const areas = (z: Record<string, "L" | "R" | "LR">, mods = ["light_touch"]) => ({ areas: Object.fromEntries(mods.map((m) => [m,
  Object.fromEntries(Object.entries(z).map(([a, s]) => [a, Object.fromEntries([...s].map((x) => [x, "hypo"]))]))])) });
const cortical = (k: string, s: string) => ({ cortical: { [k]: { [s]: "impaired" } } });
const face = (s: string) => ({ VII: { lower_face: { [s]: "weak" }, forehead: { [s]: "normal" }, eye_closure: { [s]: "normal" } } });
const legs = (v: string) => ({ hip_flexion: { L: v, R: v }, ankle_dorsiflexion: { L: v, R: v } });
const eom = (x: any) => ({ cranial_nerves: { eom: x } });

const CASES: [string, any, string, string][] = [
  ["face and arm, leg spared", { sensory: areas({ face: "R", arm: "R", hand: "R" }) }, "LOC-CTX-013", "low_confidence"],
  ["face and arm with impaired graphesthesia", { sensory: { ...areas({ face: "R", arm: "R", hand: "R" }), ...cortical("graphesthesia", "R") } }, "LOC-CTX-013", "localized"],
  ["mouth and hand", { sensory: areas({ perioral: "L", hand: "L" }) }, "LOC-SUB-008", "low_confidence"],
  ["leg with impaired graphesthesia", { sensory: { ...areas({ thigh: "R", leg: "R", foot: "R" }), ...cortical("graphesthesia", "R") } }, "LOC-CTX-014", "localized"],
  ["hand with astereognosis", { sensory: { ...areas({ hand: "R" }), ...cortical("stereognosis", "R") } }, "LOC-CTX-015", "localized"],
  ["both hands without position sense", { sensory: areas({ hand: "LR" }, ["vibration", "proprioception"]) }, "LOC-SC-012", "low_confidence"],
  ["both sides of the mouth", { sensory: areas({ perioral: "LR" }) }, "LOC-BS-036", "low_confidence"],
  ["face and tongue", { cranial_nerves: { ...face("R"), XII: { deviation: "R" } } }, "LOC-SUB-009", "localized"],
  ["dysarthria and clumsy hand", { cranial_nerves: face("R"), speech: { dysarthria: "present" }, coordination: { finger_nose: { R: "dysmetria" } } }, "LOC-BS-035", "low_confidence"],
  ["alexia without agraphia", { mental_status: { language: { reading: "impaired", writing: "intact" } }, cranial_nerves: { II: { visual_fields: { pattern: "homonymous_hemianopia", hemifield: "R" } } } }, "LOC-CTX-016", "localized"],
  ["jugular foramen", { cranial_nerves: { IX_X: { palate_elevation: { L: "weak" }, gag: { L: "reduced" } }, XI: { trapezius: { L: "3" } } } }, "LOC-CN-012", "localized"],
  ["III, VI and V1", { cranial_nerves: { eom: { cn3_palsy: { R: "partial" }, cn6_palsy: { R: "partial" } }, V: { sensation: { light_touch: { V1: { R: "hypo" } } } } } }, "LOC-CN-013", "localized"],
  ["VI and Horner", { cranial_nerves: { eom: { cn6_palsy: { R: "partial" } }, eyelids: { ptosis: { R: "partial" } }, pupils: { size: { R: "miotic" } } } }, "LOC-CN-013", "localized"],
  ["retention with gaze palsy", { sphincters: { bladder: "retention" }, ...eom({ horizontal_gaze_palsy: "R" }) }, "LOC-BS-038", "low_confidence"],
  ["weak legs, brisk reflexes and retention", { sphincters: { bladder: "retention" }, motor: { groups: legs("4") }, reflexes: { deep_tendon: { patellar: { L: "3+", R: "3+" }, achilles: { L: "3+", R: "3+" } } } }, "LOC-SC-014", "low_confidence"],
  ["epiconus", { motor: { groups: { ankle_dorsiflexion: { L: "3", R: "3" }, ankle_plantarflexion: { L: "3", R: "3" }, hip_flexion: { L: "5", R: "5" } } },
    reflexes: { deep_tendon: { patellar: { L: "2+", R: "2+" }, achilles: { L: "0", R: "0" } }, plantar: { L: { response: "extensor" }, R: { response: "extensor" } } } }, "LOC-SC-013", "low_confidence"],
  ["Broca aphasia with central facial palsy", { mental_status: { language: { aphasia_type: "broca", fluency: "nonfluent" } }, cranial_nerves: face("R") }, "LOC-CTX-001", "localized"],
];
for (const [name, x, rule, status] of CASES) test(name, () => {
  const o = run(x);
  assert.equal(o.hypotheses[0].rule_ids[0], rule); assert.equal(o.status, status);
  assert.deepEqual(o.hypotheses[0].unexplained, []);
});
test("peripheral look-alikes do not fire the central shapes", () => {
  for (const x of [{ sensory: areas({ hand: "R" }) }, { sensory: areas({ leg: "R", foot: "R" }) }, { sensory: areas({ hand: "LR" }) },
    { sensory: { regions: { light_touch: { C6: { R: "hypo" }, C7: { R: "hypo" } } } } }])
    assert.doesNotMatch(JSON.stringify(run(x).hypotheses.map((h: any) => h.rule_ids[0])), /CTX-01[3-6]|SUB-008|SC-012/, JSON.stringify(x));
});
test("Horner alone: the sympathetic pathway is shown as candidate, never as lesion", () => {
  const o = run({ cranial_nerves: { eyelids: { ptosis: { R: "partial" } }, pupils: { size: { R: "miotic" } } } });
  const r = o.highlight.regions;
  assert.ok(r.length >= 12 && r.every((x: any) => x.role === "candidate" && x.atlas_id.includes(".r.descending_sympathetic")));
  assert.equal(o.status, "undetermined");
});
const series = (exams: any[]) => localizeSeries({ exams: exams.map((x, i) => ({ at: `2026-01-${String(1 + i * 14).padStart(2, "0")}`, exam: { ...meta(`s${i}`), ...x } })) } as any, { registry: REGISTRY }).out as any;
test("a reflex back to normal is a step on the way: recovering nerve keeps the earlier loss", () => {
  const ex = (v: string) => ({ motor: { groups: legs("3") }, reflexes: { deep_tendon: { achilles: { L: v, R: v }, patellar: { L: v, R: v } } } });
  assert.match(JSON.stringify(series([ex("0"), ex("2+")])), /reflexes\/deep_tendon\/achilles/);
});
test("a normal reflex between areflexia and Babinski says nothing", () => {
  const ex = (v: string, plantar: string) => ({ motor: { groups: legs("3") }, reflexes: { deep_tendon: { patellar: { L: v, R: v } }, plantar: { L: { response: plantar }, R: { response: plantar } } } });
  const o = series([ex("0", "mute"), ex("2+", "extensor")]);
  assert.ok(o.hypotheses.every((h: any) => !JSON.stringify([h.explains, h.supporting, h.contradicting, h.unexplained]).includes("/reflexes/deep_tendon/patellar")), JSON.stringify(o.hypotheses[0]));
  assert.ok(!["root", "peripheral_nerve"].includes(o.hypotheses[0].level));
});
