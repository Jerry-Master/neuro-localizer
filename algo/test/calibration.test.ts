// 0.4.0 open world: «no lo sé» and calibration of the top confidence on the synthetic bench (test/bench.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { localize } from "../src/index.ts";
import { CALIBRATION } from "../src/calibration.ts";
import { REGISTRY, ROOT, load, validateOut, errs } from "./helpers.ts";
import { bench, score, reliability, ABSTAIN } from "./bench.ts";
import { SWEEP } from "./tier.ts";

const UND = readdirSync(ROOT + "fixtures/undetermined").filter((f) => f.endsWith(".input.json")).sort();

test("there are ≥ 6 «no lo sé» fixtures", () => assert.ok(UND.length >= 6));
for (const f of UND) test(`no lo sé: ${f.replace(".input.json", "")} abstains`, () => {
  const o: any = localize(load(`fixtures/undetermined/${f}`), { registry: REGISTRY });
  assert.ok(validateOut({ ...o }), errs(validateOut));
  assert.ok(ABSTAIN.has(o.status), `${o.status} ${JSON.stringify(o.hypotheses.map((h: any) => [h.rule_ids[0], h.confidence]))}`);
  if (o.status === "undetermined") {
    assert.ok(o.warnings.some((w: any) => w.code === "UNDETERMINED"));
    assert.ok(o.unknown_mass >= o.hypotheses[0].confidence || o.hypotheses[0].confidence < CALIBRATION.abstainBelow);
  }
});

test("calibration on the synthetic bench: ECE < 0.10, abstains on «no lo sé» exams, never on complete goldens", SWEEP, () => {
  const r = reliability(score(bench()));
  console.log(`bench: ${r.n} positives, ${r.nNeg} negatives · Brier ${r.brier.toFixed(3)} · ECE ${r.ece.toFixed(3)} · coverage ${r.coverage.toFixed(2)} · accuracy when answering ${r.answeredAccuracy.toFixed(3)}`);
  assert.ok(r.ece < 0.1, `ECE ${r.ece}`);
  assert.ok(r.abstainNeg >= 0.8, `abstained on ${r.abstainNeg} of negatives`);
  assert.equal(r.abstainFull, 0, "a complete golden case abstained");
  assert.ok(r.answeredAccuracy >= 0.8, `accuracy when answering ${r.answeredAccuracy}`);
  // high-confidence answers must be right most of the time
  for (const b of r.bins) if (b.conf >= 0.8 && b.n >= 10) assert.ok(b.acc >= b.conf - 0.12, `bin ${b.range}: acc ${b.acc} vs conf ${b.conf}`);
});

test("confidences + unknown_mass never exceed 1", () => {
  for (const s of score(bench()).slice(0, 300)) {
    const o: any = localize(s.item.exam, { registry: REGISTRY });
    if (!o.hypotheses.length || o.multifocal) continue;
    const listed = o.hypotheses.filter((h: any) => h.specificity === (o.hypotheses[0].specificity)).reduce((a: number, h: any) => a + h.confidence, 0);
    assert.ok(listed + o.unknown_mass <= 1.03, `${s.item.id}: ${listed} + ${o.unknown_mass}`);
  }
});
