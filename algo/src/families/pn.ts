// Phase 3 PoC — parametric family «peripheral nerve» (PN): ONE template + ONE data table (row = nerve site).
// The template fixes what every focal mononeuropathy shares (level, ipsilateral lesion, focal pattern, highlight of the
// site, camera, layer); the row holds what MedBot reviews: site, trigger, explained muscles/territories/reflexes,
// discriminators with weights, prior, text. Generated rules keep the hand-written IDs and are proven identical to them
// (test/families.test.ts against test/data/family-baseline.json). Rows unchanged = same clinical content, same validation.
import { fn, sign, type Cond, type HL, type LocRule } from "../dsl.ts";

import { areaGlobs, NERVE_AREAS } from "../sensory.ts";

type Hyp = LocRule["hyp"];
export interface NerveRow {
  id: string; plexus: "brachial" | "lumbosacral"; site: string; prior: number; when: Cond; text: [string, string];
  label: [string, string]; syndrome?: [string, string, string];
  /** explained findings, on the bound side {S}: muscle groups, sensory territories (any modality), positive sensory symptoms, tendon reflexes, raw globs */
  motor?: string[]; sens?: string[]; pos?: string[]; dtr?: string[]; extra?: string[];
  contradicts?: Hyp["contradicts"]; disc?: [string, number][]; hl?: HL[]; view: string; suggest?: Hyp["suggest"]; review: string;
}
export const site = (plexus: NerveRow["plexus"], s: string) => `pns.${plexus}.{s}.${s}`;
export const nerveRule = (r: NerveRow): LocRule => {
  const A = site(r.plexus, r.site);
  return {
    id: r.id, stage: "localize", forEach: "side", validation: "pending", review: r.review, when: r.when, text: { es: r.text[0], en: r.text[1] },
    hyp: { level: "peripheral_nerve", lesionSide: "ipsi", prior: r.prior, lesion_pattern: "focal",
      structure: { atlas_id: A, es: r.label[0], en: r.label[1] },
      syndrome: r.syndrome ? { code: r.syndrome[0], es: r.syndrome[1], en: r.syndrome[2] } : null, territory: null,
      explains: [...(r.motor ?? []).map((m) => `/motor/groups/${m}/{S}`), ...(r.sens ?? []).map((t) => `/sensory/regions/*/${t}/{S}`), ...new Set((r.sens ?? []).flatMap((t) => areaGlobs(NERVE_AREAS[t]))),
        ...(r.pos ?? []).map((t) => `/sensory/positive/${t}/{S}`), ...(r.dtr ?? []).map((x) => `/reflexes/deep_tendon/${x}/{S}`), ...(r.extra ?? [])],
      contradicts: r.contradicts ?? [],
      ...(r.disc ? { discriminators: r.disc.map(([id, weight]) => ({ id, weight })) } : {}),
      highlight: [{ atlas_id: A, role: "lesion" }, ...(r.hl ?? [])],
      camera: { focus: A, view: r.view }, layers: ["peripheral_nerves"],
      ...(r.suggest ? { suggest: r.suggest } : {}) },
  };
};

const notUmn: Cond = { not: sign("SIGN.UMN_PATTERN") };
const PERONEAL_TRIGGER: Cond = { all: [{ any: [sign("SIGN.PERONEAL_MOTOR_PATTERN"), fn("weakIn", { groups: ["ankle_dorsiflexion", "hallux_extension", "ankle_eversion"], min: 2 })] }, notUmn] };
const PERONEAL_MOTOR = ["ankle_dorsiflexion", "hallux_extension", "ankle_eversion"];
const PERONEAL_SENS = ["n.superficial_peroneal", "n.deep_peroneal", "L5"];
const FOOT_EXTRA = ["/sensory/overall/*", "/gait/pattern", "/gait/heel_walk/{S}"];
const MEDIAN_FOREARM = ["thumb_flexion", "finger_flexion_median", "forearm_pronation", "wrist_flexion"];
const RADIAL_EXT = ["wrist_extension", "finger_extension", "thumb_extension", "forearm_supination"];
const LS = (s: string) => site("lumbosacral", s), BR = (s: string) => site("brachial", s);
const MB = "medical-review.md §01 v0 (MedBot)";
const ARM = "VP round 3 (pending MedBot)";
const SYN = "0.4.0 syndromes (pending human clinical review)";
const B03 = "0.8.0 MedBot batch-03 (pending MedBot/neurologist review)";

/** The table. Order inside the table is irrelevant: rules.ts places each row by ID (rule order breaks ties). */
export const PN_TABLE: NerveRow[] = [
  { id: "LOC-PN-010", plexus: "lumbosacral", site: "common_peroneal", prior: 2, when: PERONEAL_TRIGGER, review: `${MB} LOC-PN-010`,
    text: ["Músculos peroneos débiles con o sin pérdida sensitiva peronea {S_lado}: compatible con afectación del nervio peroneo común {s}; la cabeza del peroné es el punto más frecuente (dato de frecuencia, no un hallazgo).",
      "{S} weak peroneal muscles ± peroneal sensory loss: {s} common peroneal nerve; the fibular head is the most frequent site (frequency, not a finding)."],
    label: ["N. peroneo común {s} (región más frecuente: cabeza del peroné)", "{s} common peroneal nerve (most frequent site: fibular head)"],
    syndrome: ["SYN.COMMON_PERONEAL_NEUROPATHY", "Afectación del nervio peroneo común", "Common peroneal mononeuropathy"],
    motor: PERONEAL_MOTOR, sens: PERONEAL_SENS, extra: FOOT_EXTRA,
    contradicts: [{ when: fn("weakIn", { groups: ["ankle_plantarflexion"], definite: false }), kind: "incompatible" }],
    disc: [["DSC-INV_WEAK", -3], ["DSC-HIPABD_WEAK", -3], ["DSC-HAMSTRING_WEAK", -3], ["DSC-ACHILLES_REDUCED", -2], ["DSC-TIBIAL_TERRITORY_LOSS", -2], ["DSC-L5_DERMATOME", -0.5], ["DSC-SUPERFICIAL_PERONEAL_SPARED", -1.5]],
    hl: [{ atlas_id: LS("deep_peroneal"), role: "pathway", order: 1 }, { atlas_id: LS("superficial_peroneal"), role: "pathway", order: 2 },
      { atlas_id: LS("tibial"), role: "spared", when: { val: "/motor/groups/ankle_inversion/{S}", in: ["5"] } }],
    view: "lateral_{s}",
    suggest: [{ pointer: "/motor/groups/ankle_inversion", es: "Reexplorar inversión con el pie en flexión plantar (tibial posterior).", en: "Re-test inversion with the foot plantarflexed (tibialis posterior)." },
      { pointer: "/sensory/regions/pain_temp/n.tibial_plantar", es: "Sensibilidad plantar y flexión plantar: descartan ciático/tibial.", en: "Plantar sensation and plantarflexion: exclude sciatic/tibial." }] },
  { id: "LOC-PN-012", plexus: "lumbosacral", site: "sciatic", prior: 0, when: PERONEAL_TRIGGER, review: `${MB} LOC-PN-012`,
    text: ["Diferencial siempre presente: nervio ciático {s}, división peronea (indistinguible del peroneo común sin EMG).",
      "Always-present differential: {s} sciatic nerve, peroneal division (indistinguishable from common peroneal without EMG)."],
    label: ["N. ciático {s}, división peronea", "{s} sciatic nerve, peroneal division"],
    motor: [...PERONEAL_MOTOR, "knee_flexion"], sens: PERONEAL_SENS, extra: FOOT_EXTRA,
    // MedBot recheck: biceps short head is not testable at the bedside → no penalty for normal hamstrings; partial sciatic
    // lesions often spare the tibial division → no penalty for a spared tibial division.
    disc: [["DSC-HIPABD_WEAK", -3], ["DSC-HAMSTRING_WEAK", 1.5], ["DSC-ACHILLES_REDUCED", 1], ["DSC-TIBIAL_TERRITORY_LOSS", 1], ["DSC-INV_WEAK", 0.5], ["DSC-L5_DERMATOME", -0.5]],
    view: "posterior" },
  // Deep peroneal (MedBot recheck: DRV-PN-013 had no consumer).
  { id: "LOC-PN-011", plexus: "lumbosacral", site: "deep_peroneal", prior: 1, when: { all: [sign("SIGN.DEEP_PERONEAL_PATTERN"), notUmn] }, review: "medical-review.md §01-v0.2.0 A DRV-PN-013",
    text: ["Dorsiflexión y extensión del dedo gordo débiles con eversión normal {S_lado}: nervio peroneo profundo {s}.", "{S} weak dorsiflexion and hallux extension with normal eversion: {s} deep peroneal nerve."],
    label: ["N. peroneo profundo {s}", "{s} deep peroneal nerve"], syndrome: ["SYN.DEEP_PERONEAL_NEUROPATHY", "Afectación del nervio peroneo profundo", "Deep peroneal mononeuropathy"],
    motor: ["ankle_dorsiflexion", "hallux_extension"], sens: ["n.deep_peroneal"], extra: FOOT_EXTRA,
    disc: [["DSC-SUPERFICIAL_PERONEAL_LOSS", -2], ["DSC-INV_WEAK", -3], ["DSC-HIPABD_WEAK", -3], ["DSC-L5_DERMATOME", -0.5]],
    hl: [{ atlas_id: LS("superficial_peroneal"), role: "spared" }], view: "lateral_{s}" },
  // ---- median
  { id: "LOC-PN-020", plexus: "brachial", site: "median.carpal_tunnel", prior: 2, when: sign("SIGN.MEDIAN_HAND_PATTERN"), review: ARM,
    text: ["Patrón mediano distal {S_lado}: compatible con afectación del nervio mediano {s} en el túnel carpiano (punto más frecuente: dato de frecuencia, no un hallazgo); la rama cutánea palmar (eminencia tenar) sale antes del túnel.",
      "{S} distal median pattern: {s} median nerve at the carpal tunnel (most frequent site: frequency, not a finding); the palmar cutaneous branch (thenar eminence) leaves before the tunnel."],
    label: ["N. mediano {s} en el túnel carpiano", "{s} median nerve at the carpal tunnel"], syndrome: ["SYN.CARPAL_TUNNEL", "Síndrome del túnel carpiano", "Carpal tunnel syndrome"],
    motor: ["thumb_abduction"], sens: ["n.median"], pos: ["n.median"], extra: ["/sensory/overall/*"],
    disc: [["DSC-MEDIAN_FOREARM_WEAK", -3], ["DSC-PALMAR_CUTANEOUS_LOSS", -2], ["DSC-ULNAR_INTRINSIC_WEAK", -3], ["DSC-MABC_LOSS", -3]],
    hl: [{ atlas_id: BR("median"), role: "pathway" }, { atlas_id: BR("anterior_interosseous"), role: "spared", when: fn("mus", { groups: ["thumb_flexion", "finger_flexion_median"], is: "normal", all: true }) }],
    view: "anterior",
    suggest: [{ pointer: "/sensory/regions/pain_temp/n.median_palmar_cutaneous", es: "Sensibilidad de la eminencia tenar: normal en el túnel carpiano.", en: "Thenar eminence sensation: normal in carpal tunnel syndrome." },
      { pointer: "/motor/groups/thumb_flexion", es: "FPL/FDP II–III (signo «OK»): descartan lesión proximal o interósea anterior.", en: "FPL/FDP II–III ('OK' sign): exclude proximal or anterior interosseous lesion." }] },
  { id: "LOC-PN-021", plexus: "brachial", site: "median", prior: 0, when: { any: [sign("SIGN.MEDIAN_HAND_PATTERN"), sign("SIGN.AIN_PATTERN")] }, review: ARM,
    text: ["Nervio mediano {s} proximal (codo/antebrazo: pronador, supracondíleo): afecta músculos del antebrazo y la rama cutánea palmar.",
      "{s} proximal median (elbow/forearm: pronator, supracondylar): involves forearm muscles and the palmar cutaneous branch."],
    label: ["N. mediano {s} proximal (codo/antebrazo)", "{s} proximal median nerve (elbow/forearm)"],
    motor: ["thumb_abduction", ...MEDIAN_FOREARM], sens: ["n.median", "n.median_palmar_cutaneous"], pos: ["n.median"], extra: ["/sensory/overall/*"],
    disc: [["DSC-PROXIMAL_MEDIAN_WEAK", 1], ["DSC-PALMAR_CUTANEOUS_LOSS", 1], ["DSC-MEDIAN_FOREARM_SPARED", -1.5], ["DSC-PALMAR_CUTANEOUS_SPARED", -0.5], ["DSC-ULNAR_INTRINSIC_WEAK", -3]],
    view: "anterior" },
  { id: "LOC-PN-022", plexus: "brachial", site: "anterior_interosseous", prior: -0.5, when: sign("SIGN.AIN_PATTERN"), review: ARM,
    text: ["Variante interósea anterior {S_lado}: rama motora pura del nervio mediano {s} (FPL, FDP II–III, pronador cuadrado), sin déficit sensitivo. Los mismos fascículos pueden lesionarse más arriba, en el codo o el brazo; con dolor intenso previo, pensar en amiotrofia neurálgica.",
      "{S} anterior interosseous variant: purely motor branch of the {s} median nerve (FPL, FDP II–III, pronator quadratus), no sensory loss. The same fascicles can be injured higher, at the elbow or arm; after severe pain, consider neuralgic amyotrophy."],
    label: ["N. interóseo anterior {s}", "{s} anterior interosseous nerve"], syndrome: ["SYN.AIN_SYNDROME", "Síndrome del interóseo anterior", "Anterior interosseous syndrome"],
    motor: ["thumb_flexion", "finger_flexion_median"],
    disc: [["DSC-MEDIAN_SENSORY_LOSS", -3], ["DSC-APB_WEAK", -2], ["DSC-PROXIMAL_MEDIAN_WEAK", -2], ["DSC-AIN_PURE", 1]], view: "anterior" },
  // ---- ulnar
  { id: "LOC-PN-030", plexus: "brachial", site: "ulnar.cubital_tunnel", prior: 1.5, when: sign("SIGN.ULNAR_HAND_PATTERN"), review: ARM,
    text: ["Patrón cubital {S_lado}: compatible con afectación del nervio cubital {s} en el codo (punto más frecuente: dato de frecuencia, no un hallazgo); FDP IV–V/FCU y la rama cutánea dorsal apoyan el codo.",
      "{S} ulnar pattern: {s} ulnar nerve at the elbow (most frequent site: frequency, not a finding); FDP IV–V/FCU and the dorsal cutaneous branch support the elbow."],
    label: ["N. cubital {s} en el codo", "{s} ulnar nerve at the elbow"], syndrome: ["SYN.ULNAR_NEUROPATHY_ELBOW", "Afectación del nervio cubital en el codo", "Ulnar neuropathy at the elbow"],
    motor: ["finger_abduction", "finger_flexion_ulnar", "wrist_flexion_ulnar"], sens: ["n.ulnar", "n.ulnar_dorsal_cutaneous"], pos: ["n.ulnar", "n.ulnar_dorsal_cutaneous"], extra: ["/sensory/overall/*"],
    disc: [["DSC-DORSAL_ULNAR_SPARED", -1], ["DSC-FDP45_FCU_SPARED", -0.5], ["DSC-APB_WEAK", -3], ["DSC-MABC_LOSS", -3]],
    hl: [{ atlas_id: BR("ulnar"), role: "pathway" }], view: "anterior",
    suggest: [{ pointer: "/sensory/regions/pain_temp/n.ulnar_dorsal_cutaneous", es: "Dorso cubital de la mano: indemne en Guyon.", en: "Dorsal ulnar hand: spared at Guyon's canal." },
      { pointer: "/sensory/regions/pain_temp/n.medial_antebrachial_cutaneous", es: "Cara medial del antebrazo: alterada en C8/tronco inferior, no en el cubital.", en: "Medial forearm: affected in C8/lower trunk, not ulnar." }] },
  { id: "LOC-PN-031", plexus: "brachial", site: "ulnar.guyon_canal", prior: 0, when: sign("SIGN.ULNAR_HAND_PATTERN"), review: ARM,
    text: ["Nervio cubital {s} en la muñeca (canal de Guyon): respeta FDP IV–V, FCU y la rama cutánea dorsal.", "{s} ulnar nerve at the wrist (Guyon's canal): spares FDP IV–V, FCU and the dorsal cutaneous branch."],
    label: ["N. cubital {s} en la muñeca (canal de Guyon)", "{s} ulnar nerve at the wrist (Guyon's canal)"], syndrome: ["SYN.ULNAR_NEUROPATHY_WRIST", "Afectación del nervio cubital en la muñeca", "Ulnar neuropathy at the wrist"],
    motor: ["finger_abduction"], sens: ["n.ulnar"], pos: ["n.ulnar"], extra: ["/sensory/overall/*"],
    disc: [["DSC-FDP45_FCU_WEAK", -3], ["DSC-DORSAL_ULNAR_LOSS", -3], ["DSC-APB_WEAK", -3], ["DSC-MABC_LOSS", -3], ["DSC-DORSAL_ULNAR_SPARED", 0.5], ["DSC-FDP45_FCU_SPARED", 0.5]],
    hl: [{ atlas_id: BR("ulnar"), role: "pathway" }], view: "anterior" },
  // ---- radial
  { id: "LOC-PN-040", plexus: "brachial", site: "radial.spiral_groove", prior: 1, when: sign("SIGN.WRIST_DROP"), review: ARM,
    text: ["Caída de muñeca {S_lado} con tríceps conservado: compatible con afectación del nervio radial {s} en el canal de torsión (húmero); el braquiorradial débil lo sitúa por encima del interóseo posterior.",
      "{S} wrist drop with spared triceps: {s} radial nerve at the spiral groove (humerus); weak brachioradialis places it above the posterior interosseous nerve."],
    label: ["N. radial {s} en el canal de torsión", "{s} radial nerve at the spiral groove"], syndrome: ["SYN.RADIAL_NEUROPATHY_SPIRAL_GROOVE", "Afectación del nervio radial en el canal de torsión", "Radial neuropathy at the spiral groove"],
    motor: [...RADIAL_EXT, "elbow_flexion_brachioradialis"], sens: ["n.radial_superficial"], pos: ["n.radial_superficial"], dtr: ["brachioradialis"], extra: ["/sensory/overall/*"],
    disc: [["DSC-TRICEPS_WEAK", -2], ["DSC-DELTOID_WEAK", -3], ["DSC-C7_MEDIAN_WEAK", -2], ["DSC-BRACHIORADIALIS_SPARED", -2]],
    hl: [{ atlas_id: BR("radial"), role: "pathway" }, { atlas_id: BR("posterior_interosseous"), role: "pathway", order: 1 }], view: "posterior",
    suggest: [{ pointer: "/motor/groups/elbow_extension", es: "Tríceps: débil en lesión axilar/cordón posterior/C7.", en: "Triceps: weak in axillary/posterior cord/C7 lesions." }] },
  { id: "LOC-PN-041", plexus: "brachial", site: "posterior_interosseous", prior: 0, when: { any: [sign("SIGN.FINGER_DROP_NO_WRIST_DROP"), sign("SIGN.WRIST_DROP")] }, review: ARM,
    text: ["Nervio interóseo posterior {s}: caída de dedos con extensión de muñeca en desviación radial conservada, braquiorradial y sensibilidad normales.",
      "{s} posterior interosseous nerve: finger drop with preserved radially-deviated wrist extension, normal brachioradialis and sensation."],
    label: ["N. interóseo posterior {s}", "{s} posterior interosseous nerve"], syndrome: ["SYN.PIN_SYNDROME", "Síndrome del interóseo posterior", "Posterior interosseous syndrome"],
    motor: RADIAL_EXT,
    disc: [["DSC-SUPERFICIAL_RADIAL_LOSS", -3], ["DSC-BRACHIORADIALIS_WEAK", -3], ["DSC-WRIST_DROP_TRUE", -1.5], ["DSC-TRICEPS_WEAK", -3], ["DSC-SUPERFICIAL_RADIAL_SPARED", 0.5]], view: "posterior" },
  // ---- lateral femoral cutaneous
  { id: "LOC-PN-050", plexus: "lumbosacral", site: "lateral_femoral_cutaneous", prior: 1, review: SYN,
    when: { all: [fn("sensIs", { regions: ["n.lateral_femoral_cutaneous"], is: "abnormal" }), { not: fn("weakIn", { limb: "leg", definite: false }) }] },
    text: ["Alteración sensitiva pura en la cara anterolateral del muslo {S_lado} sin debilidad ni cambios de reflejos: nervio femorocutáneo lateral {s} (meralgia parestésica).",
      "Pure sensory change on the {S} anterolateral thigh without weakness or reflex change: {s} lateral femoral cutaneous nerve (meralgia paresthetica)."],
    label: ["N. femorocutáneo lateral {s} (bajo el ligamento inguinal)", "{s} lateral femoral cutaneous nerve (under the inguinal ligament)"], syndrome: ["SYN.MERALGIA", "Meralgia parestésica", "Meralgia paresthetica"],
    sens: ["n.lateral_femoral_cutaneous"], pos: ["n.lateral_femoral_cutaneous"], extra: ["/sensory/overall/*"],
    contradicts: [{ when: fn("dtrIs", { reflex: "patellar", is: "reduced" }), kind: "incompatible" }], view: "anterior",
    suggest: [{ pointer: "/motor/groups/knee_extension", es: "Cuádriceps y reflejo rotuliano: si están afectados, pensar en L3–L4 o femoral.", en: "Quadriceps and knee jerk: if affected, think L3–L4 or femoral." }] },
  // ---- 0.8.0 MedBot batch-03 still-wrong cases (new rows, ALL pending MedBot)
  { id: "LOC-PN-023", plexus: "brachial", site: "median.carpal_tunnel", prior: 1, review: B03,
    when: { all: [notUmn, fn("sensIs", { regions: ["n.median"], is: "abnormal" }), { not: fn("sensIs", { regions: ["n.ulnar", "n.radial_superficial", "C6", "C7", "C8"], is: "abnormal" }) },
      { not: sign("SIGN.MEDIAN_HAND_PATTERN") }, { not: fn("weakIn", { groups: ["finger_abduction", "elbow_extension", "wrist_extension", "elbow_flexion"], definite: false }) }] },
    text: ["Hipoestesia en el territorio del mediano {S_lado} (dedos I–III) sin comparador cubital explorado: nervio mediano {s}, probablemente en el túnel carpiano (la forma solo sensitiva es la más frecuente); menos certeza que el patrón completo.",
      "{S} sensory loss in median territory (digits I–III) without an examined ulnar comparator: {s} median nerve, probably at the carpal tunnel (the sensory-only form is the most frequent); less certain than the full pattern."],
    label: ["N. mediano {s} (probablemente en el túnel carpiano; patrón sensitivo)", "{s} median nerve (probably carpal tunnel; sensory pattern)"],
    syndrome: ["SYN.CTS_SENSORY", "Túnel carpiano (patrón sensitivo)", "Carpal tunnel (sensory pattern)"],
    motor: ["thumb_abduction"], sens: ["n.median"], pos: ["n.median"], extra: ["/sensory/overall/*"],
    disc: [["DSC-MEDIAN_FOREARM_WEAK", -3], ["DSC-PALMAR_CUTANEOUS_LOSS", -2]], hl: [{ atlas_id: BR("median"), role: "pathway" }], view: "anterior",
    suggest: [{ pointer: "/sensory/regions/light_touch/n.ulnar", es: "Sensibilidad del V dedo (cubital): si es normal confirma el patrón mediano.", en: "Little-finger (ulnar) sensation: normal confirms the median pattern." },
      { pointer: "/motor/groups/thumb_abduction", es: "Abductor corto del pulgar y atrofia tenar: gravedad del atrapamiento.", en: "Abductor pollicis brevis and thenar atrophy: severity of the entrapment." }] },
  { id: "LOC-PN-060", plexus: "brachial", site: "axillary", prior: 1.5, review: B03,
    when: { all: [notUmn, fn("mus", { group: "shoulder_abduction", is: "weak" }), { any: [fn("sensIs", { regions: ["n.axillary"], is: "abnormal" }), fn("mus", { groups: ["elbow_flexion", "shoulder_external_rotation"], is: "normal", all: true })] },
      { not: fn("mus", { groups: ["elbow_flexion", "forearm_supination", "elbow_flexion_brachioradialis"], is: "weak" }) }] },
    text: ["Abducción del hombro débil (deltoides) {S_lado} con flexión del codo y rotación externa respetadas ± hipoestesia del parche del hombro: nervio axilar {s}.",
      "{S} weak shoulder abduction (deltoid) with spared elbow flexion and external rotation ± shoulder-patch sensory loss: {s} axillary nerve."],
    label: ["N. axilar {s}", "{s} axillary nerve"], syndrome: ["SYN.AXILLARY_NEUROPATHY", "Afectación del nervio axilar", "Axillary mononeuropathy"],
    motor: ["shoulder_abduction"], sens: ["n.axillary"], extra: ["/sensory/overall/*"],
    contradicts: [{ when: fn("mus", { groups: ["elbow_flexion", "shoulder_external_rotation", "forearm_supination"], is: "weak" }), kind: "incompatible" }, { when: fn("dtrIs", { reflexes: ["biceps", "brachioradialis"], is: "reduced" }), kind: "incompatible" }],
    view: "lateral_{s}",
    suggest: [{ pointer: "/sensory/regions/light_touch/n.axillary", es: "Sensibilidad de la cara lateral del hombro (parche del axilar).", en: "Lateral shoulder sensation (axillary patch)." },
      { pointer: "/motor/groups/shoulder_external_rotation", es: "Rotación externa (infraespinoso, C5): débil sugiere raíz C5 o tronco superior.", en: "External rotation (infraspinatus, C5): weakness suggests C5 root or upper trunk." }] },
  { id: "LOC-PN-061", plexus: "brachial", site: "long_thoracic", prior: 1.5, review: B03,
    when: { all: [notUmn, { any: [{ val: "/motor/scapular_winging/{S}", in: ["present"] }, fn("mus", { group: "scapular_protraction", is: "weak" })] },
      { not: fn("mus", { groups: ["shoulder_abduction", "shoulder_external_rotation", "elbow_flexion", "elbow_extension", "wrist_extension"], is: "weak" }) }] },
    text: ["Escápula alada {S_f} (serrato anterior) sin otra debilidad del brazo: nervio torácico largo {s}. Si la escápula se desplaza hacia fuera, explorar el trapecio (nervio accesorio); con dolor intenso previo, pensar en amiotrofia neurálgica.", "{S} scapular winging (serratus anterior) without other arm weakness: {s} long thoracic nerve. If the scapula shifts laterally, test the trapezius (accessory nerve); after severe pain, consider neuralgic amyotrophy."],
    label: ["N. torácico largo {s}", "{s} long thoracic nerve"], syndrome: ["SYN.LONG_THORACIC_NEUROPATHY", "Afectación del nervio torácico largo", "Long thoracic mononeuropathy"],
    motor: ["scapular_protraction"], extra: ["/motor/scapular_winging/{S}"],
    // MedBot PR #8 #15: winging also comes from the trapezius (XI) → weak trapezius incompatible; suggest testing it.
    contradicts: [{ when: fn("mus", { groups: ["shoulder_abduction", "shoulder_external_rotation", "elbow_flexion", "elbow_extension"], is: "weak" }), kind: "incompatible" }, { when: fn("sensIs", { regions: ["C5", "C6", "C7", "n.axillary"], is: "abnormal" }), kind: "soft" },
      { when: fn("anyVal", { pointers: ["/cranial_nerves/XI/trapezius/{S}"], in: ["0", "1", "2", "2+", "3-", "3", "3+", "4-", "4", "4+", "5-"] }), kind: "incompatible" }],
    view: "posterior",
    suggest: [{ pointer: "/cranial_nerves/XI/trapezius", es: "Trapecio (elevación del hombro): débil = escápula alada por el XI, no por el torácico largo.", en: "Trapezius (shoulder shrug): weak = winging from XI, not the long thoracic nerve." },
      { pointer: "/motor/groups/shoulder_abduction", es: "Deltoides, infraespinoso y bíceps normales separan el torácico largo de C5–C7 / plexo.", en: "Normal deltoid, infraspinatus and biceps separate the long thoracic nerve from C5–C7 / plexus." }] },
  { id: "LOC-PN-070", plexus: "lumbosacral", site: "femoral", prior: 1.5, review: B03,
    when: { all: [notUmn, fn("mus", { group: "knee_extension", is: "weak" }), { any: [fn("dtrIs", { reflex: "patellar", is: "reduced" }), fn("sensIs", { regions: ["n.femoral_saphenous"], is: "abnormal" })] },
      fn("mus", { group: "hip_adduction", is: "normal" })] },
    text: ["Extensión de rodilla débil {S_lado} con rotuliano disminuido o hipoestesia safena y aductores respetados: nervio femoral {s} (los aductores, obturador L2–L4, separan el femoral de la raíz L3–L4 y del plexo lumbar).",
      "{S} weak knee extension with reduced knee jerk or saphenous sensory loss and spared adductors: {s} femoral nerve (adductors, obturator L2–L4, separate it from the L3–L4 root and lumbar plexus)."],
    label: ["N. femoral {s}", "{s} femoral nerve"], syndrome: ["SYN.FEMORAL_NEUROPATHY", "Afectación del nervio femoral", "Femoral mononeuropathy"],
    motor: ["knee_extension", "hip_flexion"], sens: ["n.femoral_saphenous"], dtr: ["patellar"], extra: ["/sensory/overall/*", "/gait/*"],
    contradicts: [{ when: fn("mus", { groups: ["hip_adduction", "ankle_inversion", "hip_abduction"], is: "weak" }), kind: "incompatible" }],
    view: "anterior",
    suggest: [{ pointer: "/motor/groups/hip_adduction", es: "Aductores (obturador): normales = femoral; débiles = raíz L3–L4 o plexo lumbar.", en: "Adductors (obturator): normal = femoral; weak = L3–L4 root or lumbar plexus." }] },
];
const BY_ID = new Map(PN_TABLE.map((r) => [r.id, nerveRule(r)]));
/** Generated rule for one table row (throws on an unknown ID so a typo cannot silently drop a rule). */
export const PN = (id: string): LocRule => { const r = BY_ID.get(id); if (!r) throw new Error(`PN family: no row ${id}`); return r; };
