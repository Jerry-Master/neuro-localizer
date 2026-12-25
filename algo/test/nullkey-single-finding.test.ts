// 0.18.0 (ALG-F-13): signs marked `clearSign` (INO, III/IV/VI, homonymous hemianopia) use nullKeyClear 1.25 when nothing is left unexplained,
// so they localize on their own (≈ 0.58). The text below describes the general term, unchanged for every other rule.
// ALG-R-02: does the open-world null term (CALIBRATION.nullKey) flatten single-finding «pathognomonic» rules?
// Background: an otherwise normal, complete exam with ONE abnormal finding. key = fit + prior; one explained finding
// (fit 1) + prior 0.5 = 1.5 < nullKey 2 → confidence ≈ 0.34 → «undetermined», BUT the right rule stays top-1 and the
// sign plus its expected companion (e.g. palsy + diplopia, fit 2) clears the null → «localized» ≈ 0.66.
// So nullKey 2 behaves as «two concordant findings to commit»; it never reorders or hides the right candidate.
// Horner is capped on purpose (LOC-AUT-001 cap 0.35, MedBot AUT-001 b), independent of the null term.
import { test } from "node:test";
import assert from "node:assert/strict";
import { localize } from "../src/index.ts";
import { CALIBRATION } from "../src/calibration.ts";
import { REGISTRY, load } from "./helpers.ts";

const normal = () => {
  const j: any = load("fixtures/bell_palsy_right.input.json");
  const vii = j.cranial_nerves.VII;
  for (const k of ["forehead", "eye_closure", "lower_face"]) vii[k].R = "normal";
  vii.taste_anterior.R = "normal"; vii.hyperacusis.R = "absent";
  return j;
};
const set = (j: any, p: string, v: string) => {
  const ks = p.split("/").filter(Boolean); let o = j;
  for (const k of ks.slice(0, -1)) o = o[k] ??= {};
  o[ks.at(-1)!] = v;
};
const run = (ch: [string, string][]) => { const j = normal(); for (const [p, v] of ch) set(j, p, v); return localize(j, { registry: REGISTRY }) as any; };

type Case = { name: string; ch: [string, string][]; rule: string; side: string; status: string; conf: [number, number] };
const DIPLO: [string, string] = ["/cranial_nerves/eom/diplopia", "binocular_horizontal"];
const CASES: Case[] = [
  // one finding: right rule top-1, below the null; the clear signs localize since 0.18.0
  { name: "CN6 palsy L alone", ch: [["/cranial_nerves/eom/cn6_palsy/L", "partial"]], rule: "LOC-CN-006", side: "L", status: "localized", conf: [0.55, 0.62] },
  { name: "CN4 palsy R alone", ch: [["/cranial_nerves/eom/cn4_palsy/R", "partial"]], rule: "LOC-CN-004", side: "R", status: "localized", conf: [0.55, 0.62] },
  { name: "CN3 palsy R alone", ch: [["/cranial_nerves/eom/cn3_palsy/R", "complete"]], rule: "LOC-CN-003", side: "R", status: "localized", conf: [0.55, 0.62] },
  { name: "INO R alone", ch: [["/cranial_nerves/eom/ino/R", "present"]], rule: "LOC-BS-022", side: "R", status: "localized", conf: [0.55, 0.62] },
  { name: "R homonymous hemianopia alone", ch: [["/cranial_nerves/II/visual_fields/pattern", "homonymous_hemianopia"], ["/cranial_nerves/II/visual_fields/hemifield", "R"]], rule: "LOC-CTX-004", side: "L", status: "localized", conf: [0.55, 0.62] },
  // cap, not null: isolated Horner never localized
  { name: "Horner R (cap 0.35)", ch: [["/cranial_nerves/eyelids/ptosis/R", "partial"], ["/cranial_nerves/pupils/size/R", "miotic"]], rule: "LOC-AUT-001", side: "R", status: "undetermined", conf: [0.35, 0.35] },
  // higher prior: one finding is enough
  { name: "L neglect alone", ch: [["/mental_status/neglect/side", "L"]], rule: "LOC-CTX-006", side: "R", status: "localized", conf: [0.6, 0.7] },
  // sign + expected companion: clears the null
  { name: "CN6 palsy L + diplopia", ch: [["/cranial_nerves/eom/cn6_palsy/L", "partial"], DIPLO], rule: "LOC-CN-006", side: "L", status: "localized", conf: [0.8, 0.9] },
  { name: "INO R + diplopia", ch: [["/cranial_nerves/eom/ino/R", "present"], DIPLO], rule: "LOC-BS-022", side: "R", status: "localized", conf: [0.8, 0.9] },
];

test("nullKey is 2 (this file pins its effect on single-finding rules)", () => assert.equal(CALIBRATION.nullKey, 2));
for (const c of CASES) test(`single finding vs null: ${c.name}`, () => {
  const o = run(c.ch), h = o.hypotheses[0];
  assert.equal(h.rule_ids[0], c.rule, "right rule must stay top-1");
  assert.equal(h.side, c.side);
  assert.equal(o.status, c.status);
  assert.ok(h.confidence >= c.conf[0] && h.confidence <= c.conf[1], `confidence ${h.confidence}`);
});
