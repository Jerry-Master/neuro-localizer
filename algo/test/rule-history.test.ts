// Every rule has a history entry and no entry is stale (docs/versioning.md).
import { test } from "node:test";
import assert from "node:assert/strict";
import { LOCALIZE, DERIVE } from "../src/rules.ts";
import { RULE_HISTORY } from "../src/rule-history.ts";
import { RULESET_VERSION } from "../src/engine.ts";

const ids = [...LOCALIZE, ...DERIVE].map((r) => r.id);
const ver = (v: string) => v.replace("≤", "").split(".").map(Number);
const le = (a: string, b: string) => { const x = ver(a), y = ver(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] < y[i]; return true; };

test("every rule has since/changed", () => { const miss = ids.filter((id) => !RULE_HISTORY[id]); assert.deepEqual(miss, []); });
test("no history entry for a removed rule", () => { const s = new Set(ids); assert.deepEqual(Object.keys(RULE_HISTORY).filter((k) => !s.has(k)), []); });
test("since ≤ changed ≤ RULESET_VERSION, all 0.x (alpha)", () => {
  for (const [id, h] of Object.entries(RULE_HISTORY)) {
    assert.ok(le(h.since, h.changed) && le(h.changed, RULESET_VERSION), id);
    assert.equal(ver(h.changed)[0], 0, `${id}: alpha versions are 0.x`);
  }
});
