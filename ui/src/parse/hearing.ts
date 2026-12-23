// Tuning-fork tests and hearing loss in one breath: «hipoacusia derecha con Rinne negativo y Weber a la derecha» (UI-F-16).
// Read before the dictionary, because «Weber» next to a side is also the midbrain eponym and «negativo» next to «hipoacusia» read as absent.
import { t } from '../catalog/values'
import type { Txt } from '../catalog/types'
import type { Patch, PendingOption } from '../model/types'
import { stripAccents } from './normalize'

type Side = 'L' | 'R'
export interface HearingResult { findings: (Patch & { raw: string })[]; pending: { raw: string; question: Txt; options: PendingOption[] }[]; rest: string }

const TOPIC = /\b(?:hipoacusi\w*|sorder\w*|sord[oa]\b|cofosis|anacusi\w*|audicion|prueba de rinne|rinne|(?:prueba|diapason|test) de weber|weber)\b/g
const LOSS = /^(?:hipoacusi|sorder|sord|cofosis|anacusi|audicion)/
const R = /\b(?:derech\w*|dcha|dcho|der|right)\b/, L = /\b(?:izquierd\w*|izq|izda|izdo|left)\b/, BOTH = /\b(?:bilateral\w*|ambos|ambas|both|simetric\w*)\b/
const NEGATED = /(?:^|\s)(?:no|sin|niega|ausencia de|ni)(?:\s+(?:hay|refiere|presenta|tiene|se|aprecia|observa))*\s*$/
/** A short tail that only completes the previous test: «…, izquierdo positivo». */
const CONTINUES = /^\s*,?\s*(?:y\s+)?(?:el\s+|la\s+|en\s+el\s+)?(?:oido\s+)?(?:derech\w*|izquierd\w*)\s*(?::|es|sale)?\s*(?:positiv\w*|negativ\w*|normal\w*)/

/** Words that belong to a test. The reading stops at the first other word, so nothing said after it is swallowed. */
const OWN = /^(?:[\s:]*(?:de|del|en|el|la|los|a|al|hacia|lado|oidos?|por|es|sale|no lateraliza|lateraliz\w*|lateralidad|deriva\w*|desvia\w*|derech\w*|dcha|dcho|der|izquierd\w*|izq|izda|izdo|right|left|bilateral\w*|ambos|ambas|both|simetric\w*|positiv\w*|negativ\w*|patologic\w*|normal\w*|anormal\w*|alterad\w*|conservad\w*|correct\w*|disminuid\w*|reducid\w*|abolid\w*|ausentes?|centrado|central|indiferente|midline|to the|neurosensorial\w*|perceptiv\w*|conduccion|conductiv\w*|transmision|mixta|leve|moderad\w*|sever\w*|grave|profund\w*|total|complet\w*)\b)*/

const HEAR = (s: Side) => `/cranial_nerves/VIII/hearing/${s}`
const RINNE = (s: Side) => `/cranial_nerves/VIII/rinne/${s}`
const WEBER = '/cranial_nerves/VIII/weber'
const sidesOf = (x: string): Side[] | null => (BOTH.test(x) || (R.test(x) && L.test(x)) ? ['R', 'L'] : R.test(x) ? ['R'] : L.test(x) ? ['L'] : null)
const OPTS: { s: Side[]; label: Txt }[] = [{ s: ['R'], label: t('Derecho', 'Right') }, { s: ['L'], label: t('Izquierdo', 'Left') }, { s: ['R', 'L'], label: t('Ambos lados', 'Both sides') }]
const rinneValue = (x: string) => (/\b(?:negativ\w*|patologic\w*|alterad\w*|anormal\w*|ausente)\b/.test(x) ? 'negative' : /\b(?:positiv\w*|normal\w*|conservad\w*)\b/.test(x) ? 'positive' : null)

export function hearingPass(raw: string): HearingResult {
  const fold = stripAccents(raw), low = fold.toLowerCase()
  const none: HearingResult = { findings: [], pending: [], rest: raw }
  if (fold.length !== raw.length) return none
  const topics = [...low.matchAll(TOPIC)].map((m) => ({ w: m[0], at: m.index!, end: m.index! + m[0].length }))
  if (!topics.length) return none
  const ears = topics.some((x) => !x.w.includes('weber'))
  const out: HearingResult = { findings: [], pending: [], rest: raw }
  const chars = raw.split('')
  const eat = (a: number, b: number) => { for (let i = a; i < b; i++) chars[i] = ' ' }
  topics.forEach((tp, k) => {
    const next = topics[k + 1]?.at ?? low.length
    let stop = tp.end + OWN.exec(low.slice(tp.end, next))![0].length
    const more = tp.w.includes('rinne') ? CONTINUES.exec(low.slice(stop, next)) : null
    if (more) stop += more[0].length
    const x = low.slice(tp.end, stop), text = raw.slice(tp.at, stop).trim()
    const before = low.slice(topics[k - 1]?.end ?? 0, tp.at), neg = NEGATED.exec(before)
    const done = () => eat(neg ? tp.at - neg[0].trimStart().length : tp.at, stop)
    const sided = (put: (s: Side) => Patch, si: Side[] | null, what: Txt) => {
      if (si) si.forEach((s) => out.findings.push({ ...put(s), raw: text }))
      else out.pending.push({ raw: text, question: t(`${what.es}: ¿qué lado?`, `${what.en}: which side?`), options: OPTS.map((o) => ({ label: o.label, patch: o.s.map(put) })) })
      done()
    }
    if (LOSS.test(tp.w)) {
      const normal = !!neg || /^audicion/.test(tp.w) && /\b(?:normal\w*|conservad\w*|correct\w*)\b/.test(x)
      if (/^audicion/.test(tp.w) && !normal && !/\b(?:disminuid\w*|reducid\w*|abolid\w*|ausente\w*)\b/.test(x)) return
      const gone = /^(?:cofosis|anacusi)/.test(tp.w) || /\b(?:abolid\w*|ausente\w*|complet\w*|profund\w*|total)\b/.test(x)
      sided((s) => ({ ptr: HEAR(s), v: normal ? 'normal' : gone ? 'absent' : 'reduced' }), sidesOf(x) ?? (normal ? ['R', 'L'] : null), t('Audición', 'Hearing'))
      return
    }
    if (tp.w.includes('rinne')) {
      // Each ear may have its own result: «derecho negativo, izquierdo positivo».
      const per = [...x.matchAll(/(derech\w*|izquierd\w*)[^a-z]*(?:es |sale )?(positiv\w*|negativ\w*|normal\w*)/g)]
      if (per.length === 2) { per.forEach((m) => out.findings.push({ ptr: RINNE(m[1][0] === 'd' ? 'R' : 'L'), v: rinneValue(m[2])!, raw: text })); done(); return }
      const v = rinneValue(x); if (!v) return
      sided((s) => ({ ptr: RINNE(s), v }), sidesOf(x), t(`Rinne ${v === 'negative' ? 'negativo' : 'positivo'}`, `${v === 'negative' ? 'Negative' : 'Positive'} Rinne`))
      return
    }
    // Weber: the test needs its own cue or another hearing term in the sentence; «síndrome de Weber» is never the test.
    if (/\b(?:sindrome|sd\.?)\s+de\s+$/.test(low.slice(0, tp.at)) || /^\s*mesencefal/.test(x)) return
    const mid = /\b(?:centrado|indiferente|no lateraliza|normal|central|midline)\b/.test(x)
    const to = /\b(?:a la|al|hacia|lateraliz\w*|lateralidad|deriva\w*|desvia\w*|to the)\b/.test(x)
    const si = sidesOf(x)
    if (!(tp.w !== 'weber' || ears || mid || to)) return
    if (mid) out.findings.push({ ptr: WEBER, v: 'midline', raw: text })
    else if (si?.length === 1) out.findings.push({ ptr: WEBER, v: `lateralizes_${si[0]}`, raw: text })
    else out.pending.push({ raw: text, question: t('Weber: ¿hacia qué lado?', 'Weber: which side?'), options: [
      { label: t('Centrado', 'Midline'), patch: [{ ptr: WEBER, v: 'midline' }] }, { label: t('Lateraliza a la derecha', 'Lateralizes right'), patch: [{ ptr: WEBER, v: 'lateralizes_R' }] }, { label: t('Lateraliza a la izquierda', 'Lateralizes left'), patch: [{ ptr: WEBER, v: 'lateralizes_L' }] }] })
    done()
  })
  if (!out.findings.length && !out.pending.length) return none
  out.rest = chars.join('').replace(/\s+/g, ' ').replace(/(?:\s*,)+/g, ',').replace(/^(?:[\s,]|\b(?:y|e|con|pero|ademas)\b)+|(?:[\s,]|\b(?:y|e|con|pero)\b)+$/gi, '').replace(/^ni\s+/i, 'sin ')
  return out
}
