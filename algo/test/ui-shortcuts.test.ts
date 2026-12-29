// NeuroQA re-test (persona f3): the exam JSON the UI sends for the form shortcuts «Brown-Séquard» and «Wallenberg» (side R), each with and
// without the sensory findings, as goldens + property tests (single lesion beats multifocal; isolated crural monoparesis never «seguro»).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { localize } from "../src/index.ts";
import { ROOT, load, clinical, goldenOf, REGISTRY, CASES, validateExam, validateOut, errs, atlasIdExists, atlasIds, get, citedPointers } from "./helpers.ts";
import { CASES_B03, b03Exam } from "./b03/run.ts";

const NAMES = readdirSync(`${ROOT}test/ui-shortcuts`).filter((f) => f.endsWith(".input.json")).map((f) => f.replace(".input.json", "")).sort();
const run = (e: any) => localize(e, { registry: REGISTRY });
const ex = (n: string) => load(`test/ui-shortcuts/${n}.input.json`);
const top = (o: any) => o.hypotheses[0];
const conf = (o: any, id: string) => o.hypotheses.find((h: any) => h.rule_ids[0] === id)?.confidence ?? 0;
const disc = (o: any) => (o.suggested_exams ?? []).filter((s: any) => s.code === "DISCRIMINATE");

test("5 shortcut exams, each with a golden", () => assert.equal(NAMES.length, 5));
for (const n of NAMES) test(`${n}: input/output schema, golden, determinism, atlas ids, cited pointers`, () => {
  const input = ex(n), out = run(input);
  assert.ok(validateExam(input), errs(validateExam)); assert.ok(validateOut(out), errs(validateOut));
  assert.deepEqual(clinical(out), goldenOf(`ui-shortcuts/${n}`), "if intended: npm run regen-expected");
  assert.deepEqual(run(input), out);
  for (const id of atlasIds(out)) assert.ok(atlasIdExists(id), id);
  assert.deepEqual(citedPointers(out).filter((p) => get(input, p) === undefined), []);
});

// ---- Brown-Séquard
test("Brown-Séquard shortcut WITH its crossed sensory findings → right hemicord (T1–T12, height open), localized", () => {
  const o = run(ex("brown_sequard_R_sensory_full")), h = top(o);
  assert.equal(h.rule_ids[0], "LOC-SC-002"); assert.equal(h.level, "spinal_cord"); assert.equal(h.side, "R"); assert.equal(o.status, "localized");
  assert.ok(h.confidence >= 0.5); assert.match(h.structure.label, /T1–T12/);
  assert.ok(o.highlight.spans.some((s: any) => /^sc\.r\.hemicord$/.test(s.atlas_id) && s.from === "t1" && s.to === "t12"));
});
test("Brown-Séquard shortcut WITHOUT sensation (motor + extensor plantar R) → paracentral L and thoracic hemicord R, both ≤ 0.60, approximate, never «seguro», DISCRIMINATE for sensation", () => {
  const o = run(ex("brown_sequard_R_motor_only"));
  assert.equal(o.status, "low_confidence"); assert.equal(o.headline.view, "approximate");
  const a = o.hypotheses.find((h: any) => h.rule_ids[0] === "LOC-CTX-005"), b = o.hypotheses.find((h: any) => h.rule_ids[0] === "LOC-SC-008");
  assert.ok(a && b); assert.equal(a.side, "L"); assert.equal(b.side, "R");
  for (const h of [a, b]) assert.ok(h.confidence <= 0.6 && h.confidence >= 0.3, `${h.rule_ids[0]} ${h.confidence}`);
  assert.equal(o.summary.confident, null);
  const ptrs = (o.suggested_exams ?? []).map((s: any) => s.pointer);
  assert.ok(ptrs.some((p: string) => /^\/sensory\/regions\/pain_temp\/.*\/L$/.test(p)), ptrs.join());
  assert.ok(ptrs.some((p: string) => /^\/sensory\/regions\/(proprioception|vibration)\/.*\/R$/.test(p)), ptrs.join());
});
test("property: isolated crural monoparesis with UMN signs (both sides, MRC 4…0) is a two-way approximate differential, never confident, never «seguro»", () => {
  const LEG = ["hip_flexion", "knee_extension", "knee_flexion", "ankle_dorsiflexion"];
  for (const S of ["L", "R"] as const) for (const g of ["4", "3", "2", "1", "0"]) for (const variant of ["conf"] as const) { // «min» does not examine the arms: no monoparesis sign (the rest of the exam is unknown)
    const O = S === "L" ? "R" : "L";
    const patch = { motor: { groups: Object.fromEntries(LEG.map((k) => [k, { [S]: g, [O]: "5" }])) }, reflexes: { plantar: { [S]: { response: "extensor" }, [O]: { response: "flexor" } } } };
    const o = run(b03Exam({ id: `mono-${S}-${g}`, patch }, variant)), ctx = `${S} ${g} ${variant}`;
    const cortex = o.hypotheses.find((h: any) => h.rule_ids[0] === "LOC-CTX-005"), cord = o.hypotheses.find((h: any) => h.rule_ids[0] === "LOC-SC-008");
    assert.ok(cortex && cord, ctx); assert.equal(cortex.side, O); assert.equal(cord.side, S);
    assert.ok(cortex.confidence <= 0.6 && cord.confidence <= 0.6, ctx);
    assert.equal(o.status, "low_confidence", ctx); assert.equal(o.summary.confident, null, ctx);
    assert.ok(disc(o).some((s: any) => s.pointer.startsWith("/sensory/")), ctx);
  }
});
test("property: an approximate (low_confidence) leader never gets the «seguro» rung (fixtures, 81 b03 cases × 2, shortcut exams)", () => {
  const outs = [...CASES.map((n) => run(load(`fixtures/${n}.input.json`))), ...CASES_B03.flatMap((c) => (["min", "conf"] as const).map((v) => run(b03Exam(c, v)))), ...NAMES.map((n) => run(ex(n)))];
  let n = 0;
  for (const o of outs) if (o.status === "low_confidence" && o.hypotheses[0]?.rule_ids[0] && ["LOC-CTX-005", "LOC-SC-008", "LOC-NMJ-002", "LOC-NMJ-003", "LOC-BS-031"].includes(o.hypotheses[0].rule_ids[0])) { n++; assert.equal(o.summary.confident, null, o.hypotheses[0].rule_ids[0]); }
  assert.ok(n >= 3);
});

// ---- Wallenberg
test("Wallenberg shortcut WITH sensory findings (face R / body L pain-temperature, hemibody pattern) → right lateral medulla, localized, 1 lesion", () => {
  for (const n of ["wallenberg_R_sensory_full", "wallenberg_R_body_only"]) {
    const o = run(ex(n)), h = top(o);
    assert.equal(h.rule_ids[0], "LOC-BS-031", n); assert.equal(h.side, "R"); assert.equal(o.status, "localized"); assert.ok(h.confidence >= 0.8);
    assert.equal(o.headline.label, "Bulbo lateral derecho"); assert.ok(!o.multifocal, n);
  }
});
test("Wallenberg shortcut WITHOUT sensory findings → still ONE lesion (right lateral medulla, approximate ≤ 0.6), not «Horner pathway + cerebellum»", () => {
  const o = run(ex("wallenberg_R_no_sensory")), h = top(o);
  assert.equal(h.rule_ids[0], "LOC-BS-031"); assert.equal(h.side, "R"); assert.equal(o.status, "low_confidence"); assert.ok(h.confidence <= 0.6 && h.confidence >= 0.4);
  assert.ok(!o.multifocal); assert.equal(o.headline.label, "Bulbo lateral derecho");
});
test("property: any subset of the Wallenberg findings that contains Horner + a cerebellar/bulbar companion localizes to ONE right lateral medulla (never multifocal, never AUT+CB)", () => {
  const base = ex("wallenberg_R_no_sensory");
  const setp = (e: any, ptr: string, v: any) => { const ks = ptr.split("/").slice(1); let c = e; for (const k of ks.slice(0, -1)) c = c[k] ??= {}; c[ks.at(-1)!] = v; return e; };
  const OPT: [string, (e: any) => void][] = [
    ["dysphagia", (e) => setp(e, "/cranial_nerves/IX_X/dysphagia", "present")],
    ["heel_shin", (e) => setp(e, "/coordination/heel_shin/R", "ataxic")],
    ["face R pain/temp", (e) => { for (const d of ["V1", "V2", "V3"]) setp(e, `/cranial_nerves/V/sensation/pain_temp/${d}/R`, "hypo"); }],
    ["body L pain/temp", (e) => { setp(e, "/sensory/patterns/hemibody", { side: "L", modalities: ["pain_temp"], value: "hypo" }); setp(e, "/sensory/overall/pain_temp", "abnormal"); }],
  ];
  const BASE_NEUTRAL = (e: any) => { setp(e, "/cranial_nerves/IX_X/dysphagia", "absent"); setp(e, "/coordination/heel_shin/R", "normal"); };
  let n = 0;
  for (let m = 0; m < 16; m++) for (const comp of ["finger_nose", "dysphagia"] as const) {
    const e = structuredClone(base); BASE_NEUTRAL(e);
    OPT.forEach(([, f], i) => { if (m & (1 << i)) f(e); });
    if (comp === "finger_nose") setp(e, "/coordination/finger_nose/R", "dysmetria"); else { setp(e, "/coordination/finger_nose/R", "normal"); setp(e, "/cranial_nerves/IX_X/dysphagia", "present"); }
    const o = run(e), ctx = `${m} ${comp}`, sg = new Set(o.derived_signs.map((x: any) => x.code));
    // Horner + at least one derived companion (ataxia, lower cranial nerve LMN) or any crossed/hemibody/face sensory finding
    if (!(sg.has("SIGN.HORNER") && (sg.has("SIGN.APPENDICULAR_ATAXIA") || sg.has("SIGN.BULBAR_LMN_IX_X") || (m & 12)))) continue;
    assert.equal(top(o).rule_ids[0], "LOC-BS-031", ctx); assert.equal(top(o).side, "R", ctx); assert.notEqual(o.status, "multifocal", ctx); n++;
  }
  assert.ok(n >= 20, String(n));
});

// ---- generic parsimony property
test("property: multifocal only wins when no single hypothesis explains the exam comparably (key(multifocal) ≥ best single + margin, with the 2-lesion parsimony penalty) — fixtures, b03 × 2, shortcuts", () => {
  const outs = [...CASES.map((n) => run(load(`fixtures/${n}.input.json`))), ...CASES_B03.flatMap((c) => (["min", "conf"] as const).map((v) => run(b03Exam(c, v)))), ...NAMES.map((n) => run(ex(n)))];
  let n = 0;
  for (const o of outs) if (o.multifocal) {
    n++;
    const k = o.multifocal.lesions.length, mfKey = o.multifocal.score + o.multifocal.prior - 2 * (k - 1);
    const members = new Set(o.multifocal.lesions);
    for (const h of o.hypotheses) if (!members.has(h.id) && !h.coarse && h.score !== undefined) assert.ok(mfKey >= h.score + h.prior + 0.5 - 1e-9, `${o.exam_id}: ${h.rule_ids[0]} ${h.score + h.prior} vs multifocal ${mfKey}`);
  }
  assert.ok(n >= 1);
});
