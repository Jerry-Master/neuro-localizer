// N15 regression (MedBot fix-verify, 2026-12-15): a pain/temperature-only loss with normal touch, vibration/position
// unexamined, must not free the cauda equina to 0.95 (D-0.13.1).
import { test } from "node:test";
import assert from "node:assert/strict";
import { localize } from "../src/index.ts";
import { REGISTRY, load } from "./helpers.ts";

const run = (e: any) => localize(e, { registry: REGISTRY });
const LEG = ["hip_flexion", "knee_extension", "knee_flexion", "ankle_dorsiflexion", "ankle_plantarflexion"];
const ARM = ["shoulder_abduction", "elbow_flexion", "elbow_extension", "wrist_extension", "finger_flexion", "finger_abduction"];
const g = (leg: string, arm = "5") => Object.fromEntries([...ARM.map((k) => [k, { R: arm, L: arm }]), ...LEG.map((k) => [k, { R: leg, L: leg }])]);
const ex = (o: any) => ({ schema_version: "0.3.0", meta: { exam_id: "n15", locale: "es" }, ...o });
const top = (o: any) => o.hypotheses[0];
const hyp = (o: any, id: string) => o.hypotheses.find((h: any) => h.rule_ids[0] === id);
const show = (o: any) => `${o.status} ${top(o).rule_ids[0]} ${top(o).confidence} | ` + o.hypotheses.slice(0, 3).map((h: any) => h.rule_ids[0] + " " + h.confidence).join(" ; ");

/** N15: ASA day 0, minimal exam: flaccid paraplegia, areflexia, retention, pinprick abnormal, touch normal, vibration/position unexamined. */
const n15 = () => ex({ motor: { groups: g("0"), tone: { lower_limb: { R: "reduced", L: "reduced" } } },
  reflexes: { deep_tendon: { patellar: { R: "0", L: "0" }, achilles: { R: "0", L: "0" }, biceps: { R: "2+", L: "2+" } } },
  sensory: { overall: { pain_temp: "abnormal", light_touch: "normal" } }, sphincters: { bladder: "retention" } });
/** N24: pain/temperature-only stocking loss, mild paraparesis, retention. */
const n24 = () => ex({ motor: { groups: g("4") }, sensory: { overall: { pain_temp: "abnormal", light_touch: "normal", vibration: "normal", proprioception: "normal" },
  patterns: { stocking: { side: "bilateral", modalities: ["pain_temp"], value: "hypo", upper_bound: "knee" } } },
  reflexes: { deep_tendon: { patellar: { R: "1+", L: "1+" }, achilles: { R: "0", L: "0" } } }, sphincters: { bladder: "retention" } });
/** Incomplete cauda equina: saddle pinprick only, touch normal (must stay cauda). */
const ces = () => ex({ motor: { groups: { ...g("5"), knee_flexion: { L: "4", R: "3" }, ankle_plantarflexion: { L: "4", R: "3" }, ankle_dorsiflexion: { L: "4", R: "3" } }, tone: { lower_limb: { L: "reduced", R: "reduced" } } },
  reflexes: { deep_tendon: { patellar: { L: "2+", R: "2+" }, achilles: { L: "0", R: "0" }, biceps: { L: "2+", R: "2+" } }, plantar: { L: { response: "flexor" }, R: { response: "flexor" } } },
  sensory: { overall: { pain_temp: "abnormal", light_touch: "normal", vibration: "normal", proprioception: "normal" }, patterns: { saddle: { side: "bilateral", modalities: ["pain_temp"], value: "hypo" } } },
  sphincters: { bladder: "retention", anal_tone: "reduced" } });

test("N15: ASA day 0, vibration/position unexamined: the cauda equina must not be given 0.95", () => {
  const o = run(n15());
  console.log("N15:", show(o));
  const ce = hyp(o, "LOC-CE-001");
  assert.ok(!ce || ce.confidence <= 0.6, "cauda " + ce?.confidence);
  assert.notEqual(o.status, "localized");
});

test("N24: pain/temperature-only stocking loss with retention: the cauda equina must not be given 0.94", () => {
  const o = run(n24());
  console.log("N24:", show(o));
  const ce = hyp(o, "LOC-CE-001");
  assert.ok(!ce || ce.confidence <= 0.6, "cauda " + ce?.confidence);
});

test("control: the pinprick-only saddle cauda equina stays the cauda (dissocPT excludes the saddle)", () => {
  const o = run(ces());
  console.log("CES:", show(o));
  assert.equal(top(o).rule_ids[0], "LOC-CE-001");
  assert.ok(top(o).confidence >= 0.9, String(top(o).confidence));
});

test("SC-005 without a level and without sensory regions is at most 0.70, and keeps the anterior cord on top", () => {
  const o = run(load("fixtures/asa_infarct_day0_flaccid.input.json"));
  console.log("ASA:", show(o));
  assert.equal(top(o).rule_ids[0], "LOC-SC-005");
  assert.ok(top(o).confidence <= 0.7, String(top(o).confidence));
  // with a cord-compatible distribution recorded, the 0.80 cap is unchanged
  const e = load("fixtures/asa_infarct_day0_flaccid.input.json");
  e.sensory.regions = { pain_temp: { T10: { L: "hypo", R: "hypo" }, L1: { L: "hypo", R: "hypo" }, L5: { L: "hypo", R: "hypo" }, S1: { L: "hypo", R: "hypo" } } };
  const o2 = run(e);
  console.log("ASA+regions:", show(o2));
  assert.equal(top(o2).rule_ids[0], "LOC-SC-005");
});
