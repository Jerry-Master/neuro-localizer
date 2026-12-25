// Ruleset 0.2.1 — upper-limb mononeuropathies and conus vs cauda (VP round 3). All `pending` MedBot review.
// Priors are log-odds frequency weights (⚑ order of magnitude). Site IDs (registry 0.4.2, schematic/unmeshed):
// the viewer highlights the parent nerve.
import { MUSCLES } from "./data/muscles.ts";
import { fn, sign, type Cond, type DeriveRule, type LocRule } from "./dsl.ts";
import { PN } from "./families/pn.ts";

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
    { all: [fn("sensIs", { regions: ["n.ulnar"], is: "abnormal" }), fn("sensIs", { regions: ["n.median"], is: "normal" })] },
    // 0.7.0 MedBot batch-03 P0 #9 (pending): interossei weak + ulnar sensory loss (or FDP IV–V/FCU weak) without median
    // involvement is an ulnar pattern even when the median comparators were not examined.
    { all: [fn("mus", { group: "finger_abduction", is: "weak" }), { any: [fn("sensIs", { regions: ["n.ulnar"], is: "abnormal" }), fn("mus", { groups: ["finger_flexion_ulnar", "wrist_flexion_ulnar"], is: "weak" })] },
      { not: fn("sensIs", { regions: ["n.median"], is: "abnormal" }) }, { not: fn("mus", { group: "thumb_abduction", is: "weak" }) }] }] }] },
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
const L = (id: string, forEach: "side" | "none", when: Cond, es: string, en: string, hyp: Hyp, variants?: LocRule["variants"]): LocRule =>
  ({ id, stage: "localize", forEach, validation: "pending", review: REV, when, text: { es, en }, hyp, ...(variants ? { variants } : {}) });
const nerve = (atlas: string, es: string, en: string, code: string | null, cEs = "", cEn = "") =>
  ({ structure: { atlas_id: atlas, es, en }, syndrome: code ? { code, es: cEs, en: cEn } : null, territory: null });
const BR = "pns.brachial.{s}";
const ARM_PN = { level: "peripheral_nerve", lesionSide: "ipsi" as const, lesion_pattern: "focal", layers: ["peripheral_nerves"] };
const MEDIAN_HAND = ["/motor/groups/thumb_abduction/{S}", "/sensory/regions/*/n.median/{S}", "/sensory/positive/n.median/{S}", "/sensory/overall/*"];
const MEDIAN_FOREARM = ["thumb_flexion", "finger_flexion_median", "forearm_pronation", "wrist_flexion"].map((g) => `/motor/groups/${g}/{S}`);
const ULNAR_HAND = ["/motor/groups/finger_abduction/{S}", "/sensory/regions/*/n.ulnar/{S}", "/sensory/positive/n.ulnar/{S}", "/sensory/overall/*"];
const RADIAL_EXT = ["wrist_extension", "finger_extension", "thumb_extension", "forearm_supination"].map((g) => `/motor/groups/${g}/{S}`);
const LEG_MOTOR_EXPL = MUSCLES.filter((m) => m.limb === "leg").flatMap((m) => ["groups", "atrophy", "fasciculations"].map((k) => `/motor/${k}/${m.id}/*`));
const SACRAL = ["/sensory/patterns/saddle", "/sensory/regions/*/S2/*", "/sensory/regions/*/S3/*", "/sensory/regions/*/S4/*", "/sensory/regions/*/S5/*", "/sphincters/*", "/reflexes/superficial/**"];

export const PNS_RULES: LocRule[] = [
  // ---- median, ulnar, radial: generated from the PN family table (families/pn.ts)
  ...["LOC-PN-020", "LOC-PN-021", "LOC-PN-022", "LOC-PN-030", "LOC-PN-031", "LOC-PN-040", "LOC-PN-041"].map(PN),
  // 0.23.0: foot drop with the sensory loss written by body area and only one peroneal muscle recorded as weak: the peroneal nerve and the
  // L5 root give the same picture until inversion and hip abduction are examined (evidence/rules/LOC-PN-014.json). One hypothesis, both names.
  L("LOC-PN-014", "side", { all: [fn("weakIn", { groups: ["ankle_dorsiflexion", "hallux_extension", "ankle_eversion"] }), { not: fn("weakIn", { groups: ["ankle_dorsiflexion", "hallux_extension", "ankle_eversion"], min: 2 }) },
      fn("abn", { items: ["foot", "leg"].map((a) => ({ g: `/sensory/areas/*/${a}/{S}` })) }),
      { not: { any: [sign("SIGN.UMN_PATTERN"), fn("weakIn", { side: "S", limb: "arm", definite: false }), fn("weakIn", { side: "O", limb: "leg", definite: false }),
        fn("weakIn", { groups: ["ankle_plantarflexion", "hip_flexion", "hip_adduction", "knee_extension"], definite: false }), fn("abn", { items: ["thigh", "leg", "foot"].map((a) => ({ g: `/sensory/areas/*/${a}/{O}` })) })] } }] },
    "Pie caído {S_lado} con hipoestesia en la pierna o el pie: nervio peroneo común o raíz L5 {s_f}. La inversión del pie y la abducción de la cadera los separan: débiles en la raíz, normales en el nervio.",
    "{S} foot drop with sensory loss in the leg or foot: {s} common peroneal nerve or L5 root. Foot inversion and hip abduction separate them: weak in the root, normal in the nerve.",
    { level: "pns_unspecified", lesionSide: "ipsi", prior: 1, cap: 0.6, approximate: true, lesion_pattern: "focal",
      structure: { atlas_id: "pns.lumbosacral.{s}.common_peroneal", es: "Nervio peroneo común o raíz L5 (lado {s})", en: "{s} common peroneal nerve or L5 root" }, syndrome: null, territory: null,
      explains: [...["ankle_dorsiflexion", "hallux_extension", "ankle_eversion", "ankle_inversion", "hip_abduction"].map((g) => `/motor/groups/${g}/{S}`), "/sensory/areas/*/leg/{S}", "/sensory/areas/*/foot/{S}", "/gait/pattern", "/gait/heel_walk/{S}",
        "/signs/maneuvers/lasegue/{S}", "/signs/pain/radicular/{S}"],
      contradicts: [{ when: fn("dtrIs", { side: "S", reflexes: ["patellar", "achilles"], is: "reduced" }), kind: "soft" }],
      highlight: [{ atlas_id: "pns.lumbosacral.{s}.common_peroneal", role: "candidate" }, { atlas_id: "pns.lumbosacral.{s}.root_l5", role: "candidate" }],
      camera: { focus: "pns.lumbosacral.{s}.common_peroneal", view: "lateral_{s}" }, layers: ["peripheral_nerves"],
      suggest: [{ pointer: "/motor/groups/ankle_inversion", es: "Inversión del pie: débil en la raíz L5, normal en el nervio peroneo.", en: "Foot inversion: weak in the L5 root, normal in the peroneal nerve." },
        { pointer: "/motor/groups/hip_abduction", es: "Abducción de la cadera: débil en la raíz L5, normal en el nervio peroneo.", en: "Hip abduction: weak in the L5 root, normal in the peroneal nerve." }] }),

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
      discriminators: [{ id: "DSC-LEGS_SYMMETRIC", weight: 1 }, { id: "DSC-EXTENSOR_PLANTAR", weight: 1 }, { id: "DSC-PATELLAR_KEPT_ACHILLES_LOST", weight: 0.5 }, 
        { id: "DSC-LEGS_ASYMMETRIC", weight: -1.5 }, { id: "DSC-PATELLAR_REDUCED", weight: -1.5 }, { id: "DSC-POLYRADICULAR", weight: -1 },
        { id: "DSC-SACRAL_SPARING", weight: -2 }], // ALG-F-08: the conus holds the sacral segments themselves
      // registry 0.4.0: Onuf nucleus + sacral parasympathetic (S2–S4) when sphincter function is impaired.
      highlight: [{ atlas_id: "sc.conus", role: "lesion" }, ...["s2", "s3", "s4"].flatMap((lv) => ["l", "r"].flatMap((x) => [
        { atlas_id: `sc.${lv}.${x}.onuf`, role: "lesion" as const, when: fn("sphincter") }, { atlas_id: `sc.${lv}.${x}.sacral_parasympathetic`, role: "lesion" as const, when: fn("sphincter") }]))],
      camera: { focus: "sc.conus", view: "posterior" } }),
  L("LOC-CE-001", "side", { all: [{ any: [fn("saddle"), fn("sphincter")] },
      { any: [fn("polyradicular"), ...(["L", "R"] as const).flatMap((side) => [fn("weakIn", { side, limb: "leg", definite: false }), fn("dtrIs", { side, reflexes: ["patellar", "achilles"], is: "reduced" })])] }, fn("moreAffected")] },
    "Debilidad de las piernas de tipo segunda motoneurona (a menudo asimétrica, predominio {S}) con silla de montar/esfínteres: cola de caballo (raíces L2–S5 bajo el cono).",
    "Lower motor neuron leg weakness (often asymmetric, {S} predominant) with saddle/sphincter involvement: cauda equina (L2–S5 roots below the conus).",
    { level: "root", sublevel: "cauda_equina", span: { from: "L2", to: "S5" }, lesionSide: "midline", prior: 0.5, lesion_pattern: "polyradicular", layers: ["peripheral_nerves", "spinal_cord"],
      structure: { atlas_id: "pns.m.cauda_equina", es: "Cola de caballo", en: "Cauda equina" },
      syndrome: { code: "SYN.CAUDA_EQUINA", es: "Síndrome de cola de caballo", en: "Cauda equina syndrome" }, territory: null,
      // ALG-B-04: leg hypotonia is a lower motor neuron sign the cauda produces (spastic tone is an incompatible finding below).
      explains: [...SACRAL, "/sensory/**", ...LEG_MOTOR_EXPL, "/motor/tone/lower_limb/*", ...["patellar", "adductor", "medial_hamstring", "tibialis_posterior", "achilles"].map((r) => `/reflexes/deep_tendon/${r}/*`), "/gait/**"],
      // ALG-B-07: roots carry no upper motor neuron signs. Any pyramidal sign (extensor plantar, spasticity, sustained clonus,
      // brisk asymmetric reflexes, Hoffmann) is a finding the cauda cannot produce, one penalty per finding; a multifocal
      // partner (cord) may explain it (Blumenfeld 3e p. 246: cauda equina = lower motor neuron signs).
      contradicts: [{ when: fn("pyramidalSolid"), kind: "incompatible" }, // 0.18.0 (ALG-F-19): brisk leg reflexes are no root sign either
        ...(["L", "R"] as const).map((side) => ({ when: fn("dtrIs", { side, reflexes: ["patellar", "achilles"], is: "brisk" }), kind: "incompatible" as const }))],
      // 0.7.0 MedBot batch-03 P0 #6 (pending): a thoracic sensory level cannot come from the cauda equina (spinal shock).
      // ALG-B-03: roots carry every modality: pain/temperature loss with touch spared is a cord sign. (Vibration spared is
      // not: saddle loss is pinprick and touch, and ankle vibration is often normal in a cauda lesion.)
      discriminators: [{ id: "DSC-THORACIC_LEVEL", weight: -4 }, { id: "DSC-LEGS_ASYMMETRIC", weight: 1 }, { id: "DSC-PATELLAR_REDUCED", weight: 1 }, { id: "DSC-POLYRADICULAR", weight: 0.5 },
        { id: "DSC-LEGS_SYMMETRIC", weight: -0.5 }, { id: "DSC-DISSOCIATED_SENSORY", weight: -3 },
        // ALG-F-08: the most caudal roots lie centrally in the cauda (Blumenfeld 3e p. 318) and a central disc takes them first (p. 348);
        // leg loss with S3–S5 spared fits an intramedullary lesion (p. 292). A lateral or incomplete (CES-I) cauda lesion spares them: 0.14.1 −0.5 (was −2; MedBot PR #29 I-8/B-1 (c)), not incompatible.
        { id: "DSC-SACRAL_SPARING", weight: -0.5 }],
      highlight: [{ atlas_id: "pns.m.cauda_equina", role: "lesion" }, { atlas_id: "pns.cauda_equina.l.group", role: "lesion" }, { atlas_id: "pns.cauda_equina.r.group", role: "lesion" }, { atlas_id: "sc.conus", role: "spared",
        when: { not: fn("anyVal", { pointers: ["/reflexes/plantar/L/response", "/reflexes/plantar/R/response"], in: ["extensor"] }) } }],
      camera: { focus: "pns.m.cauda_equina", view: "posterior" },
      suggest: [{ pointer: "/sphincters/anal_tone", es: "Tono anal y residuo posmiccional: urgencia quirúrgica si alterados.", en: "Anal tone and post-void residual: surgical emergency if abnormal." }] },
    // 0.13.0 (ALG-B-03): a central marker the cauda cannot produce (thoracic level, pain/temperature loss with touch spared, pyramidal
    // sign) leaves at most an approximate cauda: without a cord rule that fires, it would otherwise reach 0.95 for lack of a rival.
    [{ when: fn("centralMarker"), set: { cap: 0.5, approximate: true } },
     // 0.18.0 (ALG-F-19): bladder alone, with no sacral sign and no lower motor neuron sign in the legs, is only a suspicion.
     { when: { not: { any: [fn("saddle"), fn("sphincter", { of: "sacral" }), fn("polyradicular"), ...(["L", "R"] as const).map((side) => fn("dtrIs", { side, reflexes: ["patellar", "achilles"], is: "reduced" })), fn("abn", { items: [{ g: "/motor/atrophy/**" }, { g: "/motor/fasciculations/**" }] })] } }, set: { cap: 0.5, approximate: true } },
     // D-0.13.1 (N15): pain/temperature loss with touch normal (vibration/position may be unexamined) is not the typical root pattern: at most
     // an approximate cauda 0.6. Saddle loss is excluded (an incomplete cauda with pinprick-only saddle loss stays the cauda).
     { when: fn("dissocPT"), set: { cap: 0.6, approximate: true } }]),
];
