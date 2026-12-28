// Phase-3 families (PN + CN): every table row generates exactly the hand-written rule it replaced (frozen canonical form,
// test/data/family-baseline.json) + property tests. The A/B run of the whole battery with both rule sets (migration
// check, ~400 s) was removed once the migration was done; the goldens and the battery cover the output.
import { test } from "node:test";
import assert from "node:assert/strict";
import { LOCALIZE } from "../src/rules.ts";
import { localize } from "../src/index.ts";
import { PN_TABLE } from "../src/families/pn.ts";
import { CN_TABLE } from "../src/families/cn.ts";
import { REGISTRY, load } from "./helpers.ts";
import { oneSigns, exam } from "./battery.ts";
import { FAMILY_IDS, canon } from "./family-canon.ts";
import { SWEEP } from "./tier.ts";

/** Rows added after the baseline (0.8.0, MedBot batch-03, pending): no hand-written original; checked as approved rows. */
const NEW_IDS = ["LOC-PN-023", "LOC-PN-060", "LOC-PN-061", "LOC-PN-070", "LOC-CN-004", "LOC-CN-011"];

const BASE = load("test/data/family-baseline.json");
const famAll = new Set([...FAMILY_IDS, ...NEW_IDS]);

test("families: every PN/CN table row generates exactly the hand-written rule (canonical form)", () => {
  assert.deepEqual([...PN_TABLE, ...CN_TABLE].map((r) => r.id).sort(), [...FAMILY_IDS, ...NEW_IDS].sort());
  // MedBot PR #8: PN-023/060/070 + CN-004 approved, PN-061 approved with change; CN-011 approved in the ruleset-0.9.0 review.
  const ST: Record<string, string> = { "LOC-PN-023": "approved", "LOC-PN-060": "approved", "LOC-PN-070": "approved", "LOC-CN-004": "approved", "LOC-PN-061": "corrected_pending_recheck", "LOC-CN-011": "approved" };
  for (const id of NEW_IDS) assert.equal(LOCALIZE.filter((r) => r.id === id && r.validation === ST[id]).length, 1, `${id} present once, ${ST[id]}`);
  for (const id of FAMILY_IDS) {
    const rules = LOCALIZE.filter((r) => r.id === id);
    assert.equal(rules.length, 1, `${id} present once`);
    assert.deepEqual(canon(rules[0]), BASE.rules[id], id);
  }
});

// Property: L/R mirror. Mirroring every side key of an exam mirrors the family hypotheses (same rules, same scores, sides swapped).
const mirrorSide = (k: string) => (k === "L" ? "R" : k === "R" ? "L" : k);
const mirror = (x: any): any => Array.isArray(x) ? x.map(mirror) : x && typeof x === "object"
  ? Object.fromEntries(Object.entries(x).map(([k, v]) => [mirrorSide(k), k === "side" || k === "hemifield" ? mirrorSide(v as string) : mirror(v)])) : x;
test("families property: L/R mirror symmetry of every PN/CN hypothesis on the single-sign battery", SWEEP, () => {
  let n = 0;
  for (const [i, s] of oneSigns().entries()) {
    const e = exam(`m-${i}`, [s]);
    const a: any = localize(e, { registry: REGISTRY });
    if (!a.hypotheses.some((h: any) => famAll.has(h.rule_ids[0]))) continue;
    const m = structuredClone(e); for (const k of ["motor", "reflexes", "sensory", "cranial_nerves", "gait", "coordination"]) if (m[k]) m[k] = mirror(m[k]);
    const b: any = localize(m, { registry: REGISTRY });
    const key = (o: any, flip: boolean) => o.hypotheses.filter((h: any) => famAll.has(h.rule_ids[0])).map((h: any) => `${h.rule_ids[0]}:${flip ? mirrorSide(h.side) : h.side}:${h.score}:${h.confidence}`).sort();
    assert.deepEqual(key(b, true), key(a, false), `${s.ptr}=${JSON.stringify(s.value)}`);
    n++;
  }
  assert.ok(n > 20, `${n} mirrored exams`);
});
