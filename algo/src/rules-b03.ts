// Ruleset 0.7.0 — MedBot batch-03 fixes (docs/medbot-batch-03.md §2, P0). ALL `pending` MedBot/neurologist review (⚑).
// Minimal rules for confident errors found on the 81 textbook cases: medial medulla (Dejerine), locked-in (bilateral
// ventral pons), Lambert-Eaton pattern (presynaptic NMJ), facial + distal myopathy (myotonic dystrophy pattern) and
// hemiparesis without pyramidal signs (acute UMN can be flaccid/areflexic: central, not radicular).
import { fn, sign, ISO_ARM, ISO_ARM_UMN, ISO_ARM_STRUCT, type Cond, type LocRule } from "./dsl.ts";
import { areaGlobs } from "./sensory.ts";
import { PN } from "./families/pn.ts";
import { CN } from "./families/cn.ts";

const REV = "0.7.0 MedBot batch-03 (pending MedBot/neurologist review)";
type Hyp = LocRule["hyp"];
const L = (id: string, forEach: "side" | "none", when: Cond, es: string, en: string, hyp: Hyp, variants?: LocRule["variants"]): LocRule =>
  ({ id, stage: "localize", forEach, validation: "pending", review: REV, when, text: { es, en }, hyp, ...(variants ? { variants } : {}) });
const abn = (...g: string[]): Cond => fn("abn", { items: g.map((x) => ({ g: x })) });
const UMN_ANY: Cond = { any: [sign("SIGN.UMN_PATTERN", "any"), fn("bilatUmn")] };
const LIMB_WEAK = (limb: "arm" | "leg"): Cond => ({ any: [fn("weakIn", { side: "S", limb, min: 2, definite: false }), fn("weakIn", { side: "S", limb, maxBase: 3 })] });
const GAZE_BILAT: Cond = { val: "/cranial_nerves/eom/horizontal_gaze_palsy", in: ["bilateral"] };
const DC_ABN: Cond = { any: [{ val: "/sensory/overall/vibration", in: ["abnormal"] }, { val: "/sensory/overall/proprioception", in: ["abnormal"] }, abn("/sensory/regions/vibration/**", "/sensory/regions/proprioception/**")] };
const DISTAL_DEFINITE: Cond = { any: (["L", "R"] as const).map((side) => fn("weakIn", { side, groups: ["ankle_dorsiflexion", "ankle_plantarflexion", "finger_abduction", "finger_flexion", "wrist_extension"] })) };
const C8T1 = (X: "S"): Cond => ({ any: [fn("sensIs", { side: X, regions: ["C8", "T1"], is: "abnormal" }), fn("weakIn", { side: X, groups: ["finger_abduction", "thumb_abduction", "finger_flexion_ulnar"], definite: false })] });
const LMN_LOCAL = (X: "S" | "O"): Cond => abn(`/motor/atrophy/*/{${X}}`, `/motor/fasciculations/*/{${X}}`);

/** Oculosympathetic pathway down to the ciliospinal centre: candidates only, the level stays open. */
const SYMPATHETIC = [...["midbrain", "pons", "medulla"].map((x) => `bs.${x}.{s}.descending_sympathetic`), ...["c1", "c2", "c3", "c4", "c5", "c6", "c7", "c8", "t1"].map((x) => `sc.${x}.{s}.descending_sympathetic`)]
  .map((atlas_id) => ({ atlas_id, role: "candidate" as const }));

export const B03_RULES: LocRule[] = [
  // batch-03 §1.2 / P0 #1: arm + leg weakness on one side (other side strong) without pyramidal signs examined or with
  // hypo/areflexia = central motor pathway (acute phase), never multiple roots. Height open (frame).
  // MedBot PR #8 #2: (a) ≥2 weak groups per limb or a clearly weak (≤3) group; (b) soft vs same-side ataxia; (c) {s_f}.
  L("LOC-SUB-006", "side", { all: [LIMB_WEAK("arm"), LIMB_WEAK("leg"), { not: fn("weakIn", { side: "O", definite: false }) },
      { not: sign("SIGN.UMN_PATTERN") }, { not: LMN_LOCAL("S") }, { not: abn("/sensory/regions/**") },
      { not: sign("SIGN.NEGLECT") }, { not: sign("SIGN.APHASIA", "any") }] },
    "Debilidad de brazo y pierna {S} sin signos de primera motoneurona explorados (o con hipo/arreflexia, posible en fase aguda): vía corticoespinal {s_f}; una sola raíz o nervio no afecta brazo y pierna a la vez. La altura queda abierta: si la cara está respetada, también puede ser la médula cervical alta {S_f}.",
    "{S} arm and leg weakness without upper motor neuron signs examined (or with hypo/areflexia, possible in the acute phase): {s} corticospinal pathway; no single root or nerve affects arm and leg together. Height open: if the face is spared, the {S} upper cervical cord is also possible.",
    { frame: "system_side", level: "subcortical", lesionSide: "contra", prior: 0, lesion_pattern: "focal",
      structure: { atlas_id: "wm.{s}.internal_capsule_posterior_limb", es: "Vía corticoespinal {s_f} (altura no determinable sin signos piramidales)", en: "{s} corticospinal pathway (height undetermined without pyramidal signs)" },
      syndrome: { code: "SYN.HEMIPARESIS_FLACCID", es: "Hemiparesia sin signos piramidales", en: "Hemiparesis without pyramidal signs" }, territory: null,
      explains: ["/motor/**/{S}", "/reflexes/deep_tendon/*/{S}", "/gait/*", "/gait/*/{S}", "/cranial_nerves/VII/lower_face/{S}", "/speech/*"],
      contradicts: [{ when: abn("/motor/atrophy/*/{S}", "/motor/fasciculations/*/{S}"), kind: "incompatible" }, { when: sign("SIGN.APPENDICULAR_ATAXIA"), kind: "soft" }],
      highlight: [{ atlas_id: "wm.{s}.internal_capsule_posterior_limb", role: "lesion" }, { atlas_id: "bs.pons.{s}.corticospinal_tract", role: "candidate" }, { atlas_id: "bs.medulla.{s}.corticospinal_tract", role: "candidate" }],
      camera: { focus: "wm.{s}.internal_capsule_posterior_limb", view: "lateral_{s}" }, layers: ["subcortical", "brainstem"],
      suggest: [{ pointer: "/reflexes/plantar", es: "Plantar, reflejos y tono: confirman la primera motoneurona (pueden faltar en la fase aguda).", en: "Plantar, reflexes and tone confirm the upper motor neuron (may be absent acutely)." }] }),

  // P0 #3 (B08, Dejerine): ipsilateral peripheral XII (deviation toward + atrophy) + contralateral hemiparesis sparing the
  // face ± contralateral posterior-column loss.
  L("LOC-BS-032", "side", { all: [{ val: "/cranial_nerves/XII/deviation", in: ["{S}"] }, { any: [{ val: "/cranial_nerves/XII/atrophy/{S}", in: ["present"] }, fn("weakIn", { side: "O" })] },
      fn("weakIn", { side: "O" })] },
    "Lengua desviada hacia el lado {S} (XII periférico {s}) con hemiparesia {O_f} que respeta la cara: bulbo medial {s} (núcleo/fascículo del XII, pirámide y lemnisco medial; síndrome de Dejerine).",
    "Tongue deviating to the {S} side ({s} peripheral XII) with {O} hemiparesis sparing the face: {s} medial medulla (XII nucleus/fascicle, pyramid, medial lemniscus; Dejerine syndrome).",
    { level: "brainstem", sublevel: "medulla", lesionSide: "ipsi", prior: -0.5, lesion_pattern: "focal",
      structure: { atlas_id: "bs.medulla.{s}.hypoglossal_nucleus", es: "Bulbo medial {s} (XII + pirámide + lemnisco medial)", en: "{s} medial medulla (XII + pyramid + medial lemniscus)" },
      syndrome: { code: "SYN.MEDIAL_MEDULLARY", es: "Síndrome bulbar medial (Dejerine)", en: "Medial medullary syndrome (Dejerine)" }, territory: null,
      explains: ["/cranial_nerves/XII/**", "/motor/**/{O}", "/reflexes/**/{O}", "/sensory/overall/vibration", "/sensory/overall/proprioception", "/sensory/regions/vibration/**/{O}", "/sensory/regions/proprioception/**/{O}", "/gait/*", "/speech/*"],
      // MedBot PR #8 #4: contralateral (supranuclear) facial weakness occurs in medial medullary infarcts → soft, not hard;
      // medial lemniscus = lesion only when vibration/position are abnormal, otherwise candidate.
      contradicts: [{ when: fn("anyVal", { pointers: ["/cranial_nerves/VII/lower_face/{O}"], in: ["weak"] }), kind: "soft" }],
      highlight: [{ atlas_id: "bs.medulla.{s}.hypoglossal_nucleus", role: "lesion" }, { atlas_id: "bs.medulla.{s}.corticospinal_tract", role: "lesion" },
        { atlas_id: "bs.medulla.{s}.medial_lemniscus", role: "lesion", when: DC_ABN }, { atlas_id: "bs.medulla.{s}.medial_lemniscus", role: "candidate", when: { not: DC_ABN } }, { atlas_id: "cn.12.{s}.nerve", role: "pathway", order: 1 }],
      camera: { focus: "bs.medulla.{s}.hypoglossal_nucleus", view: "anterior" }, layers: ["brainstem"] }),

  // P0 #4 (B12): quadriplegia + bilateral facial/bulbar palsy or bilateral horizontal gaze palsy with preserved alertness =
  // bilateral ventral pons (locked-in). One lesion, not two Millard-Gubler.
  // MedBot PR #8 #6: requires UMN signs or bilateral horizontal gaze palsy (facial diplegia alone is not enough: GBS);
  // generalized areflexia without extensor plantars, or bilateral eye-closure weakness (peripheral facial) → incompatible.
  L("LOC-BS-040", "none", { all: [fn("weakIn", { side: "L", limb: "arm" }), fn("weakIn", { side: "R", limb: "arm" }), fn("weakIn", { side: "L", limb: "leg" }), fn("weakIn", { side: "R", limb: "leg" }),
      { any: [UMN_ANY, { val: "/cranial_nerves/eom/horizontal_gaze_palsy", in: ["bilateral"] }] },
      { any: [{ val: "/cranial_nerves/eom/horizontal_gaze_palsy", in: ["bilateral"] }, { all: [{ val: "/cranial_nerves/VII/lower_face/L", in: ["weak"] }, { val: "/cranial_nerves/VII/lower_face/R", in: ["weak"] }] }] },
      { not: { val: "/mental_status/consciousness", in: ["drowsy", "stuporous", "comatose"] } }] },
    "Tetraparesia con diplejía facial/bulbar o parálisis bilateral de la mirada horizontal y conciencia conservada: base de la protuberancia bilateral (síndrome de enclaustramiento; territorio basilar).",
    "Quadriparesis with facial/bulbar diplegia or bilateral horizontal gaze palsy and preserved alertness: bilateral basis pontis (locked-in syndrome; basilar territory).",
    { level: "brainstem", sublevel: "pons", lesionSide: "bilateral", prior: -0.5, lesion_pattern: "focal",
      structure: { atlas_id: "bs.pons.m.gross", es: "Base de la protuberancia bilateral", en: "Bilateral basis pontis" },
      syndrome: { code: "SYN.LOCKED_IN", es: "Síndrome de enclaustramiento", en: "Locked-in syndrome" },
      territory: { atlas_id: "terr.vb.m.basilar", es: "Arteria basilar — territorio vascular compatible con el patrón (no implica etiología)", en: "Basilar artery — vascular territory compatible with the pattern (does not imply etiology)" },
      explains: ["/motor/**", "/reflexes/**", "/cranial_nerves/VII/**", "/cranial_nerves/IX_X/**", "/cranial_nerves/XII/**", "/cranial_nerves/eom/**", "/cranial_nerves/V/motor/**", "/speech/*", "/gait/**", "/coordination/**"],
      contradicts: [{ when: { val: "/mental_status/consciousness", in: ["drowsy", "stuporous", "comatose"] }, kind: "hard" },
        // MedBot 0.9.0 BS-040: with bilateral conjugate horizontal gaze palsy (a pontine sign GBS does not explain) these two exclusions become soft.
        { when: { all: [fn("areflexia"), { not: { any: [{ val: "/reflexes/plantar/L/response", in: ["extensor"] }, { val: "/reflexes/plantar/R/response", in: ["extensor"] }] } }, { not: GAZE_BILAT }] }, kind: "incompatible" },
        { when: { all: [fn("areflexia"), { not: { any: [{ val: "/reflexes/plantar/L/response", in: ["extensor"] }, { val: "/reflexes/plantar/R/response", in: ["extensor"] }] } }, GAZE_BILAT] }, kind: "soft" },
        // bilateral eye-closure weakness = peripheral facial diplegia (GBS) only WITHOUT pyramidal signs: in a true locked-in
        // (MedBot's own B12) the face is fully weak and the pyramidal signs are present.
        { when: { all: [{ val: "/cranial_nerves/VII/eye_closure/L", in: ["weak"] }, { val: "/cranial_nerves/VII/eye_closure/R", in: ["weak"] }, { not: UMN_ANY }, { not: GAZE_BILAT }] }, kind: "incompatible" },
        { when: { all: [{ val: "/cranial_nerves/VII/eye_closure/L", in: ["weak"] }, { val: "/cranial_nerves/VII/eye_closure/R", in: ["weak"] }, { not: UMN_ANY }, GAZE_BILAT] }, kind: "soft" }],
      highlight: [{ atlas_id: "bs.pons.l.corticospinal_tract", role: "lesion" }, { atlas_id: "bs.pons.r.corticospinal_tract", role: "lesion" }, { atlas_id: "terr.vb.m.basilar", role: "territory" }],
      camera: { focus: "bs.pons.m.gross", view: "anterior" }, layers: ["brainstem", "vessels"],
      suggest: [{ pointer: "/cranial_nerves/eom/vertical_gaze_palsy", always: true, es: "Explorar los movimientos oculares verticales y el parpadeo voluntario: conservados = enclaustramiento (lesión protuberancial ventral, su canal de comunicación); también afectados = afectación flácida arrefléxica de raíces y nervios o de la unión neuromuscular.", en: "Examine vertical eye movements and voluntary blinking: spared = locked-in syndrome (ventral pontine lesion, the communication channel); also lost = flaccid areflexic polyneuropathy/NMJ." }] }),

  // P0 #7 (M03): symmetric proximal leg weakness + hypo/areflexia + sensation examined normal = presynaptic NMJ pattern.
  L("LOC-NMJ-002", "none", { all: [fn("proximalSym"), fn("areflexia", { min: 2 }), { not: UMN_ANY }, { not: abn("/sensory/**") }] },
    "Debilidad proximal y simétrica con hipo/arreflexia y sensibilidad normal: unión neuromuscular presináptica (patrón de Lambert-Eaton); la facilitación tras el ejercicio y la disautonomía lo apoyan.",
    "Symmetric proximal weakness with hypo/areflexia and normal sensation: presynaptic neuromuscular junction (Lambert-Eaton pattern); post-exercise facilitation and dysautonomia support it.",
    // MedBot PR #8 #8: rare → prior −1; «approximate», max 0.5, without a discriminating finding (post-exercise facilitation
    // is the optional field /signs/maneuvers/facilitation since 0.22.0: present → no cap); motor GBS stays in the differential (PNP-002 fires too).
    { level: "nmj", lesionSide: "bilateral", prior: -1, cap: 0.5, approximate: true, lesion_pattern: "diffuse",
      structure: { atlas_id: "", es: "Unión neuromuscular presináptica (de forma difusa)", en: "Presynaptic neuromuscular junction (diffuse)" },
      syndrome: { code: "SYN.LAMBERT_EATON", es: "Patrón de Lambert-Eaton", en: "Lambert-Eaton pattern" }, territory: null,
      explains: ["/motor/**", "/reflexes/deep_tendon/**", "/gait/**", "/fatigability/**", "/cranial_nerves/eyelids/**", "/cranial_nerves/IX_X/**", "/speech/*"],
      contradicts: [{ when: abn("/sensory/**"), kind: "incompatible" }, { when: UMN_ANY, kind: "incompatible" },
        // 0.23.0: myotonia comes from the muscle fibre; the junction does not give it, not even with facilitation
        { when: abn("/signs/movement/myotonia"), kind: "hard" }],
      discriminators: [{ id: "DSC-SENSORY_ALL_NORMAL", weight: 1 }, { id: "DSC-DISTAL_WEAK", weight: -1 }, { id: "DSC-DIPLOPIA_OPHTHALMOPARESIS", weight: -1 }],
      highlight: [], camera: { focus: "", view: "auto" }, layers: [],
      suggest: [{ pointer: "/signs/maneuvers/facilitation", always: true, with: ["LOC-NMJ-002", "LOC-PNP-002"], es: "Reexplorar reflejos y fuerza tras 10 s de contracción máxima: la facilitación (aumento) orienta a Lambert-Eaton frente a Guillain-Barré motor.", en: "Re-examine reflexes and strength after 10 s of maximal contraction: facilitation (increase) points to Lambert-Eaton rather than motor Guillain-Barré." }, { pointer: "/fatigability", es: "Fuerza y reflejos tras 10 s de ejercicio: la facilitación apoya Lambert-Eaton.", en: "Strength and reflexes after 10 s of exercise: facilitation supports Lambert-Eaton." }] },
    [{ when: fn("abn", { items: [{ g: "/signs/maneuvers/facilitation" }] }), set: { cap: 0.9, approximate: false } }]),

  // P0 #8 (M05): bilateral facial weakness ± ptosis + limb weakness with normal sensation and no UMN = myopathy
  // (facial + distal: myotonic dystrophy pattern).
  L("LOC-MUS-002", "none", { all: [{ val: "/cranial_nerves/VII/eye_closure/L", in: ["weak"] }, { val: "/cranial_nerves/VII/eye_closure/R", in: ["weak"] },
      fn("weakIn", { side: "L", definite: false }), fn("weakIn", { side: "R", definite: false }), { not: UMN_ANY }, { not: abn("/sensory/**") }, { not: abn("/fatigability/**") }] },
    "Debilidad facial bilateral (± ptosis) con debilidad de miembros, sensibilidad normal y sin signos de primera motoneurona: músculo (patrón facial y distal, como en la distrofia miotónica tipo 1); la miotonía lo apoya.",
    "Bilateral facial weakness (± ptosis) with limb weakness, normal sensation and no upper motor neuron signs: muscle (facial + distal pattern, as in type 1 myotonic dystrophy); myotonia supports it.",
    // MedBot PR #8 #9: «facial and distal» label only with definite distal weakness; areflexia −2, diplopia/ophthalmoparesis
    // −1.5 (points to the NMJ); confidence < 0.9 without myotonia (no myotonia field in input 0.3.0 → cap 0.85).
    { level: "muscle", lesionSide: "bilateral", prior: 0, cap: 0.85, lesion_pattern: "diffuse",
      structure: { atlas_id: "", es: "Músculo (miopatía con afectación facial, de forma difusa)", en: "Muscle (myopathy with facial involvement, diffuse)" },
      syndrome: { code: "SYN.MYOPATHY_FACIAL", es: "Síndrome miopático con afectación facial", en: "Myopathic syndrome with facial involvement" }, territory: null,
      explains: ["/motor/**", "/reflexes/deep_tendon/**", "/cranial_nerves/VII/**", "/cranial_nerves/eyelids/**", "/cranial_nerves/XI/**", "/cranial_nerves/IX_X/**", "/speech/*", "/gait/**"],
      contradicts: [{ when: abn("/sensory/**"), kind: "incompatible" }, { when: UMN_ANY, kind: "incompatible" }],
      discriminators: [{ id: "DSC-SENSORY_ALL_NORMAL", weight: 1 }, { id: "DSC-REFLEXES_ABSENT", weight: -2 }, { id: "DSC-DIPLOPIA_OPHTHALMOPARESIS", weight: -1.5 }],
      highlight: [], camera: { focus: "", view: "auto" }, layers: [] },
    [{ when: DISTAL_DEFINITE, set: {
      structure: { atlas_id: "", es: "Músculo (facial y distal: patrón de distrofia miotónica, de forma difusa)", en: "Muscle (facial and distal: myotonic dystrophy pattern, diffuse)" },
      syndrome: { code: "SYN.MYOPATHY_FACIAL_DISTAL", es: "Síndrome miopático facial y distal", en: "Facial and distal myopathic syndrome" } } }]),

  // P0 #5 (B03, Claude): CN III palsy S + appendicular ataxia O WITHOUT hemiparesis = S dorsomedial midbrain tegmentum
  // (III fascicle + red nucleus / decussated superior cerebellar peduncle). One lesion, not III + cerebellum.
  L("LOC-BS-033", "side", { all: [{ val: "/cranial_nerves/eom/cn3_palsy/{S}", in: ["partial", "complete"] }, sign("SIGN.APPENDICULAR_ATAXIA", "O"), { not: fn("weakIn", { side: "O", definite: false }) }] },
    "III par {S_lado} con ataxia {O_f} sin hemiparesia: tegmento mesencefálico {s} (fascículo del III y núcleo rojo / pedúnculo cerebeloso superior ya decusado; síndrome de Claude). Una sola lesión explica ambos.",
    "{S} CN III palsy with {O} ataxia and no hemiparesis: {s} midbrain tegmentum (CN III fascicle and red nucleus / decussated superior cerebellar peduncle; Claude syndrome). One lesion explains both.",
    { level: "brainstem", sublevel: "midbrain", lesionSide: "ipsi", prior: 0.5, lesion_pattern: "focal",
      structure: { atlas_id: "bs.midbrain.{s}.red_nucleus", es: "Tegmento mesencefálico {s} (fascículo del III + núcleo rojo)", en: "{s} midbrain tegmentum (CN III fascicle + red nucleus)" },
      syndrome: { code: "SYN.CLAUDE", es: "Síndrome de Claude", en: "Claude syndrome" }, territory: null,
      explains: ["/cranial_nerves/eom/cn3_palsy/{S}", "/cranial_nerves/eom/diplopia", "/cranial_nerves/pupils/*/{S}", "/cranial_nerves/pupils/anisocoria_greater_in", "/cranial_nerves/eyelids/ptosis/{S}", "/coordination/*/{O}", "/coordination/truncal_ataxia", "/gait/**", "/speech/*", "/movement/**/{O}"],
      contradicts: [{ when: fn("weakIn", { side: "O" }), kind: "soft" }],
      highlight: [{ atlas_id: "bs.midbrain.{s}.red_nucleus", role: "lesion" }, { atlas_id: "bs.midbrain.{s}.oculomotor_nucleus", role: "lesion" }, { atlas_id: "bs.midbrain.{s}.superior_cerebellar_peduncle", role: "pathway", order: 1 }],
      camera: { focus: "bs.midbrain.{s}.red_nucleus", view: "anterior" }, layers: ["brainstem"] }),

  // P0 #12 (B10): INO on both sides = bilateral MLF (one paramedian lesion), not two lesions.
  L("LOC-BS-041", "none", { all: [{ val: "/cranial_nerves/eom/ino/L", in: ["present"] }, { val: "/cranial_nerves/eom/ino/R", in: ["present"] }] },
    "Oftalmoplejía internuclear bilateral: ambos fascículos longitudinales mediales (lesión paramediana de la protuberancia o el mesencéfalo).",
    "Bilateral internuclear ophthalmoplegia: both medial longitudinal fasciculi (paramedian pontine or midbrain lesion).",
    { level: "brainstem", sublevel: "pons", lesionSide: "bilateral", prior: 2, lesion_pattern: "focal",
      // MedBot PR #8 #7: SYN.BILATERAL_INO (WEBINO needs exotropia); midline structure ID.
      structure: { atlas_id: "bs.pons.m.gross", es: "Fascículo longitudinal medial bilateral", en: "Bilateral medial longitudinal fasciculus" },
      syndrome: { code: "SYN.BILATERAL_INO", es: "Oftalmoplejía internuclear bilateral", en: "Bilateral internuclear ophthalmoplegia" }, territory: null,
      explains: ["/cranial_nerves/eom/ino/*", "/cranial_nerves/eom/nystagmus/**", "/cranial_nerves/eom/diplopia", "/cranial_nerves/eom/skew_deviation", "/cranial_nerves/eom/vertical_gaze_palsy"],
      contradicts: [], // prior 2: one bilateral rule must outrank each unilateral BS-022, which also "explains" the other eye
      highlight: [{ atlas_id: "bs.pons.l.medial_longitudinal_fasciculus", role: "lesion" }, { atlas_id: "bs.pons.r.medial_longitudinal_fasciculus", role: "lesion" }],
      camera: { focus: "bs.pons.m.gross", view: "posterior" }, layers: ["brainstem"] }),

  // P1 #17 (C21): mild hemiparesis WITH pyramidal signs + disproportionate ipsilateral ataxia = lacunar ataxic hemiparesis,
  // contralateral posterior limb of the internal capsule or basis pontis (not the cerebellum: UMN signs).
  L("LOC-SUB-007", "side", { all: [sign("SIGN.APPENDICULAR_ATAXIA"), sign("SIGN.UMN_PATTERN"), fn("weakIn", { side: "S", definite: false }), { not: fn("weakIn", { side: "O", definite: false }) }] },
    "Ataxia {S_f} desproporcionada con paresia leve y signos piramidales del mismo lado: ataxia-hemiparesia (lacunar) por lesión {s_f} del brazo posterior de la cápsula interna, la corona radiata o la base de la protuberancia.",
    "{S} ataxia out of proportion to mild same-side paresis with pyramidal signs: (lacunar) ataxic hemiparesis from a {s} posterior limb of internal capsule or basis pontis lesion.",
    { level: "subcortical", lesionSide: "contra", prior: 0.5, lesion_pattern: "focal",
      structure: { atlas_id: "wm.{s}.internal_capsule_posterior_limb", es: "Brazo posterior de la cápsula interna {s_f}, corona radiata o base de la protuberancia {s_f} (también tálamo o mesencéfalo)", en: "{s} posterior limb of internal capsule, corona radiata or basis pontis (also thalamus or midbrain)" },
      syndrome: { code: "SYN.ATAXIC_HEMIPARESIS", es: "Ataxia-hemiparesia", en: "Ataxic hemiparesis" }, territory: null,
      explains: ["/motor/**/{S}", "/reflexes/**/{S}", "/coordination/**/{S}", "/gait/*", "/gait/*/{S}", "/cranial_nerves/VII/lower_face/{S}", "/speech/*"],
      contradicts: [{ when: abn("/sensory/**"), kind: "soft" }],
      highlight: [{ atlas_id: "wm.{s}.internal_capsule_posterior_limb", role: "lesion" }, { atlas_id: "bs.pons.{s}.corticospinal_tract", role: "candidate" }],
      camera: { focus: "wm.{s}.internal_capsule_posterior_limb", view: "lateral_{s}" }, layers: ["subcortical", "brainstem"] }),

  // ======== 0.8.0 — batch-03 cases still wrong after 0.7.0 (ALL pending MedBot) ========
  // Family rows (data tables): sensory-only median, axillary, long thoracic, femoral, trochlear.
  PN("LOC-PN-023"), PN("LOC-PN-060"), PN("LOC-PN-061"), PN("LOC-PN-070"), CN("LOC-CN-004"), CN("LOC-CN-011"),

  // P15 (Erb): C5–C6 muscles weak with serratus (long thoracic, root-level branch) spared = upper trunk, distal to the roots.
  L("LOC-PLX-010", "side", { all: [{ not: UMN_ANY }, fn("mus", { groups: ["shoulder_abduction", "shoulder_external_rotation", "elbow_flexion", "forearm_supination", "elbow_flexion_brachioradialis"], is: "weak", min: 2 }),
      { not: fn("weakIn", { side: "S", limb: "leg" }) }] },
    "Debilidad de músculos C5–C6 {S_lado} (deltoides, infraespinoso, bíceps, supinador): tronco superior del plexo braquial {s}; un serrato anterior (torácico largo) respetado lo sitúa distal a las raíces (Erb).",
    "{S} weakness of C5–C6 muscles (deltoid, infraspinatus, biceps, supinator): {s} upper trunk of the brachial plexus; a spared serratus anterior (long thoracic) places it distal to the roots (Erb).",
    { level: "plexus", lesionSide: "ipsi", prior: 0, lesion_pattern: "focal",
      structure: { atlas_id: "pns.brachial.{s}.upper_trunk", es: "Tronco superior del plexo braquial {s}", en: "{s} brachial plexus upper trunk" },
      syndrome: { code: "SYN.UPPER_TRUNK_PLEXOPATHY", es: "Plexopatía braquial de tronco superior (Erb)", en: "Upper trunk brachial plexopathy (Erb)" }, territory: null,
      explains: ["/motor/groups/shoulder_abduction/{S}", "/motor/groups/shoulder_external_rotation/{S}", "/motor/groups/elbow_flexion/{S}", "/motor/groups/forearm_supination/{S}", "/motor/groups/elbow_flexion_brachioradialis/{S}",
        "/motor/groups/wrist_extension/{S}", "/reflexes/deep_tendon/biceps/{S}", "/reflexes/deep_tendon/brachioradialis/{S}", "/sensory/regions/*/C5/{S}", "/sensory/regions/*/C6/{S}", "/sensory/regions/*/n.axillary/{S}", "/sensory/regions/*/n.musculocutaneous/{S}", ...areaGlobs(["shoulder", "arm", "forearm"]), "/sensory/overall/*"],
      contradicts: [{ when: fn("mus", { groups: ["finger_abduction", "thumb_abduction", "finger_flexion"], is: "weak" }), kind: "soft" }],
      discriminators: [{ id: "DSC-SERRATUS_SPARED", weight: 1.5 }, { id: "DSC-SERRATUS_WEAK", weight: -2 }], // MedBot PR #8 #18
      highlight: [{ atlas_id: "pns.brachial.{s}.upper_trunk", role: "lesion" }, { atlas_id: "pns.brachial.{s}.long_thoracic", role: "spared", when: fn("mus", { group: "scapular_protraction", is: "normal" }) }],
      camera: { focus: "pns.brachial.{s}.upper_trunk", view: "anterior" }, layers: ["peripheral_nerves"],
      suggest: [{ pointer: "/motor/groups/scapular_protraction", es: "Serrato anterior (escápula alada) y romboides: respetados = tronco superior; débiles = raíces C5–C6.", en: "Serratus anterior (winging) and rhomboids: spared = upper trunk; weak = C5–C6 roots." }] },
    [{ when: { all: [sign("SIGN.MONOPARESIS_ARM"), { not: { all: [fn("abn", { items: [{ g: "/reflexes/deep_tendon/biceps/{S}" }, { g: "/reflexes/deep_tendon/brachioradialis/{S}" }] }), fn("abn", { items: [{ g: "/sensory/regions/*/C5/{S}" }, { g: "/sensory/regions/*/C6/{S}" }, { g: "/sensory/regions/*/n.axillary/{S}" }, { g: "/sensory/regions/*/n.musculocutaneous/{S}" }] })] } }] }, set: { cap: 0.8 } },
      { when: ISO_ARM, set: { cap: 0.55, approximate: true, structure: { ...ISO_ARM_STRUCT, atlas_id: "pns.brachial.{s}.upper_trunk" }, highlight: [{ atlas_id: "pns.brachial.{s}.upper_trunk", role: "candidate" }] } }]), // 0.9.2: isolated arm monoparesis → root / plexus / cortex undifferentiated

  // B16: Horner (miosis + partial ptosis, anisocoria greater in the dark). MedBot PR #8 #19: (a) the level of the
  // oculosympathetic pathway cannot be set from the exam → no segment marked as lesion (all candidates), height open;
  // (b) isolated Horner never «localized»: cap 0.35 → «no puedo localizar con seguridad» with the pathway as candidate;
  // (c) Horner + ipsilateral C8–T1 deficit = one preganglionic lesion (LOC-AUT-002); (d) carotid-dissection warning
  // (engine: HORNER_CAROTID_DISSECTION on any Horner). Atlas: only the brainstem descending sympathetic tract exists in the
  // registry (no hypothalamic, cervical-chain or carotid-plexus IDs).
  L("LOC-AUT-001", "side", { all: [sign("SIGN.HORNER"), { not: { val: "/cranial_nerves/eom/cn3_palsy/{S}", in: ["partial", "complete"] } }] },
    "Miosis y ptosis parcial {S_f} (anisocoria mayor en la oscuridad): síndrome de Horner, vía oculosimpática {s_f}. La exploración no fija el nivel (central, preganglionar o posganglionar): los signos acompañantes lo deciden. Con dolor de hombro o brazo, descartar un tumor del vértice pulmonar.",
    "{S} miosis and partial ptosis (anisocoria greater in the dark): Horner syndrome, {s} oculosympathetic pathway. The exam does not fix the level (central, preganglionic or postganglionic): accompanying signs decide. With shoulder or arm pain, rule out a lung apex tumour.",
    // 0.9.0 MedBot (AUT-001 a–c): own level «autonomic» (additive enum, localization 0.4.2): the summary says «vía oculosimpática, lado X (nivel no
    // determinado)», never «sistema nervioso central»; no highlight and no camera (no brainstem focus).
    { level: "autonomic", lesionSide: "ipsi", prior: 1, cap: 0.35, lesion_pattern: "focal",
      structure: { atlas_id: "", es: "Vía oculosimpática {s_f} (nivel no determinable)", en: "{s} oculosympathetic pathway (level undetermined)" },
      syndrome: { code: "SYN.HORNER", es: "Síndrome de Horner", en: "Horner syndrome" }, territory: null,
      explains: ["/cranial_nerves/pupils/size/{S}", "/cranial_nerves/pupils/anisocoria_greater_in", "/cranial_nerves/eyelids/ptosis/{S}", "/cranial_nerves/pupils/light_reaction/{S}"],
      contradicts: [{ when: { val: "/cranial_nerves/pupils/light_reaction/{S}", in: ["nonreactive", "sluggish"] }, kind: "soft" }, { when: C8T1("S"), kind: "incompatible" }],
      highlight: SYMPATHETIC, camera: { focus: "", view: "auto" }, layers: ["brainstem", "spinal_cord"], // 0.18.0 (ALG-F-17): the whole pathway as candidate, no segment as lesion
      suggest: [{ pointer: "/cranial_nerves/V/sensation", always: true, es: "Sensibilidad facial, ataxia y pares bajos: Horner central (bulbo lateral).", en: "Facial sensation, ataxia and lower cranial nerves: central Horner (lateral medulla)." },
        { pointer: "/motor/groups/finger_abduction", always: true, es: "Mano (C8–T1) y dolor cervical: Horner preganglionar (Pancoast, disección).", en: "Hand (C8–T1) and neck pain: preganglionic Horner (Pancoast, dissection)." }] }),
  // 0.9.0 NeuroQA (pending MedBot): isolated crural monoparesis with UMN signs: ipsilateral thoracic hemicord is the other half of
  // the differential with the paracentral cortex (LOC-CTX-005 variant). Height open: T1–T12 when both arms are normal.
  L("LOC-SC-008", "side", { all: [sign("SIGN.MONOPARESIS_LEG"), sign("SIGN.UMN_PATTERN"),
      { not: abn("/sensory/**", "/reflexes/frontal_release/**", "/mental_status/**", "/cranial_nerves/**", "/speech/**", "/coordination/**") }] }, // 0.9.2: a sphincter finding alone does not exclude the cord
    "Monoparesia crural {S_f} con signos de primera motoneurona, sin otros hallazgos: hemimédula torácica {s_f} (haz corticoespinal lateral; altura no determinada, brazos normales → por debajo de T1 y por encima de L1), a distinguir de la corteza paracentral contralateral; la sensibilidad por niveles y disociada decide.",
    "{S} leg monoparesis with UMN signs and nothing else: {s} thoracic hemicord (lateral corticospinal tract; height undetermined, arms normal → below T1 and above L1), to be told apart from the contralateral paracentral cortex; sensation by level and dissociated sensation decide.",
    { level: "spinal_cord", lesionSide: "ipsi", span: "hemicord", prior: 0, cap: 0.55, approximate: true, lesion_pattern: "hemisection",
      structure: { atlas_id: "sc.{from}.{s}.hemicord", es: "Hemimédula {s_f} torácica {range} (altura por determinar)", en: "{s} thoracic hemicord {range} (height to be determined)" },
      syndrome: null, territory: null,
      explains: ["/motor/**/{S}", "/reflexes/**/{S}", "/gait/**", "/sphincters/**"], contradicts: [],
      highlight: [{ atlas_id: "sc.t6.{s}.lateral_corticospinal", role: "candidate" }],
      spans: [{ tract: "hemicord", side: "s", role: "lesion" }],
      camera: { focus: "sc.t6.m.cord", view: "posterior" }, layers: ["spinal_cord"],
      suggest: [{ pointer: "/sensory/regions/pain_temp/L4/{O}", es: "Dolor y temperatura por niveles en el lado opuesto: la pérdida contralateral con propiocepción ipsilateral perdida (disociación cruzada) apoya hemimédula (Brown-Séquard).", en: "Pain/temperature by level on the opposite side: contralateral loss with ipsilateral proprioception loss (crossed dissociation) supports a hemicord (Brown-Séquard)." },
        { pointer: "/sensory/regions/proprioception/L4/{S}", es: "Propiocepción y vibración por dermatomas en el lado débil: pérdida ipsilateral = hemimédula; pérdida cortical o ninguna = corteza.", en: "Proprioception and vibration by dermatome on the weak side: ipsilateral loss = hemicord; cortical loss or none = cortex." }] }),

  // 0.9.2 NeuroQA overconfidence round (ALL pending MedBot). Isolated arm monoparesis: root, plexus and motor cortex cannot be separated.
  L("LOC-CTX-009", "side", { all: [sign("SIGN.MONOPARESIS_ARM"), { not: sign("SIGN.LMN_PATTERN") },
      { not: abn("/sensory/**", "/reflexes/frontal_release/**", "/mental_status/**", "/sphincters/**", "/cranial_nerves/**", "/speech/**", "/coordination/**", "/motor/atrophy/**", "/motor/fasciculations/**") }] },
    "Monoparesia braquial {S_f} aislada: corteza motora de la mano/brazo contralateral (precentral, «hand knob», territorio de la ACM) como alternativa a raíz o plexo; sin signos de primera ni de segunda motoneurona no se puede separar. Reflejos, sensibilidad por dermatomas y signos piramidales deciden.",
    "{S} isolated arm monoparesis: contralateral motor cortex of hand/arm (precentral hand knob, MCA territory) as an alternative to root or plexus; with neither UMN nor LMN signs they cannot be told apart. Reflexes, dermatomal sensation and pyramidal signs decide.",
    { level: "cortex", lesionSide: "contra", prior: 0, cap: 0.55, approximate: true, lesion_pattern: "focal",
      structure: { atlas_id: "ctx.{s}.precentral", es: "Corteza motora precentral {s_f} (área de mano/brazo)", en: "{s} precentral motor cortex (hand/arm area)" },
      syndrome: null, territory: { atlas_id: "terr.mca.{s}.main", es: "ACM {s_f} (rama frontal) — territorio compatible (no implica etiología)", en: "{s} MCA (frontal branch) — compatible territory (does not imply etiology)" },
      explains: ["/motor/**/{S}", "/reflexes/**/{S}", "/gait/**"], contradicts: [],
      highlight: [{ atlas_id: "ctx.{s}.precentral", role: "candidate" }, { atlas_id: "terr.mca.{s}.main", role: "territory" }],
      camera: { focus: "ctx.{s}.precentral", view: "lateral_{s}" }, layers: ["cortex"],
      suggest: [{ pointer: "/reflexes/deep_tendon/biceps/{S}", es: "Reflejos del brazo (bíceps, tríceps, estilorradial): ausentes o disminuidos = raíz/plexo; vivos = vía piramidal (corteza o médula cervical).", en: "Arm reflexes (biceps, triceps, brachioradialis): absent/reduced = root/plexus; brisk = pyramidal pathway (cortex or cervical cord)." },
        { pointer: "/sensory/regions/light_touch/C6/{S}", es: "Sensibilidad por dermatomas C5–T1: hipoestesia en un dermatoma = raíz; en territorio de un tronco = plexo; ninguna = corteza motora.", en: "Dermatomal sensation C5–T1: loss in a dermatome = root; in a trunk territory = plexus; none = motor cortex." }] },
    // MedBot 0.9.1 §4b: arm + pyramidal signs and nothing else → cortex/white matter, capsule and cervical cord are each ≤ 0.4.
    [{ when: ISO_ARM, set: { structure: { ...ISO_ARM_STRUCT, atlas_id: "ctx.{s}.precentral" } } }, { when: ISO_ARM_UMN, set: { cap: 0.4, approximate: true } }]),
  // Arm weakness + UMN signs without face, leg, cortical, sensory or cranial findings: ipsilateral cervical hemicord is the other half of the
  // differential with the contralateral capsule/corticospinal tract (LOC-SUB-001 variant). Cap 0.55 when nothing else separates them.
  L("LOC-SC-010", "side", { all: [sign("SIGN.UMN_PATTERN"), { any: [sign("SIGN.MONOPARESIS_ARM"), sign("SIGN.HEMIPARESIS_ARM_GT_LEG")] },
      { not: fn("anyVal", { pointers: ["/cranial_nerves/VII/lower_face/L", "/cranial_nerves/VII/lower_face/R", "/cranial_nerves/VII/forehead/L", "/cranial_nerves/VII/forehead/R"], in: ["weak"] }) },
      { not: sign("SIGN.APHASIA", "any") }, { not: sign("SIGN.NEGLECT", "any") }, { not: fn("gazeRel", { rel: "toward" }) }, { not: fn("gazeRel", { rel: "away" }) },
      { not: { val: "/cranial_nerves/II/visual_fields/pattern", in: ["homonymous_hemianopia", "homonymous_superior_quadrantanopia", "homonymous_inferior_quadrantanopia"] } },
      { not: abn("/mental_status/**", "/reflexes/frontal_release/**", "/speech/**", "/cranial_nerves/XII/**") }] },
    "Debilidad del brazo {S_lado} con signos de primera motoneurona y sin afectación de cara, cortical ni del campo visual: hemimédula cervical {s_f} (C5–T1; mielopatía cervical, haz corticoespinal lateral), a distinguir de la cápsula interna/tracto corticoespinal contralateral; la cara, la pierna y el nivel sensitivo (dolor y temperatura contralateral, propiocepción ipsilateral) deciden.",
    "{S} arm weakness with UMN signs and no face, cortical or visual field involvement: {s} cervical hemicord (C5–T1; cervical myelopathy, lateral corticospinal tract), to be told apart from the contralateral internal capsule/corticospinal tract; face, leg and sensory level (contralateral pain/temperature, ipsilateral proprioception) decide.",
    { level: "spinal_cord", lesionSide: "ipsi", span: { from: "C5", to: "T1" }, prior: 0, cap: 0.7, lesion_pattern: "hemisection",
      structure: { atlas_id: "sc.{from}.{s}.hemicord", es: "Hemimédula cervical {s_f} C5–T1 (mielopatía cervical)", en: "{s} cervical hemicord C5–T1 (cervical myelopathy)" },
      syndrome: null, territory: null,
      explains: ["/motor/**/{S}", "/reflexes/**/{S}", "/gait/**", "/sensory/regions/*/*/{S}", "/sensory/areas/*/*/{S}"],
      contradicts: [{ when: sign("SIGN.HEMISENSORY_FACE_BODY_SAME_SIDE", "any"), kind: "incompatible" }],
      highlight: [{ atlas_id: "sc.c6.{s}.hemicord", role: "candidate" }],
      spans: [{ tract: "hemicord", side: "s", role: "lesion" }],
      camera: { focus: "sc.c6.m.cord", view: "posterior" }, layers: ["spinal_cord"],
      suggest: [{ pointer: "/cranial_nerves/VII/lower_face/{O}", es: "Cara inferior: débil en el lado del brazo débil = lesión encefálica (cápsula/corteza); normal es compatible con médula cervical.", en: "Lower face: weak on the weak side = brain lesion (capsule/cortex); normal fits cervical cord." },
        { pointer: "/motor/groups/hip_flexion/{S}", es: "Pierna del mismo lado: débil o con piramidalismo = hemimédula cervical o cápsula; la ausencia no separa.", en: "Same-side leg: weak or pyramidal = cervical hemicord or capsule; absence does not separate." },
        { pointer: "/sensory/regions/pain_temp/C5/{O}", es: "Nivel sensitivo: dolor/temperatura contralateral por niveles y propiocepción ipsilateral perdida = hemimédula (Brown-Séquard); sin nivel = cápsula.", en: "Sensory level: contralateral pain/temperature by level and ipsilateral proprioception loss = hemicord (Brown-Séquard); no level = capsule." }] },
    [{ when: ISO_ARM_UMN, set: { cap: 0.4, approximate: true } }]),

  // MedBot PR #8 #19 (c): Horner + ipsilateral C8–T1 motor/sensory deficit = second-order neuron at the T1 exit / lung apex.
  L("LOC-AUT-002", "side", { all: [sign("SIGN.HORNER"), C8T1("S"), { not: UMN_ANY }, { not: fn("anyPyramidal") }] }, // 0.9.2: ANY pyramidal sign (with or without paresis) → cervical cord, not lung apex
    "Síndrome de Horner {S_f} con déficit C8–T1 del mismo lado (mano y borde cubital): lesión preganglionar, p. ej. en la salida de T1 / vértice pulmonar {s_f} (tumor de Pancoast); una sola lesión explica ambos. Diferencial: lesión intramedular C8–T2 (centro ciliospinal).",
    "{S} Horner syndrome with same-side C8–T1 deficit (hand and ulnar border): preganglionic lesion at the {s} T1 exit / lung apex (e.g. Pancoast tumour); one lesion explains both.",
    // MedBot 0.9.0 AUT-002: cap ≤ 0.8 (one C8 sensory finding must not give 0.95), «p. ej.» in label/structure (the atlas only has the lower trunk),
    // soft contradiction with dissociated sensory loss (all-modality loss is expected for a root/trunk), intramedullary differential LOC-SC-009.
    { level: "plexus", lesionSide: "ipsi", prior: 2, cap: 0.8, lesion_pattern: "focal",
      structure: { atlas_id: "pns.brachial.{s}.lower_trunk", es: "Preganglionar C8–T1 {s_f} (p. ej. salida de T1 / vértice pulmonar)", en: "{s} preganglionic C8–T1 (e.g. T1 exit / lung apex)" },
      syndrome: { code: "SYN.HORNER_PREGANGLIONIC", es: "Horner preganglionar con déficit C8–T1", en: "Preganglionic Horner with C8–T1 deficit" }, territory: null,
      explains: ["/cranial_nerves/pupils/size/{S}", "/cranial_nerves/pupils/anisocoria_greater_in", "/cranial_nerves/eyelids/ptosis/{S}", "/cranial_nerves/pupils/light_reaction/{S}",
        "/motor/groups/finger_abduction/{S}", "/motor/groups/thumb_abduction/{S}", "/motor/groups/finger_flexion/{S}", "/motor/groups/finger_flexion_ulnar/{S}", "/motor/groups/wrist_flexion_ulnar/{S}",
        "/sensory/regions/*/C8/{S}", "/sensory/regions/*/T1/{S}", "/sensory/regions/*/n.ulnar/{S}", "/sensory/regions/*/n.medial_antebrachial_cutaneous/{S}", ...areaGlobs(["forearm", "hand", "fingers"]), "/sensory/overall/*", "/reflexes/deep_tendon/triceps/{S}"],
      contradicts: [{ when: { all: [{ val: "/sensory/overall/pain_temp", in: ["abnormal"] }, { val: "/sensory/overall/light_touch", in: ["normal"] }] }, kind: "soft" }],
      highlight: [{ atlas_id: "pns.brachial.{s}.lower_trunk", role: "lesion" }, { atlas_id: "bs.medulla.{s}.descending_sympathetic", role: "spared" }],
      camera: { focus: "pns.brachial.{s}.lower_trunk", view: "anterior" }, layers: ["peripheral_nerves"],
      suggest: [{ pointer: "/sensory/regions/pain_temp/n.medial_antebrachial_cutaneous", es: "Sensibilidad del borde cubital del antebrazo (T1): apoya el vértice / tronco inferior.", en: "Ulnar forearm sensation (T1): supports the apex / lower trunk." }] }),

  // B04: upgaze palsy + light-near dissociation / vertical (convergence-retraction) nystagmus = dorsal midbrain (Parinaud).
  L("LOC-BS-034", "none", { all: [{ any: [{ val: "/cranial_nerves/eom/vertical_gaze_palsy", in: ["upgaze", "both"] }, abn("/signs/eye/convergence_retraction")] },
      { any: [abn("/signs/eye/convergence_retraction", "/signs/cn/argyll_robertson"), { all: [{ val: "/cranial_nerves/pupils/light_reaction/L", in: ["sluggish", "nonreactive"] }, { val: "/cranial_nerves/pupils/accommodation/L", in: ["brisk", "normal"] }] },
        { all: [{ val: "/cranial_nerves/pupils/light_reaction/R", in: ["sluggish", "nonreactive"] }, { val: "/cranial_nerves/pupils/accommodation/R", in: ["brisk", "normal"] }] },
        { val: "/cranial_nerves/eom/nystagmus/type", in: ["convergence_retraction"] },
        { not: { any: [fn("rigidity", { side: "L" }), fn("rigidity", { side: "R" }), abn("/fatigability/**")] } }] }] }, // MedBot PR #8 #20: upbeat alone is not Parinaud
    "Parálisis de la mirada vertical hacia arriba, a menudo con disociación luz-cerca o nistagmo de convergencia-retracción: mesencéfalo dorsal (pretecho y comisura posterior; síndrome de Parinaud).",
    "Upgaze palsy, often with light-near dissociation or convergence-retraction nystagmus: dorsal midbrain (pretectum and posterior commissure; Parinaud syndrome).",
    { level: "brainstem", sublevel: "midbrain", lesionSide: "midline", prior: 1, lesion_pattern: "focal",
      structure: { atlas_id: "bs.midbrain.m.gross", es: "Mesencéfalo dorsal (pretecho / comisura posterior)", en: "Dorsal midbrain (pretectum / posterior commissure)" },
      syndrome: { code: "SYN.PARINAUD", es: "Síndrome de Parinaud (mesencéfalo dorsal)", en: "Parinaud (dorsal midbrain) syndrome" }, territory: null,
      explains: ["/cranial_nerves/eom/vertical_gaze_palsy", "/cranial_nerves/eom/nystagmus/**", "/cranial_nerves/pupils/**", "/cranial_nerves/eom/diplopia", "/cranial_nerves/eom/skew_deviation", "/cranial_nerves/eyelids/**"],
      contradicts: [],
      highlight: [{ atlas_id: "bs.midbrain.l.pretectum", role: "lesion" }, { atlas_id: "bs.midbrain.r.pretectum", role: "lesion" }, { atlas_id: "bs.midbrain.l.superior_colliculus", role: "candidate" }, { atlas_id: "bs.midbrain.r.superior_colliculus", role: "candidate" }, { atlas_id: "bs.midbrain.l.rimlf", role: "candidate" }, { atlas_id: "bs.midbrain.r.rimlf", role: "candidate" }],
      camera: { focus: "bs.midbrain.m.gross", view: "posterior" }, layers: ["brainstem"],
      suggest: [{ pointer: "/cranial_nerves/II/fundus", es: "Fondo de ojo: papiledema sugiere hidrocefalia (tumor pineal).", en: "Fundus: papilledema suggests hydrocephalus (pineal tumour)." }] },
    // 0.17.0: light-near dissociation is not required, but upgaze palsy alone is only a suspicion (limited upgaze is also common in old age).
    [{ when: { not: { any: [abn("/signs/eye/convergence_retraction", "/signs/cn/argyll_robertson"), ...["L", "R"].map((x) => ({ all: [{ val: `/cranial_nerves/pupils/light_reaction/${x}`, in: ["sluggish", "nonreactive"] }, { val: `/cranial_nerves/pupils/accommodation/${x}`, in: ["brisk", "normal"] }] })),
      { val: "/cranial_nerves/eom/nystagmus/type", in: ["convergence_retraction"] }] } }, set: { prior: -0.5, cap: 0.45, approximate: true } }]),

  // C05: fluent aphasia with good comprehension and disproportionately impaired repetition = conduction aphasia, dominant
  // supramarginal gyrus / arcuate fasciculus (no arcuate ID in the registry → supramarginal cortex).
  L("LOC-CTX-007", "none", { all: [{ val: "/mental_status/language/repetition", in: ["impaired"] }, { val: "/mental_status/language/comprehension", in: ["intact", "normal"] },
      { not: { val: "/mental_status/language/fluency", in: ["nonfluent", "non_fluent", "impaired"] } }] },
    "Afasia fluente con comprensión conservada y repetición alterada (desproporcionada): afasia de conducción, giro supramarginal / fascículo arcuato del hemisferio dominante ({s}).",
    "Fluent aphasia with preserved comprehension and (disproportionately) impaired repetition: conduction aphasia, dominant ({s}) supramarginal gyrus / arcuate fasciculus.",
    { level: "cortex", lesionSide: "dominant", prior: 1, lesion_pattern: "focal",
      structure: { atlas_id: "ctx.{s}.supramarginal", es: "Giro supramarginal {s}, ínsula o temporal posterior y la sustancia blanca que los une (hemisferio dominante)", en: "{s} supramarginal gyrus, insula or posterior temporal cortex and the white matter joining them (dominant hemisphere)" },
      syndrome: { code: "SYN.CONDUCTION_APHASIA", es: "Afasia de conducción", en: "Conduction aphasia" },
      territory: { atlas_id: "terr.mca.{s}.territory", es: "ACM {s_f} (división posterior) — territorio compatible (no implica etiología)", en: "{s} MCA (posterior division) — compatible territory (does not imply etiology)" },
      explains: ["/mental_status/language/**", "/speech/*"],
      contradicts: [{ when: { val: "/mental_status/language/comprehension", in: ["impaired"] }, kind: "incompatible" }, { when: { val: "/mental_status/language/fluency", in: ["nonfluent", "non_fluent", "impaired"] }, kind: "incompatible" }],
      highlight: [{ atlas_id: "ctx.{s}.supramarginal", role: "lesion" }, { atlas_id: "ctx.{s}.superiortemporal", role: "candidate" }, { atlas_id: "terr.mca.{s}.territory", role: "territory" }],
      camera: { focus: "ctx.{s}.supramarginal", view: "lateral_{s}" }, layers: ["cortex", "vessels"] }),

  // C11: Gerstmann tetrad (agraphia, acalculia, finger agnosia, L-R disorientation) = dominant angular gyrus. The registry
  // (Desikan-Killiany) has no angular gyrus ID: it lies in the inferior parietal region → ctx.{s}.inferiorparietal.
  L("LOC-CTX-008", "none", { val: "/mental_status/cortical_signs/gerstmann", in: ["present"] },
    "Síndrome de Gerstmann (agrafia, acalculia, agnosia digital, desorientación derecha-izquierda): giro angular del hemisferio dominante ({s}), en la corteza parietal inferior.",
    "Gerstmann syndrome (agraphia, acalculia, finger agnosia, right-left disorientation): dominant ({s}) angular gyrus, in the inferior parietal cortex.",
    { level: "cortex", lesionSide: "dominant", prior: 1, lesion_pattern: "focal",
      structure: { atlas_id: "ctx.{s}.inferiorparietal", es: "Giro angular {s} y sustancia blanca vecina (parietal inferior, hemisferio dominante)", en: "{s} angular gyrus and adjacent white matter (inferior parietal, dominant hemisphere)" },
      syndrome: { code: "SYN.GERSTMANN", es: "Síndrome de Gerstmann", en: "Gerstmann syndrome" },
      territory: { atlas_id: "terr.mca.{s}.territory", es: "ACM {s_f} (división posterior) — territorio compatible (no implica etiología)", en: "{s} MCA (posterior division) — compatible territory (does not imply etiology)" },
      explains: ["/mental_status/cortical_signs/gerstmann", "/mental_status/language/writing", "/mental_status/language/reading", "/mental_status/language/naming", "/mental_status/language/overall"],
      contradicts: [],
      highlight: [{ atlas_id: "ctx.{s}.inferiorparietal", role: "lesion" }, { atlas_id: "ctx.{s}.supramarginal", role: "candidate" }, { atlas_id: "terr.mca.{s}.territory", role: "territory" }],
      camera: { focus: "ctx.{s}.inferiorparietal", view: "lateral_{s}" }, layers: ["cortex", "vessels"] }),

  // MedBot 0.9.0 AUT-002 (ii): intramedullary C8–T2 (ciliospinal centre; syringomyelia / intramedullary tumour) as the differential of the
  // preganglionic explanation, also without pyramidal signs (early syringomyelia). Dissociated sensory loss favours it. Pending MedBot.
  L("LOC-SC-009", "side", { all: [sign("SIGN.HORNER"), C8T1("S")] }, // 0.9.2: pyramidal signs no longer exclude it: they RAISE it (variant below)
    "Síndrome de Horner {S_f} con déficit C8–T1 del mismo lado y sin signos piramidales: lesión intramedular C8–T2 (centro ciliospinal; p. ej. siringomielia o tumor intramedular), diferencial de la lesión preganglionar periférica; la pérdida disociada (dolor y temperatura sin tacto) la apoya.",
    "{S} Horner syndrome with same-side C8–T1 deficit and no pyramidal signs: intramedullary C8–T2 lesion (ciliospinal centre; e.g. syringomyelia or intramedullary tumour), differential of the peripheral preganglionic lesion; dissociated loss (pain/temperature without touch) supports it.",
    { level: "spinal_cord", lesionSide: "ipsi", span: { from: "C8", to: "T2" }, prior: 0.5, cap: 0.5, lesion_pattern: "focal",
      structure: { atlas_id: "sc.{from}.{s}.hemicord", es: "Médula C8–T2 {s_f} (centro ciliospinal, p. ej. siringomielia)", en: "{s} C8–T2 cord (ciliospinal centre, e.g. syringomyelia)" },
      syndrome: null, territory: null,
      explains: ["/cranial_nerves/pupils/size/{S}", "/cranial_nerves/pupils/anisocoria_greater_in", "/cranial_nerves/eyelids/ptosis/{S}", "/cranial_nerves/pupils/light_reaction/{S}",
        "/motor/groups/finger_abduction/{S}", "/motor/groups/thumb_abduction/{S}", "/motor/groups/finger_flexion/{S}", "/motor/groups/finger_flexion_ulnar/{S}", "/motor/groups/wrist_flexion_ulnar/{S}",
        "/sensory/regions/*/C8/{S}", "/sensory/regions/*/T1/{S}", "/sensory/overall/*", "/reflexes/deep_tendon/triceps/{S}"],
      contradicts: [], discriminators: [{ id: "DSC-DISSOCIATED_SENSORY", weight: 1.5 }],
      highlight: [{ atlas_id: "sc.c8.{s}.hemicord", role: "candidate" }],
      spans: [{ tract: "hemicord", side: "s", role: "lesion" }],
      camera: { focus: "sc.c8.m.cord", view: "posterior" }, layers: ["spinal_cord"] },
    // 0.9.2 (MedBot 0.9.1): Horner + C8 + any pyramidal sign points to the cervical cord: SC-009 becomes the principal hypothesis (AUT-002 is excluded).
    [{ when: fn("anyPyramidal"), set: { prior: 2, cap: 0.55, approximate: true } }]),

  // MedBot PR #8 (M01b criterion): ptosis and/or binocular diplopia with normal pupils, no single-nerve pattern and no
  // fatigability examined = NMJ (ocular myasthenia) with LOW confidence («approximate», 0.3–0.6); localized ≥0.5 only with
  // orbicularis weakness (variant) or objective fatigability (LOC-NMJ-001). ⚑ Differentials: nuclear III, ocular myopathy
  // (CPEO, DM1), orbital disease.
  L("LOC-NMJ-003", "none", { all: [{ any: [fn("anyVal", { pointers: ["/cranial_nerves/eyelids/ptosis/L", "/cranial_nerves/eyelids/ptosis/R"], in: ["partial", "complete"] }), { all: [{ val: "/cranial_nerves/eom/diplopia", in: ["binocular_horizontal", "binocular_vertical", "binocular"] }, { any: [{ val: "/cranial_nerves/VII/eye_closure/L", in: ["weak"] }, { val: "/cranial_nerves/VII/eye_closure/R", in: ["weak"] }] }] }] },
      { not: abn("/cranial_nerves/pupils/**") }, { not: sign("SIGN.HORNER", "any") }, { not: abn("/fatigability/**") },
      { not: fn("anyVal", { pointers: ["/cranial_nerves/eom/cn3_palsy/L", "/cranial_nerves/eom/cn3_palsy/R", "/cranial_nerves/eom/cn4_palsy/L", "/cranial_nerves/eom/cn4_palsy/R", "/cranial_nerves/eom/cn6_palsy/L", "/cranial_nerves/eom/cn6_palsy/R", "/cranial_nerves/eom/ino/L", "/cranial_nerves/eom/ino/R"], in: ["partial", "complete", "present"] }) },
      { not: UMN_ANY }, { not: fn("anyPyramidal") }, { not: abn("/sensory/**") }] },
    "Ptosis y/o diplopía binocular con pupilas normales y sin patrón de un solo nervio: unión neuromuscular (miastenia ocular) con baja certeza; la fluctuación y la fatigabilidad (no exploradas) la confirmarían.",
    "Ptosis and/or binocular diplopia with normal pupils and no single-nerve pattern: neuromuscular junction (ocular myasthenia), low certainty; fluctuation and fatigability (not examined) would confirm it.",
    { level: "nmj", lesionSide: "bilateral", prior: 0.5, cap: 0.55, approximate: true, lesion_pattern: "diffuse",
      structure: { atlas_id: "", es: "Unión neuromuscular (miastenia ocular, de forma difusa)", en: "Neuromuscular junction (ocular myasthenia, diffuse)" },
      syndrome: { code: "SYN.OCULAR_MYASTHENIC", es: "Patrón miasténico ocular", en: "Ocular myasthenic pattern" }, territory: null,
      explains: ["/cranial_nerves/eyelids/**", "/cranial_nerves/eom/diplopia", "/cranial_nerves/eom/**", "/cranial_nerves/VII/**", "/fatigability/**", "/motor/groups/**"],
      // MedBot 0.9.0 NMJ-003: ocular-MG criteria need NORMAL lower-face, neck and distal limb strength (orbicularis may be weak):
      // «hard» (a combination with a muscle lesion cannot absorb it) otherwise (myotonic dystrophy must not reach NMJ-003 0.66/0.95); proximal weakness → «placa neuromuscular» label;
      // orbicular variant capped 0.75 (⚑); diplopia needs ptosis or another sign (above).
      contradicts: [{ when: abn("/cranial_nerves/pupils/**"), kind: "incompatible" }, { when: UMN_ANY, kind: "incompatible" }, { when: DISTAL_DEFINITE, kind: "hard" },
        { when: { any: [{ val: "/cranial_nerves/VII/lower_face/L", in: ["weak"] }, { val: "/cranial_nerves/VII/lower_face/R", in: ["weak"] }] }, kind: "hard" },
        { when: { any: [fn("weakIn", { side: "L", groups: ["neck_flexion", "neck_extension"], definite: false }), fn("weakIn", { side: "R", groups: ["neck_flexion", "neck_extension"], definite: false })] }, kind: "hard" }],
      discriminators: [{ id: "DSC-FATIGABILITY", weight: 1 }, { id: "DSC-ORBICULARIS_WEAK", weight: 1 }],
      highlight: [], camera: { focus: "", view: "auto" }, layers: [] },
    [{ when: { all: [{ val: "/cranial_nerves/VII/eye_closure/L", in: ["weak"] }, { val: "/cranial_nerves/VII/eye_closure/R", in: ["weak"] }] }, set: { cap: 0.75, approximate: false } },
     { when: { any: [fn("weakIn", { side: "L", definite: false }), fn("weakIn", { side: "R", definite: false })] },
       set: { structure: { atlas_id: "", es: "Unión neuromuscular (placa neuromuscular, de forma difusa)", en: "Neuromuscular junction (end plate, diffuse)" } } }]),
];
