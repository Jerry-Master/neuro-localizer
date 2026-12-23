// Time expressions of a dictation («a los cinco días», «hace dos meses», «el 15 de abril»): they say WHEN a sign was seen, so the text after
// each one belongs to that date (UI-F-20). Deterministic, and never a guess: what cannot be placed says why.
import { addStep, precisionOf, today, withPrecision, type Moment, type Precision, type Step } from '../model/moment'
import { stripAccents } from './normalize'

export type WhenProblem = 'vague' | 'noOnset'
export interface When { /** as dictated */ raw: string; /** reading order among all the expressions, dismissed ones included (see `skip`) */ n: number; at: Moment | null; problem?: WhenProblem }
export interface TimedPart { when: When | null; text: string }
export interface WhenBase { onset?: Moment; active: Moment; now?: Moment }

const NUM: Record<string, number> = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciocho: 18, veinte: 20, veinticuatro: 24, treinta: 30, cuarenta: 40,
  a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30 }
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const MONTHS_EN = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']
const monthOf = (x: string) => (MONTHS.includes(x) ? MONTHS.indexOf(x) : MONTHS_EN.indexOf(x)) + 1
const N = `(\\d{1,3}|${Object.keys(NUM).join('|')})`
const UNIT = '(horas?|dias?|semanas?|mes(?:es)?|anos?)'
const UNIT_EN = '(hours?|days?|weeks?|months?|years?)'
const M = MONTHS.join('|'), M_EN = MONTHS_EN.join('|')
const EVENT = '(?:\\s+del\\s+(?:inicio|traumatismo|ictus|accidente))?'
const EVENT_EN = '(?:onset|the\\s+(?:onset|injury|trauma|stroke|accident))'
/** «desde hace dos meses» says how long a symptom has lasted, not when the patient was examined. */
const RES: [string, RegExp][] = [
  ['ago', new RegExp(`\\bhace\\s+${N}\\s+${UNIT}\\b`)],
  ['after', new RegExp(`\\b${N}\\s+${UNIT}\\s+(?:despues|mas tarde)\\b`)],
  ['next', /\bal\s+dia\s+siguiente\b/],
  ['since', new RegExp(`\\ba\\s+l[oa]s\\s+${N}\\s+${UNIT}\\b(?:\\s+del\\s+(?:inicio|traumatismo|ictus|accidente))?`)],
  ['one', /\b(?:al\s+(mes|ano)|a\s+la\s+(semana))\b(?:\s+del\s+(?:inicio|traumatismo|ictus|accidente))?/],
  ['date', new RegExp(`\\b(?:el\\s+)?(?:dia\\s+)?(\\d{1,2})\\s+de\\s+(${M})(?:\\s+(?:de\\s+|del\\s+)?(\\d{4}))?\\b`)],
  ['month', new RegExp(`\\ben\\s+(${M})\\s+(?:de\\s+|del\\s+)?(\\d{4})\\b`)],
  ['today', /\b(?:hoy|today)\b/], ['yesterday', /\b(?:ayer|yesterday)\b/],
  ['ago', new RegExp(`\\b${N}\\s+${UNIT_EN}\\s+ago\\b`)],
  ['since', new RegExp(`\\b${N}\\s+${UNIT_EN}\\s+(?:after|from)\\s+${EVENT_EN}\\b`)],
  ['after', new RegExp(`\\b${N}\\s+${UNIT_EN}\\s+later\\b`)],
  ['next', /\bthe\s+(?:next|following)\s+day\b/],
  ['date', new RegExp(`\\b(?:on\\s+)?(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${M_EN})(?:,?\\s+(\\d{4}))?\\b`)],
  ['mdy', new RegExp(`\\b(?:on\\s+)?(${M_EN})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?\\b`)],
  ['month', new RegExp(`\\bin\\s+(${M_EN})\\s+(\\d{4})\\b`)],
]
const step = (n: number, u: string): Step => (/^ho(?:ra|ur)/.test(u) ? { n, unit: 'hour' } : /^d[ia]/.test(u) ? { n, unit: 'day' } : /^(?:sem|week)/.test(u) ? { n, unit: 'week' } : { n: /^m/.test(u) ? n : n * 12, unit: 'month' })
const num = (x: string) => NUM[x] ?? Number(x)
const p2 = (n: number) => String(n).padStart(2, '0')
const RANK: Record<Precision, number> = { month: 0, day: 1, hour: 2 }
/** Adding days to a month alone would invent the day it is counted from. */
const from = (base: Moment, s: Step): Pick<When, 'at' | 'problem'> => (precisionOf(base) === 'month' && s.unit !== 'month' ? { at: null, problem: 'vague' } : { at: s.unit === 'hour' || precisionOf(base) !== 'hour' ? addStep(base, s) : withPrecision(addStep(base, s), 'day') })
/** «hace dos meses» is not a day: the result is only as precise as the unit. */
const coarse = (m: Moment, s: Step): Moment => { const p: Precision = s.unit === 'month' ? 'month' : s.unit === 'hour' ? 'hour' : 'day'; return RANK[precisionOf(m)] > RANK[p] ? withPrecision(m, p) : m }

function resolve(kind: string, m: RegExpExecArray, b: WhenBase, prev: Moment): Pick<When, 'at' | 'problem'> {
  const now = b.now ?? today('hour')
  if (kind === 'today') return { at: withPrecision(now, 'day') }
  if (kind === 'yesterday') return { at: addStep(withPrecision(now, 'day'), { n: -1, unit: 'day' }) }
  if (kind === 'ago') { const s = step(num(m[1]), m[2]); return { at: coarse(addStep(now, { ...s, n: -s.n }), s) } }
  if (kind === 'after') return from(prev, step(num(m[1]), m[2]))
  if (kind === 'next') return from(prev, { n: 1, unit: 'day' })
  if (kind === 'since' || kind === 'one') return b.onset ? from(b.onset, kind === 'one' ? step(1, m[1] ?? m[2]) : step(num(m[1]), m[2])) : { at: null, problem: 'noOnset' }
  if (kind === 'month') return { at: `${m[2]}-${p2(monthOf(m[1]))}` }
  // Day and month without a year: the last one that is not in the future.
  const [day, name] = kind === 'mdy' ? [m[2], m[1]] : [m[1], m[2]], mo = p2(monthOf(name)), d = +day
  let y = m[3] ? +m[3] : +now.slice(0, 4)
  if (!m[3] && `${y}-${mo}-${p2(d)}` > now.slice(0, 10)) y--
  const ok = d >= 1 && d <= new Date(Date.UTC(y, +mo, 0)).getUTCDate()
  return ok ? { at: `${y}-${mo}-${p2(d)}` } : { at: null, problem: 'vague' }
}

/** Cuts the dictation at its time expressions. `skip` = expressions the doctor said are not dates (index in reading order). */
export function timedParts(typed: string, base: WhenBase, skip: ReadonlySet<number> = new Set()): TimedPart[] {
  const text = typed.normalize('NFC'), low = stripAccents(text).toLowerCase()
  if (low.length !== text.length) return [{ when: null, text }]
  const hits: { at: number; end: number; kind: string; m: RegExpExecArray }[] = []
  for (const [kind, re] of RES) {
    const g = new RegExp(re.source, 'g')
    for (let m = g.exec(low); m; m = g.exec(low)) {
      const a = m.index, z = a + m[0].length
      if ((/\b(?:desde|for|since)\s+$/.test(low.slice(0, a)) || (kind !== 'since' && ONSET.test(low.slice(0, a)))) || hits.some((h) => a < h.end && z > h.at)) continue
      hits.push({ at: a, end: z, kind, m })
    }
  }
  hits.sort((x, y) => x.at - y.at)
  const used = hits.map((h, n) => ({ ...h, n })).filter((h) => !skip.has(h.n))
  if (!used.length) return [{ when: null, text }]
  const clean = (s: string) => s.replace(/^[\s,;:.]+|[\s,;:]+$/g, '')
  const out: TimedPart[] = []
  // «Fuerza 3/5 hace dos meses, hoy 4/5»: an expression may close its sentence; then it dates what comes before it.
  const lead = clean(text.slice(0, used[0].at)), body = used.map((h, k) => clean(text.slice(h.end, used[k + 1]?.at ?? text.length)))
  const all = !!lead && !body[body.length - 1]                       // «3/5 hace dos meses, 4/5 hoy»: every one closes its own
  const texts = all ? [lead, ...body.slice(0, -1)] : lead && !body[0] ? [lead, ...body.slice(1)] : body
  if (lead && texts === body) out.push({ when: null, text: lead })
  let prev = base.active
  used.forEach((h, k) => {
    const when: When = { raw: text.slice(h.at, h.end), n: h.n, ...resolve(h.kind, h.m, base, prev) }
    if (when.at) prev = when.at
    out.push({ when, text: texts[k] })
  })
  return out.filter((x) => x.text)
}

/** «Inicio brusco hace 2 horas»: when it started, not when the patient was examined. The text stays with the date being dictated. */
const ONSET = /\b(?:inicio|comienzo|debut|empezo|comenzo|empezaron|comenzaron|onset|started|began)\b(?:\s+(?!con\b|with\b)[a-z]+){0,4}\s*$/
export function onsetIn(typed: string, now: Moment = today('hour')): { raw: string; at: Moment } | null {
  const text = typed.normalize('NFC'), low = stripAccents(text).toLowerCase()
  if (low.length !== text.length) return null
  for (const [kind, re] of RES) {
    if (!['ago', 'date', 'mdy', 'month', 'yesterday', 'today'].includes(kind)) continue
    const m = re.exec(low)
    if (!m || !ONSET.test(low.slice(0, m.index))) continue
    const { at } = resolve(kind, m, { active: now, now }, now)
    if (at) return { raw: text.slice(m.index, m.index + m[0].length), at }
  }
  return null
}
