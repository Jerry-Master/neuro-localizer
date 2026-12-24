// MedBot PR #8 review: the 22 overcorrection probes (test/b03/probes.mjs, copied from MedBot's f3-verify/probes.mjs) as golden
// tests (PR23–PR28: proposed by MedBot in the ruleset-0.9.0 review). Each assertion encodes the probe's «want» (8 failed under 0.8.0: PR01, PR03–PR06, PR14, PR19, PR20; the rest are controls).
import { test } from "node:test";
import assert from "node:assert/strict";
import { localize } from "../src/index.ts";
import { REGISTRY, validateOut } from "./helpers.ts";
import { b03Exam } from "./b03/run.ts";
// @ts-ignore
import { PROBES } from "./b03/probes.mjs";

const out = (id: string) => { const p = (PROBES as any[]).find((x) => x.id.startsWith(id + "_")); assert.ok(p, id); return localize(b03Exam({ id: p.id, patch: p.patch }, p.variant ?? "conf"), { registry: REGISTRY }); };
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
  // ---- MedBot ruleset-0.9.0 review (§4)
  PR23: (o) => { assert.ok(conf(o, "LOC-NMJ-003") < 0.9); assert.equal(top(o).rule_ids[0], "LOC-MUS-002"); notMulti(o); },
  PR24: (o) => assert.equal(top(o).rule_ids[0], "LOC-MUS-002"),
  PR25: (o) => { assert.ok(conf(o, "LOC-BS-040") >= 0.3); assert.ok(conf(o, "LOC-PNP-002") <= 0.6);
    // 0.9.2 (MedBot 0.9.1 §4c): a tie (|c1 − c2| < 0.10) is low_confidence, names both, no most_likely, and asks for vertical eye movements / blinking.
    assert.equal(o.status, "low_confidence"); assert.equal(o.headline.alternatives.length, 2); assert.equal(o.summary.most_likely, null);
    assert.ok(o.suggested_exams.some((s: any) => s.pointer === "/cranial_nerves/eom/vertical_gaze_palsy"), "vertical gaze / blinking"); },
  PR26: (o) => { assert.ok(rule(o, "LOC-AUT-002")); assert.ok(conf(o, "LOC-AUT-002") <= 0.8); assert.ok(rule(o, "LOC-SC-009")); },
  PR27: (o) => { assert.ok(!(top(o).level === "nmj" && ["localized", "low_confidence"].includes(o.status))); assert.doesNotMatch(o.headline.label ?? "", /neuromuscular/i); },
  PR28: (o) => { assert.doesNotMatch(JSON.stringify(o.summary), /sistema nervioso central/i); assert.equal(top(o).level, "autonomic");
    assert.equal(o.summary.confident?.scope, "system_side"); assert.match(o.summary.confident.label, /oculosimpática, lado derecho \(nivel no determinado\)/);
    assert.ok(o.highlight.regions.every((r: any) => r.role === "candidate")) /* 0.18.0: the whole sympathetic pathway, never a lesion */; assert.equal(o.camera, undefined);
    assert.ok(o.suggested_exams.length > 0, "the suggestion appears even without a headline");
    assert.ok(!top(o).structure.atlas_id, "AUT-001: empty structure.atlas_id (MedBot 0.9.1 §2)"); },
  // ---- 0.9.2 NeuroQA overconfidence round
  PR29: (o) => { assert.equal(o.status, "low_confidence"); assert.ok(top(o).confidence <= 0.6, "no C6 at 0.91");
    assert.ok(o.hypotheses.some((h: any) => h.level === "cortex") && o.hypotheses.some((h: any) => /^LOC-RAD-/.test(h.rule_ids[0])), "cortex + root alternatives");
    assert.equal(o.summary.confident, null); assert.ok(o.suggested_exams.some((s: any) => /\/(reflexes|sensory)\//.test(s.pointer)), "reflexes / dermatomal sensation"); },
  PR30: (o) => { assert.equal(o.status, "low_confidence"); for (const h of o.hypotheses) assert.ok(h.confidence <= 0.4, `${h.rule_ids[0]} ${h.confidence}`); // MedBot 0.9.1 §4b: each ≤ 0.4
    assert.ok(rule(o, "LOC-SC-010")?.side === "R", "ipsilateral cervical hemicord is an alternative"); assert.ok(conf(o, "LOC-SC-010") >= 0.25);
    assert.equal(o.summary.confident, null);
    assert.ok(o.suggested_exams.some((s: any) => /VII\/lower_face/.test(s.pointer)) || o.suggested_exams.some((s: any) => /\/motor\/groups\/hip/.test(s.pointer)) || o.suggested_exams.some((s: any) => /\/sensory\//.test(s.pointer)), "face / leg / sensory level"); },
  PR31: (o) => { assert.deepEqual(new Set(o.hypotheses.slice(0, 2).map((h: any) => h.rule_ids[0])), new Set(["LOC-CTX-005", "LOC-SC-008"]));
    assert.ok(Math.abs(o.hypotheses[0].confidence - o.hypotheses[1].confidence) <= 0.05);
    assert.match(o.headline.label, /^Corteza frontal medial izquierda o hemimédula derecha/); assert.equal(o.headline.alternatives.length, 2); assert.equal(o.summary.confident, null);
    assert.equal(o.summary.most_likely, null); assert.ok(!o.highlight.regions.some((r: any) => r.role === "lesion"), "tied hypotheses are candidates, none «lesion»"); },
  // ---- 0.9.2 round, MedBot ruleset-0.9.1 review (each point one probe)
  PR32: (o) => { notMulti(o); assert.equal(o.status, "low_confidence"); assert.ok(top(o).confidence <= 0.55); assert.equal(o.headline.label, "Debilidad aislada del brazo derecho"); assert.equal(o.summary.confident, null);
    assert.ok(!o.hypotheses.filter((h: any) => /^LOC-RAD-/.test(h.rule_ids[0]) && h.confidence >= 0.3).length, "no two-root answer"); },
  PR33: (o) => { assert.equal(top(o).rule_ids[0], "LOC-RAD-016"); assert.ok(top(o).confidence > 0.55 && top(o).confidence <= 0.8, String(top(o).confidence)); },
  PR34: (o) => { assert.equal(top(o).rule_ids[0], "LOC-RAD-016"); assert.ok(top(o).confidence >= 0.9); assert.equal(o.status, "localized"); },
  PR35: (o) => { assert.equal(top(o).rule_ids[0], "LOC-SUB-001"); assert.ok(top(o).confidence >= 0.8); assert.ok(!rule(o, "LOC-SC-010")); },
  PR36: (o) => { assert.ok(!rule(o, "LOC-AUT-002") || conf(o, "LOC-AUT-002") === 0); assert.equal(top(o).rule_ids[0], "LOC-SC-009"); assert.ok(top(o).confidence >= 0.3); },
  PR37: (o) => { assert.ok(!rule(o, "LOC-NMJ-003") || conf(o, "LOC-NMJ-003") === 0); assert.doesNotMatch(o.headline.label ?? "", /neuromuscular/i); },
  PR38: (o) => { assert.ok(conf(o, "LOC-CTX-005") < 0.2, "contralateral pain/temperature loss: not the cortex"); assert.equal(top(o).rule_ids[0], "LOC-SC-002"); assert.ok(top(o).confidence <= 0.8); },
  PR39: (o) => { assert.ok(conf(o, "LOC-CTX-005") <= 0.55); assert.ok(conf(o, "LOC-SC-008") >= 0.3); assert.equal(o.status, "low_confidence"); assert.equal(o.summary.confident, null); },
  PR40: (o) => { assert.equal(top(o).rule_ids[0], "LOC-SC-002"); assert.ok(top(o).confidence <= 0.8); assert.ok((o.summary.confident?.probability ?? 0) <= 0.8, "no «seguro 0.99» next to a 0.80 cap"); },
};
test("40 probes defined, one assertion each", () => { assert.equal((PROBES as any[]).length, 40); assert.equal(Object.keys(WANT).length, 40); });
for (const [id, want] of Object.entries(WANT)) test(`MedBot PR #8 overcorrection probe ${id}`, () => { const o = out(id); want(o); assert.ok(validateOut(o), JSON.stringify(validateOut.errors)); });

// ALG-F-05 (MedBot 0.9.0 §3 point 3): bilateral conjugate horizontal gaze palsy turns BS-040's areflexia / weak eye-closure
// exclusions from incompatible to soft, and caps PNP-002 at 0.6. Same flaccid areflexic exam with and without the gaze palsy.
test("ALG-F-05: horizontal gaze palsy softens BS-040 exclusions and caps PNP-002", () => {
  const p = (PROBES as any[]).find((x) => x.id.startsWith("PR25_"));
  const withGaze = localize(b03Exam({ id: p.id, patch: p.patch }, "conf"), { registry: REGISTRY });
  const noGazePatch = structuredClone(p.patch); delete noGazePatch.cranial_nerves.eom;
  const noGaze = localize(b03Exam({ id: p.id + "_nogaze", patch: noGazePatch }, "conf"), { registry: REGISTRY });
  assert.ok(conf(withGaze, "LOC-BS-040") >= 0.3, String(conf(withGaze, "LOC-BS-040")));
  assert.ok(conf(withGaze, "LOC-PNP-002") <= 0.6, String(conf(withGaze, "LOC-PNP-002")));
  assert.equal(conf(noGaze, "LOC-BS-040"), 0, "without the pontine sign the GBS-type exclusions stay incompatible");
  assert.equal(top(noGaze).rule_ids[0], "LOC-PNP-002"); // (≤ 0.5 here by the separate 0.10.0 pure-motor cap)
});
