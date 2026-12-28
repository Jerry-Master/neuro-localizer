// Regenerate fixtures/golden.json (npm run regen-expected): the clinical summary of every golden case (helpers.ts `clinical`).
// Review the diff clinically before committing: each changed line is a case whose answer changed.
import { readdirSync, writeFileSync } from "node:fs";
import { localize, localizeSeries } from "../src/index.ts";
import { CASES, GOLDEN_FILE, REGISTRY, ROOT, clinical, formatGolden, load, run } from "./helpers.ts";

const opt = { registry: REGISTRY };
const names = (dir: string, ext: string) => readdirSync(ROOT + dir).filter((f) => f.endsWith(ext)).map((f) => f.slice(0, -ext.length)).sort();
const g: Record<string, any> = {};
for (const n of CASES) g[n] = clinical(run(n));
for (const n of names("fixtures/cognition", ".input.json")) g[`cognition/${n}`] = clinical(localize(load(`fixtures/cognition/${n}.input.json`), opt));
for (const n of names("fixtures/series", ".series.json")) g[`series/${n}`] = clinical(localizeSeries(load(`fixtures/series/${n}.series.json`), opt).out);
for (const n of names("test/ui-shortcuts", ".input.json")) g[`ui-shortcuts/${n}`] = clinical(localize(load(`test/ui-shortcuts/${n}.input.json`), opt));
writeFileSync(ROOT + GOLDEN_FILE, formatGolden(g));
console.log(`wrote ${GOLDEN_FILE}: ${Object.keys(g).length} cases`);
