// 0.25.0: a cortical result is named after the gyri its findings point to, and says which finding goes to which gyrus.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { localize } from "../src/index.ts";
import { GYRI } from "../src/gyri.ts";
import * as GYRI_MOD from "../src/gyri.ts";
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
  assert.equal(h.structure.label, "Giro frontal inferior y giro precentral izquierdos"); // R5-6: the bands stay in parts
});
test("only what was found is named: Broca and face, without an arm", () => {
  const h = run({ [APH]: "broca", ...face("R") }).hypotheses[0];
  assert.equal(h.structure.label, "Giro frontal inferior y giro precentral izquierdos"); assert.ok(h.parts.some((p: any) => /\(cara\)$/.test(p.label)));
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

// 0.26.0: external review of 0.24.0 and 0.25.0
const X = "/mental_status/executive/";
const MEDIAL = /paracentral|superiorfrontal|cingulate|medialorbito/, LATERAL = /precentral|parsoperc|middlefrontal|lateralorbito|postcentral|parietal|supramarginal|wernicke/;
test("no gyrus contradicts the territory of its hypothesis", () => {
  const all = { [`${X}abulia`]: "present", [`${X}inhibition`]: "severe", [`${X}planning`]: "severe" };
  const cases = [
    { ...all, ...arm("L"), ...face("L"), "/mental_status/neglect": { side: "L" } },
    { ...all, ...leg("R"), ...arm("R", "4"), "/reflexes/plantar/R": { response: "extensor" }, "/reflexes/frontal_release/grasp/R": "present", "/sensory/cortical/graphesthesia/R": "impaired", [APH]: "transcortical_motor" },
    { ...leg("R"), ...arm("R", "4"), "/reflexes/plantar/R": { response: "extensor" }, "/reflexes/frontal_release/grasp/R": "present", [APH]: "broca" },
  ];
  let seen = 0;
  for (const c of cases) for (const h of run(c).hypotheses) for (const id of ids(h)) {
    const t = h.vascular_territory?.atlas_id ?? h.vascular_territory?.code ?? h.vascular_territory?.label; seen++;
    if (/ACM y ACA/.test(h.vascular_territory?.label)) continue; // extensive lesion: the two surfaces
    if (/aca|ACA/.test(t)) assert.ok(!LATERAL.test(id), `${id} in ${t}`); else assert.ok(!MEDIAL.test(id), `${id} in ${t}`);
  }
  assert.ok(seen > 6);
});
test("the anterior cerebral artery leaves a Broca aphasia unexplained", () => {
  const h = run({ ...leg("R"), ...arm("R", "4"), "/reflexes/plantar/R": { response: "extensor" }, "/reflexes/frontal_release/grasp/R": "present", [APH]: "broca" }).hypotheses.find((x: any) => x.rule_ids[0] === "LOC-CTX-005");
  assert.ok(h.unexplained.includes(APH));
});
test("isolated neglect keeps its differential", () => {
  assert.match(run({ "/mental_status/neglect": { side: "L" } }).hypotheses[0].structure.label, /ganglios basales o tálamo/);
});
test("Broca with a field defect is never a sure inferior frontal lesion", () => {
  const h = run({ [APH]: "broca", "/cranial_nerves/II/visual_fields": { pattern: "homonymous_hemianopia", side: "R" } }).hypotheses[0];
  assert.ok(h.confidence <= 0.6); assert.equal(h.parts, undefined);
});
test("an unknown aphasia type is not repeated in the text", () => {
  assert.doesNotMatch(JSON.stringify(run({ [APH]: "other" })), /Afasia other/);
});

const aca = (type: string, fields: object = {}) => {
  const e = JSON.parse(readFileSync(new URL("../fixtures/aca_left_crural.input.json", import.meta.url), "utf8"));
  (e.mental_status ??= {}).language = { ...fields, aphasia_type: type };
  return localize(e, { registry: REGISTRY }) as any;
};
test("anterior cerebral syndrome with an anomic aphasia: still the medial frontal cortex", () => {
  const o = aca("anomic");
  assert.equal(o.hypotheses[0].rule_ids[0], "LOC-CTX-005"); assert.ok(o.hypotheses[0].confidence >= 0.8);
});
test("anterior cerebral syndrome with a perisylvian aphasia: extensive or two lesions, never a division of the middle cerebral", () => {
  for (const t of ["broca", "wernicke", "global", "conduction"]) {
    const [h, ...rest] = aca(t).hypotheses;
    assert.match(h.structure.label, /extensa o dos lesiones/, t); assert.match(h.vascular_territory.label, /ACM y ACA/, t);
    assert.ok(h.confidence <= 0.6, t); assert.ok(!h.unexplained.includes("/sphincters/bladder"), t);
    assert.ok(rest.slice(0, 2).some((x: any) => x.rule_ids[0] === "LOC-CTX-005"), `${t}: the ACA stays in the differential`);
  }
});
test("the same with every language field filled in: the ACA stays in the differential", () => {
  assert.equal(aca("anomic", { fluency: "fluent", naming: "impaired" }).hypotheses[0].rule_ids[0], "LOC-CTX-005");
  const o = aca("broca", { fluency: "nonfluent", repetition: "impaired", naming: "impaired" });
  assert.match(o.hypotheses[0].structure.label, /extensa o dos lesiones/); assert.ok(o.hypotheses[0].confidence <= 0.6);
  assert.ok(o.hypotheses.slice(0, 3).some((x: any) => x.rule_ids[0] === "LOC-CTX-005"));
});

// 0.27.0: supporting signs (gaze, grasp, abulia, executive) are possible zones, never the lesion nor the name
test("supporting signs do not name a gyrus nor draw a lesion", () => {
  const h = run({ [APH]: "broca", ...face("R"), ...arm("R"), "/cranial_nerves/eom/gaze_deviation": "L", "/reflexes/plantar/R": { response: "extensor" } }).hypotheses[0];
  assert.doesNotMatch(h.structure.label, /frontal medio/);
  const fef = (h.parts ?? []).find((p: any) => p.atlas_id === "ctx.l.caudalmiddlefrontal");
  if (fef) assert.equal(fef.role, "candidate");
  const lesions = (h.highlight ?? h.highlight_regions ?? []).filter?.((x: any) => x.role === "lesion").map((x: any) => x.atlas_id) ?? [];
  assert.ok(!lesions.includes("ctx.l.caudalmiddlefrontal"));
});
test("grasp reflex with leg weakness: the paracentral lobule is named, the supplementary motor area is only possible", () => {
  const h = run({ ...leg("R"), ...arm("R", "4"), "/reflexes/plantar/R": { response: "extensor" }, "/reflexes/frontal_release/grasp/R": "present" }).hypotheses.find((x: any) => x.parts);
  assert.match(h.structure.label, /paracentral izquierdo \(pierna\)$/); assert.doesNotMatch(h.structure.label, /frontal superior/);
  assert.equal((h.parts ?? []).find((p: any) => p.atlas_id === "ctx.l.superiorfrontal")?.role, "candidate");
});

// Revisión de la PR #65 (MedBot I-65-01..03, M-65-01; NeuroQA-3 QA3-65-01..04)
const L3D = (r: any) => (JSON.stringify(r.highlight).match(/"atlas_id":"[^"]+","role":"lesion"/g) ?? []).map((x: string) => x.split('"')[3]);
const hemi = { ...face("R"), ...arm("R"), "/reflexes/plantar/R": { response: "extensor" } };
test("I-65-01: the regional name covers every lobe of the named gyri", () => {
  // R5-6: the name is the gyri themselves; the region (for ties) still covers every lobe.
  assert.equal(run({ [APH]: "global", ...hemi }).hypotheses[0].structure.region, "Corteza perisilviana frontotemporal izquierda");
  assert.equal(run({ [APH]: "conduction", ...hemi }).hypotheses[0].structure.region, "Corteza frontoparietal izquierda");
  assert.equal(run({ [APH]: "broca", ...hemi }).hypotheses[0].structure.region, "Corteza frontal izquierda");
});
test("M-65-01: one gyrus is named alone, with its side and no regional prefix", () => {
  assert.equal(run({ [APH]: "broca" }).hypotheses[0].structure.label, "Giro frontal inferior izquierdo (porciones opercular y triangular, área de Broca)");
});
test("I-65-02 / I-65-03: transcortical and anomic aphasias never draw Broca or Wernicke as the lesion", () => {
  for (const t of ["transcortical_motor", "transcortical_sensory", "mixed_transcortical", "anomic"]) {
    const r = run({ [APH]: t, ...hemi }), les = L3D(r);
    assert.ok(!les.some((x) => /grp_broca|grp_wernicke|parsopercularis|parstriangularis|insula/.test(x)), `${t}: ${les}`);
  }
});
test("I-65-03: an unclassified aphasia names the language cortex it draws", () => {
  const h = run({ [APH]: "unclassified", "/mental_status/language/fluency": "nonfluent", ...hemi }).hypotheses[0];
  assert.match(h.structure.label, /corteza perisilviana del lenguaje/);
  assert.ok(ids(h).includes("ctx.l.grp_broca"));
});
test("QA3-65-04: only supporting signs: the gyrus is a candidate in 3D too, and the leg's white matter stays in parts", () => {
  const r = run({ "/cranial_nerves/eom/horizontal_gaze_palsy": "R", ...leg("R"), "/motor/groups/ankle_dorsiflexion/R": "1", "/reflexes/plantar/R": { response: "extensor" } });
  const h = r.hypotheses.find((x: any) => x.parts);
  assert.ok(h && ids(h).includes("wm.l.corona_radiata"));
  assert.ok(!L3D(r).includes("ctx.l.caudalmiddlefrontal"));
});

// Ronda 2 de la revisión de la PR #65
test("I-65-R2-01: gaze palsy and leg weakness only: precentral, frontal eye field and white matter are possible, none is the lesion", () => {
  for (const [s, b] of [["R", "l"], ["L", "r"]] as const) {
    const r = run({ "/cranial_nerves/eom/horizontal_gaze_palsy": s, [`/motor/groups/hip_flexion/${s}`]: "2", [`/motor/groups/ankle_dorsiflexion/${s}`]: "1", [`/reflexes/plantar/${s}`]: { response: "extensor" } });
    const les = L3D(r).filter((x: string) => x.startsWith(`ctx.${b}.`));
    assert.deepEqual(les, [], `${s}: ${les}`);
    const cand = (JSON.stringify(r.highlight).match(/"atlas_id":"[^"]+","role":"candidate"/g) ?? []).map((x: string) => x.split('"')[3]);
    assert.ok(cand.includes(`ctx.${b}.precentral`) && cand.includes(`wm.${b}.corona_radiata`), `${s}: ${cand}`);
  }
});
test("I-65-01 (ronda 2): the region for ties comes from the named gyri, never «frontal» for the postcentral gyrus", () => {
  const h = run({ "/sensory/cortical/graphesthesia/R": "impaired", ...face("R"), [APH]: "anomic" }).hypotheses.find((x: any) => /poscentral/.test(x.structure.label));
  if (h) assert.doesNotMatch(h.structure.region ?? "", /frontal/);
  const c = run({ [APH]: "conduction", ...hemi }).hypotheses[0];
  assert.equal(c.structure.region, "Corteza frontoparietal izquierda");
});
test("M-65-R2-01: two structures in one name agree in plural", () => {
  const { gyriOf } = GYRI_MOD;
  const g = gyriOf([{ pointer: APH, value: "conduction" } as any], "R", "L", "es", false);
  assert.match(g.titled.es ?? "", /arcuato izquierdos$/);
});

// Ronda 3: afasias que respetan Broca y Wernicke, en las dos ramas y en los dos lados
test("I-65-R3-01: transcortical and anomic aphasias never leave Broca or Wernicke as the lesion, with or without face/arm weakness", () => {
  const LANGRE = /grp_broca|grp_wernicke|parsopercularis|parstriangularis|superiortemporal|bankssts|insula/;
  for (const t of ["transcortical_motor", "transcortical_sensory", "mixed_transcortical", "anomic"])
    for (const [s, dom] of [["R", "L"], ["L", "R"]] as const)
      for (const extra of [{}, { [`/cranial_nerves/VII/lower_face/${s}`]: "weak", [`/motor/groups/shoulder_abduction/${s}`]: "3" }]) {
        const o: any = { [APH]: t, "/cranial_nerves/eom/horizontal_gaze_palsy": s, [`/motor/groups/hip_flexion/${s}`]: "2", [`/motor/groups/ankle_dorsiflexion/${s}`]: "1", [`/reflexes/plantar/${s}`]: { response: "extensor" }, ...extra };
        const ex = exam("gyri", Object.entries(o).map(([ptr, value]) => ({ ptr, value })) as any) as any;
        if (dom === "R") ex.mental_status.language.dominant_hemisphere = "R";
        const r = localize(ex, { registry: REGISTRY }) as any, les = L3D(r);
        assert.ok(r.hypotheses.some((h: any) => h.side === dom && h.level === "cortex"), `${t} ${s}: no cortical hypothesis on the dominant side`);
        assert.ok(!les.some((x) => LANGRE.test(x)), `${t} ${s} ${JSON.stringify(extra)}: ${les}`);
      }
});
test("I-65-R3-01: transcortical motor with leg weakness and gaze palsy names the zones in front of or above Broca, as possible", () => {
  const r = run({ [APH]: "transcortical_motor", "/cranial_nerves/eom/horizontal_gaze_palsy": "R", ...leg("R"), "/reflexes/plantar/R": { response: "extensor" } });
  const h = r.hypotheses.find((x: any) => x.parts);
  assert.match(h.structure.label, /por delante o por encima del área de Broca/);
  const cand = (JSON.stringify(r.highlight).match(/"atlas_id":"[^"]+","role":"candidate"/g) ?? []).map((x: string) => x.split('"')[3]);
  for (const z of ["ctx.l.rostralmiddlefrontal", "ctx.l.parsopercularis"]) assert.ok(cand.includes(z), z);
});

// Ronda 5: detalles para pulir
test("R5: transcortical sensory with gaze palsy and leg weakness: the zones around Wernicke come first; nothing cortical is sure, so it is approximate", () => {
  const r = run({ [APH]: "transcortical_sensory", "/cranial_nerves/eom/horizontal_gaze_palsy": "R", ...leg("R"), "/reflexes/plantar/R": { response: "extensor" } });
  const ctx = r.highlight.regions.filter((x: any) => x.atlas_id.startsWith("ctx.l."));
  assert.ok(ctx.findIndex((x: any) => /inferiorparietal|middletemporal/.test(x.atlas_id)) < ctx.findIndex((x: any) => /grp_wernicke/.test(x.atlas_id)));
  assert.ok(r.hypotheses[0].confidence <= 0.6); assert.equal(r.headline.view, "approximate");
});
test("I-65-R2-02: transcortical motor aphasia with face and arm weakness is said in the name", () => {
  assert.match(run({ [APH]: "transcortical_motor", ...hemi }).hypotheses[0].structure.label, /posible zona frontal por delante o por encima del área de Broca/);
});
