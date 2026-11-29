// Tolerant spelling layer for speech-to-text output: «bavinski» → «babinski», «jofman» → «hoffmann».
// Conservative on purpose: only words that are NOT valid on their own are rewritten, only towards a closed list of
// neurological terms, and clinically confusable families are never reached by edit distance (hipo/hiper,
// abducción/aducción, afasia/ataxia/apraxia…): for those only an identical pronunciation is accepted.
import { FIELDS } from '../catalog/catalog'
import { stripAccents } from './normalize'

export interface Correction { from: string; to: string }

const norm = (s: string) => stripAccents(s).toLowerCase()

/** Fuzzy targets: long, distinctive terms (eponyms and signs). */
const FUZZY = ('babinski hoffmann chaddock oppenheim rossolimo schaeffer romberg kernig brudzinski mingazzini jendrassik ashworth gerstmann wernicke glasgow ' +
  'nistagmo disdiadococinesia adiadococinesia diadococinesia estereognosia grafestesia anosognosia palmomentoniano cremasterico bulbocavernoso ' +
  'estilorradial braquiorradial bicipital tricipital rotuliano rotulianos aquileo aquileos maseterino glabelar fasciculaciones fasciculacion ' +
  'homonima homonimo hemianopsia cuadrantanopsia bitemporal escotoma papiledema anisocoria diplopia oftalmoplejia internuclear lateropulsion estepaje parkinsoniana ' +
  'hemiparetica paraparetica anadeante antialgica cerebelosa vestibular dismetria disartria cuadriceps isquiotibiales gemelos deltoides peroneos psoas ' +
  'esternocleidomastoideo trapecio dorsiflexion propiocepcion vibratoria termoalgesica palestesia hipoestesia parestesias disestesias alodinia ' +
  'hemihipoestesia espasticidad espastico hipotonia babinsky').split(' ').filter((w) => w !== 'babinsky')

/** Accepted only on identical pronunciation (never by edit distance): one letter changes the meaning. */
const EXACT_ONLY = ('afasia ataxia apraxia abasia agrafia disfagia disfonia disfasia miosis midriasis ptosis flexor extensor flexion extension abduccion aduccion ' +
  'inversion eversion hiperreflexia hiporreflexia arreflexia hiperestesia anestesia clonus reflejo reflejos plantar derecho derecha izquierdo izquierda').split(' ')

/** Pronunciation-level aliases that speech engines actually produce and that no distance rule should guess. */
const ALIASES: [RegExp, string][] = [
  [/\b(ba|va)[bv]in\s+(ski|sky|esqui)\b/g, 'babinski'],
  [/\b[bv]a[bv]ins?qu[iy]\b/g, 'babinski'],
  [/\b(j|h)of+\s?man+\b/g, 'hoffmann'],
  [/\brom\s?ber[gk]?\b/g, 'romberg'],
  [/\b[ck]ern[iy][gck]?\b/g, 'kernig'],
  [/\bbru(d|t)?\s?(z|s|ch)ins?(ki|qui|ky)\b/g, 'brudzinski'],
  [/\bnis\s+tagmo\b/g, 'nistagmo'],
  [/\bdedo\s+naris\b/g, 'dedo nariz'],
]

/** Phonetic key for Spanish: b/v, silent h, seseo, c/k/qu, yeísmo, doubled letters. */
export function phonKey(w: string): string {
  return norm(w)
    .replace(/ch/g, 'X').replace(/sch/g, 'X')
    .replace(/qu(?=[ei])/g, 'k').replace(/c(?=[ei])/g, 's').replace(/[cq]/g, 'k')
    .replace(/g(?=[ei])/g, 'j').replace(/gu(?=[ei])/g, 'g')
    .replace(/h/g, '').replace(/[vw]/g, 'b').replace(/z/g, 's').replace(/ll/g, 'y').replace(/y\b/g, 'i')
    .replace(/(.)\1+/g, '$1')
}

/** Damerau-Levenshtein (optimal string alignment). */
export function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...new Array<number>(b.length).fill(0)])
  for (let j = 0; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    const cost = a[i - 1] === b[j - 1] ? 0 : 1
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost)
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
  }
  return d[a.length][b.length]
}

/** Words that are correct as written: catalog labels (es/en) plus everyday words close to a target. */
const VALID = new Set<string>([
  ...FUZZY, ...EXACT_ONLY,
  ...FIELDS.flatMap(({ field, section, group }) => [field.label.es, field.label.en, section.title.es, section.title.en, group.title?.es ?? '', group.title?.en ?? '',
    ...Object.values(field.optLabels ?? {}).flatMap((x) => [x.es, x.en])]).flatMap((s) => norm(s).split(/[^a-zñ]+/)),
  ...('marcha mancha marca normal normales nivel pierna piernas brazo brazos mano manos lengua pupila pupilas fuerza sensibilidad paciente presenta presente ausente ' +
    'positivo negativo bilateral conservado conservada conservados disminuido disminuida abolido abolidos exaltado exaltados simetrico simetricos explora ' +
    'rotula rotulas rodilla tobillo muneca codo hombro cadera gemelo vestibulo temporal parkinson parkinsoniano cerebeloso cerebelosos espastica espasticos ' +
    'hipotonico atrofia nistagmus nystagmus achilles patellar dysarthria dysmetria hoffman patelar patelares aquiliano aquilianos aquiliana rotuliana rotulianas ' +
    'bicipitales tricipitales estilorradiales braquiorradiales fascicular dismetrias disartrico parestesia disestesia hipoalgesia analgesia propioceptiva ' +
    'vibratorio posicional tactil hipopalestesia apalestesia artrocinetica batiestesia hemianopia cuadrantanopia diplopias escotomas anisocorica isocoricas ' +
    'sustained unsustained vibration proprioception sensation weakness strength reflexes reflex').split(' '),
])
const TARGETS = [...FUZZY.map((w) => ({ w, k: phonKey(w), fuzzy: true })), ...EXACT_ONLY.map((w) => ({ w, k: phonKey(w), fuzzy: false }))]
const cache = new Map<string, string | null>()

export function correctWord(word: string): string | null {
  const n = norm(word)
  if (n.length < 5 || VALID.has(n) || !/^[a-zñ]+$/.test(n)) return null
  if (cache.has(n)) return cache.get(n)!
  const k = phonKey(n)
  let out: string | null = null
  const same = TARGETS.filter((t) => t.k === k)
  if (same.length) out = same[0].w
  else if (k.length >= 6) {
    const max = k.length >= 11 ? 2 : 1
    const scored = TARGETS.map((t) => ({ t, d: t.k[0] === k[0] && Math.abs(t.k.length - k.length) <= max ? distance(k, t.k) : 99 }))
      .filter((x) => x.d <= max).sort((a, b) => a.d - b.d)
    const best = scored[0]
    // Ambiguous (two different words equally close) or protected family → leave as heard.
    const rival = scored.find((x) => x !== best && x.d === best?.d && x.t.w.slice(0, 6) !== best.t.w.slice(0, 6))
    if (best && best.t.fuzzy && !rival) out = best.t.w
  }
  cache.set(n, out)
  return out
}

export function correctText(text: string): { text: string; corrections: Correction[] } {
  const corrections: Correction[] = []
  let s = text.normalize('NFC')
  for (const [re, to] of ALIASES) {
    s = s.replace(new RegExp(re.source, 'gi'), (m) => { if (norm(m) !== to) corrections.push({ from: m, to }); return to })
  }
  s = s.replace(/\p{L}+/gu, (w) => {
    const to = correctWord(w)
    if (!to || to === norm(w)) return w
    corrections.push({ from: w, to })
    return to
  })
  return { text: s, corrections }
}
