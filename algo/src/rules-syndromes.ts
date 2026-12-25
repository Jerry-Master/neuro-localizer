// Ruleset 0.4.0 — common syndromes added for the first deployment (thalamus, basal ganglia, PCA/ACA cortex, crossed
// brainstem syndromes, isolated cranial nerves, cerebellum, vestibular neuritis, cord syndromes, motor neuron disease,
// polyneuropathy, Guillain-Barré, myasthenia, myopathy, meralgia). ALL `pending` human clinical review.
// Priors are log-odds frequency weights (⚑ order of magnitude, outpatient prevalence in Spain); discriminator weights ⚑.
import { HEMI_SENSORY, fn, sign, type Cond, type HL, type LocRule } from "./dsl.ts";
import { ARM } from "./data/muscles.ts";
import { CN } from "./families/cn.ts";
import { PN } from "./families/pn.ts";
import { DISCRIMINATORS } from "./discriminators.ts";

const REV = "0.4.0 syndromes (pending human clinical review)";
type Hyp = LocRule["hyp"];
const L = (id: string, forEach: "side" | "none", when: Cond, es: string, en: string, hyp: Hyp, variants?: LocRule["variants"]): LocRule =>
  ({ id, stage: "localize", forEach, validation: "pending", review: REV, when, text: { es, en }, hyp, ...(variants ? { variants } : {}) });
const abn = (...g: string[]): Cond => fn("abn", { items: g.map((x) => ({ g: x })) });
const VT = " — territorio vascular compatible con el patrón (no implica etiología)";
const VT_EN = " — vascular territory compatible with the pattern (does not imply etiology)";
const vt = (atlas_id: string, es: string, en: string) => ({ atlas_id, es: es + VT, en: en + VT_EN });
const HEMIANOPIA = ["homonymous_hemianopia", "homonymous_superior_quadrantanopia", "homonymous_inferior_quadrantanopia"];
const hemi = (X: "S" | "O") => [`/motor/**/{${X}}`, `/reflexes/**/{${X}}`, `/cranial_nerves/VII/lower_face/{${X}}`, "/cranial_nerves/XII/deviation", "/speech/*", "/gait/*", `/gait/*/{${X}}`, `/coordination/*/{${X}}`];
const weakAny = (X: "S" | "O"): Cond => ({ any: [sign("SIGN.UMN_PATTERN", X), sign("SIGN.HEMIPARESIS_ARM_GT_LEG", X), sign("SIGN.HEMIPARESIS_EQUAL", X), sign("SIGN.HEMIPARESIS_LEG_GT_ARM", X)] });
const CST_BS = (lvl: "midbrain" | "pons"): HL[] => [
  { atlas_id: "wm.{o}.internal_capsule_posterior_limb", role: "pathway", order: 1 },
  { atlas_id: `bs.${lvl}.{s}.corticospinal_tract`, role: "lesion" }, { atlas_id: "bs.medulla.{s}.corticospinal_tract", role: "pathway", order: 3 },
  { atlas_id: "bs.medulla.m.pyramidal_decussation", role: "pathway", order: 4 }];
const BILAT = (id: string): HL[] => ["l", "r"].map((x) => ({ atlas_id: id.replace("{x}", x), role: "lesion" as const }));
const UMN_ANY: Cond = { any: [sign("SIGN.UMN_PATTERN", "any"), fn("bilatUmn")] };
/** A leg reflex examined and normal (2+) on either side. */
const KEPT_LEG_DTR: Cond = { any: (["L", "R"] as const).map((s) => fn("dtrIs", { side: s, reflexes: ["patellar", "achilles"], is: "normal" })) };
/** Both arms examined and not weak (height-open thoracic cord rules). */
const ARMS_NORMAL: Cond = { all: (["L", "R"] as const).flatMap((s) => [fn("mus", { side: s, groups: ARM, is: "normal" }), { not: fn("weakIn", { side: s, limb: "arm", definite: false }) }]) };

const SGN = (...g: string[]): Cond => fn("abn", { items: g.map((x) => ({ g: "/signs/" + x })) });
export const SYNDROME_RULES: LocRule[] = [
  // ------------------------------------------------------------ hemispheres / deep nuclei
  L("LOC-SUB-003", "side", { all: [sign("SIGN.HEMISENSORY_FACE_BODY_SAME_SIDE"), { not: fn("weakIn", { side: "S" }) }, { not: sign("SIGN.APHASIA", "any") }] },
    "Hemihipoestesia {S_f} de cara, brazo y pierna sin debilidad: núcleo ventral posterior del tálamo {s} (VPL/VPM; síndrome sensitivo puro).",
    "{S} face-arm-leg sensory loss without weakness: {s} ventral posterior thalamus (VPL/VPM; pure sensory syndrome).",
    { level: "subcortical", lesionSide: "contra", prior: 0.5, lesion_pattern: "focal",
      structure: { atlas_id: "sub.{s}.vpl", es: "Tálamo {s}, núcleo ventral posterior (VPL/VPM)", en: "{s} thalamus, ventral posterior nucleus (VPL/VPM)" },
      syndrome: { code: "SYN.PURE_SENSORY_THALAMIC", es: "Síndrome sensitivo puro (talámico)", en: "Pure sensory (thalamic) syndrome" },
      territory: vt("terr.pca.{s}.thalamoperforating", "ACP {s_f}, ramas talámicas (pequeño vaso)", "{s} PCA thalamic branches (small vessel)"),
      explains: HEMI_SENSORY,
      contradicts: [{ when: sign("SIGN.UMN_PATTERN", "any"), kind: "incompatible" }, { when: sign("SIGN.HORNER", "any"), kind: "incompatible" }],
      discriminators: [{ id: "DSC-CORTICAL_SENSORY", weight: -1 }],
      highlight: [{ atlas_id: "sub.{s}.vpl", role: "lesion" }, { atlas_id: "sub.{s}.vpm", role: "lesion" }, { atlas_id: "sub.{s}.thalamus", role: "lesion" },
        { atlas_id: "bs.midbrain.{s}.medial_lemniscus", role: "pathway", order: 1 }, { atlas_id: "bs.midbrain.{s}.spinothalamic_tract", role: "pathway", order: 2 },
        { atlas_id: "terr.pca.{s}.thalamoperforating", role: "territory" }],
      camera: { focus: "sub.{s}.thalamus", view: "superior" }, layers: ["subcortical"],
      suggest: [{ pointer: "/sensory/cortical", es: "Estereognosia/grafestesia: si están alteradas, considerar corteza parietal.", en: "Stereognosis/graphesthesia: if impaired, consider parietal cortex." }] }),

  L("LOC-SUB-005", "side", { all: [sign("SIGN.HEMISENSORY_FACE_BODY_SAME_SIDE"), weakAny("S"), { not: sign("SIGN.APHASIA", "any") }, { not: sign("SIGN.NEGLECT", "any") }] },
    "Hemiparesia y hemihipoestesia {S_f} de cara, brazo y pierna sin afasia ni negligencia: región talamocapsular {s} (tálamo ventral posterior + brazo posterior de la cápsula interna; síndrome sensitivomotor). Con hemianopsia homónima: territorio de la coroidea anterior.",
    "{S} hemiparesis and face-arm-leg sensory loss without aphasia or neglect: {s} thalamocapsular region (ventral posterior thalamus + internal capsule posterior limb; sensorimotor syndrome). With homonymous hemianopia: anterior choroidal territory.",
    { level: "subcortical", lesionSide: "contra", prior: 0, lesion_pattern: "focal",
      structure: { atlas_id: "wm.{s}.internal_capsule_posterior_limb", es: "Región talamocapsular {s_f} (tálamo y brazo posterior de la cápsula interna)", en: "{s} thalamocapsular region (thalamus and internal capsule posterior limb)" },
      syndrome: { code: "SYN.SENSORIMOTOR_LACUNAR", es: "Síndrome sensitivomotor", en: "Sensorimotor syndrome" },
      territory: vt("terr.mca.{s}.lenticulostriate", "Perforantes lenticuloestriadas / talamogeniculadas (lado {s})", "{s} lenticulostriate / thalamogeniculate perforators"),
      explains: [...hemi("S"), ...HEMI_SENSORY, "/cranial_nerves/II/visual_fields#{S}"],
      contradicts: [],
      discriminators: [{ id: "DSC-CORTICAL_SIGNS", weight: -1 }, { id: "DSC-CORTICAL_SENSORY", weight: -1 }],
      highlight: [{ atlas_id: "wm.{s}.internal_capsule_posterior_limb", role: "lesion" }, { atlas_id: "sub.{s}.vpl", role: "lesion" }, { atlas_id: "sub.{s}.thalamus", role: "lesion" },
        { atlas_id: "terr.mca.{s}.lenticulostriate", role: "territory" }],
      camera: { focus: "sub.{s}.thalamus", view: "superior" }, layers: ["subcortical"] }),

  // 0.19.0: rest tremor, or slowness with another parkinsonian sign, also fire it (slowness alone is often weakness).
  L("LOC-SUB-004", "side", { all: [{ any: [fn("rigidity"), SGN("movement/rest_tremor/{S}"), { all: [SGN("movement/bradykinesia/{S}"),
      { any: [SGN("face/hypomimia", "movement/pull_test", "gait/freezing", "movement/rest_tremor/*"), fn("rigidity", { side: "L" }), fn("rigidity", { side: "R" }), { val: "/gait/pattern", in: ["parkinsonian"] }] }] }] }, { not: sign("SIGN.UMN_PATTERN") }] },
    "Rigidez, temblor de reposo o bradicinesia {S_lado} (± marcha parkinsoniana, hipomimia o habla hipocinética) sin signos piramidales: sistema nigroestriado {s} (sustancia negra–estriado); en la enfermedad de Parkinson es bilateral y asimétrico, peor en el lado contralateral al más afectado.",
    "{S} rigidity, rest tremor or bradykinesia (± parkinsonian gait or hypokinetic speech) without pyramidal signs: {s} nigrostriatal system; bilateral and asymmetric in Parkinson's disease.",
    { level: "subcortical", lesionSide: "contra", prior: 1, lesion_pattern: "diffuse",
      structure: { atlas_id: "bs.midbrain.{s}.substantia_nigra", es: "Vía nigroestriada {s_f} (sustancia negra y estriado)", en: "{s} nigrostriatal pathway (substantia nigra and striatum)" },
      syndrome: { code: "SYN.PARKINSONISM", es: "Síndrome parkinsoniano (rígido-acinético)", en: "Parkinsonian (akinetic-rigid) syndrome" }, territory: null,
      explains: ["/motor/tone/**", "/gait/**", "/speech/*", "/coordination/rapid_alternating/*", "/reflexes/frontal_release/glabellar", "/cranial_nerves/eom/vertical_gaze_palsy"],
      contradicts: [{ when: fn("weakIn", { side: "S" }), kind: "incompatible" }, { when: fn("sensoryDeficit", { side: "S" }), kind: "incompatible" }],
      highlight: [{ atlas_id: "bs.midbrain.{s}.substantia_nigra", role: "lesion" }, { atlas_id: "sub.{s}.putamen", role: "lesion" }, { atlas_id: "sub.{s}.caudate", role: "pathway", order: 1 },
        { atlas_id: "sub.{s}.globus_pallidus", role: "pathway", order: 2 }, { atlas_id: "sub.{s}.subthalamic_nucleus", role: "pathway", order: 3 }],
      camera: { focus: "sub.{s}.putamen", view: "superior" }, layers: ["subcortical", "brainstem"],
      suggest: [{ pointer: "/cranial_nerves/eom/vertical_gaze_palsy", es: "Mirada vertical: su paresia orienta a parkinsonismo atípico (PSP).", en: "Vertical gaze: palsy points to atypical parkinsonism (PSP)." }] },
    // Rest tremor on its own: likely, not certain (essential, dystonic and drug-induced tremor can look alike).
    [{ when: { not: { any: [fn("rigidity"), SGN("movement/bradykinesia/{S}", "face/hypomimia", "movement/pull_test", "gait/freezing"), { val: "/gait/pattern", in: ["parkinsonian"] }] } }, set: { cap: 0.6 } }]),

  L("LOC-CTX-004", "side", { all: [{ val: "/cranial_nerves/II/visual_fields/pattern", in: HEMIANOPIA }, { val: "/cranial_nerves/II/visual_fields/hemifield", in: ["{S}"] },
    { not: fn("weakIn", { side: "S" }) }, { not: fn("weakIn", { side: "O" }) }] },
    "Hemianopsia homónima {S_f} sin déficit motor: vía visual {s_f} por detrás del quiasma, lo más frecuente la corteza occipital (calcarina). Una cuadrantanopsia sola también es occipital en la mayoría de los casos; los signos temporales o parietales acompañantes orientan a la radiación óptica.",
    "{S} homonymous hemianopia without motor deficit: {s} visual pathway behind the chiasm, most often the occipital (calcarine) cortex. An isolated quadrantanopia is also occipital in most cases; accompanying temporal or parietal signs point to the optic radiation.",
    { level: "cortex", lesionSide: "contra", prior: 0.5, clearSign: true, lesion_pattern: "focal",
      structure: { atlas_id: "ctx.{s}.pericalcarine", es: "Corteza occipital {s_f} (calcarina)", en: "{s} occipital (calcarine) cortex" },
      syndrome: { code: "SYN.OCCIPITAL_HEMIANOPIA", es: "Hemianopsia homónima occipital", en: "Occipital homonymous hemianopia" },
      territory: vt("terr.pca.{s}.occipital", "ACP {s_f}, ramas occipitales", "{s} PCA occipital branches"),
      explains: ["/cranial_nerves/II/visual_fields", "/cranial_nerves/II/visual_extinction", "/mental_status/language/reading"],
      contradicts: [{ when: { val: "/cranial_nerves/II/rapd", in: ["L", "R"] }, kind: "incompatible" }],
      // the field pattern itself localizes (Blumenfeld KCC 11.2): macular sparing → occipital; quadrantanopia → radiation (variants below)
      discriminators: [{ id: "DSC-VF_MACULAR_SPARING", weight: 3 }, { id: "DSC-VF_QUADRANTANOPIA", weight: 3 }],
      highlight: [{ atlas_id: "ctx.{s}.pericalcarine", role: "lesion" }, { atlas_id: "ctx.{s}.cuneus", role: "lesion" }, { atlas_id: "ctx.{s}.lingual", role: "lesion" },
        { atlas_id: "wm.{s}.optic_tract", role: "pathway", order: 1 }, { atlas_id: "sub.{s}.lateral_geniculate", role: "pathway", order: 2 }, { atlas_id: "wm.{s}.optic_radiation", role: "pathway", order: 3 },
        { atlas_id: "terr.pca.{s}.occipital", role: "territory" }],
      camera: { focus: "ctx.{s}.lobe_occipital", view: "medial_{s}" }, layers: ["cortex", "vessels"] },
    [{ when: { val: "/cranial_nerves/II/visual_fields/pattern", in: ["homonymous_superior_quadrantanopia"] }, set: {
      level: "visual_pathway", sublevel: "retrochiasmal",
      structure: { atlas_id: "ctx.{s}.pericalcarine", es: "Corteza occipital {s_f} (banco inferior de la calcarina) o asa de Meyer (radiación óptica temporal)", en: "{s} occipital cortex (lower calcarine bank) or Meyer's loop (temporal optic radiation)" },
      syndrome: { code: "SYN.SUPERIOR_QUADRANTANOPIA", es: "Cuadrantanopsia homónima superior", en: "Superior homonymous quadrantanopia" },
      highlight: [{ atlas_id: "ctx.{s}.pericalcarine.inferior_bank", role: "lesion" }, { atlas_id: "wm.{s}.optic_radiation_meyer", role: "lesion" }],
      camera: { focus: "wm.{s}.optic_radiation_meyer", view: "lateral_{s}" } } },
    { when: { val: "/cranial_nerves/II/visual_fields/pattern", in: ["homonymous_inferior_quadrantanopia"] }, set: {
      level: "visual_pathway", sublevel: "retrochiasmal",
      structure: { atlas_id: "ctx.{s}.pericalcarine", es: "Corteza occipital {s_f} (banco superior de la calcarina) o radiación óptica parietal", en: "{s} occipital cortex (upper calcarine bank) or parietal optic radiation" },
      syndrome: { code: "SYN.INFERIOR_QUADRANTANOPIA", es: "Cuadrantanopsia homónima inferior", en: "Inferior homonymous quadrantanopia" },
      highlight: [{ atlas_id: "ctx.{s}.pericalcarine.superior_bank", role: "lesion" }, { atlas_id: "wm.{s}.optic_radiation_parietal", role: "lesion" }],
      camera: { focus: "wm.{s}.optic_radiation_parietal", view: "lateral_{s}" } } }]),

  // ---- prechiasmal and chiasmal visual loss (Blumenfeld 3e KCC 11.2; evidence/rules/LOC-VIS-001.json, LOC-VIS-002.json)
  L("LOC-VIS-001", "side", { any: [{ all: [{ val: "/cranial_nerves/II/visual_fields/pattern", in: ["monocular_loss", "central_scotoma", "altitudinal_superior", "altitudinal_inferior"] }, { val: "/cranial_nerves/II/visual_fields/eye", in: ["{S}"] }] },
      { all: [{ val: "/cranial_nerves/II/rapd", in: ["{S}"] }, { val: "/cranial_nerves/II/acuity/{S}", in: ["reduced", "light_perception", "no_light_perception"] }] }] },
    "Pérdida visual monocular {S_f} (escotoma, defecto altitudinal o agudeza reducida con defecto pupilar aferente): nervio óptico {s} (o retina si no hay defecto pupilar aferente).",
    "{S} monocular visual loss (scotoma, altitudinal defect or reduced acuity with an afferent pupillary defect): {s} optic nerve (or retina without an afferent pupillary defect).",
    { level: "cranial_nerve", lesionSide: "ipsi", prior: 0.5, lesion_pattern: "focal",
      structure: { atlas_id: "cn.2.{s}.nerve", es: "Nervio óptico {s}", en: "{s} optic nerve" },
      syndrome: { code: "SYN.OPTIC_NERVE", es: "Afectación del nervio óptico", en: "Optic nerve involvement" }, territory: null,
      never: ["/cranial_nerves/II/visual_fields=bitemporal_hemianopia|binasal_hemianopia|homonymous_hemianopia|homonymous_superior_quadrantanopia|homonymous_inferior_quadrantanopia"],
      explains: ["/cranial_nerves/II/acuity/{S}", "/cranial_nerves/II/acuity_measured/{S}", "/cranial_nerves/II/rapd#{S}", "/cranial_nerves/II/visual_fields#{S}", "/cranial_nerves/II/fundus/{S}"],
      contradicts: [],
      discriminators: [{ id: "DSC-VF_MONOCULAR", weight: 2 }, { id: "DSC-RAPD_SAME", weight: 3 }],
      highlight: [{ atlas_id: "cn.2.{s}.nerve", role: "lesion" }], camera: { focus: "cn.2.{s}.nerve", view: "inferior" }, layers: ["cranial_nerves"] }),
  L("LOC-VIS-002", "none", { val: "/cranial_nerves/II/visual_fields/pattern", in: ["bitemporal_hemianopia"] },
    "Hemianopsia bitemporal: quiasma óptico (con frecuencia compresión selar: adenoma de hipófisis, meningioma, craneofaringioma).",
    "Bitemporal hemianopia: optic chiasm (often sellar compression: pituitary adenoma, meningioma, craniopharyngioma).",
    { level: "cranial_nerve", lesionSide: "midline", prior: 0.5, lesion_pattern: "focal",
      structure: { atlas_id: "cn.2.m.chiasm", es: "Quiasma óptico", en: "Optic chiasm" },
      syndrome: { code: "SYN.CHIASMAL", es: "Síndrome quiasmático", en: "Chiasmal syndrome" }, territory: null,
      explains: ["/cranial_nerves/II/visual_fields", "/cranial_nerves/II/acuity/*", "/cranial_nerves/II/fundus/*"],
      contradicts: [],
      discriminators: [{ id: "DSC-VF_BITEMPORAL", weight: 4 }],
      highlight: [{ atlas_id: "cn.2.m.chiasm", role: "lesion" }], camera: { focus: "cn.2.m.chiasm", view: "inferior" }, layers: ["cranial_nerves"] }),

  L("LOC-CTX-005", "side", { all: [{ any: [sign("SIGN.HEMIPARESIS_LEG_GT_ARM"), { all: [sign("SIGN.MONOPARESIS_LEG"), sign("SIGN.UMN_PATTERN")] }] }] },
    "Paresia {S_f} de predominio crural con signos de primera motoneurona: corteza frontal medial (paracentral) {s_f}, territorio de la arteria cerebral anterior; apoyan la liberación frontal, la abulia y la incontinencia urinaria. Sin esos signos, el predominio crural es más a menudo subcortical o de tronco que cortical.",
    "{S} leg-predominant weakness with UMN signs: {s} medial frontal (paracentral) cortex, anterior cerebral artery territory; frontal release, abulia and urinary incontinence support it. Without them, leg predominance is more often subcortical or brainstem than cortical.",
    { level: "cortex", lesionSide: "contra", prior: 0, lesion_pattern: "focal",
      structure: { atlas_id: "ctx.{s}.paracentral", es: "Corteza frontal medial {s_f} (lóbulo paracentral)", en: "{s} medial frontal cortex (paracentral lobule)" },
      syndrome: { code: "SYN.ACA", es: "Síndrome de la arteria cerebral anterior", en: "Anterior cerebral artery syndrome" },
      territory: vt("terr.aca.{s}.main", "ACA {s_f}", "{s} ACA"),
      gyri: { es: "Corteza frontal medial {s_f}", en: "{s} medial frontal cortex", medial: true },
      never: ["/reflexes/frontal_release/grasp/{O}"],
      explains: [...hemi("S").filter((p) => !p.includes("lower_face")), "/reflexes/frontal_release/**", "/mental_status/**", "/sphincters/bladder", "/sensory/**/{S}"],
      contradicts: [{ when: { val: "/cranial_nerves/II/visual_fields/pattern", in: HEMIANOPIA }, kind: "incompatible" }, { when: { val: "/cranial_nerves/VII/lower_face/{S}", in: ["weak"] }, kind: "soft" },
        // 0.9.2 (MedBot 0.9.1 §3): pain/temperature loss on the side OPPOSITE to the paresis cannot come from the hemisphere contralateral to the paresis → crossed pattern = hemicord.
        { when: { any: [abn("/sensory/regions/pain_temp/**/{O}"), fn("bodyPain", { side: "O" })] }, kind: "hard" },
        // 0.14.0 (ALG-F-10), 0.14.1: «clearly weak» = ≤ 3/5 (a 4/5 other leg is not bilateral; PR #29 review I2). The other leg clearly weak too is a bilateral process (cord, both paracentral lobules or nerves), not one hemisphere.
        { when: fn("weakIn", { side: "O", limb: "leg", maxBase: 3 }), kind: "hard" }],
      discriminators: [{ id: "DSC-FRONTAL_RELEASE", weight: 1 }],
      highlight: [{ atlas_id: "ctx.{s}.paracentral", role: "lesion" }, { atlas_id: "ctx.{s}.superiorfrontal", role: "lesion" }, { atlas_id: "terr.aca.{s}.main", role: "territory" },
        { atlas_id: "wm.{s}.corona_radiata", role: "pathway", order: 1 }, { atlas_id: "wm.{s}.internal_capsule_posterior_limb", role: "pathway", order: 2 }],
      camera: { focus: "ctx.{s}.paracentral", view: "medial_{s}" }, layers: ["cortex", "vessels"],
      suggest: [{ pointer: "/sensory/regions/proprioception/L4/{S}", always: true, with: ["LOC-SC-008"], es: "Propiocepción y vibración por dermatomas en la pierna débil: pérdida ipsilateral = hemimédula (Brown-Séquard); normal o cortical = corteza.", en: "Proprioception and vibration by dermatome on the weak leg: ipsilateral loss = hemicord (Brown-Séquard); normal or cortical = cortex." },
        { pointer: "/sensory/regions/pain_temp/L4/{O}", always: true, with: ["LOC-SC-008"], es: "Dolor y temperatura por niveles en el lado opuesto a la pierna débil: pérdida contralateral = hemimédula; una pérdida disociada (sin tacto) la apoya.", en: "Pain/temperature by level on the side opposite the weak leg: contralateral loss = hemicord; dissociated loss (touch spared) supports it." }] },
    // 0.9.0 (NeuroQA Brown-Séquard shortcut): an ISOLATED crural monoparesis with UMN signs (no frontal release, mental status,
    // sphincter, cortical or any sensory finding) cannot separate paracentral cortex from an ipsilateral thoracic hemicord (LOC-SC-006)
    // → approximate, capped 0.55 (two-way differential; DISCRIMINATE asks for the sensation that decides).
    [// 0.26.0: the anterior cerebral artery gives a transcortical motor aphasia; a perisylvian type is left for the middle cerebral territory. An anomic one does not localize, so it takes nothing away.
      { when: { any: [{ val: "/mental_status/language/aphasia_type", in: ["broca", "wernicke", "global", "conduction", "transcortical_sensory", "mixed_transcortical"] }, abn("/mental_status/language/repetition", "/mental_status/language/comprehension")] },
      set: { never: ["/reflexes/frontal_release/grasp/{O}", "/mental_status/language/**"], once: ["/mental_status/language/**"] } },
      { when: { all: [sign("SIGN.MONOPARESIS_LEG"), { not: abn("/sensory/**", "/reflexes/frontal_release/**", "/mental_status/**", "/cranial_nerves/**", "/speech/**", "/coordination/**") }] }, // 0.9.2: incontinence alone does not lift the cap (MedBot 0.9.1 §3)
      set: { cap: 0.55, approximate: true } }]),

  // ------------------------------------------------------------ brainstem (S = side of the cranial nerve = lesion side)
  L("LOC-BS-011", "side", { all: [{ val: "/cranial_nerves/eom/cn3_palsy/{S}", in: ["partial", "complete"] }, weakAny("O")] },
    "III par {S_lado} con hemiparesia {O_f}: mesencéfalo ventral {s} (fascículo del III y pedúnculo cerebral; síndrome de Weber). Si hay ataxia/temblor contralateral, núcleo rojo (Benedikt).",
    "{S} CN III palsy with {O} hemiparesis: {s} ventral midbrain (CN III fascicle and cerebral peduncle; Weber syndrome). Contralateral ataxia/tremor: red nucleus (Benedikt).",
    { level: "brainstem", sublevel: "midbrain", lesionSide: "ipsi", prior: 0, lesion_pattern: "focal",
      structure: { atlas_id: "bs.midbrain.{s}.cn3_fascicle", es: "Mesencéfalo ventral {s} (fascículo del III + pedúnculo cerebral)", en: "{s} ventral midbrain (CN III fascicle + cerebral peduncle)" },
      syndrome: { code: "SYN.WEBER", es: "Síndrome de Weber (mesencefálico ventral)", en: "Weber syndrome (ventral midbrain)" },
      territory: vt("terr.pca.{s}.thalamoperforating", "Ramas mesencefálicas paramedianas (ACP/basilar distal, lado {s})", "{s} paramedian midbrain branches (PCA/distal basilar)"),
      never: ["/cranial_nerves/pupils/*/{O}"],
      explains: ["/cranial_nerves/eom/cn3_palsy/{S}", "/cranial_nerves/eyelids/ptosis/{S}", "/cranial_nerves/pupils/**", "/cranial_nerves/eom/diplopia", ...hemi("O")],
      contradicts: [{ when: sign("SIGN.HORNER", "any"), kind: "incompatible" }],
      highlight: [{ atlas_id: "bs.midbrain.{s}.cn3_fascicle", role: "lesion" }, { atlas_id: "bs.midbrain.{s}.oculomotor_nucleus", role: "pathway", order: 0 }, { atlas_id: "cn.3.{s}.nerve", role: "pathway", order: 2 },
        ...CST_BS("midbrain"), { atlas_id: "bs.midbrain.{s}.red_nucleus", role: "lesion", when: { any: [fn("ataxia", { side: "O" }), fn("anyVal", { pointers: ["/coordination/finger_nose/{O}"], in: ["dysmetria", "intention_tremor"] })] } },
        { atlas_id: "terr.pca.{s}.thalamoperforating", role: "territory" }],
      camera: { focus: "bs.midbrain.{s}.cn3_fascicle", view: "anterior" }, layers: ["brainstem", "vessels"] }),

  // Right-way eyes (evidence/rules/LOC-CTX-010.json): horizontal gaze palsy TOWARD the hemiparetic side {S} (eyes look away from the weakness)
  // = contralateral hemisphere: frontal eye field + motor cortex or their white matter. Mirror of the pontine «wrong-way eyes» in LOC-BS-023.
  L("LOC-CTX-010", "side", { all: [{ val: "/cranial_nerves/eom/horizontal_gaze_palsy", in: ["{S}"] }, weakAny("S")] },
    "Paresia de la mirada hacia el lado {S_f} con hemiparesia {S_f} (los ojos miran al lado contrario de la debilidad): hemisferio {s} (campo ocular frontal y corteza motora o su sustancia blanca).",
    "Gaze palsy toward the {S} side with {S} hemiparesis (eyes look away from the weakness): {s} hemisphere (frontal eye field and motor cortex or their white matter).",
    { level: "cortex", lesionSide: "contra", prior: 0, lesion_pattern: "focal",
      structure: { atlas_id: "ctx.{s}.caudalmiddlefrontal", es: "Corteza frontal {s_f} (campo ocular frontal y corteza motora) o sustancia blanca subyacente", en: "{s} frontal cortex (frontal eye field and motor cortex) or underlying white matter" },
      syndrome: null, territory: vt("terr.mca.{s}.main", "ACM {s_f}", "{s} MCA"),
      gyri: { es: "Corteza frontal {s_f} o sustancia blanca subyacente", en: "{s} frontal cortex or underlying white matter" },
      explains: ["/cranial_nerves/eom/horizontal_gaze_palsy", "/cranial_nerves/eom/gaze_deviation", ...hemi("S")],
      contradicts: [],
      highlight: [{ atlas_id: "ctx.{s}.caudalmiddlefrontal", role: "lesion" }, { atlas_id: "ctx.{s}.precentral", role: "lesion" }, { atlas_id: "terr.mca.{s}.main", role: "territory" }],
      camera: { focus: "ctx.{s}.caudalmiddlefrontal", view: "lateral_{s}" }, layers: ["cortex", "vessels"] }),

  // Bálint (evidence/rules/LOC-CTX-011.json, Blumenfeld 3e KCC 19.12 p. 925): the full triad — simultanagnosia, optic ataxia and ocular apraxia —
  // = bilateral dorsolateral parieto-occipital association cortex (dorsal «where?» stream), most often MCA–PCA watershed. Partial features stay
  // with the coarse COG-VIS-BALINT (Blumenfeld: isolated features occur without the full syndrome).
  L("LOC-CTX-011", "none", { all: [abn("/mental_status/visuospatial/simultanagnosia"), abn("/mental_status/visuospatial/optic_ataxia"), abn("/mental_status/visuospatial/ocular_apraxia")] },
    "Síndrome de Bálint completo (simultanagnosia, ataxia óptica y apraxia ocular): corteza de asociación parieto-occipital dorsolateral bilateral (vía visual dorsal «¿dónde?»).",
    "Full Bálint syndrome (simultanagnosia, optic ataxia and ocular apraxia): bilateral dorsolateral parieto-occipital association cortex (dorsal «where?» visual stream).",
    { level: "cortex", sublevel: "parieto_occipital", lesionSide: "bilateral", prior: 0, lesion_pattern: "focal",
      structure: { atlas_id: "ctx.l.superiorparietal", es: "Corteza parieto-occipital dorsolateral bilateral", en: "Bilateral dorsolateral parieto-occipital cortex" },
      syndrome: { code: "SYN.BALINT", es: "Síndrome de Bálint", en: "Bálint syndrome" },
      territory: null,
      explains: ["/mental_status/visuospatial/**", "/cranial_nerves/II/visual_fields/**"],
      contradicts: [],
      highlight: [...BILAT("ctx.{x}.superiorparietal"), ...BILAT("ctx.{x}.inferiorparietal"), ...BILAT("ctx.{x}.lateraloccipital"),
        ...["l", "r"].map((x) => ({ atlas_id: `ctx.${x}.precuneus`, role: "candidate" as const }))],
      camera: { focus: "ctx.l.superiorparietal", view: "superior" }, layers: ["cortex"] }),

  L("LOC-BS-022", "side", { val: "/cranial_nerves/eom/ino/{S}", in: ["present"] },
    "Oftalmoplejía internuclear {S_f} (aducción {S_f} limitada con nistagmo del ojo abductor y convergencia conservada): fascículo longitudinal medial {s} en la protuberancia o el mesencéfalo.",
    "{S} internuclear ophthalmoplegia (impaired {S} adduction, abducting-eye nystagmus, convergence spared): {s} medial longitudinal fasciculus in the pons or midbrain.",
    { level: "brainstem", sublevel: "pons", lesionSide: "ipsi", prior: 0.5, clearSign: true, lesion_pattern: "focal",
      structure: { atlas_id: "bs.pons.{s}.medial_longitudinal_fasciculus", es: "Fascículo longitudinal medial {s}", en: "{s} medial longitudinal fasciculus" },
      syndrome: { code: "SYN.INO", es: "Oftalmoplejía internuclear", en: "Internuclear ophthalmoplegia" }, territory: null,
      explains: ["/sphincters/bladder", "/cranial_nerves/eom/ino/**", "/cranial_nerves/eom/nystagmus", "/cranial_nerves/eom/diplopia", "/cranial_nerves/eom/skew_deviation", "/cranial_nerves/eom/horizontal_gaze_palsy"],
      contradicts: [],
      highlight: [{ atlas_id: "bs.pons.{s}.medial_longitudinal_fasciculus", role: "lesion" }, { atlas_id: "bs.midbrain.{s}.medial_longitudinal_fasciculus", role: "lesion" },
        { atlas_id: "bs.pons.{o}.abducens_nucleus", role: "pathway", order: 1 }, { atlas_id: "bs.midbrain.{s}.oculomotor_nucleus", role: "pathway", order: 2 }],
      camera: { focus: "bs.pons.{s}.medial_longitudinal_fasciculus", view: "posterior" }, layers: ["brainstem"],
      suggest: [{ pointer: "/cranial_nerves/eom/ino", es: "Explorar el otro ojo: la OIN bilateral es muy sugestiva de lesión desmielinizante.", en: "Examine the other eye: bilateral INO strongly suggests a demyelinating lesion." }] }),

  L("LOC-BS-023", "side", { all: [{ any: [{ val: "/cranial_nerves/eom/cn6_palsy/{S}", in: ["partial", "complete"] }, { val: "/cranial_nerves/VII/forehead/{S}", in: ["weak"] },
      // Foville (evidence/rules/LOC-BS-023.json): horizontal gaze palsy TOWARD the lesion with contralateral hemiparesis = «wrong-way eyes» of the pons
      // (a hemispheric lesion gives a palsy AWAY from the lesion, i.e. toward the hemiparetic side: that is LOC-CRS-061 / CTX rules).
      { val: "/cranial_nerves/eom/horizontal_gaze_palsy", in: ["{S}"] }] }, weakAny("O")] },
    "VI y/o VII periférico {S_lado} con hemiparesia {O_f}: protuberancia ventrocaudal {s_f} (fascículos del VI/VII y vía corticoespinal; Millard-Gubler). Con paresia de la mirada hacia ese lado: Foville.",
    "{S} CN VI and/or peripheral VII with {O} hemiparesis: {s} ventrocaudal pons (CN VI/VII fascicles and corticospinal tract; Millard-Gubler). With gaze palsy to that side: Foville.",
    { level: "brainstem", sublevel: "pons", lesionSide: "ipsi", prior: 0, lesion_pattern: "focal",
      structure: { atlas_id: "bs.pons.{s}.cn6_fascicle", es: "Protuberancia ventrocaudal {s_f} (fascículos del VI/VII + vía corticoespinal)", en: "{s} ventrocaudal pons (CN VI/VII fascicles + corticospinal tract)" },
      syndrome: { code: "SYN.MILLARD_GUBLER", es: "Síndrome de Millard-Gubler (pontino ventral)", en: "Millard-Gubler syndrome (ventral pons)" }, territory: null,
      explains: ["/sphincters/bladder", "/cranial_nerves/eom/cn6_palsy/{S}", "/cranial_nerves/eom/diplopia", "/cranial_nerves/eom/horizontal_gaze_palsy", "/cranial_nerves/VII/**/{S}", ...hemi("O")],
      contradicts: [],
      highlight: [{ atlas_id: "bs.pons.{s}.cn6_fascicle", role: "lesion" }, { atlas_id: "bs.pons.{s}.cn7_fascicle", role: "lesion", when: { val: "/cranial_nerves/VII/forehead/{S}", in: ["weak"] } },
        { atlas_id: "bs.pons.{s}.abducens_nucleus", role: "pathway", order: 0 }, { atlas_id: "cn.6.{s}.nerve", role: "pathway", order: 2 }, ...CST_BS("pons")],
      camera: { focus: "bs.pons.{s}.corticospinal_tract", view: "anterior" }, layers: ["brainstem"] }),

  L("LOC-CB-001", "side", { all: [sign("SIGN.APPENDICULAR_ATAXIA"), { not: sign("SIGN.CROSSED_SENSORY_FACE_BODY") }] },
    "Ataxia apendicular {S_f} con fuerza y sensibilidad profunda conservadas: hemisferio cerebeloso {s} o sus pedúnculos (lesión del mismo lado).",
    "{S} appendicular ataxia with preserved strength and deep sensation: {s} cerebellar hemisphere or its peduncles (ipsilateral lesion).",
    { level: "cerebellum", lesionSide: "ipsi", prior: 0, lesion_pattern: "focal",
      structure: { atlas_id: "cb.{s}.hemisphere", es: "Hemisferio cerebeloso {s}", en: "{s} cerebellar hemisphere" },
      syndrome: { code: "SYN.CEREBELLAR_HEMISPHERE", es: "Síndrome cerebeloso hemisférico", en: "Cerebellar hemispheric syndrome" },
      territory: vt("terr.pica.{s}.main", "PICA o ACS (lado {s})", "{s} PICA or SCA"),
      never: ["/coordination/*/{O}", "/gait/lateropulsion#{O}", "/gait/*/{O}"],
      explains: ["/coordination/**", "/cranial_nerves/eom/nystagmus", "/cranial_nerves/eom/skew_deviation", "/gait/**", "/speech/*", "/motor/tone/*/{S}"],
      contradicts: [{ when: sign("SIGN.UMN_PATTERN", "any"), kind: "incompatible" }],
      discriminators: [{ id: "DSC-HIT_ABNORMAL", weight: -1.5 }, { id: "DSC-HIT_NORMAL", weight: 0.5 }, { id: "DSC-SKEW", weight: 0.5 }, { id: "DSC-NYST_CENTRAL", weight: 0.5 }],
      highlight: [{ atlas_id: "cb.{s}.hemisphere", role: "lesion" }, { atlas_id: "cb.{s}.dentate_nucleus", role: "lesion" }, { atlas_id: "bs.midbrain.{s}.superior_cerebellar_peduncle", role: "pathway", order: 1 },
        { atlas_id: "bs.pons.{s}.middle_cerebellar_peduncle", role: "pathway", order: 2 }, { atlas_id: "bs.medulla.{s}.inferior_cerebellar_peduncle", role: "pathway", order: 3 }, { atlas_id: "terr.pica.{s}.main", role: "territory" }],
      camera: { focus: "cb.{s}.hemisphere", view: "posterior" }, layers: ["subcortical", "brainstem"] }),

  // ------------------------------------------------------------ isolated cranial nerves
  // generated from the CN family table (families/cn.ts)
  CN("LOC-CN-003"), CN("LOC-CN-006"), CN("LOC-CN-007"),

  // 0.5.1 (MedBot review, pending): isolated central facial palsy — lower face weak, forehead and eye closure CONFIRMED normal.
  L("LOC-CN-009", "side", { all: [{ val: "/cranial_nerves/VII/lower_face/{S}", in: ["weak"] }, { val: "/cranial_nerves/VII/forehead/{S}", in: ["normal"] }, { val: "/cranial_nerves/VII/eye_closure/{S}", in: ["normal"] }, { not: fn("weakIn", { side: "S" }) }] },
    "Debilidad facial inferior {S_f} con frente y cierre ocular conservados: parálisis facial central. Lado y sistema claros (lesión {s}); altura no determinable: corteza motora facial/opérculo frontal o corona radiada/rodilla de la cápsula interna, y más raramente tronco alto. Si es de inicio agudo, requiere valoración urgente.",
    "{S} lower facial weakness sparing forehead and eye closure: central facial palsy. Side and system are clear ({s} lesion); height not determinable: facial motor cortex/frontal operculum or corona radiata/internal capsule genu, rarely upper brainstem. If acute, needs urgent assessment.",
    { frame: "system_side", level: "hemisphere", lesionSide: "contra", prior: 1, lesion_pattern: "focal",
      structure: { atlas_id: "ctx.{s}.precentral.face", es: "Corteza motora facial / opérculo frontal {s_f} o corona radiada–rodilla de la cápsula interna", en: "{s} facial motor cortex / frontal operculum or corona radiata–internal capsule genu" },
      syndrome: { code: "SYN.CENTRAL_FACIAL", es: "Parálisis facial central", en: "Central facial palsy" }, territory: null,
      explains: ["/cranial_nerves/VII/lower_face/{S}", "/cranial_nerves/VII/automatic_voluntary_dissociation/{S}"],
      contradicts: [{ when: abn("/cranial_nerves/VII/taste_anterior/{S}", "/cranial_nerves/VII/hyperacusis/{S}"), kind: "incompatible" }],
      highlight: [{ atlas_id: "ctx.{s}.precentral.face", role: "lesion" }, { atlas_id: "ctx.{s}.parsopercularis", role: "lesion" }, { atlas_id: "wm.{s}.corona_radiata", role: "candidate" }, { atlas_id: "wm.{s}.internal_capsule_genu", role: "candidate" }, { atlas_id: "bs.pons.{s}.corticobulbar_tract", role: "candidate" }],
      camera: { focus: "ctx.{s}.precentral.face", view: "lateral_{s}" }, layers: ["cortex", "subcortical"],
      suggest: [{ pointer: "/motor/groups/*/{O}", es: "Fuerza y reflejos de brazo y pierna {O_f}, y Babinski: ¿hemiparesia asociada?", en: "{O} arm and leg strength, reflexes and plantar: associated hemiparesis?" },
        { pointer: "/mental_status/language/fluency", es: "Lenguaje y disartria: afasia sugiere corteza dominante.", en: "Language and dysarthria: aphasia suggests dominant cortex." },
        { pointer: "/cranial_nerves/II/visual_fields", es: "Campo visual y signos de tronco: orientan la altura.", en: "Visual fields and brainstem signs help set the height." }] }),

  CN("LOC-CN-008"),
  L("LOC-BS-024", "none", { all: [{ any: [{ val: "/cranial_nerves/eom/nystagmus/present", in: ["present"] }, { val: "/gait/lateropulsion", in: ["L", "R"] }, { val: "/gait/pattern", in: ["vestibular"] }] },
    { any: [{ val: "/cranial_nerves/eom/skew_deviation", in: ["present"] }, { val: "/cranial_nerves/eom/nystagmus/type", in: ["vertical_upbeat", "vertical_downbeat", "torsional", "gaze_evoked"] },
      { val: "/cranial_nerves/eom/nystagmus/fast_phase", in: ["direction_changing", "up", "down"] },
      { all: [{ val: "/cranial_nerves/VIII/head_impulse/L", in: ["normal"] }, { val: "/cranial_nerves/VIII/head_impulse/R", in: ["normal"] }] }] }] },
    "Síndrome vestibular agudo con algún signo central en el HINTS (desviación oblicua, nistagmo vertical, evocado por la mirada o que cambia de dirección): tronco del encéfalo o cerebelo (circulación posterior) hasta demostrar lo contrario.",
    "Acute vestibular syndrome with a central HINTS sign (skew, vertical, gaze-evoked or direction-changing nystagmus): brainstem or cerebellum (posterior circulation) until proven otherwise.",
    { level: "brainstem", sublevel: "unspecified", lesionSide: "midline", prior: 0, lesion_pattern: "focal",
      structure: { atlas_id: "bs.pons.m.gross", es: "Tronco del encéfalo o cerebelo (vías vestibulares centrales)", en: "Brainstem or cerebellum (central vestibular pathways)" },
      syndrome: { code: "SYN.CENTRAL_AVS", es: "Síndrome vestibular agudo central", en: "Central acute vestibular syndrome" }, territory: null,
      explains: ["/cranial_nerves/eom/**", "/cranial_nerves/VIII/**", "/gait/**", "/coordination/**", "/speech/*"],
      contradicts: [],
      highlight: [{ atlas_id: "bs.pons.l.vestibular_nuclei", role: "lesion" }, { atlas_id: "bs.pons.r.vestibular_nuclei", role: "lesion" }, { atlas_id: "cb.m.vermis", role: "lesion" },
        { atlas_id: "bs.pons.l.medial_longitudinal_fasciculus", role: "pathway", order: 1 }, { atlas_id: "bs.pons.r.medial_longitudinal_fasciculus", role: "pathway", order: 1 }],
      camera: { focus: "bs.pons.m.gross", view: "posterior" }, layers: ["brainstem"],
      suggest: [{ pointer: "/coordination", es: "Dismetría, ataxia de tronco y pares bajos: precisan cerebelo frente a bulbo lateral.", en: "Dysmetria, truncal ataxia and lower cranial nerves: cerebellum vs lateral medulla." }] },
    // 0.26.0: ataxia of the limbs on both sides is not given to one midline lesion
    [{ when: { all: [abn("/coordination/*/L"), abn("/coordination/*/R")] }, set: { never: ["/coordination/*/L", "/coordination/*/R"] } }]),

  // ------------------------------------------------------------ spinal cord
  L("LOC-SC-004", "none", { all: [fn("bilatUmn", { limbs: "legs" }), { any: [fn("weakIn", { side: "L", limb: "arm", definite: false }), fn("weakIn", { side: "R", limb: "arm", definite: false }),
    fn("bilatUmn", { limbs: "arms" }), abn("/sensory/regions/*/C5/*", "/sensory/regions/*/C6/*", "/sensory/regions/*/C7/*", "/sensory/regions/*/C8/*", "/sensory/regions/*/n.median/*", "/sensory/regions/*/n.ulnar/*")] }] },
    "Signos de primera motoneurona en ambas piernas con afectación de los brazos (debilidad, Hoffmann, hipoestesia en manos o reflejos invertidos): médula cervical (mielopatía); el nivel lo marcan los segmentos con signos de segunda motoneurona.",
    "Bilateral leg UMN signs with arm involvement (weakness, Hoffmann, hand numbness or inverted reflexes): cervical cord (myelopathy); the level is set by segments with LMN signs.",
    { level: "spinal_cord", lesionSide: "bilateral", span: { from: "C4", to: "C6" }, prior: 0.5, lesion_pattern: "transverse",
      structure: { atlas_id: "sc.{from}.m.cord", es: "Médula cervical {range} (mielopatía)", en: "Cervical cord {range} (myelopathy)" },
      syndrome: { code: "SYN.CERVICAL_MYELOPATHY", es: "Mielopatía cervical", en: "Cervical myelopathy" }, territory: null,
      explains: ["/motor/**", "/reflexes/**", "/sensory/**", "/coordination/**", "/gait/**", "/sphincters/*"],
      // ALG-B-13: brisk knees with both ankle jerks lost and a stocking sensory loss: the cord does not produce the distal part (associated polyneuropathy).
      contradicts: [{ when: abn("/cranial_nerves/**", "/mental_status/**", "/speech/*"), kind: "incompatible" },
        { when: { all: [fn("distalSensoryBilateral"), fn("abn", { items: [{ g: "/reflexes/deep_tendon/achilles/L", v: ["0", "1+"] }] }), fn("abn", { items: [{ g: "/reflexes/deep_tendon/achilles/R", v: ["0", "1+"] }] })] }, kind: "incompatible" }],
      discriminators: [{ id: "DSC-SENSORY_ANY", weight: 1 }, { id: "DSC-BULBAR_LMN", weight: -3 }, { id: "DSC-ARMS_GT_LEGS", weight: -1 }, { id: "DSC-SUSPENDED", weight: -1 }],
      highlight: [{ atlas_id: "sc.{from}.m.cord", role: "lesion" }, ...BILAT("sc.{from}.{x}.lateral_corticospinal"), ...BILAT("sc.{from}.{x}.fasciculus_cuneatus"), ...BILAT("sc.{from}.{x}.ventral_horn")],
      spans: [{ tract: "lateral_corticospinal", side: "l", role: "pathway", whole: true }, { tract: "lateral_corticospinal", side: "r", role: "pathway", whole: true }],
      camera: { focus: "sc.{from}.m.cord", view: "posterior" }, layers: ["spinal_cord"],
      suggest: [{ pointer: "/reflexes/deep_tendon/brachioradialis", es: "Reflejo estilorradial invertido: sitúa la lesión en C5–C6.", en: "Inverted brachioradialis reflex: places the lesion at C5–C6." },
        { pointer: "/cranial_nerves/XII", es: "Lengua (atrofia/fasciculaciones) y reflejo maseterino: si están alterados, pensar en enfermedad de motoneurona, no en mielopatía.", en: "Tongue and jaw jerk: if abnormal, think motor neuron disease rather than myelopathy." }] }),

  // D-0.13.1: the height-open arm also needs a cord-compatible sensory distribution (sttOnly: vibration/position EXAMINED normal, no saddle,
  // stocking, nerve-territory, root-only (L5–S5) or one-sided pattern) and proximal weakness in both legs (a distal-only deficit is a nerve/root picture).
  // ALG-B-03: an acute anterior spinal artery infarct is often examined before a level is mapped (flaccid, areflexic, mute
  // plantars: spinal shock). Paraparesis + pain/temperature loss with touch, vibration and position spared + both arms examined
  // normal → anterior thoracic cord, height open (saddle pain + touch loss with vibration spared is a cauda pattern: not enough).
  L("LOC-SC-005", "none", { all: [fn("weakIn", { side: "L", limb: "leg" }), fn("weakIn", { side: "R", limb: "leg" }),
      { any: [{ all: [sign("SIGN.DISSOCIATED_SENSORY_LOSS", "any"), fn("level", { modalities: ["pain_temp"] })] }, { all: [ARMS_NORMAL, fn("sttOnly"), fn("legWeakProx")] },
        // D-0.13.1 (N15): pain/temperature loss with touch normal, vibration/position NOT abnormal (they may be unexamined) and a cord-compatible
        // distribution: SC-005 returns as a rival of the capped cauda; when vibration/position are unexamined it is capped 0.6 and approximate (variant below).
        { all: [ARMS_NORMAL, fn("dissocPT"), fn("cordDistribution"), fn("legWeakProx"), { not: { any: [{ val: "/sensory/overall/vibration", in: ["abnormal"] }, { val: "/sensory/overall/proprioception", in: ["abnormal"] }] } }] }] }] },
    "Paraparesia con nivel termoalgésico y vibración/posición conservadas: síndrome medular anterior {range} (dos tercios anteriores: vía corticoespinal, espinotalámica y astas anteriores).",
    "Paraparesis with a pain/temperature level and preserved vibration/position: anterior cord syndrome {range} (anterior two thirds: corticospinal, spinothalamic tracts and anterior horns).",
    { level: "spinal_cord", lesionSide: "bilateral", span: "transverse", prior: 0, lesion_pattern: "anterior_cord",
      structure: { atlas_id: "sc.{from}.m.cord", es: "Médula anterior {range}", en: "Anterior cord {range}" },
      syndrome: { code: "SYN.ANTERIOR_CORD", es: "Síndrome medular anterior", en: "Anterior cord syndrome" }, territory: null,
      explains: ["/motor/**", "/reflexes/**", "/sensory/**", "/gait/**", "/sphincters/*"],
      contradicts: [],
      discriminators: [{ id: "DSC-DC_SPARED", weight: 1 }],
      highlight: [...BILAT("sc.{from}.{x}.lateral_corticospinal"), ...BILAT("sc.{from}.{x}.lateral_spinothalamic"), ...BILAT("sc.{from}.{x}.ventral_horn"),
        ...["l", "r"].map((x) => ({ atlas_id: `sc.{from}.${x}.fasciculus_gracilis`, role: "spared" as const }))],
      camera: { focus: "sc.{from}.m.cord", view: "anterior" }, layers: ["spinal_cord"] },
    [{ when: { not: fn("level", { modalities: ["pain_temp"] }) }, set: { cap: 0.8,
      structure: { atlas_id: "sc.t6.m.cord", es: "Médula anterior torácica, altura no determinable (falta nivel sensitivo)", en: "Anterior thoracic cord, height undetermined (no sensory level)" },
      highlight: [...BILAT("sc.t6.{x}.lateral_corticospinal"), ...BILAT("sc.t6.{x}.lateral_spinothalamic"), ...BILAT("sc.t6.{x}.ventral_horn")].map((h) => ({ ...h, role: "candidate" as const })),
      camera: { focus: "sc.t6.m.cord", view: "anterior" },
      suggest: [{ pointer: "/sensory/level/pain_temp", es: "Nivel sensitivo de dolor y temperatura en el tronco (pinchazo de abajo arriba): fija la altura de la lesión.", en: "Pain/temperature sensory level on the trunk (pinprick from below upwards): fixes the height of the lesion." }] } },
     // D-0.13.1: no level and no sensory regions (distribution unknown): cap 0.7 (MedBot preferred ≤0.7). Later variant overrides the 0.8 above.
     { when: { all: [{ not: fn("level", { modalities: ["pain_temp"] }) }, fn("noSensoryRegions")] }, set: { cap: 0.7 } },
     // D-0.13.1 (N15): vibration/position not examined: «spared» cannot be claimed, so at most 0.6 and approximate; prior −1.5 (the cauda keeps its −3 dissociation
     // penalty, so without this the cord would lead 0.6 vs 0.12 and be named alone): the two end level and the headline names both.
     { when: { all: [{ not: fn("level", { modalities: ["pain_temp"] }) }, { any: [{ not: { val: "/sensory/overall/vibration", in: ["normal", "abnormal"] } }, { not: { val: "/sensory/overall/proprioception", in: ["normal", "abnormal"] } }] }] }, set: { cap: 0.6, approximate: true, prior: -1.5 } }]),

  L("LOC-SC-006", "none", { all: [{ any: [fn("patternSpan"), { all: [fn("armsGtLegs"), { any: [sign("SIGN.UMN_PATTERN", "any"), fn("weakIn", { side: "L", limb: "leg", definite: false }), fn("weakIn", { side: "R", limb: "leg", definite: false }), sign("SIGN.SPHINCTER_DYSFUNCTION", "any")] }] }] }, fn("centralSpan")] },
    "Brazos más débiles que piernas y/o hipoestesia suspendida en capa: síndrome centromedular {range} (sustancia gris central y fibras más mediales de los haces).",
    "Arms weaker than legs and/or suspended (cape) sensory loss: central cord syndrome {range} (central grey matter and the most medial tract fibres).",
    { level: "spinal_cord", lesionSide: "bilateral", span: "params", prior: 0, lesion_pattern: "central_cord",
      structure: { atlas_id: "sc.{from}.m.cord", es: "Médula central {range}", en: "Central cord {range}" },
      syndrome: { code: "SYN.CENTRAL_CORD", es: "Síndrome centromedular", en: "Central cord syndrome" }, territory: null,
      explains: ["/motor/**", "/reflexes/**", "/sensory/**", "/gait/**", "/sphincters/*", "/coordination/**"],
      contradicts: [],
      discriminators: [{ id: "DSC-ARMS_GT_LEGS", weight: 1 }, { id: "DSC-SUSPENDED", weight: 1 }, { id: "DSC-SACRAL_SPARING", weight: 0.5 }],
      highlight: [{ atlas_id: "sc.{from}.m.anterior_white_commissure", role: "lesion" }, ...BILAT("sc.{from}.{x}.ventral_horn"), ...BILAT("sc.{from}.{x}.dorsal_horn")],
      camera: { focus: "sc.{from}.m.cord", view: "posterior" }, layers: ["spinal_cord"] }),

  L("LOC-SC-007", "none", { all: [sign("SIGN.DISSOCIATED_POSTERIOR_COLUMN", "any"), fn("bilatUmn", { limbs: "legs" })] },
    "Vibración/posición alteradas (Romberg) con signos piramidales en ambas piernas y termoalgesia conservada: cordones posteriores y laterales de la médula (patrón de degeneración combinada subaguda: déficit de B12/cobre).",
    "Impaired vibration/position (Romberg) with bilateral leg pyramidal signs and preserved pain/temperature: posterior and lateral columns (subacute combined degeneration pattern: B12/copper deficiency).",
    { level: "spinal_cord", lesionSide: "bilateral", span: { from: "C2", to: "T10" }, prior: 0, lesion_pattern: "posterior_cord",
      structure: { atlas_id: "sc.{from}.m.cord", es: "Cordones posteriores y laterales de la médula (cervicodorsal)", en: "Posterior and lateral columns (cervicothoracic cord)" },
      syndrome: { code: "SYN.SUBACUTE_COMBINED", es: "Síndrome cordonal posterior y lateral (degeneración combinada)", en: "Posterolateral column syndrome (subacute combined degeneration)" }, territory: null,
      explains: ["/sensory/**", "/gait/**", "/reflexes/**", "/motor/**", "/coordination/**"],
      contradicts: [],
      discriminators: [{ id: "DSC-ROMBERG", weight: 0.5 }],
      highlight: [...BILAT("sc.{from}.{x}.fasciculus_gracilis"), ...BILAT("sc.{from}.{x}.fasciculus_cuneatus"), ...BILAT("sc.{from}.{x}.lateral_corticospinal")],
      spans: [{ tract: "fasciculus_gracilis", side: "l", role: "lesion", whole: true }, { tract: "fasciculus_gracilis", side: "r", role: "lesion", whole: true },
        { tract: "lateral_corticospinal", side: "l", role: "lesion", whole: true }, { tract: "lateral_corticospinal", side: "r", role: "lesion", whole: true }],
      camera: { focus: "sc.{from}.m.cord", view: "posterior" }, layers: ["spinal_cord"] }),

  // ALG-B-07: bilateral leg UMN signs with both arms normal and no sensory level: thoracic cord, height
  // open (lateral corticospinal tracts below T1; Blumenfeld 3e p. 245). Its rivals are the cauda (no UMN signs) and both
  // paracentral lobules (LOC-CTX-012: frontal signs, no sensory or sphincter-level findings).
  L("LOC-SC-011", "none", { all: [fn("weakIn", { side: "L", limb: "leg", definite: false }), fn("weakIn", { side: "R", limb: "leg", definite: false }), ARMS_NORMAL,
      { not: fn("level") }, { not: fn("sttOnly") }, fn("bilatUmn", { limbs: "legs" })] }, // 0.14.1: UMN signs in both legs are required (a sphincter sign alone made a cauda a «thoracic cord»; MedBot B-1); pain/temperature loss with touch spared → LOC-SC-005
    "Paraparesia con signos de primera motoneurona en ambas piernas, brazos normales, sin nivel sensitivo y sin hallazgos supraespinales: médula torácica (vías corticoespinales laterales por debajo de T1), altura no determinable; el nivel sensitivo la fija.",
    "Paraparesis with bilateral leg upper motor neuron signs, normal arms, no sensory level and no supraspinal findings: thoracic cord (lateral corticospinal tracts below T1), height undetermined; a sensory level fixes it.",
    { frame: "system_side", level: "spinal_cord", lesionSide: "bilateral", span: "transverse", prior: 0, cap: 0.7, lesion_pattern: "transverse",
      structure: { atlas_id: "sc.t6.m.cord", es: "Médula torácica, o cervical con brazos aún normales (altura no determinable: falta nivel sensitivo)", en: "Thoracic cord, or cervical with still normal arms (height undetermined: no sensory level)" },
      syndrome: null, territory: null,
      explains: ["/motor/groups/*/*", "/motor/tone/lower_limb/*", "/reflexes/deep_tendon/patellar/*", "/reflexes/deep_tendon/achilles/*", "/reflexes/plantar/*", "/reflexes/clonus/**", "/reflexes/pyramidal_signs/**",
        "/sensory/**", "/sphincters/*", "/reflexes/superficial/**", "/gait/**", "/coordination/heel_shin/*"],
      // 0.14.1 (MedBot I-5, review I1): a cord below T1 cannot produce speech, cranial nerve, mental-status or arm-coordination findings.
      contradicts: [{ when: fn("abn", { items: [{ g: "/speech/**" }, { g: "/cranial_nerves/**" }, { g: "/mental_status/**" }, { g: "/coordination/finger_nose/*" }, { g: "/coordination/rebound/*" }] }), kind: "incompatible" }],
      discriminators: [{ id: "DSC-BILAT_UMN_LEGS", weight: 1 }, { id: "DSC-SPHINCTER", weight: 0.5 }, { id: "DSC-SACRAL_SPARING", weight: 0.5 },
        { id: "DSC-SADDLE", weight: -1.5 }, { id: "DSC-LEG_AREFLEXIA", weight: -1 }, { id: "DSC-POLYRADICULAR", weight: -1 }, { id: "DSC-LMN_BILATERAL_NO_UMN", weight: -1.5 },
        { id: "DSC-FRONTAL_RELEASE", weight: -1 }],
      highlight: [...BILAT("sc.t6.{x}.lateral_corticospinal")].map((h) => ({ ...h, role: "candidate" as const })),
      spans: [{ tract: "lateral_corticospinal", side: "l", role: "pathway", whole: true }, { tract: "lateral_corticospinal", side: "r", role: "pathway", whole: true }],
      camera: { focus: "sc.t6.m.cord", view: "posterior" }, layers: ["spinal_cord"],
      suggest: [{ pointer: "/sensory/level/pain_temp", es: "Nivel sensitivo en el tronco (pinchazo de abajo arriba): fija la altura de la lesión medular; sin nivel y con signos frontales, pensar en ambos lóbulos paracentrales.", en: "Sensory level on the trunk (pinprick from below upwards): fixes the height of a cord lesion; with no level and frontal signs, think of both paracentral lobules." },
        { pointer: "/reflexes/frontal_release", es: "Reflejos de liberación frontal, abulia: orientan a lesión frontal medial bilateral (meningioma parasagital, territorio de ambas cerebrales anteriores).", en: "Frontal release signs, abulia: point to a bilateral medial frontal lesion (parasagittal meningioma, bilateral ACA)." }] },
    // 0.14.1: with a supraspinal finding the thoracic cord is at most a partner candidate (another lesion must explain that finding): cap 0.3, approximate.
    [{ when: fn("abn", { items: [{ g: "/speech/**" }, { g: "/cranial_nerves/**" }, { g: "/mental_status/**" }, { g: "/coordination/finger_nose/*" }, { g: "/coordination/rebound/*" }] }), set: { cap: 0.3, approximate: true } }]),

  // ALG-F-10: both leg areas of the motor cortex on the medial frontal surface (parasagittal meningioma, bilateral ACA infarcts;
  // Blumenfeld 3e pp. 245–246). UMN signs in both legs with normal arms; frontal release, abulia and incontinence support it; a
  // sensory level or pain/temperature loss with touch spared cannot come from the cortex.
  L("LOC-CTX-012", "none", { all: [fn("weakIn", { side: "L", limb: "leg", definite: false }), fn("weakIn", { side: "R", limb: "leg", definite: false }), ARMS_NORMAL, fn("bilatUmn", { limbs: "legs" })] },
    "Paraparesia con signos de primera motoneurona en ambas piernas y brazos normales: además de la médula torácica, la corteza motora de las piernas en ambos lóbulos paracentrales (cara medial de los lóbulos frontales, territorio de ambas arterias cerebrales anteriores; p. ej. un meningioma parasagital). Apoyan la liberación frontal, la abulia y la incontinencia; un nivel sensitivo o una pérdida termoalgésica disociada la descartan.",
    "Paraparesis with bilateral leg upper motor neuron signs and normal arms: besides the thoracic cord, the leg motor cortex in both paracentral lobules (medial frontal surface, territory of both anterior cerebral arteries; e.g. a parasagittal meningioma). Frontal release, abulia and incontinence support it; a sensory level or dissociated pain/temperature loss rules it out.",
    { level: "cortex", sublevel: "medial_frontal", lesionSide: "bilateral", prior: -1, cap: 0.6, approximate: true, lesion_pattern: "focal", // 0.14.1: cap 0.6 + approximate unless ≥ 2 independent frontal signs (variant below)
      structure: { atlas_id: "ctx.l.paracentral", es: "Corteza frontal medial bilateral (ambos lóbulos paracentrales)", en: "Bilateral medial frontal cortex (both paracentral lobules)" },
      syndrome: { code: "SYN.PARASAGITTAL", es: "Síndrome parasagital (paraparesia cortical)", en: "Parasagittal syndrome (cortical paraparesis)" },
      territory: vt("terr.aca.l.main", "ACA de ambos lados", "both ACAs"),
      explains: ["/motor/groups/*/*", "/motor/tone/lower_limb/*", "/reflexes/deep_tendon/patellar/*", "/reflexes/deep_tendon/achilles/*", "/reflexes/plantar/*", "/reflexes/clonus/**", "/reflexes/pyramidal_signs/**",
        "/reflexes/frontal_release/**", "/mental_status/**", "/sphincters/bladder", "/gait/**",
        "/sensory/regions/**", "/sensory/overall/**"], // 0.14.1: the paracentral lobule also holds the leg sensory area (Blumenfeld p. 399, as LOC-CTX-005)
      contradicts: [{ when: fn("level"), kind: "incompatible" }, { when: fn("sttOnly"), kind: "incompatible" }, { when: fn("saddle"), kind: "incompatible" },
        { when: fn("anyVal", { pointers: ["/sphincters/anal_tone", "/sphincters/voluntary_anal_contraction"], in: ["reduced", "absent"] }), kind: "incompatible" }],
      discriminators: [{ id: "DSC-FRONTAL_RELEASE", weight: 1.5 }, { id: "DSC-SENSORY_ANY", weight: -1 }],
      highlight: [...BILAT("ctx.{x}.paracentral"), ...["l", "r"].map((x) => ({ atlas_id: `terr.aca.${x}.main`, role: "territory" as const }))],
      camera: { focus: "ctx.l.paracentral", view: "superior" }, layers: ["cortex", "vessels"],
      suggest: [{ pointer: "/reflexes/frontal_release", es: "Reflejos de liberación frontal (prensión, palmomentoniano) y abulia: apoyan la lesión frontal medial bilateral.", en: "Frontal release signs (grasp, palmomental) and abulia: support a bilateral medial frontal lesion." },
        { pointer: "/sensory/level/pain_temp", es: "Nivel sensitivo en el tronco: si lo hay, la lesión es medular.", en: "Sensory level on the trunk: if present, the lesion is in the cord." }] },
    // 0.14.1 (PR #29 review B1): one frontal sign (a grasp reflex alone) is not enough for a confident medial frontal call; frontal release AND an executive/mental-status finding (abulia…) are.
    [{ when: { atLeast: 2, of: [fn("abn", { items: [{ g: "/reflexes/frontal_release/**" }] }), fn("abn", { items: [{ g: "/mental_status/executive/**" }, { g: "/mental_status/cortical_signs/**" }, { g: "/mental_status/attention/**" }, { g: "/mental_status/memory/**" }] })] }, set: { cap: 0.95, approximate: false } }]),

  L("LOC-MN-001", "none", fn("alsPattern"),
    "Signos de segunda motoneurona (atrofia/fasciculaciones) en varias regiones ({regions}) junto a signos de primera motoneurona, sin alteración sensitiva: motoneuronas superior e inferior (patrón de enfermedad de motoneurona / ELA).",
    "LMN signs (atrophy/fasciculations) in several regions ({regions}) with UMN signs and no sensory change: upper and lower motor neurons (motor neuron disease / ALS pattern).",
    { level: "cns_unspecified", lesionSide: "bilateral", prior: 0, lesion_pattern: "diffuse",
      structure: { atlas_id: "", es: "Motoneuronas superior e inferior (corteza motora, vía corticoespinal, núcleos bulbares y astas anteriores)", en: "Upper and lower motor neurons (motor cortex, corticospinal tract, bulbar nuclei and anterior horns)" },
      syndrome: { code: "SYN.MOTOR_NEURON_DISEASE", es: "Síndrome de motoneurona superior e inferior (ELA)", en: "Upper + lower motor neuron syndrome (ALS)" }, territory: null,
      explains: ["/motor/**", "/reflexes/**", "/cranial_nerves/XII/**", "/cranial_nerves/IX_X/**", "/cranial_nerves/VII/**", "/cranial_nerves/V/jaw_motor/*", "/speech/*", "/gait/**"],
      contradicts: [],
      discriminators: [{ id: "DSC-SENSORY_ANY", weight: -2 }, { id: "DSC-BULBAR_LMN", weight: 1 }],
      highlight: [...BILAT("ctx.{x}.precentral"), ...BILAT("bs.medulla.{x}.hypoglossal_nucleus"), ...BILAT("sc.c6.{x}.ventral_horn"), ...BILAT("sc.l4.{x}.ventral_horn"),
        ...BILAT("bs.medulla.{x}.corticospinal_tract")],
      camera: { focus: "", view: "auto" }, layers: ["cortex", "brainstem", "spinal_cord"],
      suggest: [{ pointer: "/sensory", es: "Exploración sensitiva completa: una alteración sensitiva clara va en contra de ELA (pensar en afectación conjunta de médula y raíces).", en: "Full sensory exam: clear sensory loss argues against ALS (think myeloradiculopathy)." }] }),

  // ------------------------------------------------------------ peripheral, NMJ, muscle
  L("LOC-PNP-001", "none", { all: [fn("distalSensoryBilateral"), { not: fn("proximalSym") }] },
    "Alteración sensitiva distal en los dos pies (± manos): afectación difusa de los nervios periféricos, sensitivo-motora y dependiente de longitud (patrón polineuropático). Los aquíleos suelen estar disminuidos.",
    "Distal sensory loss in both feet (± hands): length-dependent sensorimotor polyneuropathy. Ankle jerks are usually reduced.",
    { level: "peripheral_nerve", lesionSide: "bilateral", prior: 1.5, lesion_pattern: "length_dependent",
      structure: { atlas_id: "", es: "Nervios periféricos, de forma difusa y dependiente de longitud (los más largos primero)", en: "Peripheral nerves, diffusely and length-dependent (longest first)" },
      syndrome: { code: "SYN.LENGTH_DEPENDENT_PNP", es: "Afectación de nervios periféricos dependiente de longitud (patrón polineuropático)", en: "Length-dependent polyneuropathy" }, territory: null,
      never: ["/sensory/level/*/*"],
      explains: ["/sensory/**", "/reflexes/deep_tendon/achilles/*", "/reflexes/deep_tendon/patellar/*", "/gait/**",
        ...["ankle_dorsiflexion", "hallux_extension", "ankle_eversion", "ankle_plantarflexion", "ankle_inversion", "finger_abduction", "thumb_abduction"].map((g) => `/motor/groups/${g}/*`), "/motor/atrophy/**"],
      contradicts: [{ when: sign("SIGN.UMN_PATTERN", "any"), kind: "incompatible" }, { when: fn("bilatUmn", { limbs: "legs" }), kind: "incompatible" }, { when: fn("level", { modalities: ["pain_temp", "light_touch"] }), kind: "incompatible" }],
      discriminators: [{ id: "DSC-SENSORY_LEVEL", weight: -1.5 }],
      highlight: [...BILAT("pns.lumbosacral.{x}.sural"), ...BILAT("pns.lumbosacral.{x}.tibial"), ...BILAT("pns.lumbosacral.{x}.superficial_peroneal")],
      camera: { focus: "", view: "auto" }, layers: ["peripheral_nerves"] },
    // 0.22.0: only root dermatomes recorded: two roots of the same level (or the cauda) cannot be told apart from it
    [{ when: fn("dermatomesOnly"), set: { cap: 0.5, approximate: true, structure: { atlas_id: "", es: "Nervios periféricos de los dos pies, o las raíces L5–S1 de los dos lados", en: "Peripheral nerves of both feet, or the L5–S1 roots on both sides" } } },
     // 0.23.0: vibration and position alone, with the ankle jerks not reduced: posterior columns or nerves (last: it wins)
     { when: fn("distalDcOnly"), set: { cap: 0.5, approximate: true, structure: { atlas_id: "", es: "Nervios periféricos de los dos pies, o cordones posteriores de la médula", en: "Peripheral nerves of both feet, or the posterior columns of the cord" } } }]),

  // ALG-F-09 (c): reflexes may still be present in the first days of Guillain-Barré; symmetric leg weakness without any central
  // marker or pyramidal sign keeps the polyradiculoneuropathy in the differential (approximate, capped; variant below).
  L("LOC-PNP-002", "none", { all: [fn("weakIn", { side: "L", limb: "leg" }), fn("weakIn", { side: "R", limb: "leg" }), { not: UMN_ANY },
      { any: [fn("areflexia"), { all: [fn("legSymmetry", { is: "symmetric" }), { not: fn("centralMarker") }, KEPT_LEG_DTR, fn("legWeakProx", { distal: true })] }] }] },
    "Debilidad simétrica de las cuatro extremidades o de las piernas, proximal y distal, con arreflexia generalizada (al principio los reflejos pueden estar aún conservados) y sin nivel sensitivo: afectación difusa de raíces y nervios periféricos (patrón de Guillain-Barré si es aguda).",
    "Symmetric proximal and distal weakness with generalized areflexia (reflexes may still be present early on) and no sensory level: polyradiculoneuropathy (Guillain-Barré pattern if acute).",
    { level: "peripheral_nerve", lesionSide: "bilateral", prior: 0, lesion_pattern: "polyradicular",
      structure: { atlas_id: "", es: "Raíces y nervios periféricos, de forma difusa", en: "Roots and peripheral nerves, diffusely (polyradiculoneuropathy)" },
      syndrome: { code: "SYN.POLYRADICULONEUROPATHY", es: "Afectación difusa de raíces y nervios (Guillain-Barré)", en: "Polyradiculoneuropathy (Guillain-Barré)" }, territory: null,
      explains: ["/motor/**", "/reflexes/deep_tendon/**", "/sensory/**", "/cranial_nerves/VII/**", "/cranial_nerves/IX_X/**", "/gait/**", "/coordination/*/*"],
      contradicts: [{ when: fn("level", { modalities: ["pain_temp", "light_touch"] }), kind: "incompatible" }, { when: sign("SIGN.SPHINCTER_DYSFUNCTION", "any"), kind: "soft" },
        // ALG-F-09 (c): kept reflexes are expected-finding-absent (soft), never a hard exclusion.
        { when: KEPT_LEG_DTR, kind: "soft" }],
      // 0.7.0 MedBot batch-03 P0 #7/#8 (pending): normal sensation and bilateral facial weakness with ptosis argue for NMJ/muscle.
      discriminators: [{ id: "DSC-PROXIMAL_WEAK", weight: 1 }, { id: "DSC-SENSORY_LEVEL", weight: -2 }, { id: "DSC-SENSORY_ALL_NORMAL", weight: -0.5 }, // MedBot PR #8 #10: −1.5 → −0.5 (pure motor GBS, MMN)
        // ALG-B-03: pain/temperature loss with touch spared is an intrinsic cord sign (anterior cord, Blumenfeld 3e p. 292), not a neuropathy.
        { id: "DSC-DISSOCIATED_SENSORY", weight: -2 },
        // 0.13.0: saddle (S2–S5) sensory loss is a sacral-root or conus distribution (Blumenfeld 3e p. 332), not the diffuse pattern of
        // a polyradiculoneuropathy. Leonhard 2019 Box 1 does not name saddle loss; it lists bladder/bowel dysfunction at onset and a sharp
        // sensory level as features that cast doubt on GBS. The weight is review judgement.
        { id: "DSC-SADDLE", weight: -1.5 }],
      highlight: [...BILAT("pns.brachial.{x}.plexus"), ...BILAT("pns.lumbosacral.{x}.plexus"), { atlas_id: "pns.m.cauda_equina", role: "lesion" }, ...BILAT("cn.7.{x}.nerve").map((h) => ({ ...h, when: abn("/cranial_nerves/VII/**") }))],
      camera: { focus: "pns.m.cauda_equina", view: "posterior" }, layers: ["peripheral_nerves"],
      suggest: [{ pointer: "/cranial_nerves/IX_X", es: "Deglución, tos y función respiratoria: riesgo de insuficiencia respiratoria.", en: "Swallowing, cough and respiratory function: risk of respiratory failure." },
        { pointer: "/cranial_nerves/eom/vertical_gaze_palsy", always: true, with: ["LOC-BS-040"], es: "Con parálisis horizontal bilateral y tetraparesia flácida: explorar los movimientos oculares verticales y el parpadeo; conservados = enclaustramiento (protuberancia ventral) frente a afectación de raíces y nervios periféricos.", en: "With bilateral horizontal gaze palsy and flaccid tetraparesis: examine vertical eye movements and blinking; spared = locked-in syndrome (ventral pons) rather than polyradiculoneuropathy." },
        { pointer: "/reflexes/deep_tendon", always: true, with: ["LOC-NMJ-002", "LOC-PNP-002"], es: "Reexplorar reflejos y fuerza tras 10 s de contracción máxima: la facilitación (aumento) orienta a Lambert-Eaton frente a Guillain-Barré motor.", en: "Re-examine reflexes and strength after 10 s of maximal contraction: facilitation (increase) points to Lambert-Eaton rather than motor Guillain-Barré." }]
    },
    // MedBot 0.9.0 BS-040/PNP-002: with bilateral horizontal gaze palsy (pontine sign) the polyradiculoneuropathy is capped 0.6 so the locked-in stays in the differential.
    [{ when: { val: "/cranial_nerves/eom/horizontal_gaze_palsy", in: ["bilateral"] }, set: { cap: 0.6 } },
     // 0.10.0 (evidence/rules/LOC-PNP-002.json): areflexic weakness with an examined, entirely normal sensory exam is pure motor: motor GBS (AMAN)
     // and Lambert-Eaton both fit, and without timing or post-exercise facilitation they cannot be told apart → approximate, not localized.
     { when: DISCRIMINATORS["DSC-SENSORY_ALL_NORMAL"].when, set: { cap: 0.5, approximate: true } },
     // ALG-F-09 (c): without areflexia it is only an early-GBS possibility: below the areflexic pattern, approximate, capped.
     // D-0.13.1: prior −1.5 (MedBot PR #28 I-2, review judgement) and the branch needs proximal AND distal weakness in both legs (legWeakProx),
     // so a proximal myopathy (M04) or a bilateral foot drop is not given an early-GBS rival.
     { when: { not: fn("areflexia") }, set: { prior: -1.5, cap: 0.5, approximate: true } }]),

  L("LOC-NMJ-001", "none", abn("/fatigability/**"),
    "Debilidad fatigable (ptosis, diplopía, bulbar o de miembros): unión neuromuscular (patrón de miastenia gravis). Lo esperable es que las pupilas y la sensibilidad sean normales y los reflejos estén conservados o algo disminuidos.",
    "Fatigable weakness (ptosis, diplopia, bulbar or limb) with normal pupils and sensation and preserved (sometimes slightly reduced) reflexes: neuromuscular junction (myasthenia gravis pattern).",
    { level: "nmj", lesionSide: "bilateral", prior: 1, lesion_pattern: "diffuse",
      structure: { atlas_id: "", es: "Unión neuromuscular (de forma difusa)", en: "Neuromuscular junction (diffuse)" },
      syndrome: { code: "SYN.MYASTHENIC", es: "Síndrome miasténico", en: "Myasthenic syndrome" }, territory: null,
      explains: ["/fatigability/**", "/cranial_nerves/eyelids/**", "/cranial_nerves/eom/**", "/cranial_nerves/IX_X/**", "/cranial_nerves/VII/**", "/cranial_nerves/XI/**", "/speech/*", "/motor/groups/**"],
      contradicts: [{ when: abn("/cranial_nerves/pupils/**"), kind: "incompatible" }, { when: abn("/sensory/**"), kind: "incompatible" }, { when: UMN_ANY, kind: "incompatible" }],
      discriminators: [{ id: "DSC-REFLEXES_ABSENT", weight: -2 }],
      highlight: [], camera: { focus: "", view: "auto" }, layers: [],
      suggest: [{ pointer: "/cranial_nerves/IX_X", es: "Función bulbar y respiratoria: la crisis miasténica es una urgencia.", en: "Bulbar and respiratory function: myasthenic crisis is an emergency." }] }),

  L("LOC-MUS-001", "none", { all: [fn("proximalSym"), { not: UMN_ANY }] },
    "Debilidad proximal y simétrica de cinturas: músculo (patrón miopático). Lo esperable es sensibilidad normal y reflejos conservados o disminuidos en proporción a la debilidad.",
    "Symmetric proximal (limb-girdle) weakness: muscle (myopathic pattern). Expected: normal sensation and reflexes preserved or reduced in proportion to the weakness.",
    { level: "muscle", lesionSide: "bilateral", prior: 0, lesion_pattern: "diffuse",
      structure: { atlas_id: "", es: "Músculo (de forma difusa, de predominio proximal)", en: "Muscle (diffuse, proximal predominance)" },
      syndrome: { code: "SYN.MYOPATHY", es: "Síndrome miopático", en: "Myopathic syndrome" }, territory: null,
      explains: ["/motor/groups/**", "/motor/atrophy/**", "/motor/scapular_winging/*", "/reflexes/deep_tendon/**", "/gait/**", "/motor/tone/**", "/cranial_nerves/XI/**"],
      contradicts: [{ when: abn("/sensory/**"), kind: "incompatible" }, // 0.21.0: muscle disease never makes reflexes brisk
        ...(["L", "R"] as const).map((side) => ({ when: fn("dtrIs", { side, reflexes: ["biceps", "brachioradialis", "triceps", "patellar", "achilles"], is: "brisk" }), kind: "incompatible" as const }))],
      discriminators: [{ id: "DSC-FATIGABLE", weight: -2 }, { id: "DSC-REFLEXES_ABSENT", weight: -2 }],
      highlight: [], camera: { focus: "", view: "auto" }, layers: [] },
    [{ when: { any: (["L", "R"] as const).map((side) => fn("dtrIs", { side, reflexes: ["biceps", "brachioradialis", "triceps", "patellar", "achilles"], is: "brisk" })) }, set: { cap: 0.4, approximate: true } }]),

  PN("LOC-PN-050"),
];
