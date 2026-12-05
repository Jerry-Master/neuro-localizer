// 0.9.2 NeuroQA overconfidence round (rules pending MedBot): isolated arm monoparesis, arm + pyramidal signs, tied headlines. Property tests.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { localize } from "../src/index.ts";
import { REGISTRY, ROOT, load, validateOut } from "./helpers.ts";
import { b03Exam, CASES_B03 } from "./b03/run.ts";

const run = (e: any) => localize(e, { registry: REGISTRY });
const rule = (o: any, id: string) => o.hypotheses.find((h: any) => h.rule_ids[0] === id);
const SETS = [["shoulder_abduction", "elbow_flexion", "elbow_extension", "wrist_extension"], ["elbow_flexion", "wrist_extension"], ["shoulder_abduction", "elbow_flexion", "elbow_extension", "wrist_extension", "finger_extension", "finger_flexion"], ["finger_abduction", "thumb_abduction"]];
const arm = (S: "L" | "R", groups: string[], g: string) => Object.fromEntries(groups.map((k) => [k, S === "R" ? { R: g, L: "5" } : { L: g, R: "5" }]));
const pl = (S: "L" | "R") => ({ plantar: S === "R" ? { R: { response: "extensor" }, L: { response: "flexor" } } : { L: { response: "extensor" }, R: { response: "flexor" } } });

test("property: ISOLATED arm monoparesis (both sides, MRC 4…0, 4 muscle sets) is never ≥ 0.6, never «seguro»; cortex + root alternatives; DISCRIMINATE asks for reflexes / dermatomes", () => {
  let n = 0;
  for (const S of ["L", "R"] as const) for (const g of ["4", "3", "2", "1", "0"]) for (const gs of SETS) for (const v of ["conf", "min"] as const) {
    const o = run(b03Exam({ id: `arm-${S}-${g}`, patch: { motor: { groups: arm(S, gs, g) } } }, v)), ctx = `${S} ${g} ${gs.length} ${v}`;
    n++;
    assert.notEqual(o.status, "localized", ctx);
    assert.ok(o.hypotheses[0].confidence <= 0.6, `${ctx}: ${o.hypotheses[0].rule_ids[0]} ${o.hypotheses[0].confidence}`);
    assert.equal(o.summary?.confident ?? null, null, ctx);
    if (o.status !== "low_confidence") continue;
    const cx = rule(o, "LOC-CTX-009"); assert.ok(cx && cx.side === (S === "R" ? "L" : "R"), ctx);
    const sug = o.suggested_exams ?? []; assert.ok(sug.some((s: any) => /^\/(reflexes|sensory)\//.test(s.pointer)), ctx + " " + JSON.stringify(sug.map((s: any) => s.pointer)));
    assert.ok(validateOut(o), JSON.stringify(validateOut.errors));
  }
  assert.ok(n === 80);
});

test("an arm monoparesis WITH a dermatome + reflex + weakness pattern still localizes the root (the cap applies only to isolated weakness)", () => {
  const o = run(b03Exam({ id: "c6", patch: { motor: { groups: { elbow_flexion: { R: "3", L: "5" }, wrist_extension: { R: "3", L: "5" } } }, reflexes: { deep_tendon: { biceps: { R: "1+", L: "2+" }, brachioradialis: { R: "1+", L: "2+" } } },
    sensory: { overall: { light_touch: "abnormal" }, regions: { light_touch: { C6: { R: "hypo", L: "normal" } } } } } }, "conf"));
  assert.equal(o.status, "localized"); assert.equal(o.hypotheses[0].rule_ids[0], "LOC-RAD-016"); assert.ok(o.hypotheses[0].confidence >= 0.8);
});

test("property: arm weakness + pyramidal signs and NOTHING else (both sides, MRC 4…1) → capsule ≤ 0.6 AND ipsilateral cervical hemicord (C5–T1) as alternative; never «seguro»; DISCRIMINATE face/leg/sensory level", () => {
  let n = 0;
  for (const S of ["L", "R"] as const) for (const g of ["4", "3", "2", "1"]) for (const v of ["conf", "min"] as const) {
    const O = S === "R" ? "L" : "R";
    const patch = { motor: { groups: arm(S, SETS[0], g) }, reflexes: { deep_tendon: { biceps: S === "R" ? { R: "3+", L: "2+" } : { L: "3+", R: "2+" }, triceps: S === "R" ? { R: "3+", L: "2+" } : { L: "3+", R: "2+" } }, ...pl(S) } };
    const o = run(b03Exam({ id: `armumn-${S}-${g}`, patch }, v)), ctx = `${S} ${g} ${v}`;
    if (!o.derived_signs.some((d: any) => d.code === "SIGN.UMN_PATTERN")) continue; // the pattern needs the plantar response
    n++;
    for (const h of o.hypotheses) assert.ok(h.confidence <= 0.6, `${ctx}: ${h.rule_ids[0]} ${h.confidence}`);
    const cord = rule(o, "LOC-SC-010"); assert.ok(cord && cord.side === S && cord.confidence >= 0.25, ctx);
    assert.equal(o.status, "low_confidence", ctx); assert.equal(o.summary.confident, null, ctx);
    assert.ok((o.suggested_exams ?? []).some((s: any) => /\/VII\/|\/motor\/groups\/hip|\/sensory\//.test(s.pointer)), ctx);
    assert.ok(validateOut(o), JSON.stringify(validateOut.errors));
  }
  assert.ok(n >= 8);
});

test("a capsular picture WITH leg or face weakness keeps the capsule at 0.95 and adds no capped cord alternative (no over-correction)", () => {
  const LEG = ["hip_flexion", "knee_extension", "knee_flexion", "ankle_dorsiflexion"];
  const hemi = run(b03Exam({ id: "hemi", patch: { motor: { groups: { ...arm("R", SETS[0], "3"), ...arm("R", LEG, "3") } }, reflexes: { ...pl("R") } } }, "conf"));
  assert.equal(hemi.hypotheses[0].rule_ids[0], "LOC-SUB-001"); assert.ok(hemi.hypotheses[0].confidence >= 0.8); assert.equal(hemi.status, "localized");
  const face = run(b03Exam({ id: "face", patch: { motor: { groups: arm("R", SETS[0], "2") }, reflexes: { ...pl("R") }, cranial_nerves: { VII: { lower_face: { R: "weak", L: "normal" }, forehead: { R: "normal", L: "normal" } } } } }, "conf"));
  assert.ok(!rule(face, "LOC-SC-010"), "lower-face weakness is central: no cervical hemicord"); assert.equal(face.hypotheses[0].rule_ids[0], "LOC-SUB-001"); assert.ok(face.hypotheses[0].confidence >= 0.8); assert.equal(face.status, "localized");
});

test("property: a TIE (c1 − c2 < 0.10, or c1 < 0.5 with different levels and a real competitor) is low_confidence, the headline names the tied hypotheses («A o B» + headline.alternatives), most_likely is null; no tie → no alternatives (fixtures, b03 × 2, shortcuts)", () => {
  const NAMES = readdirSync(`${ROOT}test/ui-shortcuts`).filter((f) => f.endsWith(".input.json")).map((f) => f.replace(".input.json", ""));
  const FIX = readdirSync(`${ROOT}fixtures`).filter((f) => f.endsWith(".input.json")).map((f) => f.replace(".input.json", ""));
  const outs = [...FIX.map((n) => run(load(`fixtures/${n}.input.json`))), ...CASES_B03.flatMap((c) => (["min", "conf"] as const).map((v) => run(b03Exam(c, v)))), ...NAMES.map((n) => run(load(`test/ui-shortcuts/${n}.input.json`)))];
  let ties = 0, singles = 0;
  for (const o of outs) {
    const hs = o.hypotheses.filter((h: any) => !h.coarse);
    if (!["localized", "approximate"].includes(o.headline.view) || hs.length < 2) { if (hs.length < 2 || o.headline.view !== "approximate") assert.equal(o.headline.alternatives, undefined, o.exam_id + " " + o.headline.view); singles++; continue; }
    const d = hs[0].confidence - hs[1].confidence;
    const tie = d < 0.10 || (hs[0].confidence < 0.5 && hs[0].level !== hs[1].level && hs[0].confidence < 2 * hs[1].confidence);
    if (tie) {
      ties++; assert.equal(o.status, "low_confidence", o.exam_id); assert.equal(o.summary.most_likely, null, o.exam_id);
      assert.ok(o.headline.alternatives.length >= 2 && o.headline.alternatives.length <= 3, o.exam_id); assert.match(o.headline.label, / o /);
      for (const l of o.headline.alternatives as string[]) assert.ok(o.headline.label.toLowerCase().includes(l.toLowerCase()), `${o.exam_id}: «${o.headline.label}» vs «${l}»`);
      assert.ok(!o.highlight.regions.some((r: any) => r.role === "lesion" && o.headline.alternatives.length > 1 && hs.slice(0, 2).some((h: any) => h.id === r.hypothesis)), o.exam_id + ": tied → candidates");
    } else { singles++; assert.equal(o.headline.alternatives, undefined, o.exam_id); }
  }
  assert.ok(ties >= 1 && singles >= 40, `ties ${ties} singles ${singles}`);
});
test("the Brown-Séquard motor-only headline is «Corteza frontal medial izquierda o hemimédula derecha …» (es) / «… or …» (en)", () => {
  const e = load("test/ui-shortcuts/brown_sequard_R_motor_only.input.json");
  const es = run(e); assert.match(es.headline.label, /^Corteza frontal medial izquierda o hemimédula derecha/);
  const en = run({ ...e, meta: { ...e.meta, locale: "en" } }); assert.match(en.headline.label, / or /); assert.equal(en.headline.alternatives.length, 2);
});
