import { test } from "node:test";
import assert from "node:assert/strict";
import { CASES, REGISTRY, load, run, mask, validateExam, validateOut, errs, atlasIdExists, atlasIds, spanOK, citedPointers, get } from "./helpers.ts";

test("there are 5 fixtures", () => assert.equal(CASES.length, 5));

for (const name of CASES) {
  test(`${name}`, async (t) => {
    const input = load(`fixtures/${name}.input.json`);
    const expected = load(`fixtures/${name}.expected.json`);
    const out = run(name);
    await t.test("input conforms to exam.schema.json", () => assert.ok(validateExam(input), errs(validateExam)));
    await t.test("output conforms to localization.schema.json", () => assert.ok(validateOut(out), errs(validateOut)));
    await t.test("expected conforms to localization.schema.json", () => assert.ok(validateOut(expected), errs(validateOut)));
    await t.test("output matches expected (golden)", () => assert.deepEqual(mask(out), mask(expected)));
    await t.test("deterministic", () => assert.deepEqual(run(name), out));
    await t.test("registry_version comes from the registry", () => {
      assert.equal(out.registry_version, REGISTRY.registry_version);
      assert.equal(out.highlight.registry_version, REGISTRY.registry_version);
    });
    await t.test("every cited pointer exists in the input", () => {
      const missing = citedPointers(out).filter((p) => get(input, p) === undefined);
      assert.deepEqual(missing, []);
    });
    await t.test("every emitted/expected atlas ID exists in the registry", () => {
      for (const o of [out, expected]) {
        assert.deepEqual(atlasIds(o).filter((id) => !atlasIdExists(id)), [], "regions");
        assert.deepEqual((o.highlight.spans ?? []).filter((s: any) => !spanOK(s)), [], "spans");
      }
    });
    await t.test("reasoning chain is closed (step, sign and rule references resolve)", () => {
      const steps = new Set(out.reasoning_chain.map((s: any) => s.id));
      const signs = new Set(out.derived_signs.map((d: any) => d.id));
      for (const h of out.hypotheses) for (const s of h.reasoning_step_ids) assert.ok(steps.has(s), s);
      for (const s of out.reasoning_chain) {
        for (const x of s.supporting_steps ?? []) assert.ok(steps.has(x), x);
        for (const x of s.derived_sign_ids ?? []) assert.ok(signs.has(x), x);
        assert.ok(s.rule_ids.length > 0);
      }
    });
    await t.test("no etiology assumed (P3)", () => {
      for (const h of out.hypotheses) assert.equal(h.lesion_type, "unspecified");
    });
  });
}
