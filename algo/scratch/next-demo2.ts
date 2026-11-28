import { nextExams, localize } from "../src/index.ts";
import { REGISTRY } from "../test/helpers.ts";
import { exam } from "../test/battery.ts";
const cases: [string, any][] = [
  ["dorsiflexion weak L", exam("a", [{ ptr: "/motor/groups/ankle_dorsiflexion/L", value: "3", family: "motor" }])],
  ["hemiparesis R arm+leg", exam("h", [{ ptr: "/motor/groups/shoulder_abduction/R", value: "3", family: "m" }, { ptr: "/motor/groups/hip_flexion/R", value: "3", family: "m" }, { ptr: "/motor/groups/finger_extension/R", value: "3", family: "m" }])],
  ["hand numb R digits", exam("s", [{ ptr: "/sensory/regions/light_touch/n.median/R", value: "hypo", family: "s" }])],
];
for (const [n, e] of cases) {
  const t0 = performance.now(); const xs = nextExams(e, { registry: REGISTRY }); const dt = performance.now() - t0;
  const o: any = localize(e, { registry: REGISTRY });
  console.log(`\n${n}: ${o.status} top=${o.hypotheses[0].structure.label} (${o.hypotheses[0].confidence}) sure=${o.summary?.confident?.label} — ${dt.toFixed(0)} ms`);
  for (const x of xs) { console.log("  ", x.pointer, "gain", x.gain); for (const oc of x.outcomes) console.log("      ", JSON.stringify(oc.value), "→", oc.top?.label?.slice(0, 60), oc.top?.confidence, "| sure:", oc.confident?.slice(0, 50)); }
}
