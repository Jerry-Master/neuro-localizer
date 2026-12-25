// 0.18.0 — central sensory distributions (ALG-F-15) and classic syndromes that had no rule of their own. Sources: evidence/rules/<ID>.json.
// The form records a deficit by body area (/sensory/areas): that says WHERE, not which root. The shapes below (predicate `sensShape`)
// read areas, face (V) and hemibody patterns; a deficit recorded ONLY by dermatome or nerve never fires them.
import { fn, sign, HEMI_SENSORY, type Cond, type LocRule } from "./dsl.ts";

const REV = "0.18.0 (pending human clinical review)";
type Hyp = LocRule["hyp"];
const L = (id: string, forEach: "side" | "none", when: Cond, es: string, en: string, hyp: Hyp, variants?: LocRule["variants"]): LocRule =>
  ({ id, stage: "localize", forEach, validation: "pending", review: REV, when, text: { es, en }, hyp, ...(variants ? { variants } : {}) });
const abn = (...g: string[]): Cond => fn("abn", { items: g.map((x) => ({ g: x })) });
const NO = (...c: Cond[]): Cond[] => c.map((x) => ({ not: x }));
const APHASIA = sign("SIGN.APHASIA", "any"), NEGLECT = sign("SIGN.NEGLECT", "any"), UMN_ANY = sign("SIGN.UMN_PATTERN", "any");
const weak = (side: "S" | "O", limb?: "arm" | "leg"): Cond => fn("weakIn", { side, ...(limb ? { limb } : {}), definite: false });
const MOTOR = ["/motor/groups/*/{S}", "/motor/tone/*/{S}", "/reflexes/**/{S}", "/cranial_nerves/VII/lower_face/{S}", "/cranial_nerves/XII/deviation", "/speech/*", "/coordination/*/{S}", "/gait/*"];
const CORTICAL_SENS = ["/sensory/cortical/*/{S}", "/sensory/extinction/{S}"];
const LOWER_FACE: Cond = { all: [{ val: "/cranial_nerves/VII/lower_face/{S}", in: ["weak"] }, { not: { val: "/cranial_nerves/VII/forehead/{S}", in: ["weak"] } }, { not: { val: "/cranial_nerves/VII/eye_closure/{S}", in: ["weak"] } }] };
const XI_WEAK = ["0", "1", "2", "2+", "3-", "3", "3+", "4-", "4", "4+", "5-"];
const PALSY = (n: 3 | 4 | 6): Cond => ({ val: `/cranial_nerves/eom/cn${n}_palsy/{S}`, in: ["partial", "complete", "present"] });
/** Vibration or position impaired on the side opposite the weakness: a crossed picture, not the medial medulla. */
const DC_OTHER: Cond = abn(...["vibration", "proprioception"].flatMap((m) => [`/sensory/regions/${m}/*/{O}`, `/sensory/areas/${m}/*/{O}`]));
const ORBIT = ["/cranial_nerves/eom/cn3_palsy/{S}", "/cranial_nerves/eom/cn4_palsy/{S}", "/cranial_nerves/eom/cn6_palsy/{S}", "/cranial_nerves/eom/diplopia", "/cranial_nerves/eyelids/ptosis/{S}", "/cranial_nerves/pupils/**", "/cranial_nerves/V/sensation/*/V1/{S}", "/cranial_nerves/V/corneal_reflex/{S}"];
/** Optic nerve of the SAME side: a relative afferent defect or a monocular field loss of the other eye does not count. */
const II: Cond = fn("abn", { items: [{ g: "/cranial_nerves/II/acuity/{S}" }, { g: "/cranial_nerves/II/fundus/{S}" }, { g: "/cranial_nerves/II/rapd", v: ["{S}"] }, { g: "/cranial_nerves/II/visual_fields", obj: { eye: "{S}", pattern: "monocular_loss" } }, { g: "/cranial_nerves/II/visual_fields", obj: { eye: "{S}", pattern: "central_scotoma" } }, { g: "/cranial_nerves/II/visual_fields", obj: { eye: "{S}", pattern: "altitudinal_superior" } }, { g: "/cranial_nerves/II/visual_fields", obj: { eye: "{S}", pattern: "altitudinal_inferior" } }, { g: "/cranial_nerves/II/visual_fields", obj: { eye: "{S}", pattern: "constricted" } }, { g: "/signs/cn/red_desaturation/{S}" }] });
const II_EXPL = ["/cranial_nerves/II/acuity/{S}", "/cranial_nerves/II/acuity_measured/{S}", "/cranial_nerves/II/rapd#{S}", "/cranial_nerves/II/fundus/{S}", "/cranial_nerves/II/visual_fields#{S}", "/signs/cn/red_desaturation/{S}"];
const V2: Cond = abn("/cranial_nerves/V/sensation/*/V2/{S}");
const V12: Cond = abn("/cranial_nerves/V/sensation/*/V1/{S}", "/cranial_nerves/V/sensation/*/V2/{S}", "/cranial_nerves/V/corneal_reflex/{S}");

export const CENTRAL_RULES: LocRule[] = [
  L("LOC-CTX-013", "side", { all: [fn("sensShape", { shape: "face_arm" }), ...NO(APHASIA, NEGLECT, weak("S", "leg"), weak("O"))] },
    "Hipoestesia de cara y brazo {S_f} que respeta la pierna: convexidad de la corteza sensitivomotora {s} (territorio de la cerebral media); la zona de la pierna está en la cara medial. Una alteración de la grafestesia o la estereognosia lo apoya; sin ella, el tálamo y la cápsula siguen siendo posibles.",
    "{S} face and arm sensory loss sparing the leg: convexity of the {s} sensorimotor cortex (middle cerebral territory); the leg area lies on the medial surface. Impaired graphesthesia or stereognosis supports it; without it, thalamus and capsule remain possible.",
    { level: "cortex", lesionSide: "contra", prior: 0.3, cap: 0.65, approximate: true, lesion_pattern: "focal",
      structure: { atlas_id: "ctx.{s}.postcentral", es: "Corteza sensitivomotora {s_f} (convexidad: cara y brazo)", en: "{s} sensorimotor cortex (convexity: face and arm)" },
      syndrome: { code: "SYN.FACIOBRACHIAL_CORTICAL", es: "Síndrome faciobraquial cortical", en: "Cortical faciobrachial syndrome" },
      territory: { atlas_id: "terr.mca.{s}.superior_division", es: "ACM {s_f}, división superior — territorio vascular compatible con el patrón (no implica etiología)", en: "{s} MCA, superior division — vascular territory compatible with the pattern (does not imply etiology)" },
      explains: [...HEMI_SENSORY, ...MOTOR], contradicts: [{ when: sign("SIGN.HORNER", "any"), kind: "incompatible" }], discriminators: [{ id: "DSC-CORTICAL_SENSORY", weight: 1 }],
      highlight: [{ atlas_id: "ctx.{s}.postcentral.face", role: "lesion" }, { atlas_id: "ctx.{s}.postcentral.hand", role: "lesion" }, { atlas_id: "ctx.{s}.precentral.hand", role: "lesion", when: weak("S", "arm") }, { atlas_id: "sub.{s}.vpl", role: "candidate" }, { atlas_id: "terr.mca.{s}.superior_division", role: "territory" }],
      camera: { focus: "ctx.{s}.postcentral", view: "lateral_{s}" }, layers: ["cortex", "vessels"],
      suggest: [{ pointer: "/sensory/cortical", es: "Grafestesia y estereognosia: alteradas con tacto conservado apoyan la corteza.", en: "Graphesthesia and stereognosis: impaired with preserved touch support the cortex." }] },
    [{ when: abn(...CORTICAL_SENS), set: { cap: 0.9, approximate: false } }]),

  L("LOC-SUB-008", "side", { all: [fn("sensShape", { shape: "cheiro_oral" }), ...NO(APHASIA, NEGLECT, weak("S"), weak("O"))] },
    "Hipoestesia alrededor de la boca y en la mano del mismo lado ({S_f}), sin el resto del brazo ni la pierna: distribución queiro-oral, donde cara y mano van juntas: tálamo ventral posterior {s} lo más frecuente, y también tegmento de la protuberancia, corona radiada o corteza poscentral.",
    "{S} sensory loss around the mouth and in the hand, sparing the rest of the arm and the leg: cheiro-oral distribution, where face and hand run together: most often the {s} ventral posterior thalamus, also pontine tegmentum, corona radiata or postcentral cortex.",
    { level: "subcortical", lesionSide: "contra", prior: 0.3, cap: 0.6, approximate: true, lesion_pattern: "focal",
      structure: { atlas_id: "sub.{s}.vpm", es: "Tálamo ventral posterior {s} (también protuberancia, corona radiada o corteza poscentral)", en: "{s} ventral posterior thalamus (also pons, corona radiata or postcentral cortex)" },
      syndrome: { code: "SYN.CHEIRO_ORAL", es: "Síndrome queiro-oral", en: "Cheiro-oral syndrome" }, territory: null,
      explains: HEMI_SENSORY, contradicts: [], discriminators: [{ id: "DSC-CORTICAL_SENSORY", weight: -1 }],
      highlight: [{ atlas_id: "sub.{s}.vpm", role: "lesion" }, { atlas_id: "sub.{s}.vpl", role: "lesion" }, { atlas_id: "bs.pons.{s}.medial_lemniscus", role: "candidate" }, { atlas_id: "ctx.{s}.postcentral.hand", role: "candidate" }],
      camera: { focus: "sub.{s}.vpm", view: "lateral_{s}" }, layers: ["cortex", "brainstem"],
      suggest: [{ pointer: "/sensory/cortical", es: "Grafestesia y estereognosia: si fallan, pensar en la corteza.", en: "Graphesthesia and stereognosis: if impaired, think of the cortex." }] }),

  L("LOC-CTX-014", "side", { all: [fn("sensShape", { shape: "leg" }), abn(...CORTICAL_SENS), ...NO(sign("SIGN.HEMIPARESIS_LEG_GT_ARM"), sign("SIGN.MONOPARESIS_LEG"))] },
    "Hipoestesia limitada a la pierna {S_f} con alteración de la sensibilidad cortical: lóbulo paracentral {s} (territorio de la cerebral anterior). Sin ese dato cortical, una hipoestesia de la pierna es casi siempre de nervio o raíz.",
    "Sensory loss limited to the {S} leg with impaired cortical sensation: {s} paracentral lobule (anterior cerebral territory). Without that cortical sign, leg sensory loss is almost always nerve or root.",
    { level: "cortex", lesionSide: "contra", prior: 0.3, cap: 0.7, lesion_pattern: "focal",
      structure: { atlas_id: "ctx.{s}.paracentral", es: "Corteza paracentral {s_f} (zona de la pierna)", en: "{s} paracentral cortex (leg area)" },
      syndrome: null, territory: { atlas_id: "terr.aca.{s}.main", es: "ACA {s_f} — territorio vascular compatible con el patrón (no implica etiología)", en: "{s} ACA — vascular territory compatible with the pattern (does not imply etiology)" },
      never: ["/reflexes/frontal_release/grasp/{O}"],
      explains: [...HEMI_SENSORY, "/reflexes/**/{S}", "/reflexes/frontal_release/**", "/gait/*"], contradicts: [], discriminators: [{ id: "DSC-FRONTAL_RELEASE", weight: 0.5 }],
      highlight: [{ atlas_id: "ctx.{s}.paracentral", role: "lesion" }, { atlas_id: "ctx.{s}.postcentral.leg", role: "lesion" }, { atlas_id: "terr.aca.{s}.main", role: "territory" }],
      camera: { focus: "ctx.{s}.paracentral", view: "medial_{s}" }, layers: ["cortex", "vessels"] }),

  L("LOC-CTX-015", "side", { all: [fn("sensShape", { shape: "hand" }), abn(...CORTICAL_SENS), ...NO(APHASIA, NEGLECT, weak("S", "leg"), weak("O"))] },
    "Mano {S_f} torpe o hipoestésica con alteración de la grafestesia o la estereognosia: zona de la mano de la corteza sensitivomotora {s}. Puede imitar una lesión del nervio cubital, del mediano o de la raíz C8.",
    "{S} clumsy or numb hand with impaired graphesthesia or stereognosis: hand area of the {s} sensorimotor cortex. It can mimic an ulnar, median or C8 root lesion.",
    { level: "cortex", lesionSide: "contra", prior: 0.3, cap: 0.75, lesion_pattern: "focal",
      structure: { atlas_id: "ctx.{s}.postcentral", es: "Corteza sensitivomotora {s_f} (zona de la mano)", en: "{s} sensorimotor cortex (hand area)" },
      syndrome: { code: "SYN.CORTICAL_HAND", es: "Mano cortical (patrón pseudorradicular)", en: "Cortical hand (pseudoradicular pattern)" }, territory: null,
      explains: [...HEMI_SENSORY, "/motor/groups/*/{S}", "/coordination/*/{S}", "/reflexes/**/{S}"], contradicts: [{ when: abn("/motor/atrophy/*/{S}", "/motor/fasciculations/*/{S}"), kind: "incompatible" }],
      highlight: [{ atlas_id: "ctx.{s}.postcentral.hand", role: "lesion" }, { atlas_id: "ctx.{s}.precentral.hand", role: "candidate" }],
      camera: { focus: "ctx.{s}.postcentral", view: "lateral_{s}" }, layers: ["cortex"],
      suggest: [{ pointer: "/reflexes/deep_tendon/triceps/{S}", es: "Reflejo tricipital y fuerza por nervios: disminuidos orientan a raíz o nervio.", en: "Triceps reflex and strength by nerve: if reduced, point to root or nerve." }] }),

  L("LOC-SC-012", "none", { all: [fn("sensShape", { shape: "both_hands" }), ...NO(APHASIA, NEGLECT, abn("/cranial_nerves/**"), abn("/sensory/regions/*/n.median/*", "/sensory/regions/*/n.ulnar/*"))] },
    "Manos torpes e hipoestésicas en los dos lados con pérdida de la posición, la vibración o el reconocimiento de objetos: cordones posteriores de la médula cervical, a menudo alta (C3–C5), aunque la fuerza sea normal. Si solo afecta a los dedos del mediano, pensar antes en un túnel carpiano bilateral.",
    "Clumsy, numb hands on both sides with loss of position, vibration or object recognition: posterior columns of the cervical cord, often high (C3–C5), even with normal strength. If only median digits are affected, think first of bilateral carpal tunnel.",
    { level: "spinal_cord", lesionSide: "bilateral", span: { from: "C3", to: "C5" }, prior: 0.3, cap: 0.6, approximate: true, lesion_pattern: "posterior_cord",
      structure: { atlas_id: "sc.{from}.m.cord", es: "Médula cervical (cordones posteriores, a menudo C3–C5)", en: "Cervical cord (posterior columns, often C3–C5)" },
      syndrome: { code: "SYN.NUMB_CLUMSY_HANDS", es: "Síndrome de las manos torpes y entumecidas", en: "Numb clumsy hands syndrome" }, territory: null,
      explains: ["/sensory/**", "/coordination/**", "/reflexes/**", "/motor/**", "/gait/**"], contradicts: [], discriminators: [{ id: "DSC-ROMBERG", weight: 0.5 }],
      highlight: (["l", "r"] as const).flatMap((x) => [{ atlas_id: `sc.{from}.${x}.fasciculus_cuneatus`, role: "lesion" as const }]),
      camera: { focus: "sc.{from}.m.cord", view: "posterior" }, layers: ["spinal_cord"],
      suggest: [{ pointer: "/reflexes/pyramidal_signs/hoffmann", es: "Hoffmann, reflejos de las piernas y plantares: apoyan la mielopatía.", en: "Hoffmann, leg reflexes and plantars: support myelopathy." }] }),

  L("LOC-BS-036", "none", { all: [fn("sensShape", { shape: "perioral" }), ...NO(APHASIA)] },
    "Hipoestesia alrededor de la boca en los dos lados: puede venir de la línea media de la protuberancia o del núcleo sensitivo del trigémino. Sin otros signos de tronco no localiza con seguridad.",
    "Sensory loss around the mouth on both sides: it can come from the midline pons or the trigeminal sensory nucleus. Without other brainstem signs it does not localize reliably.",
    { level: "brainstem", sublevel: "pons", lesionSide: "midline", prior: -0.3, cap: 0.45, approximate: true, lesion_pattern: "focal",
      structure: { atlas_id: "bs.pons.m.gross", es: "Tegmento de la protuberancia (línea media) o núcleo sensitivo del trigémino", en: "Pontine tegmentum (midline) or trigeminal sensory nucleus" },
      syndrome: null, territory: null, explains: ["/sensory/areas/*/perioral/*", "/sensory/areas/*/hand/*", "/sensory/areas/*/fingers/*", "/cranial_nerves/V/sensation/**", "/sensory/overall/*"], contradicts: [],
      highlight: [{ atlas_id: "bs.pons.l.trigeminal_principal_sensory_nucleus", role: "candidate" }, { atlas_id: "bs.pons.r.trigeminal_principal_sensory_nucleus", role: "candidate" }],
      camera: { focus: "bs.pons.m.gross", view: "anterior" }, layers: ["brainstem"],
      suggest: [{ pointer: "/cranial_nerves/eom", es: "Movimientos oculares, coordinación y fuerza: un signo de tronco acompañante cambia la certeza.", en: "Eye movements, coordination and strength: an accompanying brainstem sign changes the certainty." }] }),

  // ---- central facial palsy with a companion (ALG-F-01): isolated it stays one box (LOC-CN-009); the companion picks the height.
  L("LOC-SUB-009", "side", { all: [LOWER_FACE, { val: "/cranial_nerves/XII/deviation", in: ["{S}"] }, ...NO(abn("/cranial_nerves/XII/atrophy/{S}"), weak("S"), weak("O"), APHASIA)] },
    "Debilidad facial inferior y lengua desviada hacia el mismo lado ({S_f}), sin debilidad de los miembros: rodilla de la cápsula interna o corona radiada {s}, donde las fibras de la cara y la lengua van juntas.",
    "{S} lower facial weakness with the tongue deviating to the same side and no limb weakness: {s} internal capsule genu or corona radiata, where face and tongue fibres run together.",
    { level: "subcortical", lesionSide: "contra", prior: 0.7, cap: 0.8, lesion_pattern: "focal",
      structure: { atlas_id: "wm.{s}.internal_capsule_genu", es: "Rodilla de la cápsula interna {s} o corona radiada", en: "{s} internal capsule genu or corona radiata" },
      syndrome: { code: "SYN.CAPSULAR_GENU", es: "Síndrome de la rodilla de la cápsula interna", en: "Internal capsule genu syndrome" }, territory: null,
      explains: ["/cranial_nerves/VII/lower_face/{S}", "/cranial_nerves/VII/automatic_voluntary_dissociation/{S}", "/cranial_nerves/XII/deviation", "/speech/*", "/cranial_nerves/IX_X/palate_elevation/*"], contradicts: [],
      highlight: [{ atlas_id: "wm.{s}.internal_capsule_genu", role: "lesion" }, { atlas_id: "wm.{s}.corona_radiata", role: "lesion" }, { atlas_id: "ctx.{s}.precentral.face", role: "candidate" }],
      camera: { focus: "wm.{s}.internal_capsule_genu", view: "lateral_{s}" }, layers: ["cortex"],
      suggest: [{ pointer: "/motor/groups/finger_abduction/{S}", es: "Fuerza y destreza de la mano del mismo lado: una mano torpe apunta a la protuberancia o a la cápsula.", en: "Same-side hand strength and dexterity: a clumsy hand points to the pons or capsule." }] }),

  L("LOC-BS-035", "side", { all: [LOWER_FACE, abn("/speech/dysarthria", "/speech/dysarthria_type"), { any: [abn("/coordination/finger_nose/{S}", "/coordination/rapid_alternating/{S}"), fn("weakIn", { side: "S", groups: ["finger_abduction", "finger_extension", "wrist_extension", "finger_flexion"], definite: false })] },
      ...NO(weak("S", "leg"), weak("O"), APHASIA, NEGLECT, abn("/sensory/**"), abn("/cranial_nerves/eom/**"))] },
    "Disartria, debilidad facial inferior {S_f} y mano {S_f} torpe, sin afectación de la pierna ni de la sensibilidad: base de la protuberancia {s} o rodilla de la cápsula interna {s} (síndrome de disartria y mano torpe).",
    "Dysarthria, {S} lower facial weakness and a clumsy {S} hand, sparing the leg and sensation: {s} basis pontis or internal capsule genu (dysarthria–clumsy hand syndrome).",
    { level: "brainstem", sublevel: "pons", lesionSide: "contra", prior: 0.5, cap: 0.75, approximate: true, lesion_pattern: "focal",
      structure: { atlas_id: "bs.pons.{s}.corticospinal_tract", es: "Base de la protuberancia (lado {s}) o rodilla de la cápsula interna", en: "{s} basis pontis or internal capsule genu" },
      syndrome: { code: "SYN.DYSARTHRIA_CLUMSY_HAND", es: "Síndrome de disartria y mano torpe", en: "Dysarthria–clumsy hand syndrome" }, territory: null, explains: MOTOR, contradicts: [],
      highlight: [{ atlas_id: "bs.pons.{s}.corticospinal_tract", role: "lesion" }, { atlas_id: "bs.pons.{s}.corticobulbar_tract", role: "lesion" }, { atlas_id: "bs.pons.{s}.pontine_nuclei", role: "lesion" }, { atlas_id: "wm.{s}.internal_capsule_genu", role: "candidate" }],
      camera: { focus: "bs.pons.m.gross", view: "anterior" }, layers: ["brainstem"] }),

  L("LOC-BS-037", "side", { all: [sign("SIGN.UMN_PATTERN"), weak("S", "arm"), weak("S", "leg"), { not: { val: "/cranial_nerves/VII/lower_face/{S}", in: ["weak"] } }, { any: [sign("SIGN.DISSOCIATED_POSTERIOR_COLUMN", "any"), fn("hemibodyDc", { side: "S" })] },
      ...NO(DC_OTHER, fn("hemibodyDc", { side: "O" }), weak("O"), APHASIA, NEGLECT, { val: "/cranial_nerves/XII/deviation", in: ["L", "R"] }, fn("level"))] },
    "Hemiparesia {S_f} que respeta la cara, con vibración o posición alteradas y dolor y temperatura conservados: bulbo medial {s} (pirámide y lemnisco medial), aunque la lengua sea normal. La médula cervical alta {S_f} es la alternativa.",
    "{S} hemiparesis sparing the face with impaired vibration or position and preserved pain and temperature: {s} medial medulla (pyramid and medial lemniscus), even with a normal tongue. The {S} upper cervical cord is the alternative.",
    { level: "brainstem", sublevel: "medulla", lesionSide: "contra", prior: 0.3, cap: 0.6, approximate: true, lesion_pattern: "focal",
      structure: { atlas_id: "bs.medulla.{s}.corticospinal_tract", es: "Bulbo medial {s} (pirámide y lemnisco medial), o médula cervical alta del lado opuesto", en: "{s} medial medulla (pyramid and medial lemniscus), or opposite upper cervical cord" },
      syndrome: { code: "SYN.MEDIAL_MEDULLARY_NO_XII", es: "Síndrome bulbar medial sin afectación de la lengua", en: "Medial medullary syndrome sparing the tongue" }, territory: null, explains: [...MOTOR, ...HEMI_SENSORY], contradicts: [],
      highlight: [{ atlas_id: "bs.medulla.{s}.corticospinal_tract", role: "lesion" }, { atlas_id: "bs.medulla.{s}.medial_lemniscus", role: "lesion" }],
      camera: { focus: "bs.medulla.m.gross", view: "anterior" }, layers: ["brainstem"],
      suggest: [{ pointer: "/cranial_nerves/XII/deviation", es: "Lengua: si se desvía hacia el lado sano de los miembros, confirma el bulbo medial.", en: "Tongue: deviation toward the healthy limb side confirms the medial medulla." }] }),

  L("LOC-CTX-016", "none", { all: [{ val: "/mental_status/language/reading", in: ["impaired"] }, { val: "/mental_status/language/writing", in: ["intact"] }, ...NO(abn("/mental_status/language/comprehension", "/mental_status/language/repetition"))] },
    "No puede leer pero escribe bien: desconexión entre la corteza visual y las áreas del lenguaje. Corteza occipital del hemisferio dominante ({s}) y esplenio del cuerpo calloso; suele acompañarse de hemianopsia del lado opuesto.",
    "Cannot read but writes well: disconnection between the visual cortex and the language areas. Dominant ({s}) occipital cortex and splenium of the corpus callosum; opposite hemianopia usually accompanies it.",
    { level: "cortex", lesionSide: "dominant", prior: 1.2, cap: 0.9, lesion_pattern: "focal",
      structure: { atlas_id: "ctx.{s}.lingual", es: "Corteza occipital {s_f} y esplenio del cuerpo calloso", en: "{s} occipital cortex and splenium of the corpus callosum" },
      syndrome: { code: "SYN.ALEXIA_WITHOUT_AGRAPHIA", es: "Alexia sin agrafia", en: "Alexia without agraphia" },
      territory: { atlas_id: "terr.pca.{s}.occipital", es: "ACP {s_f}, ramas occipitales — territorio vascular compatible con el patrón (no implica etiología)", en: "{s} PCA occipital branches — vascular territory compatible with the pattern (does not imply etiology)" },
      explains: ["/mental_status/language/reading", "/mental_status/language/naming", "/mental_status/language/aphasia_type", "/cranial_nerves/II/visual_fields", "/cranial_nerves/II/visual_extinction"],
      contradicts: (["L", "R"] as const).map((side) => ({ when: { all: [{ val: "/cranial_nerves/II/visual_fields/hemifield", in: [side] }, fn("dominantIs", { side })] }, kind: "incompatible" as const })), discriminators: [{ id: "DSC-VF_MACULAR_SPARING", weight: 1 }],
      highlight: [{ atlas_id: "ctx.{s}.lingual", role: "lesion" }, { atlas_id: "ctx.{s}.pericalcarine", role: "lesion" }, { atlas_id: "wm.m.corpus_callosum", role: "candidate" }, { atlas_id: "terr.pca.{s}.occipital", role: "territory" }],
      camera: { focus: "ctx.{s}.lingual", view: "medial_{s}" }, layers: ["cortex", "vessels"] }),

  // ---- bladder with a pontine sign (ALG-F-19) and epiconus (ALG-C-05)
  L("LOC-BS-038", "side", { all: [abn("/sphincters/bladder"), { any: [{ val: "/cranial_nerves/eom/horizontal_gaze_palsy", in: ["{S}", "bilateral"] }, { val: "/cranial_nerves/eom/ino/{S}", in: ["present"] }] },
      ...NO(weak("S", "leg"), weak("O", "leg"), fn("saddle"), fn("level"))] },
    "Retención o incontinencia de orina junto a una alteración de la mirada horizontal {S_lado} (parálisis de la mirada u oftalmoplejía internuclear): tegmento de la protuberancia {s}, donde el centro pontino de la micción queda cerca del VI y del fascículo longitudinal medial. La causa urológica o farmacológica sigue siendo posible.",
    "Urinary retention or incontinence with a {S} horizontal gaze disturbance (gaze palsy or internuclear ophthalmoplegia): {s} pontine tegmentum, where the pontine micturition centre lies near the abducens nucleus and medial longitudinal fasciculus. A urological or drug cause remains possible.",
    { level: "brainstem", sublevel: "pons", lesionSide: "ipsi", prior: 0, cap: 0.55, approximate: true, lesion_pattern: "focal",
      structure: { atlas_id: "bs.pons.{s}.reticular_formation", es: "Tegmento de la protuberancia {s} (centro pontino de la micción)", en: "{s} pontine tegmentum (pontine micturition centre)" },
      syndrome: null, territory: null, explains: ["/sphincters/bladder", "/cranial_nerves/eom/horizontal_gaze_palsy", "/cranial_nerves/eom/ino/{S}", "/cranial_nerves/eom/cn6_palsy/{S}", "/cranial_nerves/eom/diplopia"],
      contradicts: [{ when: abn("/sphincters/anal_tone", "/sphincters/voluntary_anal_contraction"), kind: "incompatible" }],
      highlight: [{ atlas_id: "bs.pons.{s}.reticular_formation", role: "candidate" }, { atlas_id: "bs.pons.{s}.locus_coeruleus", role: "candidate" }, { atlas_id: "bs.pons.{s}.abducens_nucleus", role: "candidate" }],
      camera: { focus: "bs.pons.m.gross", view: "posterior" }, layers: ["brainstem"],
      suggest: [{ pointer: "/sphincters/anal_tone", es: "Tono anal y sensibilidad en silla de montar: si están alterados, la vejiga viene de cono o cola de caballo.", en: "Anal tone and saddle sensation: if abnormal, the bladder problem comes from conus or cauda." }] }),

  // 0.21.0: an epiconus lesion takes the L5–S1 segments themselves: brisk ankle jerks put the lesion higher (cord above) and lost ones fit it.
  L("LOC-SC-013", "none", { all: [...(["L", "R"] as const).map((side) => fn("weakIn", { side, groups: ["ankle_dorsiflexion", "ankle_plantarflexion", "hallux_extension", "knee_flexion"], definite: false })),
      { any: [UMN_ANY, { all: [...(["L", "R"] as const).map((side) => fn("dtrIs", { side, reflexes: ["achilles"], is: "reduced" })), { not: abn("/sensory/**") }] }] },
      ...(["L", "R"] as const).map((side) => fn("dtrIs", { side, reflexes: ["patellar"], is: "normal" })),
      ...NO(...(["L", "R"] as const).flatMap((side) => [fn("weakIn", { side, groups: ["hip_flexion"], definite: false }), fn("dtrIs", { side, reflexes: ["achilles"], is: "brisk" })]), fn("saddle"), fn("level"))] },
    "Debilidad distal de las dos piernas (L4–S2) con reflejos rotulianos normales: epicono medular (L4–S2), justo encima del cono. Los reflejos aquíleos suelen estar disminuidos; si están vivos, la lesión es más alta. Un signo de primera motoneurona lo apoya frente a las raíces o los nervios. Los esfínteres pueden estar conservados.",
    "Distal weakness of both legs (L4–S2) with normal knee jerks: epiconus (L4–S2), just above the conus. Ankle jerks are usually reduced; if brisk, the lesion is higher. An upper motor neuron sign supports it over the roots or nerves. Sphincters may be spared.",
    { level: "spinal_cord", sublevel: "conus", span: { from: "L4", to: "S2" }, lesionSide: "midline", prior: 0.2, cap: 0.6, approximate: true, lesion_pattern: "focal",
      structure: { atlas_id: "sc.{from}.m.cord", es: "Epicono medular (L4–S2)", en: "Epiconus (L4–S2)" }, syndrome: { code: "SYN.EPICONUS", es: "Síndrome del epicono", en: "Epiconus syndrome" }, territory: null,
      explains: ["/motor/**", "/reflexes/**", "/sensory/**", "/sphincters/*", "/gait/*"], contradicts: [], highlight: [{ atlas_id: "sc.{from}.m.cord", role: "lesion" }],
      camera: { focus: "sc.{from}.m.cord", view: "posterior" }, layers: ["spinal_cord"],
      suggest: [{ pointer: "/sphincters/anal_tone", es: "Tono anal, silla de montar y residuo posmiccional: si se alteran, la lesión llega al cono.", en: "Anal tone, saddle sensation and post-void residual: if abnormal, the lesion reaches the conus." },
        { pointer: "/reflexes/plantar", es: "Reflejos plantares: un Babinski apoya la médula frente a raíces o nervios.", en: "Plantar responses: a Babinski supports the cord over roots or nerves." }] },
    // no upper motor neuron sign: roots (cauda) and a motor neuropathy look the same
    [{ when: { not: UMN_ANY }, set: { cap: 0.4, prior: -0.3, structure: { atlas_id: "sc.{from}.m.cord", es: "Epicono medular (L4–S2), raíces L5–S1 de los dos lados o nervios motores distales", en: "Epiconus (L4–S2), L5–S1 roots on both sides or distal motor nerves" } } }]),

  L("LOC-SC-014", "none", { all: [abn("/sphincters/bladder"), ...(["L", "R"] as const).flatMap((side) => [fn("weakIn", { side, limb: "leg", definite: false }), fn("dtrIs", { side, reflexes: ["patellar", "achilles"], is: "brisk" })]),
      ...NO(fn("saddle"), fn("level"), fn("bilatUmn"), abn("/cranial_nerves/**"), APHASIA, abn("/reflexes/frontal_release/**"))] },
    "Debilidad de las dos piernas con reflejos vivos y vejiga alterada, sin nivel sensitivo: médula por encima del cono (cervical o torácica). Los reflejos vivos van en contra de la cola de caballo. Con los brazos normales también es posible una lesión frontal medial bilateral.",
    "Weakness of both legs with brisk reflexes and bladder disturbance, without a sensory level: spinal cord above the conus (cervical or thoracic). Brisk reflexes argue against the cauda equina. With normal arms, a bilateral medial frontal lesion is also possible.",
    { level: "spinal_cord", span: { from: "C5", to: "T12" }, lesionSide: "bilateral", prior: 0.3, cap: 0.7, approximate: true, lesion_pattern: "transverse",
      structure: { atlas_id: "sc.{from}.m.cord", es: "Médula espinal por encima del cono (altura sin determinar)", en: "Spinal cord above the conus (height undetermined)" }, syndrome: null, territory: null,
      explains: ["/motor/**", "/reflexes/**", "/sensory/**", "/sphincters/*", "/gait/*", "/coordination/**"], contradicts: [{ when: fn("sphincter", { of: "sacral" }), kind: "soft" }],
      highlight: [{ atlas_id: "sc.{from}.m.cord", role: "candidate" }], camera: { focus: "sc.{from}.m.cord", view: "posterior" }, layers: ["spinal_cord"],
      suggest: [{ pointer: "/sensory/level/pinprick", es: "Buscar un nivel sensitivo en el tronco y el Babinski: fijan la altura y la urgencia.", en: "Look for a sensory level on the trunk and Babinski: they set the height and the urgency." }] }),

  // ---- several cranial nerves at one skull-base site
  L("LOC-CN-012", "side", { all: [{ any: [sign("SIGN.BULBAR_LMN_IX_X"), abn("/cranial_nerves/IX_X/*/{S}")] }, fn("anyVal", { pointers: ["/cranial_nerves/XI/trapezius/{S}", "/cranial_nerves/XI/scm/{S}"], in: XI_WEAK }), ...NO(UMN_ANY, abn("/fatigability/**"))] },
    "Afectación conjunta de los pares IX, X y XI {S_lado}: agujero yugular {s}, por donde salen juntos. Si también se afecta la lengua (XII), la lesión se extiende al canal del hipogloso.",
    "Combined {S} CN IX, X and XI involvement: {s} jugular foramen, where they leave the skull together. If the tongue (XII) is also affected, the lesion extends to the hypoglossal canal.",
    { level: "cranial_nerve", lesionSide: "ipsi", prior: 1, cap: 0.9, lesion_pattern: "focal",
      structure: { atlas_id: "cn.10.{s}.nerve", es: "Agujero yugular {s} (pares IX, X y XI)", en: "{s} jugular foramen (CN IX, X and XI)" },
      syndrome: { code: "SYN.JUGULAR_FORAMEN", es: "Síndrome del agujero yugular", en: "Jugular foramen syndrome" }, territory: null,
      never: ["/cranial_nerves/IX_X/*/{O}"],
      explains: ["/cranial_nerves/IX_X/**", "/cranial_nerves/XI/**/{S}", "/cranial_nerves/XII/*/{S}", "/cranial_nerves/XII/deviation", "/speech/*", "/motor/scapular_winging/{S}", "/motor/groups/shoulder_abduction/{S}"], contradicts: [{ when: sign("SIGN.CROSSED_SENSORY_FACE_BODY"), kind: "incompatible" }],
      highlight: [9, 10, 11].map((n) => ({ atlas_id: `cn.${n}.{s}.nerve`, role: "lesion" as const })), camera: { focus: "cn.10.{s}.nerve", view: "lateral_{s}" }, layers: ["brainstem"],
      suggest: [{ pointer: "/cranial_nerves/XII", es: "Lengua (desviación, atrofia) y Horner: indican extensión por la base del cráneo.", en: "Tongue (deviation, atrophy) and Horner: indicate skull-base extension." }] },
    [{ when: abn("/cranial_nerves/XII/atrophy/{S}", "/cranial_nerves/XII/fasciculations/{S}", "/signs/cn/tongue_strength/{S}"), set: {
      structure: { atlas_id: "cn.10.{s}.nerve", es: "Base del cráneo, lado {s}: agujero yugular y canal del hipogloso (pares IX, X, XI y XII), o espacio retroparotídeo", en: "{s} skull base: jugular foramen and hypoglossal canal (CN IX, X, XI and XII), or retroparotid space" },
      syndrome: { code: "SYN.COLLET_SICARD", es: "Síndrome de Collet-Sicard", en: "Collet-Sicard syndrome" },
      highlight: [9, 10, 11, 12].map((n) => ({ atlas_id: `cn.${n}.{s}.nerve`, role: "lesion" as const })) } }]),

  L("LOC-CN-013", "side", { all: [{ any: [{ atLeast: 2, of: [PALSY(3), PALSY(4), PALSY(6)] }, { all: [{ any: [PALSY(3), PALSY(4), PALSY(6)] }, V12] }, { all: [PALSY(6), sign("SIGN.HORNER")] }] },
      ...NO(weak("S"), weak("O"), abn("/fatigability/**"), sign("SIGN.CROSSED_SENSORY_FACE_BODY"), sign("SIGN.APPENDICULAR_ATAXIA", "any"))] },
    "Varios nervios del ojo {S} afectados a la vez (III, IV o VI, con o sin la rama oftálmica del trigémino o un Horner): seno cavernoso o fisura orbitaria superior {s}, donde van juntos. Si además baja la visión de ese ojo, vértice de la órbita. Requiere estudio urgente.",
    "Several nerves of the {S} eye affected together (III, IV or VI, with or without the ophthalmic trigeminal branch or a Horner): {s} cavernous sinus or superior orbital fissure, where they run together. If vision in that eye also falls, orbital apex. Needs urgent work-up.",
    { level: "cranial_nerve", lesionSide: "ipsi", prior: 1, cap: 0.9, lesion_pattern: "focal",
      structure: { atlas_id: "cn.6.{s}.nerve", es: "Seno cavernoso o fisura orbitaria superior (lado {s})", en: "{s} cavernous sinus or superior orbital fissure" },
      syndrome: { code: "SYN.CAVERNOUS_SINUS", es: "Síndrome del seno cavernoso", en: "Cavernous sinus syndrome" }, territory: null,
      never: ["/cranial_nerves/II/visual_fields=bitemporal_hemianopia|binasal_hemianopia|homonymous_hemianopia|homonymous_superior_quadrantanopia|homonymous_inferior_quadrantanopia", "/cranial_nerves/pupils/*/{O}"],
      explains: ORBIT, contradicts: [],
      highlight: [3, 4, 6].map((n) => ({ atlas_id: `cn.${n}.{s}.nerve`, role: "lesion" as const })), camera: { focus: "cn.6.{s}.nerve", view: "anterior" }, layers: ["brainstem"],
      suggest: [{ pointer: "/cranial_nerves/V/sensation", es: "Sensibilidad de la frente y la mejilla, y reflejo corneal: precisan la extensión.", en: "Forehead and cheek sensation, and corneal reflex: define the extent." }, { pointer: "/cranial_nerves/II/acuity", es: "Agudeza visual: si baja, pensar en el vértice de la órbita.", en: "Visual acuity: if reduced, think of the orbital apex." }] },
    // V2 leaves by the foramen rotundum: with the cheek numb it is the cavernous sinus, not the fissure. With II it is the orbital apex.
    [{ when: V2, set: { structure: { atlas_id: "cn.6.{s}.nerve", es: "Seno cavernoso (lado {s})", en: "{s} cavernous sinus" }, explains: [...ORBIT, "/cranial_nerves/V/sensation/*/V2/{S}"] } },
     { when: II, set: { structure: { atlas_id: "cn.6.{s}.nerve", es: "Vértice de la órbita (lado {s})", en: "{s} orbital apex" }, syndrome: { code: "SYN.ORBITAL_APEX", es: "Síndrome del vértice orbitario", en: "Orbital apex syndrome" },
       explains: [...ORBIT, ...II_EXPL], highlight: [2, 3, 4, 6].map((n) => ({ atlas_id: `cn.${n}.{s}.nerve`, role: "lesion" as const })) } },
     { when: { all: [II, V2] }, set: { structure: { atlas_id: "cn.6.{s}.nerve", es: "Seno cavernoso con extensión al vértice de la órbita (lado {s})", en: "{s} cavernous sinus extending to the orbital apex" },
       explains: [...ORBIT, "/cranial_nerves/V/sensation/*/V2/{S}", ...II_EXPL] } }]),
];
