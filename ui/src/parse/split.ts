// Clause splitting for fast, unpunctuated dictation: «fuerza 4 de 5 en bíceps derecho babinski izquierdo romberg
// negativo» → three clauses. A new clause starts at a topic word only when the current one already says something
// (a value or a side); leading negators («sin», «no hay») always travel with the topic they negate.
import { stripAccents } from './normalize'

const STARTERS = new RegExp('^(?:' + [
  'fuerza', 'balance muscular', 'babinski', 'rcp', 'romberg', 'rots?\\b', 'dtrs?\\b', 'reflejos?\\b', 'respuesta plantar', 'cutaneo ?-?plantar', 'plantar(?:es)?\\b(?! ?flex)',
  'hoffmann', 'chaddock', 'oppenheim', 'gordon', 'rossolimo', 'schaeffer', 'clonus', 'kernig', 'brudzinski', 'rigidez (?:de )?nuca', 'mingazzini', 'barre\\b',
  'marcha', 'tandem', 'lateropulsion', 'dedo[ -]nariz', 'talon[ -](?:rodilla|tibia)', 'dismetria', 'disdiadococinesia', 'ataxia', 'sensibilidad', 'hipoestesia',
  'hemihipoestesia', 'anestesia', 'parestesias', 'nivel (?:sensitivo|de consciencia|tactil|vibratorio)', 'pupilas?\\b', 'picnr', 'perrla', 'moe\\b', 'nistagmo', 'ptosis', 'diplopia',
  'pares craneales', 'glasgow', 'gcs\\b', 'nihss', 'orientad[oa]', 'consciente', 'afasia', 'disartria', 'disfagia', 'disfonia', 'paralisis facial', 'facial', 'campos visuales', 'hemianopsia',
  'rotulian[oa]s?\\b', 'aquile[oa]s?\\b', 'bicipital(?:es)?\\b', 'tricipital(?:es)?\\b', 'estilorradial(?:es)?\\b', 'tono\\b', 'atrofia', 'fasciculaciones', 'desviacion', 'uvula', 'weber', 'rinne', 'hipoacusia', 'cofosis', 'olfato', 'audicion', 'fondo de ojo', 'agudeza visual', 'lasegue', 'bragard', 'spurling', 'tinel', 'phalen', 'froment', 'lhermitte', 'dix[ -]hallpike', 'temblor', 'bradicinesia', 'corea\\b', 'atetosis', 'distonia', 'mioclonias', 'asterixis', 'cefalea', 'lumbalgia', 'cervicalgia', 'ciatica', 'cervicobraquialgia', 'hemibalismo', 'dolor (?:lumbar|cervical)', 'mmse', 'moca\\b', 'esfinter', 'vejiga', 'ashworth',
].join('|') + ')')

const TOPIC_ANY = new RegExp(STARTERS.source.slice(1) + '|\\b(?:biceps|triceps|deltoides|cuadriceps|psoas|tibial|bicipital|tricipital|rotulian\\w*|aquile\\w*|estilorradial)\\b')
/** Words that show the current clause already has a predicate or a side. */
const COMPLETE = /\b(?:[0-5][+-]?\/5|\d{1,2}|derech[oa]s?|izquierd[oa]s?|bilateral(?:es)?|positiv[oa]s?|negativ[oa]s?|presentes?|ausentes?|normal(?:es)?|conservad[oa]s?|abolid[oa]s?|lumbar|cervical|lumbalgia|cervicalgia|exaltad[oa]s?|viv[oa]s?|disminuid[oa]s?|extensor(?:es)?|flexor(?:es)?|agotable|inagotable|simetric[oa]s?|reactivas?|mud[oa]s?|indiferentes?|picnr|perrla|alterad[oa]s?|imposible)\b|\+/
/** Words that belong to what follows, never to what precedes. */
const LEADERS = /^(?:no|sin|ni|con|presenta|presentando|tiene|hay|se|observa|aprecia|evidencia|objetiva|ausencia|de|del|signo|signos|leve|discreta?|marcada?|en|el|la|los|las|un|una|reflejo|respuesta|maniobra|prueba|tambien|ademas|asimismo)$/
const CONNECTOR = /^(?:y|e|o|ni|pero|aunque|luego|ademas|asi como)$/

export function splitDictation(clause: string): string[] {
  const words = clause.split(/\s+/).filter(Boolean)
  if (words.length < 3) return [clause]
  const low = words.map((w) => stripAccents(w).toLowerCase().replace(/[,:()]/g, ''))
  const cuts: number[] = []
  let start = 0
  for (let i = 1; i < words.length; i++) {
    if (!STARTERS.test(low.slice(i, i + 3).join(' '))) continue
    // Pull negators and articles that introduce this topic into the new clause.
    let j = i
    while (j - 1 > start && LEADERS.test(low[j - 1])) j--
    let end = j
    while (end - 1 > start && CONNECTOR.test(low[end - 1])) end--
    const before = low.slice(start, end).join(' ')
    // «reflejo de Babinski», «ROT bicipital»: no cut while the current clause has not said anything yet.
    if (!TOPIC_ANY.test(before) || !COMPLETE.test(before)) continue
    cuts.push(j); start = j
  }
  if (!cuts.length) return [clause]
  return [0, ...cuts].map((from, k) => {
    const to = k < cuts.length ? cuts[k] : words.length
    const part = words.slice(from, to)
    while (part.length > 1 && CONNECTOR.test(stripAccents(part[part.length - 1]).toLowerCase())) part.pop()
    return part.join(' ').replace(/,$/, '')
  }).filter(Boolean)
}
