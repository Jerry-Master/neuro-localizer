// 0.5.0 cognition: severity weight (mild = weak evidence 0.5) and lesionSide "nondominant".
import { test } from "node:test";
import assert from "node:assert/strict";
import { evidenceWeight } from "../src/engine.ts";
import { localize } from "../src/index.ts";
import { REGISTRY } from "./helpers.ts";

const exam = (ms: any, handed: string | undefined = "right") => ({ schema_version: "0.3.0",
  meta: { exam_id: "t", locale: "es", input_methods: ["form"], confirmed_by_user: true, ...(handed ? { handedness: handed } : {}), provenance: { "/mental_status": "form" } }, mental_status: { consciousness: "alert", ...ms } });

test("mild severity weighs 0.5; moderate and severe weigh 1", () => {
  const e = exam({ attention: { sustained: "mild" }, memory: { short_term: "moderate", long_term: "severe" } });
  assert.equal(evidenceWeight(e, "/mental_status/attention/sustained"), 0.5);
  assert.equal(evidenceWeight(e, "/mental_status/memory/short_term"), 1);
  assert.equal(evidenceWeight(e, "/mental_status/memory/long_term"), 1);
});
const side = (e: any) => localize(e, { registry: REGISTRY }).hypotheses.find((h: any) => h.rule_ids.includes("LOC-CRS-046"))?.side;
test("nondominant resolves to the hemisphere opposite the language-dominant one", () => {
  const vs = { visuospatial: { perception: "severe" } };
  assert.equal(side(exam(vs)), "R");
  assert.equal(side(exam({ ...vs, language: { dominant_hemisphere: "R" } }, "left")), "L");
});

// Golden cases in fixtures/cognition: coarse rules, pending neuropsychology review. Their clinical summary is in fixtures/golden.json (npm run regen-expected).
import { readdirSync } from "node:fs";
import { ROOT, load, clinical, goldenOf, validateExam, validateOut, errs } from "./helpers.ts";
const TOP: Record<string, string> = { attention_isolated: "LOC-CRS-042", att_sustained_alerting: "COG-ATT-ALERT", att_selective_orienting: "COG-ATT-ORIENT",
  att_divided_executive: "COG-ATT-EXEC", amnesic_medial_temporal: "COG-MEM-MTL", memory_retrieval_frontosubcortical: "COG-MEM-RETR",
  verbal_memory_left_mtl: "COG-MEM-MTL-VERBAL", semantic_anterior_temporal: "COG-MEM-SEM", dysexecutive_prefrontal: "COG-EXE-DLPFC",
  orbitofrontal_disinhibition: "COG-EXE-OFC", abulia_medial_frontal: "LOC-CRS-045", callosal_left_hand_apraxia: "COG-PRX-CALLOSAL",
  ideomotor_dominant_parietal: "COG-PRX-LIMB", balint_bilateral_parietooccipital: "LOC-CTX-011", prosopagnosia_ventral: "COG-VIS-VENTRAL",
  right_parietal_neglect_dressing: "LOC-CTX-006" }; // 0.7.0: isolated neglect rule (NeuroQA F3 + MedBot batch-03 #13), was the coarse CRS-046
for (const f of readdirSync(ROOT + "fixtures/cognition").filter((x) => x.endsWith(".input.json")).sort()) {
  const n = f.replace(".input.json", "");
  test(`cognition golden: ${n}`, () => {
    const input = load(`fixtures/cognition/${f}`), out: any = localize(input, { registry: REGISTRY });
    assert.ok(validateExam(input), errs(validateExam));
    assert.ok(validateOut(out), errs(validateOut));
    assert.deepEqual(clinical(out), goldenOf(`cognition/${n}`), "if intended: npm run regen-expected");
    assert.equal((out as any).hypotheses[0].rule_ids[0], TOP[n]);
  });
}

const rules = (e: any) => localize(e, { registry: REGISTRY }).hypotheses.map((h: any) => h.rule_ids[0]);
test("network rules highlight >= 3 regions, with one lesion and candidates", () => {
  for (const n of ["att_sustained_alerting", "att_selective_orienting", "att_divided_executive", "amnesic_medial_temporal"]) {
    const out: any = localize(load(`fixtures/cognition/${n}.input.json`), { registry: REGISTRY });
    assert.equal(out.hypotheses[0].lesion_pattern, "network", n);
    const rs = out.highlight.regions.filter((r: any) => r.hypothesis === "h1");
    assert.ok(rs.length >= 3, n);
    assert.ok(rs.some((r: any) => r.role === "lesion"), n);
  }
});
test("callosal vs limb apraxia depends on language dominance", () => {
  const px = (limbs: string) => ({ praxis: { overall: "present", ideomotor: "present", ideomotor_limbs: limbs } });
  assert.equal(rules(exam(px("left_only")))[0], "COG-PRX-CALLOSAL");
  assert.equal(rules(exam(px("right_only")))[0], "COG-PRX-LIMB");
  assert.equal(rules(exam({ ...px("right_only"), language: { dominant_hemisphere: "R" } }, "left"))[0], "COG-PRX-CALLOSAL");
  assert.equal(rules(exam({ ...px("left_only"), language: { dominant_hemisphere: "R" } }, "left"))[0], "COG-PRX-LIMB");
});
test("overall-only findings fall back to the generic domain rule; attention overall to diffuse", () => {
  assert.equal(rules(exam({ attention: { overall: "impaired" } }))[0], "LOC-CRS-042");
  assert.equal(rules(exam({ memory: { overall: "impaired" } }))[0], "LOC-CRS-043");
  assert.equal(rules(exam({ executive: { overall: "impaired" } }))[0], "LOC-CRS-044");
});
test("ALG-F-04: full Bálint triad → LOC-CTX-011 localized, bilateral; a single feature stays with coarse COG-VIS-BALINT", () => {
  const full: any = localize(load("fixtures/cognition/balint_bilateral_parietooccipital.input.json"), { registry: REGISTRY });
  assert.equal(full.status, "localized");
  assert.equal(full.hypotheses[0].rule_ids[0], "LOC-CTX-011");
  assert.equal(full.hypotheses[0].side, "bilateral");
  const ids = full.highlight.regions.filter((r: any) => r.hypothesis === "h1" && r.role === "lesion").map((r: any) => r.atlas_id);
  assert.ok(ids.includes("ctx.l.superiorparietal") && ids.includes("ctx.r.superiorparietal"));
  assert.equal(rules(exam({ visuospatial: { overall: "impaired", simultanagnosia: "present" } }))[0], "COG-VIS-BALINT");
});
