// NeuroLoc ruleset 0.4.0 — declarative data. Each rule: id, stage, iteration, condition tree
// (all/any/atLeast/not over value checks, derived signs and named predicates from
// predicates.ts), output template and bilingual text template.
// medical_validation per docs/medical-review.md ("01-data-contract v0 — revisión MedBot").
import { RADIC_ROOTS } from "./data/roots.ts";
import { B03_RULES } from "./rules-b03.ts";
import { CENTRAL_RULES } from "./rules-central.ts";
import { SIGN_RULES, connectSigns } from "./signs.ts";

import { PNS_DERIVE, PNS_RULES } from "./rules-pns.ts";
import { COARSE_RULES } from "./rules-coarse.ts";
import { COGNITION_RULES } from "./rules-cognition.ts";
import { SYNDROME_RULES } from "./rules-syndromes.ts";
import { CALIBRATION } from "./calibration.ts";
import { ROOT_AREAS, areaGlobs } from "./sensory.ts";
import { MB, HEMI_SENSORY, ISO_ARM, ISO_ARM_UMN, ISO_ARM_STRUCT, fn, sign, type Cond, type Text, type Validation, type DeriveRule, type HL, type HypTemplate, type LocRule, type Rule } from "./dsl.ts";
import { PN } from "./families/pn.ts";
/** 0.9.0 MedBot PR #8: radicular marker in a limb (bound side) = a dermatome with sensory loss, or a SEGMENTAL reflex change (one
 *  root reflex reduced while another reflex of the same limb is normal; uniform hyporeflexia is not segmental). */
const ARM_DTR_ = ["biceps", "brachioradialis", "triceps"], LEG_DTR_ = ["patellar", "achilles"];
const RADIC_MARKER = (limb: "arm" | "leg"): Cond => {
  const derm = limb === "arm" ? ["C5", "C6", "C7", "C8", "T1"] : ["L2", "L3", "L4", "L5", "S1"];
  const dtr = limb === "arm" ? ARM_DTR_ : LEG_DTR_;
  return { any: [fn("sensIs", { side: "S", regions: derm, is: "abnormal" }),
    ...dtr.map((r) => ({ all: [fn("dtrIs", { side: "S", reflex: r, is: "reduced" }), fn("dtrIs", { side: "S", reflexes: dtr.filter((x) => x !== r), is: "normal" })] }))] };
};
export type { Cond, Text, Validation, DeriveRule, HL, HypTemplate, LocRule, Rule, DiscRef, Discriminator } from "./dsl.ts";

// ---------------------------------------------------------------- derive
export const DERIVE: DeriveRule[] = [
  { id: "DRV-UMN-001", stage: "derive", forEach: "side", when: fn("umn"), code: "SIGN.UMN_PATTERN", bodySide: "S", validation: "corrected_pending_recheck", review: `${MB} DRV-UMN-001`,
    text: { es: "Debilidad {S_lado} con signos de primera motoneurona: compatible con afectación de la vía corticoespinal.", en: "{S} weakness with upper motor neuron signs ({n_strong} strong, {n_support} supportive; hyperreflexia and clonus count as one group)." } },
  { id: "DRV-UMN-002", stage: "derive", forEach: "side", when: fn("noUmn"), code: "SIGN.NO_UMN_SIGNS", bodySide: "S", validation: "pending", review: `${MB} DRV-LMN-001`,
    text: { es: "Debilidad {S_lado} sin signos de primera motoneurona (plantar flexor): por sí sola no permite localizar.", en: "{S} weakness without an upper motor neuron pattern (flexor plantar examined); not localizing by itself." } },
  { id: "DRV-LMN-001", stage: "derive", forEach: "side", when: fn("lmn"), code: "SIGN.LMN_PATTERN", bodySide: "S", validation: "corrected_pending_recheck", review: `${MB} DRV-LMN-001`,
    text: { es: "Debilidad {S_lado} clara con signos de segunda motoneurona (arreflexia o reflejo menor que el del otro lado, atrofia o fasciculaciones; la hipotonía solo apoya).", en: "Definite {S} weakness with lower motor neuron signs (areflexia or a reflex lower than the other side, atrophy or fasciculations; hypotonia only supports)." } },
  { id: "DRV-MOT-000", stage: "derive", forEach: "none", when: fn("noPyramidal"), code: "SIGN.NO_PYRAMIDAL_SIGNS", bodySide: "none", validation: "corrected_pending_recheck", review: `${MB} DRV-MOT-000`,
    text: { es: "Fuerza normal en los cuatro miembros y plantares no extensores: sin signos de afectación piramidal (no prueba que la vía esté indemne).", en: "Normal strength in all four limbs and non-extensor plantars: no pyramidal signs (does not prove the tract is intact)." } },
  { id: "DRV-MOT-002", stage: "derive", forEach: "side", when: fn("hemiparesis", { mode: "arm_gt_leg" }), code: "SIGN.HEMIPARESIS_ARM_GT_LEG", bodySide: "S", validation: "corrected_pending_recheck", review: `${MB} DRV-MOT-002`,
    text: { es: "Hemiparesia {S_f} de predominio braquial: el brazo está más afectado que la pierna (fuerza distal media: brazo {arm_mean}, pierna {leg_mean}); cara inferior afectada: {face}.", en: "{S} arm-predominant hemiparesis (mean distal MRC arm {arm_mean} vs leg {leg_mean}); lower face involved: {face}." } },
  { id: "DRV-MOT-003", stage: "derive", forEach: "side", when: fn("hemiparesis", { mode: "leg_gt_arm" }), code: "SIGN.HEMIPARESIS_LEG_GT_ARM", bodySide: "S", validation: "pending", review: `${MB} DRV-MOT-002`,
    text: { es: "Hemiparesia {S_f} de predominio crural: la pierna está más afectada que el brazo (fuerza distal media: pierna {leg_mean}, brazo {arm_mean}).", en: "{S} leg-predominant hemiparesis (mean distal MRC arm {arm_mean} vs leg {leg_mean})." } },
  { id: "DRV-MOT-005", stage: "derive", forEach: "side", when: fn("hemiparesis", { mode: "equal" }), code: "SIGN.HEMIPARESIS_EQUAL", bodySide: "S", validation: "pending", review: `${MB} DRV-MOT-002`,
    text: { es: "Hemiparesia {S_f} proporcionada: brazo y pierna afectados de forma parecida (fuerza distal media: brazo {arm_mean}, pierna {leg_mean}).", en: "{S} proportional hemiparesis arm≈leg (mean distal MRC {arm_mean} vs {leg_mean})." } },
  { id: "DRV-MOT-004", stage: "derive", forEach: "side", when: fn("monoLeg"), code: "SIGN.MONOPARESIS_LEG", bodySide: "S", validation: "corrected_pending_recheck", review: `${MB} DRV-MOT-004`,
    text: { es: "Monoparesia crural {S_f} con brazos y pierna contralateral normales (descriptivo; el tipo de motoneurona lo indican los demás signos).", en: "{S} leg monoparesis with normal arms and contralateral leg (descriptive; inherits UMN/LMN class)." } },
  { id: "DRV-MOT-006", stage: "derive", forEach: "side", when: fn("monoArm"), code: "SIGN.MONOPARESIS_ARM", bodySide: "S", validation: "pending", review: "0.9.2 NeuroQA overconfidence round (pending MedBot)",
    text: { es: "Monoparesia braquial {S_f}: debilidad de un brazo sin debilidad en el otro brazo ni en las piernas (descriptivo; los miembros no explorados no cuentan).", en: "{S} arm monoparesis: one arm weak, other arm and both legs not weak (descriptive; unexamined limbs are not counted)." } },
  { id: "DRV-CTX-001", stage: "derive", forEach: "none", when: fn("aphasia"), code: "SIGN.APHASIA", bodySide: "none", validation: "corrected_pending_recheck", review: `${MB} DRV-CTX-001`,
    text: { es: "Afasia {type}: hemisferio dominante para el lenguaje (cortical o perisilviano/subcortical).", en: "{type} aphasia: language-dominant hemisphere (cortical or perisylvian/subcortical)." } },
  { id: "DRV-CTX-002", stage: "derive", forEach: "none", when: fn("gaze"), code: "SIGN.CONJUGATE_GAZE_DEVIATION", bodySide: "none", validation: "corrected_pending_recheck", review: `${MB} DRV-CTX-002`,
    text: { es: "Desviación conjugada de la mirada {toward}; su atribución (hemisferio vs tronco) depende del lado de la hemiparesia.", en: "Conjugate gaze deviation toward {toward}; attribution (hemisphere vs brainstem) depends on the hemiparesis side." } },
  { id: "DRV-CTX-003", stage: "derive", forEach: "side", when: fn("neglect"), code: "SIGN.NEGLECT", bodySide: "S", validation: "pending", review: `${MB} LOC-CTX-001(c)`,
    text: { es: "Heminegligencia/extinción del hemiespacio {S}: hemisferio contralateral (habitualmente el no dominante; se comprueba la dominancia).", en: "{S} hemispatial neglect/extinction: contralateral hemisphere (usually non-dominant; dominance is checked)." } },
  { id: "DRV-AUT-001", stage: "derive", forEach: "side", when: fn("horner"), code: "SIGN.HORNER", bodySide: "S", validation: "corrected_pending_recheck", review: `${MB} DRV-AUT-001`,
    text: { es: "Ptosis parcial y miosis {S_lado}: síndrome de Horner {S} (no localiza por sí solo; vía simpática ipsilateral).", en: "{S} partial ptosis + miosis: {S} Horner syndrome (not localizing alone; ipsilateral sympathetic pathway)." } },
  { id: "DRV-CN-010", stage: "derive", forEach: "side", when: fn("bulbar"), code: "SIGN.BULBAR_LMN_IX_X", bodySide: "S", validation: "corrected_pending_recheck", review: `${MB} DRV-CN-010`,
    text: { es: "Paladar asimétrico (débil {S_lado}, úvula hacia el lado sano) con náusea disminuida/disfagia/disfonía: IX–X {S_lado} (núcleo ambiguo o nervio).", en: "Asymmetric palate ({S} weak, uvula toward the healthy side) with reduced gag/dysphagia/dysphonia: {S} CN IX–X (nucleus ambiguus or nerve)." } },
  { id: "DRV-CRB-001", stage: "derive", forEach: "side", when: fn("ataxia"), code: "SIGN.APPENDICULAR_ATAXIA", bodySide: "S", validation: "corrected_pending_recheck", review: `${MB} DRV-CRB-001`,
    text: { es: "Ataxia apendicular {S_f} (≥2 pruebas) con fuerza ≥4 y propiocepción/vibración no alteradas (excluye ataxia sensitiva): cerebelo/pedúnculo ipsilateral.", en: "{S} appendicular ataxia (≥2 tests) with strength ≥4 and preserved proprioception/vibration (sensory ataxia excluded): ipsilateral cerebellum/peduncle." } },
  { id: "DRV-CRB-002", stage: "derive", forEach: "none", when: fn("midlineAtaxia"), code: "SIGN.MIDLINE_ATAXIA", bodySide: "none", validation: "pending", review: `${MB} DRV-CRB-001`,
    text: { es: "Ataxia de tronco sin ataxia apendicular: vermis/línea media.", en: "Truncal ataxia without appendicular ataxia: vermis/midline." } },
  { id: "DRV-SEN-001", stage: "derive", forEach: "none", when: fn("level"), code: "SIGN.SENSORY_LEVEL", bodySide: "none", validation: "corrected_pending_recheck", review: `${MB} DRV-SEN-001`,
    text: { es: "Nivel sensitivo en {level} (primer segmento alterado, con los inferiores también alterados).", en: "Sensory level (by modality and side; recomputed by the engine as first abnormal segment), most rostral at {level}." } },
  { id: "DRV-SEN-004", stage: "derive", forEach: "none", when: fn("dissocStt"), code: "SIGN.DISSOCIATED_SENSORY_LOSS", bodySide: "none", validation: "corrected_pending_recheck", review: `${MB} DRV-SEN-004`,
    text: { es: "Hipoestesia termoalgésica con vibración y posición normales: disociación espinotalámica (el tacto conservado no la descarta).", en: "Pain/temperature loss with normal vibration and position sense: spinothalamic dissociation (preserved touch does not exclude it)." } },
  { id: "DRV-SEN-007", stage: "derive", forEach: "none", when: fn("dissocDc"), code: "SIGN.DISSOCIATED_POSTERIOR_COLUMN", bodySide: "none", validation: "pending", review: `${MB} DRV-SEN-004`,
    text: { es: "Vibración/posición alteradas con dolor/temperatura normales: disociación de cordones posteriores.", en: "Vibration/position loss with normal pain/temperature: posterior-column dissociation." } },
  { id: "DRV-SEN-005", stage: "derive", forEach: "side", when: fn("crossed"), code: "SIGN.CROSSED_SENSORY_FACE_BODY", bodySide: "O", validation: "corrected_pending_recheck", review: `${MB} DRV-SEN-005`,
    text: { es: "Hipoestesia termoalgésica de la cara {S_f} y del hemicuerpo {O}: patrón cruzado (núcleo/tracto espinal del V {S} + espinotalámico ya cruzado).", en: "Pain/temperature loss on the {S} face and {O} body: crossed pattern ({S} spinal trigeminal nucleus/tract + already-crossed spinothalamic tract)." } },
  { id: "DRV-SEN-008", stage: "derive", forEach: "side", when: fn("sameSideHemi"), code: "SIGN.HEMISENSORY_FACE_BODY_SAME_SIDE", bodySide: "S", validation: "pending", review: `${MB} DRV-SEN-005`,
    text: { es: "Hemihipoestesia {S_f} de cara y cuerpo: por encima del cruce trigeminotalámico (protuberancia alta → corteza).", en: "{S} face-and-body hemisensory loss: above the trigeminothalamic crossing (upper pons → cortex)." } },
  { id: "DRV-SEN-006", stage: "derive", forEach: "side", when: fn("hemicord"), code: "SIGN.HEMICORD_SENSORY_DISSOCIATION", bodySide: "S", validation: "corrected_pending_recheck", review: `${MB} DRV-SEN-006`,
    text: { es: "Cordones posteriores {S_lado} (nivel {dc_level}) y vía espinotalámica {O_lado} (nivel {stt_level}, ≥1 segmento más caudal): disociación de hemimédula.", en: "{S} posterior columns (level {dc_level}) and {O} spinothalamic (level {stt_level}, ≥1 segment caudal): hemicord dissociation." } },
  { id: "DRV-RAD-005", stage: "derive", forEach: "side_root", when: fn("myotome"), code: "SIGN.MYOTOME_{ROOT}", bodySide: "S", validation: "corrected_pending_recheck", review: `${MB} DRV-RAD-005`,
    text: { es: "Debilidad en {affected} músculos de nervios distintos con raíz principal {root} y músculos de raíces vecinas mejor conservados: compatible con miotomo {root} {S}.", en: "Weakness in {affected} muscles of different nerves with main root {root}, neighbouring-root muscles ≥1 grade better ({controls} normal control(s)): {S} {root} myotome." } },
  { id: "DRV-RAD-006", stage: "derive", forEach: "side_root", when: fn("dermatome"), code: "SIGN.DERMATOME_{ROOT}", bodySide: "S", validation: "corrected_pending_recheck", review: `${MB} DRV-RAD-006`,
    text: { es: "Alteración sensitiva limitada al dermatoma {root} {S} (mapas solapados; zonas autónomas como referencia).", en: "Sensory change confined to the {S} {root} dermatome (overlapping maps; autonomous zones as reference)." } },
  { id: "DRV-RAD-007", stage: "derive", forEach: "side", when: fn("multiNerve"), code: "SIGN.MULTI_NERVE_SAME_ROOT", bodySide: "S", validation: "corrected_pending_recheck", review: `${MB} DRV-RAD-007`,
    text: { es: "Músculos débiles de {nerves} nervios distintos con raíz común ({roots}): compatible con raíz o plexo/tronco.", en: "Weak muscles from {nerves} different nerves sharing root(s) {roots}: compatible with root or plexus/trunk." } },
  { id: "DRV-PN-010", stage: "derive", forEach: "side", when: fn("peroneal"), code: "SIGN.PERONEAL_MOTOR_PATTERN", bodySide: "S", validation: "corrected_pending_recheck", review: `${MB} DRV-PN-010`,
    text: { es: "Dorsiflexión, extensión del hallux y eversión débiles con inversión (pie en flexión plantar) ≥1 grado mejor y flexión plantar normal: patrón peroneo {S}.", en: "Weak dorsiflexion, hallux extension and eversion with inversion (foot plantarflexed) ≥1 grade better and normal plantarflexion: {S} peroneal pattern." } },
  { id: "DRV-PN-013", stage: "derive", forEach: "side", when: fn("deepPeroneal"), code: "SIGN.DEEP_PERONEAL_PATTERN", bodySide: "S", validation: "pending", review: `${MB} DRV-PN-010`,
    text: { es: "Dorsiflexión y extensión del dedo gordo débiles con eversión normal: patrón peroneo profundo {S}.", en: "Weak dorsiflexion and hallux extension with normal eversion: {S} deep peroneal pattern." } },
  ...PNS_DERIVE,
  { id: "DRV-PN-011", stage: "derive", forEach: "side", when: fn("territoryLoss"), code: "SIGN.NERVE_TERRITORY_SENSORY_LOSS", bodySide: "S", validation: "corrected_pending_recheck", review: `${MB} DRV-PN-011`,
    text: { es: "Alteración sensitiva {S_f} limitada a territorio(s) nervioso(s): {nerves}.", en: "{S} sensory change confined to nerve territory(ies): {nerves}." } },
];

// ---------------------------------------------------------------- localize
const MCA_FLUENT = ["wernicke", "conduction", "transcortical_sensory", "anomic"];
/** Registry 0.4.0: FEF when gaze deviates toward the lesion; optic radiation (parietal or Meyer loop) when a homonymous field defect is present. */
const HEMIANOPIA = ["homonymous_hemianopia", "homonymous_superior_quadrantanopia", "homonymous_inferior_quadrantanopia"];
const VIS_FEF = (part: "parietal" | "meyer"): HL[] => [
  { atlas_id: "ctx.{s}.grp_fef", role: "lesion", when: fn("gazeRel", { rel: "away" }) },
  { atlas_id: part === "meyer" ? "wm.{s}.optic_radiation_meyer" : "wm.{s}.optic_radiation_parietal", role: "lesion",
    when: { val: "/cranial_nerves/II/visual_fields/pattern", in: part === "meyer" ? ["homonymous_hemianopia", "homonymous_superior_quadrantanopia"] : ["homonymous_hemianopia", "homonymous_inferior_quadrantanopia"] } },
];
const MCA_WIDE = ["global", "unclassified", "mixed_transcortical"];
const MCA_NONFLUENT = ["broca", "transcortical_motor"];
const V_PT = (S: string) => ["V1", "V2", "V3"].map((d) => `/cranial_nerves/V/sensation/pain_temp/${d}/${S}`);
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

/** Root-specific discriminators (RNK-DISC-001). coversSpared: the root's own spared-muscle discriminators replace mainRootSpared. */
const ROOT_DISC: Record<string, { refs: { id: string; weight: number }[]; coversSpared?: boolean }> = {
  L5: { coversSpared: true, refs: [{ id: "DSC-INV_WEAK", weight: 1 }, { id: "DSC-HIPABD_WEAK", weight: 1 }, { id: "DSC-L5_DERMATOME", weight: 0.5 },
    { id: "DSC-INV_SPARED", weight: -0.25 }, { id: "DSC-HIPABD_SPARED", weight: -0.25 }, { id: "DSC-ACHILLES_REDUCED", weight: -0.5 }, { id: "DSC-TIBIAL_TERRITORY_LOSS", weight: -0.5 }] },
  C7: { refs: [{ id: "DSC-TRICEPS_WEAK", weight: 1 }, { id: "DSC-C7_MEDIAN_WEAK", weight: 1 }, { id: "DSC-TRICEPS_REFLEX_REDUCED", weight: 1 }, { id: "DSC-BRACHIORADIALIS_WEAK", weight: -1 }] },
  C8: { refs: [{ id: "DSC-APB_WEAK", weight: 1 }, { id: "DSC-APB_INTEROSSEI_SPARED", weight: -1 }] },
};

/** Pain/temperature loss of the opposite half of the body, however it was recorded. */
const BODY_O: Cond = { any: [sign("SIGN.CROSSED_SENSORY_FACE_BODY"), { fn: "level", args: { modalities: ["pain_temp"], side: "O" } }, fn("bodyPain", { side: "O" }), fn("abn", { items: [{ g: "/sensory/regions/pain_temp/**/{O}" }, { g: "/sensory/areas/pain_temp/*/{O}" }] })] };
const BS031_SENS: Cond = { any: [sign("SIGN.CROSSED_SENSORY_FACE_BODY"), fn("anyVal", { pointers: V_PT("{S}"), in: ["hypo", "anesthesia"] }), { fn: "level", args: { modalities: ["pain_temp"], side: "O" } }, fn("bodyPain", { side: "O" })] };
const BS031_COMP: Cond[] = [sign("SIGN.BULBAR_LMN_IX_X"), sign("SIGN.APPENDICULAR_ATAXIA"), { val: "/cranial_nerves/eom/nystagmus/present", in: ["present"] }, { val: "/gait/lateropulsion", in: ["{S}"] }];
const BS031_EXPLAINS = ["/sphincters/bladder", "/cranial_nerves/VII/lower_face/{S}", "/cranial_nerves/eyelids/ptosis/{S}", "/cranial_nerves/pupils/**", "/cranial_nerves/eom/nystagmus", "/cranial_nerves/eom/skew_deviation", "/cranial_nerves/eom/diplopia", "/cranial_nerves/V/**/{S}", "/cranial_nerves/IX_X/**", "/speech/*", "/sensory/overall/pain_temp", "/sensory/patterns/hemibody", "/sensory/patterns/crossed", "/sensory/regions/pain_temp/**/{O}", "/sensory/areas/pain_temp/*/{O}", "/sensory/level/pain_temp/{O}", "/coordination/**/{S}", "/coordination/truncal_ataxia", "/gait/**"];
const BS031_2OF: Cond = { atLeast: 2, of: [sign("SIGN.HORNER"), ...BS031_COMP] };
/** 0.12.1 (PR #27 review B1): a cortical rule never «explains» a non-homonymous field defect. Chiasm (bitemporal, binasal), optic nerve / retina
 *  (monocular, central scotoma, altitudinal) and global constriction are pre-chiasmatic or chiasmatic; only homonymous defects and quadrantanopias are retro-chiasmatic.
 *  Cited as an incompatible finding, so a cortical hypothesis neither explains it nor is penalized as if it did. */
/** A homonymous defect on the same side as the dominant hemisphere comes from the other hemisphere: a dominant-hemisphere lesion does not explain it. */
export const VF_DOMINANT_SIDE: { when: Cond; kind: "incompatible" }[] = (["L", "R"] as const).map((side) => ({ when: { all: [{ val: "/cranial_nerves/II/visual_fields/hemifield", in: [side] }, fn("dominantIs", { side })] }, kind: "incompatible" }));
export const VF_NOT_RETROCHIASMATIC: { when: Cond; kind: "incompatible" } = { when: fn("abn", { items: [{ g: "/cranial_nerves/II/visual_fields", obj: { pattern: [
  "bitemporal_hemianopia", "binasal_hemianopia", "monocular_loss", "central_scotoma", "altitudinal_superior", "altitudinal_inferior", "constricted"] } }] }), kind: "incompatible" };
/** 0.18.0: a central facial palsy counts as the motor half of a perisylvian syndrome, even with normal limbs. */
const CENTRAL_FACE: Cond = { all: [{ val: "/cranial_nerves/VII/lower_face/{S}", in: ["weak"] }, { not: { val: "/cranial_nerves/VII/forehead/{S}", in: ["weak"] } }, { not: { val: "/cranial_nerves/VII/eye_closure/{S}", in: ["weak"] } }] };
export const LOCALIZE: LocRule[] = [
  { id: "LOC-CTX-001", stage: "localize", forEach: "side", validation: "corrected_pending_recheck", review: `${MB} LOC-CTX-001`,
    // PR #33 review 4: an acute hemiplegia can be proportional and still flaccid (no UMN sign yet): left MCA stem, Blumenfeld 3e Table 10.1 p. 398.
    when: { all: [sign("SIGN.APHASIA", "any"), { any: [sign("SIGN.HEMIPARESIS_ARM_GT_LEG"), sign("SIGN.UMN_PATTERN"), sign("SIGN.HEMIPARESIS_EQUAL"), sign("SIGN.MONOPARESIS_ARM"), CENTRAL_FACE] }] },
    text: { es: "Afasia + hemiparesia {S_f}: corteza/sustancia blanca perisilviana del hemisferio dominante contralateral ({s}).", en: "Aphasia + {S} hemiparesis: perisylvian cortex/white matter of the contralateral dominant hemisphere ({s})." },
    hyp: { level: "cortex", lesionSide: "dominant", prior: 0, lesion_pattern: "focal",
      structure: { atlas_id: "ctx.{s}.lobe_frontal", es: "Corteza frontal perisilviana {s_f} (opérculo/Broca, precentral, campo ocular frontal)", en: "{s} frontal perisylvian cortex (operculum/Broca, precentral, frontal eye field)" },
      syndrome: { code: "SYN.DOMINANT_FRONTAL_PERISYLVIAN", es: "Síndrome frontal perisilviano dominante", en: "Dominant frontal perisylvian syndrome" },
      territory: vt("terr.mca.{s}.superior_division", "ACM {s_f}, división superior", "{s} MCA, superior division"),
      gyri: { es: "Corteza frontal perisilviana {s_f}", en: "{s} frontal perisylvian cortex" },
      explains: ["/mental_status/language/*", ...HEMI_EXPLAINS, "/cranial_nerves/eom/gaze_deviation", "/cranial_nerves/eom/horizontal_gaze_palsy", "/cranial_nerves/II/visual_fields#{S}", ...HEMI_SENSORY, "/sensory/cortical/**"],
      contradicts: [{ when: fn("gazeRel", { rel: "toward" }), kind: "hard" }, VF_NOT_RETROCHIASMATIC],
      discriminators: [{ id: "DSC-HEMIPARESIS_EQUAL_NO_CORTICAL", weight: -0.5 }],
      highlight: [
        { atlas_id: "ctx.{s}.precentral", role: "lesion" }, { atlas_id: "ctx.{s}.parsopercularis", role: "lesion" },
        { atlas_id: "ctx.{s}.parstriangularis", role: "lesion" }, { atlas_id: "ctx.{s}.caudalmiddlefrontal", role: "lesion" },
        { atlas_id: "terr.mca.{s}.superior_division", role: "territory" }, ...CST_PATH(1), ...VIS_FEF("parietal")],
      spans: [{ tract: "lateral_corticospinal", side: "o", role: "pathway", whole: true }],
      camera: { focus: "ctx.{s}.lobe_frontal", view: "lateral_{s}" }, layers: ["cortex", "vessels"],
      suggest: [{ pointer: "/sensory/cortical", es: "Grafestesia/estereognosia: extensión parietal (división inferior).", en: "Graphesthesia/stereognosis: parietal extension (inferior division)." },
        { pointer: "/cranial_nerves/II/visual_fields", es: "Campo visual: hemianopsia indicaría extensión posterior.", en: "Visual fields: hemianopia would indicate posterior extension." }] },
    variants: [{ when: { val: "/mental_status/language/aphasia_type", in: MCA_WIDE }, set: {
      // MedBot recheck LOC-CTX-001(2): global / unclassified / mixed transcortical → fronto-temporal perisylvian.
      structure: { atlas_id: "ctx.{s}.hemisphere", es: "Región perisilviana frontotemporal {s_f} (hemisferio dominante)", en: "{s} fronto-temporal perisylvian region (dominant hemisphere)" },
      syndrome: { code: "SYN.DOMINANT_PERISYLVIAN", es: "Síndrome perisilviano dominante extenso", en: "Extensive dominant perisylvian syndrome" },
      territory: vt("terr.mca.{s}.territory", "ACM {s_f}", "{s} MCA"),
      highlight: [{ atlas_id: "ctx.{s}.grp_broca", role: "lesion" }, { atlas_id: "ctx.{s}.grp_wernicke", role: "lesion" }, { atlas_id: "ctx.{s}.precentral", role: "lesion" },
        { atlas_id: "ctx.{s}.insula", role: "lesion" }, { atlas_id: "terr.mca.{s}.territory", role: "territory" }, ...CST_PATH(1), ...VIS_FEF("parietal")],
      camera: { focus: "ctx.{s}.hemisphere", view: "lateral_{s}" } } },
      { when: { val: "/mental_status/language/aphasia_type", in: MCA_FLUENT }, set: {
      structure: { atlas_id: "ctx.{s}.lobe_temporal", es: "Corteza temporal perisilviana {s_f} (Wernicke: STG posterior; supramarginal si conducción)", en: "{s} perisylvian temporal cortex (Wernicke: posterior STG; supramarginal if conduction)" },
      syndrome: { code: "SYN.DOMINANT_TEMPOROPARIETAL_PERISYLVIAN", es: "Síndrome temporoparietal perisilviano dominante", en: "Dominant temporoparietal perisylvian syndrome" },
      territory: vt("terr.mca.{s}.inferior_division", "ACM {s_f}, división inferior", "{s} MCA, inferior division"),
      // MedBot registry round 2 §4: Wernicke = posterior STG/planum (grp_wernicke) ± bankssts; supramarginal only for conduction aphasia.
      highlight: [{ atlas_id: "ctx.{s}.grp_wernicke", role: "lesion" }, { atlas_id: "ctx.{s}.bankssts", role: "lesion" },
        { atlas_id: "ctx.{s}.supramarginal", role: "lesion", when: { val: "/mental_status/language/aphasia_type", in: ["conduction"] } },
        { atlas_id: "terr.mca.{s}.inferior_division", role: "territory" }, ...CST_PATH(1), ...VIS_FEF("meyer")],
      camera: { focus: "ctx.{s}.lobe_temporal", view: "lateral_{s}" } } },
      // 0.26.0: weakness of the arm (≤ 3/5) or a gaze palsy is not inferior division alone (Blumenfeld 3e Table 10.1).
      { when: { all: [{ val: "/mental_status/language/aphasia_type", in: MCA_FLUENT }, { any: [fn("weakIn", { side: "S", limb: "arm", maxBase: 3 }), fn("abn", { items: [{ g: "/cranial_nerves/eom/horizontal_gaze_palsy" }, { g: "/cranial_nerves/eom/gaze_deviation" }] })] }] },
        set: { territory: vt("terr.mca.{s}.territory", "ACM {s_f}", "{s} MCA") } },
      // 0.26.0: an anomic aphasia does not single out the inferior division.
      { when: { val: "/mental_status/language/aphasia_type", in: ["anomic"] }, set: { territory: vt("terr.mca.{s}.territory", "ACM {s_f}", "{s} MCA") } },
      // 0.26.0: perisylvian aphasia with a weakness that prevails in the leg: neither artery alone gives both. One extensive lesion or two, never a division of the middle cerebral.
      { when: { all: [{ val: "/mental_status/language/aphasia_type", in: ["broca", "wernicke", "global", "conduction", "transcortical_sensory", "mixed_transcortical"] }, { any: [sign("SIGN.HEMIPARESIS_LEG_GT_ARM"), sign("SIGN.MONOPARESIS_LEG")] }] }, set: {
      cap: 0.6, approximate: true,
      gyri: { es: "Corteza {s_f}, lesión extensa o dos lesiones", en: "{s} cortex, extensive lesion or two lesions", medial: "both" },
      structure: { atlas_id: "ctx.{s}.hemisphere", es: "Corteza perisilviana y frontal medial {s_f}: lesión extensa o dos lesiones", en: "{s} perisylvian and medial frontal cortex: extensive lesion or two lesions" },
      territory: vt("terr.mca.{s}.territory", "ACM y ACA {s_f}", "{s} MCA and ACA"),
      explains: ["/mental_status/**", ...HEMI_EXPLAINS, "/reflexes/frontal_release/**", "/sphincters/bladder", "/cranial_nerves/eom/gaze_deviation", "/cranial_nerves/eom/horizontal_gaze_palsy", "/cranial_nerves/II/visual_fields#{S}", ...HEMI_SENSORY, "/sensory/cortical/**"],
      never: ["/reflexes/frontal_release/grasp/{O}"],
      highlight: [{ atlas_id: "ctx.{s}.paracentral", role: "candidate" }, { atlas_id: "ctx.{s}.superiorfrontal", role: "candidate" }, { atlas_id: "terr.mca.{s}.territory", role: "territory" }, { atlas_id: "terr.aca.{s}.territory", role: "territory" }, ...CST_PATH(1)],
      camera: { focus: "ctx.{s}.hemisphere", view: "lateral_{s}" } } }] },

  { id: "LOC-CTX-002", stage: "localize", forEach: "side", validation: "pending", review: `${MB} LOC-CTX-001(c)`,
    // ALG-F-22: an acute flaccid hemiplegia can be proportional and have no pyramidal sign yet, exactly as in LOC-CTX-001.
    when: { all: [sign("SIGN.NEGLECT"), { any: [sign("SIGN.HEMIPARESIS_ARM_GT_LEG"), sign("SIGN.UMN_PATTERN"), sign("SIGN.HEMIPARESIS_EQUAL"), sign("SIGN.MONOPARESIS_ARM"), CENTRAL_FACE] }, { any: [{ not: sign("SIGN.APHASIA", "any") }, fn("dominantIs", { side: "S" })] }] },
    text: { es: "Heminegligencia + hemiparesia {S_f} sin afasia: corteza hemisférica contralateral ({s}), habitualmente la no dominante.", en: "Neglect + {S} hemiparesis without aphasia: contralateral hemispheric cortex ({s}), usually the non-dominant one." },
    hyp: { level: "cortex", lesionSide: "contra", prior: 0, lesion_pattern: "focal",
      structure: { atlas_id: "ctx.{s}.lobe_parietal", es: "Corteza frontoparietal {s_f} (no dominante)", en: "{s} frontoparietal cortex (non-dominant)" },
      syndrome: { code: "SYN.NONDOMINANT_HEMISPHERE", es: "Síndrome hemisférico no dominante", en: "Non-dominant hemisphere syndrome" },
      territory: vt("terr.mca.{s}.territory", "ACM {s_f}", "{s} MCA"),
      gyri: { es: "Corteza frontoparietal {s_f}", en: "{s} frontoparietal cortex" },
      never: ["/mental_status/neglect#{O}", "/mental_status/language/**"],
      explains: ["/mental_status/**", ...HEMI_EXPLAINS, "/cranial_nerves/eom/gaze_deviation", "/cranial_nerves/eom/horizontal_gaze_palsy", "/cranial_nerves/II/visual_fields#{S}", "/cranial_nerves/II/visual_extinction", ...HEMI_SENSORY, "/sensory/cortical/**"],
      contradicts: [{ when: fn("gazeRel", { rel: "toward" }), kind: "hard" }, VF_NOT_RETROCHIASMATIC],
      highlight: [{ atlas_id: "ctx.{s}.inferiorparietal", role: "lesion" }, { atlas_id: "ctx.{s}.supramarginal", role: "lesion" }, { atlas_id: "ctx.{s}.precentral", role: "lesion" }, { atlas_id: "terr.mca.{s}.territory", role: "territory" }, ...CST_PATH(1), ...VIS_FEF("parietal")],
      camera: { focus: "ctx.{s}.lobe_parietal", view: "lateral_{s}" }, layers: ["cortex", "vessels"] },
    // MedBot recheck: check dominance before labelling "non-dominant" (warning NEGLECT_IN_DOMINANT_HEMISPHERE).
    variants: [
      // 0.24.0: neglect and weakness of the non-dominant side with aphasia on top: the hemisphere is this one, the aphasia is left unexplained
      { when: sign("SIGN.APHASIA", "any"), set: { cap: 0.6, approximate: true, text: { es: "Heminegligencia + hemiparesia {S_f}: corteza hemisférica contralateral ({s}). La afasia no encaja con este hemisferio si el dominante es el otro: comprobar la lateralidad del lenguaje o pensar en una segunda lesión.", en: "Neglect + {S} hemiparesis: contralateral hemispheric cortex ({s}). The aphasia does not belong to this hemisphere if the other one is dominant: check language dominance or consider a second lesion." } } },
      { when: fn("dominantIs", { side: "O" }), set: {
      structure: { atlas_id: "ctx.{s}.lobe_parietal", es: "Corteza frontoparietal {s_f} (hemisferio dominante: negligencia derecha, más leve y rara)", en: "{s} frontoparietal cortex (dominant hemisphere: right neglect, milder and rare)" },
      syndrome: { code: "SYN.HEMISPHERIC_NEGLECT", es: "Síndrome hemisférico con negligencia", en: "Hemispheric syndrome with neglect" } } }] },

  // Phase 3 (NeuroQA F3, PENDING MedBot batch-03): ISOLATED hemispatial neglect (no hemiparesis/UMN signs, no aphasia) is a
  // localizing cortical sign by itself: contralateral (usually non-dominant) inferior parietal lobule / temporoparietal
  // junction. Before, only the coarse LOC-CRS-041 fired and the engine abstained («no lo sé», 19 %). Prior 1.5 ⚑.
  { id: "LOC-CTX-006", stage: "localize", forEach: "side", validation: "pending", review: "Phase 3 NeuroQA F3 (pending MedBot batch-03)",
    when: { all: [sign("SIGN.NEGLECT"), { not: sign("SIGN.APHASIA", "any") },
      { not: { any: [sign("SIGN.HEMIPARESIS_ARM_GT_LEG"), sign("SIGN.HEMIPARESIS_LEG_GT_ARM"), sign("SIGN.HEMIPARESIS_EQUAL"), sign("SIGN.UMN_PATTERN"), sign("SIGN.MONOPARESIS_ARM")] } }] },
    text: { es: "Heminegligencia {S_f} aislada (sin paresia ni afasia): corteza parietal inferior / unión temporoparietal {s_f}, habitualmente del hemisferio no dominante.",
      en: "Isolated {S} hemispatial neglect (no weakness or aphasia): {s} inferior parietal / temporoparietal junction, usually the non-dominant hemisphere." },
    hyp: { level: "cortex", lesionSide: "contra", prior: 1.5, lesion_pattern: "focal",
      structure: { atlas_id: "ctx.{s}.inferiorparietal", es: "Corteza parietal inferior y temporoparietal {s_f} (no dominante); también frontal, ganglios basales o tálamo", en: "{s} inferior parietal and temporoparietal cortex (non-dominant); also frontal, basal ganglia or thalamus" },
      syndrome: { code: "SYN.HEMISPATIAL_NEGLECT", es: "Heminegligencia", en: "Hemispatial neglect" },
      territory: vt("terr.mca.{s}.territory", "ACM {s_f}", "{s} MCA"),
      never: ["/mental_status/neglect#{O}"],
      explains: ["/mental_status/neglect", "/mental_status/visuospatial/**", "/mental_status/praxis/constructional", "/mental_status/praxis/dressing", "/mental_status/cortical_signs/anosognosia",
        "/cranial_nerves/II/visual_extinction", "/sensory/extinction/{S}", "/sensory/cortical/**", "/cranial_nerves/eom/gaze_deviation"],
      contradicts: [{ when: fn("gazeRel", { rel: "toward" }), kind: "incompatible" }, { when: fn("weakIn", { side: "S" }), kind: "incompatible" }], // MedBot PR #8 #1: gaze toward the neglected side atypical, not impossible
      highlight: [{ atlas_id: "ctx.{s}.inferiorparietal", role: "lesion" }, { atlas_id: "ctx.{s}.supramarginal", role: "lesion" }, { atlas_id: "terr.mca.{s}.territory", role: "territory" }],
      camera: { focus: "ctx.{s}.lobe_parietal", view: "lateral_{s}" }, layers: ["cortex", "vessels"],
      suggest: [{ pointer: "/cranial_nerves/II/visual_fields", es: "Campo visual: una hemianopsia homónima acompañante amplía la lesión al territorio posterior.", en: "Visual fields: an accompanying homonymous hemianopia extends the lesion posteriorly." }] },
    variants: [{ when: fn("dominantIs", { side: "O" }), set: {
      structure: { atlas_id: "ctx.{s}.inferiorparietal", es: "Corteza parietal inferior {s_f} (hemisferio dominante: negligencia derecha, más leve y rara)", en: "{s} inferior parietal cortex (dominant hemisphere: right neglect, milder and rare)" } } }] },

  { id: "LOC-SUB-001", stage: "localize", forEach: "side", validation: "corrected_pending_recheck", review: `${MB} LOC-SUB-001`,
    when: { all: [sign("SIGN.UMN_PATTERN"), { any: [sign("SIGN.HEMIPARESIS_EQUAL"), sign("SIGN.HEMIPARESIS_ARM_GT_LEG"), sign("SIGN.HEMIPARESIS_LEG_GT_ARM")] }] },
    text: { es: "Hemiparesia motora pura {S_f}: tracto corticoespinal {s} entre corona radiata y pirámide (cápsula interna, base protuberancial, pedúnculo o pirámide).", en: "{S} pure motor hemiparesis: {s} corticospinal tract between corona radiata and pyramid (internal capsule, basis pontis, peduncle or pyramid)." },
    hyp: { level: "subcortical", lesionSide: "contra", prior: 0, lesion_pattern: "focal",
      structure: { atlas_id: "wm.{s}.internal_capsule_posterior_limb", es: "Tracto corticoespinal {s} (p. ej. brazo posterior de la cápsula interna)", en: "{s} corticospinal tract (e.g. internal capsule posterior limb)" },
      syndrome: { code: "SYN.PURE_MOTOR_HEMIPARESIS", es: "Hemiparesia motora pura", en: "Pure motor hemiparesis" },
      territory: vt("terr.mca.{s}.lenticulostriate", "Perforantes lenticuloestriadas (lado {s}) (pequeño vaso)", "{s} lenticulostriate perforators (small vessel)"),
      explains: HEMI_EXPLAINS,
      // MedBot recheck: pure motor also excludes contralateral sensory deficit, hemianopia and brainstem signs; ARM_GT_LEG = soft.
      contradicts: [{ when: fn("abn", { items: [{ g: "/cranial_nerves/XII/atrophy/*" }, { g: "/cranial_nerves/XII/fasciculations" }] }), kind: "incompatible" }, // 0.7.0 batch-03 P0 #3: peripheral XII is not capsular
        { when: sign("SIGN.APHASIA", "any"), kind: "incompatible" }, { when: fn("gazeRel", { rel: "away" }), kind: "incompatible" }, { when: fn("gazeRel", { rel: "toward" }), kind: "incompatible" }, { when: sign("SIGN.NEGLECT"), kind: "incompatible" },
        // 0.4.0: a sensory deficit on the weak side rules out a PURE motor syndrome (hard; sensorimotor = LOC-SUB-005).
        { when: fn("sensoryDeficit", { side: "S" }), kind: "hard" }, { when: fn("sensoryDeficit", { side: "O" }), kind: "hard" }, // 0.22.0: nor on the other side (crossed picture)
        { when: { val: "/cranial_nerves/II/visual_fields/pattern", in: ["homonymous_hemianopia", "homonymous_superior_quadrantanopia", "homonymous_inferior_quadrantanopia"] }, kind: "incompatible" },
        { when: sign("SIGN.HORNER", "any"), kind: "incompatible" }, { when: sign("SIGN.BULBAR_LMN_IX_X", "any"), kind: "incompatible" }, { when: sign("SIGN.APPENDICULAR_ATAXIA", "any"), kind: "incompatible" },
        { when: fn("anyVal", { pointers: ["/cranial_nerves/VII/forehead/L", "/cranial_nerves/VII/forehead/R"], in: ["weak"] }), kind: "incompatible" },
        { when: fn("anyVal", { pointers: [...V_PT("L"), ...V_PT("R")], in: ["hypo", "anesthesia"] }), kind: "incompatible" },
        { when: { val: "/cranial_nerves/eom/horizontal_gaze_palsy", in: ["L", "R"] }, kind: "incompatible" },
        { when: sign("SIGN.HEMIPARESIS_ARM_GT_LEG"), kind: "soft" }],
      highlight: [{ atlas_id: "wm.{s}.internal_capsule_posterior_limb", role: "lesion" }, { atlas_id: "wm.{s}.corona_radiata", role: "lesion" }, { atlas_id: "bs.pons.{s}.corticospinal_tract", role: "lesion" }, { atlas_id: "terr.mca.{s}.lenticulostriate", role: "territory" }, { atlas_id: "sub.{s}.vpl", role: "spared" }],
      camera: { focus: "wm.{s}.internal_capsule_posterior_limb", view: "superior" }, layers: ["subcortical", "brainstem"] },
    variants: [{ when: ISO_ARM_UMN, set: { cap: 0.4, approximate: true } },
      // 0.9.2 (MedBot 0.9.1 §4b): the capsule exceeds 0.55 only when ≥ 2 of the 3 territories (lower face, arm, leg) of the same side are affected; otherwise ≤ 0.55 and approximate.
      { when: { not: { atLeast: 2, of: [{ val: "/cranial_nerves/VII/lower_face/{S}", in: ["weak"] }, fn("weakIn", { side: "S", limb: "arm" }), fn("weakIn", { side: "S", limb: "leg" })] } }, set: { cap: 0.55, approximate: true } }, // 0.9.2: capsule vs ipsilateral cervical hemicord (LOC-SC-010) undecidable without face/leg/sensory findings
      { when: { val: "/cranial_nerves/VII/lower_face/{S}", in: ["normal"] }, set: {
      structure: { atlas_id: "wm.{s}.internal_capsule_posterior_limb", es: "Tracto corticoespinal {s} (cara respetada: considerar también bulbo caudal/médula cervical alta)", en: "{s} corticospinal tract (face spared: also consider caudal medulla/high cervical cord)" } } }] },

  { id: "LOC-SUB-002", stage: "localize", forEach: "side", validation: "pending", review: "medical-review.md §01-v0.2.0 A LOC-CTX-001(1)",
    when: { all: [sign("SIGN.APHASIA", "any"), { any: [sign("SIGN.HEMIPARESIS_ARM_GT_LEG"), sign("SIGN.UMN_PATTERN"), sign("SIGN.HEMIPARESIS_EQUAL")] }] },
    text: { es: "Afasia + hemiparesia {S_f} sin signos corticales obligados: alternativa subcortical estriatocapsular del hemisferio dominante ({s}); la afasia suele indicar además afectación o hipoperfusión de la corteza perisilviana.", en: "Aphasia + {S} hemiparesis without obligatory cortical signs: dominant-hemisphere striatocapsular (subcortical) alternative ({s}); the aphasia usually also implies perisylvian cortical involvement or hypoperfusion." },
    hyp: { level: "subcortical", lesionSide: "dominant", prior: -1, lesion_pattern: "focal",
      structure: { atlas_id: "sub.{s}.putamen", es: "Región estriatocapsular {s_f} (putamen, caudado, cápsula interna; hemisferio dominante)", en: "{s} striatocapsular region (putamen, caudate, internal capsule; dominant hemisphere)" },
      syndrome: { code: "SYN.DOMINANT_STRIATOCAPSULAR", es: "Afasia subcortical estriatocapsular", en: "Striatocapsular subcortical aphasia" },
      territory: vt("terr.mca.{s}.lenticulostriate", "Perforantes lenticuloestriadas (lado {s})", "{s} lenticulostriate perforators"),
      explains: ["/mental_status/language/*", ...HEMI_EXPLAINS, "/cranial_nerves/eom/gaze_deviation", ...HEMI_SENSORY],
      contradicts: [{ when: fn("gazeRel", { rel: "toward" }), kind: "hard" }, { when: { val: "/cranial_nerves/II/visual_fields/pattern", in: ["homonymous_hemianopia", "homonymous_superior_quadrantanopia", "homonymous_inferior_quadrantanopia"] }, kind: "soft" }],
      discriminators: [{ id: "DSC-CORTICAL_SIGNS", weight: -1 }, { id: "DSC-HEMIPARESIS_EQUAL_NO_CORTICAL", weight: 1 }, { id: "DSC-REPETITION_SPARED", weight: 0.5 }],
      highlight: [{ atlas_id: "sub.{s}.putamen", role: "lesion" }, { atlas_id: "sub.{s}.caudate", role: "lesion" }, { atlas_id: "wm.{s}.internal_capsule_anterior_limb", role: "lesion" },
        { atlas_id: "wm.{s}.internal_capsule_posterior_limb", role: "lesion" }, { atlas_id: "terr.mca.{s}.lenticulostriate", role: "territory" }, ...VIS_FEF("parietal")],
      camera: { focus: "sub.{s}.putamen", view: "superior" }, layers: ["subcortical", "vessels"] } },

  { id: "LOC-CTX-003", stage: "localize", forEach: "none", validation: "pending", review: "medical-review.md §01-v0.2.0 A LOC-CTX-001(3)",
    when: { all: [sign("SIGN.APHASIA", "any"), { not: sign("SIGN.UMN_PATTERN", "any") }, { not: fn("weakIn", { side: "L" }) }, { not: fn("weakIn", { side: "R" }) }] },
    text: { es: "Afasia aislada (sin paresia ni signos de primera motoneurona): corteza perisilviana del hemisferio dominante (lado {s}); baja certeza.", en: "Isolated aphasia (no weakness or UMN signs): dominant-hemisphere perisylvian cortex ({s}); low certainty." },
    hyp: { level: "cortex", lesionSide: "dominant", prior: 0, lesion_pattern: "focal",
      structure: { atlas_id: "ctx.{s}.hemisphere", es: "Corteza perisilviana {s_f} (hemisferio dominante)", en: "{s} perisylvian cortex (dominant hemisphere)" },
      syndrome: { code: "SYN.ISOLATED_APHASIA", es: "Afasia aislada", en: "Isolated aphasia" },
      territory: vt("terr.mca.{s}.territory", "ACM {s_f}", "{s} MCA"),
      // 0.4.0: a dominant temporal lesion (Meyer loop) also explains a contralateral superior quadrantanopia / hemianopia.
      gyri: { es: "Corteza perisilviana {s_f}", en: "{s} perisylvian cortex" },
      explains: ["/mental_status/**", "/speech/*", "/cranial_nerves/II/visual_fields"], contradicts: [VF_NOT_RETROCHIASMATIC, ...VF_DOMINANT_SIDE],
      highlight: [{ atlas_id: "ctx.{s}.grp_broca", role: "lesion", when: { not: { val: "/mental_status/language/aphasia_type", in: MCA_FLUENT } } },
        { atlas_id: "ctx.{s}.grp_wernicke", role: "lesion", when: { not: { val: "/mental_status/language/aphasia_type", in: MCA_NONFLUENT } } },
        { atlas_id: "terr.mca.{s}.territory", role: "territory" }, { atlas_id: "wm.{s}.optic_radiation_meyer", role: "lesion", when: { all: [{ val: "/cranial_nerves/II/visual_fields/pattern", in: ["homonymous_superior_quadrantanopia", "homonymous_hemianopia"] }, ...VF_DOMINANT_SIDE.map((x) => ({ not: x.when }))] } }],
      camera: { focus: "ctx.{s}.hemisphere", view: "lateral_{s}" }, layers: ["cortex", "vessels"] },
    variants: [{ when: { val: "/mental_status/language/aphasia_type", in: MCA_FLUENT }, set: {
      structure: { atlas_id: "ctx.{s}.lobe_temporal", es: "Corteza temporal perisilviana {s_f} (área de Wernicke; hemisferio dominante)", en: "{s} perisylvian temporal cortex (Wernicke's area; dominant hemisphere)" },
      territory: vt("terr.mca.{s}.inferior_division", "ACM {s_f}, división inferior", "{s} MCA, inferior division"),
      camera: { focus: "ctx.{s}.lobe_temporal", view: "lateral_{s}" } } },
      { when: { val: "/mental_status/language/aphasia_type", in: MCA_NONFLUENT }, set: {
      structure: { atlas_id: "ctx.{s}.lobe_frontal", es: "Corteza frontal perisilviana {s_f} (área de Broca; hemisferio dominante)", en: "{s} perisylvian frontal cortex (Broca's area; dominant hemisphere)" },
      territory: vt("terr.mca.{s}.superior_division", "ACM {s_f}, división superior", "{s} MCA, superior division"),
      camera: { focus: "ctx.{s}.lobe_frontal", view: "lateral_{s}" } } },
      // 0.26.0: a superior-division lesion does not reach the optic radiation (Blumenfeld 3e Table 10.1): with a field defect the lesion is larger, or there are two.
      { when: { all: [{ val: "/mental_status/language/aphasia_type", in: ["broca"] }, fn("abn", { items: [{ g: "/cranial_nerves/II/visual_fields" }] })] }, set: {
      gyri: undefined, cap: 0.6, approximate: true,
      structure: { atlas_id: "ctx.{s}.hemisphere", es: "Región perisilviana {s_f} extensa (área de Broca y, más atrás, radiación óptica), o dos lesiones", en: "Extensive {s} perisylvian region (Broca's area and, further back, optic radiation), or two lesions" },
      territory: vt("terr.mca.{s}.territory", "ACM {s_f}", "{s} MCA") } },
      // 0.26.0: transcortical motor aphasia spares Broca's area: the lesion is in front of or above it, or in the supplementary motor area (anterior cerebral artery or border zone).
      { when: { val: "/mental_status/language/aphasia_type", in: ["transcortical_motor"] }, set: {
      gyri: undefined, never: ["/cranial_nerves/II/**"],
      structure: { atlas_id: "ctx.{s}.lobe_frontal", es: "Corteza frontal {s_f}: por delante o por encima del área de Broca, o área motora suplementaria (cara medial)", en: "{s} frontal cortex: in front of or above Broca's area, or supplementary motor area (medial surface)" },
      territory: vt("terr.aca.{s}.territory", "ACA {s_f} o zona frontera ACA–ACM", "{s} ACA or ACA–MCA border zone"),
      // M-65-R4-01: «in front of or above Broca, or the supplementary motor area» names no single gyrus: every zone is possible.
      highlight: [{ atlas_id: "ctx.{s}.caudalmiddlefrontal", role: "candidate" }, { atlas_id: "ctx.{s}.rostralmiddlefrontal", role: "candidate" }, { atlas_id: "ctx.{s}.superiorfrontal", role: "candidate" }, { atlas_id: "terr.aca.{s}.territory", role: "territory" }] } }] },

  { id: "LOC-BS-031", stage: "localize", forEach: "side", validation: "corrected_pending_recheck", review: `${MB} LOC-BS-031`,
    // 0.9.0 (NeuroQA Wallenberg): (a) the body pain/temperature PATTERN (the form shortcut sends it without face or level) counts as the
    // sensory arm; (b) Horner + ≥1 brainstem/cerebellar companion OR a sensory arm is still ONE lateral-medullary hypothesis
    // (approximate, cap 0.6 unless the syndrome is complete: variant below) so a single lesion exists to beat «Horner + cerebellum».
    when: { any: [
      { all: [BS031_SENS, BS031_2OF] },
      { all: [sign("SIGN.HORNER"), { any: [BS031_SENS, { atLeast: 1, of: BS031_COMP }] }] }] },
    text: { es: "Hipoestesia termoalgésica de la cara {S_f} y del hemicuerpo {O}, con Horner, IX–X, ataxia y/o nistagmo/lateropulsión {S_lado}: compatible con síndrome bulbar lateral {s} (Wallenberg). Suele ir sin paresia; una debilidad del mismo lado indica extensión hacia la médula (variante de Opalski).", en: "{S} face + {O} body (pain/temperature) with {S} Horner, CN IX–X, ataxia and/or nystagmus/lateropulsion: consistent with a {s} lateral medullary syndrome (Wallenberg). Weakness is usually absent; same-side weakness indicates extension toward the cord (Opalski variant)." },
    hyp: { level: "brainstem", sublevel: "medulla", lesionSide: "ipsi", prior: 0, cap: 0.6, approximate: true, lesion_pattern: "focal",
      structure: { atlas_id: "bs.medulla.{s}.lateral_group", es: "Bulbo lateral {s}", en: "{s} lateral medulla" },
      syndrome: { code: "SYN.LATERAL_MEDULLARY", es: "Síndrome bulbar lateral (Wallenberg)", en: "Lateral medullary syndrome (Wallenberg)" },
      territory: vt("terr.pica.{s}.main", "Arteria vertebral (V4)/PICA (lado {s})", "{s} vertebral artery (V4)/PICA"),
      never: ["/cranial_nerves/pupils/*/{O}", "/cranial_nerves/IX_X/*/{O}", "/sensory/patterns/hemibody#{S}", "/gait/lateropulsion#{O}"],
      explains: BS031_EXPLAINS,
      contradicts: [{ when: sign("SIGN.UMN_PATTERN", "O"), kind: "soft" }, { when: { val: "/cranial_nerves/XII/deviation", in: ["{S}"] }, kind: "soft" },
        { when: fn("weakIn", { side: "O" }), kind: "soft" }],
      highlight: [
        { atlas_id: "bs.medulla.{s}.spinal_trigeminal_nucleus", role: "lesion" }, { atlas_id: "bs.medulla.{s}.spinothalamic_tract", role: "lesion" },
        { atlas_id: "bs.medulla.{s}.nucleus_ambiguus", role: "lesion" }, { atlas_id: "bs.medulla.{s}.inferior_cerebellar_peduncle", role: "lesion" },
        { atlas_id: "bs.medulla.{s}.descending_sympathetic", role: "lesion" }, { atlas_id: "bs.medulla.{s}.vestibular_nuclei", role: "lesion" },
        { atlas_id: "terr.pica.{s}.main", role: "territory" },
        { atlas_id: "bs.medulla.{s}.corticospinal_tract", role: "spared", when: sign("SIGN.NO_PYRAMIDAL_SIGNS", "any") },
        { atlas_id: "bs.medulla.{s}.medial_lemniscus", role: "spared", when: { val: "/sensory/overall/proprioception", in: ["normal"] } }, { atlas_id: "bs.medulla.{s}.spinal_trigeminal_tract", role: "lesion" }],
      camera: { focus: "bs.medulla.{s}.lateral_group", view: "lateral_{s}" }, layers: ["brainstem", "vessels"],
      suggest: [{ pointer: "/cranial_nerves/eom/skew_deviation", es: "Skew / reacción de inclinación ocular: apoya lesión bulbar lateral.", en: "Skew / ocular tilt reaction: supports lateral medullary lesion." },
        { pointer: "/cranial_nerves/XII/deviation", es: "Lengua y fuerza contralateral: componente bulbar medial.", en: "Tongue and contralateral strength: medial medullary component." }] },
    // with a sensory deficit (crossed face/body, pain-temperature level or hemibody pattern) the syndrome is complete: no cap.
    variants: [{ when: { all: [BS031_SENS, BS031_2OF] }, set: { cap: 0.95, approximate: false } },
      // 0.24.0: without the opposite half of the body the sentence names only what is there; loss on the SAME side is against it.
      { when: { not: BODY_O }, set: { text: { es: "Alteraciones del lado {S} que se juntan en el bulbo lateral (sensibilidad de la cara, Horner, IX–X, ataxia o nistagmo/lateropulsión): compatible con síndrome bulbar lateral {s} (Wallenberg). Lo típico es que falte además el dolor y la temperatura del cuerpo en el lado {O}, que aquí no consta.", en: "{S}-sided findings that meet in the lateral medulla (facial sensation, Horner, CN IX–X, ataxia or nystagmus/lateropulsion): consistent with a {s} lateral medullary syndrome (Wallenberg). Loss of pain and temperature on the {O} side of the body is typical and is not recorded here." } } },
      { when: fn("bodyPain", { side: "S" }), set: { cap: 0.6, approximate: true } },
      // 0.17.0: weakness on the lesion side = caudal extension past the pyramidal decussation (Opalski), still one lesion.
      { when: { all: [BS031_SENS, { any: [sign("SIGN.UMN_PATTERN"), fn("weakIn", { side: "S" })] }] }, set: {
        structure: { atlas_id: "bs.medulla.{s}.lateral_group", es: "Bulbo lateral {s} con extensión caudal a la vía corticoespinal ya cruzada (variante de Opalski)", en: "{s} lateral medulla with caudal extension to the already crossed corticospinal tract (Opalski variant)" },
        explains: [...BS031_EXPLAINS, "/motor/groups/*/{S}", "/motor/tone/*/{S}", "/reflexes/**/{S}"] } }] },

  { id: "LOC-BS-021", stage: "localize", forEach: "side", validation: "corrected_pending_recheck", review: `${MB} LOC-BS-021`,
    when: { any: [
      { all: [{ any: [{ val: "/cranial_nerves/VII/forehead/{S}", in: ["weak"] }, { val: "/cranial_nerves/VIII/hearing/{S}", in: ["reduced", "absent"] }] }, { any: [sign("SIGN.APPENDICULAR_ATAXIA"), sign("SIGN.CROSSED_SENSORY_FACE_BODY")] }] },
      { all: [sign("SIGN.CROSSED_SENSORY_FACE_BODY"), sign("SIGN.APPENDICULAR_ATAXIA")] }] },
    text: { es: "Alternativa: protuberancia lateral inferior (lado {s}) (AICA). Requiere VII periférico (incluye frente) y/o hipoacusia {S_f}; si VII/VIII son normales solo queda como alternativa poco probable, no discriminable de Wallenberg cuando VII/VIII/IX–X no se exploran.", en: "Alternative: {s} lateral inferior pons (AICA). Requires {S} peripheral CN VII (forehead included) and/or hearing loss; with normal VII/VIII it remains only an unlikely alternative, indistinguishable from Wallenberg when VII/VIII/IX–X are not examined." },
    hyp: { level: "brainstem", sublevel: "pons", lesionSide: "ipsi", prior: 0, lesion_pattern: "focal",
      structure: { atlas_id: "bs.pons.{s}.middle_cerebellar_peduncle", es: "Protuberancia lateral inferior (lado {s})", en: "{s} lateral inferior pons" },
      syndrome: { code: "SYN.LATERAL_INFERIOR_PONTINE", es: "Síndrome pontino lateral inferior (AICA)", en: "Lateral inferior pontine syndrome (AICA)" },
      territory: vt("terr.aica.{s}.main", "AICA (lado {s})", "{s} AICA"),
      never: ["/cranial_nerves/pupils/*/{O}", "/cranial_nerves/VIII/*/{O}", "/cranial_nerves/eom/*/{O}", "/sensory/patterns/hemibody#{S}", "/gait/lateropulsion#{O}"],
      explains: ["/cranial_nerves/eyelids/ptosis/{S}", "/cranial_nerves/pupils/**", "/cranial_nerves/eom/**", "/cranial_nerves/V/**/{S}", "/cranial_nerves/VII/**/{S}", "/cranial_nerves/VIII/**", "/speech/*", "/sensory/overall/pain_temp", "/sensory/regions/pain_temp/**/{O}", "/sensory/areas/pain_temp/*/{O}", "/sensory/level/pain_temp/{O}", "/sensory/patterns/hemibody", "/sensory/patterns/crossed", "/coordination/**/{S}", "/coordination/truncal_ataxia", "/gait/**"],
      contradicts: [{ when: { val: "/cranial_nerves/VII/forehead/{S}", in: ["normal"] }, kind: "soft" }, { when: { val: "/cranial_nerves/VIII/hearing/{S}", in: ["normal"] }, kind: "soft" }],
      highlight: [{ atlas_id: "bs.pons.{s}.middle_cerebellar_peduncle", role: "lesion" }, { atlas_id: "bs.pons.{s}.facial_motor_nucleus", role: "lesion" }, { atlas_id: "terr.aica.{s}.main", role: "territory" }, { atlas_id: "cn.7.{s}.nerve", role: "lesion", when: { val: "/cranial_nerves/VII/forehead/{S}", in: ["weak"] } }, { atlas_id: "cn.8.{s}.cochlear", role: "lesion", when: { not: { val: "/cranial_nerves/VIII/hearing/{S}", in: ["normal"] } } }, { atlas_id: "bs.pons.{s}.vestibular_nuclei", role: "lesion" }],
      camera: { focus: "bs.pons.m.gross", view: "lateral_{s}" }, layers: ["brainstem", "vessels"] },
    // 0.12.1 (ALG-B-14, VP): peripheral VII + ipsilateral ataxia is compatible with AICA but is not enough for 0.95 without another lateral-pontine finding
    // (VIII hearing loss / vestibular gait, ipsilateral V sensory loss, Horner, contralateral pain/temperature loss): without one, cap 0.60 + approximate (low_confidence).
    variants: [{ when: { not: { any: [
      { val: "/cranial_nerves/VIII/hearing/{S}", in: ["reduced", "absent"] }, { val: "/gait/pattern", in: ["vestibular"] },
      fn("abn", { items: [{ g: "/cranial_nerves/V/**/{S}" }] }), sign("SIGN.HORNER"),
      fn("abn", { items: [{ g: "/sensory/regions/pain_temp/**/{O}" }, { g: "/sensory/level/pain_temp/{O}" }] }),
      { all: [fn("abn", { items: [{ g: "/sensory/patterns/hemibody" }, { g: "/sensory/overall/pain_temp" }] }), fn("bodyPain", { side: "O" })] } ] } }, set: { cap: 0.6, approximate: true } }] },

  { id: "LOC-SC-002", stage: "localize", forEach: "side", validation: "corrected_pending_recheck", review: `${MB} LOC-SC-002`,
    // 0.9.0 (NeuroQA Brown-Séquard): the form shortcut sends dorsal-column loss in leg dermatomes and a hemibody pain/temperature
    // pattern, never a computed level → second arm: ipsilateral dorsal-column loss + contralateral pain/temperature (level OR pattern).
    when: { any: [{ atLeast: 2, of: [sign("SIGN.UMN_PATTERN"), { fn: "level", args: { modalities: ["vibration", "proprioception"], side: "S" } }, { fn: "level", args: { modalities: ["pain_temp"], side: "O" } }] },
      { all: [fn("abn", { items: [{ g: "/sensory/regions/vibration/**/{S}" }, { g: "/sensory/regions/proprioception/**/{S}" }] }),
        { any: [{ fn: "level", args: { modalities: ["pain_temp"], side: "O" } }, fn("bodyPain", { side: "O" })] }] },
      // 0.9.2 (MedBot 0.9.1 §3 iii): UMN on the weak side + pain/temperature loss on the OTHER side (level or hemibody pattern) is already a hemicord (half of Brown-Séquard), capped 0.80 without the dorsal-column arm.
      { all: [sign("SIGN.UMN_PATTERN"), { any: [{ fn: "level", args: { modalities: ["pain_temp"], side: "O" } }, fn("bodyPain", { side: "O" })] }] }] },
    text: { es: "Signos de primera motoneurona y cordones posteriores {S_lado} con vía espinotalámica {O_lado}: hemisección medular {s_f}; segmento {range} = intersección de niveles (±1).", en: "{S} UMN and posterior columns with {O} spinothalamic loss: {s} cord hemisection; segment {range} = intersection of levels (±1)." },
    hyp: { level: "spinal_cord", lesionSide: "ipsi", span: "hemicord", prior: 0, lesion_pattern: "hemisection",
      structure: { atlas_id: "sc.{from}.{s}.hemicord", es: "Hemimédula {s_f} {range}", en: "{s} hemicord {range}" },
      syndrome: { code: "SYN.BROWN_SEQUARD", es: "Síndrome de Brown-Séquard (hemisección medular)", en: "Brown-Séquard syndrome (cord hemisection)" }, territory: null,
      never: ["/sensory/level/pain_temp/{S}", "/sensory/areas/pain_temp/*/{S}", "/sensory/level/vibration/{O}", "/sensory/level/proprioception/{O}", "/sensory/areas/vibration/*/{O}", "/sensory/areas/proprioception/*/{O}"],
      explains: ["/motor/**/{S}", "/reflexes/**/{S}", "/sensory/**", "/coordination/*/{S}", "/gait/**"],
      // hemisection: pyramidal signs are ipsilateral only; contralateral UMN signs point to a bilateral (transverse) lesion.
      contradicts: [{ when: sign("SIGN.UMN_PATTERN", "O"), kind: "soft" }],
      highlight: [{ atlas_id: "sc.{from}.{s}.lateral_corticospinal", role: "pathway", order: 1 }, { atlas_id: "sc.{from}.{s}.fasciculus_gracilis", role: "pathway", order: 2 }, { atlas_id: "sc.{from}.{s}.lateral_spinothalamic", role: "pathway", order: 3 }],
      spans: [{ tract: "hemicord", side: "s", role: "lesion" }],
      camera: { focus: "sc.{from}.m.cord", view: "posterior" }, layers: ["spinal_cord"],
      suggest: [{ pointer: "/sensory/regions/pain_temp", es: "Banda ipsilateral de pérdida de todas las modalidades y signos de segunda motoneurona segmentarios precisan el nivel.", en: "Ipsilateral band of all-modality loss and segmental LMN signs refine the level." }] },
    // 0.9.2 (MedBot 0.9.1 §3): crossed sensory findings WITHOUT any motor component (no weakness on the weak side, no UMN pattern) cannot separate cervical cord / brainstem from a
    // hemisection → cap 0.80.
    // 0.12.1 (PR #27 review I1, MedBot ⚑): with SPHINCTER involvement the picture is an INCOMPLETE hemisection (bilateral, milder on the contralateral side): the rule then also
    // explains the sphincter findings and the contralateral leg weakness, so a transverse cord no longer «explains more» and the side is kept. Capped 0.80 (hemicord vs transverse unresolved).
    variants: [
      // 0.24.0: the sentence names the crossed pain and temperature loss only when it is there
      { when: { not: BODY_O }, set: { text: { es: "Signos de primera motoneurona y de cordones posteriores {S_lado}: posible hemisección medular {s_f}; segmento {range}. Lo que la confirma es la pérdida de dolor y temperatura {O_lado}, que aquí no consta.", en: "{S} UMN and posterior column signs: possible {s} cord hemisection; segment {range}. Loss of pain and temperature {O_lado} confirms it and is not recorded here." } } },
      { when: fn("abn", { items: [{ g: "/sphincters/**" }] }), set: { cap: 0.8, explains: ["/motor/**/{S}", "/motor/groups/hip_flexion/{O}", "/motor/groups/knee_extension/{O}", "/motor/groups/knee_flexion/{O}", "/motor/groups/ankle_dorsiflexion/{O}", "/motor/groups/ankle_plantarflexion/{O}", "/reflexes/**/{S}", "/sensory/**", "/coordination/*/{S}", "/gait/**", "/sphincters/*"] } },
      { when: { not: { any: [sign("SIGN.UMN_PATTERN"), fn("weakIn", { side: "S", limb: "arm" }), fn("weakIn", { side: "S", limb: "leg" })] } }, set: { cap: 0.8 } },
      { when: { not: { any: [fn("abn", { items: [{ g: "/sensory/regions/vibration/**/{S}" }, { g: "/sensory/regions/proprioception/**/{S}" }] }), { fn: "level", args: { modalities: ["vibration", "proprioception"], side: "S" } }] } }, set: { cap: 0.8 } }] },

  { id: "LOC-SC-001", stage: "localize", forEach: "none", validation: "corrected_pending_recheck", review: `${MB} LOC-SC-001`,
    when: { all: [fn("level"), { any: [sign("SIGN.UMN_PATTERN", "any"), { all: [fn("weakIn", { side: "L", limb: "leg" }), fn("weakIn", { side: "R", limb: "leg" })] }] }] },
    text: { es: "Nivel sensitivo y paresia o signos de primera motoneurona en miembros inferiores: médula transversa {range}. El nivel sensitivo es un límite inferior: la lesión está en él o más arriba, a veces en la médula cervical aunque el nivel sea torácico; la resonancia debe cubrir toda la médula por encima.", en: "Sensory level + lower-limb weakness/UMN: transverse cord {range}. The sensory level is a lower limit: the lesion lies at it or higher, sometimes in the cervical cord despite a thoracic level; MRI should cover the whole cord above." },
    hyp: { level: "spinal_cord", lesionSide: "bilateral", span: "transverse", prior: 0, lesion_pattern: "transverse",
      // MedBot PR #8 (S01b): the lesion is at the sensory level or rostral to it → «at T6 or above (often T4–T6)».
      structure: { atlas_id: "sc.{from}.m.cord", es: "Médula a nivel {sens} o por encima, transversa (con frecuencia {from_seg}–{sens})", en: "Cord at {sens} or above, transverse (often {from_seg}–{sens})" }, syndrome: null, territory: null,
      explains: ["/motor/**", "/reflexes/**", "/sensory/**", "/coordination/**", "/gait/**", "/sphincters/*"],
      contradicts: [{ when: fn("legNormal", { side: "L" }), kind: "soft" }, { when: fn("legNormal", { side: "R" }), kind: "soft" },
        ...(["pain_temp", "dorsal_column"] as const).flatMap((m) => {
          const mods = m === "pain_temp" ? ["pain_temp"] : ["vibration", "proprioception"];
          return (["L", "R"] as const).map((s) => ({ when: { all: [fn("level", { modalities: mods, side: s }), { not: fn("level", { modalities: mods, side: s === "L" ? "R" : "L" }) }] }, kind: "soft" as const }));
        })],
      discriminators: [{ id: "DSC-SACRAL_LEVEL", weight: -3 }, { id: "DSC-LEG_AREFLEXIA", weight: -1 }, { id: "DSC-POLYRADICULAR", weight: -1 }, { id: "DSC-LEGS_ASYMMETRIC", weight: -0.5 }, { id: "DSC-LMN_BILATERAL_NO_UMN", weight: -1.5 }, { id: "DSC-DC_SPARED", weight: -1 }],
      highlight: [{ atlas_id: "sc.{from}.m.cord", role: "lesion" }],
      camera: { focus: "sc.{from}.m.cord", view: "posterior" }, layers: ["spinal_cord"] } },

  { id: "LOC-PLX-002", stage: "localize", forEach: "side", validation: "corrected_pending_recheck", review: `${MB} LOC-PLX-002`,
    when: { all: [sign("SIGN.MULTI_NERVE_SAME_ROOT"), fn("weakIn", { limb: "leg", min: 2, definite: false })] },
    text: { es: "Alternativa de baja certeza: plexo lumbosacro/tronco lumbosacro {s} (≥2 nervios con raíz común); no distinguible de raíz sin dolor radicular/Lasègue/EMG paraespinal.", en: "Low-certainty alternative: {s} lumbosacral plexus/trunk (≥2 nerves sharing a root); indistinguishable from root without radicular pain/straight-leg raise/paraspinal EMG." },
    hyp: { level: "plexus", lesionSide: "ipsi", prior: -0.5, lesion_pattern: "focal",
      structure: { atlas_id: "pns.lumbosacral.{s}.plexus", es: "Plexo lumbosacro {s} (tronco lumbosacro)", en: "{s} lumbosacral plexus (lumbosacral trunk)" }, syndrome: null, territory: null,
      explains: ["/motor/groups/*/{S}", "/reflexes/deep_tendon/*/{S}", "/sensory/regions/**/{S}", "/sensory/overall/*", "/gait/*", "/gait/*/{S}"],
      // MedBot recheck: spared S1 does not contradict the lumbosacral trunk; root vs trunk is decided by the prior only.
      contradicts: [], discriminators: [{ id: "DSC-INV_WEAK", weight: 1 }, { id: "DSC-HIPABD_WEAK", weight: 1 }, { id: "DSC-L5_DERMATOME", weight: 0.5 }],
      highlight: [{ atlas_id: "pns.lumbosacral.{s}.plexus", role: "lesion" }],
      camera: { focus: "pns.lumbosacral.{s}.plexus", view: "posterior" }, layers: ["peripheral_nerves"] } },

  // Peroneal / sciatic / deep peroneal: generated from the PN family table (families/pn.ts).
  PN("LOC-PN-010"), PN("LOC-PN-012"), PN("LOC-PN-011"),

  ...PNS_RULES,
  ...SYNDROME_RULES,
  ...B03_RULES,
  ...CENTRAL_RULES,

  // Radiculopathies: one rule per root, generated from data/roots.ts.
  ...RADIC_ROOTS.map((r): LocRule => ({
    id: r.locRule, stage: "localize", forEach: "side", root: r.root, validation: r.narrow ? "pending" : "corrected_pending_recheck", review: r.narrow ? "0.23.0 (pending clinical review)" : `${MB} LOC-RAD-051`,
    when: { all: [{ any: [
      sign(`SIGN.MYOTOME_${r.root}`), r.narrow ? { all: [fn("mainRootWeak"), sign(`SIGN.DERMATOME_${r.root}`)] } : fn("mainRootWeak"),
      // MedBot ronda 3: L5 always a differential when a peroneal or L5-dermatome pattern is present.
      ...(r.root === "L5" ? [sign("SIGN.PERONEAL_MOTOR_PATTERN"), sign("SIGN.DEEP_PERONEAL_PATTERN"),
        { all: [sign("SIGN.DERMATOME_L5"), fn("weakIn", { groups: ["ankle_dorsiflexion"], definite: false })] }] : []),
      // MedBot ronda 3: L4 has no muscle with main root L4 (quad = L3, TA main = "-"); use the full root list.
      ...(r.root === "L4" ? [fn("rootListedWeak"), { all: [fn("multiNerveThisRoot"), fn("dtrIs", { reflex: "patellar", is: "reduced" })] }] : []),
    ] }, { not: sign("SIGN.UMN_PATTERN") },
      // 0.7.0 MedBot batch-03 P0 #1, corrected 0.9.0 (MedBot PR #8, RAD family): arm AND leg weak on the same side excludes
      // the root only when NO limb has a radicular marker (dermatome or segmental reflex); with markers, two roots /
      // multifocal stay possible (double radiculopathy).
      { not: { all: [fn("weakIn", { side: "S", limb: "arm" }), fn("weakIn", { side: "S", limb: "leg" }), { not: RADIC_MARKER("arm") }, { not: RADIC_MARKER("leg") }] } }] },
    text: { es: "Debilidad en músculos de la raíz {root} {S_lado} (miotomo de ≥2 nervios si está presente; dermatoma y reflejo solo de apoyo): compatible con afectación de la raíz {root} {s_f}.", en: "{S} weakness in {root}-root muscles (≥2-nerve myotome if present; dermatome and reflex supportive only): {s} {root} root." },
    hyp: { level: "root", lesionSide: "ipsi", span: "root", prior: r.prior, lesion_pattern: "focal",
      structure: { atlas_id: `pns.${r.plexus}.{s}.root_{root}`, es: "Raíz {root} {s_f}", en: "{s} {root} root" },
      syndrome: { code: `SYN.RADICULOPATHY_${r.root}`, es: `Afectación de la raíz ${r.root}`, en: `${r.root} radiculopathy` }, territory: null,
      explains: ["/motor/groups/{ROOT_MUSCLES}/{S}", ...r.reflexes.map((x) => `/reflexes/deep_tendon/${x}/{S}`), `/sensory/regions/*/${r.root}/{S}`,
        ...r.overlapTerritories.map((t) => `/sensory/regions/*/${t}/{S}`), ...areaGlobs(ROOT_AREAS[r.root]), "/sensory/overall/*", ...(r.gait.includes("pattern") ? [] : ["/gait/pattern"]), ...r.gait.map((g) => g === "pattern" ? "/gait/pattern" : `/gait/${g}/{S}`)],
      // MedBot recheck LOC-RAD-051: spared main-root muscles count per muscle (unless the root has explicit discriminators
      // for them) and a single-nerve trigger without a ≥2-nerve myotome gets an extra soft.
      contradicts: [...(ROOT_DISC[r.root]?.coversSpared ? [] : [{ when: fn("mainRootSpared"), kind: "soft" as const, perFinding: true }]),
        { when: { not: sign(`SIGN.MYOTOME_${r.root}`) }, kind: "soft" as const },
        // 0.22.0: a root lesion lowers its reflex, it never makes it brisk
        ...(r.reflexes.length ? [{ when: fn("dtrIs", { side: "S", reflexes: r.reflexes, is: "brisk" }), kind: "incompatible" as const }] : []),
        // A root lesion never gives language, neglect, facial or visual field signs; a partner lesion may explain them (one penalty per finding).
        // «/**»: they rule the root out but are not worth suggesting as the next test (clueGlobs skips them).
        { when: fn("abn", { items: ["/mental_status/language/**", "/mental_status/neglect/**", "/cranial_nerves/VII/lower_face/**", "/cranial_nerves/II/visual_fields/**"].map((g) => ({ g })) }), kind: "incompatible" as const },
        ...(r.reflexContradicts ? [{ when: fn("rootReflexNormal", { reflexes: r.reflexes }), kind: "soft" as const }] : [])],
      discriminators: ROOT_DISC[r.root]?.refs ?? [],
      highlight: [{ atlas_id: `pns.${r.plexus}.{s}.root_{root}`, role: "lesion" }],
      camera: { focus: `pns.${r.plexus}.{s}.root_{root}`, view: "posterior" }, layers: ["peripheral_nerves"],
      suggest: r.root === "L5" ? [{ pointer: "/motor/groups/hip_extension", es: "Glúteo mayor (S1) y marcha de puntillas: L5 vs S1.", en: "Gluteus maximus (S1) and toe walking: L5 vs S1." },
        { pointer: "/gait/toe_walk", es: "Marcha de puntillas (S1).", en: "Toe walking (S1)." }] : [] },
    // 0.9.2 NeuroQA: an isolated arm monoparesis (nothing else) does not single out ONE root (nor root vs plexus vs cortex) → approximate, cap 0.55.
    // 0.22.0: a brisk reflex of the same root leaves the root as a mere possibility (own criterion: cap 0.6 with a 3+; the engine lowers it to 0.5 with a 4+).
    variants: r.plexus !== "brachial" ? (r.reflexes.length ? [{ when: fn("dtrIs", { side: "S", reflexes: r.reflexes, is: "brisk" }), set: { cap: 0.6, approximate: true } }] : undefined) : [
      ...(r.reflexes.length ? [{ when: fn("dtrIs", { side: "S", reflexes: r.reflexes, is: "brisk" }), set: { cap: 0.6, approximate: true } }] : []),
      // 0.9.2 (MedBot 0.9.1 §4a): one weak arm WITHOUT both a territory reflex and a dermatome stays ≤ 0.8 (one of them); with neither it is the isolated case: 0.55, approximate,
      // explicit differential in the label (root / plexus / motor cortex / cervical cord), the candidate root only as a candidate region.
      { when: { all: [sign("SIGN.MONOPARESIS_ARM"), { not: { all: [fn("abn", { items: r.reflexes.map((x) => ({ g: `/reflexes/deep_tendon/${x}/{S}` })) }), fn("abn", { items: [{ g: `/sensory/regions/*/${r.root}/{S}` }] })] } }] }, set: { cap: 0.8 } },
      { when: ISO_ARM, set: { cap: 0.55, approximate: true, structure: ISO_ARM_STRUCT, highlight: [{ atlas_id: `pns.${r.plexus}.{s}.root_{root}`, role: "candidate" }] } }],
  })),
];

export const RANK_RULE = { id: "RNK-PARS-001", discId: "RNK-DISC-001", validation: "corrected_pending_recheck" as Validation, review: "medical-review.md §01-v0.2.0 A RNK-PARS-001",
  // prior: log-odds weight 1 (MedBot recheck, ⚑ order of magnitude); confidence = relative weight capped at 0.95.
  weights: { explained: 1, unexplained: 1, hard: 3, incompatible: 1, soft: 0.5, prior: 1 }, maxConfidence: 0.95,
  // 0.4.0 open world (calibrated on the synthetic bench, test/calibration.ts; ⚑ pending clinical validation):
  // confidence_i = exp(key_i/T) / (Σ_j exp(key_j/T) + exp(nullKey/T)). The null term is «a localization the rules do not
  // model / not enough evidence»: its share is `unknown_mass`. Status `undetermined` when the top hypothesis is below
  // abstainBelow or does not beat the null.
  temperature: CALIBRATION.temperature, nullKey: CALIBRATION.nullKey, nullKeyClear: CALIBRATION.nullKeyClear, abstainBelow: CALIBRATION.abstainBelow };
export const DISC_RULE = { id: "RNK-DISC-001", validation: "pending" as Validation, review: "VP request (round 3); weights ⚑ for MedBot" };
export const NRM_RULE = { id: "NRM-SIDE-001", validation: "corrected_pending_recheck" as Validation, review: `${MB} NRM-SIDE-001` };
LOCALIZE.push(...SIGN_RULES.filter((r) => !r.coarse), ...COARSE_RULES, ...COGNITION_RULES, ...SIGN_RULES.filter((r) => r.coarse));
LOCALIZE.splice(0, LOCALIZE.length, ...LOCALIZE.map(connectSigns)); // ALG-F-07
export const RULES: Rule[] = [...DERIVE, ...LOCALIZE];

// ---- medical_validation after MedBot recheck of 0.2.0 (medical-review.md "01-data-contract.md v0.2.0 — recheck MedBot").
const APPROVED = new Set(["NRM-SIDE-001", "DRV-MOT-004", "DRV-MOT-005", "DRV-CTX-001", "DRV-CTX-002", "DRV-AUT-001", "DRV-CRB-001", "DRV-CRB-002",
  "DRV-SEN-001", "DRV-SEN-004", "DRV-SEN-005", "DRV-SEN-006", "DRV-SEN-007", "DRV-SEN-008", "DRV-RAD-005", "DRV-RAD-006", "DRV-RAD-007",
  "DRV-PN-010", "DRV-PN-011", "DRV-PN-013", "LOC-SC-001", "LOC-SC-002", "LOC-PLX-002", "LOC-PN-010"]);
/** The 21 "corregir" rows: correction applied → corrected_pending_recheck (the 5 new radicular rules → pending). */
const CORRECTED = new Set(["DRV-UMN-001", "DRV-UMN-002", "DRV-LMN-001", "DRV-MOT-000", "DRV-MOT-002", "DRV-MOT-003", "DRV-CTX-003", "DRV-CN-010",
  "LOC-CTX-001", "LOC-CTX-002", "LOC-SUB-001", "LOC-BS-021", "LOC-BS-031", "LOC-PN-012", "LOC-RAD-051", "LOC-RAD-041"]);
const RECHECK = "medical-review.md §01-v0.2.0 A";
for (const r of RULES) {
  if (APPROVED.has(r.id)) { r.validation = "approved"; r.review = `${RECHECK} ${r.id}`; }
  else if (CORRECTED.has(r.id)) { r.validation = "corrected_pending_recheck"; r.review = `${RECHECK} ${r.id}`; }
  else r.validation = "pending";
}
NRM_RULE.validation = "approved";
/** 0.9.0 MedBot PR #8 review (medical-review.md «Revisión médica MedBot · PR #8 (f3/engine) · ruleset 0.8.0»): APROBADA → approved;
 *  APROBADA CON CAMBIO (change applied) → corrected_pending_recheck. Rules MedBot did not review (AUT-002, NMJ-003, CN-011) stay pending. */
const PR8 = "medical-review.md PR #8";
const PR8_APPROVED = ["LOC-BS-033", "LOC-PN-023", "LOC-PN-060", "LOC-PN-070", "LOC-CN-004", "LOC-CTX-007", "LOC-CTX-008", "DRV-CRB-001", "DRV-PN-030", "LOC-SUB-001"];
const PR8_CORRECTED = ["LOC-CTX-006", "LOC-SUB-006", "LOC-SUB-007", "LOC-BS-032", "LOC-BS-040", "LOC-BS-041", "LOC-NMJ-002", "LOC-MUS-002",
  "LOC-PN-061", "LOC-PLX-010", "LOC-AUT-001", "LOC-BS-034", ...RADIC_ROOTS.filter((r) => !r.narrow).map((r) => r.locRule)];
for (const r of RULES) {
  if (PR8_APPROVED.includes(r.id)) { r.validation = "approved"; r.review = `${PR8} ${r.id}`; }
  else if (PR8_CORRECTED.includes(r.id)) { r.validation = "corrected_pending_recheck"; r.review = `${PR8} ${r.id} (cambio aplicado en 0.9.0)`; }
}
/** 0.9.1: MedBot ruleset-0.9.0 review (medical-review.md «ruleset 0.9.0»): AUT-002 and NMJ-003 «aprobada con cambio» (applied) and AUT-001, BS-040,
 *  PNP-002, NMJ-002 changed as asked → corrected_pending_recheck; CN-011 «aprobada» (two precisions applied) → approved.
 *  Changed or created after the reviews by the NeuroQA Brown-Séquard/Wallenberg round → pending MedBot again. */
const PR9 = "medical-review.md «ruleset 0.9.0»";
for (const r of RULES) {
  if (["LOC-AUT-002", "LOC-NMJ-003", "LOC-AUT-001", "LOC-BS-040", "LOC-PNP-002", "LOC-NMJ-002"].includes(r.id)) { r.validation = "corrected_pending_recheck"; r.review = `${PR9} ${r.id} (cambio aplicado en 0.9.1)`; }
  else if (r.id === "LOC-CN-011") { r.validation = "approved"; r.review = `${PR9} ${r.id}`; }
  else if (["LOC-SUB-001", "LOC-PLX-010", "LOC-CTX-009", "LOC-SC-010", "DRV-MOT-006"].includes(r.id) || RADIC_ROOTS.some((x) => x.locRule === r.id && x.plexus === "brachial" && !x.narrow)) { r.validation = "pending"; r.review = "0.9.2 NeuroQA overconfidence round (isolated arm monoparesis / arm + UMN signs): new or changed after review, pending MedBot"; }
  else if (["LOC-BS-031", "LOC-SC-002", "LOC-CTX-005", "LOC-SC-008", "LOC-SC-009"].includes(r.id)) { r.validation = "pending"; r.review = `0.9.1 NeuroQA round (Brown-Séquard/Wallenberg shortcuts): changed after review, pending MedBot`; }
}
