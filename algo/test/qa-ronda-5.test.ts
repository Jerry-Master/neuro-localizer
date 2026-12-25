// 0.24.0: cases reported by the fifth QA round, each reproduced before the fix.
import { test } from "node:test";
import assert from "node:assert/strict";
import { localize } from "../src/index.ts";
import { LOCALIZE } from "../src/rules.ts";
import { REGISTRY, validateExam, errs } from "./helpers.ts";
import { exam } from "./battery.ts";

const run = (o: Record<string, unknown>) => {
  const e = exam("qa5", Object.entries(o).map(([ptr, value]) => ({ ptr, value })) as any);
  assert.ok((validateExam as any)(e), errs(validateExam));
  return localize(e, { registry: REGISTRY }) as any;
};
const M = "/motor/groups/", D = "/reflexes/deep_tendon/", C = "/cranial_nerves/", AR = "/sensory/areas/", FN = "/coordination/finger_nose/", HS = "/coordination/heel_shin/";
const weak = (s: string, v: string, ...k: string[]) => Object.fromEntries(k.map((x) => [`${M}${x}/${s}`, v]));
const both = (p: string, v: unknown) => ({ [`${p}/L`]: v, [`${p}/R`]: v });
const area = (mod: string, s: string, ...z: string[]) => Object.fromEntries(z.map((x) => [`${AR}${mod}/${x}/${s}`, "hypo"]));
const face = (s: string) => Object.fromEntries(["V1", "V2", "V3"].map((x) => [`${C}V/sensation/pain_temp/${x}/${s}`, "hypo"]));
const ARM = ["shoulder_abduction", "elbow_flexion", "elbow_extension", "finger_abduction"], LEG = ["hip_flexion", "knee_extension", "ankle_dorsiflexion"];
const of = (o: any, id: string, side?: string) => o.hypotheses.find((h: any) => h.rule_ids[0] === id && (!side || h.side === side));
const text = (o: any) => o.reasoning_chain.map((s: any) => s.text).join("\n");
const SIDES = [["L", "R"], ["R", "L"]] as const;

test("a lesion never explains the findings of the other side", () => {
  for (const [s, o] of SIDES) {
    const plantar = { [`/reflexes/plantar/${o}`]: { response: "extensor" } };
    const cases: [string, string, Record<string, unknown>, string][] = [
      ["LOC-CB-001", s, { [FN + s]: "dysmetria", [HS + s]: "ataxic", [FN + o]: "dysmetria" }, FN + o],
      ["LOC-BS-021", s, { ...face(s), [`${C}VII/forehead/${s}`]: "weak", [`${C}VII/lower_face/${s}`]: "weak", [FN + s]: "dysmetria", ...area("pain_temp", o, "arm", "leg"), [`${C}VIII/hearing/${o}`]: "reduced" }, `${C}VIII/hearing/${o}`],
      ["LOC-CN-003", s, { [`${C}eom/cn3_palsy/${s}`]: "complete", ...both(`${C}pupils/size`, "mydriatic") }, `${C}pupils/size/${o}`],
      ["LOC-CTX-005", s, { ...weak(o, "2", ...LEG), ...weak(o, "4", ...ARM), ...plantar, [`/reflexes/frontal_release/grasp/${s}`]: "present" }, `/reflexes/frontal_release/grasp/${s}`],
      ["LOC-SC-002", s, { ...weak(s, "2", ...LEG), [`/reflexes/plantar/${s}`]: { response: "extensor" }, [`/sensory/level/pain_temp/${s}`]: "T10", [`/sensory/level/vibration/${s}`]: "T8" }, `/sensory/level/pain_temp/${s}`],
    ];
    for (const [id, side, ex, ptr] of cases) {
      const h = of(run(ex), id, side); assert.ok(h, `${id} ${side} is offered`);
      assert.ok(!h.explains.includes(ptr), `${id} ${side} does not explain ${ptr}`);
    }
  }
});

test("Wallenberg does not claim the pain and temperature loss of its own side of the body", () => {
  const w = { ...face("R"), [`${FN}R`]: "dysmetria", [`${C}eyelids/ptosis/R`]: "partial", [`${C}pupils/size/R`]: "miotic", [`${C}IX_X/dysphagia`]: "present" };
  const hemi = (side: string) => ({ "/sensory/patterns/hemibody": { side, modalities: ["pain_temp"], value: "hypo" } });
  const same = run({ ...w, ...hemi("R") }), other = run({ ...w, ...hemi("L") });
  assert.ok(!of(same, "LOC-BS-031").explains.includes("/sensory/patterns/hemibody")); assert.doesNotMatch(text(same), /hemicuerpo izquierdo/);
  assert.equal(other.hypotheses[0].rule_ids[0], "LOC-BS-031"); assert.ok(other.hypotheses[0].explains.includes("/sensory/patterns/hemibody")); assert.match(text(other), /hemicuerpo izquierdo/);
});

test("neglect with aphasia is a cortical picture, not a pure motor hemiparesis", () => {
  const o = run({ ...weak("L", "2", ...ARM, ...LEG), [`${C}VII/lower_face/L`]: "weak", "/mental_status/neglect": { side: "L" }, "/mental_status/language/aphasia_type": "broca" });
  assert.equal(o.hypotheses[0].rule_ids[0], "LOC-CTX-002"); assert.equal(o.hypotheses[0].side, "R");
  assert.ok(o.hypotheses[0].unexplained.includes("/mental_status/language/aphasia_type")); assert.ok(o.hypotheses[0].confidence <= 0.6);
});

test("a 4+ reflex argues against every lesion beyond the anterior horn", () => {
  const cases: [string, Record<string, unknown>, string][] = [
    ["LOC-PLX-010", { ...weak("R", "2", "shoulder_abduction", "elbow_flexion", "shoulder_external_rotation") }, `${D}biceps/R`],
    ["LOC-PN-040", { ...weak("R", "1", "wrist_extension", "finger_extension") }, `${D}brachioradialis/R`],
    ["LOC-PNP-001", { ...both(`${AR}light_touch/foot`, "hypo"), ...both(`${AR}pain_temp/foot`, "hypo") }, `${D}achilles/R`],
    ["LOC-SC-003", { "/sphincters/bladder": "retention", "/sensory/patterns/saddle": { side: "bilateral", modalities: ["pain_temp"], value: "hypo" } }, `${D}achilles/R`],
  ];
  for (const [id, ex, ptr] of cases) {
    const h = of(run({ ...ex, [ptr]: "4+" }), id); assert.ok(h, id);
    assert.ok(h.contradicting.includes(ptr) && !h.explains.includes(ptr), id); assert.ok(h.confidence <= 0.5, `${id} ${h.confidence}`);
    const k = of(run({ ...ex, [ptr]: "0" }), id); assert.ok(k.explains.includes(ptr), `${id} explains the lost reflex`);
  }
});

test("a single lesion with an incompatible finding is never above 0.6", () => {
  const lvl = { "/sensory/level/pain_temp/L": "T10", "/sensory/level/pain_temp/R": "T10" };
  const pnp = of(run({ ...both(`${AR}light_touch/foot`, "hypo"), ...both(`${D}achilles`, "0"), ...lvl }), "LOC-PNP-001");
  assert.ok(pnp.confidence <= 0.6 && !pnp.explains.some((p: string) => p.startsWith("/sensory/level")));
  const mg = run({ ...both("/fatigability/ptosis", "present"), ...both(`${C}eyelids/ptosis`, "partial"), ...area("light_touch", "R", "hand") });
  assert.ok(of(mg, "LOC-NMJ-001").confidence <= 0.6); assert.doesNotMatch(text(mg), /con pupilas y sensibilidad normales/);
});

test("a chiasmal or homonymous field defect is not the loss of one eye", () => {
  const w = { [`${C}eom/cn3_palsy/R`]: "complete", [`${C}eom/cn6_palsy/R`]: "complete" };
  for (const extra of [{}, { [`${C}II/acuity/R`]: "reduced" }]) {
    const h = of(run({ ...w, ...extra, [`${C}II/visual_fields`]: { pattern: "bitemporal_hemianopia" } }), "LOC-CN-013");
    assert.ok(!h.explains.includes(`${C}II/visual_fields`)); assert.equal(/Vértice/.test(h.structure.label), "/cranial_nerves/II/acuity/R" in extra);
  }
});

test("one-sided rules: every sided finding they explain with a side-blind pattern is a midline one, or is listed in `never`", () => {
  // side-blind patterns over sided findings: a new rule has to say what it does with the other side
  const SIDED = ["/coordination/finger_nose", "/cranial_nerves/pupils/size", "/cranial_nerves/VIII/hearing", "/cranial_nerves/IX_X/palate_elevation", "/reflexes/frontal_release/grasp"];
  const hit = (g: string, p: string) => new RegExp(`^${g.split("#")[0].replace(/\*\*/g, "§").replace(/\*/g, "[^/]+").replace(/§/g, ".*")}$`).test(p);
  const OK = new Set(["LOC-CTX-015", "LOC-SUB-009", "LOC-CN-015"]); // both sides on purpose
  const bad: string[] = [];
  for (const r of LOCALIZE as any[]) if (r.forEach === "side" && !r.coarse && !OK.has(r.id) && r.hyp.lesionSide !== "bilateral" && r.hyp.lesionSide !== "midline")
    for (const p of SIDED) if (r.hyp.explains.some((g: string) => !/\{/.test(g) && hit(g, `${p}/O`)) && !(r.hyp.never ?? []).some((g: string) => hit(g.replace("{O}", "O"), `${p}/O`))) bad.push(`${r.id} ${p}`);
  assert.deepEqual(bad, []);
});

// 0.26.0: any tendon reflex at 4+ limits every peripheral lesion; a 3+ does not count as much.
import { readFileSync } from "node:fs";
const withReflex = (fixture: string, reflex: string, side: string, v: string) => {
  const e = JSON.parse(readFileSync(new URL(`../fixtures/${fixture}.input.json`, import.meta.url), "utf8"));
  ((e.reflexes ??= {}).deep_tendon ??= {})[reflex] = { ...(e.reflexes.deep_tendon[reflex] ?? {}), [side]: v };
  return (localize(e, { registry: REGISTRY }) as any).hypotheses[0];
};
test("4+ in any reflex: root and cauda equina at 0.5 at most", () => {
  for (const [f, r, s] of [["foot_drop_l5_dermatome", "patellar", "L"], ["s1_radiculopathy_left", "patellar", "L"], ["s1_radiculopathy_left", "achilles", "R"], ["cauda_equina", "patellar", "L"]] as const)
    assert.ok(withReflex(f, r, s, "4+").confidence <= 0.5, `${f} ${r}/${s}`);
});
test("a 3+ limits less than a 4+", () => {
  assert.ok(withReflex("s1_radiculopathy_left", "achilles", "L", "3+").confidence > withReflex("s1_radiculopathy_left", "achilles", "L", "4+").confidence);
});
