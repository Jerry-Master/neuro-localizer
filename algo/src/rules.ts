// NeuroLoc ruleset 0.2.0 — declarative data. Each rule: id, stage, iteration, condition tree
// (all/any/atLeast/not over value checks, derived signs and named predicates from
// predicates.ts), output template and bilingual text template.
// medical_validation per docs/medical-review.md ("01-data-contract v0 — revisión MedBot").
import { RADIC_ROOTS } from "./data/roots.ts";

export type Cond =
  | { all: Cond[] } | { any: Cond[] } | { atLeast: number; of: Cond[] } | { not: Cond }
  | { val: string; in: unknown[] } | { sign: string; side?: "S" | "O" | "any" } | { fn: string; args?: Record<string, unknown> };
export type Text = { es: string; en: string };
export type Validation = "corrected_pending_recheck" | "pending";
export interface DeriveRule {
  id: string; stage: "derive"; forEach: "none" | "side" | "side_root"; when: Cond;
  code: string; bodySide: "S" | "O" | "none"; text: Text; validation: Validation; review: string;
}
export interface HL { atlas_id: string; role: "lesion" | "pathway" | "territory" | "spared"; order?: number; when?: Cond; }
export interface HypTemplate {
  level: string; sublevel?: string; lesionSide: "ipsi" | "contra" | "bilateral" | "dominant";
  span?: "root" | "hemicord" | "transverse";
  structure: { atlas_id: string } & Text; syndrome: ({ code: string } & Text) | null;
  territory: ({ atlas_id: string } & Text) | null; lesion_pattern: string; prior: number;
  explains: string[]; contradicts: { when: Cond; kind: "hard" | "incompatible" | "soft" }[];
  highlight: HL[]; spans?: { tract: string; side: "s" | "o"; role: "lesion" | "pathway"; whole?: boolean }[];
  camera: { focus: string; view: string }; layers: string[];
  suggest?: ({ pointer: string } & Text)[];
}
export interface LocRule {
  id: string; stage: "localize"; forEach: "none" | "side"; root?: string; when: Cond;
  hyp: HypTemplate; variants?: { when: Cond; set: Partial<HypTemplate> }[];
  text: Text; validation: Validation; review: string;
}
export type Rule = DeriveRule | LocRule;
const MB = "medical-review.md §01-v0 A";
const fn = (name: string, args?: Record<string, unknown>): Cond => ({ fn: name, ...(args ? { args } : {}) });
const sign = (code: string, side: "S" | "O" | "any" = "S"): Cond => ({ sign: code, side });

// ---------------------------------------------------------------- derive
export const DERIVE: DeriveRule[] = [
  { id: "DRV-UMN-001", stage: "derive", forEach: "side", when: fn("umn"), code: "SIGN.UMN_PATTERN", bodySide: "S", validation: "corrected_pending_recheck", review: `${MB} DRV-UMN-001`,
    text: { es: "Paresia {S} con signos de primera motoneurona ({n_strong} fuerte(s), {n_support} de apoyo; hiperreflexia y clono cuentan como un solo grupo).", en: "{S} weakness with upper motor neuron signs ({n_strong} strong, {n_support} supportive; hyperreflexia and clonus count as one group)." } },
  { id: "DRV-UMN-002", stage: "derive", forEach: "side", when: fn("noUmn"), code: "SIGN.NO_UMN_SIGNS", bodySide: "S", validation: "pending", review: `${MB} DRV-LMN-001`,
    text: { es: "Paresia {S} sin signos de primera motoneurona (plantar no extensor); no localizador por sí solo.", en: "{S} weakness without upper motor neuron signs (non-extensor plantar); not localizing by itself." } },
  { id: "DRV-LMN-001", stage: "derive", forEach: "side", when: fn("lmn"), code: "SIGN.LMN_PATTERN", bodySide: "S", validation: "corrected_pending_recheck", review: `${MB} DRV-LMN-001`,
    text: { es: "Paresia {S} con signos de segunda motoneurona (hipo/arreflexia fiable, atrofia, fasciculaciones o hipotonía).", en: "{S} weakness with lower motor neuron signs (reliable hypo/areflexia, atrophy, fasciculations or hypotonia)." } },
  { id: "DRV-MOT-000", stage: "derive", forEach: "none", when: fn("noPyramidal"), code: "SIGN.NO_PYRAMIDAL_SIGNS", bodySide: "none", validation: "corrected_pending_recheck", review: `${MB} DRV-MOT-000`,
    text: { es: "Fuerza normal en los cuatro miembros y plantares no extensores: sin signos de afectación piramidal (no prueba que la vía esté indemne).", en: "Normal strength in all four limbs and non-extensor plantars: no pyramidal signs (does not prove the tract is intact)." } },
  { id: "DRV-MOT-002", stage: "derive", forEach: "side", when: fn("hemiparesis", { mode: "arm_gt_leg" }), code: "SIGN.HEMIPARESIS_ARM_GT_LEG", bodySide: "S", validation: "corrected_pending_recheck", review: `${MB} DRV-MOT-002`,
    text: { es: "Hemiparesia {S} de predominio braquial (media MRC distal brazo {arm_mean} vs pierna {leg_mean}); cara inferior afectada: {face}.", en: "{S} arm-predominant hemiparesis (mean distal MRC arm {arm_mean} vs leg {leg_mean}); lower face involved: {face}." } },
  { id: "DRV-MOT-003", stage: "derive", forEach: "side", when: fn("hemiparesis", { mode: "leg_gt_arm" }), code: "SIGN.HEMIPARESIS_LEG_GT_ARM", bodySide: "S", validation: "pending", review: `${MB} DRV-MOT-002`,
    text: { es: "Hemiparesia {S} de predominio crural (media MRC distal brazo {arm_mean} vs pierna {leg_mean}).", en: "{S} leg-predominant hemiparesis (mean distal MRC arm {arm_mean} vs leg {leg_mean})." } },
  { id: "DRV-MOT-005", stage: "derive", forEach: "side", when: fn("hemiparesis", { mode: "equal" }), code: "SIGN.HEMIPARESIS_EQUAL", bodySide: "S", validation: "pending", review: `${MB} DRV-MOT-002`,
    text: { es: "Hemiparesia {S} proporcionada brazo≈pierna (media MRC distal {arm_mean} vs {leg_mean}).", en: "{S} proportional hemiparesis arm≈leg (mean distal MRC {arm_mean} vs {leg_mean})." } },
  { id: "DRV-MOT-004", stage: "derive", forEach: "side", when: fn("monoLeg"), code: "SIGN.MONOPARESIS_LEG", bodySide: "S", validation: "corrected_pending_recheck", review: `${MB} DRV-MOT-004`,
    text: { es: "Monoparesia crural {S} con brazos y pierna contralateral normales (descriptivo; hereda la clase UMN/LMN).", en: "{S} leg monoparesis with normal arms and contralateral leg (descriptive; inherits UMN/LMN class)." } },
  { id: "DRV-CTX-001", stage: "derive", forEach: "none", when: fn("aphasia"), code: "SIGN.APHASIA", bodySide: "none", validation: "corrected_pending_recheck", review: `${MB} DRV-CTX-001`,
    text: { es: "Afasia ({type}): hemisferio dominante para el lenguaje (cortical o perisilviano/subcortical).", en: "Aphasia ({type}): language-dominant hemisphere (cortical or perisylvian/subcortical)." } },
  { id: "DRV-CTX-002", stage: "derive", forEach: "none", when: fn("gaze"), code: "SIGN.CONJUGATE_GAZE_DEVIATION", bodySide: "none", validation: "corrected_pending_recheck", review: `${MB} DRV-CTX-002`,
    text: { es: "Desviación conjugada de la mirada hacia {toward}; su atribución (hemisferio vs tronco) depende del lado de la hemiparesia.", en: "Conjugate gaze deviation toward {toward}; attribution (hemisphere vs brainstem) depends on the hemiparesis side." } },
  { id: "DRV-CTX-003", stage: "derive", forEach: "side", when: fn("neglect"), code: "SIGN.NEGLECT", bodySide: "S", validation: "pending", review: `${MB} LOC-CTX-001(c)`,
    text: { es: "Heminegligencia/extinción del hemiespacio {S}: hemisferio no dominante contralateral.", en: "{S} hemispatial neglect/extinction: contralateral non-dominant hemisphere." } },
  { id: "DRV-AUT-001", stage: "derive", forEach: "side", when: fn("horner"), code: "SIGN.HORNER", bodySide: "S", validation: "corrected_pending_recheck", review: `${MB} DRV-AUT-001`,
    text: { es: "Ptosis parcial + miosis {S}: síndrome de Horner {S} (no localiza por sí solo; vía simpática ipsilateral).", en: "{S} partial ptosis + miosis: {S} Horner syndrome (not localizing alone; ipsilateral sympathetic pathway)." } },
  { id: "DRV-CN-010", stage: "derive", forEach: "side", when: fn("bulbar"), code: "SIGN.BULBAR_LMN_IX_X", bodySide: "S", validation: "corrected_pending_recheck", review: `${MB} DRV-CN-010`,
    text: { es: "Paladar asimétrico (débil {S}, úvula hacia el lado sano) con náusea ↓/disfagia/disfonía: IX–X {S} (núcleo ambiguo o nervio).", en: "Asymmetric palate ({S} weak, uvula toward the healthy side) with reduced gag/dysphagia/dysphonia: {S} CN IX–X (nucleus ambiguus or nerve)." } },
  { id: "DRV-CRB-001", stage: "derive", forEach: "side", when: fn("ataxia"), code: "SIGN.APPENDICULAR_ATAXIA", bodySide: "S", validation: "corrected_pending_recheck", review: `${MB} DRV-CRB-001`,
    text: { es: "Ataxia apendicular {S} (≥2 pruebas) con fuerza ≥4 y propiocepción/vibración no alteradas (excluye ataxia sensitiva): cerebelo/pedúnculo ipsilateral.", en: "{S} appendicular ataxia (≥2 tests) with strength ≥4 and preserved proprioception/vibration (sensory ataxia excluded): ipsilateral cerebellum/peduncle." } },
  { id: "DRV-CRB-002", stage: "derive", forEach: "none", when: fn("midlineAtaxia"), code: "SIGN.MIDLINE_ATAXIA", bodySide: "none", validation: "pending", review: `${MB} DRV-CRB-001`,
    text: { es: "Ataxia de tronco sin ataxia apendicular: vermis/línea media.", en: "Truncal ataxia without appendicular ataxia: vermis/midline." } },
  { id: "DRV-SEN-001", stage: "derive", forEach: "none", when: fn("level"), code: "SIGN.SENSORY_LEVEL", bodySide: "none", validation: "corrected_pending_recheck", review: `${MB} DRV-SEN-001`,
    text: { es: "Nivel sensitivo (por modalidad y lado; recalculado por el motor como primer segmento alterado), el más rostral en {level}.", en: "Sensory level (by modality and side; recomputed by the engine as first abnormal segment), most rostral at {level}." } },
  { id: "DRV-SEN-004", stage: "derive", forEach: "none", when: fn("dissocStt"), code: "SIGN.DISSOCIATED_SENSORY_LOSS", bodySide: "none", validation: "corrected_pending_recheck", review: `${MB} DRV-SEN-004`,
    text: { es: "Hipoestesia termoalgésica con vibración y posición normales: disociación espinotalámica (el tacto conservado no la descarta).", en: "Pain/temperature loss with normal vibration and position sense: spinothalamic dissociation (preserved touch does not exclude it)." } },
  { id: "DRV-SEN-007", stage: "derive", forEach: "none", when: fn("dissocDc"), code: "SIGN.DISSOCIATED_POSTERIOR_COLUMN", bodySide: "none", validation: "pending", review: `${MB} DRV-SEN-004`,
    text: { es: "Vibración/posición alteradas con dolor/temperatura normales: disociación de cordones posteriores.", en: "Vibration/position loss with normal pain/temperature: posterior-column dissociation." } },
  { id: "DRV-SEN-005", stage: "derive", forEach: "side", when: fn("crossed"), code: "SIGN.CROSSED_SENSORY_FACE_BODY", bodySide: "O", validation: "corrected_pending_recheck", review: `${MB} DRV-SEN-005`,
    text: { es: "Hipoestesia termoalgésica de la cara {S} y del cuerpo {O}: patrón cruzado (núcleo/tracto espinal del V {S} + espinotalámico ya cruzado).", en: "Pain/temperature loss on the {S} face and {O} body: crossed pattern ({S} spinal trigeminal nucleus/tract + already-crossed spinothalamic tract)." } },
  { id: "DRV-SEN-008", stage: "derive", forEach: "side", when: fn("sameSideHemi"), code: "SIGN.HEMISENSORY_FACE_BODY_SAME_SIDE", bodySide: "S", validation: "pending", review: `${MB} DRV-SEN-005`,
    text: { es: "Hemihipoestesia {S} de cara y cuerpo: por encima del cruce trigeminotalámico (protuberancia alta → corteza).", en: "{S} face-and-body hemisensory loss: above the trigeminothalamic crossing (upper pons → cortex)." } },
  { id: "DRV-SEN-006", stage: "derive", forEach: "side", when: fn("hemicord"), code: "SIGN.HEMICORD_SENSORY_DISSOCIATION", bodySide: "S", validation: "corrected_pending_recheck", review: `${MB} DRV-SEN-006`,
    text: { es: "Columnas posteriores {S} (nivel {dc_level}) y espinotalámico {O} (nivel {stt_level}, ≥1 segmento más caudal): disociación de hemimédula.", en: "{S} posterior columns (level {dc_level}) and {O} spinothalamic (level {stt_level}, ≥1 segment caudal): hemicord dissociation." } },
  { id: "DRV-RAD-005", stage: "derive", forEach: "side_root", when: fn("myotome"), code: "SIGN.MYOTOME_{ROOT}", bodySide: "S", validation: "corrected_pending_recheck", review: `${MB} DRV-RAD-005`,
    text: { es: "Debilidad en {affected} músculos de nervios distintos con raíz principal {root} y músculos de raíces vecinas ≥1 grado mejores ({controls} control(es) normales): miotomo {root} {S}.", en: "Weakness in {affected} muscles of different nerves with main root {root}, neighbouring-root muscles ≥1 grade better ({controls} normal control(s)): {S} {root} myotome." } },
  { id: "DRV-RAD-006", stage: "derive", forEach: "side_root", when: fn("dermatome"), code: "SIGN.DERMATOME_{ROOT}", bodySide: "S", validation: "corrected_pending_recheck", review: `${MB} DRV-RAD-006`,
    text: { es: "Alteración sensitiva limitada al dermatoma {root} {S} (mapas solapados; zonas autónomas como referencia).", en: "Sensory change confined to the {S} {root} dermatome (overlapping maps; autonomous zones as reference)." } },
  { id: "DRV-RAD-007", stage: "derive", forEach: "side", when: fn("multiNerve"), code: "SIGN.MULTI_NERVE_SAME_ROOT", bodySide: "S", validation: "corrected_pending_recheck", review: `${MB} DRV-RAD-007`,
    text: { es: "Músculos débiles de {nerves} nervios distintos con raíz común ({roots}): compatible con raíz o plexo/tronco.", en: "Weak muscles from {nerves} different nerves sharing root(s) {roots}: compatible with root or plexus/trunk." } },
  { id: "DRV-PN-010", stage: "derive", forEach: "side", when: fn("peroneal"), code: "SIGN.PERONEAL_MOTOR_PATTERN", bodySide: "S", validation: "corrected_pending_recheck", review: `${MB} DRV-PN-010`,
    text: { es: "Dorsiflexión, extensión del hallux y eversión débiles con inversión (pie en flexión plantar) ≥1 grado mejor y flexión plantar normal: patrón peroneo {S}.", en: "Weak dorsiflexion, hallux extension and eversion with inversion (foot plantarflexed) ≥1 grade better and normal plantarflexion: {S} peroneal pattern." } },
  { id: "DRV-PN-013", stage: "derive", forEach: "side", when: fn("deepPeroneal"), code: "SIGN.DEEP_PERONEAL_PATTERN", bodySide: "S", validation: "pending", review: `${MB} DRV-PN-010`,
    text: { es: "Dorsiflexión y extensión del hallux débiles con eversión normal: patrón peroneo profundo {S}.", en: "Weak dorsiflexion and hallux extension with normal eversion: {S} deep peroneal pattern." } },
  { id: "DRV-PN-011", stage: "derive", forEach: "side", when: fn("territoryLoss"), code: "SIGN.NERVE_TERRITORY_SENSORY_LOSS", bodySide: "S", validation: "corrected_pending_recheck", review: `${MB} DRV-PN-011`,
    text: { es: "Alteración sensitiva {S} limitada a territorio(s) nervioso(s): {nerves}.", en: "{S} sensory change confined to nerve territory(ies): {nerves}." } },
];

// ---------------------------------------------------------------- localize
const MCA_FLUENT = ["wernicke", "conduction", "transcortical_sensory", "anomic"];
const CST_PATH = (o: number): HL[] => [
  { atlas_id: "wm.{s}.corona_radiata", role: "pathway", order: o },
  { atlas_id: "wm.{s}.internal_capsule_posterior_limb", role: "pathway", order: o + 1 },
  { atlas_id: "bs.midbrain.{s}.corticospinal_tract", role: "pathway", order: o + 2 },
  { atlas_id: "bs.pons.{s}.corticospinal_tract", role: "pathway", order: o + 3 },
  { atlas_id: "bs.medulla.{s}.corticospinal_tract", role: "pathway", order: o + 4 },
  { atlas_id: "bs.medulla.m.pyramidal_decussation", role: "pathway", order: o + 5 },
];
const HEMI_EXPLAINS = ["/motor/**/{S}", "/reflexes/**/{S}", "/cranial_nerves/VII/lower_face/{S}", "/cranial_nerves/XII/deviation", "/speech/*", "/gait/*", "/gait/*/{S}", "/coordination/*/{S}"];
const VT_NOTE: Text = { es: " — territorio vascular compatible con el patrón (no implica etiología)", en: " — vascular territory compatible with the pattern (does not imply etiology)" };
const vt = (atlas_id: string, es: string, en: string) => ({ atlas_id, es: es + VT_NOTE.es, en: en + VT_NOTE.en });

export const LOCALIZE: LocRule[] = [
  { id: "LOC-CTX-001", stage: "localize", forEach: "side", validation: "corrected_pending_recheck", review: `${MB} LOC-CTX-001`,
    when: { all: [sign("SIGN.APHASIA", "any"), { any: [sign("SIGN.HEMIPARESIS_ARM_GT_LEG"), sign("SIGN.UMN_PATTERN")] }] },
    text: { es: "Afasia + hemiparesia {S}: corteza/sustancia blanca perisilviana del hemisferio dominante contralateral ({s}).", en: "Aphasia + {S} hemiparesis: perisylvian cortex/white matter of the contralateral dominant hemisphere ({s})." },
    hyp: { level: "cortex", lesionSide: "dominant", prior: 0, lesion_pattern: "focal",
      structure: { atlas_id: "ctx.{s}.lobe_frontal", es: "Corteza frontal perisilviana {s} (opérculo/Broca, precentral, campo ocular frontal)", en: "{s} frontal perisylvian cortex (operculum/Broca, precentral, frontal eye field)" },
      syndrome: { code: "SYN.DOMINANT_FRONTAL_PERISYLVIAN", es: "Síndrome frontal perisilviano dominante", en: "Dominant frontal perisylvian syndrome" },
      territory: vt("terr.mca.{s}.superior_division", "ACM {s}, división superior", "{s} MCA, superior division"),
      explains: ["/mental_status/language/*", ...HEMI_EXPLAINS, "/cranial_nerves/eom/gaze_deviation", "/cranial_nerves/eom/horizontal_gaze_palsy", "/sensory/**/{S}", "/sensory/cortical/**"],
      contradicts: [{ when: fn("gazeRel", { rel: "toward" }), kind: "hard" }],
      highlight: [
        { atlas_id: "ctx.{s}.precentral", role: "lesion" }, { atlas_id: "ctx.{s}.parsopercularis", role: "lesion" },
        { atlas_id: "ctx.{s}.parstriangularis", role: "lesion" }, { atlas_id: "ctx.{s}.caudalmiddlefrontal", role: "lesion" },
        { atlas_id: "terr.mca.{s}.superior_division", role: "territory" }, ...CST_PATH(1)],
      spans: [{ tract: "lateral_corticospinal", side: "o", role: "pathway", whole: true }],
      camera: { focus: "ctx.{s}.lobe_frontal", view: "lateral_{s}" }, layers: ["cortex", "vessels"],
      suggest: [{ pointer: "/sensory/cortical", es: "Grafestesia/estereognosia: extensión parietal (división inferior).", en: "Graphesthesia/stereognosis: parietal extension (inferior division)." },
        { pointer: "/cranial_nerves/II/visual_fields", es: "Campo visual: hemianopsia indicaría extensión posterior.", en: "Visual fields: hemianopia would indicate posterior extension." }] },
    variants: [{ when: { val: "/mental_status/language/aphasia_type", in: MCA_FLUENT }, set: {
      structure: { atlas_id: "ctx.{s}.lobe_temporal", es: "Corteza temporal perisilviana {s} (Wernicke: STG posterior; supramarginal si conducción)", en: "{s} perisylvian temporal cortex (Wernicke: posterior STG; supramarginal if conduction)" },
      syndrome: { code: "SYN.DOMINANT_TEMPOROPARIETAL_PERISYLVIAN", es: "Síndrome temporoparietal perisilviano dominante", en: "Dominant temporoparietal perisylvian syndrome" },
      territory: vt("terr.mca.{s}.inferior_division", "ACM {s}, división inferior", "{s} MCA, inferior division"),
      // MedBot registry round 2 §4: Wernicke = posterior STG/planum (grp_wernicke) ± bankssts; supramarginal only for conduction aphasia.
      highlight: [{ atlas_id: "ctx.{s}.grp_wernicke", role: "lesion" }, { atlas_id: "ctx.{s}.bankssts", role: "lesion" },
        { atlas_id: "ctx.{s}.supramarginal", role: "lesion", when: { val: "/mental_status/language/aphasia_type", in: ["conduction"] } },
        { atlas_id: "terr.mca.{s}.inferior_division", role: "territory" }, ...CST_PATH(1)],
      camera: { focus: "ctx.{s}.lobe_temporal", view: "lateral_{s}" } } }] },

  { id: "LOC-CTX-002", stage: "localize", forEach: "side", validation: "pending", review: `${MB} LOC-CTX-001(c)`,
    when: { all: [sign("SIGN.NEGLECT"), { any: [sign("SIGN.HEMIPARESIS_ARM_GT_LEG"), sign("SIGN.UMN_PATTERN")] }, { not: sign("SIGN.APHASIA", "any") }] },
    text: { es: "Heminegligencia + hemiparesia {S} sin afasia: corteza del hemisferio no dominante contralateral ({s}).", en: "Neglect + {S} hemiparesis without aphasia: contralateral non-dominant hemisphere cortex ({s})." },
    hyp: { level: "cortex", lesionSide: "contra", prior: 0, lesion_pattern: "focal",
      structure: { atlas_id: "ctx.{s}.lobe_parietal", es: "Corteza frontoparietal {s} (no dominante)", en: "{s} frontoparietal cortex (non-dominant)" },
      syndrome: { code: "SYN.NONDOMINANT_HEMISPHERE", es: "Síndrome hemisférico no dominante", en: "Non-dominant hemisphere syndrome" },
      territory: vt("terr.mca.{s}.territory", "ACM {s}", "{s} MCA"),
      explains: ["/mental_status/**", ...HEMI_EXPLAINS, "/cranial_nerves/eom/*", "/sensory/**", "/cranial_nerves/II/**"],
      contradicts: [{ when: fn("gazeRel", { rel: "toward" }), kind: "hard" }],
      highlight: [{ atlas_id: "ctx.{s}.inferiorparietal", role: "lesion" }, { atlas_id: "ctx.{s}.supramarginal", role: "lesion" }, { atlas_id: "ctx.{s}.precentral", role: "lesion" }, { atlas_id: "terr.mca.{s}.territory", role: "territory" }, ...CST_PATH(1)],
      camera: { focus: "ctx.{s}.lobe_parietal", view: "lateral_{s}" }, layers: ["cortex", "vessels"] } },

  { id: "LOC-SUB-001", stage: "localize", forEach: "side", validation: "corrected_pending_recheck", review: `${MB} LOC-SUB-001`,
    when: { all: [sign("SIGN.UMN_PATTERN"), { any: [sign("SIGN.HEMIPARESIS_EQUAL"), sign("SIGN.HEMIPARESIS_ARM_GT_LEG"), sign("SIGN.HEMIPARESIS_LEG_GT_ARM")] }] },
    text: { es: "Hemiparesia motora pura {S}: tracto corticoespinal {s} entre corona radiata y pirámide (cápsula interna, base protuberancial, pedúnculo o pirámide).", en: "{S} pure motor hemiparesis: {s} corticospinal tract between corona radiata and pyramid (internal capsule, basis pontis, peduncle or pyramid)." },
    hyp: { level: "subcortical", lesionSide: "contra", prior: 0, lesion_pattern: "focal",
      structure: { atlas_id: "wm.{s}.internal_capsule_posterior_limb", es: "Tracto corticoespinal {s} (p. ej. brazo posterior de la cápsula interna)", en: "{s} corticospinal tract (e.g. internal capsule posterior limb)" },
      syndrome: { code: "SYN.PURE_MOTOR_HEMIPARESIS", es: "Hemiparesia motora pura", en: "Pure motor hemiparesis" },
      territory: vt("terr.mca.{s}.lenticulostriate", "Perforantes lenticuloestriadas {s} (pequeño vaso)", "{s} lenticulostriate perforators (small vessel)"),
      explains: HEMI_EXPLAINS,
      contradicts: [{ when: sign("SIGN.APHASIA", "any"), kind: "incompatible" }, { when: fn("gazeRel", { rel: "away" }), kind: "incompatible" }, { when: sign("SIGN.NEGLECT"), kind: "incompatible" }],
      highlight: [{ atlas_id: "wm.{s}.internal_capsule_posterior_limb", role: "lesion" }, { atlas_id: "wm.{s}.corona_radiata", role: "lesion" }, { atlas_id: "bs.pons.{s}.corticospinal_tract", role: "lesion" }, { atlas_id: "terr.mca.{s}.lenticulostriate", role: "territory" }],
      camera: { focus: "wm.{s}.internal_capsule_posterior_limb", view: "superior" }, layers: ["subcortical", "brainstem"] } },

  { id: "LOC-BS-031", stage: "localize", forEach: "side", validation: "corrected_pending_recheck", review: `${MB} LOC-BS-031`,
    when: { all: [
      { any: [sign("SIGN.CROSSED_SENSORY_FACE_BODY"), fn("crossed"), { fn: "level", args: { modalities: ["pain_temp"], side: "O" } }] },
      { atLeast: 2, of: [sign("SIGN.HORNER"), sign("SIGN.BULBAR_LMN_IX_X"), sign("SIGN.APPENDICULAR_ATAXIA"), { val: "/cranial_nerves/eom/nystagmus/present", in: ["present"] }, { val: "/gait/lateropulsion", in: ["{S}"] }] }] },
    text: { es: "Cara {S} + cuerpo {O} (dolor/temperatura) con Horner, IX–X, ataxia y/o nistagmo/lateropulsión {S}, sin paresia: bulbo lateral {s} (Wallenberg).", en: "{S} face + {O} body (pain/temperature) with {S} Horner, CN IX–X, ataxia and/or nystagmus/lateropulsion, without weakness: {s} lateral medulla (Wallenberg)." },
    hyp: { level: "brainstem", sublevel: "medulla", lesionSide: "ipsi", prior: 0, lesion_pattern: "focal",
      structure: { atlas_id: "bs.medulla.{s}.lateral_group", es: "Bulbo lateral {s}", en: "{s} lateral medulla" },
      syndrome: { code: "SYN.LATERAL_MEDULLARY", es: "Síndrome bulbar lateral (Wallenberg)", en: "Lateral medullary syndrome (Wallenberg)" },
      territory: vt("terr.pica.{s}.main", "Arteria vertebral (V4)/PICA {s}", "{s} vertebral artery (V4)/PICA"),
      explains: ["/cranial_nerves/eyelids/ptosis/{S}", "/cranial_nerves/pupils/**", "/cranial_nerves/eom/nystagmus", "/cranial_nerves/eom/skew_deviation", "/cranial_nerves/eom/diplopia", "/cranial_nerves/V/**/{S}", "/cranial_nerves/IX_X/**", "/speech/*", "/sensory/overall/pain_temp", "/sensory/patterns/hemibody", "/sensory/patterns/crossed", "/sensory/regions/pain_temp/**/{O}", "/sensory/level/pain_temp/{O}", "/coordination/**/{S}", "/coordination/truncal_ataxia", "/gait/**"],
      contradicts: [{ when: sign("SIGN.UMN_PATTERN", "O"), kind: "soft" }, { when: { val: "/cranial_nerves/XII/deviation", in: ["{S}"] }, kind: "soft" }],
      highlight: [
        { atlas_id: "bs.medulla.{s}.spinal_trigeminal_nucleus", role: "lesion" }, { atlas_id: "bs.medulla.{s}.spinothalamic_tract", role: "lesion" },
        { atlas_id: "bs.medulla.{s}.nucleus_ambiguus", role: "lesion" }, { atlas_id: "bs.medulla.{s}.inferior_cerebellar_peduncle", role: "lesion" },
        { atlas_id: "bs.medulla.{s}.descending_sympathetic", role: "lesion" }, { atlas_id: "bs.medulla.{s}.vestibular_nuclei", role: "lesion" },
        { atlas_id: "terr.pica.{s}.main", role: "territory" },
        { atlas_id: "bs.medulla.{s}.corticospinal_tract", role: "spared", when: sign("SIGN.NO_PYRAMIDAL_SIGNS", "any") },
        { atlas_id: "bs.medulla.{s}.medial_lemniscus", role: "spared", when: { val: "/sensory/overall/proprioception", in: ["normal"] } }],
      camera: { focus: "bs.medulla.{s}.lateral_group", view: "lateral_{s}" }, layers: ["brainstem", "vessels"],
      suggest: [{ pointer: "/cranial_nerves/eom/skew_deviation", es: "Skew / reacción de inclinación ocular: apoya lesión bulbar lateral.", en: "Skew / ocular tilt reaction: supports lateral medullary lesion." },
        { pointer: "/cranial_nerves/XII/deviation", es: "Lengua y fuerza contralateral: componente bulbar medial.", en: "Tongue and contralateral strength: medial medullary component." }] } },

  { id: "LOC-BS-021", stage: "localize", forEach: "side", validation: "corrected_pending_recheck", review: `${MB} LOC-BS-021`,
    when: { any: [
      { all: [{ any: [{ val: "/cranial_nerves/VII/forehead/{S}", in: ["weak"] }, { val: "/cranial_nerves/VIII/hearing/{S}", in: ["reduced", "absent"] }] }, { any: [sign("SIGN.APPENDICULAR_ATAXIA"), sign("SIGN.CROSSED_SENSORY_FACE_BODY")] }] },
      { all: [sign("SIGN.CROSSED_SENSORY_FACE_BODY"), sign("SIGN.APPENDICULAR_ATAXIA")] }] },
    text: { es: "Alternativa: protuberancia lateral inferior {s} (AICA): exige VII periférico (incluye frente) y/o hipoacusia {S}.", en: "Alternative: {s} lateral inferior pons (AICA): requires {S} peripheral CN VII (forehead included) and/or hearing loss." },
    hyp: { level: "brainstem", sublevel: "pons", lesionSide: "ipsi", prior: 0, lesion_pattern: "focal",
      structure: { atlas_id: "bs.pons.{s}.middle_cerebellar_peduncle", es: "Protuberancia lateral inferior {s}", en: "{s} lateral inferior pons" },
      syndrome: { code: "SYN.LATERAL_INFERIOR_PONTINE", es: "Síndrome pontino lateral inferior (AICA)", en: "Lateral inferior pontine syndrome (AICA)" },
      territory: vt("terr.aica.{s}.main", "AICA {s}", "{s} AICA"),
      explains: ["/cranial_nerves/eyelids/ptosis/{S}", "/cranial_nerves/pupils/**", "/cranial_nerves/eom/**", "/cranial_nerves/V/**/{S}", "/cranial_nerves/VII/**/{S}", "/cranial_nerves/VIII/**", "/speech/*", "/sensory/overall/pain_temp", "/sensory/patterns/hemibody", "/sensory/patterns/crossed", "/coordination/**/{S}", "/coordination/truncal_ataxia", "/gait/**"],
      contradicts: [{ when: { val: "/cranial_nerves/VII/forehead/{S}", in: ["normal"] }, kind: "soft" }, { when: { val: "/cranial_nerves/VIII/hearing/{S}", in: ["normal"] }, kind: "soft" }],
      highlight: [{ atlas_id: "bs.pons.{s}.middle_cerebellar_peduncle", role: "lesion" }, { atlas_id: "bs.pons.{s}.facial_motor_nucleus", role: "lesion" }, { atlas_id: "terr.aica.{s}.main", role: "territory" }],
      camera: { focus: "bs.pons.m.gross", view: "lateral_{s}" }, layers: ["brainstem", "vessels"] } },

  { id: "LOC-SC-002", stage: "localize", forEach: "side", validation: "corrected_pending_recheck", review: `${MB} LOC-SC-002`,
    when: { atLeast: 2, of: [sign("SIGN.UMN_PATTERN"), { fn: "level", args: { modalities: ["vibration", "proprioception"], side: "S" } }, { fn: "level", args: { modalities: ["pain_temp"], side: "O" } }] },
    text: { es: "UMN y cordones posteriores {S} con espinotalámico {O}: hemisección medular {s}; segmento {range} = intersección de niveles (±1).", en: "{S} UMN and posterior columns with {O} spinothalamic loss: {s} cord hemisection; segment {range} = intersection of levels (±1)." },
    hyp: { level: "spinal_cord", lesionSide: "ipsi", span: "hemicord", prior: 0, lesion_pattern: "hemisection",
      structure: { atlas_id: "sc.{from}.{s}.hemicord", es: "Hemimédula {s} {range}", en: "{s} hemicord {range}" },
      syndrome: { code: "SYN.BROWN_SEQUARD", es: "Síndrome de Brown-Séquard (hemisección medular)", en: "Brown-Séquard syndrome (cord hemisection)" }, territory: null,
      explains: ["/motor/**/{S}", "/reflexes/**/{S}", "/sensory/**", "/coordination/*/{S}", "/gait/**"],
      contradicts: [],
      highlight: [{ atlas_id: "sc.{from}.{s}.lateral_corticospinal", role: "pathway", order: 1 }, { atlas_id: "sc.{from}.{s}.fasciculus_gracilis", role: "pathway", order: 2 }, { atlas_id: "sc.{from}.{s}.lateral_spinothalamic", role: "pathway", order: 3 }],
      spans: [{ tract: "hemicord", side: "s", role: "lesion" }],
      camera: { focus: "sc.{from}.m.cord", view: "posterior" }, layers: ["spinal_cord"],
      suggest: [{ pointer: "/sensory/regions/pain_temp", es: "Banda ipsilateral de pérdida de todas las modalidades y signos LMN segmentarios precisan el nivel.", en: "Ipsilateral band of all-modality loss and segmental LMN signs refine the level." }] } },

  { id: "LOC-SC-001", stage: "localize", forEach: "none", validation: "corrected_pending_recheck", review: `${MB} LOC-SC-001`,
    when: { all: [fn("level"), { any: [sign("SIGN.UMN_PATTERN", "any"), { all: [fn("weakIn", { side: "L", limb: "leg" }), fn("weakIn", { side: "R", limb: "leg" })] }] }] },
    text: { es: "Nivel sensitivo + paresia/UMN de miembros inferiores: médula transversa {range} (1–2 segmentos por encima del nivel termoalgésico).", en: "Sensory level + lower-limb weakness/UMN: transverse cord {range} (1–2 segments above the pain/temperature level)." },
    hyp: { level: "spinal_cord", lesionSide: "bilateral", span: "transverse", prior: 0, lesion_pattern: "transverse",
      structure: { atlas_id: "sc.{from}.m.cord", es: "Médula {range} (transversa)", en: "Cord {range} (transverse)" }, syndrome: null, territory: null,
      explains: ["/motor/**", "/reflexes/**", "/sensory/**", "/coordination/**", "/gait/**"],
      contradicts: [{ when: fn("legNormal", { side: "L" }), kind: "soft" }, { when: fn("legNormal", { side: "R" }), kind: "soft" },
        { when: { all: [fn("level", { modalities: ["pain_temp"], side: "L" }), { not: fn("level", { modalities: ["pain_temp"], side: "R" }) }] }, kind: "soft" },
        { when: { all: [fn("level", { modalities: ["vibration"], side: "R" }), { not: fn("level", { modalities: ["vibration"], side: "L" }) }] }, kind: "soft" }],
      highlight: [{ atlas_id: "sc.{from}.m.cord", role: "lesion" }],
      camera: { focus: "sc.{from}.m.cord", view: "posterior" }, layers: ["spinal_cord"] } },

  { id: "LOC-PLX-002", stage: "localize", forEach: "side", validation: "corrected_pending_recheck", review: `${MB} LOC-PLX-002`,
    when: { all: [sign("SIGN.MULTI_NERVE_SAME_ROOT"), fn("weakIn", { limb: "leg", min: 2, definite: false })] },
    text: { es: "Alternativa de baja certeza: plexo lumbosacro/tronco lumbosacro {s} (≥2 nervios con raíz común; sin paraespinales no se distingue de raíz).", en: "Low-certainty alternative: {s} lumbosacral plexus/trunk (≥2 nerves sharing a root; indistinguishable from root without paraspinals)." },
    hyp: { level: "plexus", lesionSide: "ipsi", prior: 0, lesion_pattern: "focal",
      structure: { atlas_id: "pns.lumbosacral.{s}.plexus", es: "Plexo lumbosacro {s} (tronco lumbosacro)", en: "{s} lumbosacral plexus (lumbosacral trunk)" }, syndrome: null, territory: null,
      explains: ["/motor/groups/*/{S}", "/reflexes/deep_tendon/*/{S}", "/sensory/regions/**/{S}", "/sensory/overall/*", "/gait/*", "/gait/*/{S}"],
      // single-root myotome with neighbour roots spared: less parsimonious for plexus (MedBot RAD-007/PLX-002 "low certainty")
      contradicts: [{ when: { any: RADIC_ROOTS.filter((r) => r.plexus === "lumbosacral").map((r) => sign(`SIGN.MYOTOME_${r.root}`)) }, kind: "soft" }],
      highlight: [{ atlas_id: "pns.lumbosacral.{s}.plexus", role: "lesion" }],
      camera: { focus: "pns.lumbosacral.{s}.plexus", view: "posterior" }, layers: ["peripheral_nerves"] } },

  { id: "LOC-PN-010", stage: "localize", forEach: "side", validation: "corrected_pending_recheck", review: `${MB} LOC-PN-010`,
    when: { all: [{ any: [sign("SIGN.PERONEAL_MOTOR_PATTERN"), fn("weakIn", { groups: ["ankle_dorsiflexion", "hallux_extension", "ankle_eversion"], min: 2 })] }, { not: sign("SIGN.UMN_PATTERN") }] },
    text: { es: "Músculos peroneos débiles ± pérdida sensitiva peronea {S}: n. peroneo común {s}; la cabeza del peroné es la región más frecuente (prior), no un hallazgo.", en: "{S} weak peroneal muscles ± peroneal sensory loss: {s} common peroneal nerve; the fibular head is the most frequent site (prior), not a finding." },
    hyp: { level: "peripheral_nerve", lesionSide: "ipsi", prior: 1, lesion_pattern: "focal",
      structure: { atlas_id: "pns.lumbosacral.{s}.common_peroneal", es: "N. peroneo común {s} (región más frecuente: cabeza del peroné)", en: "{s} common peroneal nerve (most frequent site: fibular head)" },
      syndrome: { code: "SYN.COMMON_PERONEAL_NEUROPATHY", es: "Mononeuropatía del peroneo común", en: "Common peroneal mononeuropathy" }, territory: null,
      explains: ["/motor/groups/ankle_dorsiflexion/{S}", "/motor/groups/hallux_extension/{S}", "/motor/groups/ankle_eversion/{S}", "/sensory/regions/*/n.superficial_peroneal/{S}", "/sensory/regions/*/n.deep_peroneal/{S}", "/sensory/regions/*/L5/{S}", "/sensory/overall/*", "/gait/pattern", "/gait/heel_walk/{S}"],
      contradicts: ["ankle_inversion", "hip_abduction", "knee_flexion", "ankle_plantarflexion"].map((g) => ({ when: fn("weakIn", { groups: [g], definite: false }), kind: "incompatible" as const })),
      highlight: [{ atlas_id: "pns.lumbosacral.{s}.common_peroneal", role: "lesion" }, { atlas_id: "pns.lumbosacral.{s}.deep_peroneal", role: "pathway", order: 1 }, { atlas_id: "pns.lumbosacral.{s}.superficial_peroneal", role: "pathway", order: 2 },
        { atlas_id: "pns.lumbosacral.{s}.tibial", role: "spared", when: { val: "/motor/groups/ankle_inversion/{S}", in: ["5"] } }],
      camera: { focus: "pns.lumbosacral.{s}.common_peroneal", view: "lateral_{s}" }, layers: ["peripheral_nerves"],
      suggest: [{ pointer: "/motor/groups/ankle_inversion", es: "Reexplorar inversión con el pie en flexión plantar (tibial posterior).", en: "Re-test inversion with the foot plantarflexed (tibialis posterior)." },
        { pointer: "/sensory/regions/pain_temp/n.tibial_plantar", es: "Sensibilidad plantar y flexión plantar: descartan ciático/tibial.", en: "Plantar sensation and plantarflexion: exclude sciatic/tibial." }] } },

  { id: "LOC-PN-012", stage: "localize", forEach: "side", validation: "corrected_pending_recheck", review: `${MB} LOC-PN-012`,
    when: { all: [{ any: [sign("SIGN.PERONEAL_MOTOR_PATTERN"), fn("weakIn", { groups: ["ankle_dorsiflexion", "hallux_extension", "ankle_eversion"], min: 2 })] }, { not: sign("SIGN.UMN_PATTERN") }] },
    text: { es: "Diferencial siempre presente: n. ciático {s}, división peronea (indistinguible del peroneo común sin EMG).", en: "Always-present differential: {s} sciatic nerve, peroneal division (indistinguishable from common peroneal without EMG)." },
    hyp: { level: "peripheral_nerve", lesionSide: "ipsi", prior: 0, lesion_pattern: "focal",
      structure: { atlas_id: "pns.lumbosacral.{s}.sciatic", es: "N. ciático {s}, división peronea", en: "{s} sciatic nerve, peroneal division" }, syndrome: null, territory: null,
      explains: ["/motor/groups/ankle_dorsiflexion/{S}", "/motor/groups/hallux_extension/{S}", "/motor/groups/ankle_eversion/{S}", "/motor/groups/knee_flexion/{S}", "/sensory/regions/*/n.superficial_peroneal/{S}", "/sensory/regions/*/n.deep_peroneal/{S}", "/sensory/regions/*/L5/{S}", "/sensory/overall/*", "/gait/pattern", "/gait/heel_walk/{S}"],
      contradicts: [...["ankle_inversion", "hip_abduction"].map((g) => ({ when: fn("weakIn", { groups: [g], definite: false }), kind: "incompatible" as const })),
        { when: { val: "/motor/groups/knee_flexion/{S}", in: ["5"] }, kind: "soft" as const }], // biceps short head (peroneal division) spared
      highlight: [{ atlas_id: "pns.lumbosacral.{s}.sciatic", role: "lesion" }],
      camera: { focus: "pns.lumbosacral.{s}.sciatic", view: "posterior" }, layers: ["peripheral_nerves"] } },

  // Radiculopathies: one rule per root, generated from data/roots.ts.
  ...RADIC_ROOTS.map((r): LocRule => ({
    id: r.locRule, stage: "localize", forEach: "side", root: r.root, validation: "corrected_pending_recheck", review: `${MB} LOC-RAD-051`,
    when: { all: [{ any: [sign(`SIGN.MYOTOME_${r.root}`), fn("mainRootWeak")] }, { not: sign("SIGN.UMN_PATTERN") }] },
    text: { es: "Debilidad en músculos de raíz {root} {S} (miotomo de ≥2 nervios si presente; dermatoma y reflejo solo de apoyo): raíz {root} {s}.", en: "{S} weakness in {root}-root muscles (≥2-nerve myotome if present; dermatome and reflex supportive only): {s} {root} root." },
    hyp: { level: "root", lesionSide: "ipsi", span: "root", prior: r.prior, lesion_pattern: "focal",
      structure: { atlas_id: `pns.${r.plexus}.{s}.root_{root}`, es: "Raíz {root} {s}", en: "{s} {root} root" },
      syndrome: { code: `SYN.RADICULOPATHY_${r.root}`, es: `Radiculopatía ${r.root}`, en: `${r.root} radiculopathy` }, territory: null,
      explains: ["/motor/groups/{ROOT_MUSCLES}/{S}", ...r.reflexes.map((x) => `/reflexes/deep_tendon/${x}/{S}`), `/sensory/regions/*/${r.root}/{S}`,
        ...r.overlapTerritories.map((t) => `/sensory/regions/*/${t}/{S}`), "/sensory/overall/*", ...r.gait.map((g) => g === "pattern" ? "/gait/pattern" : `/gait/${g}/{S}`)],
      contradicts: [{ when: fn("mainRootSpared"), kind: "soft" }, ...(r.reflexContradicts ? [{ when: fn("rootReflexNormal", { reflexes: r.reflexes }), kind: "soft" as const }] : [])],
      highlight: [{ atlas_id: `pns.${r.plexus}.{s}.root_{root}`, role: "lesion" }],
      camera: { focus: `pns.${r.plexus}.{s}.root_{root}`, view: "posterior" }, layers: ["peripheral_nerves"],
      suggest: r.root === "L5" ? [{ pointer: "/motor/groups/hip_extension", es: "Glúteo mayor (S1) y marcha de puntillas: L5 vs S1.", en: "Gluteus maximus (S1) and toe walking: L5 vs S1." },
        { pointer: "/gait/toe_walk", es: "Marcha de puntillas (S1).", en: "Toe walking (S1)." }] : [] },
  })),
];

export const RANK_RULE = { id: "RNK-PARS-001", validation: "corrected_pending_recheck" as Validation, review: `${MB} RNK-PARS-001`,
  weights: { explained: 1, unexplained: 1, hard: 3, incompatible: 1, soft: 0.5 } };
export const NRM_RULE = { id: "NRM-SIDE-001", validation: "corrected_pending_recheck" as Validation, review: `${MB} NRM-SIDE-001` };
export const RULES: Rule[] = [...DERIVE, ...LOCALIZE];
