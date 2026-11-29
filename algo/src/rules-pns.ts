// Ruleset 0.2.1 — upper-limb mononeuropathies and conus vs cauda (VP round 3). All `pending` MedBot review.
// Priors are log-odds frequency weights (⚑ order of magnitude). Site IDs (registry 0.4.2, schematic/unmeshed):
// the viewer highlights the parent nerve.
import { MUSCLES } from "./data/muscles.ts";
import { fn, sign, type Cond, type DeriveRule, type LocRule } from "./dsl.ts";

const REV = "VP round 3 (pending MedBot)";
const notUmn: Cond = { not: sign("SIGN.UMN_PATTERN") };
const D = (id: string, when: Cond, code: string, forEach: "side" | "none", es: string, en: string): DeriveRule =>
  ({ id, stage: "derive", forEach, when, code, bodySide: forEach === "side" ? "S" : "none", validation: "pending", review: REV, text: { es, en } });

export const PNS_DERIVE: DeriveRule[] = [
  D("DRV-PN-020", { all: [notUmn, { any: [{ all: [fn("mus", { group: "thumb_abduction", is: "weak" }), fn("mus", { group: "finger_abduction", is: "normal" })] },
    { all: [fn("sensIs", { regions: ["n.median"], is: "abnormal" }), fn("sensIs", { regions: ["n.ulnar"], is: "normal" })] }] }] },
    "SIGN.MEDIAN_HAND_PATTERN", "side", "Abductor corto del pulgar débil y/o hipoestesia de dedos I–III {S_lado} con cubital indemne: patrón mediano distal.", "{S} weak abductor pollicis brevis and/or digits I–III sensory loss with ulnar spared: distal median pattern."),
  D("DRV-PN-021", { all: [notUmn, fn("mus", { groups: ["thumb_flexion", "finger_flexion_median"], is: "definite" }), fn("mus", { group: "thumb_abduction", is: "normal" }),
    { not: fn("sensIs", { regions: ["n.median"], is: "abnormal" }) }] },
    "SIGN.AIN_PATTERN", "side", "FPL/FDP II–III débiles {S_lado} con abductor corto y sensibilidad normales (signo «OK» alterado): patrón interóseo anterior.", "{S} weak FPL/FDP II–III with normal APB and sensation (abnormal 'OK' sign): anterior interosseous pattern."),
  D("DRV-PN-030", { all: [notUmn, { any: [{ all: [fn("mus", { group: "finger_abduction", is: "weak" }), fn("mus", { group: "thumb_abduction", is: "normal" })] },
    { all: [fn("sensIs", { regions: ["n.ulnar"], is: "abnormal" }), fn("sensIs", { regions: ["n.median"], is: "normal" })] }] }] },
    "SIGN.ULNAR_HAND_PATTERN", "side", "Interóseos/ADM débiles y/o hipoestesia cubital {S_lado} con mediano indemne: patrón cubital.", "{S} weak interossei/ADM and/or ulnar sensory loss with median spared: ulnar pattern."),
  D("DRV-PN-040", { all: [notUmn, fn("mus", { groups: ["wrist_extension", "finger_extension"], is: "definite", all: true })] },
    "SIGN.WRIST_DROP", "side", "Caída de muñeca y dedos {S_lado} (extensores débiles).", "{S} wrist and finger drop (weak extensors)."),
  D("DRV-PN-041", { all: [notUmn, fn("mus", { group: "finger_extension", is: "definite" }),
    { any: [fn("mus", { group: "wrist_extension", is: "normal" }), fn("musBetter", { group: "wrist_extension", than: ["finger_extension", "thumb_extension"] })] }] },
    "SIGN.FINGER_DROP_NO_WRIST_DROP", "side", "Caída de dedos {S_lado} con extensión de muñeca relativamente conservada (desviación radial).", "{S} finger drop with relatively preserved wrist extension (radial deviation)."),
  D("DRV-SAC-001", fn("saddle"), "SIGN.SADDLE_SENSORY_LOSS", "none", "Hipoestesia en silla de montar (S3–S5).", "Saddle (S3–S5) sensory loss."),
  D("DRV-SAC-002", fn("sphincter"), "SIGN.SPHINCTER_DYSFUNCTION", "none", "Disfunción esfinteriana o reflejos sacros (anal/bulbocavernoso) abolidos.", "Sphincter dysfunction or absent sacral (anal/bulbocavernosus) reflexes."),
  D("DRV-RAD-008", fn("polyradicular"), "SIGN.POLYRADICULAR_LMN", "none", "Debilidad de segunda motoneurona en miotomas no contiguos de las piernas ({roots}): polirradicular.", "Lower motor neuron weakness in non-contiguous leg myotomes ({roots}): polyradicular."),
];

type Hyp = LocRule["hyp"];
const L = (id: string, forEach: "side" | "none", when: Cond, es: string, en: string, hyp: Hyp): LocRule =>
  ({ id, stage: "localize", forEach, validation: "pending", review: REV, when, text: { es, en }, hyp });
const nerve = (atlas: string, es: string, en: string, code: string | null, cEs = "", cEn = "") =>
  ({ structure: { atlas_id: atlas, es, en }, syndrome: code ? { code, es: cEs, en: cEn } : null, territory: null });
const BR = "pns.brachial.{s}";
const ARM_PN = { level: "peripheral_nerve", lesionSide: "ipsi" as const, lesion_pattern: "focal", layers: ["peripheral_nerves"] };
const MEDIAN_HAND = ["/motor/groups/thumb_abduction/{S}", "/sensory/regions/*/n.median/{S}", "/sensory/positive/n.median/{S}", "/sensory/overall/*"];
const MEDIAN_FOREARM = ["thumb_flexion", "finger_flexion_median", "forearm_pronation", "wrist_flexion"].map((g) => `/motor/groups/${g}/{S}`);
const ULNAR_HAND = ["/motor/groups/finger_abduction/{S}", "/sensory/regions/*/n.ulnar/{S}", "/sensory/positive/n.ulnar/{S}", "/sensory/overall/*"];
const RADIAL_EXT = ["wrist_extension", "finger_extension", "thumb_extension", "forearm_supination"].map((g) => `/motor/groups/${g}/{S}`);
const LEG_MOTOR_EXPL = MUSCLES.filter((m) => m.limb === "leg").map((m) => `/motor/groups/${m.id}/*`);
const SACRAL = ["/sensory/patterns/saddle", "/sensory/regions/*/S2/*", "/sensory/regions/*/S3/*", "/sensory/regions/*/S4/*", "/sensory/regions/*/S5/*", "/sphincters/*", "/reflexes/superficial/**"];

export const PNS_RULES: LocRule[] = [
  // ---- median
  L("LOC-PN-020", "side", sign("SIGN.MEDIAN_HAND_PATTERN"),
    "Patrón mediano distal {S_lado}: compatible con afectación del nervio mediano {s} en el túnel carpiano (punto más frecuente: dato de frecuencia, no un hallazgo); la rama cutánea palmar (eminencia tenar) sale antes del túnel.",
    "{S} distal median pattern: {s} median nerve at the carpal tunnel (most frequent site: frequency, not a finding); the palmar cutaneous branch (thenar eminence) leaves before the tunnel.",
    { ...ARM_PN, prior: 2, ...nerve(`${BR}.median.carpal_tunnel`, "N. mediano {s} en el túnel carpiano", "{s} median nerve at the carpal tunnel", "SYN.CARPAL_TUNNEL", "Síndrome del túnel carpiano", "Carpal tunnel syndrome"),
      explains: MEDIAN_HAND, contradicts: [],
      discriminators: [{ id: "DSC-MEDIAN_FOREARM_WEAK", weight: -3 }, { id: "DSC-PALMAR_CUTANEOUS_LOSS", weight: -2 }, { id: "DSC-ULNAR_INTRINSIC_WEAK", weight: -3 }, { id: "DSC-MABC_LOSS", weight: -3 }],
      highlight: [{ atlas_id: `${BR}.median.carpal_tunnel`, role: "lesion" }, { atlas_id: `${BR}.median`, role: "pathway" }, { atlas_id: `${BR}.anterior_interosseous`, role: "spared", when: fn("mus", { groups: ["thumb_flexion", "finger_flexion_median"], is: "normal", all: true }) }],
      camera: { focus: `${BR}.median.carpal_tunnel`, view: "anterior" },
      suggest: [{ pointer: "/sensory/regions/pain_temp/n.median_palmar_cutaneous", es: "Sensibilidad de la eminencia tenar: normal en el túnel carpiano.", en: "Thenar eminence sensation: normal in carpal tunnel syndrome." },
        { pointer: "/motor/groups/thumb_flexion", es: "FPL/FDP II–III (signo «OK»): descartan lesión proximal o interósea anterior.", en: "FPL/FDP II–III ('OK' sign): exclude proximal or anterior interosseous lesion." }] }),
  L("LOC-PN-021", "side", { any: [sign("SIGN.MEDIAN_HAND_PATTERN"), sign("SIGN.AIN_PATTERN")] },
    "Nervio mediano {s} proximal (codo/antebrazo: pronador, supracondíleo): afecta músculos del antebrazo y la rama cutánea palmar.",
    "{s} proximal median (elbow/forearm: pronator, supracondylar): involves forearm muscles and the palmar cutaneous branch.",
    { ...ARM_PN, prior: 0, ...nerve(`${BR}.median`, "N. mediano {s} proximal (codo/antebrazo)", "{s} proximal median nerve (elbow/forearm)", null),
      explains: [...MEDIAN_HAND, ...MEDIAN_FOREARM, "/sensory/regions/*/n.median_palmar_cutaneous/{S}"], contradicts: [],
      discriminators: [{ id: "DSC-PROXIMAL_MEDIAN_WEAK", weight: 1 }, { id: "DSC-PALMAR_CUTANEOUS_LOSS", weight: 1 }, { id: "DSC-MEDIAN_FOREARM_SPARED", weight: -1.5 },
        { id: "DSC-PALMAR_CUTANEOUS_SPARED", weight: -0.5 }, { id: "DSC-ULNAR_INTRINSIC_WEAK", weight: -3 }],
      highlight: [{ atlas_id: `${BR}.median`, role: "lesion" }], camera: { focus: `${BR}.median`, view: "anterior" } }),
  L("LOC-PN-022", "side", sign("SIGN.AIN_PATTERN"),
    "Variante interósea anterior {S_lado}: rama motora pura del nervio mediano {s} (FPL, FDP II–III, pronador cuadrado), sin déficit sensitivo.",
    "{S} anterior interosseous variant: purely motor branch of the {s} median nerve (FPL, FDP II–III, pronator quadratus), no sensory loss.",
    { ...ARM_PN, prior: -0.5, ...nerve(`${BR}.anterior_interosseous`, "N. interóseo anterior {s}", "{s} anterior interosseous nerve", "SYN.AIN_SYNDROME", "Síndrome del interóseo anterior", "Anterior interosseous syndrome"),
      explains: ["/motor/groups/thumb_flexion/{S}", "/motor/groups/finger_flexion_median/{S}"], contradicts: [],
      discriminators: [{ id: "DSC-MEDIAN_SENSORY_LOSS", weight: -3 }, { id: "DSC-APB_WEAK", weight: -2 }, { id: "DSC-PROXIMAL_MEDIAN_WEAK", weight: -2 }, { id: "DSC-AIN_PURE", weight: 1 }],
      highlight: [{ atlas_id: `${BR}.anterior_interosseous`, role: "lesion" }], camera: { focus: `${BR}.anterior_interosseous`, view: "anterior" } }),
  // ---- ulnar
  L("LOC-PN-030", "side", sign("SIGN.ULNAR_HAND_PATTERN"),
    "Patrón cubital {S_lado}: compatible con afectación del nervio cubital {s} en el codo (punto más frecuente: dato de frecuencia, no un hallazgo); FDP IV–V/FCU y la rama cutánea dorsal apoyan el codo.",
    "{S} ulnar pattern: {s} ulnar nerve at the elbow (most frequent site: frequency, not a finding); FDP IV–V/FCU and the dorsal cutaneous branch support the elbow.",
    { ...ARM_PN, prior: 1.5, ...nerve(`${BR}.ulnar.cubital_tunnel`, "N. cubital {s} en el codo", "{s} ulnar nerve at the elbow", "SYN.ULNAR_NEUROPATHY_ELBOW", "Afectación del nervio cubital en el codo", "Ulnar neuropathy at the elbow"),
      explains: [...ULNAR_HAND, "/motor/groups/finger_flexion_ulnar/{S}", "/motor/groups/wrist_flexion_ulnar/{S}", "/sensory/regions/*/n.ulnar_dorsal_cutaneous/{S}", "/sensory/positive/n.ulnar_dorsal_cutaneous/{S}"],
      contradicts: [],
      discriminators: [{ id: "DSC-DORSAL_ULNAR_SPARED", weight: -1 }, { id: "DSC-FDP45_FCU_SPARED", weight: -0.5 }, { id: "DSC-APB_WEAK", weight: -3 }, { id: "DSC-MABC_LOSS", weight: -3 }],
      highlight: [{ atlas_id: `${BR}.ulnar.cubital_tunnel`, role: "lesion" }, { atlas_id: `${BR}.ulnar`, role: "pathway" }], camera: { focus: `${BR}.ulnar.cubital_tunnel`, view: "anterior" },
      suggest: [{ pointer: "/sensory/regions/pain_temp/n.ulnar_dorsal_cutaneous", es: "Dorso cubital de la mano: indemne en Guyon.", en: "Dorsal ulnar hand: spared at Guyon's canal." },
        { pointer: "/sensory/regions/pain_temp/n.medial_antebrachial_cutaneous", es: "Cara medial del antebrazo: alterada en C8/tronco inferior, no en el cubital.", en: "Medial forearm: affected in C8/lower trunk, not ulnar." }] }),
  L("LOC-PN-031", "side", sign("SIGN.ULNAR_HAND_PATTERN"),
    "Nervio cubital {s} en la muñeca (canal de Guyon): respeta FDP IV–V, FCU y la rama cutánea dorsal.",
    "{s} ulnar nerve at the wrist (Guyon's canal): spares FDP IV–V, FCU and the dorsal cutaneous branch.",
    { ...ARM_PN, prior: 0, ...nerve(`${BR}.ulnar.guyon_canal`, "N. cubital {s} en la muñeca (canal de Guyon)", "{s} ulnar nerve at the wrist (Guyon's canal)", "SYN.ULNAR_NEUROPATHY_WRIST", "Afectación del nervio cubital en la muñeca", "Ulnar neuropathy at the wrist"),
      explains: ULNAR_HAND, contradicts: [],
      discriminators: [{ id: "DSC-FDP45_FCU_WEAK", weight: -3 }, { id: "DSC-DORSAL_ULNAR_LOSS", weight: -3 }, { id: "DSC-APB_WEAK", weight: -3 }, { id: "DSC-MABC_LOSS", weight: -3 },
        { id: "DSC-DORSAL_ULNAR_SPARED", weight: 0.5 }, { id: "DSC-FDP45_FCU_SPARED", weight: 0.5 }],
      highlight: [{ atlas_id: `${BR}.ulnar.guyon_canal`, role: "lesion" }, { atlas_id: `${BR}.ulnar`, role: "pathway" }], camera: { focus: `${BR}.ulnar.guyon_canal`, view: "anterior" } }),
  // ---- radial
  L("LOC-PN-040", "side", sign("SIGN.WRIST_DROP"),
    "Caída de muñeca {S_lado} con tríceps conservado: compatible con afectación del nervio radial {s} en el canal de torsión (húmero); el braquiorradial débil lo sitúa por encima del interóseo posterior.",
    "{S} wrist drop with spared triceps: {s} radial nerve at the spiral groove (humerus); weak brachioradialis places it above the posterior interosseous nerve.",
    { ...ARM_PN, prior: 1, ...nerve(`${BR}.radial.spiral_groove`, "N. radial {s} en el canal de torsión", "{s} radial nerve at the spiral groove", "SYN.RADIAL_NEUROPATHY_SPIRAL_GROOVE", "Afectación del nervio radial en el canal de torsión", "Radial neuropathy at the spiral groove"),
      explains: [...RADIAL_EXT, "/motor/groups/elbow_flexion_brachioradialis/{S}", "/sensory/regions/*/n.radial_superficial/{S}", "/sensory/positive/n.radial_superficial/{S}", "/reflexes/deep_tendon/brachioradialis/{S}", "/sensory/overall/*"],
      contradicts: [],
      discriminators: [{ id: "DSC-TRICEPS_WEAK", weight: -2 }, { id: "DSC-DELTOID_WEAK", weight: -3 }, { id: "DSC-C7_MEDIAN_WEAK", weight: -2 }, { id: "DSC-BRACHIORADIALIS_SPARED", weight: -2 }],
      highlight: [{ atlas_id: `${BR}.radial.spiral_groove`, role: "lesion" }, { atlas_id: `${BR}.radial`, role: "pathway" }, { atlas_id: `${BR}.posterior_interosseous`, role: "pathway", order: 1 }],
      camera: { focus: `${BR}.radial.spiral_groove`, view: "posterior" },
      suggest: [{ pointer: "/motor/groups/elbow_extension", es: "Tríceps: débil en lesión axilar/cordón posterior/C7.", en: "Triceps: weak in axillary/posterior cord/C7 lesions." }] }),
  L("LOC-PN-041", "side", { any: [sign("SIGN.FINGER_DROP_NO_WRIST_DROP"), sign("SIGN.WRIST_DROP")] },
    "Nervio interóseo posterior {s}: caída de dedos con extensión de muñeca en desviación radial conservada, braquiorradial y sensibilidad normales.",
    "{s} posterior interosseous nerve: finger drop with preserved radially-deviated wrist extension, normal brachioradialis and sensation.",
    { ...ARM_PN, prior: 0, ...nerve(`${BR}.posterior_interosseous`, "N. interóseo posterior {s}", "{s} posterior interosseous nerve", "SYN.PIN_SYNDROME", "Síndrome del interóseo posterior", "Posterior interosseous syndrome"),
      explains: RADIAL_EXT, contradicts: [],
      discriminators: [{ id: "DSC-SUPERFICIAL_RADIAL_LOSS", weight: -3 }, { id: "DSC-BRACHIORADIALIS_WEAK", weight: -3 }, { id: "DSC-WRIST_DROP_TRUE", weight: -1.5 }, { id: "DSC-TRICEPS_WEAK", weight: -3 },
        { id: "DSC-SUPERFICIAL_RADIAL_SPARED", weight: 0.5 }],
      highlight: [{ atlas_id: `${BR}.posterior_interosseous`, role: "lesion" }], camera: { focus: `${BR}.posterior_interosseous`, view: "posterior" } }),
  // ---- conus vs cauda (lesion is midline; laterality of cauda = more affected side)
  L("LOC-SC-003", "none", { all: [fn("saddle"), { any: [fn("sphincter"), fn("weakIn", { side: "L", limb: "leg", definite: false }), fn("weakIn", { side: "R", limb: "leg", definite: false })] }] },
    "Silla de montar + esfínteres/piernas: cono medular (S2–Co1); simétrico, esfínter precoz, rotulianos conservados; signos de primera motoneurona solo si hay afectación del epicono.",
    "Saddle + sphincter/leg findings: conus medullaris (S2–Co1); symmetric, early sphincter, knee jerks kept; upper motor neuron signs only if the epiconus is involved.",
    { level: "spinal_cord", sublevel: "conus", span: { from: "S2", to: "Co1" }, lesionSide: "midline", prior: 0, lesion_pattern: "focal", layers: ["spinal_cord"],
      structure: { atlas_id: "sc.conus", es: "Cono medular (S2–Co1)", en: "Conus medullaris (S2–Co1)" },
      syndrome: { code: "SYN.CONUS_MEDULLARIS", es: "Síndrome del cono medular", en: "Conus medullaris syndrome" }, territory: null,
      explains: [...SACRAL, "/sensory/overall/*", "/reflexes/deep_tendon/achilles/*", "/reflexes/plantar/*", "/reflexes/clonus/**",
        ...["ankle_plantarflexion", "knee_flexion", "hip_extension"].map((g) => `/motor/groups/${g}/*`), "/sensory/regions/*/S1/*", "/gait/*"],
      contradicts: [],
      discriminators: [{ id: "DSC-LEGS_SYMMETRIC", weight: 1 }, { id: "DSC-EXTENSOR_PLANTAR", weight: 1 }, { id: "DSC-PATELLAR_KEPT_ACHILLES_LOST", weight: 0.5 }, { id: "DSC-SPHINCTER", weight: 0.5 },
        { id: "DSC-LEGS_ASYMMETRIC", weight: -1.5 }, { id: "DSC-PATELLAR_REDUCED", weight: -1.5 }, { id: "DSC-POLYRADICULAR", weight: -1 }],
      // registry 0.4.0: Onuf nucleus + sacral parasympathetic (S2–S4) when sphincter function is impaired.
      highlight: [{ atlas_id: "sc.conus", role: "lesion" }, ...["s2", "s3", "s4"].flatMap((lv) => ["l", "r"].flatMap((x) => [
        { atlas_id: `sc.${lv}.${x}.onuf`, role: "lesion" as const, when: fn("sphincter") }, { atlas_id: `sc.${lv}.${x}.sacral_parasympathetic`, role: "lesion" as const, when: fn("sphincter") }]))],
      camera: { focus: "sc.conus", view: "posterior" } }),
  L("LOC-CE-001", "side", { all: [{ any: [fn("saddle"), fn("sphincter")] },
      { any: [fn("polyradicular"), fn("weakIn", { limb: "leg", definite: false }), fn("dtrIs", { reflexes: ["patellar", "achilles"], is: "reduced" })] }, fn("moreAffected")] },
    "Debilidad de segunda motoneurona polirradicular y asimétrica (predominio {S}) con silla de montar/esfínteres: cola de caballo (raíces L2–S5 bajo el cono).",
    "Asymmetric polyradicular LMN weakness ({S} predominant) with saddle/sphincter involvement: cauda equina (L2–S5 roots below the conus).",
    { level: "root", sublevel: "cauda_equina", span: { from: "L2", to: "S5" }, lesionSide: "midline", prior: 0.5, lesion_pattern: "polyradicular", layers: ["peripheral_nerves", "spinal_cord"],
      structure: { atlas_id: "pns.m.cauda_equina", es: "Cola de caballo", en: "Cauda equina" },
      syndrome: { code: "SYN.CAUDA_EQUINA", es: "Síndrome de cola de caballo", en: "Cauda equina syndrome" }, territory: null,
      explains: [...SACRAL, "/sensory/**", ...LEG_MOTOR_EXPL, ...["patellar", "adductor", "medial_hamstring", "tibialis_posterior", "achilles"].map((r) => `/reflexes/deep_tendon/${r}/*`), "/gait/**"],
      contradicts: [],
      discriminators: [{ id: "DSC-LEGS_ASYMMETRIC", weight: 1 }, { id: "DSC-PATELLAR_REDUCED", weight: 1 }, { id: "DSC-POLYRADICULAR", weight: 0.5 },
        { id: "DSC-EXTENSOR_PLANTAR", weight: -3 }, { id: "DSC-LEGS_SYMMETRIC", weight: -0.5 }],
      highlight: [{ atlas_id: "pns.m.cauda_equina", role: "lesion" }, { atlas_id: "pns.cauda_equina.l.group", role: "lesion" }, { atlas_id: "pns.cauda_equina.r.group", role: "lesion" }, { atlas_id: "sc.conus", role: "spared",
        when: { not: fn("anyVal", { pointers: ["/reflexes/plantar/L/response", "/reflexes/plantar/R/response"], in: ["extensor"] }) } }],
      camera: { focus: "pns.m.cauda_equina", view: "posterior" },
      suggest: [{ pointer: "/sphincters/anal_tone", es: "Tono anal y residuo posmiccional: urgencia quirúrgica si alterados.", en: "Anal tone and post-void residual: surgical emergency if abnormal." }] }),
];
