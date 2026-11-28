// 0.3.0: next best exam + rule trace («why not X?»).
import { test } from "node:test";
import assert from "node:assert/strict";
import { localize, nextExams, traceRules } from "../src/index.ts";
import { LEAVES } from "../src/data/leaves.ts";
import { CASES, REGISTRY, load, get } from "./helpers.ts";
import { exam } from "./battery.ts";

const weakDorsiflexionL = () => exam("dfl", [{ ptr: "/motor/groups/ankle_dorsiflexion/L", value: "3", family: "motor" }]);

test("nextExams: an isolated weak left dorsiflexion gets complementary, unexamined, left-sided suggestions", () => {
  const e = weakDorsiflexionL();
  const xs = nextExams(e, { registry: REGISTRY });
  assert.ok(xs.length >= 2 && xs.length <= 3, JSON.stringify(xs.map((x) => x.pointer)));
  for (const x of xs) {
    assert.equal(get(e, x.pointer), undefined, `${x.pointer} was already examined`);
    assert.ok(/\/L$/.test(x.pointer), `${x.pointer}: the healthy side does not help`);
    assert.ok(x.outcomes.some((o) => !o.abnormal) && x.outcomes.some((o) => o.abnormal));
    assert.ok(x.gain >= 0.15);
    assert.ok(LEAVES.some((l) => l.p === x.pointer));
  }
  assert.ok(xs.some((x) => x.pointer === "/reflexes/plantar/L"), "the plantar response separates central from peripheral");
  assert.deepEqual(nextExams(e, { registry: REGISTRY }), xs, "deterministic");
});
test("nextExams: nothing to suggest when the structure is already certain", () => {
  assert.deepEqual(nextExams(load("fixtures/median_cts_right.input.json"), { registry: REGISTRY }), []);
});
test("nextExams: zero abnormal findings → [] (the zero-findings screen handles it)", () => {
  assert.deepEqual(nextExams(exam("z", []), { registry: REGISTRY }), []);
});

test("traceRules: fired traces are exactly the rules behind the hypotheses; every non-fired rule says what failed", () => {
  for (const n of CASES) {
    const e = load(`fixtures/${n}.input.json`);
    const tr = traceRules(e);
    const fired = new Set(tr.filter((t) => t.fired).map((t) => t.rule_id));
    const o: any = localize(e, { registry: REGISTRY });
    for (const h of o.hypotheses) assert.ok(fired.has(h.rule_ids[0]), `${n}: ${h.rule_ids[0]} not fired in trace`);
    for (const t of tr) if (!t.fired) assert.ok(t.failed.length > 0, `${n}: ${t.rule_id} has no failing leaf`);
    for (const t of tr) if (t.fired) assert.equal(t.failed.length, 0);
  }
});
