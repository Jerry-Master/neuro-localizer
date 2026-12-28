// MedBot batch-03 (docs/medbot-batch-03.md §4) — the 32 prioritized cases as golden tests, DISCRIMINATE relevance, the
// status → headline contract (docs/decisions.md D-0.4.1) and confidence monotonicity (supporting signs never lower it).
import { test } from "node:test";
import assert from "node:assert/strict";
import { localize } from "../src/index.ts";
import { LOCALIZE } from "../src/rules.ts";
import { clueGlobs, globRe } from "../src/discriminate.ts";
import { CASES, REGISTRY, load, validateOut } from "./helpers.ts";
import { CASES_B03, b03Exam, judge } from "./b03/run.ts";
import { SX, syn9Exam } from "./b03/syn9.ts";
import { oneSigns, exam as batteryExam } from "./battery.ts";
import { SWEEP } from "./tier.ts";

const run = (e: any) => localize(e, { registry: REGISTRY });
const C = (prefix: string) => { const c = CASES_B03.find((x) => x.id.startsWith(prefix)); assert.ok(c, prefix); return c; };
const disc = (o: any) => (o.suggested_exams ?? []).filter((s: any) => s.code === "DISCRIMINATE");
/** Every DISCRIMINATE pointer is referenced (trigger / contradiction / discriminator / suggest / root muscle) by one of its rule_ids. */
const assertRelevant = (o: any, ctx: string) => {
  for (const s of disc(o)) {
    assert.ok(s.rule_ids?.length, `${ctx}: ${s.pointer} without rule_ids`);
    const ok = s.rule_ids.some((id: string) => LOCALIZE.filter((r) => r.id === id).some((r) => [...clueGlobs(r as any, r.hyp as any, undefined).keys()].some((g) => globRe(g).test(s.pointer))));
    assert.ok(ok, `${ctx}: ${s.pointer} not referenced by ${s.rule_ids.join(",")}`);
  }
};

// ---- 32 prioritized cases. [#, case, variant, expectation]. «ok» = MedBot automatic criterion OK (top-1 + localized + ≥ 0.5).
type V = "min" | "conf";
const OK: [number, string, V][] = [[2, "B18_", "min"], [3, "B08_", "conf"], [4, "B12_", "conf"], [5, "B03_", "conf"], [8, "M05_", "conf"],
  [9, "P09_", "conf"], [12, "B10_", "conf"], [13, "C10_", "conf"], [17, "C21_", "conf"], [19, "B07_wallenberg_R_min", "min"],
  // 0.8.0 (pending MedBot): conduction aphasia, upper trunk, Horner, sensory-only CTS (+ P08 «min»), Gerstmann, Parinaud,
  // axillary, femoral, long thoracic; and the isolated IV palsy (P2 #31) now localizes.
  [10, "C05_", "conf"], [10, "C05_", "min"], [11, "P15_", "conf"], [11, "P15_", "min"], [15, "P08b", "conf"], [15, "P08b", "min"], [15, "P08_STC_R", "min"],
  [16, "C11_", "conf"], [18, "B04_", "conf"], [20, "P16_", "conf"], [21, "P17_", "conf"], [22, "P18_", "conf"], [22, "P18_", "min"], [31, "B14_", "conf"], [31, "B14_", "min"]];
for (const [n, id, v] of OK) test(`b03 P${n <= 12 ? 0 : n <= 23 ? 1 : 2} #${n} ${id} (${v}): MedBot OK`, () => {
  const c = C(id), o = run(b03Exam(c, v)), j = judge(c, o);
  assert.equal(j.auto, "OK", `${c.id}: ${o.status} ${j.hyps.slice(0, 2).map((h: any) => `${h.rule}|${h.side}|${h.conf}`).join(" ; ")}`);
  assert.ok(validateOut(o), JSON.stringify(validateOut.errors));
});
test("b03 P0 #1 hemiparesis without reflexes (syn9 req·min, both sides): central motor pathway, never roots", () => {
  for (const S of ["L", "R"] as const) for (const v of ["req·min", "req+opt·min", "req+opt·conf"] as const) {
    const o = run(syn9Exam("hemiparesia", S, v));
    assert.equal(o.hypotheses[0].rule_ids[0], "LOC-SUB-006", `${S} ${v}`);
    assert.equal(o.hypotheses[0].side, S === "L" ? "R" : "L");
    assert.ok(!o.hypotheses.some((h: any) => h.rule_ids[0].startsWith("LOC-RAD")), `${S} ${v}: no root hypotheses`);
  }
});
// MedBot PR #8 review (medical-review.md «Revisión médica MedBot · PR #8»): S01b and M01b criteria, verbatim.
for (const v of ["min", "conf"] as const) test(`b03 P0 #6 S01b spinal shock (${v}): cord at T6 or above, localized (MedBot PR #8 criterion)`, () => {
  const o = run(b03Exam(C("S01b"), v)), h = o.hypotheses[0];
  assert.equal(h.rule_ids[0], "LOC-SC-001"); assert.equal(h.level, "spinal_cord"); assert.equal(h.side, "bilateral");
  assert.match(h.structure.atlas_id, /^sc\.(c[1-8]|t[1-6])\./); assert.equal(o.status, "localized"); assert.ok(h.confidence >= 0.5);
  assert.match(h.structure.label, /T6 o por encima/);
});
for (const v of ["min", "conf"] as const) test(`b03 #23 M01b ocular MG without fatigability (${v}): NMJ, low_confidence, fatigability / eye closure suggested (MedBot PR #8)`, () => {
  const o = run(b03Exam(C("M01b"), v)), h = o.hypotheses[0];
  assert.equal(h.level, "nmj"); assert.equal(o.status, "low_confidence"); assert.ok(h.confidence >= 0.3 && h.confidence < 0.6, String(h.confidence));
  // MedBot: pointer starts with /fatigability or equals /cranial_nerves/VII/eye_closure — suggestions are leaves (…/eye_closure/L).
  assert.ok(disc(o).some((s: any) => s.pointer.startsWith("/fatigability") || s.pointer.startsWith("/cranial_nerves/VII/eye_closure")), JSON.stringify(disc(o).map((s: any) => s.pointer)));
});
// Incierto aceptable after PR #8: B16 (isolated Horner no longer marks the medulla; MedBot expected it) and M03 (LEMS no longer
// distinguishable from proximal motor GBS without a post-exercise facilitation field → NMJ-002 capped 0.5 + approximate).
for (const id of ["B16_", "M03_"]) test(`b03 ${id} (min+conf): incierto aceptable after MedBot PR #8 (correct structure in the differential)`, () => {
  for (const v of ["min", "conf"] as const) { const c = C(id), j = judge(c, run(b03Exam(c, v))); assert.equal(j.auto, "incierto", `${id} ${v}`); }
});
// MedBot ruleset-0.9.0 review §3.1: M03 / PR03 (LEMS vs motor GBS) emit a text suggestion to re-examine reflexes and strength after 10 s of
// maximal contraction when NMJ-002 is a non-leading hypothesis ≥ 0.25 (no facilitation field in input 0.3.0 → pointer = deep tendon reflexes).
test("b03 M03 LEMS (min+conf): PNP-002 + NMJ-002 (≤ 0.5) in the differential, none ≥ 0.9, facilitation suggestion", () => {
  for (const v of ["min", "conf"] as const) {
    const o = run(b03Exam(C("M03_"), v)), ids = o.hypotheses.map((h: any) => h.rule_ids[0]);
    assert.deepEqual(ids.slice(0, 2), ["LOC-PNP-002", "LOC-NMJ-002"], v);
    assert.ok(o.hypotheses[1].confidence >= 0.25 && o.hypotheses[1].confidence <= 0.5); assert.ok(o.hypotheses.every((h: any) => h.confidence < 0.9));
    const s = o.suggested_exams.find((x: any) => x.pointer === "/reflexes/deep_tendon"); assert.ok(s, v); assert.match(s.reason, /10 s de contracción máxima/);
    assert.ok(validateOut(o), JSON.stringify(validateOut.errors));
  }
});
test("b03 totals (ruleset 0.13.1): 75 OK / 6 incierto / 0 incorrecto for both variants", () => {
  for (const v of ["min", "conf"] as const) {
    const n: Record<string, number> = { OK: 0, incierto: 0, incorrecto: 0 };
    for (const c of CASES_B03) n[judge(c, run(b03Exam(c, v))).auto]++;
    assert.deepEqual(n, { OK: 75, incierto: 6, incorrecto: 0 }, v);
  }
});
// P2 (24–32): «incierto, aceptable» per MedBot: correct structure present + any DISCRIMINATE suggestion is relevant.
const UNCERTAIN: [number, string][] = [[24, "C01_"], [25, "C08_"], [26, "C13_"], [27, "C15_"], [27, "C16_"], [28, "C17_"], [29, "C18_"], [30, "C19_"], [32, "B01c"]];
for (const [n, id] of UNCERTAIN) test(`b03 P2 #${n} ${id}: correct structure in the differential, relevant DISCRIMINATE`, () => {
  const c = C(id);
  for (const v of ["min", "conf"] as const) {
    const o = run(b03Exam(c, v));
    assert.notEqual(judge(c, o).auto, "incorrecto", `${c.id} ${v}`);
    assertRelevant(o, `${c.id} ${v}`);
  }
});

test("b03 #31 B14 isolated IV palsy: trochlear nerve + IV-specific exams suggested (skew deviation / head tilt, III and pupils)", () => {
  const o = run(b03Exam(C("B14_"), "min"));
  assert.equal(o.hypotheses[0].rule_ids[0], "LOC-CN-004");
  const ptrs = o.suggested_exams.map((s: any) => s.pointer);
  assert.ok(ptrs.includes("/cranial_nerves/eom/skew_deviation"), ptrs.join(" "));
  for (const p of ptrs) assert.match(p, /^\/cranial_nerves\//, p);
});

// ---- DISCRIMINATE relevance (generic + Wallenberg with dysphagia only)
test("DISCRIMINATE: every suggestion is referenced by a rule of its rule_ids (fixtures + 81 b03 cases × 2 + single-sign battery)", SWEEP, () => {
  let n = 0;
  const check = (o: any, ctx: string) => { assertRelevant(o, ctx); n += disc(o).length; };
  for (const f of CASES) check(run(load(`fixtures/${f}.input.json`)), f);
  for (const c of CASES_B03) for (const v of ["min", "conf"] as const) check(run(b03Exam(c, v)), `${c.id} ${v}`);
  oneSigns().forEach((s, i) => check(run(batteryExam(`one-${i}`, [s])), `${s.ptr}`));
  assert.ok(n > 50, `${n} DISCRIMINATE suggestions checked`);
});
test("DISCRIMINATE: Wallenberg with dysphagia only → brainstem / cranial-nerve exams, never unrelated nerves or limb muscles", () => {
  const e = { schema_version: "0.3.0", meta: { exam_id: "wb-dysphagia", confirmed_by_user: true, locale: "es", input_methods: ["form"], provenance: { "/cranial_nerves/IX_X/dysphagia": "form" } },
    cranial_nerves: { IX_X: { dysphagia: "present" } } };
  const d = disc(run(e));
  assert.ok(d.length >= 1, "at least one suggestion");
  for (const s of d) {
    assert.match(s.pointer, /^\/(cranial_nerves|coordination|gait|sensory\/patterns|sensory\/overall)/, s.pointer);
    assert.doesNotMatch(s.pointer, /^\/(sensory\/regions\/[^/]+\/n\.|motor\/groups)/, s.pointer);
    assert.ok(s.rule_ids.some((id: string) => /^LOC-(BS|CN)-/.test(id)), s.rule_ids.join(","));
  }
});

// ---- status → headline (docs/decisions.md D-0.4.1): never a structure in the title when the engine cannot localize
test("headline: consistent with status on fixtures, b03 cases and the single-sign battery", SWEEP, () => {
  const VIEW: Record<string, string[]> = { insufficient_data: ["insufficient"], undetermined: ["undetermined", "undetermined_height"], no_rule_matched: ["undetermined"],
    low_confidence: ["approximate"], localized: ["localized"], inconsistent_findings: ["localized"], multifocal: ["multifocal"] };
  const check = (o: any, ctx: string) => {
    assert.ok(VIEW[o.status]?.includes(o.headline.view), `${ctx}: ${o.status} → ${o.headline.view}`);
    if (o.headline.view === "insufficient" || o.headline.view === "undetermined") assert.equal(o.headline.label, null, ctx);
    if (o.headline.view === "localized" || o.headline.view === "approximate") {
      // 0.9.2: a tie (c1 − c2 < 0.10 …) names the tied hypotheses, the leader first: «A o B»
      if (o.headline.alternatives) { assert.equal(o.headline.alternatives[0], o.hypotheses[0].structure.short_label, ctx); assert.equal(o.status, "low_confidence", ctx); } else assert.equal(o.headline.label, o.hypotheses[0].structure.short_label, ctx);
    }
    if (o.headline.view === "undetermined_height") assert.ok(o.headline.label && !o.headline.label.includes(o.hypotheses[0]?.structure?.short_label ?? "\u0000"), ctx);
    if (o.status === "undetermined") assert.ok(!/no puedo localizar/i.test(o.headline.label ?? ""), ctx);
  };
  for (const f of CASES) check(run(load(`fixtures/${f}.input.json`)), f);
  for (const c of CASES_B03) for (const v of ["min", "conf"] as const) check(run(b03Exam(c, v)), `${c.id} ${v}`);
  oneSigns().forEach((s, i) => check(run(batteryExam(`one-${i}`, [s])), s.ptr));
});

// ---- monotonicity: adding a supporting finding (one the top-1 rule explains) never lowers its confidence
test("monotonicity property: syn9 supporting signs added one by one never lower the top-1 confidence", () => {
  for (const k of ["heminegligencia", "hemiparesia", "cerebeloso"]) for (const S of ["L", "R"] as const) for (const base of ["min", "conf"] as const) {
    const items = SX[k].req(S); let prev: any = null;
    for (const add of [[], ...SX[k].opt(S).map((x) => [x])]) {
      items.push(...(add as any));
      const o = run(syn9Exam(k, S, base === "min" ? "req+opt·min" : "req+opt·conf", [...items]));
      const h = o.hypotheses[0];
      if (prev) {
        const same = o.hypotheses.find((x: any) => x.rule_ids[0] === prev.rule && x.side === prev.side);
        const conf = same?.confidence ?? 0;
        assert.ok(conf >= prev.conf - 1e-9, `${k} ${S} ${base} +${JSON.stringify(add)}: ${prev.rule} ${prev.conf} → ${conf}`);
      }
      prev = { rule: h.rule_ids[0], side: h.side, conf: h.confidence };
    }
  }
});
