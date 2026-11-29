// Dev table: status and top hypotheses of every fixture (node test/cases-table.ts [fixtures|fixtures/undetermined]).
import { readFileSync, readdirSync } from "node:fs";
import { Ajv2020 } from "ajv/dist/2020.js";
import { localize } from "../src/index.ts";
const R = new URL("..", import.meta.url).pathname;
const reg = JSON.parse(readFileSync(R + "../docs/atlas-registry-draft.json", "utf8"));
const ajv = new Ajv2020({ allErrors: true, strict: true, validateFormats: false });
const vE = ajv.compile(JSON.parse(readFileSync(R + "schema/exam.schema.json", "utf8")));
const vO = ajv.compile(JSON.parse(readFileSync(R + "schema/localization.schema.json", "utf8")));
const dir = process.argv[2] ?? "fixtures";
for (const f of readdirSync(R + dir).filter((x) => x.endsWith(".input.json")).sort()) {
  const e = JSON.parse(readFileSync(R + dir + "/" + f, "utf8"));
  if (!vE(e)) { console.log(f, "EXAM INVALID", JSON.stringify(vE.errors?.slice(0, 2))); continue; }
  const o = localize(e, { registry: reg });
  if (!vO(o)) console.log(f, "OUT INVALID", JSON.stringify(vO.errors?.slice(0, 2)));
  console.log(f.replace(".input.json", "").padEnd(34), o.status.padEnd(20), o.hypotheses.slice(0, 4).map((h: any) => `${h.rule_ids[0]}${h.side?.[0] ?? ""}:${h.confidence}`).join("  "), o.summary?.confident?.label ?? "-");
}
