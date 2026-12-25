// RNK-DISC-001 — declarative discriminators (status: pending MedBot).
// A discriminator is a named, examinable finding pattern. Hypotheses reference it with a weight
// (+ supports, − argues against) in rules.ts / rules-pns.ts; the engine adds the weight to the fit,
// lists it in hypotheses[].discriminators, score_breakdown.discriminators and the reasoning step.
// Only examined findings can fire a discriminator (omitted = not examined = no effect).
// Weights are ⚑ order-of-magnitude judgements (one MRC-grade-level finding ≈ 0.5–1; a finding that
// is anatomically impossible for the hypothesis ≈ −3). Paraspinal EMG/needle data are not available.
import { fn, type Cond, type Discriminator } from "./dsl.ts";
/** One of these manoeuvres is positive (ALG-F-07). */
const SG = (...g: string[]): Cond => fn("abn", { items: g.map((x) => ({ g: "/signs/maneuvers/" + x })) });

const LR = (c: (side: "L" | "R") => Cond): Cond => ({ any: [c("L"), c("R")] });
/** ALG-F-09 (a): with a central marker (sensory level above L2, dissociated loss, pyramidal sign, central face, aphasia)
 * flaccidity and hyporeflexia may be spinal/cerebral shock: they are not lower motor neuron evidence (Blumenfeld 3e p. 286). */
const notCentral: Cond = { not: fn("centralMarker") };
const d = (id: string, when: Cond, es: string, en: string): Discriminator => ({ id, when, es, en });
const MEDIAN_FOREARM = ["thumb_flexion", "finger_flexion_median", "forearm_pronation", "wrist_flexion"];
/** MedBot ronda 3 (LOC-PN-021/022): proximal median = FCR + pronator teres (not the AIN muscles FPL / FDP II–III). */
const PROXIMAL_MEDIAN = ["wrist_flexion", "forearm_pronation"];

const LIST: Discriminator[] = [
  // ---- foot drop: peroneal vs L5 vs sciatic vs lumbosacral trunk
  d("DSC-INV_SPARED", { any: [fn("mus", { group: "ankle_inversion", is: "normal" }), fn("musBetter", { group: "ankle_inversion", than: ["ankle_dorsiflexion", "hallux_extension", "ankle_eversion"] })] },
    "inversión (tibial posterior, L5-tibial) conservada", "inversion (tibialis posterior, L5-tibial) spared"),
  d("DSC-INV_WEAK", { all: [fn("mus", { group: "ankle_inversion", is: "weak" }), { not: fn("musBetter", { group: "ankle_inversion", than: ["ankle_dorsiflexion", "hallux_extension", "ankle_eversion"] }) }] },
    "inversión débil (tibial posterior: L5 vía n. tibial)", "weak inversion (tibialis posterior: L5 via tibial nerve)"),
  d("DSC-HIPABD_SPARED", fn("mus", { group: "hip_abduction", is: "normal" }), "abducción de cadera (glúteo medio, L5) conservada", "hip abduction (gluteus medius, L5) spared"),
  d("DSC-HIPABD_WEAK", fn("mus", { group: "hip_abduction", is: "weak" }), "abducción de cadera débil (n. glúteo superior, proximal al ciático)", "weak hip abduction (superior gluteal nerve, proximal to the sciatic)"),
  d("DSC-HAMSTRING_WEAK", fn("mus", { group: "knee_flexion", is: "weak" }), "isquiotibiales débiles (ciático por encima de la rodilla)", "weak hamstrings (sciatic above the knee)"),
  d("DSC-ACHILLES_REDUCED", fn("dtrIs", { reflex: "achilles", is: "reduced" }), "aquíleo disminuido (S1 / división tibial)", "reduced ankle jerk (S1 / tibial division)"),
  d("DSC-TIBIAL_TERRITORY_LOSS", fn("sensIs", { regions: ["n.tibial_plantar", "n.sural", "S1"], is: "abnormal" }), "hipoestesia plantar/sural (territorio tibial/S1)", "sole/sural sensory loss (tibial/S1 territory)"),
  d("DSC-L5_DERMATOME", fn("sensIs", { regions: ["L5"], is: "abnormal" }), "hipoestesia en dermatoma L5 (cara lateral de pierna incluida)", "L5 dermatome sensory loss (lateral leg included)"),
  d("DSC-SUPERFICIAL_PERONEAL_LOSS", fn("sensIs", { regions: ["n.superficial_peroneal"], is: "abnormal" }), "hipoestesia del dorso del pie (peroneo superficial)", "dorsum-of-foot sensory loss (superficial peroneal)"),
  d("DSC-SUPERFICIAL_PERONEAL_SPARED", { all: [fn("mus", { group: "ankle_eversion", is: "normal" }), { not: fn("sensIs", { regions: ["n.superficial_peroneal"], is: "abnormal" }) }] },
    "peroneo superficial indemne (eversión normal, dorso del pie sin déficit): favorece peroneo profundo", "superficial peroneal spared (normal eversion, intact foot dorsum): favours deep peroneal"),
  // ---- median
  d("DSC-APB_WEAK", fn("mus", { group: "thumb_abduction", is: "weak" }), "abductor corto del pulgar débil (mediano, C8–T1)", "weak abductor pollicis brevis (median, C8–T1)"),
  d("DSC-MEDIAN_FOREARM_WEAK", fn("mus", { groups: MEDIAN_FOREARM, is: "weak" }), "músculos del mediano en antebrazo débiles (FPL, FDP II–III, pronador, FCR)", "weak median forearm muscles (FPL, FDP II–III, pronator, FCR)"),
  d("DSC-MEDIAN_FOREARM_SPARED", { all: [fn("mus", { groups: MEDIAN_FOREARM, is: "normal", min: 2 }), { not: fn("mus", { groups: MEDIAN_FOREARM, is: "weak" }) }] },
    "músculos del mediano en antebrazo conservados", "median forearm muscles spared"),
  d("DSC-PALMAR_CUTANEOUS_SPARED", fn("sensIs", { regions: ["n.median_palmar_cutaneous"], is: "normal" }), "eminencia tenar (rama cutánea palmar, sale antes del túnel) indemne", "thenar eminence (palmar cutaneous branch, arises before the tunnel) spared"),
  d("DSC-PALMAR_CUTANEOUS_LOSS", fn("sensIs", { regions: ["n.median_palmar_cutaneous"], is: "abnormal" }), "hipoestesia en eminencia tenar (rama cutánea palmar)", "thenar eminence sensory loss (palmar cutaneous branch)"),
  d("DSC-PROXIMAL_MEDIAN_WEAK", fn("mus", { groups: PROXIMAL_MEDIAN, is: "weak" }), "flexor radial del carpo o pronador redondo débiles (mediano por encima del antebrazo)", "weak flexor carpi radialis or pronator teres (median above the forearm)"),
  d("DSC-AIN_PURE", { all: [fn("sensIs", { regions: ["n.median"], is: "normal" }), fn("mus", { group: "wrist_flexion", is: "normal" })] },
    "sensibilidad del mediano normal y flexor radial del carpo conservado (interóseo anterior puro)", "normal median sensation and spared flexor carpi radialis (pure anterior interosseous)"),
  d("DSC-APB_INTEROSSEI_SPARED", fn("mus", { groups: ["thumb_abduction", "finger_abduction"], is: "normal", all: true }), "abductor corto del pulgar e interóseos conservados (C8–T1)", "abductor pollicis brevis and interossei spared (C8–T1)"),
  d("DSC-MEDIAN_SENSORY_LOSS", fn("sensIs", { regions: ["n.median"], is: "abnormal" }), "hipoestesia en territorio del mediano (dedos I–III)", "median-territory sensory loss (digits I–III)"),
  // ---- ulnar / C8 / lower trunk
  d("DSC-ULNAR_INTRINSIC_WEAK", fn("mus", { group: "finger_abduction", is: "weak" }), "interóseos/ADM débiles (cubital)", "weak interossei/ADM (ulnar)"),
  d("DSC-FDP45_FCU_WEAK", fn("mus", { groups: ["finger_flexion_ulnar", "wrist_flexion_ulnar"], is: "weak" }), "FDP IV–V o FCU débiles (ramas del cubital en antebrazo)", "weak FDP IV–V or FCU (ulnar forearm branches)"),
  d("DSC-FDP45_FCU_SPARED", fn("mus", { groups: ["finger_flexion_ulnar", "wrist_flexion_ulnar"], is: "normal", all: true }), "FDP IV–V y FCU conservados (frecuente también en el codo por afectación fascicular)", "FDP IV–V and FCU spared (also common at the elbow, fascicular sparing)"),
  d("DSC-DORSAL_ULNAR_LOSS", fn("sensIs", { regions: ["n.ulnar_dorsal_cutaneous"], is: "abnormal" }), "hipoestesia dorsal cubital de la mano (rama cutánea dorsal, sale antes de Guyon)", "dorsal ulnar hand sensory loss (dorsal cutaneous branch, arises before Guyon's canal)"),
  d("DSC-DORSAL_ULNAR_SPARED", fn("sensIs", { regions: ["n.ulnar_dorsal_cutaneous"], is: "normal" }), "dorso cubital de la mano indemne", "dorsal ulnar hand spared"),
  d("DSC-MABC_LOSS", fn("sensIs", { regions: ["n.medial_antebrachial_cutaneous"], is: "abnormal" }), "hipoestesia cara medial del antebrazo (C8–T1 / tronco inferior, no cubital)", "medial forearm sensory loss (C8–T1 / lower trunk, not ulnar)"),
  // ---- radial / PIN / C7 / posterior cord
  d("DSC-BRACHIORADIALIS_WEAK", fn("mus", { group: "elbow_flexion_brachioradialis", is: "weak" }), "braquiorradial débil (radial proximal al n. interóseo posterior)", "weak brachioradialis (radial proximal to the PIN)"),
  d("DSC-BRACHIORADIALIS_SPARED", fn("mus", { group: "elbow_flexion_brachioradialis", is: "normal" }), "braquiorradial conservado", "brachioradialis spared"),
  d("DSC-TRICEPS_WEAK", fn("mus", { group: "elbow_extension", is: "weak" }), "tríceps débil (radial en axila, cordón posterior o C7)", "weak triceps (radial at the axilla, posterior cord or C7)"),
  d("DSC-DELTOID_WEAK", fn("mus", { group: "shoulder_abduction", is: "weak" }), "deltoides débil (axilar: cordón posterior/C5)", "weak deltoid (axillary: posterior cord/C5)"),
  d("DSC-C7_MEDIAN_WEAK", fn("mus", { groups: ["wrist_flexion", "forearm_pronation"], is: "weak" }), "flexión de muñeca/pronación débiles (C7 vía mediano, no radial)", "weak wrist flexion/pronation (C7 via median, not radial)"),
  d("DSC-WRIST_DROP_TRUE", { all: [fn("mus", { group: "wrist_extension", is: "definite" }), { not: fn("musBetter", { group: "wrist_extension", than: ["finger_extension", "thumb_extension"] }) }] },
    "caída de muñeca franca (extensor radial del carpo débil)", "true wrist drop (ECRL weak)"),
  d("DSC-SUPERFICIAL_RADIAL_LOSS", fn("sensIs", { regions: ["n.radial_superficial"], is: "abnormal" }), "hipoestesia dorso radial de la mano (radial superficial)", "dorsoradial hand sensory loss (superficial radial)"),
  d("DSC-SUPERFICIAL_RADIAL_SPARED", fn("sensIs", { regions: ["n.radial_superficial"], is: "normal" }), "dorso radial de la mano indemne (n. interóseo posterior es motor)", "dorsoradial hand spared (the PIN is purely motor)"),
  d("DSC-TRICEPS_REFLEX_REDUCED", fn("dtrIs", { reflex: "triceps", is: "reduced" }), "reflejo tricipital disminuido (C7)", "reduced triceps jerk (C7)"),
  // ---- conus vs cauda vs cord
  d("DSC-LEGS_SYMMETRIC", fn("legSymmetry", { is: "symmetric" }), "afectación de piernas simétrica", "symmetric leg involvement"),
  d("DSC-LEGS_ASYMMETRIC", fn("legSymmetry", { is: "asymmetric" }), "afectación de piernas asimétrica (radicular)", "asymmetric (radicular) leg involvement"),
  d("DSC-EXTENSOR_PLANTAR", LR((s) => ({ val: `/reflexes/plantar/${s}/response`, in: ["extensor"] })), "plantar extensor (signo de primera motoneurona: médula/cono, no cola)", "extensor plantar (upper motor neuron sign: cord/conus, not cauda)"),
  d("DSC-PATELLAR_REDUCED", { all: [notCentral, LR((s) => fn("dtrIs", { reflex: "patellar", is: "reduced", side: s }))] }, "rotuliano disminuido (L3–L4: raíces por encima del cono)", "reduced knee jerk (L3–L4: roots above the conus)"),
  d("DSC-PATELLAR_KEPT_ACHILLES_LOST", { all: [fn("dtrIs", { reflex: "patellar", is: "normal", side: "L" }), fn("dtrIs", { reflex: "patellar", is: "normal", side: "R" }), LR((s) => fn("dtrIs", { reflex: "achilles", is: "reduced", side: s }))] },
    "rotulianos normales con aquíleo disminuido (patrón sacro/epicono: no separa cono de cola baja)", "normal knee jerks with reduced ankle jerk (sacral/epiconus pattern: does not separate conus from low cauda)"),
  d("DSC-SACRAL_SPARING", fn("sacralSparing"), "respeto sacro (S3–S5 normales con déficit por debajo de un nivel o en las piernas): lesión intramedular", "sacral sparing (S3–S5 normal with loss below a level or in the legs): intramedullary lesion"),
  d("DSC-BILAT_UMN_LEGS", fn("bilatUmn", { limbs: "legs" }), "signos de primera motoneurona en ambas piernas", "upper motor neuron signs in both legs"),
  d("DSC-SADDLE", fn("saddle"), "hipoestesia en silla de montar (raíces sacras o cono)", "saddle sensory loss (sacral roots or conus)"),
  d("DSC-SPHINCTER", fn("sphincter"), "disfunción esfinteriana/reflejos sacros abolidos", "sphincter dysfunction / absent sacral reflexes"),
  d("DSC-POLYRADICULAR", fn("polyradicular"), "debilidad de segunda motoneurona en miotomas no contiguos (polirradicular)", "LMN weakness in non-contiguous myotomes (polyradicular)"),
  d("DSC-SACRAL_LEVEL", fn("sacralLevel"), "nivel sensitivo en segmentos sacros (orienta al cono medular)", "sensory level in sacral segments (points to the conus medullaris)"),
  d("DSC-LEG_AREFLEXIA", { all: [notCentral, LR((s) => fn("dtrIs", { reflexes: ["patellar", "achilles"], is: "reduced", side: s, all: true }))] }, "arreflexia o hiporreflexia de la pierna (segunda motoneurona; también posible en el shock medular)", "leg hypo/areflexia (lower motor neuron; also possible in spinal shock)"),
  d("DSC-LMN_BILATERAL_NO_UMN", { all: [notCentral, fn("lmn", { side: "L" }), fn("lmn", { side: "R" }), { not: LR((s) => fn("umn", { side: s })) }] },
    "segunda motoneurona en ambas piernas sin signos de primera motoneurona", "lower motor neuron signs in both legs without upper motor neuron signs"),
  // ---- cortex vs subcortex
  d("DSC-HEMIPARESIS_EQUAL_NO_CORTICAL", { all: [fn("hemiparesis", { mode: "equal" }), { val: "/cranial_nerves/VII/lower_face/{S}", in: ["weak"] },
    { not: { any: [fn("gaze"), fn("aphasia"), fn("neglect", { side: "S" }), { val: "/cranial_nerves/II/visual_fields/pattern", in: ["homonymous_hemianopia", "homonymous_inferior_quadrantanopia", "homonymous_superior_quadrantanopia"] }] } }] },
    "hemiparesia proporcionada cara = brazo = pierna sin signos corticales", "proportional face = arm = leg hemiparesis without cortical signs"),
  // 0.17.0: a homonymous field defect alone is not cortical (tract, geniculate and capsule give it too: anterior choroidal territory, thalamus).
  d("DSC-CORTICAL_SIGNS", { any: [fn("gaze"), fn("neglect", { side: "S" })] },
    "signos corticales (desviación de la mirada, negligencia)", "cortical signs (gaze deviation, neglect)"),
  d("DSC-REPETITION_SPARED", { all: [fn("aphasia"), { val: "/mental_status/language/repetition", in: ["intact", "normal"] }] },
    "afasia con repetición conservada (perisilviana respetada: subcortical o territorio frontera)", "aphasia with spared repetition (perisylvian cortex spared: subcortical or border zone)"),
  // ---- 0.4.0 syndromes (rules-syndromes.ts; pending clinical review)
  d("DSC-FRONTAL_RELEASE", fn("abn", { items: [{ g: "/reflexes/frontal_release/**" }] }), "reflejos de liberación frontal (prensión, palmomentoniano…)", "frontal release signs (grasp, palmomental…)"),
  d("DSC-CORTICAL_SENSORY", fn("abn", { items: [{ g: "/sensory/cortical/**" }, { g: "/sensory/extinction/*" }] }), "sensibilidad cortical alterada o extinción (corteza parietal)", "impaired cortical sensation or extinction (parietal cortex)"),
  d("DSC-DC_SPARED", { all: [{ val: "/sensory/overall/vibration", in: ["normal"] }, { val: "/sensory/overall/proprioception", in: ["normal"] }] },
    "vibración y posición conservadas (cordones posteriores respetados)", "vibration and position sense preserved (posterior columns spared)"),
  d("DSC-SKEW", { val: "/cranial_nerves/eom/skew_deviation", in: ["present"] }, "desviación oblicua (skew): signo central en el HINTS", "skew deviation: central sign in HINTS"),
  d("DSC-HIT_ABNORMAL", { val: "/cranial_nerves/VIII/head_impulse/{S}", in: ["abnormal"] }, "impulso cefálico patológico hacia ese lado (signo periférico en el HINTS)", "abnormal head impulse to that side (peripheral sign in HINTS)"),
  d("DSC-HIT_NORMAL", { val: "/cranial_nerves/VIII/head_impulse/{S}", in: ["normal"] }, "impulso cefálico normal con vértigo/nistagmo (en el síndrome vestibular agudo, signo central)", "normal head impulse with vertigo/nystagmus (in the acute vestibular syndrome, a central sign)"),
  d("DSC-NYST_CENTRAL", { any: [{ val: "/cranial_nerves/eom/nystagmus/type", in: ["vertical_upbeat", "vertical_downbeat", "torsional", "gaze_evoked"] }, { val: "/cranial_nerves/eom/nystagmus/fast_phase", in: ["direction_changing", "up", "down"] }] },
    "nistagmo de características centrales (vertical, evocado por la mirada o que cambia de dirección)", "central-type nystagmus (vertical, gaze-evoked or direction-changing)"),
  d("DSC-SENSORY_ANY", fn("abn", { items: [{ g: "/sensory/**" }] }), "alteración sensitiva objetiva", "objective sensory change"),
  d("DSC-BULBAR_LMN", fn("abn", { items: [{ g: "/cranial_nerves/XII/atrophy/*" }, { g: "/cranial_nerves/XII/fasciculations" }] }), "atrofia o fasciculaciones linguales (segunda motoneurona bulbar)", "tongue atrophy or fasciculations (bulbar lower motor neuron)"),
  d("DSC-ARMS_GT_LEGS", fn("armsGtLegs"), "brazos más débiles que piernas en ambos lados (patrón centromedular)", "arms weaker than legs on both sides (central cord pattern)"),
  d("DSC-SUSPENDED", fn("abn", { items: [{ g: "/sensory/patterns/suspended" }] }), "hipoestesia suspendida (en capa)", "suspended (cape) sensory loss"),
  d("DSC-PROXIMAL_WEAK", fn("proximalSym"), "debilidad proximal simétrica", "symmetric proximal weakness"),
  d("DSC-SENSORY_LEVEL", fn("level"), "nivel sensitivo (lesión medular)", "sensory level (spinal cord lesion)"),
  d("DSC-FATIGABLE", fn("abn", { items: [{ g: "/fatigability/**" }] }), "fatigabilidad objetiva", "objective fatigability"),
  d("DSC-REFLEXES_ABSENT", fn("areflexia", { absent: true }), "reflejos abolidos de forma generalizada", "generalized loss of reflexes"),
  // ---- 0.7.0 MedBot batch-03 (pending)
  d("DSC-SENSORY_ALL_NORMAL", { all: [{ atLeast: 3, of: ["pain_temp", "light_touch", "vibration", "proprioception"].map((m) => ({ val: `/sensory/overall/${m}`, in: ["normal"] })) }, { not: fn("abn", { items: [{ g: "/sensory/**" }] }) }] },
    "sensibilidad explorada y normal (va en contra de nervio periférico sensitivo-motor)", "sensation examined and normal (argues against a sensorimotor nerve process)"),
  d("DSC-DISSOCIATED_SENSORY", { all: [{ val: "/sensory/overall/pain_temp", in: ["abnormal"] }, { val: "/sensory/overall/light_touch", in: ["normal"] }] },
    "pérdida disociada (dolor y temperatura sin tacto): lesión medular intrínseca", "dissociated loss (pain/temperature without touch): intrinsic cord lesion"),
  d("DSC-DISTAL_WEAK", LR((s) => fn("weakIn", { side: s, groups: ["ankle_dorsiflexion", "ankle_plantarflexion", "finger_abduction", "finger_flexion", "wrist_extension"], definite: false })),
    "debilidad distal", "distal weakness"),
  d("DSC-SERRATUS_SPARED", { all: [fn("mus", { group: "scapular_protraction", is: "normal" }), { not: { val: "/motor/scapular_winging/{S}", in: ["present"] } }] },
    "serrato anterior respetado (lesión distal a las raíces)", "serratus anterior spared (lesion distal to the roots)"),
  d("DSC-SERRATUS_WEAK", { any: [fn("mus", { group: "scapular_protraction", is: "weak" }), { val: "/motor/scapular_winging/{S}", in: ["present"] }] },
    "serrato anterior débil (raíz: proximal al tronco)", "serratus anterior weak (root: proximal to the trunk)"),
  d("DSC-DIPLOPIA_OPHTHALMOPARESIS", { any: [{ val: "/cranial_nerves/eom/diplopia", in: ["binocular_horizontal", "binocular_vertical", "binocular", "present"] }, fn("anyVal", { pointers: ["/cranial_nerves/eom/cn3_palsy/L", "/cranial_nerves/eom/cn3_palsy/R", "/cranial_nerves/eom/cn6_palsy/L", "/cranial_nerves/eom/cn6_palsy/R"], in: ["partial", "complete", "present"] })] },
    "diplopía u oftalmoparesia (orienta a la unión neuromuscular)", "diplopia or ophthalmoparesis (points to the neuromuscular junction)"),
  d("DSC-FATIGABILITY", fn("anyVal", { pointers: ["/fatigability/ptosis/L", "/fatigability/ptosis/R", "/fatigability/diplopia", "/fatigability/bulbar", "/fatigability/limb"], in: ["present"] }),
    "fatigabilidad objetiva", "objective fatigability"),
  d("DSC-ORBICULARIS_WEAK", fn("anyVal", { pointers: ["/cranial_nerves/VII/eye_closure/L", "/cranial_nerves/VII/eye_closure/R"], in: ["weak"] }),
    "debilidad del orbicular de los ojos", "orbicularis oculi weakness"),
  // ALG-B-05: «above L2» = first abnormal segment L1 or higher. The cauda equina holds the roots below L1–L2 (Blumenfeld 3e p. 332).
  d("DSC-THORACIC_LEVEL", fn("level", { above: "L2" }), "nivel sensitivo en L1 o por encima (médula, no cola de caballo)", "sensory level at L1 or above (cord, not cauda equina)"),
  d("DSC-ROMBERG", { val: "/gait/romberg/result", in: ["positive"] }, "Romberg positivo (ataxia sensitiva)", "positive Romberg (sensory ataxia)"),
  // ---- 0.19.0 manoeuvres and signs (signs.ts)
  d("DSC-SCIATIC_STRETCH", SG("lasegue/{S}", "bragard/{S}"), "Lasègue o Bragard positivo", "positive straight leg raise or Bragard"),
  d("DSC-CROSSED_STRETCH", SG("crossed_lasegue/{O}"), "Lasègue cruzado positivo", "positive crossed straight leg raise"),
  d("DSC-SPURLING", SG("spurling/{S}"), "Spurling positivo", "positive Spurling"),
  d("DSC-CARPAL_PROVOCATION", SG("tinel_wrist/{S}", "phalen/{S}"), "Tinel en la muñeca o Phalen positivo", "positive Tinel at the wrist or Phalen"),
  d("DSC-TINEL_ELBOW", SG("tinel_elbow/{S}"), "Tinel en el codo positivo", "positive Tinel at the elbow"),
  d("DSC-LHERMITTE", SG("lhermitte"), "signo de Lhermitte", "Lhermitte sign"),
  d("DSC-FACILITATION", SG("facilitation"), "la fuerza o los reflejos aumentan tras 10 s de contracción máxima", "strength or reflexes increase after 10 s of maximal contraction"),
  d("DSC-MYOTONIA", fn("abn", { items: [{ g: "/signs/movement/myotonia" }] }), "miotonía", "myotonia"),
  d("DSC-REST_TREMOR", fn("abn", { items: [{ g: "/signs/movement/rest_tremor/{S}" }] }), "temblor de reposo", "rest tremor"),
  // ---- visual pathway (Blumenfeld 3e KCC 11.2, Figure 11.15; evidence/rules/LOC-VIS-*.json, LOC-CTX-004.json)
  d("DSC-VF_MACULAR_SPARING", { val: "/cranial_nerves/II/visual_fields/macular_sparing", in: [true] },
    "hemianopsia con respeto macular (corteza occipital)", "hemianopia with macular sparing (occipital cortex)"),
  d("DSC-VF_QUADRANTANOPIA", { val: "/cranial_nerves/II/visual_fields/pattern", in: ["homonymous_superior_quadrantanopia", "homonymous_inferior_quadrantanopia"] },
    "cuadrantanopsia homónima (corteza calcarina o radiación óptica)", "homonymous quadrantanopia (calcarine cortex or optic radiation)"),
  d("DSC-VF_BITEMPORAL", { val: "/cranial_nerves/II/visual_fields/pattern", in: ["bitemporal_hemianopia"] },
    "hemianopsia bitemporal (quiasma)", "bitemporal hemianopia (chiasm)"),
  d("DSC-VF_MONOCULAR", { all: [{ val: "/cranial_nerves/II/visual_fields/pattern", in: ["monocular_loss", "central_scotoma", "altitudinal_superior", "altitudinal_inferior"] }, { val: "/cranial_nerves/II/visual_fields/eye", in: ["{S}"] }] },
    "defecto monocular del campo (nervio óptico o retina)", "monocular field defect (optic nerve or retina)"),
  d("DSC-RAPD_SAME", { val: "/cranial_nerves/II/rapd", in: ["{S}"] }, "defecto pupilar aferente relativo del mismo ojo (nervio óptico o retina extensa; más leve, también cintilla óptica del lado opuesto)", "relative afferent pupillary defect in the same eye (optic nerve or extensive retina; if mild, also the opposite optic tract)"),
];
export const DISCRIMINATORS: Record<string, Discriminator> = Object.fromEntries(LIST.map((x) => [x.id, x]));
