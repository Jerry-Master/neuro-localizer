// Several dated exams of one patient. Each date holds a full ExamState; every exam action of the form goes to the active date,
// so the form does not know about dates. With a single date the app behaves as it always did.
import { compareMoments, isBefore, localizeSeries, type Evolution, type Series } from '../../../algo/src/index.ts'
import type { Locale } from '../catalog/types'
import { initialState } from './defaults'
import { serialize } from './exam'
import { today, type Moment } from './moment'
import { reducer, type Action } from './store'
import type { ExamState } from './types'

export type OnsetKind = 'approx' | 'sudden' | 'trauma'
export interface Onset { at: Moment; kind: OnsetKind }
export interface Dated { id: string; at: Moment; state: ExamState }
export interface SeriesState { onset?: Onset; exams: Dated[]; active: string }
export type SeriesAction =
  | { type: 'addDate'; at: Moment } | { type: 'moveDate'; id: string; at: Moment } | { type: 'removeDate'; id: string } | { type: 'selectDate'; id: string }
  /** go to that date, creating it when it does not exist yet */
  | { type: 'goDate'; at: Moment }
  | { type: 'setOnset'; onset?: Onset } | { type: 'loadSeries'; series: Series; kind?: OnsetKind }
  | { type: 'openFile'; series: SeriesState }

let seq = 0
const dated = (at: Moment, state: ExamState): Dated => ({ id: `d${++seq}`, at, state })
const sorted = (xs: Dated[]) => xs.map((x, i) => ({ x, i })).sort((a, b) => compareMoments(a.x.at, b.x.at) || a.i - b.i).map((y) => y.x)
export const initialSeries = (): SeriesState => { const d = dated(today(), initialState()); return { exams: [d], active: d.id } }
export const activeIndex = (s: SeriesState) => Math.max(0, s.exams.findIndex((d) => d.id === s.active))
export const activeExam = (s: SeriesState) => s.exams[activeIndex(s)]
/** The exam a new date copies: the last one before it, else the first one. */
export const copySource = (s: SeriesState, at: Moment): Dated => [...s.exams].reverse().find((d) => compareMoments(d.at, at) <= 0) ?? s.exams[0]

/** A series from ready states (an opened file). `active` = index in the given order. */
export const seriesOf = (xs: { at: Moment; state: ExamState }[], onset?: Onset, active?: number): SeriesState => {
  const ds = xs.map((x) => dated(x.at, x.state)), exams = sorted(ds)
  return { ...(onset ? { onset } : {}), exams, active: (ds[active ?? -1] ?? exams[exams.length - 1]).id }
}

export type DateProblem = 'same' | 'before' | null
export const dateProblem = (s: SeriesState, at: Moment, own?: string): DateProblem =>
  s.exams.some((d) => d.id !== own && d.at === at) ? 'same' : s.onset && isBefore(at, s.onset.at) ? 'before' : null
export { isBefore }
/** «enero» next to «1 ene»: both are allowed (they are different exams) and the coarser one goes first; the sheet says so. */
export const mixesPrecision = (a: Moment, b: Moment) => a !== b && (a.startsWith(b) || b.startsWith(a))

export function seriesReducer(s: SeriesState, a: Action | SeriesAction): SeriesState {
  switch (a.type) {
    case 'addDate': {
      if (dateProblem(s, a.at)) return s
      const src = copySource(s, a.at).state
      // Questions still open and the dictated text belong to the date where they were written.
      const d = dated(a.at, { entries: { ...src.entries }, pending: [], unparsed: [], sources: [] })
      return { ...s, exams: sorted([...s.exams, d]), active: d.id }
    }
    case 'goDate': { const d = s.exams.find((x) => x.at === a.at); return d ? { ...s, active: d.id } : seriesReducer(s, { type: 'addDate', at: a.at }) }
    case 'moveDate': return dateProblem(s, a.at, a.id) ? s : { ...s, exams: sorted(s.exams.map((d) => (d.id === a.id ? { ...d, at: a.at } : d))) }
    case 'removeDate': {
      if (s.exams.length < 2) return s
      const i = s.exams.findIndex((d) => d.id === a.id), exams = s.exams.filter((d) => d.id !== a.id)
      return { ...s, exams, active: s.active === a.id ? exams[Math.min(Math.max(i - 1, 0), exams.length - 1)].id : s.active }
    }
    case 'selectDate': return s.exams.some((d) => d.id === a.id) ? { ...s, active: a.id } : s
    case 'setOnset': return { ...s, onset: a.onset }
    case 'openFile': return a.series
    case 'loadSeries': {
      const exams = sorted(a.series.exams.map((e) => dated(e.at, reducer(initialState(), { type: 'load', exam: e.exam }))))
      return { ...(a.series.onset ? { onset: { at: a.series.onset, kind: a.kind ?? 'approx' } } : {}), exams, active: exams[exams.length - 1].id }
    }
    // A new patient: one date again.
    case 'reset': return initialSeries()
    case 'load': { const d = dated(today(), reducer(initialState(), a)); return { exams: [d], active: d.id } }
    default: return { ...s, exams: s.exams.map((d) => (d.id === s.active ? { ...d, state: reducer(d.state, a) } : d)) }
  }
}

export interface SeriesOpts { locale: Locale; confirmDefaults?: boolean; upTo?: number }
/** Engine input: the exams up to the active date (the patient «as of» that date). */
export const toSeries = (s: SeriesState, o: SeriesOpts): Series => ({
  ...(s.onset ? { onset: s.onset.at } : {}),
  exams: s.exams.slice(0, (o.upTo ?? activeIndex(s)) + 1).map((d) => ({ at: d.at, exam: serialize(d.state, { locale: o.locale, confirmDefaults: o.confirmDefaults, allowOpen: true }) })),
})
/** Changes for the table, over every date. null while an exam cannot be read yet (the table then shows values only). */
export function evolutionOf(s: SeriesState, l: Locale, confirmDefaults = false): Evolution | null {
  if (s.exams.length < 2) return null
  try { return localizeSeries(toSeries(s, { locale: l, confirmDefaults, upTo: s.exams.length - 1 })).out.evolution } catch (e) { console.warn('[NeuroUI] evolución', e); return null }
}
