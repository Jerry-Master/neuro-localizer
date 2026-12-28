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

const ajv = new Ajv2020({ allErrors: true, strict: true, validateFormats: false });
export const validateExam = ajv.compile(load("schema/exam.schema.json"));
export const validateOut = ajv.compile(load("schema/localization.schema.json"));
export const errs = (v: any) => JSON.stringify(v.errors?.slice(0, 5), null, 1);

// ---- goldens (fixtures/golden.json): the clinical summary of each golden case, one line per case, instead of the whole engine
// output. A golden fails when the answer a doctor would read changes (status, headline, top-3 hypotheses with side, level,
// structure and confidence to 0.05, the confident rung, warnings, the course of a series), not when a sentence is reworded.
// Regenerate: npm run regen-expected (review the diff clinically before committing).
const r05 = (x: number) => Math.round(x * 20) / 20;
export const clinical = (o: any) => ({
  status: o.status,
  headline: o.headline ? `${o.headline.view}: ${o.headline.label ?? "—"}` : null,
  confident: o.summary?.confident?.code ?? null,
  top: (o.hypotheses ?? []).slice(0, 3).map((h: any) => `${h.rule_ids.filter((id: string) => !id.startsWith("RNK-")).join("+")} ${h.side} ${h.level} ${h.structure?.atlas_id ?? "—"} ${r05(h.confidence)}`),
  unknown: r05(o.unknown_mass ?? 0),
  warnings: [...new Set<string>((o.warnings ?? []).map((w: any) => w.code))].sort(),
  ...(o.evolution ? { course: o.evolution.course, changes: (o.evolution.changes ?? []).map((c: any) => `${c.index} ${c.pointer} ${c.direction}`) } : {}),
});
export const GOLDEN_FILE = "fixtures/golden.json";
let golden: Record<string, any> | undefined;
/** The golden summary of one case: `left_mca`, `cognition/<n>`, `series/<n>`, `ui-shortcuts/<n>`. */
export const goldenOf = (key: string): any => (golden ??= load(GOLDEN_FILE))[key];
/** One case per line, keys sorted: two PRs that change different cases do not conflict. */
export const formatGolden = (g: Record<string, any>): string =>
  "{\n" + Object.keys(g).sort().map((k) => `  ${JSON.stringify(k)}: ${JSON.stringify(g[k])}`).join(",\n") + "\n}\n";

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
/** Viewer's expanded ID set (viewer3d/public/registry.json, 1763 IDs at 0.4.4-draft): must agree with the draft. */
export const VIEWER_REGISTRY = load("../viewer3d/public/registry.json");
const viewerIds = new Set(Object.keys(VIEWER_REGISTRY.regions));
/** Ancestors via `parent` only — never `fallback_to` (fallback_kind display_approx is not anatomical, registry 0.4.2). */
const parentOf = new Map<string, string>(REGISTRY.regions.filter((r: any) => r.parent).map((r: any) => [r.id, r.parent]));
export const ancestors = (id: string): string[] => { const out: string[] = []; for (let p = parentOf.get(id); p && !out.includes(p); p = parentOf.get(p)) out.push(p); return out; };
export const atlasIdExists = (id: string) => ids.has(id) && viewerIds.has(id);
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

/** Clinically reviewed top-1 rule per golden case. */
export const EXPECTED_TOP: Record<string, string> = {
  brown_sequard_right_t8: "LOC-SC-002", cauda_equina: "LOC-CE-001", common_peroneal_left: "LOC-PN-010", conus_medullaris: "LOC-SC-003",
  foot_drop_l5_dermatome: "LOC-RAD-051", l4_radiculopathy: "LOC-RAD-041",
  l5_radiculopathy_left: "LOC-RAD-051", left_mca: "LOC-CTX-001", median_cts_right: "LOC-PN-020", radial_spiral_groove_right: "LOC-PN-040",
  ulnar_elbow_left: "LOC-PN-030", wallenberg_right: "LOC-BS-031",
  sensory_leg_paracentral_left: "LOC-CTX-014", cortical_hand_left: "LOC-CTX-015", cheiro_oral_thalamus_right: "LOC-SUB-008",
  // 0.4.0 (30 cases by prevalence in Spanish neurology clinics; pending human clinical review)
  aca_left_crural: "LOC-CTX-005", aica_right: "LOC-BS-021", als: "LOC-MN-001", anterior_cord_t10: "LOC-SC-005",
  bell_palsy_right: "LOC-CN-007", broca_isolated: "LOC-CTX-003", c6_radiculopathy_right: "LOC-RAD-016", central_cord: "LOC-SC-006",
  cerebellar_left: "LOC-CB-001", cervical_myelopathy: "LOC-SC-004", cn3_pupil_right: "LOC-CN-003", cn6_palsy_left: "LOC-CN-006",
  diabetic_polyneuropathy: "LOC-PNP-001", guillain_barre: "LOC-PNP-002", ino_right: "LOC-BS-022", lacunar_pure_motor_right: "LOC-SUB-001",
  mca_global_aphasia: "LOC-CTX-001", meralgia_paresthetica_left: "LOC-PN-050", millard_gubler_left: "LOC-BS-023", myasthenia_gravis: "LOC-NMJ-001",
  parkinsonism_right: "LOC-SUB-004", pca_hemianopia_right: "LOC-CTX-016", right_mca_neglect: "LOC-CTX-002", neglect_isolated_left: "LOC-CTX-006", s1_radiculopathy_left: "LOC-RAD-061",
  subacute_combined_degeneration: "LOC-SC-007", thalamic_pure_sensory_left: "LOC-SUB-003", transverse_myelitis_t6: "LOC-SC-001", vestibular_neuritis_right: "LOC-CN-008",
  weber_left: "LOC-BS-011", wernicke_left_temporal: "LOC-CTX-003",
  // 0.13.0 cord vs cauda (ALG-B-03, B-07, F-09 c)
  asa_infarct_day0_flaccid: "LOC-SC-005", cauda_equina_symmetric_central_disc: "LOC-CE-001", guillain_barre_early_reflexes_kept: "LOC-PNP-002",
  spastic_paraparesis_no_level: "LOC-SC-011", parasagittal_meningioma: "LOC-CTX-012", asa_infarct_day7_spastic: "LOC-SC-005",
  central_cord_sacral_sparing: "LOC-SC-006", brown_sequard_incomplete_left_sphincters: "LOC-SC-002",
  mca_superior_sensorimotor_left: "LOC-CTX-001", // 0.17.0 own case (replaces the pending ones)
  // 0.15.0 acute phase (ALG-F-09 d)
  stroke_acute_flaccid_right: "LOC-CTX-001",
};
/** Margin criterion (01 §6.1): top1 ≥ 0.5 and top1 ≥ 2 × top2. */
export const marginOK = (o: any) => { const [a, b] = o.hypotheses; return a.confidence >= 0.5 && a.confidence >= 2 * (b?.confidence ?? 0); };
