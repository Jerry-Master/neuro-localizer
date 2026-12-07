// evidence/: every file is valid, refers to a real rule, and a «supported»/«corrected» verdict has a tier-1 source with a quote.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Ajv2020 } from "ajv/dist/2020.js";
import { LOCALIZE, DERIVE } from "../src/rules.ts";
import { loadEvidence, ROOT, TIER1 } from "../scripts/evidence-lib.ts";

const validate = new Ajv2020({ allErrors: true, strict: false }).compile(JSON.parse(readFileSync(`${ROOT}evidence/schema.json`, "utf8")));
const ids = new Set([...LOCALIZE, ...DERIVE].map((r: any) => r.id));
for (const kind of ["rules", "cases", "lexicon"] as const) test(`evidence/${kind}: schema, file name, tier-1 source`, () => {
  for (const e of loadEvidence(kind)) {
    const { file, ...doc } = e;
    assert.ok(validate(doc), `${file}: ${JSON.stringify(validate.errors)}`);
    assert.ok(file.endsWith(`/${e.id}.json`), `${file}: id ${e.id} must match the file name`);
    if (kind === "rules") assert.ok(ids.has(e.id), `${file}: no rule ${e.id}`);
    if (e.verdict === "supported" || e.verdict === "corrected") assert.ok(e.sources.some((s) => TIER1.has(s.type)), `${file}: ${e.verdict} needs a tier-1 source`);
  }
});
test("every specific LOC rule has evidence", { todo: "evidence batches in progress (docs/evidence/index.md lists the missing ones)" }, () => {
  const have = new Set(loadEvidence("rules").map((e) => e.id));
  assert.deepEqual(LOCALIZE.filter((r: any) => !r.coarse && !have.has(r.id)).map((r: any) => r.id), []);
});
