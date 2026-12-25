// src/evidence.ts (rule citations keyed by rule ID) and their use in REVIEW-FOR-AI.md.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { toRuleCitations, VERDICTS } from "../src/evidence.ts";
import { loadRuleCitations, ROOT } from "../scripts/evidence-lib.ts";
import { RULES } from "../src/rules.ts";

const CAT = { b: { authors: "Autor A", title: "Libro", edition: "3.ª ed.", publisher: "Ed", year: 2021, type: "textbook" }, w: { authors: null, title: "Web", type: "review", url: "https://x" } } as any;
const doc = (o: Record<string, unknown> = {}) => ({
  id: "LOC-X-001", claim: "c", verdict: "supported",
  sources: [{ src: "b", page: "10-11", stance: "supports", says: "s" }], ...o,
});

test("toRuleCitations: keyed by rule ID, drops empty optional fields", () => {
  const m = toRuleCitations([doc(), doc({ id: "LOC-X-002", verdict: "partial", notes: "n", sources: [{ src: "w", stance: "partial", says: "s" }] })], CAT);
  assert.deepEqual(Object.keys(m), ["LOC-X-001", "LOC-X-002"]);
  assert.deepEqual(m["LOC-X-001"], { ruleId: "LOC-X-001", claim: "c", verdict: "supported", sources: [{ src: "b", ref: "Autor A. Libro, 3.ª ed. Ed, 2021", type: "textbook", page: "10-11", stance: "supports", says: "s" }] });
  assert.equal(m["LOC-X-002"].notes, "n");
  assert.equal(m["LOC-X-002"].sources[0].url, "https://x");
  assert.equal(m["LOC-X-002"].sources[0].page, undefined);
});

test("toRuleCitations: rejects duplicates and unknown verdicts", () => {
  assert.throws(() => toRuleCitations([doc(), doc()], CAT), /duplicate/);
  assert.throws(() => toRuleCitations([doc({ verdict: "maybe" })], CAT), /unknown verdict/);
  assert.throws(() => toRuleCitations([doc()], {}), /unknown source/);
});

test("loadRuleCitations: every evidence/rules file is loaded with a known verdict and ≥1 source", () => {
  const m = loadRuleCitations();
  assert.ok(Object.keys(m).length > 0);
  for (const c of Object.values(m)) {
    assert.ok(VERDICTS.includes(c.verdict), c.ruleId);
    assert.ok(c.sources.length >= 1, `${c.ruleId}: no sources`);
  }
});

test("REVIEW-FOR-AI.md: every rule has an Evidence line matching evidence/rules", () => {
  const md = readFileSync(`${ROOT}algo/REVIEW-FOR-AI.md`, "utf8");
  const cites = loadRuleCitations();
  const sections = md.split(/\n(?=### )/);
  for (const r of RULES as any[]) {
    if (r.stage !== "derive" && r.stage !== "localize") continue;
    const sec = sections.find((s) => s.startsWith(`### ${r.id} `));
    assert.ok(sec, `${r.id}: no section (regenerate with node test/gen-review-doc.ts)`);
    const c = cites[r.id];
    if (c) {
      assert.ok(sec.includes(`- Evidence (\`evidence/rules/${r.id}.json\`): **${c.verdict.toUpperCase()}**`), `${r.id}: evidence line missing or stale`);
      for (const s of c.sources) assert.ok(sec.includes(s.ref), `${r.id}: source ${s.ref} missing`);
    } else assert.ok(sec.includes("- Evidence: none"), `${r.id}: should say no evidence`);
  }
});
