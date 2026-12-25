// evidence/: every file is valid and cites the catalogue, everything the engine uses has a source, and no text is quoted (X-B-01).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Ajv2020 } from "ajv/dist/2020.js";
import { LOCALIZE, DERIVE } from "../src/rules.ts";
import { DISCRIMINATORS } from "../src/discriminators.ts";
import { LEVEL_CLAUSES } from "../src/why-not.ts";
import { MUSCLES, DTR } from "../src/data/muscles.ts";
import { KINDS, loadEvidence, loadSources, ROOT, TIER1, type Kind } from "../scripts/evidence-lib.ts";

const validate = new Ajv2020({ allErrors: true, strict: false }).compile(JSON.parse(readFileSync(`${ROOT}evidence/schema.json`, "utf8")));
const SOURCES = loadSources();
const WANT: Partial<Record<Kind, string[]>> = {
  rules: [...LOCALIZE, ...DERIVE].map((r) => r.id), discriminators: Object.keys(DISCRIMINATORS), levels: LEVEL_CLAUSES.map((c) => c.id),
  tables: [...MUSCLES.map((m) => `TAB-MUS-${m.id}`), ...Object.keys(DTR).map((k) => `TAB-DTR-${k}`)],
};
for (const kind of KINDS) test(`evidence/${kind}: schema, file name, catalogue, tier-1 source`, () => {
  for (const { file, ...doc } of loadEvidence(kind)) {
    assert.ok(validate(doc), `${file}: ${JSON.stringify(validate.errors)}`);
    assert.ok(file.endsWith(`/${doc.id}.json`), `${file}: id ${doc.id} must match the file name`);
    if (kind === "rules" || kind === "discriminators" || kind === "levels") assert.ok(WANT[kind]!.includes(doc.id), `${file}: nothing called ${doc.id}`);
    for (const s of doc.sources) assert.ok(SOURCES[s.src], `${file}: ${s.src} is not in evidence/sources.json`);
    if (doc.verdict === "supported" || doc.verdict === "corrected") assert.ok(doc.sources.some((s) => TIER1.has(SOURCES[s.src].type)), `${file}: ${doc.verdict} needs a tier-1 source`);
  }
});
for (const kind of ["rules", "discriminators", "levels", "tables"] as const) test(`everything in ${kind} has at least one source that does not contradict it`, () => {
  const have = new Set(loadEvidence(kind).filter((e) => e.sources.some((s) => s.stance !== "contradicts")).map((e) => e.id));
  assert.deepEqual(WANT[kind]!.filter((id) => !have.has(id)), []);
});
test("sources.json: a verifiable reference for every work, and none unused", () => {
  const used = new Set(KINDS.flatMap((k) => loadEvidence(k)).flatMap((e) => e.sources.map((s) => s.src)));
  for (const [k, s] of Object.entries(SOURCES)) {
    assert.ok(s.title && (s.authors || s.note), `${k}: title and authors (or a note saying why not)`);
    assert.ok(s.type === "textbook" ? s.edition && s.year && s.publisher : s.doi || s.pmid || s.url, `${k}: edition+year+publisher, or a DOI/PMID/URL`);
    assert.ok(used.has(k), `${k}: not cited anywhere`);
  }
});
test("no literal quotes: no «quote» field and no long quoted English text", () => {
  for (const k of KINDS) for (const { file, ...doc } of loadEvidence(k)) {
    const raw = JSON.stringify(doc);
    assert.ok(!/"quote"/.test(raw), file);
    for (const m of [doc.claim, doc.notes ?? "", ...doc.sources.map((s) => s.says)].join("\n").matchAll(/[«“"]([^»”"]{40,})[»”"]/g)) assert.ok(!/\b(the|of|with)\b.*\b(the|of|with|is|are)\b/i.test(m[1]), `${file}: ${m[1]}`);
  }
});
