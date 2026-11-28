import fs from "node:fs";
import { merge } from "./merge.ts";
const C: Record<string, string[]> = {
  wallenberg_right__peroneal_left: ["wallenberg_right", "common_peroneal_left"],
  median_right__ulnar_left: ["median_cts_right", "ulnar_elbow_left"],
  left_mca__peroneal_left: ["left_mca", "common_peroneal_left"],
};
for (const [id, parts] of Object.entries(C)) {
  const e = merge(...parts); e.meta.exam_id = id;
  fs.writeFileSync(`fixtures/multifocal/${id}.input.json`, JSON.stringify(e, null, 2) + "\n");
}
