// Tuning-fork tests and hearing loss in one breath: «hipoacusia derecha con Rinne negativo y Weber a la derecha» (UI-F-16).
// Read before the dictionary, because «Weber» next to a side is also the midbrain eponym and «negativo» next to «hipoacusia» read as absent.
import { SYNDROMES } from '../catalog/catalog'
import { t } from '../catalog/values'
import type { Txt } from '../catalog/types'
import type { Patch, PendingOption } from '../model/types'
import { presetPatches } from '../model/presets'
import { stripAccents } from './normalize'

type Side = 'L' | 'R'
export interface HearingResult { findings: (Patch & { raw: string })[]; pending: { raw: string; question: Txt; options: PendingOption[] }[]; rest: string; /** said, understood, but with no field yet: listed as not recorded */ unread: string[] }

const TOPIC = /\b(?:hipoacusi\w*|sorder\w*|sord[oa]\b|cofosis|anacusi\w*|perdida (?:de )?audi\w*|audicion|hearing loss|deaf\w*|hearing|prueba de rinne|rinne|(?:prueba|diapason|test) de weber|weber)\b/g
const LOSS = /^(?:hipoacusi|sorder|sord|cofosis|anacusi|perdida|audicion|hearing|deaf)/
const NEUTRAL = /^(?:audicion|hearing$)/
const NEGATED = /(?:^|\s)(?:no|sin|niega|ausencia de|ni|without|denies)(?:\s+(?:hay|refiere|presenta|tiene|se|aprecia|observa))*\s*$/
const R_W = 'derech\\w*|dcha|dcho|dch|der|od|d|right|rt', L_W = 'izquierd\\w*|izq|izda|izdo|oi|i|left|lt', B_W = 'bilateral\\w*|ambos|ambas|both|simetric\\w*'
const VAL = 'positiv\\w*|negativ\\w*|patologic\\w*|normal\\w*|anormal\\w*|alterad\\w*|conservad\\w*|correct\\w*|disminuid\\w*|reducid\\w*|reduced|abolid\\w*|ausentes?|absent|leve|mild|moderad\\w*|moderate|sever\\w*|grave|profund\\w*|profound|total|complet\\w*'
const TYPE = 'neurosensorial\\w*|perceptiv\\w*|conduccion|conductiv\\w*|transmision|mixta|sensorineural|mixed'
const GLUE = 'de|del|en|el|la|los|a|al|se|lado|oidos?|por|es|sale|on|in|the|to|is|ears?|sided?|side|hacia|no lateraliza|lateraliz\\w*|lateralidad|deriva\\w*|desvia\\w*'
const WORD = `(?:${GLUE}|${TYPE}|${VAL}|${R_W}|${L_W}|${B_W}|centrado|central|indiferente|midline)`
/** Words that belong to a test. The reading stops at the first other word, so nothing said after it is swallowed; «y», «e» and the comma only
 *  go on when a side, a value or an ear follows («derecho negativo, izquierdo positivo», «derecha e izquierda»). */
const OWN = new RegExp(`^(?:[\\s:-]*(?:${WORD})(?![\\w])|\\s*(?:,\\s*(?:y|e|and)?|y|e|and)\\s+(?=(?:(?:en|el|la|al|a|on|the|to|oido)\\s+)*(?:${R_W}|${L_W}|${VAL})(?![\\w])))*`)
const has = (w: string) => new RegExp(`\\b(?:${w})\\b`)
const R = has(R_W), L = has(L_W), BOTH = has(B_W)

/** Each side with what was said of it. Pieces joined by «y» or a comma are read one by one: a piece without a value takes the previous one
 *  («negativo derecho e izquierdo») or, at the start, the next one («derecho e izquierdo negativo»). `own` = the value of the topic itself. */
function perSide<V>(x: string, value: (piece: string) => V | null, own: V | null): { by: Map<Side, V>; conflict: boolean; value: V | null } {
  const pieces: { sides: Side[]; v: V | null }[] = []
  for (const g of x.split(/,|\b(?:y|e|and)\b/)) {
    const tk = [...g.matchAll(new RegExp(`\\b(?:(${R_W})|(${L_W})|(${B_W})|(${VAL}))\\b`, 'g'))]
    const said = tk.filter((m) => m[1] || m[2] || m[3]), vals = tk.filter((m) => m[4])
    // No connective: «derecho negativo izquierdo positivo».
    if (said.length > 1 && vals.length === said.length) { said.forEach((m, i) => pieces.push({ sides: m[1] ? ['R'] : m[2] ? ['L'] : ['R', 'L'], v: value(vals[i][0]) })); continue }
    const sides: Side[] = BOTH.test(g) || (R.test(g) && L.test(g)) ? ['R', 'L'] : R.test(g) ? ['R'] : L.test(g) ? ['L'] : []
    if (sides.length || vals.length) pieces.push({ sides, v: value(g) })
  }
  const first = pieces.find((p) => p.v !== null)?.v ?? own
  let last = own ?? first
  const by = new Map<Side, V>(); let conflict = false
  // A value with no side completes the sides before it: «derecha, negativo».
  for (const p of pieces) { last = p.v ?? last; if (last === null) continue; for (const s of p.sides) { if (by.has(s) && by.get(s) !== last) conflict = true; by.set(s, last) } }
  return { by, conflict, value: first }
}

const HEAR = (s: Side) => `/cranial_nerves/VIII/hearing/${s}`
const RINNE = (s: Side) => `/cranial_nerves/VIII/rinne/${s}`
const WEBER = '/cranial_nerves/VIII/weber'
const OPTS: { s: Side[]; label: Txt }[] = [{ s: ['R'], label: t('Derecho', 'Right') }, { s: ['L'], label: t('Izquierdo', 'Left') }, { s: ['R', 'L'], label: t('Ambos lados', 'Both sides') }]
const weberSyndrome = (s: Side) => { const p = SYNDROMES.find((x) => x.id === 'mb_115'); return p ? presetPatches(p, s, p.grades?.[0]) : [] }
const rinneValue = (x: string) => (/\b(?:negativ\w*|patologic\w*|alterad\w*|anormal\w*|ausentes?|absent)\b/.test(x) ? 'negative' : /\b(?:positiv\w*|normal\w*|conservad\w*)\b/.test(x) ? 'positive' : null)
const hearValue = (x: string) => (/\b(?:abolid\w*|ausentes?|absent|complet\w*|profund\w*|profound|total)\b/.test(x) ? 'absent' : /\b(?:normal\w*|conservad\w*|correct\w*)\b/.test(x) ? 'normal' : /\b(?:disminuid\w*|reducid\w*|reduced|leve|mild|moderad\w*|moderate|sever\w*|grave|alterad\w*)\b/.test(x) ? 'reduced' : null)

export function hearingPass(raw: string): HearingResult {
  const none: HearingResult = { findings: [], pending: [], rest: raw, unread: [] }
  const low = stripAccents(raw).toLowerCase()
  if (low.length !== raw.length) return none   // parseText hands NFC text, so this is only a safety net
  const topics = [...low.matchAll(TOPIC)].map((m) => ({ w: m[0], at: m.index!, end: m.index! + m[0].length }))
  if (!topics.length) return none
  const ears = topics.some((x) => !x.w.includes('weber'))
  const out: HearingResult = { findings: [], pending: [], rest: raw, unread: [] }
  const chars = raw.split('')
  const eat = (a: number, b: number) => { for (let i = a; i < b; i++) chars[i] = ' ' }
  topics.forEach((tp, k) => {
    const next = topics[k + 1]?.at ?? low.length
    const stop = tp.end + OWN.exec(low.slice(tp.end, next))![0].replace(/[\s,]+$/, '').length
    const before = low.slice(topics[k - 1]?.end ?? 0, tp.at), neg = NEGATED.exec(before)
    // English puts the side first: «right hearing loss», «left-sided deafness».
    const lead = /\b(right|left|bilateral)(?:[- ]sided)?\s+$/.exec(before)
    const x = `${lead && !neg ? `${lead[1]} ` : ''}${low.slice(tp.end, stop)}`
    const start = lead && !neg ? tp.at - (before.length - lead.index) : tp.at, text = raw.slice(start, stop).trim()
    const done = () => eat(neg ? tp.at - neg[0].trimStart().length : start, stop)
    const record = <V extends string>(ptr: (s: Side) => string, r: { by: Map<Side, V>; conflict: boolean; value: V | null }, what: Txt) => {
      if (r.by.size && !r.conflict) r.by.forEach((v, s) => out.findings.push({ ptr: ptr(s), v, raw: text }))
      else if (r.value !== null) out.pending.push({ raw: text, question: t(`${what.es}: ¿qué lado?`, `${what.en}: which side?`), options: OPTS.map((o) => ({ label: o.label, patch: o.s.map((s) => ({ ptr: ptr(s), v: r.value! })) })) })
      done()
    }
    if (LOSS.test(tp.w)) {
      const deaf = /^(?:cofosis|anacusi)/.test(tp.w), neutral = NEUTRAL.test(tp.w)
      if (neutral && !hearValue(x)) return
      const type = new RegExp(`\\b(?:de )?(?:${TYPE})\\b`).exec(x)
      if (type) out.unread.push(`${raw.slice(tp.at, tp.end)} ${type[0]}`)
      if (neg) { record(HEAR, { by: new Map((R.test(x) !== L.test(x) && !BOTH.test(x) ? [R.test(x) ? 'R' : 'L'] : ['R', 'L'] as Side[]).map((s) => [s as Side, 'normal'])), conflict: false, value: 'normal' }, t('Audición', 'Hearing')); return }
      const r = perSide<string>(x, (p) => (deaf && hearValue(p) !== 'normal' ? 'absent' : hearValue(p)), neutral ? null : deaf ? 'absent' : hearValue(x.split(/,|\b(?:y|e|and)\b/)[0]) ?? 'reduced')
      if (neutral && r.value === 'normal' && !r.by.size) (['R', 'L'] as Side[]).forEach((s) => r.by.set(s, 'normal'))
      record(HEAR, r, t('Audición', 'Hearing'))
      return
    }
    if (tp.w.includes('rinne')) {
      const r = perSide(x, rinneValue, null); if (r.value === null) return
      record(RINNE, r, t(`Rinne ${r.value === 'negative' ? 'negativo' : 'positivo'}`, `${r.value === 'negative' ? 'Negative' : 'Positive'} Rinne`))
      return
    }
    // Weber: the test needs its own cue or another hearing term in the sentence; «síndrome de Weber» is never the test.
    if (/\b(?:sindrome|sd\.?)\s+de\s+$/.test(low.slice(0, tp.at)) || /^\s*(?:syndrome|mesencefal)/.test(low.slice(tp.end))) return
    const mid = /\b(?:centrado|indiferente|no lateraliza|normal|central|midline)\b/.test(x)
    const to = /\b(?:a la|al|hacia|lateraliz\w*|lateralidad|deriva\w*|desvia\w*|to the)\b/.test(x)
    const si: Side[] = BOTH.test(x) || R.test(x) === L.test(x) ? [] : [R.test(x) ? 'R' : 'L']
    const test = tp.w !== 'weber' || ears || mid || to
    if (!test && !si.length) return
    const [s] = si, name = s === 'R' ? t('derecho', 'right') : t('izquierdo', 'left')
    if (mid) out.findings.push({ ptr: WEBER, v: 'midline', raw: text })
    else if (test && s) out.findings.push({ ptr: WEBER, v: `lateralizes_${s}`, raw: text })
    // «Weber derecho» on its own is either the eponym or the tuning fork: nobody but the doctor can tell.
    else if (s) out.pending.push({ raw: text, question: t(`Weber ${name.es}: ¿síndrome mesencefálico o prueba del diapasón?`, `Weber ${name.en}: midbrain syndrome or tuning-fork test?`), options: [
      { label: t(`Síndrome de Weber ${name.es}`, `${s === 'R' ? 'Right' : 'Left'} Weber syndrome`), patch: weberSyndrome(s) },
      { label: t(`Prueba de Weber: lateraliza a la ${s === 'R' ? 'derecha' : 'izquierda'}`, `Weber test: lateralizes ${name.en}`), patch: [{ ptr: WEBER, v: `lateralizes_${s}` }] }] })
    else out.pending.push({ raw: text, question: t('Weber: ¿hacia qué lado?', 'Weber: which side?'), options: [
      { label: t('Centrado', 'Midline'), patch: [{ ptr: WEBER, v: 'midline' }] }, { label: t('Lateraliza a la derecha', 'Lateralizes right'), patch: [{ ptr: WEBER, v: 'lateralizes_R' }] }, { label: t('Lateraliza a la izquierda', 'Lateralizes left'), patch: [{ ptr: WEBER, v: 'lateralizes_L' }] }] })
    done()
  })
  if (!out.findings.length && !out.pending.length) return none
  out.rest = chars.join('').replace(/\s+/g, ' ').replace(/(?:\s*,)+/g, ',').replace(/^(?:[\s,]|\b(?:y|e|con|pero|ademas)\b)+|(?:[\s,]|\b(?:y|e|con|pero)\b)+$/gi, '').replace(/^ni\s+/i, 'sin ')
  // Only articles left («el», «the»): nothing else was said.
  if (/^(?:el|la|los|las|the|prueba|test|de|\s)*$/i.test(out.rest)) out.rest = ''
  return out
}
