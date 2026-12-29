// 0.3.0: multifocal search + certainty ladder. Multi-lesion goldens live in fixtures/multifocal/ (merged from two
// single-lesion fixtures at distinct sites); single-lesion fixtures and single-sign exams must never become multifocal.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { localize } from "../src/index.ts";
import { scoreCombo, findMultifocal, MF_PARSIMONY } from "../src/multifocal.ts";
import { CASES, REGISTRY, load, run, validateOut, validateExam, errs, atlasIds, atlasIdExists } from "./helpers.ts";
import { oneSigns, exam } from "./battery.ts";
import { SWEEP } from "./tier.ts";

const MF: Record<string, string[]> = {
  wallenberg_right__peroneal_left: ["LOC-BS-031:R", "LOC-PN-010:L"],
  median_right__ulnar_left: ["LOC-PN-020:R", "LOC-PN-030:L"],
  left_mca__peroneal_left: ["LOC-CTX-001:L", "LOC-PN-010:L"],
};
const lesions = (o: any) => o.multifocal.lesions.map((id: string) => o.hypotheses.find((h: any) => h.id === id)).map((h: any) => `${h.rule_ids[0]}:${h.side}`).sort();

test("multifocal fixtures: one per entry, nothing extra", () => {
  assert.deepEqual(readdirSync(new URL("../fixtures/multifocal/", import.meta.url)).map((f) => f.replace(".input.json", "")).sort(), Object.keys(MF).sort());
});
for (const [id, want] of Object.entries(MF)) {
  test(`multifocal: ${id}`, () => {
    const e = load(`fixtures/multifocal/${id}.input.json`);
    assert.ok((validateExam as any)(e), errs(validateExam));
    const o: any = localize(e, { registry: REGISTRY });
    assert.ok((validateOut as any)(o), errs(validateOut));
    assert.equal(o.status, "multifocal");
    assert.deepEqual(lesions(o), [...want].sort());
    assert.equal(o.multifocal.unexplained.length, 0, "the pair explains every abnormal finding");
    assert.ok(o.multifocal.confidence >= 0.5, String(o.multifocal.confidence));
    // every member gets its own lesion highlight (not «candidate»), each with its hypothesis id
    for (const hid of o.multifocal.lesions) assert.ok(o.highlight.regions.some((r: any) => r.hypothesis === hid && r.role === "lesion") || (o.highlight.spans ?? []).some((s: any) => s.hypothesis === hid && s.role === "lesion"), hid);
    for (const a of atlasIds(o)) assert.ok(atlasIdExists(a), a);
    assert.ok(o.warnings.some((w: any) => w.code === "MULTIFOCAL_LESIONS"));
    assert.ok(o.hypotheses.slice(0, o.multifocal.lesions.length).every((h: any) => h.compatibility === "most"));
    assert.deepEqual(localize(e, { registry: REGISTRY }), o, "deterministic");
  });
}

test("single-lesion goldens are never multifocal", () => {
  for (const n of CASES) { const o = run(n); assert.notEqual(o.status, "multifocal", n); assert.equal(o.multifocal, undefined, n); }
});
test("single-sign exams are never multifocal (a second lesion needs findings of its own)", SWEEP, () => {
  for (const [i, s] of oneSigns().entries()) {
    const o: any = localize(exam(`one-${i}`, [s]), { registry: REGISTRY });
    assert.notEqual(o.status, "multifocal", `${s.ptr}=${JSON.stringify(s.value)}`);
  }
});

test("scoreCombo: parsimony — a partner that explains a single finding does not beat the single lesion", () => {
  const w = { explained: 1, unexplained: 1, hard: 3, incompatible: 1, soft: 0.5 };
  const A = { idx: 0, key: 3, prior: 0, explains: ["/a", "/b", "/c"], hard: 0, soft: 0, incClauses: [], discs: [], site: "A" };
  const B = { idx: 1, key: -1, prior: 0, explains: ["/d"], hard: 0, soft: 0, incClauses: [], discs: [], site: "B" };
  const abn = ["/a", "/b", "/c", "/d"];
  const single = 3 - 1;          // A explains 3, leaves 1
  const pair = scoreCombo([A, B], abn, () => 1, w);
  assert.equal(pair.key, 4 - MF_PARSIMONY);
  assert.equal(findMultifocal([A, B], abn, single, () => 1, w), null);
  const B2 = { ...B, explains: ["/d", "/e"] };
  assert.ok(findMultifocal([A, B2], [...abn, "/e"], 3 - 2, () => 1, w), "two findings of its own → accepted");
});
test("scoreCombo: a finding incompatible with A but explained by B stops counting against the pair", () => {
  const w = { explained: 1, unexplained: 1, hard: 3, incompatible: 1, soft: 0.5 };
  const A = { idx: 0, key: 0, prior: 0, explains: ["/a"], hard: 0, soft: 0, incClauses: [["/x"]], discs: [], site: "A" };
  const B = { idx: 1, key: 0, prior: 0, explains: ["/x"], hard: 0, soft: 0, incClauses: [], discs: [], site: "B" };
  assert.equal(scoreCombo([A, B], ["/a", "/x"], () => 1, w).fit, 2);
});
test("prior of a combination: extra lesions never add positive frequency weight", () => {
  const w = { explained: 1, unexplained: 1, hard: 3, incompatible: 1, soft: 0.5 };
  const h = (i: number, p: number, e: string[]) => ({ idx: i, key: 0, prior: p, explains: e, hard: 0, soft: 0, incClauses: [], discs: [], site: String(i) });
  assert.equal(scoreCombo([h(0, 1.5, ["/a"]), h(1, 1.5, ["/b"])], ["/a", "/b"], () => 1, w).prior, 1.5);
  assert.equal(scoreCombo([h(0, 1.5, ["/a"]), h(1, -0.5, ["/b"])], ["/a", "/b"], () => 1, w).prior, 1);
});

test("certainty ladder: chain probabilities never increase going down; confident ≥ 0.7; schema-valid", () => {
  for (const n of CASES) {
    const s = run(n).summary;
    assert.ok(s && s.ladder.length >= 2, n);
    const strict = s.ladder.filter((x: any) => x.scope !== "system_side");
    for (let i = 1; i < strict.length; i++) assert.ok(strict[i].probability <= strict[i - 1].probability + 1e-9, `${n} ${JSON.stringify(s.ladder)}`);
    if (s.confident) assert.ok(s.confident.probability >= 0.7);
  }
  // L5 foot drop: root vs peroneal compete, but «peripheral, left side» is certain
  const fd = run("foot_drop_l5_dermatome").summary;
  assert.equal(fd.confident.scope, "system_side");
  assert.ok(fd.most_likely && /L5/.test(fd.most_likely.label));
});

// ALG-B-09 / B-10 / B-11 (engine 0.7.0)
test("findMultifocal: no combination when the best single lesion already explains every finding (ALG-B-09)", () => {
  const w = { explained: 1, unexplained: 1, hard: 3, incompatible: 1, soft: 0.5 };
  // a pair whose members carry +4 of positive discriminators would out-key a single lesion that explains all four findings
  const T = { idx: 0, key: 4, prior: 0, explains: ["/a", "/b", "/c", "/d"], hard: 0, soft: 0, incClauses: [], discs: [], site: "T" };
  const A = { idx: 1, key: 4, prior: 0.5, explains: ["/a", "/b"], hard: 0, soft: 0, incClauses: [], discs: [{ weight: 2, findings: ["/a"] }], site: "A" };
  const B = { idx: 2, key: 4, prior: 0, explains: ["/c", "/d"], hard: 0, soft: 0, incClauses: [], discs: [{ weight: 2, findings: ["/c"] }], site: "B" };
  const abn = ["/a", "/b", "/c", "/d"];
  assert.ok(scoreCombo([A, B], abn, () => 1, w).key > 4 + 0.5, "the pair would win on key alone");
  assert.equal(findMultifocal([T, A, B], abn, 4, () => 1, w, T.explains), null);
  assert.ok(findMultifocal([T, A, B], abn, 4, () => 1, w), "without the best single's coverage the old rule accepts it");
});
test("incomplete Brown-Séquard with sphincters is one cord lesion, and the summary agrees with the headline (ALG-B-09, B-10)", () => {
  const o: any = localize(load("fixtures/brown_sequard_incomplete_left_sphincters.input.json"), { registry: REGISTRY });
  assert.notEqual(o.status, "multifocal");
  assert.equal(o.hypotheses[0].level, "spinal_cord");
  if (o.summary.confident?.scope === "structure") assert.equal(o.summary.confident.label, o.hypotheses[0].structure.label);
});
test("a multifocal result never carries a single-lesion «confident» or «most likely» rung (ALG-B-10)", () => {
  for (const id of Object.keys(MF)) {
    const o: any = localize(load(`fixtures/multifocal/${id}.input.json`), { registry: REGISTRY });
    assert.equal(o.summary.confident, null, id);
    assert.equal(o.summary.most_likely, null, id);
  }
});
test("ladder: no «system + side» rung when the leading hypothesis is bilateral or midline (ALG-B-11)", () => {
  for (const n of CASES) {
    const o = run(n);
    const lead = o.hypotheses[0];
    if (o.status === "multifocal" || !lead || (lead.side !== "bilateral" && lead.side !== "midline")) continue;
    assert.ok(!o.summary.ladder.some((x: any) => x.scope === "system_side"), `${n} ${JSON.stringify(o.summary.ladder)}`);
  }
});
