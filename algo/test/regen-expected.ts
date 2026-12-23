// Regenerate golden outputs: node test/regen-expected.ts. Review the diff clinically before committing.
import { writeFileSync } from "node:fs";
import { CASES, ROOT, run, pinVersions } from "./helpers.ts";
for (const name of CASES) {
  writeFileSync(`${ROOT}fixtures/${name}.expected.json`, JSON.stringify(pinVersions(run(name)), null, 2) + "\n");
  console.log("wrote", `fixtures/${name}.expected.json`);
}
import { readdirSync } from "node:fs";
import { localizeSeries } from "../src/index.ts";
import { REGISTRY, load } from "./helpers.ts";
for (const f of readdirSync(`${ROOT}fixtures/series`).filter((x) => x.endsWith(".series.json"))) {
  writeFileSync(`${ROOT}fixtures/series/${f.replace(".series.", ".expected.")}`, JSON.stringify(pinVersions(localizeSeries(load(`fixtures/series/${f}`), { registry: REGISTRY }).out), null, 2) + "\n");
  console.log("wrote", f);
}
