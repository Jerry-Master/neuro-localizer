// Ruleset 0.7.0 — MedBot batch-03 fixes (docs/medbot-batch-03.md §2, P0). ALL `pending` MedBot/neurologist review (⚑).
// Minimal rules for confident errors found on the 81 textbook cases: medial medulla (Dejerine), locked-in (bilateral
// ventral pons), Lambert-Eaton pattern (presynaptic NMJ), facial + distal myopathy (myotonic dystrophy pattern) and
// hemiparesis without pyramidal signs (acute UMN can be flaccid/areflexic: central, not radicular).
import { fn, sign, type Cond, type LocRule } from "./dsl.ts";

const REV = "0.7.0 MedBot batch-03 (pending MedBot/neurologist review)";
type Hyp = LocRule["hyp"];
const L = (id: string, forEach: "side" | "none", when: Cond, es: string, en: string, hyp: Hyp): LocRule =>
  ({ id, stage: "localize", forEach, validation: "pending", review: REV, when, text: { es, en }, hyp });
const abn = (...g: string[]): Cond => fn("abn", { items: g.map((x) => ({ g: x })) });
const UMN_ANY: Cond = { any: [sign("SIGN.UMN_PATTERN", "any"), fn("bilatUmn")] };
const LMN_LOCAL = (X: "S" | "O"): Cond => abn(`/motor/atrophy/*/{${X}}`, `/motor/fasciculations/*/{${X}}`);

export const B03_RULES: LocRule[] = [
  // batch-03 §1.2 / P0 #1: arm + leg weakness on one side (other side strong) without pyramidal signs examined or with
  // hypo/areflexia = central motor pathway (acute phase), never multiple roots. Height open (frame).
  L("LOC-SUB-006", "side", { all: [fn("weakIn", { side: "S", limb: "arm" }), fn("weakIn", { side: "S", limb: "leg" }), { not: fn("weakIn", { side: "O", definite: false }) },
      { not: sign("SIGN.UMN_PATTERN") }, { not: LMN_LOCAL("S") }, { not: abn("/sensory/regions/**") }] },
    "Debilidad de brazo y pierna {S} sin signos de primera motoneurona explorados (o con hipo/arreflexia, posible en fase aguda): vía corticoespinal {s}; una sola raíz o nervio no afecta brazo y pierna a la vez. La altura queda abierta.",
    "{S} arm and leg weakness without upper motor neuron signs examined (or with hypo/areflexia, possible in the acute phase): {s} corticospinal pathway; no single root or nerve affects arm and leg together. Height open.",
    { frame: "system_side", level: "subcortical", lesionSide: "contra", prior: 0, lesion_pattern: "focal",
      structure: { atlas_id: "wm.{s}.internal_capsule_posterior_limb", es: "Vía corticoespinal {s} (altura no determinable sin signos piramidales)", en: "{s} corticospinal pathway (height undetermined without pyramidal signs)" },
      syndrome: { code: "SYN.HEMIPARESIS_FLACCID", es: "Hemiparesia sin signos piramidales", en: "Hemiparesis without pyramidal signs" }, territory: null,
      explains: ["/motor/**/{S}", "/reflexes/deep_tendon/*/{S}", "/gait/*", "/gait/*/{S}", "/cranial_nerves/VII/lower_face/{S}", "/speech/*"],
      contradicts: [{ when: abn("/motor/atrophy/*/{S}", "/motor/fasciculations/*/{S}"), kind: "incompatible" }],
      highlight: [{ atlas_id: "wm.{s}.internal_capsule_posterior_limb", role: "lesion" }, { atlas_id: "bs.pons.{s}.corticospinal_tract", role: "candidate" }, { atlas_id: "bs.medulla.{s}.corticospinal_tract", role: "candidate" }],
      camera: { focus: "wm.{s}.internal_capsule_posterior_limb", view: "lateral_{s}" }, layers: ["subcortical", "brainstem"],
      suggest: [{ pointer: "/reflexes/plantar", es: "Plantar, reflejos y tono: confirman la primera motoneurona (pueden faltar en la fase aguda).", en: "Plantar, reflexes and tone confirm the upper motor neuron (may be absent acutely)." }] }),

  // P0 #3 (B08, Dejerine): ipsilateral peripheral XII (deviation toward + atrophy) + contralateral hemiparesis sparing the
  // face ± contralateral posterior-column loss.
  L("LOC-BS-032", "side", { all: [{ val: "/cranial_nerves/XII/deviation", in: ["{S}"] }, { any: [{ val: "/cranial_nerves/XII/atrophy/{S}", in: ["present"] }, fn("weakIn", { side: "O" })] },
      fn("weakIn", { side: "O" }), { not: fn("anyVal", { pointers: ["/cranial_nerves/VII/lower_face/{O}"], in: ["weak"] }) }] },
    "Lengua desviada hacia el lado {S} (XII periférico {s}) con hemiparesia {O_f} que respeta la cara: bulbo medial {s} (núcleo/fascículo del XII, pirámide y lemnisco medial; síndrome de Dejerine).",
    "Tongue deviating to the {S} side ({s} peripheral XII) with {O} hemiparesis sparing the face: {s} medial medulla (XII nucleus/fascicle, pyramid, medial lemniscus; Dejerine syndrome).",
    { level: "brainstem", sublevel: "medulla", lesionSide: "ipsi", prior: -0.5, lesion_pattern: "focal",
      structure: { atlas_id: "bs.medulla.{s}.hypoglossal_nucleus", es: "Bulbo medial {s} (XII + pirámide + lemnisco medial)", en: "{s} medial medulla (XII + pyramid + medial lemniscus)" },
      syndrome: { code: "SYN.MEDIAL_MEDULLARY", es: "Síndrome bulbar medial (Dejerine)", en: "Medial medullary syndrome (Dejerine)" }, territory: null,
      explains: ["/cranial_nerves/XII/**", "/motor/**/{O}", "/reflexes/**/{O}", "/sensory/overall/vibration", "/sensory/overall/proprioception", "/sensory/regions/vibration/**/{O}", "/sensory/regions/proprioception/**/{O}", "/gait/*", "/speech/*"],
      contradicts: [{ when: fn("anyVal", { pointers: ["/cranial_nerves/VII/lower_face/{O}"], in: ["weak"] }), kind: "hard" }],
      highlight: [{ atlas_id: "bs.medulla.{s}.hypoglossal_nucleus", role: "lesion" }, { atlas_id: "bs.medulla.{s}.corticospinal_tract", role: "lesion" }, { atlas_id: "bs.medulla.{s}.medial_lemniscus", role: "lesion" }, { atlas_id: "cn.12.{s}.nerve", role: "pathway", order: 1 }],
      camera: { focus: "bs.medulla.{s}.hypoglossal_nucleus", view: "anterior" }, layers: ["brainstem"] }),

  // P0 #4 (B12): quadriplegia + bilateral facial/bulbar palsy or bilateral horizontal gaze palsy with preserved alertness =
  // bilateral ventral pons (locked-in). One lesion, not two Millard-Gubler.
  L("LOC-BS-040", "none", { all: [fn("weakIn", { side: "L", limb: "arm" }), fn("weakIn", { side: "R", limb: "arm" }), fn("weakIn", { side: "L", limb: "leg" }), fn("weakIn", { side: "R", limb: "leg" }),
      { any: [{ val: "/cranial_nerves/eom/horizontal_gaze_palsy", in: ["bilateral"] }, { all: [{ val: "/cranial_nerves/VII/lower_face/L", in: ["weak"] }, { val: "/cranial_nerves/VII/lower_face/R", in: ["weak"] }] }] },
      { not: { val: "/mental_status/consciousness", in: ["drowsy", "stuporous", "comatose"] } }] },
    "Tetraparesia con diplejía facial/bulbar o parálisis bilateral de la mirada horizontal y conciencia conservada: base de la protuberancia bilateral (síndrome de enclaustramiento; territorio basilar).",
    "Quadriparesis with facial/bulbar diplegia or bilateral horizontal gaze palsy and preserved alertness: bilateral basis pontis (locked-in syndrome; basilar territory).",
    { level: "brainstem", sublevel: "pons", lesionSide: "bilateral", prior: -0.5, lesion_pattern: "focal",
      structure: { atlas_id: "bs.pons.m.gross", es: "Base de la protuberancia bilateral", en: "Bilateral basis pontis" },
      syndrome: { code: "SYN.LOCKED_IN", es: "Síndrome de enclaustramiento", en: "Locked-in syndrome" },
      territory: { atlas_id: "terr.vb.m.basilar", es: "Arteria basilar — territorio vascular compatible con el patrón (no implica etiología)", en: "Basilar artery — vascular territory compatible with the pattern (does not imply etiology)" },
      explains: ["/motor/**", "/reflexes/**", "/cranial_nerves/VII/**", "/cranial_nerves/IX_X/**", "/cranial_nerves/XII/**", "/cranial_nerves/eom/**", "/cranial_nerves/V/motor/**", "/speech/*", "/gait/**", "/coordination/**"],
      contradicts: [{ when: { val: "/mental_status/consciousness", in: ["drowsy", "stuporous", "comatose"] }, kind: "hard" }],
      highlight: [{ atlas_id: "bs.pons.l.corticospinal_tract", role: "lesion" }, { atlas_id: "bs.pons.r.corticospinal_tract", role: "lesion" }, { atlas_id: "terr.vb.m.basilar", role: "territory" }],
      camera: { focus: "bs.pons.m.gross", view: "anterior" }, layers: ["brainstem", "vessels"],
      suggest: [{ pointer: "/cranial_nerves/eom", es: "Mirada vertical y parpadeo: suelen estar conservados y son la vía de comunicación.", en: "Vertical gaze and blinking are usually spared and are the communication channel." }] }),

  // P0 #7 (M03): symmetric proximal leg weakness + hypo/areflexia + sensation examined normal = presynaptic NMJ pattern.
  L("LOC-NMJ-002", "none", { all: [fn("proximalSym"), fn("areflexia", { min: 2 }), { not: UMN_ANY }, { not: abn("/sensory/**") }] },
    "Debilidad proximal y simétrica con hipo/arreflexia y sensibilidad normal: unión neuromuscular presináptica (patrón de Lambert-Eaton); la facilitación tras el ejercicio y la disautonomía lo apoyan.",
    "Symmetric proximal weakness with hypo/areflexia and normal sensation: presynaptic neuromuscular junction (Lambert-Eaton pattern); post-exercise facilitation and dysautonomia support it.",
    { level: "nmj", lesionSide: "bilateral", prior: 0, lesion_pattern: "diffuse",
      structure: { atlas_id: "", es: "Unión neuromuscular presináptica (de forma difusa)", en: "Presynaptic neuromuscular junction (diffuse)" },
      syndrome: { code: "SYN.LAMBERT_EATON", es: "Patrón de Lambert-Eaton", en: "Lambert-Eaton pattern" }, territory: null,
      explains: ["/motor/**", "/reflexes/deep_tendon/**", "/gait/**", "/fatigability/**", "/cranial_nerves/eyelids/**", "/cranial_nerves/IX_X/**", "/speech/*"],
      contradicts: [{ when: abn("/sensory/**"), kind: "incompatible" }, { when: UMN_ANY, kind: "incompatible" }],
      discriminators: [{ id: "DSC-SENSORY_ALL_NORMAL", weight: 1 }, { id: "DSC-DISTAL_WEAK", weight: -1 }],
      highlight: [], camera: { focus: "", view: "auto" }, layers: [],
      suggest: [{ pointer: "/fatigability", es: "Fuerza y reflejos tras 10 s de ejercicio: la facilitación apoya Lambert-Eaton.", en: "Strength and reflexes after 10 s of exercise: facilitation supports Lambert-Eaton." }] }),

  // P0 #8 (M05): bilateral facial weakness ± ptosis + limb weakness with normal sensation and no UMN = myopathy
  // (facial + distal: myotonic dystrophy pattern).
  L("LOC-MUS-002", "none", { all: [{ val: "/cranial_nerves/VII/eye_closure/L", in: ["weak"] }, { val: "/cranial_nerves/VII/eye_closure/R", in: ["weak"] },
      fn("weakIn", { side: "L", definite: false }), fn("weakIn", { side: "R", definite: false }), { not: UMN_ANY }, { not: abn("/sensory/**") }, { not: abn("/fatigability/**") }] },
    "Debilidad facial bilateral (± ptosis) con debilidad de miembros, sensibilidad normal y sin signos de primera motoneurona: músculo (patrón facial y distal, como en la distrofia miotónica); la miotonía lo apoya.",
    "Bilateral facial weakness (± ptosis) with limb weakness, normal sensation and no upper motor neuron signs: muscle (facial + distal pattern, as in myotonic dystrophy); myotonia supports it.",
    { level: "muscle", lesionSide: "bilateral", prior: 0, lesion_pattern: "diffuse",
      structure: { atlas_id: "", es: "Músculo (de forma difusa, facial y distal)", en: "Muscle (diffuse, facial and distal)" },
      syndrome: { code: "SYN.MYOPATHY_FACIAL_DISTAL", es: "Síndrome miopático facial y distal", en: "Facial and distal myopathic syndrome" }, territory: null,
      explains: ["/motor/**", "/reflexes/deep_tendon/**", "/cranial_nerves/VII/**", "/cranial_nerves/eyelids/**", "/cranial_nerves/XI/**", "/cranial_nerves/IX_X/**", "/speech/*", "/gait/**"],
      contradicts: [{ when: abn("/sensory/**"), kind: "incompatible" }, { when: UMN_ANY, kind: "incompatible" }],
      discriminators: [{ id: "DSC-SENSORY_ALL_NORMAL", weight: 1 }],
      highlight: [], camera: { focus: "", view: "auto" }, layers: [] }),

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
      structure: { atlas_id: "bs.pons.l.medial_longitudinal_fasciculus", es: "Fascículo longitudinal medial bilateral", en: "Bilateral medial longitudinal fasciculus" },
      syndrome: { code: "SYN.WEBINO", es: "Oftalmoplejía internuclear bilateral", en: "Bilateral internuclear ophthalmoplegia" }, territory: null,
      explains: ["/cranial_nerves/eom/ino/*", "/cranial_nerves/eom/nystagmus/**", "/cranial_nerves/eom/diplopia", "/cranial_nerves/eom/skew_deviation", "/cranial_nerves/eom/vertical_gaze_palsy"],
      contradicts: [], // prior 2: one bilateral rule must outrank each unilateral BS-022, which also "explains" the other eye
      highlight: [{ atlas_id: "bs.pons.l.medial_longitudinal_fasciculus", role: "lesion" }, { atlas_id: "bs.pons.r.medial_longitudinal_fasciculus", role: "lesion" }],
      camera: { focus: "bs.pons.m.gross", view: "posterior" }, layers: ["brainstem"] }),

  // P1 #17 (C21): mild hemiparesis WITH pyramidal signs + disproportionate ipsilateral ataxia = lacunar ataxic hemiparesis,
  // contralateral posterior limb of the internal capsule or basis pontis (not the cerebellum: UMN signs).
  L("LOC-SUB-007", "side", { all: [sign("SIGN.APPENDICULAR_ATAXIA"), sign("SIGN.UMN_PATTERN"), fn("weakIn", { side: "S", definite: false }), { not: fn("weakIn", { side: "O", definite: false }) }] },
    "Ataxia {S_f} desproporcionada con paresia leve y signos piramidales del mismo lado: ataxia-hemiparesia (lacunar) por lesión {s} del brazo posterior de la cápsula interna o de la base de la protuberancia.",
    "{S} ataxia out of proportion to mild same-side paresis with pyramidal signs: (lacunar) ataxic hemiparesis from a {s} posterior limb of internal capsule or basis pontis lesion.",
    { level: "subcortical", lesionSide: "contra", prior: 0.5, lesion_pattern: "focal",
      structure: { atlas_id: "wm.{s}.internal_capsule_posterior_limb", es: "Brazo posterior de la cápsula interna {s} o base de la protuberancia {s}", en: "{s} posterior limb of internal capsule or {s} basis pontis" },
      syndrome: { code: "SYN.ATAXIC_HEMIPARESIS", es: "Ataxia-hemiparesia", en: "Ataxic hemiparesis" }, territory: null,
      explains: ["/motor/**/{S}", "/reflexes/**/{S}", "/coordination/**/{S}", "/gait/*", "/gait/*/{S}", "/cranial_nerves/VII/lower_face/{S}", "/speech/*"],
      contradicts: [{ when: abn("/sensory/**"), kind: "soft" }],
      highlight: [{ atlas_id: "wm.{s}.internal_capsule_posterior_limb", role: "lesion" }, { atlas_id: "bs.pons.{s}.corticospinal_tract", role: "candidate" }],
      camera: { focus: "wm.{s}.internal_capsule_posterior_limb", view: "lateral_{s}" }, layers: ["subcortical", "brainstem"] }),
];
