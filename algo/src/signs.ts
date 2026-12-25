// 0.19.0 (ALG-F-07) — signs that used to be only noted by the interface: involuntary movements, positional and eye-movement tests, named VII signs,
// pupils, radicular and nerve manoeuvres, pain, autonomic symptoms, cognitive scores and the patient who does not cooperate. They live under
// /signs/… in the exam. Three ways to count: a rule of their own (SIGN_RULES), findings that an existing rule explains or that support it
// (CONNECT), and context (never a finding; it only opens a notice, see `signNotices`). Sources: evidence/rules/<ID>.json and evidence/discriminators.
import { fn, sign, type Cond, type LocRule } from "./dsl.ts";

const REV = "0.19.0 (pending human clinical review)";
type Hyp = LocRule["hyp"];
const P = "/signs";
const abn = (...g: string[]): Cond => fn("abn", { items: g.map((x) => ({ g: P + x })) });
const val = (p: string, ...v: string[]): Cond => ({ val: P + p, in: v });
const NOT = (c: Cond): Cond => ({ not: c });
const UMN: Cond = sign("SIGN.UMN_PATTERN", "any");

interface Spec { id: string; side: boolean; when: Cond; label: [string, string]; text: [string, string]; level: string; sublevel?: string; lesionSide: Hyp["lesionSide"];
  prior: number; atlas?: string; hl?: Hyp["highlight"]; explains: string[]; cap?: number; coarse?: boolean; clear?: boolean; span?: Hyp["span"]; pattern?: string; suggest?: Hyp["suggest"]; contradicts?: Hyp["contradicts"]; syndrome?: Hyp["syndrome"] }
const R = (x: Spec): LocRule => ({ id: x.id, stage: "localize", forEach: x.side ? "side" : "none", ...(x.coarse ? { coarse: true } : {}), validation: "pending", review: REV, when: x.when,
  text: { es: x.text[0], en: x.text[1] },
  hyp: { level: x.level, ...(x.sublevel ? { sublevel: x.sublevel } : {}), lesionSide: x.lesionSide, prior: x.prior, ...(x.cap ? { cap: x.cap } : {}), ...(x.span ? { span: x.span } : {}), ...(x.coarse ? {} : { approximate: true }), ...(x.clear ? { clearSign: true } : {}),
    lesion_pattern: x.pattern ?? "focal", structure: { atlas_id: x.atlas ?? "", es: x.label[0], en: x.label[1] }, syndrome: x.syndrome ?? null, territory: null,
    explains: x.explains, contradicts: x.contradicts ?? [], highlight: x.hl ?? (x.atlas ? [{ atlas_id: x.atlas, role: "candidate" }] : []),
    camera: { focus: x.atlas ?? "", view: "auto" }, layers: [], ...(x.suggest ? { suggest: x.suggest } : {}) } });
const G = (...g: string[]) => g.map((x) => P + x);
const HYPERKIN = ["chorea", "athetosis", "hemiballism", "dystonia"];

export const SIGN_RULES: LocRule[] = [
  // ---- movements: one side only = the opposite basal ganglia; both sides = a general cause
  R({ id: "LOC-SUB-010", side: true, when: { all: [abn("/movement/hemiballism/{S}"), NOT(abn("/movement/hemiballism/{O}"))] }, level: "subcortical", lesionSide: "contra", prior: 0.7, cap: 0.75, clear: true, atlas: "sub.{s}.subthalamic_nucleus",
    hl: [{ atlas_id: "sub.{s}.subthalamic_nucleus", role: "lesion" }, { atlas_id: "sub.{s}.putamen", role: "candidate" }, { atlas_id: "sub.{s}.caudate", role: "candidate" }],
    label: ["Núcleo subtalámico {s} (también estriado)", "{s} subthalamic nucleus (also striatum)"], syndrome: { code: "SYN.HEMIBALLISM", es: "Hemibalismo", en: "Hemiballism" },
    text: ["Hemibalismo {S_f}: núcleo subtalámico {s} o sus conexiones con el estriado. Conviene medir la glucemia: la hiperglucemia puede causar el mismo cuadro.", "{S} hemiballism: {s} subthalamic nucleus or its striatal connections. Check blood glucose: hyperglycaemia can cause the same picture."],
    explains: G(...HYPERKIN.map((x) => `/movement/${x}/{S}`)) }),
  R({ id: "LOC-SUB-011", side: true, when: { all: [abn("/movement/chorea/{S}", "/movement/athetosis/{S}", "/movement/dystonia/{S}"), NOT(abn(...HYPERKIN.map((x) => `/movement/${x}/{O}`), "/movement/hemiballism/{S}"))] }, level: "subcortical", lesionSide: "contra", prior: 0.3, cap: 0.55, clear: true, atlas: "sub.{s}.putamen",
    hl: ["caudate", "putamen", "globus_pallidus", "subthalamic_nucleus", "thalamus"].map((x) => ({ atlas_id: `sub.{s}.${x}`, role: "candidate" as const })),
    label: ["Ganglios basales del lado {s} (caudado, putamen, pálido) o tálamo", "{s} basal ganglia (caudate, putamen, pallidum) or thalamus"],
    text: ["Corea, atetosis o distonía de un solo lado ({S_f}): ganglios basales o tálamo del lado opuesto ({s}). La distonía limitada a una zona suele no tener lesión visible.", "Chorea, athetosis or dystonia on one side only ({S}): {s} basal ganglia or thalamus. Dystonia limited to one body part usually has no visible lesion."],
    explains: G(...["chorea", "athetosis", "dystonia", "myoclonus"].map((x) => `/movement/${x}/{S}`)) }),
  R({ id: "LOC-SUB-012", side: true, when: { all: [abn("/movement/asterixis/{S}"), NOT(abn("/movement/asterixis/{O}"))] }, level: "subcortical", lesionSide: "contra", prior: 0, cap: 0.5, clear: true, atlas: "sub.{s}.thalamus",
    hl: [{ atlas_id: "sub.{s}.thalamus", role: "candidate" }, { atlas_id: "ctx.{s}.lobe_frontal", role: "candidate" }],
    label: ["Tálamo {s} (también lóbulo frontal; si es cerebeloso, del mismo lado)", "{s} thalamus (also frontal lobe; if cerebellar, same side)"],
    text: ["Asterixis de un solo lado ({S_f}): lesión focal, sobre todo del tálamo {s}; también frontal, o cerebelosa del mismo lado. En los dos lados suele ser una encefalopatía metabólica.", "Asterixis on one side only ({S}): focal lesion, mostly the {s} thalamus; also frontal, or cerebellar on the same side. On both sides it is usually a metabolic encephalopathy."],
    explains: G("/movement/asterixis/{S}") }),
  R({ id: "LOC-CRS-080", side: false, coarse: true, when: abn("/movement/chorea/*", "/movement/athetosis/*", "/movement/dystonia/*", "/movement/hemiballism/*"), level: "subcortical", lesionSide: "bilateral", prior: -0.3, pattern: "diffuse",
    hl: ["l", "r"].flatMap((s) => ["caudate", "putamen"].map((x) => ({ atlas_id: `sub.${s}.${x}`, role: "candidate" as const }))),
    label: ["ganglios basales de los dos lados, o una causa general (genética, metabólica o farmacológica)", "basal ganglia on both sides, or a general cause (genetic, metabolic or drug-induced)"],
    text: ["Corea, atetosis o distonía: ganglios basales; en los dos lados suele haber una causa general.", "Chorea, athetosis or dystonia: basal ganglia; on both sides a general cause is usual."],
    explains: G(...HYPERKIN.map((x) => `/movement/${x}/*`)) }),
  R({ id: "LOC-CRS-081", side: false, coarse: true, when: abn("/movement/myoclonus/*", "/movement/asterixis/*"), level: "undetermined", lesionSide: "bilateral", prior: -0.5, pattern: "diffuse",
    label: ["causa general (metabólica, tóxica o hipóxica), corteza, tronco del encéfalo o médula", "general cause (metabolic, toxic or hypoxic), cortex, brainstem or spinal cord"],
    text: ["Mioclonías o asterixis: no fijan un sitio; en los dos lados hay que buscar primero una encefalopatía metabólica.", "Myoclonus or asterixis: they do not fix a site; on both sides look first for a metabolic encephalopathy."],
    explains: G("/movement/myoclonus/*", "/movement/asterixis/*", "/cognition/delirium") }),
  R({ id: "LOC-CRS-082", side: false, coarse: true, when: abn("/movement/rest_tremor/*", "/movement/postural_tremor/*", "/movement/bradykinesia/*", "/movement/pull_test", "/face/hypomimia", "/gait/freezing", "/speech/palilalia"), level: "subcortical", lesionSide: "bilateral", prior: -0.3, pattern: "diffuse",
    hl: ["l", "r"].flatMap((s) => [{ atlas_id: `bs.midbrain.${s}.substantia_nigra`, role: "candidate" as const }, { atlas_id: `sub.${s}.putamen`, role: "candidate" as const }]),
    label: ["ganglios basales y sus conexiones frontales (el temblor postural solo suele ser esencial o farmacológico)", "basal ganglia and their frontal connections (postural tremor alone is usually essential or drug-induced)"],
    text: ["Temblor, lentitud o inestabilidad sueltos: vías de los ganglios basales. Con rigidez en el mismo lado se concreta el parkinsonismo.", "Isolated tremor, slowness or instability: basal ganglia pathways. With rigidity on the same side, parkinsonism becomes specific."],
    explains: G("/movement/rest_tremor/*", "/movement/postural_tremor/*", "/movement/bradykinesia/*", "/movement/pull_test", "/face/hypomimia", "/gait/freezing", "/speech/palilalia"),
    suggest: [{ pointer: "/motor/tone/upper_limb", es: "Rigidez en los brazos: confirma o descarta el parkinsonismo.", en: "Arm rigidity: confirms or rules out parkinsonism." }] }),
  R({ id: "LOC-CRS-083", side: false, coarse: true, when: abn("/movement/myotonia"), level: "muscle", lesionSide: "bilateral", prior: 0.3, pattern: "diffuse",
    label: ["músculo (enfermedades con miotonía)", "muscle (myotonic disorders)"], text: ["Miotonía: el problema está en la membrana de la fibra muscular, no en el nervio.", "Myotonia: the problem lies in the muscle fibre membrane, not the nerve."], explains: G("/movement/myotonia") }),
  // ---- positional vertigo and eye movements
  R({ id: "LOC-CN-014", side: true, when: { all: [val("/eye/dix_hallpike/{S}", "positive"), NOT(val("/eye/dix_hallpike/{O}", "positive")), NOT(val("/eye/positional_nystagmus", "persistent")), NOT(abn("/eye/saccades", "/eye/pursuit")), NOT(fn("abn", { items: [{ g: "/coordination/**" }, { g: "/cranial_nerves/eom/skew_deviation" }] }))] },
    level: "cranial_nerve", lesionSide: "ipsi", prior: 0.5, cap: 0.8, clear: true, atlas: "cn.8.{s}.vestibular", label: ["Oído interno {s}: conducto semicircular posterior", "{s} inner ear: posterior semicircular canal"],
    syndrome: { code: "SYN.BPPV", es: "Vértigo posicional paroxístico benigno", en: "Benign paroxysmal positional vertigo" },
    text: ["Dix-Hallpike positivo en el lado {s} sin signos centrales: conducto semicircular posterior de ese oído. Lo apoya un nistagmo con latencia que se agota.", "Positive Dix-Hallpike on the {s} side without central signs: posterior semicircular canal of that ear. A nystagmus with latency that fatigues supports it."],
    explains: [...G("/eye/dix_hallpike/{S}", "/eye/positional_nystagmus"), "/cranial_nerves/eom/nystagmus", "/gait/lateropulsion"] }),
  R({ id: "LOC-CRS-084", side: false, coarse: true, when: abn("/eye/dix_hallpike/*", "/eye/positional_nystagmus", "/eye/saccades", "/eye/pursuit"), level: "brainstem", sublevel: "unspecified", lesionSide: "midline", prior: -0.3,
    hl: [{ atlas_id: "cb.m.vermis", role: "candidate" }, { atlas_id: "bs.pons.m.gross", role: "candidate" }],
    label: ["cerebelo (línea media) o tronco del encéfalo", "cerebellum (midline) or brainstem"],
    text: ["Nistagmo posicional persistente o en los dos lados, sacadas o persecución alteradas: cerebelo de la línea media o tronco. La persecución sacádica sola también aparece con la edad, el cansancio y los sedantes.", "Persistent or bilateral positional nystagmus, abnormal saccades or pursuit: midline cerebellum or brainstem. Saccadic pursuit alone also occurs with age, tiredness and sedatives."],
    explains: G("/eye/dix_hallpike/*", "/eye/positional_nystagmus", "/eye/saccades", "/eye/pursuit") }),
  R({ id: "LOC-CRS-085", side: true, coarse: true, when: abn("/eye/limitation/*/{S}"), level: "undetermined", lesionSide: "ipsi", prior: -0.3,
    label: ["nervios oculomotores del lado {s}, unión neuromuscular, músculo u órbita", "{s} ocular motor nerves, neuromuscular junction, muscle or orbit"],
    text: ["Limitación de un músculo ocular {S_lado} sin un patrón completo de nervio: nervio, unión neuromuscular, músculo u órbita. La fatigabilidad orienta a miastenia.", "Limitation of a {S} eye muscle without a complete nerve pattern: nerve, neuromuscular junction, muscle or orbit. Fatigability points to myasthenia."],
    explains: [...G("/eye/limitation/*/{S}"), "/cranial_nerves/eom/diplopia"], suggest: [{ pointer: "/fatigability", es: "Fatigabilidad ocular: orienta a miastenia.", en: "Ocular fatigability: points to myasthenia." }] }),
  R({ id: "LOC-CRS-086", side: false, coarse: true, when: abn("/eye/convergence", "/eye/convergence_retraction", "/cn/argyll_robertson"), level: "brainstem", sublevel: "midbrain", lesionSide: "midline", prior: -0.3,
    hl: ["l", "r"].map((s) => ({ atlas_id: `bs.midbrain.${s}.pretectum`, role: "candidate" as const })), label: ["mesencéfalo dorsal (pretecho); la convergencia sola también falla con la edad o la falta de atención", "dorsal midbrain (pretectum); convergence alone also fails with age or inattention"],
    text: ["Convergencia alterada o pupilas de Argyll-Robertson: mesencéfalo dorsal. Las pupilas de Argyll-Robertson obligan a descartar sífilis.", "Impaired convergence or Argyll Robertson pupils: dorsal midbrain. Argyll Robertson pupils require ruling out syphilis."],
    explains: G("/eye/convergence", "/eye/convergence_retraction", "/cn/argyll_robertson") }),
  // ---- cranial nerves
  R({ id: "LOC-CRS-087", side: true, coarse: true, when: abn("/face/bell/{S}", "/face/synkinesis/{S}", "/face/house_brackmann/{S}"), level: "cranial_nerve", lesionSide: "ipsi", prior: -0.3, atlas: "cn.7.{s}.nerve", label: ["nervio facial {s} (VII), actual o ya recuperado", "{s} facial nerve (VII), current or already recovered"],
    text: ["Signo de Bell, sincinesias o grado de House-Brackmann alterado {S_lado}: parálisis facial periférica. Las sincinesias indican una parálisis antigua que se reinervó.", "{S} Bell phenomenon, synkinesis or abnormal House-Brackmann grade: peripheral facial palsy. Synkinesis means an old palsy that reinnervated."],
    explains: G("/face/bell/{S}", "/face/synkinesis/{S}", "/face/house_brackmann/{S}") }),
  R({ id: "LOC-CN-015", side: true, when: { all: [abn("/cn/tonic_pupil/{S}"), NOT({ val: "/cranial_nerves/eom/cn3_palsy/{S}", in: ["partial", "complete"] })] }, level: "cranial_nerve", lesionSide: "ipsi", prior: 0.5, cap: 0.75, clear: true, atlas: "cn.3.{s}.nerve", hl: [{ atlas_id: "cn.3.{s}.nerve", role: "candidate" }],
    label: ["Ganglio ciliar {s} o nervios ciliares cortos (órbita)", "{s} ciliary ganglion or short ciliary nerves (orbit)"], syndrome: { code: "SYN.ADIE", es: "Pupila tónica de Adie", en: "Adie tonic pupil" },
    text: ["Pupila tónica {S_f}: lesión parasimpática posganglionar, en el ganglio ciliar o los nervios ciliares, dentro de la órbita. Con reflejos abolidos forma el síndrome de Holmes-Adie, benigno.", "{S} tonic pupil: postganglionic parasympathetic lesion, in the ciliary ganglion or ciliary nerves, inside the orbit. With absent reflexes it is Holmes-Adie syndrome, benign."],
    explains: [...G("/cn/tonic_pupil/{S}"), "/cranial_nerves/pupils/**", "/reflexes/deep_tendon/*/*"] }),
  R({ id: "LOC-CRS-088", side: true, coarse: true, when: abn("/cn/red_desaturation/{S}"), level: "cranial_nerve", sublevel: "optic_nerve", lesionSide: "ipsi", prior: 0, atlas: "cn.2.{s}.nerve", label: ["nervio óptico {s}", "{s} optic nerve"],
    text: ["Rojo apagado con el ojo {S}: nervio óptico de ese lado.", "Red looks washed out with the {S} eye: optic nerve on that side."], explains: G("/cn/red_desaturation/{S}", "/response/threat_blink/{S}") }),
  R({ id: "LOC-CRS-089", side: true, coarse: true, when: abn("/response/threat_blink/{S}"), level: "visual_pathway", sublevel: "retrochiasmal", lesionSide: "contra", prior: -0.3, atlas: "wm.{s}.optic_radiation", label: ["vía visual {s} por detrás del quiasma o corteza parietal o frontal {s} (atención)", "{s} visual pathway behind the chiasm, or {s} parietal or frontal cortex (attention)"],
    text: ["No parpadea ante la amenaza desde el lado {S}: posible hemianopsia de ese lado (vía visual {s}), o falta de atención hacia ese lado (corteza parietal o frontal). No basta para afirmar un defecto del campo.", "No blink to threat from the {S} side: possible hemianopia on that side ({s} visual pathway), or inattention to that side (parietal or frontal cortex). It is not enough to claim a field defect."], explains: G("/response/threat_blink/{S}") }),
  R({ id: "LOC-CRS-090", side: false, coarse: true, when: abn("/cn/parosmia"), level: "undetermined", lesionSide: "bilateral", prior: -0.5, label: ["mucosa o vía olfatoria (lo más frecuente, tras una infección); si aparece en crisis, lóbulo temporal medial", "olfactory mucosa or pathway (most often after an infection); if it comes in spells, medial temporal lobe"],
    text: ["Parosmia: suele venir de la mucosa olfatoria. En crisis breves y repetidas hay que pensar en el lóbulo temporal medial.", "Parosmia: usually from the olfactory mucosa. In brief repeated spells, think of the medial temporal lobe."], explains: [...G("/cn/parosmia"), "/cranial_nerves/I/**"] }),
  R({ id: "LOC-CRS-091", side: true, coarse: true, when: abn("/cn/tongue_strength/{S}"), level: "cranial_nerve", lesionSide: "ipsi", prior: -0.3, atlas: "cn.12.{s}.nerve", label: ["nervio hipogloso {s} (XII) o vía del hemisferio opuesto", "{s} hypoglossal nerve (XII) or the opposite hemisphere pathway"],
    text: ["Lengua débil hacia el lado {S}: nervio hipogloso de ese lado si hay atrofia; sin atrofia, también la vía del hemisferio opuesto.", "Weak tongue on the {S} side: hypoglossal nerve on that side if there is atrophy; without atrophy, also the opposite hemisphere pathway."],
    explains: [...G("/cn/tongue_strength/{S}"), "/cranial_nerves/XII/deviation"], suggest: [{ pointer: "/cranial_nerves/XII/atrophy/{S}", es: "Atrofia y fasciculaciones de la lengua: separan el nervio de la vía central.", en: "Tongue atrophy and fasciculations: separate the nerve from the central pathway." }] }),
  R({ id: "LOC-BS-039", side: true, when: abn("/cn/onion_skin/{S}"), level: "brainstem", sublevel: "medulla", lesionSide: "ipsi", prior: 0.5, cap: 0.6, clear: true, atlas: "bs.medulla.{s}.spinal_trigeminal_nucleus",
    hl: [{ atlas_id: "bs.medulla.{s}.spinal_trigeminal_nucleus", role: "lesion" }, { atlas_id: "bs.medulla.{s}.spinal_trigeminal_tract", role: "lesion" }],
    label: ["Núcleo espinal del trigémino {s} (de la protuberancia baja a la médula C2–C4)", "{s} spinal trigeminal nucleus (from the lower pons to cord C2–C4)"],
    text: ["Hipoestesia de la cara en capas {S_f}: núcleo espinal del trigémino, no el nervio. La zona alrededor de la boca corresponde a la parte alta y la periferia de la cara, a la baja (bulbo caudal y médula cervical alta).", "{S} onion-skin facial sensory loss: spinal trigeminal nucleus, not the nerve. The area around the mouth maps to its upper part and the periphery of the face to its lower part (caudal medulla and upper cervical cord)."],
    explains: [...G("/cn/onion_skin/{S}"), "/cranial_nerves/V/**/{S}", "/sensory/areas/*/face/{S}", "/sensory/areas/*/perioral/{S}"] }),
  // ---- gait, roots, nerves and pain
  R({ id: "LOC-CRS-092", side: true, coarse: true, when: abn("/gait/trendelenburg/{S}"), level: "pns_unspecified", lesionSide: "ipsi", prior: -0.3, atlas: "pns.lumbosacral.{s}.superior_gluteal", label: ["nervio glúteo superior {s}, raíz L5, músculo o cadera", "{s} superior gluteal nerve, L5 root, muscle or hip"],
    text: ["Trendelenburg al apoyar la pierna {S_f}: glúteo medio débil de ese lado, por nervio glúteo superior, raíz L5, enfermedad muscular o problema de cadera.", "Trendelenburg when standing on the {S} leg: weak gluteus medius on that side, from superior gluteal nerve, L5 root, muscle disease or hip disorder."], explains: G("/gait/trendelenburg/{S}") }),
  R({ id: "LOC-CRS-093", span: { from: "L5", to: "S1" }, side: true, coarse: true, when: abn("/maneuvers/lasegue/{S}", "/maneuvers/bragard/{S}", "/maneuvers/crossed_lasegue/{O}"), level: "root", lesionSide: "ipsi", prior: 0.3, atlas: "pns.lumbosacral.{s}.root_l5",
    hl: ["l5", "s1"].map((r) => ({ atlas_id: `pns.lumbosacral.{s}.root_${r}`, role: "candidate" as const })), label: ["raíces L5 o S1 del lado {s} (irritación)", "{s} L5 or S1 roots (irritation)"],
    text: ["Lasègue o Bragard positivo {S_lado}, o Lasègue cruzado al levantar la pierna {O_f}: irritación de las raíces L5 o S1. Solo orienta: por sí solo confirma o descarta poco.", "Positive {S} straight leg raise or Bragard, or crossed straight leg raise when lifting the {O} leg: irritation of the L5 or S1 roots. Only a hint: on its own it neither confirms nor rules out much."],
    explains: G("/maneuvers/lasegue/{S}", "/maneuvers/bragard/{S}", "/maneuvers/crossed_lasegue/{O}", "/pain/radicular/{S}"), suggest: [{ pointer: "/motor/groups/hallux_extension/{S}", es: "Extensión del primer dedo (L5) y reflejo aquíleo (S1): dicen qué raíz es.", en: "Great toe extension (L5) and ankle jerk (S1): tell which root it is." }] }),
  R({ id: "LOC-CRS-094", span: { from: "C5", to: "C8" }, side: true, coarse: true, when: abn("/maneuvers/spurling/{S}"), level: "root", lesionSide: "ipsi", prior: 0.3, atlas: "pns.brachial.{s}.root_c7", hl: ["c6", "c7"].map((r) => ({ atlas_id: `pns.brachial.{s}.root_${r}`, role: "candidate" as const })), label: ["raíz cervical del lado {s} (sin fijar cuál)", "{s} cervical root (which one is open)"],
    text: ["Spurling positivo {S_lado}: raíz cervical de ese lado. Es específico pero poco sensible: si es negativo no la descarta.", "Positive {S} Spurling: cervical root on that side. Specific but not sensitive: a negative test does not rule it out."], explains: G("/maneuvers/spurling/{S}", "/pain/radicular/{S}"),
    suggest: [{ pointer: "/reflexes/deep_tendon/triceps/{S}", es: "Reflejos bicipital y tricipital: separan C5–C6 de C7.", en: "Biceps and triceps reflexes: separate C5–C6 from C7." }] }),
  R({ id: "LOC-CRS-095", span: { from: "C3", to: "C8" }, side: false, coarse: true, when: abn("/maneuvers/lhermitte"), level: "spinal_cord", lesionSide: "midline", prior: 0.3, atlas: "sc.c5.m.cord", label: ["médula cervical (cordones posteriores)", "cervical spinal cord (posterior columns)"],
    text: ["Signo de Lhermitte: cordones posteriores de la médula cervical (desmielinización, compresión o falta de vitamina B12).", "Lhermitte sign: posterior columns of the cervical cord (demyelination, compression or vitamin B12 deficiency)."], explains: G("/maneuvers/lhermitte") }),
  R({ id: "LOC-CRS-096", side: true, coarse: true, when: abn("/maneuvers/tinel_wrist/{S}", "/maneuvers/phalen/{S}"), level: "peripheral_nerve", lesionSide: "ipsi", prior: 0.3, atlas: "pns.brachial.{s}.median.carpal_tunnel", label: ["nervio mediano {s} en el túnel carpiano", "{s} median nerve at the carpal tunnel"],
    text: ["Tinel en la muñeca o Phalen positivo {S_lado}: nervio mediano en el túnel carpiano. Solos no bastan: hay que buscar hipoestesia en los dedos del mediano.", "Positive {S} Tinel at the wrist or Phalen: median nerve at the carpal tunnel. Not enough on their own: look for sensory loss in the median digits."], explains: G("/maneuvers/tinel_wrist/{S}", "/maneuvers/phalen/{S}") }),
  R({ id: "LOC-CRS-097", side: true, coarse: true, when: abn("/maneuvers/tinel_elbow/{S}", "/maneuvers/froment/{S}"), level: "peripheral_nerve", lesionSide: "ipsi", prior: 0.3, atlas: "pns.brachial.{s}.ulnar.cubital_tunnel", label: ["nervio cubital {s}, lo más frecuente en el codo", "{s} ulnar nerve, most often at the elbow"],
    text: ["Tinel en el codo o Froment positivo {S_lado}: nervio cubital. Froment indica debilidad del aductor del pulgar; la raíz C8–T1 es la alternativa.", "Positive {S} Tinel at the elbow or Froment: ulnar nerve. Froment means a weak thumb adductor; the C8–T1 root is the alternative."], explains: G("/maneuvers/tinel_elbow/{S}", "/maneuvers/froment/{S}") }),
  R({ id: "LOC-CRS-098", side: true, coarse: true, when: abn("/pain/radicular/{S}"), level: "pns_unspecified", lesionSide: "ipsi", prior: -0.3, label: ["raíz o plexo del lado {s} (cervical o lumbosacro)", "{s} root or plexus (cervical or lumbosacral)"],
    text: ["Dolor irradiado {S_lado}: raíz o plexo de ese lado; por sí solo no fija el nivel.", "{S} radiating pain: root or plexus on that side; on its own it does not fix the level."], explains: G("/pain/radicular/{S}") }),
  // ---- general: autonomic, cognition, consciousness
  R({ id: "LOC-CRS-100", side: false, coarse: true, when: abn("/autonomic/*"), level: "autonomic", lesionSide: "bilateral", prior: -0.5, pattern: "diffuse", label: ["sistema autónomo: fibras periféricas finas o vías centrales (también fármacos)", "autonomic system: small peripheral fibres or central pathways (also drugs)"],
    text: ["Hipotensión al levantarse, sudoración alterada, sequedad, disfunción sexual o vaciado gástrico lento: sistema autónomo, periférico o central. Los fármacos son una causa frecuente.", "Orthostatic hypotension, abnormal sweating, dryness, sexual dysfunction or slow gastric emptying: autonomic system, peripheral or central. Drugs are a common cause."], explains: G("/autonomic/*") }),
  R({ id: "LOC-CRS-101", side: false, coarse: true, when: abn("/cognition/mmse", "/cognition/moca", "/cognition/delirium"), level: "undetermined", lesionSide: "bilateral", prior: -0.8, pattern: "diffuse", label: ["afectación cerebral difusa (encefalopatía o deterioro cognitivo); no es una lesión focal", "diffuse brain involvement (encephalopathy or cognitive impairment); not a focal lesion"],
    text: ["Delirium o puntuación baja en MMSE o MoCA: afectación difusa. El delirium obliga a buscar una causa general; la puntuación depende de la edad, los estudios y el lenguaje.", "Delirium or a low MMSE or MoCA score: diffuse involvement. Delirium calls for a general cause; the score depends on age, schooling and language."], explains: G("/cognition/*", "/movement/asterixis/*", "/movement/myoclonus/*") }),
  R({ id: "LOC-CRS-102", side: false, coarse: true, when: val("/cognition/mood", "apathetic"), level: "cortex", sublevel: "medial_frontal", lesionSide: "bilateral", prior: -0.5, hl: ["l", "r"].map((s) => ({ atlas_id: `ctx.${s}.superiorfrontal`, role: "candidate" as const })), label: ["corteza frontal medial y sus conexiones con los ganglios basales (también depresión)", "medial frontal cortex and its basal ganglia connections (also depression)"],
    text: ["Apatía: corteza frontal medial y ganglios basales; hay que distinguirla de una depresión.", "Apathy: medial frontal cortex and basal ganglia; it must be told apart from depression."], explains: G("/cognition/mood", "/speech/palilalia") }),
  R({ id: "LOC-CRS-103", side: false, coarse: true, when: abn("/response/pain/*"), level: "brainstem", sublevel: "unspecified", lesionSide: "bilateral", prior: 0, pattern: "diffuse", hl: [{ atlas_id: "bs.midbrain.m.gross", role: "candidate" }, { atlas_id: "bs.pons.m.gross", role: "candidate" }],
    label: ["tronco del encéfalo, o hemisferios de forma extensa (coma)", "brainstem, or extensive hemispheric involvement (coma)"],
    text: ["Respuesta anormal al dolor: la flexión (decorticación) apunta por encima del mesencéfalo y la extensión (descerebración), al mesencéfalo o la protuberancia. También ocurre en comas metabólicos. Es una urgencia.", "Abnormal response to pain: flexion (decorticate) points above the midbrain and extension (decerebrate) to the midbrain or pons. It also occurs in metabolic coma. This is an emergency."],
    explains: [...G("/response/**"), "/mental_status/consciousness", "/mental_status/gcs"] }),
];

// ---------- existing rules that explain these signs, and discriminators they support
const ANY = (xs: string[]) => xs;
const CORD = ANY(["LOC-SC-001", "LOC-SC-002", "LOC-SC-004", "LOC-SC-005", "LOC-SC-006", "LOC-SC-007", "LOC-SC-008", "LOC-SC-009", "LOC-SC-010", "LOC-SC-011", "LOC-SC-012", "LOC-SC-014"]);
const HEMI = ANY(["LOC-CTX-001", "LOC-CTX-002", "LOC-CTX-003", "LOC-CTX-006", "LOC-SUB-001", "LOC-SUB-005", "LOC-CTX-004", "LOC-CTX-016", "LOC-CRS-022", "LOC-CRS-041"]);
const VII = ANY(["LOC-CN-007", "LOC-CRS-031", "LOC-BS-021", "LOC-BS-023"]);
const FRONTAL = ANY(["LOC-CTX-005", "LOC-CTX-012", "LOC-CRS-045", "LOC-CRS-044"]);
const EYE_ALL = "/eye/limitation/*/*";
type Link = { rules: string[]; explains?: string[]; disc?: { id: string; weight: number }[] };
export const CONNECT: Link[] = [
  { rules: ["LOC-RAD-051", "LOC-RAD-061"], explains: ["/maneuvers/lasegue/{S}", "/maneuvers/bragard/{S}", "/maneuvers/crossed_lasegue/{O}", "/pain/radicular/{S}"], disc: [{ id: "DSC-SCIATIC_STRETCH", weight: 0.3 }, { id: "DSC-CROSSED_STRETCH", weight: 0.6 }] },
  { rules: ["LOC-RAD-051"], explains: ["/gait/trendelenburg/{S}"] },
  { rules: ["LOC-RAD-041"], explains: ["/pain/radicular/{S}"] },
  { rules: ["LOC-RAD-015", "LOC-RAD-016", "LOC-RAD-017", "LOC-RAD-018"], explains: ["/maneuvers/spurling/{S}", "/pain/radicular/{S}"], disc: [{ id: "DSC-SPURLING", weight: 1 }] },
  { rules: ["LOC-RAD-018"], explains: ["/maneuvers/froment/{S}"] },
  { rules: ["LOC-CE-001"], explains: ["/maneuvers/lasegue/*", "/maneuvers/bragard/*", "/maneuvers/crossed_lasegue/*", "/pain/radicular/*", "/autonomic/sexual"] },
  { rules: ["LOC-SC-003", "LOC-SC-013"], explains: ["/autonomic/sexual"] },
  { rules: ["LOC-PLX-002", "LOC-PLX-010", "LOC-PN-012", "LOC-AUT-002"], explains: ["/pain/radicular/{S}"] },
  { rules: ["LOC-PLX-002", "LOC-MUS-001", "LOC-MUS-002"], explains: ["/gait/trendelenburg/*"] },
  { rules: ["LOC-PN-020", "LOC-PN-023"], explains: ["/maneuvers/tinel_wrist/{S}", "/maneuvers/phalen/{S}"], disc: [{ id: "DSC-CARPAL_PROVOCATION", weight: 0.5 }] },
  { rules: ["LOC-PN-030"], explains: ["/maneuvers/tinel_elbow/{S}", "/maneuvers/froment/{S}"], disc: [{ id: "DSC-TINEL_ELBOW", weight: 0.5 }] },
  { rules: ["LOC-PN-031"], explains: ["/maneuvers/froment/{S}"] },
  { rules: CORD, explains: ["/maneuvers/lhermitte", "/autonomic/orthostatic", "/autonomic/sweating", "/autonomic/sexual"] },
  { rules: ["LOC-SC-007", "LOC-SC-012"], disc: [{ id: "DSC-LHERMITTE", weight: 1 }] },
  { rules: ["LOC-MUS-001", "LOC-MUS-002"], explains: ["/movement/myotonia"], disc: [{ id: "DSC-MYOTONIA", weight: 1.5 }] },
  { rules: ["LOC-SUB-004"], explains: ["/movement/rest_tremor/*", "/movement/postural_tremor/*", "/movement/bradykinesia/*", "/movement/dystonia/{S}", "/movement/pull_test", "/face/hypomimia", "/gait/freezing", "/speech/palilalia", "/autonomic/orthostatic", "/cognition/mood", "/eye/saccades", "/eye/pursuit"], disc: [{ id: "DSC-REST_TREMOR", weight: 1 }] },
  { rules: ["LOC-BS-034"], explains: ["/eye/convergence", "/eye/convergence_retraction", "/eye/saccades", "/cn/argyll_robertson"] },
  { rules: ["LOC-CB-001", "LOC-CRS-050"], explains: ["/eye/saccades", "/eye/pursuit", "/eye/positional_nystagmus", "/movement/postural_tremor/{S}"] },
  { rules: ["LOC-BS-024"], explains: ["/eye/saccades", "/eye/pursuit", "/eye/positional_nystagmus", "/eye/dix_hallpike/*"] },
  { rules: ["LOC-BS-022", "LOC-BS-023", "LOC-CRS-060"], explains: ["/eye/saccades", "/eye/pursuit", "/eye/limitation/medial_rectus/{S}", "/eye/limitation/lateral_rectus/{S}"] },
  { rules: ["LOC-CN-003", "LOC-BS-011", "LOC-BS-033", "LOC-CRS-024"], explains: [...["medial_rectus", "superior_rectus", "inferior_rectus", "inferior_oblique"].map((m) => `/eye/limitation/${m}/{S}`), "/eye/convergence"] },
  { rules: ["LOC-CN-004", "LOC-CRS-025"], explains: ["/eye/limitation/superior_oblique/{S}"] },
  { rules: ["LOC-CN-006", "LOC-CRS-026"], explains: ["/eye/limitation/lateral_rectus/{S}"] },
  { rules: ["LOC-CN-013"], explains: ["/eye/limitation/*/{S}", "/cn/red_desaturation/{S}"] },
  { rules: ["LOC-NMJ-002"], explains: ["/maneuvers/facilitation"], disc: [{ id: "DSC-FACILITATION", weight: 2 }] },
  { rules: ["LOC-NMJ-001", "LOC-NMJ-002", "LOC-NMJ-003", "LOC-MUS-002", "LOC-CRS-052"], explains: [EYE_ALL, "/eye/convergence"] },
  { rules: ["LOC-NMJ-002", "LOC-PNP-001", "LOC-PNP-002"], explains: ["/autonomic/*"], disc: [] },
  { rules: ["LOC-BS-033"], explains: ["/movement/rest_tremor/{O}", "/movement/postural_tremor/{O}", "/movement/chorea/{O}"] },
  { rules: VII, explains: ["/face/bell/{S}", "/face/synkinesis/{S}", "/face/house_brackmann/{S}"] },
  { rules: ["LOC-VIS-001", "LOC-CRS-021"], explains: ["/cn/red_desaturation/{S}", "/response/threat_blink/{S}"] },
  { rules: HEMI, explains: ["/response/threat_blink/{S}"] },
  { rules: ["LOC-BS-031"], explains: ["/cn/onion_skin/{S}", "/autonomic/sweating"] },
  { rules: ["LOC-CRS-029", "LOC-CRS-013"], explains: ["/cn/onion_skin/{S}"] },
  { rules: ["LOC-BS-032", "LOC-CRS-068", "LOC-CRS-035", "LOC-CRS-067", "LOC-SUB-009", "LOC-CN-012"], explains: ["/cn/tongue_strength/{S}"] },
  { rules: ["LOC-AUT-001"], explains: ["/autonomic/sweating"] },
  { rules: ["LOC-CRS-020"], explains: ["/cn/parosmia"] },
  { rules: FRONTAL, explains: ["/cognition/mood", "/gait/freezing", "/speech/palilalia"] },
];
/** Adds the signs to one rule. Cognitive scores and delirium are explained by any rule that explains mental status findings. */
export const connectSigns = (rule: LocRule): LocRule => {
  const links = CONNECT.filter((l) => l.rules.includes(rule.id));
  const more = links.flatMap((l) => G(...(l.explains ?? [])));
  if (rule.hyp.explains.some((g) => g.startsWith("/mental_status/") && !g.startsWith("/mental_status/neglect"))) more.push(...G("/cognition/mmse", "/cognition/moca"));
  const discs = links.flatMap((l) => l.disc ?? []);
  if (!more.length && !discs.length) return rule;
  const add = (xs: string[]) => [...new Set([...xs, ...more])];
  return { ...rule, hyp: { ...rule.hyp, explains: add(rule.hyp.explains), discriminators: [...(rule.hyp.discriminators ?? []), ...discs] },
    ...(rule.variants ? { variants: rule.variants.map((v) => ({ ...v, set: { ...v.set, ...(v.set.explains ? { explains: add(v.set.explains) } : {}), ...(v.set.discriminators ? { discriminators: [...v.set.discriminators, ...discs] } : {}) } })) } : {}) };
};
