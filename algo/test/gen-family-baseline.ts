// One-off: freeze the hand-written PN/CN rules and every output where they fire (fixtures + combinatorial battery).
import { writeFileSync } from "node:fs";
import { LOCALIZE } from "../src/rules.ts";
import { localize } from "../src/index.ts";
import { CASES, REGISTRY, ROOT, load } from "./helpers.ts";
import { oneSigns, twoSigns, exam } from "./battery.ts";
import { FAMILY_IDS, canon, maskP3, hash } from "./family-canon.ts";

const rules = Object.fromEntries(FAMILY_IDS.map((id) => [id, canon(LOCALIZE.find((r) => r.id === id))]));
const outputs: Record<string, string> = {};
const fam = new Set(FAMILY_IDS);
const touch = (o: any) => o.hypotheses.some((h: any) => fam.has(h.rule_ids[0]));
for (const c of CASES) outputs[`fx:${c}`] = hash(maskP3(localize(load(`fixtures/${c}.input.json`), { registry: REGISTRY })));
const ONE = oneSigns(), TWO = twoSigns(ONE);
ONE.forEach((s, i) => { const o = localize(exam(`one-${i}`, [s]), { registry: REGISTRY }); if (touch(o)) outputs[`one-${i}`] = hash(maskP3(o)); });
TWO.forEach((p, i) => { const o = localize(exam(`two-${i}`, p), { registry: REGISTRY }); if (touch(o)) outputs[`two-${i}`] = hash(maskP3(o)); });
writeFileSync(`${ROOT}test/data/family-baseline.json`, JSON.stringify({ from: "d24e2d3 hand-written rules", rules, outputs }, null, 0) + "\n");
console.log(Object.keys(outputs).length, "outputs");
