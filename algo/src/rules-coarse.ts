// Ruleset 0.2.2 — coarse fallback layer (safety net, all `pending` MedBot). One rule per abnormal-finding family maps the
// finding to the coarsest correct level + side + registry ancestor. Used only when no specific rule fired (engine: specific
// always outrank coarse; coarse-only confidence capped at COARSE_CAP). Text: «hallazgo poco específico → nivel X».
import { fn, type Cond, type HL, type LocRule } from "./dsl.ts";

type Item = { g: string; v?: unknown[]; obj?: Record<string, unknown> };
const abn = (items: Item[], exclude?: string[]): Cond => fn("abn", { items, ...(exclude ? { exclude } : {}) });
const R = "rules-coarse.ts (0.2.2, pending MedBot)";
export const CATCH_ALL = "LOC-CRS-099";

interface Spec {
  id: string; side: boolean; items: Item[]; exclude?: string[]; fam: [string, string]; label: [string, string];
  level: string; sublevel?: string; lesionSide: LocRule["hyp"]["lesionSide"]; prior: number; atlas?: string; hl?: HL[]; explains?: string[];
  span?: LocRule["hyp"]["span"]; when?: Cond; pattern?: string; contradicts?: LocRule["hyp"]["contradicts"];
}
const C = (x: Spec): LocRule => ({
  id: x.id, stage: "localize", forEach: x.side ? "side" : "none", coarse: true, validation: "pending", review: R,
  when: x.when ?? abn(x.items, x.exclude),
  text: { es: `Hallazgo poco específico (${x.fam[0]}) → nivel más concreto que permite la exploración: ${x.label[0]}.`,
    en: `Non-specific finding (${x.fam[1]}) → most specific level the exam supports: ${x.label[1]}.` },
  hyp: { level: x.level, ...(x.sublevel ? { sublevel: x.sublevel } : {}), lesionSide: x.lesionSide, prior: x.prior, lesion_pattern: x.pattern ?? "focal",
    ...(x.span ? { span: x.span } : {}),
    structure: { atlas_id: x.atlas ?? "", es: x.label[0], en: x.label[1] }, syndrome: null, territory: null,
    explains: x.explains ?? x.items.map((i) => i.g), contradicts: x.contradicts ?? [],
    highlight: x.hl ?? (x.atlas ? [{ atlas_id: x.atlas, role: "lesion" }] : []),
    camera: { focus: x.atlas ?? "", view: "auto" }, layers: [] },
});
const UMN_ITEMS: Item[] = [{ g: "/reflexes/plantar/{S}" }, { g: "/reflexes/clonus/*/{S}" }, { g: "/reflexes/pyramidal_signs/*/{S}" },
  { g: "/motor/tone/*/{S}", v: ["spastic"] }, { g: "/motor/ashworth/*/{S}" }, { g: "/motor/maintenance/*/{S}" },
  { g: "/reflexes/deep_tendon/*/{S}", v: ["3+", "4+"] }, { g: "/reflexes/superficial/abdominal_*/{S}" }, { g: "/reflexes/superficial/cremasteric/{S}" }];
const LMN_ITEMS: Item[] = [{ g: "/motor/groups/*/{S}" }, { g: "/reflexes/deep_tendon/*/{S}", v: ["0", "1+"] }, { g: "/motor/atrophy/*/{S}" },
  { g: "/motor/fasciculations/*/{S}" }, { g: "/motor/tone/*/{S}", v: ["reduced"] }, { g: "/motor/scapular_winging/{S}" },
  { g: "/gait/heel_walk/{S}" }, { g: "/gait/toe_walk/{S}" }];
const CST: HL[] = [{ atlas_id: "wm.{s}.internal_capsule_posterior_limb", role: "pathway", order: 1 }, { atlas_id: "bs.pons.{s}.corticospinal_tract", role: "pathway", order: 2 },
  { atlas_id: "bs.medulla.{s}.corticospinal_tract", role: "pathway", order: 3 }];
const cn = (id: string, n: string, items: Item[], es: string, en: string): LocRule => C({ id, side: true, items, fam: [es, en], level: "cranial_nerve", lesionSide: "ipsi", prior: -0.3,
  atlas: `cn.${n}.{s}.nerve`, label: [`nervio ${es} {s_lado} o su núcleo en el tronco`, `{s} ${en} nerve or its brainstem nucleus`] });

export const COARSE_RULES: LocRule[] = [
  C({ id: "LOC-CRS-001", side: true, items: [...UMN_ITEMS, { g: "/motor/groups/*/{S}" }], fam: ["debilidad o signos piramidales", "weakness or pyramidal signs"],
    level: "cns_unspecified", lesionSide: "contra", prior: -0.5, hl: CST, explains: [...UMN_ITEMS.map((i) => i.g), "/motor/**/{S}", "/reflexes/**/{S}", "/gait/*"],
    label: ["vía piramidal hacia el hemicuerpo {S}: hemisferio o tronco {s}, o médula del lado {S}", "pyramidal pathway to the {S} body: {s} hemisphere or brainstem, or {S} spinal cord"] }),
  C({ id: "LOC-CRS-002", side: true, items: LMN_ITEMS, fam: ["debilidad o signos de segunda motoneurona", "weakness or lower motor neuron signs"],
    level: "pns_unspecified", lesionSide: "ipsi", prior: -0.3, explains: LMN_ITEMS.map((i) => i.g),
    label: ["nervio periférico, plexo o raíz {s_lado} (o asta anterior)", "{s} peripheral nerve, plexus or root (or anterior horn)"] }),
  C({ id: "LOC-CRS-003", side: false, items: [{ g: "/motor/groups/*/L" }], when: { all: [abn([{ g: "/motor/groups/*/L" }]), abn([{ g: "/motor/groups/*/R" }])] },
    fam: ["debilidad bilateral", "bilateral weakness"], level: "undetermined", lesionSide: "bilateral", prior: -0.6, pattern: "diffuse",
    explains: ["/motor/**", "/reflexes/deep_tendon/**", "/gait/*", "/fatigability/**"],
    label: ["afectación bilateral: médula, nervios periféricos, unión neuromuscular o músculo", "bilateral involvement: spinal cord, peripheral nerves, neuromuscular junction or muscle"] }),
  C({ id: "LOC-CRS-010", side: true, items: [{ g: "/sensory/regions/*/*/{S}" }, { g: "/sensory/positive/*/{S}" }], fam: ["alteración sensitiva", "sensory change"],
    level: "pns_unspecified", lesionSide: "ipsi", prior: -0.3, explains: ["/sensory/regions/*/*/{S}", "/sensory/positive/*/{S}", "/sensory/overall/*"],
    label: ["nervio periférico o raíz {s_lado} (o vía sensitiva central)", "{s} peripheral nerve or root (or central sensory pathway)"] }),
  C({ id: "LOC-CRS-011", side: true, items: [{ g: "/sensory/cortical/*/{S}" }, { g: "/sensory/extinction/{S}" }, { g: "/sensory/patterns/*", obj: { side: "{S}" } }],
    fam: ["sensibilidad cortical o hemicorporal", "cortical or hemibody sensory change"], level: "hemisphere", lesionSide: "contra", prior: 0, atlas: "ctx.{s}.lobe_parietal",
    explains: ["/sensory/cortical/*/{S}", "/sensory/extinction/{S}", "/sensory/patterns/*", "/sensory/overall/*"],
    label: ["hemisferio {s_f} (corteza parietal o tálamo)", "{s} hemisphere (parietal cortex or thalamus)"] }),
  C({ id: "LOC-CRS-012", side: false, items: [{ g: "/sensory/**" }, { g: "/sphincters/*" }, { g: "/reflexes/superficial/anal/*" }, { g: "/reflexes/superficial/bulbocavernosus/*" }],
    fam: ["alteración sensitiva o esfinteriana sin lado", "sensory or sphincter change without side"], level: "undetermined", lesionSide: "bilateral", prior: -1,
    label: ["médula espinal, cola de caballo o nervios periféricos (nivel no determinable)", "spinal cord, cauda equina or peripheral nerves (level not determinable)"] }),
  cn("LOC-CRS-020", "1", [{ g: "/cranial_nerves/I/**/{S}" }], "olfatorio", "olfactory"),
  C({ id: "LOC-CRS-021", side: true, items: [{ g: "/cranial_nerves/II/acuity/{S}" }, { g: "/cranial_nerves/II/acuity_measured/{S}" }, { g: "/cranial_nerves/II/fundus/{S}" },
    { g: "/cranial_nerves/II/rapd", v: ["{S}"] }, { g: "/cranial_nerves/II/visual_fields", obj: { eye: "{S}" } }], fam: ["visión de un ojo", "monocular vision"],
    level: "cranial_nerve", sublevel: "optic_nerve", lesionSide: "ipsi", prior: -0.3, atlas: "cn.2.{s}.nerve", label: ["ojo o nervio óptico {s_lado}", "{s} eye or optic nerve"] }),
  C({ id: "LOC-CRS-022", side: true, items: [{ g: "/cranial_nerves/II/visual_fields", obj: { hemifield: "{S}" } }], fam: ["defecto homónimo del campo visual", "homonymous field defect"],
    level: "visual_pathway", sublevel: "retrochiasmal", lesionSide: "contra", prior: 0, atlas: "wm.{s}.optic_radiation",
    label: ["vía visual retroquiasmática {s_f}", "{s} retrochiasmal visual pathway"] }),
  C({ id: "LOC-CRS-023", side: false, items: [{ g: "/cranial_nerves/II/visual_fields", obj: { pattern: "bitemporal_hemianopia" } }], fam: ["hemianopsia bitemporal", "bitemporal hemianopia"],
    level: "visual_pathway", sublevel: "chiasm", lesionSide: "midline", prior: 0, atlas: "cn.2.m.chiasm", label: ["quiasma óptico", "optic chiasm"] }),
  C({ id: "LOC-CRS-024", side: true, items: [{ g: "/cranial_nerves/pupils/*/{S}" }, { g: "/cranial_nerves/eyelids/ptosis/{S}" }, { g: "/cranial_nerves/eom/cn3_palsy/{S}" }],
    fam: ["pupila, párpado o III par", "pupil, eyelid or CN III"], level: "cranial_nerve", lesionSide: "ipsi", prior: -0.3, atlas: "cn.3.{s}.nerve",
    label: ["III par {s_lado}, vía simpática o mesencéfalo", "{s} CN III, sympathetic pathway or midbrain"] }),
  cn("LOC-CRS-025", "4", [{ g: "/cranial_nerves/eom/cn4_palsy/{S}" }], "troclear (IV)", "trochlear (IV)"),
  cn("LOC-CRS-026", "6", [{ g: "/cranial_nerves/eom/cn6_palsy/{S}" }], "abducens (VI)", "abducens (VI)"),
  C({ id: "LOC-CRS-027", side: true, items: [{ g: "/cranial_nerves/eom/ino/{S}" }, { g: "/cranial_nerves/eom/horizontal_gaze_palsy", v: ["{S}"] }, { g: "/gait/lateropulsion", v: ["{S}"] }],
    fam: ["movimientos oculares o lateropulsión", "eye movements or lateropulsion"], level: "brainstem", sublevel: "pons", lesionSide: "ipsi", prior: 0,
    atlas: "bs.pons.{s}.medial_longitudinal_fasciculus", label: ["tronco del encéfalo {s_lado}", "{s} brainstem"] }),
  C({ id: "LOC-CRS-028", side: false, items: [{ g: "/cranial_nerves/eom/*" }, { g: "/cranial_nerves/eom/*/*" }, { g: "/cranial_nerves/VIII/weber" }, { g: "/cranial_nerves/IX_X/*" },
    { g: "/cranial_nerves/XII/*" }, { g: "/cranial_nerves/V/jaw_deviation" }, { g: "/cranial_nerves/pupils/anisocoria_greater_in" }, { g: "/cranial_nerves/II/visual_fields" },
    { g: "/cranial_nerves/II/visual_extinction" }, { g: "/reflexes/jaw_jerk" }, { g: "/speech/*" }],
    fam: ["pares craneales u oculomotricidad sin lado", "cranial nerve or eye-movement finding without side"], level: "brainstem", sublevel: "unspecified", lesionSide: "midline", prior: -0.8,
    atlas: "bs.pons.m.gross", label: ["tronco del encéfalo o pares craneales (lado no determinable)", "brainstem or cranial nerves (side not determinable)"] }),
  cn("LOC-CRS-029", "5", [{ g: "/cranial_nerves/V/*/{S}" }, { g: "/cranial_nerves/V/*/*/*/{S}" }], "trigémino (V)", "trigeminal (V)"),
  // 0.5.1 (MedBot review, pending): central = lower face weak with forehead AND eye closure not weak; peripheral = forehead/eye closure
  // weak or taste/hyperacusis altered. Lower face alone: central first, peripheral only as a low alternative (CRS-036), ruled out when
  // forehead and eye closure are both confirmed normal.
  C({ id: "LOC-CRS-030", side: true, items: [{ g: "/cranial_nerves/VII/lower_face/{S}" }],
    when: { all: [fn("abn", { items: [{ g: "/cranial_nerves/VII/lower_face/{S}" }] }), { not: { val: "/cranial_nerves/VII/forehead/{S}", in: ["weak"] } }, { not: { val: "/cranial_nerves/VII/eye_closure/{S}", in: ["weak"] } }] },
    explains: ["/cranial_nerves/VII/lower_face/{S}"],
    fam: ["debilidad facial inferior", "lower facial weakness"], level: "hemisphere", lesionSide: "contra", prior: 0, atlas: "wm.{s}.internal_capsule_genu",
    label: ["vía corticobulbar {s_f} (corteza motora facial, corona radiada/cápsula interna o tronco alto)", "{s} corticobulbar pathway (facial motor cortex, corona radiata/internal capsule or upper brainstem)"] }),
  C({ id: "LOC-CRS-031", side: true, items: [{ g: "/cranial_nerves/VII/forehead/{S}" }, { g: "/cranial_nerves/VII/eye_closure/{S}" }, { g: "/cranial_nerves/VII/taste_anterior/{S}" }, { g: "/cranial_nerves/VII/hyperacusis/{S}" }],
    explains: ["/cranial_nerves/VII/*/{S}"], fam: ["facial (VII)", "facial (VII)"], level: "cranial_nerve", lesionSide: "ipsi", prior: -0.3, atlas: "cn.7.{s}.nerve",
    label: ["nervio facial (VII) {s_lado} o su núcleo en el tronco", "{s} facial nerve (VII) or its brainstem nucleus"] }),
  C({ id: "LOC-CRS-036", side: true, items: [{ g: "/cranial_nerves/VII/lower_face/{S}" }, { g: "/cranial_nerves/VII/automatic_voluntary_dissociation/{S}" }],
    explains: ["/cranial_nerves/VII/lower_face/{S}", "/cranial_nerves/VII/automatic_voluntary_dissociation/{S}"], fam: ["debilidad facial inferior aislada", "isolated lower facial weakness"],
    level: "cranial_nerve", lesionSide: "ipsi", prior: -0.8, atlas: "cn.7.{s}.nerve",
    contradicts: [{ when: { all: [{ val: "/cranial_nerves/VII/forehead/{S}", in: ["normal"] }, { val: "/cranial_nerves/VII/eye_closure/{S}", in: ["normal"] }] }, kind: "incompatible" }],
    label: ["nervio facial (VII) {s_lado} (parálisis periférica parcial o incipiente: poco probable si la frente y el cierre ocular son normales)", "{s} facial nerve (VII) (partial or incipient peripheral palsy: unlikely if forehead and eye closure are normal)"] }),
  cn("LOC-CRS-032", "8", [{ g: "/cranial_nerves/VIII/*/{S}" }], "vestibulococlear (VIII) u oído", "vestibulocochlear (VIII) or ear"),
  cn("LOC-CRS-033", "10", [{ g: "/cranial_nerves/IX_X/*/{S}" }], "glosofaríngeo/vago (IX–X)", "glossopharyngeal/vagus (IX–X)"),
  cn("LOC-CRS-034", "11", [{ g: "/cranial_nerves/XI/*/{S}" }], "accesorio (XI)", "accessory (XI)"),
  cn("LOC-CRS-035", "12", [{ g: "/cranial_nerves/XII/*/{S}" }, { g: "/cranial_nerves/XII/deviation", v: ["{S}"] }], "hipogloso (XII)", "hypoglossal (XII)"),
  C({ id: "LOC-CRS-040", side: false, items: [{ g: "/mental_status/language/*" }, { g: "/speech/apraxia_of_speech" }, { g: "/mental_status/praxis/overall" }, { g: "/mental_status/cortical_signs/gerstmann" }],
    fam: ["lenguaje o praxias", "language or praxis"], level: "cortex", lesionSide: "dominant", prior: 0, atlas: "ctx.{s}.hemisphere",
    label: ["hemisferio dominante para el lenguaje {s_f}", "{s} language-dominant hemisphere"] }),
  C({ id: "LOC-CRS-041", side: true, items: [{ g: "/mental_status/neglect", obj: { side: "{S}" } }], fam: ["negligencia", "neglect"], level: "cortex", lesionSide: "contra", prior: 0,
    atlas: "ctx.{s}.lobe_parietal", label: ["corteza parietal {s_f}", "{s} parietal cortex"] }),
  C({ id: "LOC-CRS-042", side: false, items: [{ g: "/mental_status/**" }, { g: "/reflexes/frontal_release/**" }, { g: "/meningeal/*" }],
    fam: ["estado mental, liberación frontal o signos meníngeos", "mental status, frontal release or meningeal signs"], level: "undetermined", lesionSide: "bilateral", prior: -0.8, pattern: "diffuse",
    label: ["afectación cerebral difusa o bihemisférica (no localiza una lesión focal)", "diffuse or bihemispheric cerebral involvement (not a focal lesion)"] }),
  C({ id: "LOC-CRS-043", side: false, items: [{ g: "/mental_status/memory/overall" }], fam: ["memoria", "memory"],
    level: "cortex", sublevel: "medial_temporal", lesionSide: "bilateral", prior: -0.3, atlas: "sub.l.hippocampus", hl: [{ atlas_id: "sub.l.hippocampus", role: "lesion" }, { atlas_id: "sub.r.hippocampus", role: "lesion" }, { atlas_id: "sub.l.thalamus", role: "lesion" }, { atlas_id: "sub.r.thalamus", role: "lesion" }],
    label: ["lóbulo temporal medial o circuito de Papez (hipocampo, tálamo)", "medial temporal lobe or Papez circuit (hippocampus, thalamus)"] }),
  C({ id: "LOC-CRS-044", side: false, items: [{ g: "/mental_status/executive/overall" }], fam: ["funciones ejecutivas", "executive functions"],
    level: "cortex", sublevel: "prefrontal", lesionSide: "bilateral", prior: 0, atlas: "ctx.l.rostralmiddlefrontal", hl: [{ atlas_id: "ctx.l.rostralmiddlefrontal", role: "lesion" }, { atlas_id: "ctx.r.rostralmiddlefrontal", role: "lesion" }, { atlas_id: "ctx.l.lateralorbitofrontal", role: "lesion" }, { atlas_id: "ctx.r.lateralorbitofrontal", role: "lesion" }],
    label: ["corteza prefrontal (dorsolateral u orbitofrontal)", "prefrontal cortex (dorsolateral or orbitofrontal)"] }),
  C({ id: "LOC-CRS-045", side: false, items: [{ g: "/mental_status/executive/abulia" }], explains: ["/mental_status/executive/abulia", "/mental_status/executive/overall"], fam: ["abulia o apatía", "abulia or apathy"],
    level: "cortex", sublevel: "medial_frontal", lesionSide: "bilateral", prior: 0, atlas: "ctx.l.superiorfrontal", hl: [{ atlas_id: "ctx.l.superiorfrontal", role: "lesion" }, { atlas_id: "ctx.r.superiorfrontal", role: "lesion" }, { atlas_id: "ctx.l.caudalanteriorcingulate", role: "lesion" }, { atlas_id: "ctx.r.caudalanteriorcingulate", role: "lesion" }],
    label: ["corteza frontal medial o cíngulo anterior", "medial frontal cortex or anterior cingulate"] }),
  C({ id: "LOC-CRS-046", side: false, items: [{ g: "/mental_status/visuospatial/overall" }, { g: "/mental_status/visuospatial/perception" }, { g: "/mental_status/praxis/dressing" }], fam: ["signos visuoespaciales o apraxia del vestir", "visuospatial signs or dressing apraxia"],
    level: "cortex", lesionSide: "nondominant", prior: 0, explains: ["/mental_status/visuospatial/overall", "/mental_status/visuospatial/perception", "/mental_status/visuospatial/topographic", "/mental_status/praxis/dressing", "/mental_status/praxis/overall", "/mental_status/neglect/**"], atlas: "ctx.{s}.inferiorparietal",
    label: ["corteza parietal del hemisferio no dominante {s_f}", "{s} non-dominant parietal cortex"] }),
  C({ id: "LOC-CRS-047", side: false, items: [{ g: "/mental_status/praxis/buccofacial" }], explains: ["/mental_status/praxis/buccofacial", "/mental_status/praxis/overall"], fam: ["apraxia bucofacial", "buccofacial apraxia"],
    level: "cortex", lesionSide: "dominant", prior: 0, atlas: "ctx.{s}.parsopercularis",
    label: ["opérculo frontal o ínsula del hemisferio dominante {s_f}", "{s} dominant frontal operculum or insula"] }),
  C({ id: "LOC-CRS-048", side: false, items: [{ g: "/mental_status/praxis/constructional" }], explains: ["/mental_status/praxis/constructional", "/mental_status/praxis/overall"], fam: ["apraxia constructiva", "constructional apraxia"],
    level: "cortex", sublevel: "parietal", lesionSide: "bilateral", prior: 0, atlas: "ctx.l.lobe_parietal", hl: [{ atlas_id: "ctx.l.lobe_parietal", role: "lesion" }, { atlas_id: "ctx.r.lobe_parietal", role: "lesion" }],
    label: ["corteza parietal de cualquier hemisferio (más grave si es el derecho)", "parietal cortex of either hemisphere (more severe if right)"] }),
  C({ id: "LOC-CRS-050", side: true, items: [{ g: "/coordination/*/{S}" }], fam: ["coordinación", "coordination"], level: "cerebellum", lesionSide: "ipsi", prior: 0,
    atlas: "cb.{s}.hemisphere", label: ["hemisferio cerebeloso {s_lado} o sus vías (ataxia sensitiva no excluida)", "{s} cerebellar hemisphere or its pathways (sensory ataxia not excluded)"] }),
  C({ id: "LOC-CRS-051", side: false, items: [{ g: "/coordination/*" }, { g: "/gait/*" }, { g: "/fatigability/**" }],
    fam: ["marcha, equilibrio o fatigabilidad", "gait, balance or fatigability"], level: "undetermined", lesionSide: "midline", prior: -0.8,
    label: ["línea media: vermis cerebeloso, vías propioceptivas, unión neuromuscular u otra (no localizador por sí solo)", "midline: cerebellar vermis, proprioceptive pathways, neuromuscular junction or other (not localizing alone)"] }),
  C({ id: CATCH_ALL, side: false, items: [{ g: "/**" }], fam: ["hallazgo aislado", "isolated finding"], level: "undetermined", lesionSide: "bilateral", prior: -3,
    label: ["sistema nervioso, nivel no determinable con esta exploración", "nervous system, level not determinable from this exam"] }),
];
