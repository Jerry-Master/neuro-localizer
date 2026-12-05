// MedBot PR #8 review: the 22 overcorrection probes (test/b03/probes.mjs, copied from MedBot's f3-verify/probes.mjs) as golden
// tests. Each assertion encodes the probe's «want» (8 failed under 0.8.0: PR01, PR03–PR06, PR14, PR19, PR20; the rest are controls).
import { test } from "node:test";
import assert from "node:assert/strict";
import { localize } from "../src/index.ts";
import { REGISTRY, validateOut } from "./helpers.ts";
import { b03Exam } from "./b03/run.ts";
// @ts-ignore
import { PROBES } from "./b03/probes.mjs";

const out = (id: string) => { const p = (PROBES as any[]).find((x) => x.id.startsWith(id)); assert.ok(p, id); return localize(b03Exam({ id: p.id, patch: p.patch }, p.variant ?? "conf"), { registry: REGISTRY }); };
const top = (o: any) => o.hypotheses[0];
const rule = (o: any, id: string) => o.hypotheses.find((h: any) => h.rule_ids[0] === id);
const conf = (o: any, id: string) => rule(o, id)?.confidence ?? 0;
const notMulti = (o: any) => assert.notEqual(o.status, "multifocal");

const WANT: Record<string, (o: any) => void> = {
  PR01: (o) => { assert.equal(top(o).rule_ids[0], "LOC-PNP-002"); assert.ok(conf(o, "LOC-MUS-002") < 0.5 && conf(o, "LOC-BS-040") === 0 && conf(o, "LOC-NMJ-002") < 0.5); },
  PR02: (o) => { assert.equal(top(o).rule_ids[0], "LOC-PNP-002"); assert.ok(conf(o, "LOC-NMJ-002") < 0.5); },
  PR03: (o) => { assert.ok(rule(o, "LOC-PNP-002")); assert.ok(conf(o, "LOC-NMJ-002") < 0.5); assert.notEqual(o.status === "localized" && top(o).level === "nmj", true); },
  PR04: (o) => { assert.ok(["nmj", "muscle"].includes(top(o).level)); assert.ok(o.hypotheses.some((h: any) => h.level === "nmj")); assert.ok(conf(o, "LOC-MUS-002") < 0.9); notMulti(o); },
  PR05: (o) => { assert.equal(top(o).level, "muscle"); assert.doesNotMatch(top(o).structure.label, /distal/i); },
  PR06: (o) => { assert.ok(o.hypotheses.some((h: any) => /^LOC-RAD-/.test(h.rule_ids[0]))); assert.ok(conf(o, "LOC-SUB-006") < 0.5); },
  PR07: (o) => { assert.equal(top(o).rule_ids[0], "LOC-CB-001"); assert.equal(top(o).side, "R"); notMulti(o); },
  PR08: (o) => assert.equal(top(o).rule_ids[0], "LOC-SUB-001"),
  PR09: (o) => assert.ok(o.hypotheses.some((h: any) => h.rule_ids[0] === "LOC-CTX-006" && h.side === "R")),
  PR10: (o) => { assert.equal(top(o).rule_ids[0], "LOC-CTX-006"); assert.ok(top(o).confidence >= 0.5); },
  PR11: (o) => assert.equal(top(o).rule_ids[0], "LOC-RAD-018"),
  PR12: (o) => { assert.ok(!/^LOC-RAD-/.test(top(o).rule_ids[0])); assert.ok(["cortex", "subcortical", "brainstem"].includes(top(o).level), top(o).level); },
  PR13: (o) => assert.equal(top(o).rule_ids[0], "LOC-BS-040"),
  PR14: (o) => { notMulti(o); assert.equal(top(o).rule_ids[0], "LOC-AUT-002");
    assert.ok(!o.highlight.regions.some((r: any) => /^bs\.medulla\./.test(r.atlas_id) && r.role === "lesion"));
    assert.ok(o.warnings.some((w: any) => w.code === "HORNER_CAROTID_DISSECTION")); },
  PR15: (o) => assert.equal(top(o).rule_ids[0], "LOC-BS-031"),
  PR16: (o) => assert.equal(top(o).rule_ids[0], "LOC-RAD-015"),
  PR17: (o) => assert.ok(conf(o, "LOC-PLX-010") < 0.5),
  PR18: (o) => { assert.notEqual(top(o).rule_ids[0], "LOC-PN-070"); assert.ok(/^LOC-RAD-0(31|41)$/.test(top(o).rule_ids[0]), top(o).rule_ids[0]); },
  PR19: (o) => { assert.equal(top(o).rule_ids[0], "LOC-CN-011"); assert.ok(conf(o, "LOC-PN-061") < 0.5); },
  PR20: (o) => assert.ok(!(rule(o, "LOC-BS-034") && o.status === "localized" && conf(o, "LOC-BS-034") >= 0.5)),
  PR21: (o) => { assert.ok(rule(o, "LOC-CTX-007")); assert.ok(conf(o, "LOC-CTX-007") <= 0.5); },
  PR22: (o) => assert.equal(top(o).rule_ids[0], "LOC-RAD-016"),
};
test("22 probes defined, one assertion each", () => { assert.equal((PROBES as any[]).length, 22); assert.equal(Object.keys(WANT).length, 22); });
for (const [id, want] of Object.entries(WANT)) test(`MedBot PR #8 overcorrection probe ${id}`, () => { const o = out(id); want(o); assert.ok(validateOut(o), JSON.stringify(validateOut.errors)); });
