// Time-dependent findings (ALG-F-09 d) and several dated exams (localizeSeries). Series goldens: fixtures/series/.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { localize, localizeSeries, isMoment, daysBetween, elapsed } from "../src/index.ts";
import { TIME_CAP } from "../src/temporal.ts";
import { REGISTRY, ROOT, load, clinical, goldenOf, validateExam, validateOut, errs } from "./helpers.ts";

const opt = { registry: REGISTRY };
const warn = (o: any, code: string) => o.warnings.find((w: any) => w.code === code);
const fx = (n: string) => load(`fixtures/${n}.input.json`);
const series = (n: string) => load(`fixtures/series/${n}.series.json`);
const change = (o: any, p: string, i = 1) => o.evolution.changes.find((c: any) => c.pointer === p && c.index === i);
const edit = (e: any, f: (x: any) => void) => { const c = structuredClone(e); f(c); return c; };

// ---------------------------------------------------------------- one exam: TIME_DEPENDENT
test("flaccid cord and flaccid stroke: structured notice, never above the cap", () => {
  for (const n of ["asa_infarct_day0_flaccid", "stroke_acute_flaccid_right"]) {
    const o = localize(fx(n), opt), w = warn(o, "TIME_DEPENDENT");
    assert.ok(w, n);
    assert.equal(w.time.reading, "acute_central");
    assert.deepEqual(w.time.reassess_days, [7, 14]);
    assert.ok(w.pointers.length && w.time.would_change && w.time.reexamine.some((p: string) => p.startsWith("/reflexes/plantar/")));
    assert.equal(w.time.days_since_onset, undefined, "no time is presumed");
    assert.ok(o.hypotheses[0].confidence <= TIME_CAP);
    for (const s of o.summary.ladder) if (s.scope === "structure") assert.ok(s.probability <= TIME_CAP);
    assert.ok(!warn(o, "ACUTE_PHASE_UMN_MAY_BE_FLACCID"), "one notice, not two");
  }
});
test("cauda equina with a symmetric flaccid paraparesis: the notice also comes out, reading = lower motor neuron", () => {
  const o = localize(fx("cauda_equina_symmetric_central_disc"), opt);
  assert.equal(o.hypotheses[0].rule_ids[0], "LOC-CE-001");
  assert.equal(warn(o, "TIME_DEPENDENT").time.reading, "lower_motor_neuron");
  assert.equal(o.hypotheses[0].confidence, 0.95, "saddle anaesthesia is root evidence: notice without a cap");
});
test("cauda equina without saddle anaesthesia rests on the flaccidity: capped while a cord in shock is possible, not later", () => {
  const e = edit(fx("cauda_equina_symmetric_central_disc"), (x) => { delete x.sensory; });
  const o = localize(e, opt);
  assert.equal(o.hypotheses[0].rule_ids[0], "LOC-CE-001");
  assert.ok(warn(o, "TIME_DEPENDENT"));
  for (const s of o.summary.ladder) assert.ok(s.probability <= TIME_CAP, s.label);
  const late = localizeSeries({ onset: "2026-01-01", exams: [{ at: "2026-06-01", exam: e }] }, opt).out;
  assert.ok(late.hypotheses[0].confidence > o.hypotheses[0].confidence, `${late.hypotheses[0].confidence} vs ${o.hypotheses[0].confidence}`);
});
test("no notice once pyramidal signs are there, nor for a peripheral lesion", () => {
  for (const n of ["asa_infarct_day7_spastic", "left_mca", "common_peroneal_left", "guillain_barre", "diabetic_polyneuropathy", "conus_medullaris"])
    assert.ok(!warn(localize(fx(n), opt), "TIME_DEPENDENT"), n);
});
test("a cervical cord lesion with flaccid arms and spastic legs is not time-dependent (anterior horns at the level)", () => {
  const e = edit(fx("asa_infarct_day7_spastic"), (x) => { x.motor.groups.elbow_flexion = { L: "3", R: "3" }; x.motor.tone.upper_limb = { L: "reduced", R: "reduced" }; });
  assert.ok(!warn(localize(e, opt), "TIME_DEPENDENT"));
});

// ---------------------------------------------------------------- known time since onset
test("within the window the notice says how long; past 12 weeks shock no longer explains it", () => {
  const cord = fx("asa_infarct_day0_flaccid"), cauda = fx("cauda_equina_symmetric_central_disc");
  const at = (exam: any, last: string) => localizeSeries({ onset: "2026-01-01", exams: [{ at: last, exam }] }, opt).out;
  assert.equal(warn(at(cord, "2026-01-04"), "TIME_DEPENDENT").time.days_since_onset, 3);
  const late = at(cord, "2026-06-01");
  assert.ok(!warn(late, "TIME_DEPENDENT") && warn(late, "FLACCID_PERSISTS").pointers.length);
  const lateCauda = at(cauda, "2026-06-01");
  assert.ok(!warn(lateCauda, "TIME_DEPENDENT") && !warn(lateCauda, "FLACCID_PERSISTS"));
  assert.equal(lateCauda.hypotheses[0].confidence, 0.95);
});

// ---------------------------------------------------------------- series goldens
const EXPECTED: Record<string, { top: string; course: string; codes: string[]; flags: string[] }> = {
  cord_shock_to_spastic: { top: "LOC-SC-001", course: "improving", codes: ["SPINAL_SHOCK_END"], flags: [] },
  left_frontal_progressive: { top: "LOC-CTX-001", course: "progressive", codes: [], flags: ["STRENGTH_LE_3", "NEW_BABINSKI", "NEW_APHASIA"] },
  stroke_aphasia_recovered: { top: "LOC-CTX-001", course: "improving", codes: ["FLACCID_PHASE_END"], flags: [] },
};
const NAMES = readdirSync(`${ROOT}fixtures/series`).filter((f) => f.endsWith(".series.json")).map((f) => f.replace(".series.json", "")).sort();
test("every series fixture has a reviewed expectation", () => assert.deepEqual(NAMES, Object.keys(EXPECTED).sort()));
for (const n of NAMES) test(`series ${n}`, () => {
  const s = series(n), { exam, out }: { exam: any; out: any } = localizeSeries(s, opt), x = EXPECTED[n];
  for (const e of s.exams) assert.ok(validateExam(e.exam), errs(validateExam));
  assert.ok(validateExam(exam), errs(validateExam));
  assert.ok(validateOut({ ...out }), errs(validateOut));
  assert.deepEqual(clinical(out), goldenOf(`series/${n}`), "if intended: npm run regen-expected");
  assert.deepEqual(localizeSeries(s, opt).out, out, "deterministic");
  assert.equal(out.hypotheses[0].rule_ids[0], x.top);
  assert.equal(out.evolution.course, x.course);
  assert.deepEqual([...new Set(out.evolution.changes.map((c: any) => c.code).filter(Boolean))], x.codes);
  assert.deepEqual(out.evolution.flags.map((f: any) => f.code), x.flags);
});

// ---------------------------------------------------------------- behaviour
test("the end of spinal shock is expected, not a worsening, and settles the localization", () => {
  const s = series("cord_shock_to_spastic");
  const first = localizeSeries({ ...s, exams: s.exams.slice(0, 1) }, opt).out, both = localizeSeries(s, opt).out;
  assert.ok(first.hypotheses[0].confidence < both.hypotheses[0].confidence);
  assert.ok(!warn(both, "TIME_DEPENDENT"));
  for (const p of ["/motor/tone/lower_limb/R", "/reflexes/deep_tendon/patellar/R", "/reflexes/plantar/R"]) assert.equal(change(both, p).direction, "expected", p);
  assert.equal(change(both, "/motor/groups/hip_flexion/R").direction, "better");
  assert.ok(!both.evolution.changes.some((c: any) => c.direction === "worse"));
  assert.match(both.evolution.text, /fin esperable del shock medular/);
});
test("the same change without a previous flaccid phase is a new pyramidal sign: worse", () => {
  const s = series("cord_shock_to_spastic");
  const calm = edit(s, (x) => { const e = x.exams[0].exam; e.motor.tone.lower_limb = { L: "normal", R: "normal" }; e.reflexes.deep_tendon.patellar = e.reflexes.deep_tendon.achilles = { L: "2+", R: "2+" }; e.reflexes.plantar = { L: { response: "flexor" }, R: { response: "flexor" } }; });
  const o = localizeSeries(calm, opt).out;
  assert.equal(change(o, "/reflexes/plantar/R").direction, "worse");
  assert.ok(o.evolution.flags.some((f: any) => f.code === "NEW_BABINSKI"));
});
test("spasticity appearing long after a flaccid exam outside the shock window is not called expected", () => {
  const s = edit(series("cord_shock_to_spastic"), (x) => { x.onset = "2025-06"; });
  assert.notEqual(change(localizeSeries(s, opt).out, "/reflexes/plantar/R").direction, "expected");
});
test("a sign that recovered still localizes and is declared as carried; tone and reflexes use the latest value", () => {
  const { exam, out } = localizeSeries(series("stroke_aphasia_recovered"), opt);
  assert.equal(exam.mental_status.language.aphasia_type, "broca");
  assert.equal(exam.motor.tone.upper_limb.R, "spastic");
  assert.equal(exam.motor.groups.elbow_flexion.R, "3", "still abnormal: the latest value");
  assert.ok(out.evolution.carried.some((c: any) => c.pointer === "/mental_status/language/aphasia_type" && c.index === 0));
  assert.match(out.evolution.text, /exploraciones anteriores: afasia/);
});
test("form defaults are not explored: they never count as «normal before» nor erase a finding", () => {
  const s = edit(series("left_frontal_progressive"), (x) => { x.exams.shift(); const e = x.exams[0].exam; e.meta.provenance = { ...e.meta.provenance, "/mental_status": "default" }; });
  const o = localizeSeries(s, opt).out;
  assert.equal(change(o, "/mental_status/language/aphasia_type").direction, "first");
  assert.equal(change(o, "/mental_status/language/aphasia_type").from, null);
  assert.ok(!o.evolution.flags.some((f: any) => f.code === "NEW_APHASIA"));
  assert.doesNotMatch(o.evolution.text, /aparición de[^.]*afasia/);
});
test("sensory level: the most rostral one, also when the convention changes between exams", () => {
  const s = edit(series("cord_shock_to_spastic"), (x) => { const e = x.exams[1].exam.sensory; e.level = { pain_temp: { L: "T10", R: "T10" }, light_touch: { L: "T10", R: "T10" } }; e.level_convention = "first_abnormal"; });
  const { exam } = localizeSeries(s, opt);
  assert.equal(exam.sensory.level_convention, "first_abnormal");
  assert.equal(exam.sensory.level.pain_temp.R, "T7"); // last normal T6 = first abnormal T7
});
test("late lower motor neuron signs: atrophy weeks after the weakness is expected", () => {
  const a = fx("ulnar_elbow_left"); delete a.motor.atrophy; delete a.motor.fasciculations;
  a.motor.atrophy = { finger_abduction: { L: "absent" } };
  const b = edit(a, (x) => { x.motor.atrophy.finger_abduction.L = "present"; });
  const run = (d: string) => localizeSeries({ exams: [{ at: "2026-02-01", exam: a }, { at: d, exam: b }] }, opt).out;
  assert.equal(change(run("2026-03-10"), "/motor/atrophy/finger_abduction/L").code, "LATE_LMN_SIGN");
  assert.equal(change(run("2026-02-03"), "/motor/atrophy/finger_abduction/L").direction, "worse");
});
test("Guillain-Barré: reflexes lost some days after the weakness are expected", () => {
  const late = edit(fx("guillain_barre_early_reflexes_kept"), (x) => { for (const r of Object.keys(x.reflexes.deep_tendon)) x.reflexes.deep_tendon[r] = { L: "0", R: "0" }; });
  const o = localizeSeries({ exams: [{ at: "2026-02-01", exam: fx("guillain_barre_early_reflexes_kept") }, { at: "2026-02-06", exam: late }] }, opt).out;
  assert.equal(o.hypotheses[0].rule_ids[0], "LOC-PNP-002");
  assert.equal(change(o, "/reflexes/deep_tendon/patellar/R").code, "LATE_AREFLEXIA");
});
test("one exam: same localization as localize(), course «single», no text", () => {
  for (const n of ["left_mca", "wallenberg_right", "cauda_equina"]) {
    const { evolution, ...out } = localizeSeries({ exams: [{ at: "2026-02-01", exam: fx(n) }] }, opt).out;
    assert.deepEqual(out.hypotheses, localize(fx(n), opt).hypotheses, n);
    assert.equal(evolution.course, "single"); assert.equal(evolution.text, "");
  }
});
test("repeating the same exam changes nothing: stable", () => {
  const e = fx("left_mca"), o = localizeSeries({ exams: [{ at: "2026-02-01", exam: e }, { at: "2026-03-01", exam: e }] }, opt).out;
  assert.deepEqual(o.evolution.changes, []); assert.equal(o.evolution.course, "stable");
  assert.deepEqual(o.hypotheses, localize(e, opt).hypotheses);
});
test("exams are ordered by date; the input is not modified", () => {
  const s = series("left_frontal_progressive"), rev = { ...s, exams: [...s.exams].reverse() }, copy = structuredClone(rev);
  assert.deepEqual(localizeSeries(rev, opt).out, localizeSeries(s, opt).out);
  assert.deepEqual(rev, copy);
});

// ---------------------------------------------------------------- dates
test("dates: precision, elapsed time and invalid values", () => {
  for (const m of ["2026-01", "2026-01-31", "2026-03-14T08:00"]) assert.ok(isMoment(m), m);
  for (const m of ["2026", "2026-13", "2026-02-31", "2026-1-1", "", null]) assert.ok(!isMoment(m), String(m));
  assert.equal(daysBetween("2026-03-14T02:00", "2026-03-14T08:00"), 0.25);
  assert.equal(daysBetween("2026-03-14T02:00", "2026-03-19"), 5);
  assert.deepEqual(elapsed("2025-12", "2026-06-12"), { n: 6, unit: "month" });
  assert.deepEqual(elapsed("2026-03-14T02:00", "2026-03-14T08:00"), { n: 6, unit: "hour" });
  assert.deepEqual(elapsed("2026-01-31", "2026-02-28"), { n: 4, unit: "week" });
  assert.deepEqual(elapsed("2024-01-01", "2026-06-01"), { n: 2, unit: "year" });
  assert.throws(() => localizeSeries({ exams: [] })); assert.throws(() => localizeSeries({ exams: [{ at: "ayer", exam: {} }] }));
});
