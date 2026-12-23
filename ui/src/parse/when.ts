// Time expressions of a dictation («a los cinco días», «hace dos meses», «el 15 de abril»): they say WHEN a sign was seen, so the text after
// each one belongs to that date (UI-F-20). Deterministic, and never a guess: what cannot be placed says why.
import { addStep, precisionOf, today, withPrecision, type Moment, type Precision, type Step } from '../model/moment'
import { stripAccents } from './normalize'

export type WhenProblem = 'vague' | 'noOnset'
export interface When { /** as dictated */ raw: string; /** reading order among all the expressions, dismissed ones included (see `skip`) */ n: number; at: Moment | null; problem?: WhenProblem }
export interface TimedPart { when: When | null; text: string }
export interface WhenBase { onset?: Moment; active: Moment; now?: Moment }

const NUM: Record<string, number> = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciocho: 18, veinte: 20, veinticuatro: 24, treinta: 30, cuarenta: 40 }
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const N = `(\\d{1,3}|${Object.keys(NUM).join('|')})`
const UNIT = '(horas?|dias?|semanas?|mes(?:es)?|anos?)'
const M = MONTHS.join('|')
/** «desde hace dos meses» says how long a symptom has lasted, not when the patient was examined. */
const RES: [string, RegExp][] = [
  ['ago', new RegExp(`\\bhace\\s+${N}\\s+${UNIT}\\b`)],
  ['after', new RegExp(`\\b${N}\\s+${UNIT}\\s+(?:despues|mas tarde)\\b`)],
  ['next', /\bal\s+dia\s+siguiente\b/],
  ['since', new RegExp(`\\ba\\s+l[oa]s\\s+${N}\\s+${UNIT}\\b(?:\\s+del\\s+(?:inicio|traumatismo|ictus|accidente))?`)],
  ['one', /\b(?:al\s+(mes|ano)|a\s+la\s+(semana))\b(?:\s+del\s+(?:inicio|traumatismo|ictus|accidente))?/],
  ['date', new RegExp(`\\b(?:el\\s+)?(?:dia\\s+)?(\\d{1,2})\\s+de\\s+(${M})(?:\\s+(?:de\\s+|del\\s+)?(\\d{4}))?\\b`)],
  ['month', new RegExp(`\\ben\\s+(${M})\\s+(?:de\\s+|del\\s+)?(\\d{4})\\b`)],
  ['today', /\bhoy\b/], ['yesterday', /\bayer\b/],
]
const step = (n: number, u: string): Step => (u.startsWith('hora') ? { n, unit: 'hour' } : u.startsWith('dia') ? { n, unit: 'day' } : u.startsWith('semana') ? { n, unit: 'week' } : { n: u.startsWith('mes') ? n : n * 12, unit: 'month' })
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
  if (kind === 'month') return { at: `${m[2]}-${p2(MONTHS.indexOf(m[1]) + 1)}` }
  // Day and month without a year: the last one that is not in the future.
  const mo = p2(MONTHS.indexOf(m[2]) + 1), d = +m[1]
  let y = m[3] ? +m[3] : +now.slice(0, 4)
  if (!m[3] && `${y}-${mo}-${p2(d)}` > now.slice(0, 10)) y--
  const ok = d >= 1 && d <= new Date(Date.UTC(y, +mo, 0)).getUTCDate()
  return ok ? { at: `${y}-${mo}-${p2(d)}` } : { at: null, problem: 'vague' }
}

/** Cuts the dictation at its time expressions. `skip` = expressions the doctor said are not dates (index in reading order). */
export function timedParts(text: string, base: WhenBase, skip: ReadonlySet<number> = new Set()): TimedPart[] {
  const low = stripAccents(text).toLowerCase()
  if (low.length !== text.length) return [{ when: null, text }]
  const hits: { at: number; end: number; kind: string; m: RegExpExecArray }[] = []
  for (const [kind, re] of RES) {
    const g = new RegExp(re.source, 'g')
    for (let m = g.exec(low); m; m = g.exec(low)) {
      const a = m.index, z = a + m[0].length
      if (/\bdesde\s+$/.test(low.slice(0, a)) || hits.some((h) => a < h.end && z > h.at)) continue
      hits.push({ at: a, end: z, kind, m })
    }
  }
  hits.sort((x, y) => x.at - y.at)
  const used = hits.map((h, n) => ({ ...h, n })).filter((h) => !skip.has(h.n))
  if (!used.length) return [{ when: null, text }]
  const clean = (s: string) => s.replace(/^[\s,;:.]+|[\s,;:]+$/g, '')
  const out: TimedPart[] = []
  // «Fuerza 3/5 hace dos meses»: the expression closes its sentence, so it dates what comes before it.
  const lead = clean(text.slice(0, used[0].at))
  let prev = base.active
  used.forEach((h, k) => {
    const next = used[k + 1]?.at ?? text.length
    let body = clean(text.slice(h.end, next))
    const when: When = { raw: text.slice(h.at, h.end), n: h.n, ...resolve(h.kind, h.m, base, prev) }
    if (when.at) prev = when.at
    if (k === 0 && lead) { if (!body && used.length === 1) body = lead; else out.push({ when: null, text: lead }) }
    out.push({ when, text: body })
  })
  return out.filter((x) => x.text)
}
