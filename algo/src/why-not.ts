// «Why not level X?» (ALG-F-11): for every anatomical level that is NOT in the result, the findings of THIS exam that rule it out or make
// it unlikely. Clinical exclusions, not near-miss rules: each clause has its own evidence file (evidence/rules/LVL-*.json).
// Pure and deterministic. It explains the result; it never changes the ranking.
import { deriveSigns, evalCond } from "./engine.ts";
import { SIDES } from "./normalize.ts";
import { fn, sign, type Cond, type Text } from "./dsl.ts";

export type LevelKey = "cortex" | "subcortical" | "brainstem" | "spinal_cord" | "root_plexus_nerve" | "neuromuscular_junction" | "muscle";
export interface LevelClause { id: string; level: LevelKey; strength: "excludes" | "unlikely"; when: Cond; text: Text }
const abn = (...g: string[]): Cond => fn("abn", { items: g.map((x) => ({ g: x })) });
const any = (...xs: Cond[]): Cond => ({ any: xs });
const DISSOC: Cond = any(sign("SIGN.DISSOCIATED_SENSORY_LOSS", "any"), fn("dissocPT"));
const CORTICAL: Cond = any(sign("SIGN.APHASIA", "any"), sign("SIGN.NEGLECT", "any"), abn("/sensory/cortical/**"));
const PYRAMIDAL: Cond = any(sign("SIGN.UMN_PATTERN", "any"), abn("/reflexes/plantar/*", "/reflexes/clonus/**"));
const SENSORY: Cond = abn("/sensory/regions/**", "/sensory/areas/**", "/sensory/overall/*", "/sensory/patterns/*", "/sensory/level/**");
const LEVEL: Cond = sign("SIGN.SENSORY_LEVEL", "any");
const LMN: Cond = abn("/motor/atrophy/**", "/motor/fasciculations/**");
const CRANIAL: Cond = abn("/cranial_nerves/eom/cn3_palsy/*", "/cranial_nerves/eom/cn4_palsy/*", "/cranial_nerves/eom/cn6_palsy/*", "/cranial_nerves/VII/**", "/cranial_nerves/IX_X/**", "/cranial_nerves/XII/**", "/cranial_nerves/V/**");

export const LEVEL_CLAUSES: readonly LevelClause[] = [
  { id: "LVL-CTX-001", level: "cortex", strength: "unlikely", when: DISSOC, text: { es: "la sensibilidad termoalgésica está alterada y la táctil o la posicional no: esa disociación apunta a la médula o al bulbo lateral", en: "pain/temperature is impaired and touch or position is not: that dissociation points to the cord or the lateral medulla" } },
  { id: "LVL-CTX-002", level: "cortex", strength: "unlikely", when: LEVEL, text: { es: "hay un nivel sensitivo, propio de la médula", en: "there is a sensory level, typical of the cord" } },
  { id: "LVL-CTX-003", level: "cortex", strength: "excludes", when: sign("SIGN.CROSSED_SENSORY_FACE_BODY", "any"), text: { es: "la hipoestesia es cruzada (cara de un lado, cuerpo del otro)", en: "the sensory loss is crossed (face on one side, body on the other)" } },
  { id: "LVL-CTX-004", level: "cortex", strength: "unlikely", when: LMN, text: { es: "hay atrofia o fasciculaciones, signos de segunda motoneurona", en: "there is atrophy or fasciculations, lower motor neuron signs" } },
  { id: "LVL-SUB-001", level: "subcortical", strength: "unlikely", when: CORTICAL, text: { es: "hay signos corticales (lenguaje, negligencia o sensibilidad cortical)", en: "there are cortical signs (language, neglect or cortical sensation)" } },
  { id: "LVL-SUB-002", level: "subcortical", strength: "unlikely", when: LEVEL, text: { es: "hay un nivel sensitivo, propio de la médula", en: "there is a sensory level, typical of the cord" } },
  { id: "LVL-BS-001", level: "brainstem", strength: "unlikely", when: CORTICAL, text: { es: "la afasia, la negligencia y la pérdida de sensibilidad cortical son signos de hemisferio", en: "aphasia, neglect and cortical sensory loss are hemispheric signs" } },
  { id: "LVL-BS-002", level: "brainstem", strength: "unlikely", when: { all: [any(sign("SIGN.UMN_PATTERN", "any"), LEVEL), { not: CRANIAL }, fn("examinedNormal", { globs: ["/cranial_nerves/eom/**", "/cranial_nerves/VII/**", "/cranial_nerves/IX_X/**", "/cranial_nerves/XII/**", "/cranial_nerves/V/**"], min: 2 })] }, text: { es: "los pares craneales explorados son normales (una lesión pequeña de la base de la protuberancia puede dar solo debilidad)", en: "the cranial nerves examined are normal (a small basis pontis lesion can cause weakness alone)" } },
  { id: "LVL-SC-001", level: "spinal_cord", strength: "excludes", when: any(sign("SIGN.APHASIA", "any"), sign("SIGN.NEGLECT", "any"), abn("/cranial_nerves/eom/**", "/cranial_nerves/VII/**", "/cranial_nerves/VIII/**", "/cranial_nerves/IX_X/**", "/cranial_nerves/II/**", "/cranial_nerves/XII/**")), // V and XI are left out: their nuclei reach the upper cervical cord
    text: { es: "hay signos por encima del agujero magno (lenguaje, negligencia o pares craneales)", en: "there are signs above the foramen magnum (language, neglect or cranial nerves)" } },
  { id: "LVL-PNS-001", level: "root_plexus_nerve", strength: "excludes", when: PYRAMIDAL, text: { es: "hay signos de primera motoneurona", en: "there are upper motor neuron signs" } },
  { id: "LVL-PNS-002", level: "root_plexus_nerve", strength: "unlikely", when: LEVEL, text: { es: "hay un nivel sensitivo, propio de la médula", en: "there is a sensory level, typical of the cord" } },
  { id: "LVL-NMJ-001", level: "neuromuscular_junction", strength: "excludes", when: SENSORY, text: { es: "hay alteración de la sensibilidad", en: "sensation is impaired" } },
  { id: "LVL-NMJ-002", level: "neuromuscular_junction", strength: "excludes", when: PYRAMIDAL, text: { es: "hay signos de primera motoneurona", en: "there are upper motor neuron signs" } },
  { id: "LVL-NMJ-003", level: "neuromuscular_junction", strength: "unlikely", when: abn("/cranial_nerves/pupils/size/*", "/cranial_nerves/pupils/light_reaction/*"), text: { es: "las pupilas están alteradas, y la miastenia las respeta (el botulismo y el síndrome de Lambert-Eaton sí pueden alterarlas)", en: "the pupils are abnormal, and myasthenia spares them (botulism and Lambert-Eaton syndrome can affect them)" } },
  { id: "LVL-MUS-001", level: "muscle", strength: "excludes", when: SENSORY, text: { es: "hay alteración de la sensibilidad", en: "sensation is impaired" } },
  { id: "LVL-MUS-002", level: "muscle", strength: "excludes", when: PYRAMIDAL, text: { es: "hay signos de primera motoneurona", en: "there are upper motor neuron signs" } },
  { id: "LVL-MUS-003", level: "muscle", strength: "unlikely", when: abn("/motor/fasciculations/**"), text: { es: "hay fasciculaciones", en: "there are fasciculations" } },
];
/** Engine level → key of this table. */
export const levelKey = (level: string): LevelKey | null => (level === "cortex" || level === "hemisphere" ? "cortex" : level === "subcortical" ? "subcortical" : level === "brainstem" ? "brainstem" : level === "spinal_cord" ? "spinal_cord"
  : ["root", "plexus", "peripheral_nerve", "polyneuropathy", "pns_unspecified"].includes(level) ? "root_plexus_nerve" : ["nmj", "neuromuscular_junction"].includes(level) ? "neuromuscular_junction" : level === "muscle" ? level
  : level === "root_plexus_nerve" ? level : null);

/** Rules whose answer spans more than one level: none of those may appear as «ruled out». */
const ALSO: Record<string, LevelKey[]> = { "LOC-MN-001": ["cortex", "brainstem", "spinal_cord", "root_plexus_nerve"], "LOC-CTX-006": ["subcortical"] };
/** Levels the result already offers: the first hypothesis always counts, even a coarse one; the rest only when they are not coarse. */
export const shownLevels = (hyps: readonly any[]): string[] =>
  hyps.filter((h, i) => i === 0 || h.specificity !== "coarse").flatMap((h) => [h.level, ...(h.rule_ids ?? []).flatMap((r: string) => ALSO[r] ?? [])]);

export interface WhyNot { level: LevelKey; strength: "excludes" | "unlikely"; reasons: { id: string; strength: "excludes" | "unlikely"; text: string; findings: string[] }[] }
/** Levels outside `shown` (engine levels of the listed hypotheses) with at least one reason against, strongest first, table order on ties. */
export function whyNotLevels(examIn: any, shown: readonly string[] = [], locale: "es" | "en" = "es"): WhyNot[] {
  const { base, norm } = deriveSigns(examIn);
  const skip = new Set(shown.map(levelKey));
  const out: WhyNot[] = [];
  for (const c of LEVEL_CLAUSES) {
    if (skip.has(c.level)) continue;
    const hits = [{ ...base }, ...SIDES.map((S) => ({ ...base, S }))].map((x) => evalCond(c.when, x)).filter((r) => r.ok);
    if (!hits.length) continue;
    const findings = [...new Set(hits.flatMap((h) => h.cites))].filter((p) => norm.facts.has(p));
    let row = out.find((x) => x.level === c.level);
    if (!row) out.push((row = { level: c.level, strength: c.strength, reasons: [] }));
    if (c.strength === "excludes") row.strength = "excludes";
    row.reasons.push({ id: c.id, strength: c.strength, text: c.text[locale], findings });
  }
  for (const r of out) r.reasons.sort((a, b) => Number(a.strength !== "excludes") - Number(b.strength !== "excludes"));
  return out.sort((a, b) => Number(a.strength !== "excludes") - Number(b.strength !== "excludes"));
}
