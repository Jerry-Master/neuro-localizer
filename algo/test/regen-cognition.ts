// Regenerate fixtures/cognition goldens: node test/regen-cognition.ts. Review the diff clinically before committing.
import { readdirSync, writeFileSync } from "node:fs";
import { localize } from "../src/index.ts";
import { REGISTRY, ROOT, load } from "./helpers.ts";
for (const f of readdirSync(ROOT + "fixtures/cognition").filter((x) => x.endsWith(".input.json"))) {
  writeFileSync(ROOT + `fixtures/cognition/${f.replace(".input.json", ".expected.json")}`, JSON.stringify(localize(load(`fixtures/cognition/${f}`), { registry: REGISTRY }), null, 2) + "\n");
}
