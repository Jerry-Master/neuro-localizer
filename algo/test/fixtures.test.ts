import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { CASES, REGISTRY, ROOT, ancestors, VIEWER_REGISTRY, EXPECTED_TOP, marginOK, load, run, clinical, goldenOf, GOLDEN_FILE, validateExam, validateOut, errs, atlasIdExists, atlasIds, spanOK, citedPointers, get } from "./helpers.ts";

import { TESTED_REGISTRY_VERSION, DEFAULT_REGISTRY_VERSION } from "../src/engine.ts";

test("there are 56 fixtures, each with a reviewed expected top-1", () => {
  assert.equal(CASES.length, 56);
  assert.deepEqual(Object.keys(EXPECTED_TOP).sort(), CASES);
});
test("golden.json holds exactly one summary per golden case (fixtures, cognition, series, UI shortcuts)", () => {
  const names = (dir: string, ext: string, pre: string) => readdirSync(ROOT + dir).filter((f) => f.endsWith(ext)).map((f) => pre + f.slice(0, -ext.length));
  const want = [...CASES, ...names("fixtures/cognition", ".input.json", "cognition/"), ...names("fixtures/series", ".series.json", "series/"),
    ...names("test/ui-shortcuts", ".input.json", "ui-shortcuts/")].sort();
  assert.deepEqual(Object.keys(load(GOLDEN_FILE)).sort(), want, "npm run regen-expected");
});
test("foot_drop_l5_dermatome keeps L5 as a differential", () => {
  const out = run("foot_drop_l5_dermatome");
  assert.ok(out.hypotheses.some((h: any) => h.rule_ids.includes("LOC-RAD-051")));
});

test("registry pinned: tests run against TESTED_REGISTRY_VERSION (VP P3); fallback = pin", () => {
  assert.equal(REGISTRY.registry_version, TESTED_REGISTRY_VERSION);
  assert.equal(VIEWER_REGISTRY.registry_version, TESTED_REGISTRY_VERSION);
  assert.equal(DEFAULT_REGISTRY_VERSION, TESTED_REGISTRY_VERSION);
});
test("side enum {L,R,bilateral,midline} is used by at least one fixture output param", () => {
  const sides = CASES.flatMap((n) => run(n).reasoning_chain.flatMap((s: any) => ["side", "opposite_side", "lesion_side"].map((k) => s.params?.[k]).filter(Boolean)));
  assert.ok(sides.length > 0);
  for (const v of sides) assert.ok(["L", "R", "bilateral", "midline"].includes(v), v);
  assert.ok(sides.includes("midline"), "conus case emits lesion_side midline");
});

for (const name of CASES) {
  test(`${name}`, async (t) => {
    const input = load(`fixtures/${name}.input.json`);
    const out = run(name);
    await t.test("input conforms to exam.schema.json", () => assert.ok(validateExam(input), errs(validateExam)));
    await t.test("output conforms to localization.schema.json", () => assert.ok(validateOut(out), errs(validateOut)));
    await t.test("clinical summary matches golden.json", () => assert.deepEqual(clinical(out), goldenOf(name), "if intended: npm run regen-expected"));
    await t.test("deterministic", () => assert.deepEqual(run(name), out));
    await t.test("registry_version comes from the registry", () => {
      assert.equal(out.registry_version, REGISTRY.registry_version);
      assert.equal(out.highlight.registry_version, REGISTRY.registry_version);
    });
    await t.test("every cited pointer exists in the input", () => {
      const missing = citedPointers(out).filter((p) => get(input, p) === undefined);
      assert.deepEqual(missing, []);
    });
    await t.test("every emitted atlas ID exists in the registry", () => {
      assert.deepEqual(atlasIds(out).filter((id) => !atlasIdExists(id)), [], "regions");
      assert.deepEqual((out.highlight.spans ?? []).filter((s: any) => !spanOK(s)), [], "spans");
    });
    await t.test("fallback_atlas_id (if any) is a `parent` ancestor, never a display_approx fallback", () => {
      for (const r of out.highlight.regions) if (r.fallback_atlas_id) assert.ok(ancestors(r.atlas_id).includes(r.fallback_atlas_id), r.atlas_id);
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
    await t.test(`top-1 is ${EXPECTED_TOP[name]}`, () => assert.equal(out.hypotheses[0].rule_ids[0], EXPECTED_TOP[name]));
    await t.test("margin: top1 ≥ 0.5 and ≥ 2× top2 (01 §6.1)", () => assert.ok(marginOK(out), JSON.stringify(out.hypotheses.map((h: any) => h.confidence))));
    await t.test("≥ 2 alternatives kept (RNK-PARS-001: a second hypothesis or, 0.4.0, the unmodelled «no lo sé» mass); confidence ≤ 0.95", () => {
      assert.ok(out.hypotheses.length >= 2 || out.unknown_mass > 0, JSON.stringify(out.hypotheses.length));
      for (const h of out.hypotheses) assert.ok(h.confidence <= 0.95);
    });
    await t.test("discriminators are visible in score_breakdown and the reasoning chain", () => {
      for (const h of out.hypotheses) {
        const sum = Math.round((h.discriminators ?? []).reduce((a: number, d: any) => a + d.weight, 0) * 100) / 100;
        assert.equal(h.score_breakdown.discriminators, sum);
        if (h.discriminators?.length) {
          const st = out.reasoning_chain.find((s: any) => h.reasoning_step_ids.includes(s.id) && s.stage === "localize");
          assert.ok(st?.params.discriminators, h.id);
        }
      }
    });
    await t.test("no etiology assumed (P3)", () => {
      for (const h of out.hypotheses) assert.equal(h.lesion_type, "unspecified");
    });
  });
}
