// Regenerate the NeuroQA shortcut goldens: node test/regen-ui-shortcuts.ts. Inputs are the exam JSON the UI serializes (NeuroUI form
// shortcuts «Síndrome de Brown-Séquard» / «Síndrome de Wallenberg», lado D, defaults confirmed), copied from NeuroUI's catalog + serialize().
import { readdirSync, writeFileSync } from "node:fs";
import { ROOT, load, REGISTRY, pinVersions } from "./helpers.ts";
import { localize } from "../src/index.ts";
for (const f of readdirSync(`${ROOT}test/ui-shortcuts`).filter((x) => x.endsWith(".input.json"))) {
  const out = localize(load(`test/ui-shortcuts/${f}`), { registry: REGISTRY });
  writeFileSync(`${ROOT}test/ui-shortcuts/${f.replace(".input.", ".expected.")}`, JSON.stringify(pinVersions(out), null, 2) + "\n");
  console.log("wrote", f.replace(".input.", ".expected."));
}
