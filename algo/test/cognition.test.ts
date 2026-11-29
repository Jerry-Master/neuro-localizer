// 0.5.0 cognition: severity weight (mild = weak evidence 0.5) and lesionSide "nondominant".
import { test } from "node:test";
import assert from "node:assert/strict";
import { evidenceWeight } from "../src/engine.ts";
import { localize } from "../src/index.ts";
import { REGISTRY } from "./helpers.ts";

const exam = (ms: any, handed: string | undefined = "right") => ({ schema_version: "0.3.0",
  meta: { exam_id: "t", locale: "es", input_methods: ["form"], confirmed_by_user: true, ...(handed ? { handedness: handed } : {}), provenance: { "/mental_status": "form" } }, mental_status: { consciousness: "alert", ...ms } });

test("mild severity weighs 0.5; moderate and severe weigh 1", () => {
  const e = exam({ attention: "mild", memory: { short_term: "moderate", long_term: "severe" } });
  assert.equal(evidenceWeight(e, "/mental_status/attention"), 0.5);
  assert.equal(evidenceWeight(e, "/mental_status/memory/short_term"), 1);
  assert.equal(evidenceWeight(e, "/mental_status/memory/long_term"), 1);
});
const side = (e: any) => localize(e, { registry: REGISTRY }).hypotheses.find((h: any) => h.rule_ids.includes("LOC-CRS-046"))?.side;
test("nondominant resolves to the hemisphere opposite the language-dominant one", () => {
  const vs = { visuospatial: { perception: "severe" } };
  assert.equal(side(exam(vs)), "R");
  assert.equal(side(exam({ ...vs, language: { dominant_hemisphere: "R" } }, "left")), "L");
});

// Golden cases in fixtures/cognition: coarse rules, pending neuropsychology review. Regenerate with test/regen-cognition.ts.
import { readdirSync } from "node:fs";
import { ROOT, load, mask, validateExam, validateOut, errs } from "./helpers.ts";
const TOP: Record<string, string> = { amnesic_medial_temporal: "LOC-CRS-043", dysexecutive_prefrontal: "LOC-CRS-044", right_parietal_neglect_dressing: "LOC-CRS-046", attention_isolated: "LOC-CRS-042" };
for (const f of readdirSync(ROOT + "fixtures/cognition").filter((x) => x.endsWith(".input.json")).sort()) {
  const n = f.replace(".input.json", "");
  test(`cognition golden: ${n}`, () => {
    const input = load(`fixtures/cognition/${f}`), out: any = localize(input, { registry: REGISTRY });
    assert.ok(validateExam(input), errs(validateExam));
    assert.ok(validateOut(out), errs(validateOut));
    assert.deepEqual(mask(out), mask(load(`fixtures/cognition/${n}.expected.json`)));
    assert.equal((out as any).hypotheses[0].rule_ids[0], TOP[n]);
  });
}
