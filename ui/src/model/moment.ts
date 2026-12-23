// Dates of the exams, as plain local strings whose length is their precision ("2026-01" · "2026-04-15" · "2026-03-14T08:00").
import { elapsed, precisionOf, startOf, type Moment, type Precision } from '../../../algo/src/index.ts'
import type { Locale } from '../catalog/types'
export { precisionOf, startOf, type Moment, type Precision }

const SHORT = { es: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'], en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] }
const LONG = { es: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] }
const p2 = (n: number) => String(n).padStart(2, '0')
const mo = (m: Moment) => +m.slice(5, 7) - 1
export const monthNames = (l: Locale) => LONG[l]
export const monthShort = (i: number, l: Locale) => SHORT[l][i]
/** «15 abr», «ene 2026» (a month alone needs its year), «14 mar · 08:00» */
export const shortDate = (m: Moment, l: Locale) => precisionOf(m) === 'month' ? `${SHORT[l][mo(m)]} ${m.slice(0, 4)}` : `${+m.slice(8, 10)} ${SHORT[l][mo(m)]}${precisionOf(m) === 'hour' ? ` · ${m.slice(11)}` : ''}`
/** «15 abr 2026», «diciembre 2025», «14 mar 2026 · 02:00» */
export const longDate = (m: Moment, l: Locale) => precisionOf(m) === 'month' ? `${LONG[l][mo(m)]} ${m.slice(0, 4)}` : `${+m.slice(8, 10)} ${SHORT[l][mo(m)]} ${m.slice(0, 4)}${precisionOf(m) === 'hour' ? ` · ${m.slice(11)}` : ''}`
/** Column header: two lines. */
export const headDate = (m: Moment, l: Locale): [string, string] => precisionOf(m) === 'month' ? [LONG[l][mo(m)], m.slice(0, 4)] : [`${+m.slice(8, 10)} ${SHORT[l][mo(m)]}`, precisionOf(m) === 'hour' ? m.slice(11) : m.slice(0, 4)]
/** Timeline flag: the day, or month + year. */
export const flagDate = (m: Moment, l: Locale) => precisionOf(m) === 'month' ? shortDate(m, l) : `${+m.slice(8, 10)} ${SHORT[l][mo(m)]}`

export const toMoment = (ms: number, p: Precision): Moment => {
  const d = new Date(ms), day = `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}`
  return p === 'month' ? day : p === 'day' ? `${day}-${p2(d.getUTCDate())}` : `${day}-${p2(d.getUTCDate())}T${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`
}
/** Today in the doctor's own calendar. */
export const today = (p: Precision = 'day', now = new Date()): Moment => toMoment(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), now.getMinutes()), p)

export type Step = { n: number; unit: 'hour' | 'day' | 'week' | 'month' }
export const STEPS: Step[] = [{ n: 6, unit: 'hour' }, { n: 1, unit: 'day' }, { n: 1, unit: 'week' }, { n: 1, unit: 'month' }, { n: 3, unit: 'month' }, { n: 6, unit: 'month' }]
/** Adds a step. The result keeps the base precision unless the step needs a finer one. Months clamp to the last day (31 ene + 1 mes = 28 feb). */
export function addStep(m: Moment, s: Step): Moment {
  const base = precisionOf(m), d = new Date(startOf(m))
  if (s.unit === 'month') {
    const first = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + s.n, 1, d.getUTCHours(), d.getUTCMinutes()), f = new Date(first)
    const days = new Date(Date.UTC(f.getUTCFullYear(), f.getUTCMonth() + 1, 0)).getUTCDate()
    return toMoment(first + (Math.min(d.getUTCDate(), days) - 1) * 86400000, base)
  }
  const hours = s.n * { hour: 1, day: 24, week: 168 }[s.unit]
  return toMoment(d.getTime() + hours * 3600000, s.unit === 'hour' ? 'hour' : base === 'month' ? 'day' : base)
}
/** Same moment at another precision (a coarser value gains day 1 / 00:00). */
export const withPrecision = (m: Moment, p: Precision) => toMoment(startOf(m), p)

const UNITS = { es: { hour: ['h', 'h'], day: ['día', 'días'], week: ['sem', 'sem'], month: ['mes', 'meses'], year: ['año', 'años'] }, en: { hour: ['h', 'h'], day: ['day', 'days'], week: ['wk', 'wk'], month: ['month', 'months'], year: ['year', 'years'] } }
export const stepLabel = (s: Step, l: Locale) => `+${s.n} ${s.unit === 'day' ? (l === 'es' ? 'd' : 'd') : UNITS[l][s.unit][s.n === 1 ? 0 : 1]}`
/** «+6 meses»; empty when b is not after a. */
export function sinceLabel(a: Moment, b: Moment, l: Locale): string {
  const x = elapsed(a, b)
  return x.n > 0 ? `+${x.n} ${UNITS[l][x.unit][x.n === 1 ? 0 : 1]}` : ''
}
export const sortKey = (m: Moment) => startOf(m)
