// 0.19.0 (ALG-F-07): every field under /signs reaches the engine: a rule, a discriminator or a notice reads it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { localize } from "../src/index.ts";
import { signAbnormal } from "../src/signs-data.ts";
import { REGISTRY, validateExam, errs } from "./helpers.ts";
import { oneSigns, exam } from "./battery.ts";
import { SWEEP } from "./tier.ts";

const run = (signs: [string, unknown][]) => {
  const e = exam("signs", signs.map(([ptr, value]) => ({ ptr, value })) as any);
  assert.ok((validateExam as any)(e), errs(validateExam));
  return localize(e, { registry: REGISTRY }) as any;
};
const codes = (o: any) => o.warnings.map((w: any) => w.code);
const top = (o: any) => o.hypotheses[0];
const R = "present";

test("every abnormal value of every /signs field is explained by the leading possibility", () => {
  const all = oneSigns().filter((s) => s.ptr.startsWith("/signs/") && signAbnormal(s.ptr, s.value));
  assert.ok(all.length > 60, String(all.length));
  for (const s of all) assert.ok(top(run([[s.ptr, s.value]])).explains.includes(s.ptr), `${s.ptr}=${s.value}`);
});

test("context localizes nothing and opens its notice", () => {
  for (const [p, v, code] of [["pain/headache", "thunderclap", "THUNDERCLAP_HEADACHE"], ["pain/headache", "progressive", "PROGRESSIVE_HEADACHE"], ["pain/headache", "episodic", "PAIN_WITHOUT_DEFICIT"],
    ["pain/back", R, "PAIN_WITHOUT_DEFICIT"], ["pain/neck", R, "PAIN_WITHOUT_DEFICIT"], ["cognition/mood", "low", "MOOD_AND_COGNITION"], ["response/comprehension", "simple", "LIMITED_COOPERATION"]]) {
    const o = run([[`/signs/${p}`, v]]);
    assert.equal(o.hypotheses.length, 0, p); assert.ok(codes(o).includes(code), `${p}: ${codes(o)}`);
  }
  const legs = run([["/signs/pain/back", R], ["/motor/groups/hip_flexion/L", "3"], ["/motor/groups/hip_flexion/R", "3"]]);
  assert.ok(codes(legs).includes("SPINE_PAIN_DEFICIT") && !codes(legs).includes("PAIN_WITHOUT_DEFICIT"));
});

test("scores count only below their cut-off", () => {
  assert.equal(run([["/signs/cognition/moca", 26]]).hypotheses.length, 0);
  assert.ok(run([["/signs/cognition/moca", 25]]).hypotheses.length > 0);
  assert.equal(run([["/signs/cognition/mmse", 24]]).hypotheses.length, 0);
  assert.ok(run([["/signs/cognition/mmse", 23]]).hypotheses.length > 0);
});

test("the side of the lesion follows each sign", () => {
  for (const [p, v, side] of [["movement/hemiballism/L", R, "R"], ["movement/chorea/L", R, "R"], ["eye/dix_hallpike/R", "positive", "R"], ["cn/tonic_pupil/L", R, "L"], ["cn/red_desaturation/R", R, "R"],
    ["cn/onion_skin/L", "perioral", "L"], ["maneuvers/lasegue/R", R, "R"], ["maneuvers/phalen/L", R, "L"], ["response/threat_blink/R", "absent", "L"]] as const)
    assert.equal(top(run([[`/signs/${p}`, v]])).side, side, p);
});

test("a manoeuvre supports the diagnosis it tests and does not displace it", () => {
  const carpal: [string, unknown][] = [["/motor/groups/thumb_abduction/R", "4-"], ["/sensory/overall/pain_temp", "abnormal"], ["/sensory/regions/pain_temp/n.median/R", "hypo"]];
  const a = top(run(carpal)), b = top(run([...carpal, ["/signs/maneuvers/phalen/R", R]]));
  assert.equal(b.rule_ids[0], a.rule_ids[0]); assert.ok(b.explains.includes("/signs/maneuvers/phalen/R"));
});

test("no field of the exam is inert: each one is explained by a possibility or opens a notice", SWEEP, () => {
  const used = new Map<string, boolean>();
  for (const s of oneSigns()) {
    const o: any = localize(exam("inert", [s]), { registry: REGISTRY }), key = s.ptr.replace(/\/[LR](?=\/|$)/, "/{S}");
    used.set(key, !!used.get(key) || o.hypotheses.some((h: any) => h.explains.includes(s.ptr)) || o.warnings.some((w: any) => w.pointers?.includes(s.ptr)));
  }
  assert.ok(used.size > 450, String(used.size));
  assert.deepEqual([...used].filter(([, u]) => !u).map(([k]) => k), []);
});

test("rest tremor alone stays below «sure»; with bradykinesia it rises", () => {
  const a = top(run([["/signs/movement/rest_tremor/R", R]])), b = top(run([["/signs/movement/rest_tremor/R", R], ["/signs/movement/bradykinesia/R", R]]));
  assert.equal(a.rule_ids[0], "LOC-SUB-004"); assert.ok(a.confidence <= 0.6, String(a.confidence)); assert.ok(b.confidence > a.confidence, `${a.confidence} ${b.confidence}`);
});
