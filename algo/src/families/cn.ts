// Phase 3 PoC — parametric family «cranial nerve» (CN, peripheral/nuclear lesion of one nerve): ONE template + ONE table.
// Template: level cranial_nerve, ipsilateral, focal, highlight = the nerve part + its brainstem nuclei/fascicle as pathway,
// layer brainstem. Row: nerve number, part, trigger, explained findings, contradictions, nuclei, text, prior.
// LOC-CN-009 (central facial palsy) is NOT a cranial-nerve lesion (contralateral hemisphere) and stays hand-written.
import { fn, sign, type Cond, type HL, type LocRule } from "../dsl.ts";

type Hyp = LocRule["hyp"];
export interface CranialRow {
  id: string; n: number; part: string; prior: number; when: Cond; text: [string, string]; label: [string, string]; syndrome: [string, string, string];
  explains: string[]; never?: string[]; contradicts?: Hyp["contradicts"]; nuclei?: HL[]; alsoLesion?: string[]; focus?: string; view: string;
  clearSign?: boolean; suggest?: Hyp["suggest"]; variants?: LocRule["variants"]; review: string;
}
export const cranialRule = (r: CranialRow): LocRule => {
  const A = `cn.${r.n}.{s}.${r.part}`;
  return {
    id: r.id, stage: "localize", forEach: "side", validation: "pending", review: r.review, when: r.when, text: { es: r.text[0], en: r.text[1] },
    hyp: { level: "cranial_nerve", lesionSide: "ipsi", prior: r.prior, ...(r.clearSign ? { clearSign: true } : {}), lesion_pattern: "focal",
      structure: { atlas_id: A, es: r.label[0], en: r.label[1] },
      syndrome: { code: r.syndrome[0], es: r.syndrome[1], en: r.syndrome[2] }, territory: null,
      explains: r.explains, ...(r.never ? { never: r.never } : {}), contradicts: r.contradicts ?? [],
      highlight: [{ atlas_id: A, role: "lesion" }, ...(r.alsoLesion ?? []).map((atlas_id) => ({ atlas_id, role: "lesion" as const })), ...(r.nuclei ?? [])],
      camera: { focus: r.focus ?? A, view: r.view }, layers: ["brainstem"],
      ...(r.suggest ? { suggest: r.suggest } : {}) },
    ...(r.variants ? { variants: r.variants } : {}),
  };
};

const REV = "0.4.0 syndromes (pending human clinical review)";
const palsy = (n: 3 | 6): Cond => ({ val: `/cranial_nerves/eom/cn${n}_palsy/{S}`, in: ["partial", "complete"] });
/** fatigable findings point to the neuromuscular junction, not to one nerve */
const NOT_FATIGABLE: Hyp["contradicts"] = [{ when: fn("abn", { items: [{ g: "/fatigability/**" }] }), kind: "incompatible" }];

const XI_WEAK = ["0", "1", "2", "2+", "3-", "3", "3+", "4-", "4", "4+", "5-"]; // MedBot 0.9.0: both sides weak = myopathic/NMJ/ALS pattern, not «two XI»
export const CN_TABLE: CranialRow[] = [
  { id: "LOC-CN-003", n: 3, part: "nerve", prior: 0.5, clearSign: true, when: palsy(3), review: REV,
    text: ["Paresia del III par {S_lado} aislada: nervio oculomotor {s} (en su trayecto o en el seno cavernoso). Con pupila afectada, la compresión (aneurisma de comunicante posterior) obliga a neuroimagen vascular urgente. Una pupila normal solo tranquiliza si la parálisis de párpado y músculos es completa.",
      "Isolated {S} CN III palsy: {s} oculomotor nerve (cisternal or cavernous segment). With a dilated pupil, compression (posterior communicating aneurysm) requires urgent vascular imaging. A normal pupil is only reassuring when the lid and muscle palsy is complete."],
    label: ["Nervio oculomotor (III) {s}", "{s} oculomotor nerve (III)"], syndrome: ["SYN.CN3_PALSY", "Paresia del III par", "Third nerve palsy"],
    never: ["/cranial_nerves/pupils/*/{O}"],
    explains: ["/cranial_nerves/eom/cn3_palsy/{S}", "/cranial_nerves/eyelids/ptosis/{S}", "/cranial_nerves/pupils/**", "/cranial_nerves/eom/diplopia"], contradicts: NOT_FATIGABLE,
    nuclei: [{ atlas_id: "bs.midbrain.{s}.oculomotor_nucleus", role: "pathway", order: 1 }, { atlas_id: "bs.midbrain.{s}.edinger_westphal_nucleus", role: "pathway", order: 2 }],
    view: "anterior",
    variants: [{ when: fn("anyVal", { pointers: ["/cranial_nerves/pupils/size/{S}", "/cranial_nerves/pupils/light_reaction/{S}"], in: ["mydriatic", "nonreactive", "sluggish"] }), set: {
      structure: { atlas_id: "cn.3.{s}.nerve", es: "Nervio oculomotor (III) {s} con afectación pupilar (fibras pupilomotoras superficiales: patrón compresivo)", en: "{s} oculomotor nerve (III) with pupil involvement (superficial pupillomotor fibres: compressive pattern)" },
      syndrome: { code: "SYN.CN3_PALSY_PUPIL", es: "Paresia del III par con afectación pupilar", en: "Pupil-involving third nerve palsy" } } }] },
  { id: "LOC-CN-006", n: 6, part: "nerve", prior: 0.5, clearSign: true, when: palsy(6), review: REV,
    text: ["Paresia del VI par {S_lado} (abducción limitada, diplopía horizontal peor de lejos): nervio abducens {s} o su fascículo (el núcleo daría parálisis de la mirada hacia ese lado). Bilateral o con papiledema: considerar hipertensión intracraneal (falso signo localizador).",
      "{S} CN VI palsy (impaired abduction, horizontal diplopia worse at distance): {s} abducens nerve or its fascicle (the nucleus would give a gaze palsy to that side). Bilateral or with papilledema: consider raised intracranial pressure (false localizing sign)."],
    label: ["Nervio abducens (VI) {s}", "{s} abducens nerve (VI)"], syndrome: ["SYN.CN6_PALSY", "Paresia del VI par", "Sixth nerve palsy"],
    explains: ["/cranial_nerves/eom/cn6_palsy/{S}", "/cranial_nerves/eom/diplopia"], contradicts: NOT_FATIGABLE,
    nuclei: [{ atlas_id: "bs.pons.{s}.cn6_fascicle", role: "pathway", order: 1 }], view: "anterior",
    suggest: [{ pointer: "/cranial_nerves/II/fundus", es: "Fondo de ojo: papiledema = hipertensión intracraneal (el VI no localiza).", en: "Fundus: papilledema = raised intracranial pressure (CN VI does not localize)." }] },
  { id: "LOC-CN-007", n: 7, part: "nerve", prior: 1.5, review: REV,
    when: { all: [{ val: "/cranial_nerves/VII/forehead/{S}", in: ["weak"] }, { any: [{ val: "/cranial_nerves/VII/eye_closure/{S}", in: ["weak"] }, { val: "/cranial_nerves/VII/lower_face/{S}", in: ["weak"] }] }] },
    text: ["Debilidad facial {S_f} que incluye la frente: nervio facial {s} periférico (parálisis de Bell si es aislada); hiperacusia o disgeusia sitúan la lesión proximal a la cuerda del tímpano.",
      "{S} facial weakness including the forehead: {s} peripheral facial nerve (Bell's palsy if isolated); hyperacusis or dysgeusia place it proximal to the chorda tympani."],
    label: ["Nervio facial (VII) {s} periférico", "{s} peripheral facial nerve (VII)"], syndrome: ["SYN.PERIPHERAL_FACIAL", "Parálisis facial periférica", "Peripheral facial palsy"],
    explains: ["/cranial_nerves/VII/**/{S}", "/cranial_nerves/V/corneal_reflex/{S}"],
    nuclei: [{ atlas_id: "bs.pons.{s}.cn7_fascicle", role: "pathway", order: 1 }, { atlas_id: "bs.pons.{s}.facial_motor_nucleus", role: "pathway", order: 0 }], view: "lateral_{s}",
    suggest: [{ pointer: "/cranial_nerves/VIII/hearing", es: "Audición y otoscopia: hipoacusia o vesículas (Ramsay Hunt) cambian el manejo.", en: "Hearing and otoscopy: hearing loss or vesicles (Ramsay Hunt) change management." }] },
  { id: "LOC-CN-008", n: 8, part: "vestibular", prior: 1, when: { val: "/cranial_nerves/VIII/head_impulse/{S}", in: ["abnormal"] }, review: REV,
    text: ["Síndrome vestibular agudo con impulso cefálico patológico hacia el lado {S}, nistagmo horizontal unidireccional y sin desviación oblicua (HINTS periférico): nervio vestibular {s} (neuritis vestibular; laberintitis si hay hipoacusia).",
      "Acute vestibular syndrome with abnormal head impulse to the {S}, unidirectional horizontal nystagmus and no skew (peripheral HINTS): {s} vestibular nerve (vestibular neuritis; labyrinthitis if hearing is reduced)."],
    label: ["Nervio vestibular (VIII) {s}", "{s} vestibular nerve (VIII)"], syndrome: ["SYN.VESTIBULAR_NEURITIS", "Neuritis vestibular (síndrome vestibular agudo periférico)", "Vestibular neuritis (peripheral acute vestibular syndrome)"],
    never: ["/cranial_nerves/VIII/*/{O}"],
    explains: ["/cranial_nerves/VIII/**", "/cranial_nerves/eom/nystagmus", "/gait/lateropulsion", "/gait/pattern", "/gait/romberg", "/gait/tandem", "/coordination/truncal_ataxia"],
    // HINTS: any central sign (skew, central-type nystagmus) argues strongly against a peripheral cause (hard, not just unexplained).
    contradicts: [{ when: { val: "/cranial_nerves/eom/skew_deviation", in: ["present"] }, kind: "hard" }, { when: sign("SIGN.APPENDICULAR_ATAXIA", "any"), kind: "hard" },
      { when: { any: [{ val: "/cranial_nerves/eom/nystagmus/type", in: ["vertical_upbeat", "vertical_downbeat", "torsional", "gaze_evoked"] }, { val: "/cranial_nerves/eom/nystagmus/fast_phase", in: ["direction_changing", "up", "down", "{S}"] }] }, kind: "hard" }],
    alsoLesion: ["cn.8.{s}.nerve"], nuclei: [{ atlas_id: "bs.pons.{s}.vestibular_nuclei", role: "pathway", order: 1 }], focus: "cn.8.{s}.nerve", view: "lateral_{s}",
    suggest: [{ pointer: "/cranial_nerves/VIII/hearing/{S}", es: "Audición del mismo lado: una sordera brusca con vértigo en una persona con riesgo vascular puede deberse a isquemia en el territorio de la AICA, aunque el impulso cefálico sea patológico.", en: "Hearing on the same side: sudden deafness with vertigo in a person at vascular risk can be ischaemia in the AICA territory even with an abnormal head impulse." },
      { pointer: "/cranial_nerves/eom/skew_deviation", es: "Desviación oblicua (cover test): si existe, sospechar lesión central de tronco o cerebelo aunque el impulso sea patológico.", en: "Skew deviation (cover test): if present, suspect brainstem/cerebellar stroke even with an abnormal head impulse." }] },
  // 0.8.0 MedBot batch-03 B14 (pending MedBot). The trochlear nucleus is CONTRALATERAL (fibres decussate): highlighted as pathway.
  { id: "LOC-CN-004", n: 4, part: "nerve", prior: 0.5, clearSign: true, when: { val: "/cranial_nerves/eom/cn4_palsy/{S}", in: ["present", "partial", "complete"] }, review: "0.8.0 MedBot batch-03 (pending MedBot/neurologist review)",
    text: ["Paresia del IV par {S_lado} (diplopía vertical que empeora al mirar abajo y hacia dentro): nervio troclear {s}, o su núcleo en el mesencéfalo contralateral (las fibras se cruzan). La inclinación de la cabeza hacia el lado sano y la prueba de Bielschowsky lo confirman; la desviación oblicua (skew) es el diferencial central.",
      "{S} CN IV palsy (vertical diplopia worse looking down and in): {s} trochlear nerve, or its nucleus in the contralateral midbrain (fibres decussate). Head tilt to the healthy side and the Bielschowsky test confirm it; skew deviation is the central differential."],
    label: ["Nervio troclear (IV) {s}", "{s} trochlear nerve (IV)"], syndrome: ["SYN.CN4_PALSY", "Paresia del IV par", "Fourth nerve palsy"],
    explains: ["/cranial_nerves/eom/cn4_palsy/{S}", "/cranial_nerves/eom/diplopia"], contradicts: [...NOT_FATIGABLE, { when: { val: "/cranial_nerves/eom/skew_deviation", in: ["present"] }, kind: "soft" }],
    nuclei: [{ atlas_id: "bs.midbrain.m.trochlear_decussation", role: "pathway", order: 1 }], view: "posterior",
    suggest: [{ pointer: "/cranial_nerves/eom/skew_deviation", es: "Cover test alterno e inclinación cefálica (Bielschowsky, 3 pasos de Parks): la desviación oblicua (skew) apunta a tronco/cerebelo, no al IV.", en: "Alternate cover test and head tilt (Bielschowsky, Parks 3-step): skew deviation points to brainstem/cerebellum, not CN IV." },
      { pointer: "/cranial_nerves/eom/cn3_palsy", es: "III par y pupilas: descartan una lesión mesencefálica o del seno cavernoso más amplia.", en: "CN III and pupils: exclude a broader midbrain or cavernous sinus lesion." }] },
  // 0.9.0 (MedBot PR #8 PR19: winging from trapezius weakness = XI, not long thoracic). Pending MedBot.
  { id: "LOC-CN-011", n: 11, part: "nerve", prior: 1, review: "0.9.0 MedBot PR #8 PR19 (pending MedBot/neurologist review)",
    when: { all: [{ any: [fn("anyVal", { pointers: ["/cranial_nerves/XI/trapezius/{S}"], in: ["0", "1", "2", "2+", "3-", "3", "3+", "4-", "4", "4+", "5-"] }), fn("anyVal", { pointers: ["/cranial_nerves/XI/scm/{S}"], in: ["0", "1", "2", "2+", "3-", "3", "3+", "4-", "4", "4+", "5-"] })] }, { not: sign("SIGN.UMN_PATTERN") }] },
    text: ["Trapecio y/o esternocleidomastoideo débiles {S_lado} (escápula alada lateral si hay trapecio): nervio accesorio (XI) {s}; (la lesión iatrogénica del triángulo posterior del cuello es una causa posible).",
      "{S} weak trapezius and/or sternocleidomastoid (lateral winging with trapezius): {s} accessory nerve (XI); (iatrogenic posterior-triangle neck injury is a possible cause)."],
    label: ["Nervio accesorio (XI) {s}", "{s} accessory nerve (XI)"], syndrome: ["SYN.CN11_PALSY", "Paresia del XI par", "Accessory nerve palsy"],
    explains: ["/cranial_nerves/XI/**/{S}", "/motor/scapular_winging/{S}", "/motor/groups/shoulder_abduction/{S}"], contradicts: [...NOT_FATIGABLE, { when: { all: [{ any: [{ val: "/cranial_nerves/XI/trapezius/L", in: XI_WEAK }, { val: "/cranial_nerves/XI/scm/L", in: XI_WEAK }] }, { any: [{ val: "/cranial_nerves/XI/trapezius/R", in: XI_WEAK }, { val: "/cranial_nerves/XI/scm/R", in: XI_WEAK }] }] }, kind: "soft" }], view: "posterior",
    suggest: [{ pointer: "/cranial_nerves/XI/scm", es: "Esternocleidomastoideo: débil = lesión proximal del XI (antes de la rama al ECM).", en: "Sternocleidomastoid: weak = proximal XI lesion (before the SCM branch)." }] },
];
const BY_ID = new Map(CN_TABLE.map((r) => [r.id, cranialRule(r)]));
export const CN = (id: string): LocRule => { const r = BY_ID.get(id); if (!r) throw new Error(`CN family: no row ${id}`); return r; };
