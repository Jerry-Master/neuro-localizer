// 0.6.0 (MedBot batch-02, pending): coarse fallback rules no longer over-fire. Reads which rules fire (any ranking).
import { test } from "node:test";
import assert from "node:assert/strict";
import { localize, traceRules } from "../src/index.ts";
import { COARSE_RULES } from "../src/rules-coarse.ts";
import { exam, type Sign } from "./battery.ts";

const fired = (signs: Sign[]) => new Set(traceRules(exam("c", signs), COARSE_RULES).filter((t) => t.fired).map((t) => `${t.rule_id}:${t.side ?? "-"}`));
const s = (ptr: string, value: unknown, family = "x"): Sign => ({ ptr, value, family });
const has = (f: Set<string>, id: string) => [...f].some((x) => x.startsWith(id + ":"));

test("CRS-011: hemibody fires it, stocking/saddle do not; crossed goes to the brainstem rule", () => {
  const hemi = fired([s("/sensory/patterns/hemibody", { side: "R", modalities: ["pain_temp"], value: "hypo" }, "sensory")]);
  assert.ok(hemi.has("LOC-CRS-011:R"));
  const crossed = fired([s("/sensory/patterns/crossed", { side: "R", modalities: ["pain_temp"], value: "hypo" }, "sensory")]);
  assert.ok(crossed.has("LOC-CRS-013:R") && !has(crossed, "LOC-CRS-011"));
  const stocking = fired([s("/sensory/patterns/stocking", { side: "R", modalities: ["pain_temp"], value: "hypo" }, "sensory")]);
  assert.ok(!has(stocking, "LOC-CRS-011"));
});
test("CRS-025: IV palsy keeps the ipsilateral nerve and lists the contralateral nucleus as candidate; CRS-028 no longer fires", () => {
  const f = fired([s("/cranial_nerves/eom/cn4_palsy/R", "present", "cranial")]);
  assert.ok(f.has("LOC-CRS-025:R") && !has(f, "LOC-CRS-028"));
  const rule = COARSE_RULES.find((r) => r.id === "LOC-CRS-025")!;
  assert.ok(rule.hyp.highlight.some((h) => /trochlear_nucleus/.test(h.atlas_id) && h.role === "candidate"));
});
test("CRS-027/060/061/062: INO, gaze palsy (pons + frontal eye field), lateropulsion", () => {
  assert.ok(has(fired([s("/cranial_nerves/eom/ino/R", "present", "cranial")]), "LOC-CRS-027"));
  const g = fired([s("/cranial_nerves/eom/horizontal_gaze_palsy", "R", "cranial")]);
  assert.ok(g.has("LOC-CRS-060:R") && g.has("LOC-CRS-061:R") && !has(g, "LOC-CRS-027"));
  const l = fired([s("/gait/lateropulsion", "R", "gait")]);
  assert.ok(has(l, "LOC-CRS-062") && !has(l, "LOC-CRS-027"));
});
test("CRS-067/068/035: tongue deviation without atrophy is supranuclear first; atrophy goes to the nerve", () => {
  const d = fired([s("/cranial_nerves/XII/deviation", "R", "cranial")]);
  assert.ok(d.has("LOC-CRS-067:R") && d.has("LOC-CRS-068:R") && !has(d, "LOC-CRS-035"));
  const a = fired([s("/cranial_nerves/XII/atrophy/R", "present", "cranial")]);
  assert.ok(a.has("LOC-CRS-035:R"));
});
test("CRS-052/053: fatigability goes to the NMJ, meningeal signs warn and do not localize", () => {
  const f = fired([s("/fatigability/ocular", "present", "fatigability")]);
  assert.ok(has(f, "LOC-CRS-052") && !has(f, "LOC-CRS-051"));
  const out = localize(exam("m", [s("/meningeal/neck_stiffness", "present", "meningeal")]));
  assert.ok(out.warnings.some((w: { code: string }) => w.code === "MENINGEAL_SIGNS"));
  assert.ok(has(fired([s("/meningeal/neck_stiffness", "present", "meningeal")]), "LOC-CRS-053"));
});
test("CRS-065/066: dysarthria and brisk jaw jerk get their own non-lateralizing rules; apraxia of speech does not fire 065", () => {
  assert.ok(has(fired([s("/speech/dysarthria", "present", "speech")]), "LOC-CRS-065"));
  assert.ok(!has(fired([s("/speech/apraxia_of_speech", "present", "speech")]), "LOC-CRS-065"));
  assert.ok(has(fired([s("/reflexes/jaw_jerk", "3+", "reflex")]), "LOC-CRS-066"));
});
test("CRS-024/037/038/039 (ALG-B-02: plain mydriasis -> 038 only): pupil and eyelid findings are split by what they can mean", () => {
  const horner = fired([s("/cranial_nerves/pupils/size/R", "miotic", "cranial"), s("/cranial_nerves/eyelids/ptosis/R", "partial", "cranial")]);
  assert.ok(horner.has("LOC-CRS-037:R") && !has(horner, "LOC-CRS-024") && !has(horner, "LOC-CRS-039"));
  const sluggish = fired([s("/cranial_nerves/pupils/light_reaction/R", "sluggish", "cranial")]);
  assert.ok(sluggish.has("LOC-CRS-024:R") && !has(sluggish, "LOC-CRS-038"));
  const miosis = fired([s("/cranial_nerves/pupils/size/R", "miotic", "cranial")]);
  assert.ok(has(miosis, "LOC-CRS-038") && !has(miosis, "LOC-CRS-024"));
  const mydriasis = fired([s("/cranial_nerves/pupils/size/R", "mydriatic", "cranial")]);
  assert.ok(has(mydriasis, "LOC-CRS-038") && !has(mydriasis, "LOC-CRS-024"));
  const blown = fired([s("/cranial_nerves/pupils/size/R", "mydriatic", "cranial"), s("/cranial_nerves/pupils/light_reaction/R", "nonreactive", "cranial")]);
  assert.ok(blown.has("LOC-CRS-024:R") && !has(blown, "LOC-CRS-038"));
  const partial3 = fired([s("/cranial_nerves/pupils/size/R", "mydriatic", "cranial"), s("/cranial_nerves/eyelids/ptosis/R", "partial", "cranial")]);
  assert.ok(partial3.has("LOC-CRS-024:R") && !has(partial3, "LOC-CRS-038"));
  const ptosis = fired([s("/cranial_nerves/eyelids/ptosis/R", "partial", "cranial")]);
  assert.ok(ptosis.has("LOC-CRS-039:R") && !has(ptosis, "LOC-CRS-024"));
});
test("ALG-B-01: jaw jerk 0/1+/2+ is normal (not an unexplained finding); 3+ is abnormal and explained by CRS-066; DTR 1+ stays abnormal", async () => {
  const { normalize } = await import("../src/normalize.ts");
  const ab = (ptr: string, v: string) => normalize(exam("j", [s(ptr, v, "reflex")])).abnormal.some((f) => f.pointer === ptr);
  for (const v of ["0", "1+", "2+"]) assert.equal(ab("/reflexes/jaw_jerk", v), false, `jaw ${v}`);
  for (const v of ["3+", "4+"]) assert.equal(ab("/reflexes/jaw_jerk", v), true, `jaw ${v}`);
  for (const v of ["0", "1+"]) assert.ok(!has(fired([s("/reflexes/jaw_jerk", v, "reflex")]), "LOC-CRS-066"));
  assert.ok(has(fired([s("/reflexes/jaw_jerk", "3+", "reflex")]), "LOC-CRS-066"));
  assert.equal(ab("/reflexes/deep_tendon/biceps/R", "1+"), true);
  assert.equal(ab("/reflexes/deep_tendon/biceps/R", "0"), true);
  for (const v of ["0", "1+"]) assert.equal(localize(exam("j", [s("/reflexes/jaw_jerk", v, "reflex")])).status, localize(exam("j", [])).status);
});

// ALG-F-03 (batch-02 suggestions, ruleset 0.11.0)
test("ALG-F-03 CRS-069: bilateral papilledema is raised ICP, not two optic nerves; one-sided papilledema keeps CRS-021", () => {
  const both = fired([s("/cranial_nerves/II/fundus/L", "papilledema", "cranial"), s("/cranial_nerves/II/fundus/R", "papilledema", "cranial")]);
  assert.ok(has(both, "LOC-CRS-069") && !has(both, "LOC-CRS-021"));
  const one = fired([s("/cranial_nerves/II/fundus/R", "papilledema", "cranial")]);
  assert.ok(one.has("LOC-CRS-021:R") && !has(one, "LOC-CRS-069"));
  const plus = fired([s("/cranial_nerves/II/fundus/L", "papilledema", "cranial"), s("/cranial_nerves/II/fundus/R", "papilledema", "cranial"), s("/cranial_nerves/II/rapd", "R", "cranial")]);
  assert.ok(plus.has("LOC-CRS-021:R") && !plus.has("LOC-CRS-021:L") && has(plus, "LOC-CRS-069"));
});
test("ALG-F-03 CRS-070: negative Rinne points to the ear; sensorineural loss keeps CRS-032", () => {
  const cond = fired([s("/cranial_nerves/VIII/hearing/R", "reduced", "cranial"), s("/cranial_nerves/VIII/rinne/R", "negative", "cranial")]);
  assert.ok(cond.has("LOC-CRS-070:R") && !has(cond, "LOC-CRS-032"));
  const sn = fired([s("/cranial_nerves/VIII/hearing/R", "reduced", "cranial")]);
  assert.ok(sn.has("LOC-CRS-032:R") && !has(sn, "LOC-CRS-070"));
  const vest = fired([s("/cranial_nerves/VIII/head_impulse/R", "abnormal", "cranial"), s("/cranial_nerves/VIII/rinne/R", "negative", "cranial")]);
  assert.ok(vest.has("LOC-CRS-032:R") && vest.has("LOC-CRS-070:R"));
});
test("ALG-F-03 CRS-071: isolated reduced gag is IX–X at prior −0.6; weak palate keeps CRS-033", () => {
  const gag = fired([s("/cranial_nerves/IX_X/gag/R", "reduced", "cranial")]);
  assert.ok(gag.has("LOC-CRS-071:R") && !has(gag, "LOC-CRS-033"));
  assert.equal(COARSE_RULES.find((r) => r.id === "LOC-CRS-071")!.hyp.prior, -0.6);
  const pal = fired([s("/cranial_nerves/IX_X/palate_elevation/R", "weak", "cranial"), s("/cranial_nerves/IX_X/gag/R", "reduced", "cranial")]);
  assert.ok(pal.has("LOC-CRS-033:R") && !has(pal, "LOC-CRS-071"));
});
test("ALG-F-03 CRS-050: same-side weakness < 4 blocks the cerebellar fallback; 4/5 does not", () => {
  const coord = s("/coordination/finger_nose/R", "dysmetria", "coordination");
  assert.ok(fired([coord]).has("LOC-CRS-050:R"));
  assert.ok(!has(fired([coord, s("/motor/groups/elbow_flexion/R", "3", "motor")]), "LOC-CRS-050"));
  assert.ok(fired([coord, s("/motor/groups/elbow_flexion/R", "4", "motor")]).has("LOC-CRS-050:R"));
  assert.ok(fired([coord, s("/motor/groups/elbow_flexion/L", "3", "motor")]).has("LOC-CRS-050:R"));
});
test("ALG-F-03 CRS-044: executive dysfunction fallback prior is −0.3", () => {
  assert.equal(COARSE_RULES.find((r) => r.id === "LOC-CRS-044")!.hyp.prior, -0.3);
});
