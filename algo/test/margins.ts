// Print margin table: node test/margins.ts
import { CASES, run } from "./helpers.ts";
for (const n of CASES) {
  const o = run(n);
  const h = o.hypotheses;
  console.log(n.padEnd(30), (h[0]?.rule_ids?.[0] ?? h[0]?.id ?? "-").padEnd(13), h[0]?.confidence, "|", h[1]?.rule_ids?.[0] ?? "-", h[1]?.confidence ?? "-", "|", h.slice(2).map((x: any) => `${x.rule_ids?.[0]}:${x.confidence}`).join(" "), o.warnings.map((w: any) => w.code).join(","));
}
