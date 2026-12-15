// PR #27 review blockers (B1, I1, I3): the multifocal gate must not hide a real second lesion behind a rule's broad `explains`.
// - non-homonymous visual field defects (chiasm / optic nerve) are NOT explained by a cortical rule (incompatible clause, LOC-CTX-001/002/003)
// - the gate is evaluated while searching (a combination without findings of its own is never «the best»), and a single rule only
//   «explains» a finding specifically when it is not covered by a broad whole-system glob (/motor/**, /sensory/** …)
// - incomplete Brown-Séquard is a hemicord (side kept), capped 0.80 — never «transverse 0.95» without a side
// - a single lesion that wins only because the gate vetoed a better-scoring pair is CONTESTED: low_confidence, cap 0.60, warning
import { test } from "node:test";
import assert from "node:assert/strict";
import { localize } from "../src/index.ts";
import { findMultifocal, MF_MIN_GAIN } from "../src/multifocal.ts";
import { REGISTRY, load, validateOut, errs } from "./helpers.ts";
import { CASES_B03, b03Exam } from "./b03/run.ts";

const isObj = (x: any) => x && typeof x === "object" && !Array.isArray(x);
const merge = (a: any, b: any): any => { const o = structuredClone(a); for (const [k, v] of Object.entries(b)) o[k] = isObj(v) && isObj(o[k]) ? merge(o[k], v) : structuredClone(v); return o; };
const C = (p: string) => { const c = CASES_B03.find((x: any) => x.id.startsWith(p)); assert.ok(c, p); return c; };
const pair = (a: string, b: string, extra: any = {}) => {
  const o: any = localize(b03Exam({ id: a + b, patch: merge(merge(C(a).patch, C(b).patch), extra) }, "min"), { registry: REGISTRY });
  assert.ok((validateOut as any)(o), errs(validateOut));
  return o;
};
const rules = (o: any) => o.hypotheses.map((h: any) => h.rule_ids[0]);
const members = (o: any) => (o.multifocal?.lesions ?? []).map((id: string) => o.hypotheses.find((h: any) => h.id === id).rule_ids[0]);
const vf = (pattern: string, eye: string) => ({ cranial_nerves: { II: { visual_fields: { pattern, eye } } } });

test("B1: aphasia + bitemporal hemianopia = cortex + chiasm (two lesions), never a lone cortical rule", () => {
  for (const a of ["C03", "C07", "C05"]) {
    const o = pair(a, "C17");
    assert.equal(o.status, "multifocal", `${a}: ${o.headline.label}`);
    assert.ok(members(o).includes("LOC-VIS-002"), `${a}: ${members(o)}`);
    assert.ok(members(o).some((r: string) => r.startsWith("LOC-CTX-") || r.startsWith("LOC-SUB-")), `${a}: ${members(o)}`);
    assert.equal(o.summary.confident, null);
  }
});
test("B1: aphasia + monocular loss / central scotoma / altitudinal defect = cortex + optic nerve (not explained by cortex)", () => {
  for (const [p, eye] of [["monocular_loss", "R"], ["central_scotoma", "R"], ["altitudinal_superior", "R"], ["altitudinal_inferior", "R"]]) {
    const o = pair("C03", "C17", vf(p, eye));
    assert.equal(o.status, "multifocal", `${p}: ${o.headline.label}`);
    assert.ok(members(o).some((r: string) => r.startsWith("LOC-VIS-")), `${p}: ${members(o)}`);
  }
});
test("B1: aphasia + HOMONYMOUS field defect stays ONE cortical/white-matter lesion (cortex does explain those)", () => {
  for (const v of ["C13", "C15", "C16"]) {
    const o = pair("C05", v);
    assert.notEqual(o.status, "multifocal", `${v}: ${o.headline.label}`);
    assert.equal(o.hypotheses[0].level, "cortex", v);
    assert.deepEqual(o.hypotheses[0].unexplained, [], v);
  }
});
test("findMultifocal: the gain requirement is applied while searching, so a gainless pair cannot shadow a gainful one", () => {
  const w = { explained: 1, unexplained: 1, hard: 3, incompatible: 1, soft: 0.5 };
  const h = (idx: number, explains: string[], disc: number) => ({ idx, key: 1, prior: 0, explains, hard: 0, soft: 0, incClauses: [], discs: disc ? [{ weight: disc, findings: explains }] : [], site: "S" + idx });
  const A = h(1, ["/a"], 3), B = h(2, ["/b"], 3), Cc = h(3, ["/c"], 0);
  const abn = ["/a", "/b", "/c"];
  // best single (key 1) explains /a and /b; only /c is open. A+B would out-score A+C on discriminators but has no gain.
  const r = findMultifocal([A, B, Cc], abn, 1, () => 1, w, ["/a", "/b"]);
  assert.ok(r, "a combination with the open finding must be found");
  assert.ok(r!.members.includes(3), String(r!.members));
  assert.ok(MF_MIN_GAIN >= 1);
});
test("I1/B-09: incomplete Brown-Séquard with sphincters keeps its side: left hemicord first, capped 0.80, never transverse 0.95", () => {
  const o: any = localize(load("fixtures/pending/brown_sequard_incomplete_left_sphincters.exam.json"), { registry: REGISTRY });
  assert.notEqual(o.status, "multifocal");
  assert.equal(o.hypotheses[0].rule_ids[0], "LOC-SC-002");
  assert.equal(o.hypotheses[0].side, "L");
  assert.equal(o.hypotheses[0].level, "spinal_cord");
  assert.ok(o.hypotheses[0].confidence <= 0.8, String(o.hypotheses[0].confidence));
  assert.ok(!/transversa/.test(o.headline.label ?? ""), o.headline.label);
  assert.ok(o.summary.confident === null || o.summary.confident.probability <= 0.8, JSON.stringify(o.summary.confident));
  assert.equal(o.hypotheses[0].unexplained.length, 0);
});
test("I-03: Bell palsy + cerebellar ataxia (normal hearing) = facial nerve + cerebellar hemisphere, not «AICA 0.95»", () => {
  const o: any = localize(b03Exam({ id: "bell-ataxia", patch: merge(C("B17").patch, C("B18").patch) }, "conf"), { registry: REGISTRY });
  assert.ok(!(o.status === "localized" && o.hypotheses[0].confidence >= 0.9), `${o.status} ${rules(o)[0]} ${o.hypotheses[0].confidence}`);
  assert.equal(o.status, "multifocal");
  assert.deepEqual([...members(o)].sort(), ["LOC-CB-001", "LOC-CN-007"]);
});
test("contested single lesion: a pair scores better but the single explains every finding → low_confidence, ≤ 0.60, warning, no «seguro» structure", () => {
  for (const v of ["C13", "C15", "C16"]) {
    const o = pair("C05", v);
    assert.equal(o.status, "low_confidence", v);
    assert.ok(o.hypotheses[0].confidence <= 0.6, `${v} ${o.hypotheses[0].confidence}`);
    assert.ok(o.warnings.some((x: any) => x.code === "SINGLE_LESION_CONTESTED"), v);
    assert.equal(o.summary.most_likely, null, v);
    assert.ok(o.summary.confident === null || o.summary.confident.scope === "system", v);
    assert.ok(o.summary.ladder.every((s: any) => s.scope === "system" || s.scope === "system_side" || s.scope === "level" || s.scope === "side" || s.scope === "region" || s.probability <= 0.6), v);
  }
});
test("B1: a cord hemisection + a peripheral nerve/root lesion is not swallowed by a transverse cord at 0.95", () => {
  for (const p of ["P09", "P11", "P05", "P06", "P17", "P14", "M04"]) {
    const o = pair("S02", p);
    assert.ok(!(o.hypotheses[0].level === "spinal_cord" && o.hypotheses[0].side === "bilateral" && o.hypotheses[0].confidence >= 0.9 && o.status !== "multifocal"), `${p}: ${o.status} ${rules(o)[0]} ${o.hypotheses[0].confidence}`);
  }
});
test("gate keeps its purpose: the 3 multifocal goldens stay multifocal; b03 single-lesion cases are never multifocal nor contested (except the known B01c warning case)", () => {
  for (const id of ["left_mca__peroneal_left", "median_right__ulnar_left", "wallenberg_right__peroneal_left"]) assert.equal((localize(load(`fixtures/multifocal/${id}.input.json`), { registry: REGISTRY }) as any).status, "multifocal", id);
  for (const c of CASES_B03) for (const v of ["min", "conf"] as const) {
    const o: any = localize(b03Exam(c, v), { registry: REGISTRY });
    if (c.id.startsWith("B01c")) continue;
    assert.notEqual(o.status, "multifocal", `${c.id}:${v}`);
    assert.ok(!o.warnings.some((x: any) => x.code === "SINGLE_LESION_CONTESTED"), `${c.id}:${v}`);
  }
});

// ALG-B-14 (VP): peripheral VII + ipsilateral ataxia is compatible with AICA but is not enough for 0.95 without another lateral-pontine finding
// (VIII hearing loss / vestibular gait, ipsilateral V sensory loss, Horner, contralateral pain/temperature loss).
const bellAtaxia = (variant: "min" | "conf", extra: any = {}) => {
  const o: any = localize(b03Exam({ id: "bell-ataxia", patch: merge(merge(C("B17").patch, C("B18").patch), extra) }, variant), { registry: REGISTRY });
  assert.ok((validateOut as any)(o), errs(validateOut));
  return o;
};
test("ALG-B-14: Bell + cerebellar ataxia with a MINIMAL exam is never «AICA 0.95»: low_confidence, AICA ≤ 0.60", () => {
  const o = bellAtaxia("min");
  assert.notEqual(o.status, "localized", `${o.status} ${o.headline.label}`);
  const aica = o.hypotheses.find((h: any) => h.rule_ids[0] === "LOC-BS-021");
  assert.ok(!aica || aica.confidence <= 0.6, `AICA ${aica?.confidence}`);
  assert.ok(o.hypotheses[0].confidence <= 0.6, String(o.hypotheses[0].confidence));
  assert.ok(o.status === "multifocal" || o.status === "low_confidence" || o.status === "undetermined", o.status);
  assert.ok(o.summary.confident === null || o.summary.confident.scope !== "structure", JSON.stringify(o.summary.confident));
});
test("ALG-B-14 control: the full AICA golden (VII + VIII hearing loss + ipsilateral V + contralateral pain/temperature) still localizes AICA ≥ 0.9", () => {
  const o: any = localize(load("fixtures/aica_right.input.json"), { registry: REGISTRY });
  assert.equal(o.status, "localized");
  assert.equal(o.hypotheses[0].rule_ids[0], "LOC-BS-021");
  assert.ok(o.hypotheses[0].confidence >= 0.9, String(o.hypotheses[0].confidence));
});
test("ALG-B-14 control: Bell + ataxia PLUS one lateral-pontine finding (VIII loss, V loss, Horner, contralateral pain/temperature) still reaches AICA ≥ 0.9", () => {
  const extras: [string, any][] = [
    ["VIII", { cranial_nerves: { VIII: { hearing: { R: "reduced", L: "normal" } } } }],
    ["V", { cranial_nerves: { V: { sensation: { pain_temp: { V1: { R: "hypo", L: "normal" }, V2: { R: "hypo", L: "normal" }, V3: { R: "hypo", L: "normal" } } } } } }],
    ["Horner", { cranial_nerves: { eyelids: { ptosis: { R: "partial", L: "none" } }, pupils: { size: { R: "miotic", L: "normal" } } } }],
    ["contralateral pain/temp", { sensory: { overall: { pain_temp: "abnormal" }, patterns: { hemibody: { side: "L", modalities: ["pain_temp"], value: "hypo" } } } }],
  ];
  for (const [n, x] of extras) {
    const o = bellAtaxia("min", x);
    assert.equal(o.status, "localized", `${n}: ${o.status} ${o.headline.label}`);
    assert.equal(o.hypotheses[0].rule_ids[0], "LOC-BS-021", n);
    assert.ok(o.hypotheses[0].confidence >= 0.9, `${n}: ${o.hypotheses[0].confidence}`);
  }
});
