import { nextExams, localize } from "../src/index.ts";
import { REGISTRY, load } from "../test/helpers.ts";
import { exam } from "../test/battery.ts";
const cases: [string, any][] = [["foot_drop_l5_dermatome", load("fixtures/foot_drop_l5_dermatome.input.json")], ["common_peroneal_left", load("fixtures/common_peroneal_left.input.json")],
  ["biceps weak R", exam("b", [{ ptr: "/motor/groups/elbow_flexion/R", value: "3", family: "motor" }])],
  ["finger ext weak L", exam("b", [{ ptr: "/motor/groups/finger_extension/L", value: "3", family: "motor" }])]];
for (const [n, e] of cases) {
  const t0 = performance.now(); const xs = nextExams(e, { registry: REGISTRY }); const dt = performance.now() - t0;
  const o: any = localize(e, { registry: REGISTRY });
  console.log(`\n${n}: ${o.status} top=${o.hypotheses[0].structure.label} (${o.hypotheses[0].confidence}) confident=${o.summary?.confident?.label} — ${dt.toFixed(0)} ms`);
  for (const x of xs) { console.log("  ", x.pointer, "gain", x.gain); for (const oc of x.outcomes) console.log("      ", JSON.stringify(oc.value), "→", oc.top?.label, oc.top?.confidence, "| sure:", oc.confident); }
}
