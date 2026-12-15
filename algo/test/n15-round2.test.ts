// Round 2 of the N15 fix (MedBot fix-verify after N15, 2026-12-15): SC-005 returns as a rival of the capped cauda, the headline names both,
// and summary.ladder never shows more than a capped (also approximate) leader's confidence.
import { test } from "node:test";
import assert from "node:assert/strict";
import { localize } from "../src/index.ts";
import { REGISTRY, load } from "./helpers.ts";

const run = (e: any) => localize(e, { registry: REGISTRY });
const LEG = ["hip_flexion", "knee_extension", "knee_flexion", "ankle_dorsiflexion", "ankle_plantarflexion"];
const ARM = ["shoulder_abduction", "elbow_flexion", "elbow_extension", "wrist_extension", "finger_flexion", "finger_abduction"];
const g = (leg: string, arm = "5") => Object.fromEntries([...ARM.map((k) => [k, { R: arm, L: arm }]), ...LEG.map((k) => [k, { R: leg, L: leg }])]);
const ex = (o: any) => ({ schema_version: "0.3.0", meta: { exam_id: "n15", locale: "es" }, ...o });
const ids = (o: any) => o.hypotheses.map((h: any) => h.rule_ids[0]);
const rung = (o: any, scope = "structure") => o.summary.ladder.find((x: any) => x.scope === scope);

const n15 = () => ex({ motor: { groups: g("0"), tone: { lower_limb: { R: "reduced", L: "reduced" } } },
  reflexes: { deep_tendon: { patellar: { R: "0", L: "0" }, achilles: { R: "0", L: "0" }, biceps: { R: "2+", L: "2+" } } },
  sensory: { overall: { pain_temp: "abnormal", light_touch: "normal" } }, sphincters: { bladder: "retention" } });
const n24 = () => ex({ motor: { groups: g("4") }, sensory: { overall: { pain_temp: "abnormal", light_touch: "normal", vibration: "normal", proprioception: "normal" },
  patterns: { stocking: { side: "bilateral", modalities: ["pain_temp"], value: "hypo", upper_bound: "knee" } } },
  reflexes: { deep_tendon: { patellar: { R: "1+", L: "1+" }, achilles: { R: "0", L: "0" } } }, sphincters: { bladder: "retention" } });
const ces = () => ex({ motor: { groups: { ...g("5"), knee_flexion: { L: "4", R: "3" }, ankle_plantarflexion: { L: "4", R: "3" }, ankle_dorsiflexion: { L: "4", R: "3" } }, tone: { lower_limb: { L: "reduced", R: "reduced" } } },
  reflexes: { deep_tendon: { patellar: { L: "2+", R: "2+" }, achilles: { L: "0", R: "0" }, biceps: { L: "2+", R: "2+" } }, plantar: { L: { response: "flexor" }, R: { response: "flexor" } } },
  sensory: { overall: { pain_temp: "abnormal", light_touch: "normal", vibration: "normal", proprioception: "normal" }, patterns: { saddle: { side: "bilateral", modalities: ["pain_temp"], value: "hypo" } } },
  sphincters: { bladder: "retention", anal_tone: "reduced" } });

test("N15: anterior cord returns as a rival; tie, low_confidence, headline names cauda AND anterior cord", () => {
  const o = run(n15());
  assert.ok(ids(o).includes("LOC-SC-005"), "SC-005 is a rival: " + ids(o).join(","));
  assert.ok(ids(o).includes("LOC-CE-001"));
  assert.equal(o.status, "low_confidence");
  assert.match(o.headline.label, /cola de caballo/i);
  assert.match(o.headline.label, /médula anterior/i);
  assert.equal((o.headline.alternatives ?? []).length, 2);
  const sc = o.hypotheses.find((h: any) => h.rule_ids[0] === "LOC-SC-005");
  assert.ok(sc.confidence <= 0.6, "vib/pos unexamined: SC-005 capped 0.6");
});

test("N15: with vibration abnormal the anterior cord does not return (cord sign contradicted)", () => {
  const e = n15(); e.sensory.overall.vibration = "abnormal";
  assert.ok(!ids(run(e)).includes("LOC-SC-005"));
});

test("N24: pain/temperature-only stocking loss with retention is a length-dependent pattern, not the anterior cord; cauda stays capped 0.60", () => {
  const o = run(n24());
  assert.ok(!ids(o).includes("LOC-SC-005"), "stocking pattern is not cord-compatible");
  assert.equal(o.hypotheses[0].rule_ids[0], "LOC-CE-001");
  assert.ok(o.hypotheses[0].confidence <= 0.6);
  assert.equal(o.status, "low_confidence");
});

test("control: the pinprick-only saddle cauda equina stays cauda 0.95", () => {
  const o = run(ces());
  assert.equal(o.hypotheses[0].rule_ids[0], "LOC-CE-001");
  assert.ok(o.hypotheses[0].confidence >= 0.9);
  assert.equal(o.status, "localized");
});

test("control: ASA golden (vib/pos examined normal, no regions) stays anterior cord, localized, 0.70", () => {
  const o = run(load("fixtures/asa_infarct_day0_flaccid.input.json"));
  assert.equal(o.hypotheses[0].rule_ids[0], "LOC-SC-005");
  assert.equal(o.status, "localized");
  assert.ok(o.hypotheses[0].confidence <= 0.7 && o.hypotheses[0].confidence >= 0.6);
});

test("ladder: an approximate capped leader shows the capped value, not the uncapped share (N24)", () => {
  const o = run(n24());
  const top = o.hypotheses[0];
  assert.ok(rung(o).probability <= top.confidence + 1e-9, "structure " + rung(o).probability + " > " + top.confidence);
});

test("ladder: early Guillain-Barré (approximate, cap 0.5) golden shows 0.5 on the structure rung", () => {
  const o = run(load("fixtures/guillain_barre_early_reflexes_kept.input.json"));
  assert.equal(o.status, "low_confidence");
  assert.ok(rung(o).probability <= o.hypotheses[0].confidence + 1e-9, String(rung(o).probability));
});
