import { localize } from "../src/index.ts";
import { REGISTRY, load, validateExam, validateOut, errs } from "../test/helpers.ts";
const deep = (a: any, b: any): any => { if (typeof a !== "object" || typeof b !== "object" || !a || !b || Array.isArray(a)) return b ?? a; const o: any = { ...a }; for (const k of Object.keys(b)) o[k] = k in a ? deep(a[k], b[k]) : b[k]; return o; };
export const merge = (...ids: string[]) => { const xs = ids.map((i) => load(`fixtures/${i}.input.json`)); let e = xs[0]; for (const x of xs.slice(1)) { const m = e.meta; e = deep(e, x); e.meta = { ...m, exam_id: ids.join("+"), provenance: { ...m.provenance, ...x.meta.provenance } }; } return e; };
if (import.meta.main) { const pairs = process.argv.slice(2).length ? [process.argv.slice(2)] : [["wallenberg_right", "common_peroneal_left"], ["left_mca", "common_peroneal_left"], ["median_cts_right", "ulnar_elbow_left"],
  ["radial_spiral_groove_right", "common_peroneal_left"], ["left_mca", "median_cts_right"], ["brown_sequard_right_t8", "ulnar_elbow_left"], ["left_mca", "l5_radiculopathy_left"],
  ["wallenberg_right", "median_cts_right"], ["radial_spiral_groove_right", "common_peroneal_left", "ulnar_elbow_left"], ["l4_radiculopathy", "median_cts_right"]];
for (const p of pairs) {
  const e = merge(...p);
  if (!(validateExam as any)(e)) { console.log("invalid", p, errs(validateExam)); continue; }
  const o: any = localize(e, { registry: REGISTRY });
  if (!(validateOut as any)(o)) console.log("OUT INVALID", errs(validateOut));
  console.log(p.join(" + ").padEnd(70), o.status, o.multifocal ? `conf ${o.multifocal.confidence} unexpl ${o.multifocal.unexplained.length}` : `h1 unexpl ${o.hypotheses[0]?.unexplained?.length}`);
  for (const h of o.hypotheses.slice(0, 4)) console.log("    ", h.id, h.confidence, h.compatibility, h.score, h.structure.label.slice(0, 70));
} }
