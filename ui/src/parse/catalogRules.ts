// Catalog-driven rules: every field and option of the form can be dictated, using the labels shown in the UI plus the
// synonyms below. The hand-written rules in parser.ts keep priority over the clinical shorthand they already know;
// this layer covers everything else, with the same honesty: unknown side or value → a question, never a guess.
import { DERMATOMES, DTRS, FIELDS, MUSCLES, NERVE_LABELS, NERVES, SYNDROMES } from '../catalog/catalog'
import { presetPatches } from '../model/presets'
import type { Field, Txt, Value } from '../catalog/types'
import { t, VALUE_LABELS } from '../catalog/values'
import { DIR_LABELS } from '../catalog/values'
import { findingText } from '../model/format'
import type { Patch, PendingOption } from '../model/types'
import { negatedBefore } from './negation'
import { stripAccents } from './normalize'

export type Side = 'L' | 'R'
export interface Sink {
  add(ptr: string, v: Value, raw: string): void
  ask(raw: string, question: Txt, options: PendingOption[], note?: string): void
}

const STOP = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'en', 'a', 'al', 'con', 'the', 'of', 'to', 'y', 'e', 'un', 'una', 'por'])
const stem = (w: string) => (w.length > 3 ? w.replace(/(es|s)$/, '').replace(/[aoe]$/, '') : w)
/** Folded, stemmed content tokens. Side words are dropped: they are read separately. */
export const tokens = (s: string): string[] => stripAccents(s).toLowerCase().replace(/[·()«»“”",;:.]/g, ' ').replace(/[-/](?=[a-z])/g, ' ')
  .split(/\s+/).filter((w) => w && !STOP.has(w)).map(stem)

/** Position of `needle` inside `hay` in order, allowing up to 2 extra words between consecutive tokens. */
function find(hay: string[], needle: string[], used: Set<number>): number[] | null {
  if (!needle.length) return null
  for (let s = 0; s < hay.length; s++) {
    if (hay[s] !== needle[0] || used.has(s)) continue
    const idx = [s]
    let at = s
    for (let k = 1; k < needle.length; k++) {
      let next = -1
      for (let j = at + 1; j <= at + 3 && j < hay.length; j++) if (hay[j] === needle[k] && !used.has(j)) { next = j; break }
      if (next < 0) break
      idx.push(next); at = next
    }
    if (idx.length === needle.length) return idx
  }
  return null
}

/** Extra spoken names per field template. */
export const NAMES: Record<string, string[]> = {
  '/mental_status/consciousness': ['consciencia', 'conciencia', 'nivel de conciencia'],
  '/mental_status/orientation/person': ['orientado en persona'], '/mental_status/orientation/place': ['orientado en lugar', 'orientado en espacio', 'orientacion espacial'],
  '/mental_status/orientation/time': ['orientado en tiempo', 'orientacion temporal'], '/mental_status/orientation/situation': ['orientado en situacion'],
  '/mental_status/orientation/count': ['esferas orientadas', 'esferas'],
  '/mental_status/language/fluency': ['fluencia', 'lenguaje'], '/mental_status/language/naming': ['nominacion'],
  
  '/mental_status/language/dominant_hemisphere': ['hemisferio dominante', 'dominancia hemisferica'],
  '/meta/handedness': ['lateralidad', 'mano dominante'],
  '/mental_status/neglect/side': ['heminegligencia', 'negligencia', 'hemiatencion'], '/mental_status/neglect/modalities': ['negligencia'],
  '/mental_status/cortical_signs/gerstmann': ['gerstmann'], 
  '/mental_status/attention/overall': ['atencion', 'concentracion'], '/mental_status/attention/alertness': ['alerta', 'arousal', 'vigilia'],
  '/mental_status/attention/focused': ['atencion focalizada', 'atencion focal'], '/mental_status/attention/sustained': ['atencion sostenida', 'mantenimiento atencional', 'vigilancia'],
  '/mental_status/attention/selective': ['atencion selectiva'], '/mental_status/attention/alternating': ['atencion alternante', 'alternante'], '/mental_status/attention/divided': ['atencion dividida', 'dividida'],
  '/mental_status/memory/overall': ['memoria', 'amnesia'], '/mental_status/memory/immediate': ['memoria inmediata', 'span de digitos', 'registro'], '/mental_status/memory/working': ['memoria de trabajo', 'memoria operativa'],
  // fields without a rule (catalog/notes.ts)
  '/signs/movement/rest_tremor/{S}': ['temblor en reposo', 'tremor de reposo', 'temblor parkinsoniano'],
  '/signs/movement/bradykinesia/{S}': ['bradiquinesia', 'hipocinesia'],
  '/signs/movement/chorea/{S}': ['movimientos coreicos'],
  '/signs/movement/myoclonus/{S}': ['mioclonias', 'mioclonia'],
  '/signs/movement/asterixis/{S}': ['flapping'],
  '/signs/movement/pull_test': ['pull test', 'test de empuje', 'retropulsion'],
  '/signs/eye/dix_hallpike/{S}': ['dix hallpike', 'hallpike'],
  '/signs/eye/pursuit': ['seguimiento ocular'],
  '/signs/eye/saccades': ['movimientos sacadicos'],
  '/signs/maneuvers/lasegue/{S}': ['elevacion de la pierna recta', 'signo de lasegue'],
  '/signs/maneuvers/crossed_lasegue/{S}': ['lasegue cruzado', 'lasegue contralateral', 'signo de fajersztajn', 'crossed straight leg raise'],
  '/signs/movement/hemiballism/{S}': ['hemibalismo', 'hemibalismus', 'balismo'],
  '/signs/eye/convergence_retraction': ['nistagmo de convergencia retraccion', 'nistagmo convergencia retraccion', 'convergencia retraccion', 'nistagmo retractorio'],
  '/signs/maneuvers/lhermitte': ['signo de lhermitte'],
  '/signs/gait/freezing': ['freezing', 'congelacion'],
  '/signs/autonomic/orthostatic': ['hipotension postural'],
  '/signs/cognition/mmse': ['minimental', 'mini mental', 'mmse'],
  '/signs/cognition/moca': ['moca'],
  '/signs/cognition/delirium': ['sindrome confusional', 'sindrome confusional agudo'],
  '/signs/cognition/mood': ['estado de animo', 'animo'],
  '/signs/face/synkinesis/{S}': ['sincinesias', 'sincinesia'],
  '/signs/face/hypomimia': ['amimia', 'cara de mascara'],
  '/signs/cn/tonic_pupil/{S}': ['pupila tonica', 'pupila de adie'],
  '/signs/cn/argyll_robertson': ['argyll robertson'],
  '/signs/cn/red_desaturation/{S}': ['desaturacion de color', 'desaturacion del color'],
  '/signs/cn/onion_skin/{S}': ['capas de cebolla', 'solder'],
  '/sensory/cortical/topognosis/{S}': ['topognosia'],
  '/signs/response/threat_blink/{S}': ['reflejo de amenaza'],
  '/signs/pain/headache': ['cefalea'],
  '/signs/pain/back': ['lumbalgia'],
  '/signs/pain/neck': ['cervicalgia'],
  '/signs/pain/radicular/{S}': ['ciatica', 'cervicobraquialgia'],
  '/mental_status/memory/short_term': ['memoria a corto plazo', 'memoria reciente', 'recuerdo diferido', 'memoria corto plazo'],
  '/mental_status/memory/long_term': ['memoria a largo plazo', 'memoria remota', 'memoria autobiografica', 'memoria largo plazo'],
  '/mental_status/memory/semantic': ['memoria semantica'], '/mental_status/memory/procedural': ['memoria procedimental', 'procedimental'],
  '/mental_status/memory/recognition': ['mejora con claves', 'con claves', 'reconocimiento', 'con claves o reconocimiento'], '/mental_status/memory/material': ['material afectado', 'memoria verbal', 'memoria visual'],
  '/mental_status/executive/overall': ['funciones ejecutivas', 'funcion ejecutiva', 'disfuncion ejecutiva'],
  '/mental_status/executive/planning': ['planificacion', 'planeamiento'], '/mental_status/executive/abstraction': ['abstraccion', 'semejanzas', 'refranes'],
  '/mental_status/executive/judgment': ['juicio', 'juicio critico'], '/mental_status/executive/phonemic_fluency': ['fluencia fonetica', 'fluencia verbal fonetica', 'fluencia fonologica'],
  '/mental_status/executive/inhibition': ['inhibicion', 'go no go', 'control inhibitorio'], '/mental_status/executive/flexibility': ['flexibilidad cognitiva', 'flexibilidad mental', 'secuencias de luria', 'perseveracion'],
  '/mental_status/executive/abulia': ['abulia', 'apatia'],
  '/mental_status/praxis/overall': ['apraxia', 'apraxia global'], '/mental_status/praxis/ideomotor': ['apraxia ideomotora', 'apraxia ideomotriz', 'ideomotora'], '/mental_status/praxis/ideational': ['apraxia ideatoria', 'apraxia ideacional'],
  '/mental_status/praxis/ideomotor_limbs': ['extremidades ideomotora', 'extremidades de la apraxia ideomotora', 'solo mano izquierda', 'solo mano derecha'],
  '/mental_status/praxis/constructional': ['apraxia constructiva', 'apraxia disconstructiva', 'apraxia construccional'], '/mental_status/praxis/dressing': ['apraxia del vestir', 'apraxia de vestido'],
  '/mental_status/praxis/buccofacial': ['apraxia bucofacial', 'apraxia orofacial', 'apraxia buco facial'],
  '/mental_status/visuospatial/overall': ['funcion visuoespacial global'], '/mental_status/visuospatial/perception': ['percepcion visuoespacial', 'visuoespacial', 'funcion visuoespacial'],
  '/mental_status/visuospatial/topographic': ['orientacion topografica', 'desorientacion topografica'],
  '/mental_status/visuospatial/object_agnosia': ['agnosia visual', 'agnosia de objetos', 'agnosia visual de objetos'], '/mental_status/visuospatial/prosopagnosia': ['prosopagnosia'],
  '/mental_status/visuospatial/simultanagnosia': ['simultanagnosia', 'balint'], '/mental_status/visuospatial/optic_ataxia': ['ataxia optica'], '/mental_status/visuospatial/ocular_apraxia': ['apraxia ocular', 'apraxia oculomotora'],
  '/speech/apraxia_of_speech': ['apraxia del habla'], '/speech/dysarthria_type': ['disartria'],
  '/cranial_nerves/II/acuity_measured/{S}': ['agudeza visual', 'snellen'],
  '/cranial_nerves/II/visual_fields/pattern': ['campimetria', 'campo visual'],
  '/cranial_nerves/II/visual_fields/macular_sparing': ['respeto macular', 'preservacion macular'],
  '/cranial_nerves/II/rapd': ['defecto pupilar aferente', 'dpar', 'pupila de marcus gunn', 'marcus gunn', 'defecto aferente relativo'],
  '/cranial_nerves/II/fundus/{S}': ['fondo ojo', 'funduscopia', 'papila'], '/cranial_nerves/II/visual_extinction': ['extincion visual'],
  '/cranial_nerves/pupils/size/{S}': ['pupila', 'tamano pupila'], '/cranial_nerves/pupils/size_mm/{S}': ['diametro pupilar', 'pupila'],
  '/cranial_nerves/pupils/light_reaction/{S}': ['fotomotor', 'reflejo fotomotor', 'reaccion a la luz'],
  '/cranial_nerves/pupils/light_reaction_consensual/{S}': ['consensual', 'reflejo fotomotor consensual'],
  '/cranial_nerves/pupils/accommodation/{S}': ['acomodacion'], '/cranial_nerves/pupils/anisocoria_mm': ['anisocoria'],
  '/cranial_nerves/pupils/anisocoria_greater_in': ['anisocoria mayor'],
  '/cranial_nerves/eom/cn3_palsy/{S}': ['paresia del tercer par', 'tercer par', 'paresia del iii par', 'iii par', 'paralisis del iii', 'iii', 'el iii'],
  '/cranial_nerves/eom/cn4_palsy/{S}': ['paresia del cuarto par', 'cuarto par', 'iv par', 'paralisis del iv'],
  '/cranial_nerves/eom/cn6_palsy/{S}': ['paresia del sexto par', 'sexto par', 'vi par', 'paralisis del vi'],
  '/cranial_nerves/eom/ino/{S}': ['oftalmoplejia internuclear'], '/cranial_nerves/eom/gaze_deviation': ['desviacion conjugada', 'desviacion de la mirada', 'mirada desviada'],
  '/cranial_nerves/eom/horizontal_gaze_palsy': ['paralisis de la mirada horizontal', 'paresia mirada horizontal'],
  '/cranial_nerves/eom/vertical_gaze_palsy': ['paralisis de la mirada vertical', 'paresia mirada vertical'],
  '/cranial_nerves/eom/skew_deviation': ['skew', 'desviacion oblicua'],
  '/cranial_nerves/eom/nystagmus/type': ['nistagmo'], '/cranial_nerves/eom/nystagmus/fast_phase': ['fase rapida', 'nistagmo fase rapida'],
  '/cranial_nerves/V/corneal_reflex/{S}': ['corneal'], '/cranial_nerves/V/jaw_motor/{S}': ['musculos masticadores', 'maseteros'],
  '/cranial_nerves/V/jaw_deviation': ['desviacion mandibular', 'desviacion de la mandibula', 'mandibula desviada'],
  '/cranial_nerves/VII/forehead/{S}': ['musculatura frontal'], '/cranial_nerves/VII/lower_face/{S}': ['facial inferior', 'hemicara inferior'],
  '/cranial_nerves/VII/automatic_voluntary_dissociation/{S}': ['disociacion automatico voluntaria'],
  '/cranial_nerves/VII/taste_anterior/{S}': ['gusto'], '/cranial_nerves/VIII/hearing/{S}': ['oido', 'hipoacusia'],
  '/cranial_nerves/VIII/head_impulse/{S}': ['impulso cefalico', 'maniobra de impulso', 'head impulse', 'halmagyi'],
  '/cranial_nerves/IX_X/palate_elevation/{S}': ['velo del paladar', 'paladar', 'velo'], '/cranial_nerves/IX_X/uvula_deviation': ['uvula'],
  '/cranial_nerves/IX_X/gag/{S}': ['nauseoso'], '/cranial_nerves/XI/scm/{S}': ['esternocleidomastoideo', 'ecm'], '/cranial_nerves/XI/trapezius/{S}': ['trapecio'],
  '/cranial_nerves/XII/deviation': ['desviacion de la lengua', 'lengua desviada', 'lengua se desvia', 'lengua'],
  '/cranial_nerves/XII/atrophy/{S}': ['atrofia lingual', 'atrofia de la lengua'], '/cranial_nerves/XII/fasciculations': ['fasciculaciones linguales', 'fasciculaciones de la lengua', 'fasciculaciones en la lengua'],
  '/motor/tone/upper_limb/{S}': ['tono mmss', 'tono brazo', 'tono miembro superior', 'tono extremidad superior'],
  '/motor/tone/lower_limb/{S}': ['tono mmii', 'tono pierna', 'tono miembro inferior', 'tono extremidad inferior'],
  '/motor/maintenance/arm/{S}': ['barre', 'pronacion', 'barre mmss', 'maniobra de barre', 'pronator drift'],
  '/motor/maintenance/leg/{S}': ['mingazzini'], '/motor/ashworth/upper_limb/{S}': ['ashworth mmss', 'ashworth brazo', 'ashworth miembro superior'],
  '/motor/ashworth/lower_limb/{S}': ['ashworth mmii', 'ashworth pierna', 'ashworth miembro inferior'], '/motor/scapular_winging/{S}': ['escapula alada'],
  '/reflexes/jaw_jerk': ['reflejo mandibular', 'maseterino'],
  '/reflexes/superficial/abdominal_upper/{S}': ['abdominal superior'], '/reflexes/superficial/abdominal_lower/{S}': ['abdominal inferior'],
  '/reflexes/superficial/cremasteric/{S}': ['reflejo cremasterico'], '/reflexes/superficial/anal/{S}': ['reflejo anal'],
  '/reflexes/frontal_release/grasp/{S}': ['reflejo de prension', 'grasping', 'grasp'], '/reflexes/frontal_release/palmomental/{S}': ['reflejo palmomentoniano'],
  '/reflexes/frontal_release/snout': ['reflejo de hociqueo'], '/reflexes/frontal_release/sucking': ['reflejo de succion'], '/reflexes/frontal_release/glabellar': ['reflejo glabelar'],
  '/sensory/overall/pain_temp': ['sensibilidad termoalgesica', 'sensibilidad dolorosa'], '/sensory/overall/light_touch': ['sensibilidad tactil'],
  '/sensory/overall/vibration': ['sensibilidad vibratoria', 'palestesia'], '/sensory/overall/proprioception': ['sensibilidad posicional', 'propiocepcion', 'artrocinetica'],
  '/sensory/level_convention': ['nivel anotado'],
  '/sensory/cortical/two_point_discrimination/{S}': ['dos puntos', '2 puntos', 'discriminacion 2 puntos'], '/sensory/extinction/{S}': ['extincion sensitiva', 'extincion tactil'],
  '/coordination/rapid_alternating/{S}': ['movimientos alternantes'], '/coordination/rebound/{S}': ['rebote', 'fenomeno de rebote'],
  '/gait/pattern': ['marcha'], '/gait/tandem': ['tandem'], '/gait/heel_walk/{S}': ['marcha talones'], '/gait/toe_walk/{S}': ['marcha puntillas'],
  '/gait/romberg/fall_direction': ['romberg caida', 'romberg cae'], '/gait/romberg/unsteady_eyes_open': ['romberg inestable ojos abiertos', 'inestable ojos abiertos'],
  '/fatigability/ptosis/{S}': ['ptosis fatigable'], '/fatigability/diplopia': ['diplopia fatigable'], '/fatigability/bulbar': ['fatigabilidad bulbar'],
  '/fatigability/limb': ['fatigabilidad de miembros', 'fatigabilidad de extremidades'],
  '/sphincters/anal_tone': ['tono anal', 'tono del esfinter'], '/sphincters/voluntary_anal_contraction': ['contraccion anal voluntaria', 'contraccion voluntaria del esfinter'],
  '/sphincters/bladder': ['vejiga', 'esfinter vesical', 'orina'], '/sphincters/bowel': ['intestino', 'esfinter anal intestinal'],
}
const DTR_NAMES: Record<string, string[]> = { finger_flexor: ['flexor de los dedos', 'reflejo flexor de los dedos'], adductor: ['reflejo aductor'], medial_hamstring: ['isquiotibial medial'], tibialis_posterior: ['reflejo tibial posterior'] }
/** Templates whose dictation is already owned by a hand-written rule: the catalog layer only backs them up. */
export const OWNED = [/^\/motor\/groups\//, /^\/reflexes\/deep_tendon\/(biceps|triceps|brachioradialis|patellar|achilles)\//, /^\/reflexes\/plantar\//]

/** Spoken synonyms of option values, shared by all fields that offer the value. */
const VALUE_SYN: Record<string, string[]> = {
  normal: ['normal', 'conservado', 'sin alteraciones', 'intacto', 'preservado'], full: ['completos', 'conservados', 'sin defectos'],
  reduced: ['reducido', 'disminuido', 'hipoactivo', 'debil'], absent: ['ausente', 'abolido', 'negativo'], present: ['presente', 'positivo'],
  weak: ['debil', 'paretico', 'afectado', 'alterado'], intact: ['intacto', 'conservado', 'normal', 'preservado'], impaired: ['alterado', 'alterada', 'afectado', 'dificultad', 'patologico'],
  abnormal: ['alterado', 'patologico', 'positivo', 'anormal'], oriented: ['orientado'], disoriented: ['desorientado', 'no orientado'],
  alert: ['alerta', 'vigil', 'consciente'], drowsy: ['somnoliento', 'obnubilado'], stupor: ['estuporoso', 'estupor'], coma: ['comatoso'],
  nonfluent: ['no fluente'], none: ['sin desviacion', 'centrado'], partial: ['parcial', 'incompleto'], complete: ['completo', 'total'],
  brisk: ['normal', 'reactivo', 'presente', 'conservado'], sluggish: ['lento', 'perezoso'], nonreactive: ['arreactivo', 'no reactivo', 'abolido'],
  miotic: ['miotica', 'miosis', 'contraida'], mydriatic: ['midriatica', 'midriasis', 'dilatada'], hypo: ['hipoestesia', 'disminuido', 'hipo'], anesthesia: ['anestesia', 'abolido'], hyper: ['hiperestesia', 'aumentado'],
  papilledema: ['edema de papila', 'edema papilar'], optic_atrophy: ['atrofia', 'palidez papilar'], light_perception: ['solo percibe luz', 'percepcion de luz'], no_light_perception: ['no percibe luz', 'amaurosis'],
  improves: ['mejora', 'mejora con claves'], no_improvement: ['no mejora', 'sin mejoria'], verbal: ['verbal'], visual: ['visual'], left_only: ['solo izquierda', 'solo mano izquierda'], right_only: ['solo derecha', 'solo mano derecha'],
  midline: ['centrado', 'no lateraliza', 'linea media'], positive: ['positivo'], negative: ['negativo'],
  spastic: ['espastico', 'espasticidad', 'hipertonia espastica'], rigid_leadpipe: ['tubo de plomo', 'rigidez plastica'], rigid_cogwheel: ['rueda dentada'],
  pronator_drift: ['pronacion', 'prona', 'pronador'], downward_drift: ['claudica', 'claudicacion', 'cae', 'positivo'], upward_lateral_drift: ['hacia arriba', 'deriva ascendente'],
  upgaze: ['hacia arriba', 'supraversion', 'supraduccion'], downgaze: ['hacia abajo', 'infraversion'], both: ['ambas direcciones', 'ambas'],
  dysmetria: ['dismetria', 'dismetrico'], intention_tremor: ['temblor intencional', 'temblor de intencion'], ataxic: ['ataxico', 'ataxia'], dysdiadochokinesia: ['disdiadococinesia', 'adiadococinesia'],
  limited_by_weakness: ['no valorable', 'limitado por paresia'], unable: ['imposible', 'incapaz', 'no puede', 'no deambula', 'no camina'], unable_to_stand: ['no se mantiene en pie', 'no se tiene en pie'],
  retention: ['retencion', 'globo vesical'], overflow_incontinence: ['rebosamiento'], urgency_incontinence: ['urgencia'], incontinence: ['incontinencia'], constipation: ['estrenimiento'],
  unsustained: ['agotable'], sustained: ['inagotable', 'sostenido'], forward: ['adelante', 'delante'], backward: ['atras'], direction_changing: ['cambiante', 'cambia de direccion'], up: ['hacia arriba'], down: ['hacia abajo'],
  ataxic_scanning: ['escandida', 'ataxica'], other: ['otro'], unclassified: ['no clasificable'], broca: ['broca', 'motora'], wernicke: ['wernicke', 'sensitiva'],
  vertical_upbeat: ['vertical hacia arriba'], vertical_downbeat: ['vertical hacia abajo'], horizontal_torsional: ['horizontorrotatorio', 'horizontal rotatorio'], torsional: ['rotatorio', 'torsional'], gaze_evoked: ['evocado por la mirada'],
  mild: ['leve', 'ligero', 'ligera'], moderate: ['moderado', 'moderada', 'media'], severe: ['grave', 'severo', 'severa', 'marcado', 'marcada'],
  paresthesia: ['parestesias', 'hormigueo'], dysesthesia: ['disestesias'], allodynia: ['alodinia'],
}
const TEMPLATE_SYN: Record<string, Record<string, string[]>> = {
  '/mental_status/consciousness': { alert: ['alerta'], drowsy: ['somnoliento', 'obnubilado'] },
  '/meta/handedness': { right: ['diestro'], left: ['zurdo'] },
  '/mental_status/neglect/side': { none: ['sin heminegligencia', 'ausente'] },
  '/cranial_nerves/II/visual_fields/pattern': { monocular_loss: ['amaurosis', 'perdida de vision monocular'], constricted: ['vision en tunel', 'constriccion concentrica'] },
  '/cranial_nerves/eom/diplopia': { binocular_horizontal: ['horizontal'], binocular_vertical: ['vertical'] },
  '/reflexes/superficial/abdominal_upper/{S}': {}, '/gait/romberg/result': {},
}

interface Opt { value: Value; alias: string[] }
export interface Spec { field: Field; names: string[][]; options: Opt[]; kind: 'presence' | 'bool' | 'number' | 'dir' | 'side' | 'choice' }

const clean = (s: string) => s.replace(/\([^)]*\)/g, ' ').replace(/^[IVX]+(?:[–-][IVX]+)?\s*·/, ' ')
const uniq = (xs: string[][]) => [...new Map(xs.filter((x) => x.length).map((x) => [x.join(' '), x])).values()]

function optionAliases(fl: Field, v: string): string[] {
  const labels = [fl.optLabels?.[v], fl.dir ? DIR_LABELS[v] : undefined, VALUE_LABELS[v]]
  const own = fl.optLabels?.[v] ?? (fl.dir ? DIR_LABELS[v] : undefined)
  const base = own ? [own.es, own.en] : labels.flatMap((x) => (x ? [x.es, x.en] : []))
  return [...base, ...base.map(clean), ...(VALUE_SYN[v] ?? []), ...(TEMPLATE_SYN[fl.ptr]?.[v] ?? [])]
}

function build(fl: Field): Spec | null {
  if (fl.control === 'hidden') return null
  if (/^\/(sensory\/(regions|positive|level|patterns)|motor\/(groups|atrophy|fasciculations)|reflexes\/(reinforced|plantar|clonus\/[a-z]+\/\{S\}\/state))\//.test(fl.ptr)) {
    if (!/^\/reflexes\/clonus\//.test(fl.ptr)) return null
  }
  const dtr = fl.ptr.match(/^\/reflexes\/deep_tendon\/([a-z_]+)\//)
  if (dtr && OWNED[1].test(fl.ptr)) return null
  const rawNames = fl.ptr === '/cranial_nerves/VIII/weber'
    ? ['weber', 'prueba de weber', 'weber del viii', 'diapason de weber', 'diapason weber', ...(NAMES[fl.ptr] ?? [])]
    : [fl.label.es, fl.label.en, clean(fl.label.es), clean(fl.label.en), ...(NAMES[fl.ptr] ?? []), ...(dtr ? DTR_NAMES[dtr[1]] ?? [] : [])]
  const names = uniq(rawNames.map(tokens))
  const opts = (fl.options ?? []) as readonly string[]
  const kind: Spec['kind'] = fl.control === 'bool' ? 'bool' : fl.control === 'number' || fl.control === 'measure' ? 'number'
    : opts.includes('present') && opts.includes('absent') && opts.length === 2 ? 'presence' : fl.dir ? 'dir' : opts.includes('L') && opts.includes('R') ? 'side' : 'choice'
  return { field: fl, names, kind, options: opts.map((v) => ({ value: v, alias: optionAliases(fl, v) })) }
}
export const SPECS: Spec[] = FIELDS.map((r) => build(r.field)).filter((x): x is Spec => !!x)

const NEGWORD = /\b(no|sin|niega|ausencia|without|ni)\b/
const NORMALWORD = /\b(normal(es)?|conservad[oa]s?|sin alteraciones|correct[oa]s?|intact[oa]s?|preservad[oa]s?)\b/
const SIDE_TOK = new Set(['derech', 'izquierd', 'dcha', 'dcho', 'izda', 'izdo', 'right', 'left', 'bilateral', 'ambos', 'ambas'])
const sideWord = (low: string): 'L' | 'R' | 'bilateral' | undefined => {
  const r = /\b(derech[oa]s?|dcha|dcho|right)\b/.test(low), l = /\b(izquierd[oa]s?|izda|izdo|left)\b/.test(low)
  if (/\b(bilateral(es|mente)?|ambos|ambas)\b/.test(low) || (r && l)) return 'bilateral'
  return r ? 'R' : l ? 'L' : undefined
}
const SIDES: { sides: Side[]; label: Txt }[] = [
  { sides: ['R'], label: t('Derecho', 'Right') }, { sides: ['L'], label: t('Izquierdo', 'Left') }, { sides: ['R', 'L'], label: t('Ambos lados', 'Both sides') },
]
const leaf = (fl: Field, s?: Side) => (s ? fl.ptr.replace('{S}', s) : fl.ptr)

interface Match { spec: Spec; name: number[]; value?: Value; valueIdx: number[]; score: number }

function bestMatches(toks: string[]): Match[] {
  const found: Match[] = []
  for (const spec of SPECS) {
    let name: number[] | null = null
    for (const n of spec.names) { const m = find(toks, n, new Set()); if (m && (!name || m.length > name.length)) name = m }
    if (!name) continue
    const used = new Set(name)
    let value: Value | undefined, valueIdx: number[] = [], vlen = 0
    for (const o of spec.options) for (const a of o.alias) {
      const at = tokens(a)
      // «Ojo derecho», «Hacia D»: pure side words are handled by the side reader.
      if (!at.length || at.every((x) => SIDE_TOK.has(x))) continue
      const m = find(toks, at, used)
      if (m && at.join('').length > vlen) { value = o.value; valueIdx = m; vlen = at.join('').length }
    }
    found.push({ spec, name, value, valueIdx, score: name.length * 100 + name.reduce((a, i) => a + toks[i].length, 0) + (value !== undefined ? 50 : 0) })
  }
  return found.sort((a, b) => b.score - a.score)
}

const optionPatches = (fl: Field, v: Value, label?: Txt): PendingOption[] =>
  fl.ptr.includes('{S}')
    ? SIDES.map((s) => ({ label: label ? t(`${label.es} · ${s.label.es}`, `${label.en} · ${s.label.en}`) : s.label, patch: s.sides.map((sd) => ({ ptr: leaf(fl, sd), v })) }))
    : [{ label, patch: [{ ptr: fl.ptr, v }] }]

function emit(o: Sink, raw: string, fl: Field, v: Value, side: ReturnType<typeof sideWord>) {
  if (!fl.ptr.includes('{S}')) { o.add(fl.ptr, v, raw); return }
  if (side) { (side === 'bilateral' ? (['R', 'L'] as Side[]) : [side]).forEach((s) => o.add(leaf(fl, s), v, raw)); return }
  o.ask(raw, t(`${fl.label.es}: ¿qué lado?`, `${fl.label.en}: which side?`), optionPatches(fl, v))
}

/** One field from the catalog named in the clause. */
function catalogField(raw: string, low: string, o: Sink): boolean {
  const toks = tokens(low)
  const all = bestMatches(toks)
  if (!all.length) return false
  const best = all[0]
  // Same words name several fields (e.g. «disartria» and «tipo de disartria»): prefer the one whose value was heard.
  const m = all.find((x) => x.name.length === best.name.length && x.value !== undefined) ?? best
  const fl = m.spec.field
  const side = sideWord(low)
  const negated = NEGWORD.test(low)
  let value = m.value

  if (m.spec.kind === 'number') {
    const rest = low.replace(/\b[ctls]\d{1,2}\b/g, ' ')
    const num = fl.control === 'measure' ? rest.match(/\b(\d{1,2}\/\d{1,3}|[01][.,]\d{1,2})\b/)?.[1] : rest.match(/\b(\d{1,2}(?:[.,]5)?)\b/)?.[1]
    if (!num) return false
    const val: Value = fl.control === 'measure' ? num : Number(num.replace(',', '.'))
    if (typeof val === 'number' && ((fl.min !== undefined && val < fl.min) || (fl.max !== undefined && val > fl.max))) {
      o.ask(raw, t(`${fl.label.es}: valor fuera de rango`, `${fl.label.en}: value out of range`), []); return true
    }
    emit(o, raw, fl, val, side); return true
  }
  if (m.spec.kind === 'bool') { emit(o, raw, fl, !negated, side); return true }
  if (m.spec.kind === 'dir' || m.spec.kind === 'side') {
    // The side word IS the value («lengua desviada a la izquierda», «heminegligencia izquierda»).
    if (side && (side !== 'bilateral' || fl.options!.includes('bilateral'))) value = side
    else if (negated && fl.options!.includes('none')) value = 'none'
    if (value === undefined) { o.ask(raw, t(`${fl.label.es}: elige una opción`, `${fl.label.en}: choose an option`), (fl.options as string[]).map((v) => ({ patch: [{ ptr: fl.ptr, v }] }))); return true }
    o.add(fl.ptr, value, raw); return true
  }
  if (fl.control === 'multi') {
    const vals = m.spec.options.filter((x) => x.alias.some((a) => { const at = tokens(a); return at.length && find(toks, at, new Set(m.name)) })).map((x) => String(x.value))
    if (!vals.length) return false
    o.add(fl.ptr, vals, raw); return true
  }
  if (fl.control === 'mrc') {
    const g = low.match(/\b([0-5][+-]?)(?:\/5)?(?![\d])/)
    if (g && (fl.options as string[]).includes(g[1])) { emit(o, raw, fl, g[1], side); return true }
  }
  if (fl.control === 'dtr') {
    const g = low.match(/\b([0-4])\s*(\+)?(?:\/4)?/)
    if (g) { emit(o, raw, fl, g[1] === '0' ? '0' : `${g[1]}+`, side); return true }
  }
  if (fl.control === 'seg' && /\/ashworth\//.test(fl.ptr)) {
    const g = low.match(/\b(1\+|[0-4])(?![\d])/)
    if (g) { emit(o, raw, fl, g[1], side); return true }
  }

  const nameWords = m.name.map((i) => toks[i])
  const negatesName = negatedBefore(stripAccents(low), new RegExp(`\\b${nameWords[0]}\\w*`))
  if (m.spec.kind === 'presence') {
    if (negatesName) value = 'absent'
    else if (value === undefined) value = negated ? 'absent' : 'present'
    else if (value === 'present' && negated) value = 'absent'
    emit(o, raw, fl, value, side); return true
  }
  if (negatesName) {
    // «sin lateropulsión» → none; «no espástico» cannot be turned into another value safely.
    const nv = fl.normal
    if (nv !== undefined && ['none', 'absent'].includes(String(nv))) { emit(o, raw, fl, nv, side ?? 'bilateral'); return true }
    value = undefined
  } else if (value === undefined && NORMALWORD.test(low) && fl.normal !== undefined && !negated) value = fl.normal
  else if (value !== undefined && negated && !m.valueIdx.map((i) => toks[i]).some((w) => ['no', 'sin'].includes(w))) {
    const spoken = low.match(NEGWORD)
    if (spoken) value = undefined
  }
  if (value === undefined) {
    const opts = (fl.options as string[]).flatMap((v) => (fl.ptr.includes('{S}') && side
      ? [{ patch: (side === 'bilateral' ? ['R', 'L'] as Side[] : [side]).map((s) => ({ ptr: leaf(fl, s), v })) }]
      : optionPatches(fl, v, fl.optLabels?.[v] ?? VALUE_LABELS[v])))
    o.ask(raw, t(`${fl.label.es}: elige el resultado`, `${fl.label.en}: choose the result`), opts)
    return true
  }
  emit(o, raw, fl, value, side)
  return true
}

// ---------- fields addressed by muscle / region / pattern ----------
const MUSCLE_NAMES = MUSCLES.map((m) => ({ id: m.id, names: uniq([m.label.es, m.label.en, clean(m.label.es)].map(tokens)) }))
/** Muscle named exactly as in the form (all 34, including the ones under «Más»). */
export function muscleByLabel(low: string): { id: string; len: number } | undefined {
  const toks = tokens(low)
  let best: { id: string; len: number } | undefined
  for (const m of MUSCLE_NAMES) for (const n of m.names) {
    const hit = find(toks, n, new Set())
    const len = n.join('').length + n.length * 10
    if (hit && (!best || len > best.len)) best = { id: m.id, len }
  }
  return best
}

const sidedAsk = (o: Sink, raw: string, what: Txt, side: ReturnType<typeof sideWord>, mk: (s: Side) => Patch[]) => {
  if (side) { (side === 'bilateral' ? (['R', 'L'] as Side[]) : [side]).forEach((s) => mk(s).forEach((p) => o.add(p.ptr, p.v, raw))); return }
  o.ask(raw, t(`${what.es}: ¿qué lado?`, `${what.en}: which side?`), SIDES.map((s) => ({ label: s.label, patch: s.sides.flatMap(mk) })))
}

function muscleSigns(raw: string, low: string, o: Sink): boolean {
  const kind = /\batrofia|\bamiotrofia|\batrophy/.test(low) ? 'atrophy' : /\bfasciculacion|\bfasciculation/.test(low) ? 'fasciculations' : undefined
  if (!kind || /\blengua\b|\blingual|\boptica\b/.test(low)) return false
  const m = muscleByLabel(low)
  if (!m) return false
  const v = NEGWORD.test(low) || /\b(ausentes?|absent|negativ[oa]s?)\b/.test(low) ? 'absent' : 'present'
  sidedAsk(o, raw, kind === 'atrophy' ? t('Atrofia', 'Atrophy') : t('Fasciculaciones', 'Fasciculations'), sideWord(low), (s) => [{ ptr: `/motor/${kind}/${m.id}/${s}`, v }])
  return true
}

function extraMuscleStrength(raw: string, low: string, o: Sink): boolean {
  const g = low.match(/\b([0-5][+-]?)\/5\b/) ?? low.match(/\b(?:fuerza|mrc|bm|fm)\s*(?:de\s*)?([0-5][+-]?)(?![\d+/-])/)
  const m = muscleByLabel(low)
  // One muscle named exactly as in the form. Lists («bíceps, tríceps y deltoides») stay with the shorthand rules.
  if (!g || !m || /,| y | e | and /.test(low)) return false
  sidedAsk(o, raw, t(`Fuerza ${g[1]}`, `Strength ${g[1]}`), sideWord(low), (s) => [{ ptr: `/motor/groups/${m.id}/${s}`, v: g[1] }])
  return true
}

function reinforced(raw: string, low: string, o: Sink): boolean {
  if (!/\brefuerzo\b|\bjendrassik\b|\breinforcement\b/.test(low)) return false
  const toks = tokens(low)
  const d = DTRS.map((x) => ({ x, n: tokens(x.label.es) })).filter((y) => find(toks, y.n, new Set())).sort((a, b) => b.n.length - a.n.length)[0]
  if (!d) return false
  sidedAsk(o, raw, t(`${d.x.label.es} con refuerzo`, `${d.x.label.en} with reinforcement`), sideWord(low), (s) => [{ ptr: `/reflexes/reinforced/${d.x.id}/${s}`, v: !/\bsin (refuerzo|jendrassik)/.test(low) }])
  return true
}

const NERVE_NAMES = NERVES.map((id) => ({
  id, names: uniq([NERVE_LABELS[id]?.es ?? id, NERVE_LABELS[id]?.en ?? id].flatMap((s) => [s, s.replace(/^N\.\s*|\s*n\.$/g, ''), s.replace(/\([^)]*\)/g, '').replace(/^N\.\s*/, 'nervio ')]).map((s) => tokens(s.replace(/\bN\.|\bn\./g, ' ')))),
}))
export function regionsIn(low: string): string[] {
  const derms = [...low.matchAll(/\b([ctlsd])(\d{1,2})\b/g)].map((m) => `${m[1] === 'd' ? 'T' : m[1].toUpperCase()}${m[2]}`).filter((d) => (DERMATOMES as readonly string[]).includes(d))
  const toks = tokens(low)
  const nerve = NERVE_NAMES.flatMap((n) => n.names.map((name) => ({ id: n.id, len: name.join('').length, hit: find(toks, name, new Set()) }))).filter((x) => x.hit).sort((a, b) => b.len - a.len)[0]
  return nerve ? [...derms, nerve.id] : derms
}
const MODS: [RegExp, string][] = [
  [/\btermoalgesic|\bdolor|\bpinchazo|\btemperatura|\bpain/, 'pain_temp'], [/\btactil|\btacto|\btouch/, 'light_touch'],
  [/\bvibrat|\bpalestesi/, 'vibration'], [/\bposicional|\bpropiocep|\bartrocinet|\bproprioception/, 'proprioception'],
]
const modsIn = (low: string) => MODS.filter(([re]) => re.test(low)).map(([, m]) => m)

function positiveSymptoms(raw: string, low: string, o: Sink): boolean {
  const v = /\bparestesi|\bhormigueo|\bparaesthes|\bparesthes/.test(low) ? 'paresthesia' : /\bdisestesi|\bdyses|\bdysaes/.test(low) ? 'dysesthesia' : /\balodini|\ballodyn/.test(low) ? 'allodynia' : undefined
  const regs = regionsIn(low)
  if (!v || !regs.length) return false
  if (NEGWORD.test(low)) { o.ask(raw, t('Síntomas positivos negados: no se registra nada', 'Positive symptoms denied: nothing recorded'), []); return true }
  sidedAsk(o, raw, t('Síntomas sensitivos positivos', 'Positive sensory symptoms'), sideWord(low), (s) => regs.map((r) => ({ ptr: `/sensory/positive/${r}/${s}`, v })))
  return true
}

function nerveSensation(raw: string, low: string, o: Sink): boolean {
  const mods = modsIn(low)
  const regs = regionsIn(low).filter((r) => r.startsWith('n.') || mods.length)
  if (!regs.length || /\bnivel\b|\bdesde\b|\bhasta\b|\bpatron\b|parestesi|disestesi|alodini|reflej/.test(low)) return false
  if (/\bv[123]\b/.test(low)) return false
  const v = /\banestesi|\babolid/.test(low) ? 'anesthesia' : /\bhiper\b|\bhiperestesi|\bhiperalgesi/.test(low) ? 'hyper' : /\bhipo|\bdisminuid/.test(low) ? 'hypo' : /\bnormal|\bconservad/.test(low) ? 'normal' : undefined
  if (!v || NEGWORD.test(low)) return false
  const modSets = mods.length ? [mods] : [['pain_temp'], ['light_touch'], ['pain_temp', 'light_touch']]
  const side = sideWord(low)
  const sideSets: Side[][] = side ? [side === 'bilateral' ? ['R', 'L'] : [side]] : [['R'], ['L'], ['R', 'L']]
  const patch = (ms: string[], ss: Side[]): Patch[] => ss.flatMap((s) => ms.flatMap((md) => regs.map((r) => ({ ptr: `/sensory/regions/${md}/${r}/${s}`, v }))))
  if (mods.length && side) { patch(mods, sideSets[0]).forEach((p) => o.add(p.ptr, p.v, raw)); return true }
  o.ask(raw, t('Alteración sensitiva: confirma modalidad y lado', 'Sensory change: confirm modality and side'), modSets.flatMap((ms) => sideSets.map((ss) => ({ patch: patch(ms, ss) }))))
  return true
}

const PATTERN_RE: [RegExp, string][] = [
  [/\bguante y calcetin|\bcalcetin y guante|\bstocking[- ]glove|\bglove and stocking/, 'stocking_glove'], [/\bcalcetin|\bstocking/, 'stocking'], [/\bsilla de montar|\bsaddle/, 'saddle'],
  [/\bsuspendid|\bsuspended/, 'suspended'], [/(?<!lasegue )\bcruzad|\bcrossed(?! straight)/, 'crossed'], [/\bpatron hemicorporal|\bhemibody/, 'hemibody'],
]
const BOUNDS: [RegExp, string][] = [
  [/dedos (de la mano|de las manos)/, 'fingers'], [/dedos (del pie|de los pies)/, 'toes'], [/tobillo/, 'ankle'], [/pantorrilla/, 'mid_calf'], [/rodilla/, 'knee'], [/muslo/, 'thigh'], [/muneca/, 'wrist'], [/antebrazo/, 'forearm'],
]
function sensoryPattern(raw: string, low: string, o: Sink): boolean {
  const hit = PATTERN_RE.find(([re]) => re.test(low))
  if (!hit) return false
  const base = `/sensory/patterns/${hit[1]}`
  const side = sideWord(low) ?? (/\bhemi/.test(low) ? undefined : undefined)
  const value = /\banestesi/.test(low) ? 'anesthesia' : /\bhiperestesi/.test(low) ? 'hyper' : /\bhipo|\bdisminuid/.test(low) ? 'hypo' : undefined
  const mods = modsIn(low)
  const extra: Patch[] = []
  const bound = BOUNDS.find(([re]) => re.test(low))
  if (bound) extra.push({ ptr: `${base}/upper_bound`, v: bound[1] })
  const range = low.match(/\bdesde\s+([ctls]\d{1,2})\b/), to = low.match(/\bhasta\s+([ctls]\d{1,2})\b/)
  if (range) extra.push({ ptr: `${base}/from`, v: range[1].toUpperCase() })
  if (to) extra.push({ ptr: `${base}/to`, v: to[1].toUpperCase() })
  if (/\b(incluye|con afectacion de) (la )?cara\b/.test(low)) extra.push({ ptr: `${base}/includes_face`, v: true })
  if (/\b(sin incluir|respeta) (la )?cara\b/.test(low)) extra.push({ ptr: `${base}/includes_face`, v: false })
  if (NEGWORD.test(low.replace(/sin incluir (la )?cara/, ''))) { o.ask(raw, t('Patrón sensitivo negado: no se registra nada', 'Sensory pattern denied: nothing recorded'), []); return true }
  if (side && value && mods.length) {
    [{ ptr: `${base}/side`, v: side }, { ptr: `${base}/modalities`, v: mods }, { ptr: `${base}/value`, v: value }, ...extra].forEach((p) => o.add(p.ptr, p.v, raw))
    return true
  }
  const sides = side ? [side] : (['bilateral', 'R', 'L'] as const)
  const modSets = mods.length ? [mods] : [['pain_temp', 'light_touch'], ['pain_temp', 'light_touch', 'vibration', 'proprioception']]
  const values = value ? [value] : ['hypo', 'anesthesia', 'hyper']
  o.ask(raw, t('Patrón sensitivo: confirma lado, modalidades y alteración', 'Sensory pattern: confirm side, modalities and change'),
    sides.flatMap((s) => modSets.flatMap((ms) => values.map((v) => ({
      label: t(`${s === 'R' ? 'Derecho' : s === 'L' ? 'Izquierdo' : 'Bilateral'} · ${ms.length === 4 ? 'todas' : ms.length} modalidades · ${VALUE_LABELS[v].es}`, `${s} · ${ms.length} modalities · ${VALUE_LABELS[v].en}`),
      patch: [{ ptr: `${base}/side`, v: s }, { ptr: `${base}/modalities`, v: ms }, { ptr: `${base}/value`, v }, ...extra],
    })))))
  return true
}

function sensoryLevelByModality(raw: string, low: string, o: Sink): boolean {
  const m = low.match(/\bnivel\s+(termoalgesic[oa]|tactil|vibratori[oa]|posicional)\s*(?:en\s*)?([ctls]\d{1,2})\b/)
  if (!m) return false
  const mod = modsIn(m[1])[0]
  sidedAsk(o, raw, t('Nivel sensitivo', 'Sensory level'), sideWord(low), (s) => [{ ptr: `/sensory/level/${mod}/${s}`, v: m[2].toUpperCase() }])
  return true
}

/** Bare state words said without a field name: «paciente somnoliento», «diestro». */
const STATES: [RegExp, string, string][] = [
  [/\b(somnolient[oa]|obnubilad[oa])\b/, '/mental_status/consciousness', 'drowsy'], [/\bestupor(os[oa])?\b/, '/mental_status/consciousness', 'stupor'],
  [/\b(en coma|comatos[oa])\b/, '/mental_status/consciousness', 'coma'],
  [/\bdiestr[oa]\b/, '/meta/handedness', 'right'], [/\bzurd[oa]\b/, '/meta/handedness', 'left'], [/\bambidiestr[oa]\b/, '/meta/handedness', 'ambidextrous'],
]
function stateWords(raw: string, low: string, o: Sink): boolean {
  if (low.split(/\s+/).length > 4 || NEGWORD.test(low)) return false
  const hit = STATES.filter(([re]) => re.test(low))
  hit.forEach(([, ptr, v]) => o.add(ptr, v, raw))
  return hit.length > 0
}
/** «Alerta» inside a longer clause: recorded, and the rest of the clause is still parsed. */
export const ALERT = /\b(?:paciente|consciente|vigil)\b.*?\balerta\b|^\s*(?:consciente|vigil)\b/

function weberOrAnisocoria(raw: string, low: string, o: Sink): boolean {
  if (/\banisocoria\b/.test(low) && !/\b(?:mayor|mm|luz|oscuridad|igual|light|dark|none|\d)\b/.test(low)) {
    o.ask(raw, t('Anisocoria: ¿qué pupila es mayor?', 'Anisocoria: which pupil is larger?'), [
      { label: t('La derecha', 'The right one'), patch: [] },
      { label: t('La izquierda', 'The left one'), patch: [] },
    ])
    return true
  }
  if (!/\bweber\b/.test(low)) return false
  if (/\b(?:prueba|diapason|lateraliz|centrado|viii)\b/.test(low)) return false
  if (/\bsindrome\b|\bmesencefal/.test(low)) return false
  if (/\b(?:derech\w*|izquierd\w*|right|left)\b/.test(low)) return false
  const weber = SYNDROMES.find((x) => x.id === 'mb_115')
  const wp = (sd: 'R' | 'L') => (weber ? presetPatches(weber, sd, weber.grades?.[0]) : [])
  o.ask(raw, t('¿Síndrome mesencefálico o prueba del diapasón?', 'Midbrain syndrome or tuning-fork test?'), [
    { label: t('Síndrome de Weber derecho', 'Right Weber syndrome'), patch: wp('R') },
    { label: t('Síndrome de Weber izquierdo', 'Left Weber syndrome'), patch: wp('L') },
    { label: t('Prueba de Weber (diapasón): centrado', 'Weber test (tuning fork): midline'), patch: [{ ptr: '/cranial_nerves/VIII/weber', v: 'midline' }] },
    { label: t('Prueba de Weber: lateraliza a D', 'Weber test: lateralizes right'), patch: [{ ptr: '/cranial_nerves/VIII/weber', v: 'lateralizes_R' }] },
    { label: t('Prueba de Weber: lateraliza a I', 'Weber test: lateralizes left'), patch: [{ ptr: '/cranial_nerves/VIII/weber', v: 'lateralizes_L' }] },
  ])
  return true
}
const SPECIAL = [weberOrAnisocoria, stateWords, sensoryLevelByModality, sensoryPattern, positiveSymptoms, nerveSensation, reinforced, muscleSigns, extraMuscleStrength]

/** Fields only the catalog layer knows about: tried before the hand-written rules. */
export function specialRules(raw: string, low: string, o: Sink): boolean {
  return SPECIAL.some((r) => r(raw, low, o))
}
export function catalogRule(raw: string, low: string, o: Sink): boolean { return catalogField(raw, low, o) }
/** Quick probe: which field template would the catalog layer pick, and with how many name words. */
export function probe(low: string): { ptr: string; words: number; chars: number } | undefined {
  const m = bestMatches(tokens(low))[0]
  return m ? { ptr: m.spec.field.ptr, words: m.name.length, chars: m.name.length * 100 } : undefined
}
export const describe = (p: Patch) => findingText(p.ptr, p.v, 'es')
