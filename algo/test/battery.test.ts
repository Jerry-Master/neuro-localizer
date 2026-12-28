// 0.2.2 safety net: any exam with ≥1 abnormal finding returns ≥1 ranked hypothesis; zero abnormal → insufficient + what to examine.
import { test } from "node:test";
import assert from "node:assert/strict";
import { localize } from "../src/index.ts";
import { REGISTRY, validateExam, validateOut, errs, atlasIds, atlasIdExists, load } from "./helpers.ts";
import { oneSigns, twoSigns, exam, meta, sharded, type Sign } from "./battery.ts";
import { SWEEP } from "./tier.ts";

const TECH = [/\b(NRM|DRV|LOC|RNK|DSC)-[A-Z0-9]/, /\bh\d+\b/, /\bfit\b/i, /SIGN\.[A-Z]/, /\{[A-Za-z_]+\}/, /undefined/];
const texts = (o: any): string[] => [...o.reasoning_chain.map((s: any) => s.text), ...o.hypotheses.map((h: any) => h.structure.label),
  ...(o.warnings ?? []).map((w: any) => w.text), ...(o.suggested_exams ?? []).map((s: any) => s.reason)];
const stats = { exams: 0, invalidInput: 0, coarseOnly: 0, levels: new Map<string, number>() };
const check = (signs: Sign[], id: string, det: boolean) => {
  const e = exam(id, signs);
  if (!(validateExam as any)(e)) { stats.invalidInput++; assert.fail(`invalid input ${id} ${JSON.stringify(signs)} ${errs(validateExam)}`); }
  const o: any = localize(e, { registry: REGISTRY });
  stats.exams++;
  const tag = `${id} ${signs.map((s) => `${s.ptr}=${JSON.stringify(s.value)}`).join(" + ")}`;
  assert.ok((validateOut as any)(o), `${tag} ${errs(validateOut)}`);
  assert.ok(o.hypotheses.length >= 1, `${tag}: empty`);
  assert.ok(!["insufficient_data", "no_rule_matched"].includes(o.status), `${tag}: ${o.status}`);
  assert.ok(o.hypotheses.every((h: any) => ["most", "also", "less"].includes(h.compatibility)), tag);
  for (const a of atlasIds(o)) assert.ok(atlasIdExists(a), `${tag}: atlas ${a}`);
  for (const t of texts(o)) for (const re of TECH) assert.ok(!re.test(t), `${tag}: ${re} in «${t}»`);
  if (det) assert.equal(JSON.stringify(localize(e, { registry: REGISTRY })), JSON.stringify(o), `${tag}: not deterministic`);
  if (o.hypotheses.every((h: any) => h.specificity === "coarse")) stats.coarseOnly++;
  const lv = o.hypotheses[0].level; stats.levels.set(lv, (stats.levels.get(lv) ?? 0) + 1);
};

const ONE = oneSigns();
const TWO = twoSigns(ONE);
test(`battery: ${ONE.length} single-sign exams`, SWEEP, () => { sharded(ONE).forEach((s, i) => check([s], `one-${i}`, true)); });
test(`battery: ${TWO.length} two-sign exams`, SWEEP, () => { sharded(TWO).forEach((p, i) => check(p, `two-${i}`, i % 10 === 0)); });
test("battery coverage stats", SWEEP, () => {
  assert.ok(ONE.length > 500 && TWO.length > 3000);
  console.log(`[battery] exams=${stats.exams} single=${ONE.length} pairs=${TWO.length} coarse-only top=${stats.coarseOnly} levels=${JSON.stringify(Object.fromEntries(stats.levels))}`);
});

test("zero abnormal findings → insufficient_data + what to examine (EXAMINE_SECTION), schema-valid", () => {
  const e = { schema_version: "0.3.0", meta: meta("normal"), motor: { groups: { hip_flexion: { L: "5", R: "5" } } }, reflexes: { deep_tendon: { patellar: { L: "2+", R: "2+" } } } };
  assert.ok((validateExam as any)(e), errs(validateExam));
  const o: any = localize(e, { registry: REGISTRY });
  assert.ok((validateOut as any)(o), errs(validateOut));
  assert.equal(o.status, "insufficient_data");
  assert.equal(o.hypotheses.length, 0);
  assert.ok(o.warnings.some((w: any) => w.code === "NO_ABNORMAL_FINDINGS"));
  const secs = o.suggested_exams.filter((s: any) => s.code === "EXAMINE_SECTION").map((s: any) => s.pointer);
  assert.ok(secs.includes("/cranial_nerves") && secs.includes("/sensory") && !secs.includes("/motor"), JSON.stringify(secs));
});

// exam 0.2.2: provenance "default" = pre-filled by the form = not examined.
test("provenance 'default': form defaults never discriminate, contradict or make an exam abnormal", () => {
  const base = load("fixtures/common_peroneal_left.input.json");
  delete base.motor.groups.ankle_inversion; delete base.motor.groups.hip_abduction; delete base.motor.groups.knee_flexion;
  delete base.reflexes?.deep_tendon?.achilles;
  const add = (method: string) => {
    const e = structuredClone(base);
    Object.assign(e.motor.groups, { ankle_inversion: { L: "5", R: "5" }, hip_abduction: { L: "5", R: "5" }, knee_flexion: { L: "5", R: "5" } });
    e.reflexes.deep_tendon.achilles = { L: "2+", R: "2+" };
    e.cranial_nerves = { VII: { forehead: { L: "normal", R: "normal" } } };
    for (const p of ["/motor/groups/ankle_inversion", "/motor/groups/hip_abduction", "/motor/groups/knee_flexion", "/reflexes/deep_tendon/achilles", "/cranial_nerves"]) e.meta.provenance[p] = method;
    return e;
  };
  const ref: any = localize(base, { registry: REGISTRY }), dflt: any = localize(add("default"), { registry: REGISTRY }), form: any = localize(add("form"), { registry: REGISTRY });
  assert.ok((validateExam as any)(add("default")), errs(validateExam));
  assert.deepEqual(dflt.hypotheses, ref.hypotheses, "default normals must not change any hypothesis");
  assert.notDeepEqual(form.hypotheses.map((h: any) => h.score), ref.hypotheses.map((h: any) => h.score), "explicit normals do count");
  // all-default exam (even an abnormal-looking default value) → insufficient, and those sections are suggested.
  const allDefault = { schema_version: "0.3.0", meta: { ...meta("dflt"), provenance: { "/motor": "default", "/reflexes": "default" } },
    motor: { groups: { hip_flexion: { L: "5", R: "5" } } }, reflexes: { deep_tendon: { patellar: { L: "3+", R: "2+" } } } };
  const o: any = localize(allDefault, { registry: REGISTRY });
  assert.equal(o.status, "insufficient_data");
  assert.ok(o.suggested_exams.some((s: any) => s.pointer === "/motor" && s.code === "EXAMINE_SECTION"));
});
