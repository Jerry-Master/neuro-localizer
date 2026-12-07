// Regenerate golden outputs: node test/regen-expected.ts. Review the diff clinically before committing.
import { writeFileSync } from "node:fs";
import { CASES, ROOT, run, pinVersions } from "./helpers.ts";
for (const name of CASES) {
  writeFileSync(`${ROOT}fixtures/${name}.expected.json`, JSON.stringify(pinVersions(run(name)), null, 2) + "\n");
  console.log("wrote", `fixtures/${name}.expected.json`);
}
