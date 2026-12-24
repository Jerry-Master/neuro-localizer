// Phase-3 families PoC (PN + CN): the table-generated rules are identical to the hand-written ones they replaced
// (golden diff 0 on the rules, on every fixture and on every battery exam where they fire) + property tests.
import { test } from "node:test";
import assert from "node:assert/strict";
import { LOCALIZE } from "../src/rules.ts";
import { localize } from "../src/index.ts";
import { PN_TABLE } from "../src/families/pn.ts";
import { CN_TABLE } from "../src/families/cn.ts";
import { CASES, REGISTRY, load } from "./helpers.ts";
import { oneSigns, twoSigns, exam, sharded, shardCount } from "./battery.ts";
import { FAMILY_IDS, canon, maskP3, hash } from "./family-canon.ts";

/** Rows added after the baseline (0.8.0, MedBot batch-03, pending): no hand-written original; present in both A/B arms. */
const NEW_IDS = ["LOC-PN-023", "LOC-PN-060", "LOC-PN-061", "LOC-PN-070", "LOC-CN-004", "LOC-CN-011"];

const BASE = load("test/data/family-baseline.json");
const fam = new Set(FAMILY_IDS);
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

// Golden diff 0, A/B under the CURRENT engine: outputs with the table-generated rules vs outputs with the hand-written rules
// (rebuilt from the frozen baseline canon, test/data/family-baseline.json from d24e2d3). A/B instead of frozen output hashes
// because MedBot batch-03 changed other rules on purpose (0.7.0); the frozen hashes are still checked for the families'
// own canonical rule form (first test).
const refill = (c: any, f: any): any => {
  if (Array.isArray(f)) return (c ?? []).map((v: any, i: number) => refill(v, f[i]));
  if (f && typeof f === "object") { const o: any = { ...(c ?? {}) }; for (const k of Object.keys(f)) { if (Array.isArray(f[k]) && !f[k].length && o[k] === undefined) o[k] = []; else if (o[k] !== undefined) o[k] = refill(o[k], f[k]); } return o; }
  return c;
};
const withHandWritten = <T>(fn: () => T): T => {
  const saved = FAMILY_IDS.map((id) => { const i = LOCALIZE.findIndex((r) => r.id === id); return [i, LOCALIZE[i]] as const; });
  for (const [i, r] of saved) LOCALIZE[i] = refill(structuredClone(BASE.rules[r.id]), r);
  try { return fn(); } finally { for (const [i, r] of saved) LOCALIZE[i] = r; }
};
test("families: golden diff 0 — A/B table vs hand-written rules on fixtures and battery exams where PN/CN rules fire", () => {
  const ONE = oneSigns(), TWO = twoSigns(ONE);
  const exams: [string, any][] = sharded([...CASES.map((c) => [`fx:${c}`, load(`fixtures/${c}.input.json`)] as [string, any]),
    ...ONE.map((s, i) => [`one-${i}`, exam(`one-${i}`, [s])] as [string, any]), ...TWO.map((p, i) => [`two-${i}`, exam(`two-${i}`, p)] as [string, any])]);
  const touch = (o: any) => o.hypotheses.some((h: any) => fam.has(h.rule_ids[0]));
  const run = () => { const g: Record<string, string> = {}; for (const [k, e] of exams) { const o = localize(e, { registry: REGISTRY }); if (k.startsWith("fx:") || touch(o)) g[k] = hash(maskP3(o)); } return g; };
  const a = run(), b = withHandWritten(run);
  const diff = Object.keys({ ...a, ...b }).filter((k) => a[k] !== b[k]);
  assert.ok(Object.keys(a).length > 1000 / shardCount * 0.8, "battery restricted to the families is not empty");
  assert.deepEqual(diff, [], `${diff.length} outputs differ`);
});

// Property: L/R mirror. Mirroring every side key of an exam mirrors the family hypotheses (same rules, same scores, sides swapped).
const mirrorSide = (k: string) => (k === "L" ? "R" : k === "R" ? "L" : k);
const mirror = (x: any): any => Array.isArray(x) ? x.map(mirror) : x && typeof x === "object"
  ? Object.fromEntries(Object.entries(x).map(([k, v]) => [mirrorSide(k), k === "side" || k === "hemifield" ? mirrorSide(v as string) : mirror(v)])) : x;
test("families property: L/R mirror symmetry of every PN/CN hypothesis on the single-sign battery", () => {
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
