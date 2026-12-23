// Review of PR #33: each test reproduces one finding of the consolidated review (engine part).
import { test } from "node:test";
import assert from "node:assert/strict";
import { localize, localizeSeries } from "../src/index.ts";
import { TIME_CAP } from "../src/temporal.ts";
import { severity } from "../src/series.ts";
import { REGISTRY, load } from "./helpers.ts";

const opt = { registry: REGISTRY };
const fx = (n: string) => load(`fixtures/${n}.input.json`);
const series = (n: string) => load(`fixtures/series/${n}.series.json`);
const edit = (e: any, f: (x: any) => void) => { const c = structuredClone(e); f(c); return c; };
const warn = (o: any, code: string) => o.warnings.find((w: any) => w.code === code);
const at = (o: any, p: string, i: number) => o.evolution.changes.find((c: any) => c.pointer === p && c.index === i);
const run = (s: any): any => localizeSeries(s, opt).out;
const conf = (o: any, id: string) => o.hypotheses.find((h: any) => h.rule_ids[0] === id)?.confidence;
const LEG = ["hip_flexion", "knee_extension", "knee_flexion", "ankle_dorsiflexion", "ankle_plantarflexion"];
const flaccidLeg = (x: any, s: string) => { for (const g of LEG) x.motor.groups[g] = { ...x.motor.groups[g], [s]: "1" }; x.motor.tone.lower_limb = { ...x.motor.tone.lower_limb, [s]: "reduced" };
  for (const r of ["patellar", "achilles"]) x.reflexes.deep_tendon[r] = { ...x.reflexes.deep_tendon[r], [s]: "0" }; };

test("1 · flaccidity is timed from the first exam where that limb was flaccid, not from the global onset", () => {
  const acute = fx("stroke_acute_flaccid_right");
  const before = edit(acute, (x) => { for (const g of Object.keys(x.motor.groups)) x.motor.groups[g] = { L: "5", R: "5" }; x.motor.tone = { upper_limb: { L: "normal", R: "normal" }, lower_limb: { L: "normal", R: "normal" } };
    for (const r of Object.keys(x.reflexes.deep_tendon)) x.reflexes.deep_tendon[r] = { L: "2+", R: "2+" }; x.reflexes.plantar.R = { response: "flexor" }; x.cranial_nerves.VII.lower_face.R = "normal"; });
  const o = run({ onset: "2026-01-01", exams: [{ at: "2026-01-02", exam: before }, { at: "2026-04-05", exam: acute }] });
  assert.ok(warn(o, "TIME_DEPENDENT") && !warn(o, "FLACCID_PERSISTS"));
  // flaccid already on the first exam: since onset
  assert.ok(warn(run({ onset: "2026-01-01", exams: [{ at: "2026-01-02", exam: acute }, { at: "2026-04-05", exam: acute }] }), "FLACCID_PERSISTS"));
});
test("2 · a flaccid leg on the side the leading lesion does not affect neither caps it nor raises the notice", () => {
  const e = edit(fx("left_mca"), (x) => { x.motor.tone = { ...x.motor.tone, lower_limb: { ...(x.motor.tone?.lower_limb ?? {}) } }; flaccidLeg(x, "L"); });
  const o = localize(e, opt);
  const w = warn(o, "TIME_DEPENDENT");
  assert.ok(!w || !w.pointers.some((p: string) => p.endsWith("/L")), JSON.stringify(w?.pointers));
});
test("3 · three exams, flaccid → normal → spastic: the third is expected, no «new Babinski», not mixed", () => {
  const s = series("cord_shock_to_spastic"), [a, b] = s.exams.map((e: any) => e.exam);
  const mid = edit(a, (x) => { x.motor.tone.lower_limb = { L: "normal", R: "normal" }; x.reflexes.deep_tendon.patellar = x.reflexes.deep_tendon.achilles = { L: "2+", R: "2+" }; x.reflexes.plantar = { L: { response: "flexor" }, R: { response: "flexor" } }; });
  const o = run({ onset: s.onset, exams: [{ at: "2026-03-14T08:00", exam: a }, { at: "2026-03-20", exam: mid }, { at: "2026-04-04", exam: b }] });
  for (const p of ["/motor/tone/lower_limb/R", "/reflexes/deep_tendon/patellar/R", "/reflexes/plantar/R"]) assert.equal(at(o, p, 2).direction, "expected", p);
  assert.deepEqual(o.evolution.flags, []);
  assert.equal(o.evolution.course, "improving");
});
test("3 · the pyramidal signs must be on the same side: a Babinski on the right does not make the left change expected", () => {
  const s = series("cord_shock_to_spastic");
  const o = run(edit(s, (x) => { const e = x.exams[1].exam; e.motor.tone.lower_limb.L = "normal"; e.reflexes.deep_tendon.patellar.L = e.reflexes.deep_tendon.achilles.L = "2+"; e.reflexes.plantar.L = { response: "flexor" }; delete e.reflexes.clonus; }));
  assert.equal(at(o, "/motor/tone/lower_limb/R", 1).direction, "expected");
  assert.equal(at(o, "/motor/tone/lower_limb/L", 1).direction, "better");
});
test("4 · acute flaccid proportional hemiplegia with aphasia keeps the perisylvian cortex in the differential", () => {
  for (const o of [localize(fx("stroke_acute_flaccid_right"), opt), run(edit(series("stroke_aphasia_recovered"), (x) => { x.exams.length = 1; }))])
    assert.ok(conf(o, "LOC-CTX-001") >= 0.2, JSON.stringify(o.hypotheses.map((h: any) => [h.rule_ids[0], h.confidence])));
});
test("5 · muscle atrophy is expected from 3 weeks, optic atrophy has its own code from 4 weeks, fasciculations are not called atrophy", () => {
  const base = fx("ulnar_elbow_left"); delete base.motor.atrophy; delete base.motor.fasciculations;
  const pair = (kind: string, d: string) => { const a = edit(base, (x) => { x.motor[kind] = { finger_abduction: { L: "absent" } }; }), b = edit(a, (x) => { x.motor[kind].finger_abduction.L = "present"; });
    return run({ exams: [{ at: "2026-02-01", exam: a }, { at: d, exam: b }] }); };
  assert.equal(at(pair("atrophy", "2026-02-12"), "/motor/atrophy/finger_abduction/L", 1).direction, "worse");
  assert.equal(at(pair("atrophy", "2026-02-25"), "/motor/atrophy/finger_abduction/L", 1).code, "LATE_LMN_SIGN");
  assert.doesNotMatch(pair("fasciculations", "2026-02-25").evolution.text, /La atrofia tarda/);
  const eye = (acuity: string, fundus: string) => edit(fx("left_mca"), (x) => { x.cranial_nerves.II = { ...x.cranial_nerves.II, acuity: { R: acuity, L: "normal" }, fundus: { R: fundus, L: "normal" } }; });
  const optic = (d: string) => at(run({ exams: [{ at: "2026-02-01", exam: eye("reduced", "normal") }, { at: d, exam: eye("reduced", "optic_atrophy") }] }), "/cranial_nerves/II/fundus/R", 1);
  assert.equal(optic("2026-02-15").direction, "worse");
  assert.deepEqual([optic("2026-03-05").direction, optic("2026-03-05").code], ["expected", "LATE_OPTIC_ATROPHY"]);
});

test("sensory level: the same level written with the other convention is not a change; C1 first abnormal survives", () => {
  const e = series("cord_shock_to_spastic").exams[1].exam;
  const other = edit(e, (x) => { x.sensory.level = { pain_temp: { L: "T7", R: "T7" }, light_touch: { L: "T7", R: "T7" } }; x.sensory.level_convention = "first_abnormal"; });
  const o = run({ exams: [{ at: "2026-02-01", exam: e }, { at: "2026-02-10", exam: other }] });
  assert.deepEqual(o.evolution.changes, []);
  const c1 = edit(other, (x) => { x.sensory.level.pain_temp = { L: "C1", R: "C1" }; });
  const { exam } = localizeSeries({ exams: [{ at: "2026-02-01", exam: c1 }, { at: "2026-02-10", exam: e }] }, opt);
  assert.equal(exam.sensory.level_convention, "first_abnormal");
  assert.equal(exam.sensory.level.pain_temp.R, "C1"); assert.equal(exam.sensory.level.light_touch.R, "T7");
});
test("dates: onset after an exam is rejected; mixed precision has one order whatever the input order", () => {
  const [a, b] = series("left_frontal_progressive").exams.map((e: any) => e.exam);
  assert.throws(() => run({ onset: "2026-03", exams: [{ at: "2026-02-01", exam: a }] }), /onset/);
  assert.doesNotThrow(() => run({ onset: "2026-02", exams: [{ at: "2026-02-10", exam: a }] }));
  const x = { at: "2026-02", exam: a }, y = { at: "2026-02-01", exam: b };
  assert.equal(run({ exams: [x, y] }).evolution.course, "progressive"); assert.equal(run({ exams: [y, x] }).evolution.course, "progressive");
});
test("graded scales: Ashworth 1 → 1+, clonus unsustained → sustained, measured acuity and orientation count", () => {
  assert.ok(severity("/motor/ashworth/lower_limb/R", "1+", true) > severity("/motor/ashworth/lower_limb/R", "1", true));
  assert.ok(severity("/cranial_nerves/II/acuity_measured/R", 0.1, true) > severity("/cranial_nerves/II/acuity_measured/R", "20/40", true));
  assert.ok(severity("/mental_status/orientation/count", 1, true) > severity("/mental_status/orientation/count", 3, true));
  const s = edit(series("cord_shock_to_spastic"), (x) => { const [p, q] = x.exams.map((e: any) => e.exam); p.motor.ashworth = { lower_limb: { L: "1", R: "1" } }; q.motor.ashworth = { lower_limb: { L: "1+", R: "1+" } };
    p.reflexes.clonus = { ankle: { L: { state: "unsustained" }, R: { state: "unsustained" } } }; });
  const o = run(s);
  assert.equal(at(o, "/motor/ashworth/lower_limb/R", 1).direction, "expected");
  assert.equal(at(o, "/reflexes/clonus/ankle/R", 1).direction, "expected");
});
test("ladder: with a capped reading no rung claims more than the cap, also when the leader was already below it", () => {
  const o = localize(fx("asa_infarct_day0_flaccid"), opt);
  assert.ok(warn(o, "TIME_DEPENDENT"));
  for (const s of o.summary.ladder) assert.ok(s.probability <= TIME_CAP, `${s.scope} ${s.probability}`);
});
test("Guillain-Barré: 1+ → 0 is also an expected late loss", () => {
  const set = (v: string) => edit(fx("guillain_barre_early_reflexes_kept"), (x) => { for (const r of Object.keys(x.reflexes.deep_tendon)) x.reflexes.deep_tendon[r] = { L: v, R: v }; });
  assert.equal(at(run({ exams: [{ at: "2026-02-01", exam: set("1+") }, { at: "2026-02-06", exam: set("0") }] }), "/reflexes/deep_tendon/patellar/R", 1).code, "LATE_AREFLEXIA");
});
test("Babinski that comes back is not «new» again", () => {
  const e = series("left_frontal_progressive").exams[1].exam, p = (r: string) => edit(e, (x) => { x.reflexes.plantar.R = { response: r }; });
  const o = run({ exams: ["flexor", "extensor", "flexor", "extensor"].map((r, i) => ({ at: `2026-0${i + 1}-01`, exam: p(r) })) });
  assert.deepEqual(o.evolution.flags.filter((f: any) => f.code === "NEW_BABINSKI").map((f: any) => f.index), [1]);
});
test("FLACCID_PERSISTS without an onset counts from the exam where it was seen, and says so", () => {
  const e = fx("asa_infarct_day0_flaccid");
  const o = run({ exams: [{ at: "2026-01-01", exam: e }, { at: "2026-06-01", exam: e }] });
  assert.match(warn(o, "FLACCID_PERSISTS").text, /desde la primera exploración/); assert.doesNotMatch(warn(o, "FLACCID_PERSISTS").text, /inicio/);
});
test("an unequivocal central sign (acute flaccid Weber) keeps its confidence: notice without a cap", () => {
  const e = edit(fx("weber_left"), (x) => { x.motor.tone = { upper_limb: { R: "reduced", L: "normal" }, lower_limb: { R: "reduced", L: "normal" } }; for (const r of Object.keys(x.reflexes.deep_tendon)) x.reflexes.deep_tendon[r].R = "0"; x.reflexes.plantar = { R: { response: "mute" }, L: { response: "flexor" } }; delete x.reflexes.clonus; });
  const o = localize(e, opt);
  assert.equal(o.hypotheses[0].rule_ids[0], "LOC-BS-011"); assert.ok(o.hypotheses[0].confidence > TIME_CAP, String(o.hypotheses[0].confidence)); assert.ok(warn(o, "TIME_DEPENDENT"));
});
