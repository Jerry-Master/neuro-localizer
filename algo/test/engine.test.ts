import { test } from "node:test";
import assert from "node:assert/strict";
import { localize, RULES } from "../src/index.ts";
import { mrc, isWeak } from "../src/normalize.ts";
import { load, validateOut, errs, REGISTRY } from "./helpers.ts";

const ID = /^(NRM|DRV|LOC|RNK)-[A-Z0-9]+-[0-9]{3}$/;
test("rule IDs: format, unique, validation status + review reference", () => {
  const ids = RULES.map((r: any) => r.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const r of RULES as any[]) {
    assert.match(r.id, ID);
    assert.ok(["corrected_pending_recheck", "pending", "validated"].includes(r.validation), r.id);
    assert.ok(r.review, r.id);
  }
});

test("MRC normalization {base, sub}", () => {
  assert.deepEqual([mrc("3+")!.base, mrc("2+")!.base, mrc("5-")!.base, mrc("5-")!.sub], [3, 2, 5, -1]);
  assert.equal(isWeak(mrc("5-")), true);
  assert.equal(mrc("5-")!.definite, false);
  assert.equal(isWeak(mrc("5")), false);
});

const minimal = () => structuredClone(load("fixtures/common_peroneal_left.input.json"));

test("empty exam → insufficient_data, schema-valid", () => {
  const out = localize({ schema_version: "0.2.0", meta: { exam_id: "empty", locale: "en", provenance: "test" } } as any);
  assert.equal(out.status, "insufficient_data");
  assert.ok(validateOut(out), errs(validateOut));
});

test("informal subgrade emits MRC_SUBGRADE_NORMALIZED; 4+ never implies clonus", () => {
  const ex = minimal();
  ex.motor.groups.ankle_dorsiflexion.L = "3+";
  ex.motor.groups.knee_extension = { L: "4+", R: "5" };
  const out = localize(ex, { registry: REGISTRY });
  assert.ok(out.warnings.some((w: any) => w.code === "MRC_SUBGRADE_NORMALIZED"));
  assert.ok(!out.derived_signs.some((d: any) => d.code === "SIGN.UMN_PATTERN"));
  assert.ok(validateOut(out), errs(validateOut));
});

test("unexamined findings never contradict (omission ≠ normal)", () => {
  const ex = minimal();
  const before = localize(ex, { registry: REGISTRY }).hypotheses.find((h: any) => h.rule_ids[0] === "LOC-PN-010");
  delete ex.motor.groups.ankle_inversion;
  const after = localize(ex, { registry: REGISTRY }).hypotheses.find((h: any) => h.rule_ids[0] === "LOC-PN-010");
  assert.ok(before && after);
  assert.equal(after.contradicting.length, 0);
  assert.equal(after.score_breakdown.soft + after.score_breakdown.hard + after.score_breakdown.incompatible, 0);
});

test("locale en renders English text; template_id + params kept", () => {
  const ex = minimal();
  ex.meta.locale = "en";
  const out = localize(ex, { registry: REGISTRY });
  assert.match(out.hypotheses[0].structure.label, /common peroneal/);
  for (const s of out.reasoning_chain) { assert.match(s.template_id, /^[a-z0-9_.]+$/); assert.equal(typeof s.params, "object"); }
});

test("mirror symmetry: right-sided peroneal case localizes right", () => {
  const ex = minimal();
  const swap = (o: any): any => Array.isArray(o) ? o.map(swap) : o && typeof o === "object"
    ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k === "L" ? "R" : k === "R" ? "L" : k, typeof v === "string" && (v === "L" || v === "R") ? (v === "L" ? "R" : "L") : swap(v)])) : o;
  const m = swap(ex);
  const out = localize(m, { registry: REGISTRY });
  assert.equal(out.hypotheses[0].side, "r");
  assert.equal(out.hypotheses[0].structure.atlas_id, "pns.lumbosacral.r.common_peroneal");
});
