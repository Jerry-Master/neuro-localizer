import fs from "node:fs";
import { localize } from "../src/index.ts";
import { REGISTRY, load } from "../test/helpers.ts";
const strip = (o: any) => { const x = structuredClone(o); delete x.summary; delete x.multifocal; delete x.schema_version; delete x.engine; return x; };
for (const f of fs.readdirSync("fixtures").filter((f) => f.endsWith(".input.json"))) {
  const id = f.replace(".input.json", "");
  const exp = load(`fixtures/${id}.expected.json`); const out: any = localize(load(`fixtures/${f}`), { registry: REGISTRY });
  const same = JSON.stringify(strip(exp)) === JSON.stringify(strip(out));
  console.log(same ? "SAME " : "DIFF ", id.padEnd(30), out.status, "| confident:", out.summary?.confident?.label, out.summary?.confident?.probability, "| most:", out.summary?.most_likely?.label, out.summary?.most_likely?.probability);
}
