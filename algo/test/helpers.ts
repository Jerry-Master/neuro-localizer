import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Ajv2020 } from "ajv/dist/2020.js";
import { localize } from "../src/index.ts";
import { get } from "../src/normalize.ts";

export const ROOT = fileURLToPath(new URL("..", import.meta.url));
export const load = (rel: string): any => JSON.parse(readFileSync(ROOT + rel, "utf8"));
export const REGISTRY = load("../docs/atlas-registry-draft.json");
export const CASES = readdirSync(ROOT + "fixtures").filter((f) => f.endsWith(".input.json")).map((f) => f.replace(".input.json", "")).sort();
export const run = (name: string) => localize(load(`fixtures/${name}.input.json`), { registry: REGISTRY });

const ajv = new Ajv2020({ allErrors: true, strict: false, validateFormats: false });
export const validateExam = ajv.compile(load("schema/exam.schema.json"));
export const validateOut = ajv.compile(load("schema/localization.schema.json"));
export const errs = (v: any) => JSON.stringify(v.errors?.slice(0, 5), null, 1);

/** registry_version belongs to Neuro3D and moves independently: masked for golden comparison. */
export const mask = (o: any) => {
  const c = structuredClone(o);
  c.registry_version = "<registry>";
  c.highlight.registry_version = "<registry>";
  return c;
};

// ---- atlas IDs: enumerated regions + load-time pattern expansion (sc_tract_pattern, sc_midline_pattern)
const ids = new Set<string>(REGISTRY.regions.map((r: any) => r.id));
const tractOK = new Map<string, string[]>();
for (const p of Object.values<any>(REGISTRY.patterns)) {
  for (const t of p.tracts) {
    const lv: string[] = p.levels;
    const levels = t.levels_valid ? lv.slice(lv.indexOf(t.levels_valid[0]), lv.indexOf(t.levels_valid[1]) + 1) : lv;
    for (const lat of p.lat) {
      tractOK.set(`sc.${lat}.${t.key}`, levels);
      for (const level of levels) ids.add(p.id_template.replace("{level}", level).replace("{lat}", lat).replace("{tract}", t.key));
    }
  }
}
export const atlasIdExists = (id: string) => ids.has(id);
export const spanOK = (s: { atlas_id: string; from: string; to: string }) => {
  const lv = tractOK.get(s.atlas_id);
  return !!lv && lv.includes(s.from) && lv.includes(s.to);
};
/** Every atlas ID an output references (structures, territories, highlight regions, fallbacks, camera). */
export const atlasIds = (o: any): string[] => [
  ...o.hypotheses.flatMap((h: any) => [h.structure.atlas_id, h.vascular_territory?.atlas_id].filter(Boolean)),
  ...o.highlight.regions.flatMap((r: any) => [r.atlas_id, r.fallback_atlas_id].filter(Boolean)),
  ...(o.highlight.camera_hint?.focus ? [o.highlight.camera_hint.focus] : []),
];
/** Every input pointer an output cites (suggested_exams point at things NOT yet examined, so excluded). */
export const citedPointers = (o: any): string[] => [
  ...o.derived_signs.flatMap((d: any) => d.supporting_findings),
  ...o.hypotheses.flatMap((h: any) => [...h.explains, ...(h.unexplained ?? []), ...(h.contradicting ?? [])]),
  ...o.reasoning_chain.flatMap((s: any) => s.supporting_findings),
  ...(o.warnings ?? []).flatMap((w: any) => w.pointers ?? []),
];
export { get };
