import { CalendarDays, Info, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { useT } from '../../app/ctx'
import { evo } from '../../i18n/evo'
import type { Scale } from './Timeline'
import { addStep, longDate, monthNames, precisionOf, shortDate, sinceLabel, STEPS, stepLabel, today, withPrecision, type Moment, type Precision } from '../../model/moment'
import { activeExam, copySource, dateProblem, isBefore, mixesPrecision, type Onset, type OnsetKind, type SeriesState } from '../../model/series'
import { Sheet } from '../Sheet'

/** A new date starts at the precision of the time axis (a year has no precision of its own: month). */
const PREC: Record<Scale, Precision> = { hour: 'hour', day: 'day', month: 'month', year: 'month' }
export type DateSheetMode = { kind: 'new' } | { kind: 'edit'; id: string } | { kind: 'onset' }

const FINENESS: Precision[] = ['month', 'day', 'hour']
const finer = (a: Precision, b: Precision) => FINENESS.indexOf(a) > FINENESS.indexOf(b)
/** Input being built. `at` stays empty until the doctor has chosen everything the precision asks for: nothing is filled in for them.
 *  `part` = the coarser date already chosen when a finer precision is asked («diciembre 2026» → which day?). */
interface Draft { at: Moment | null; prec: Precision; part: Moment | null }
const draftOf = (at: Moment): Draft => ({ at, prec: precisionOf(at), part: null })
const toPrecision = (d: Draft, prec: Precision): Draft => {
  const known = d.at ?? d.part
  if (!known) return { ...d, prec }
  return finer(prec, precisionOf(known)) ? { at: null, prec, part: known } : draftOf(withPrecision(known, prec))
}

/** The exact date: precision first, then the browser's own picker (month and year as lists: not every browser has a month picker). */
function ExactDate({ draft, onChange, year, chip }: { draft: Draft; onChange: (d: Draft) => void; /** year shown first in the list */ year: string; chip?: string }) {
  const { l } = useT()
  const { at, prec, part } = draft
  const [y0, setY0] = useState(year)
  const y = at?.slice(0, 4) ?? y0, now = +today().slice(0, 4)
  const years = Array.from({ length: Math.max(now, +y) - Math.min(now - 60, +y) + 1 }, (_, i) => Math.max(now, +y) - i)
  // Only the hour is missing: the day is known, so ask for the time alone.
  const timeOnly = prec === 'hour' && !!part && precisionOf(part) === 'day'
  const lastDay = part && precisionOf(part) === 'month' ? new Date(Date.UTC(+part.slice(0, 4), +part.slice(5, 7), 0)).getUTCDate() : 0
  const range = lastDay && part ? { min: `${part}-01${prec === 'hour' ? 'T00:00' : ''}`, max: `${part}-${lastDay}${prec === 'hour' ? 'T23:59' : ''}` } : {}
  const ask = part ? evo(timeOnly ? 'ask.hour' : 'ask.day', l, { d: longDate(part, l) }) : evo('pick', l)
  return (
    <>
      <div className="nl-evo-prec" role="radiogroup" aria-label={evo('date', l)}>
        {(['hour', 'day', 'month'] as Precision[]).map((x) => (
          <button key={x} type="button" role="radio" aria-checked={prec === x} data-prec={x} className={`nl-evo-cut${prec === x ? ' is-on' : ''}`} onClick={() => onChange(toPrecision(draft, x))}>{evo(`prec.${x}`, l)}</button>
        ))}
      </div>
      {prec === 'month' ? (
        <div className="nl-evo-month">
          <select className="nl-select" aria-label={evo('month', l)} value={at?.slice(5, 7) ?? ''} onChange={(e) => onChange(draftOf(`${y}-${e.target.value}`))}>
            {!at && <option value="" disabled>{evo('month', l)}…</option>}
            {monthNames(l).map((n, i) => <option key={n} value={String(i + 1).padStart(2, '0')}>{n}</option>)}
          </select>
          <select className="nl-select" aria-label={evo('year', l)} value={y} onChange={(e) => { setY0(e.target.value); if (at) onChange(draftOf(`${e.target.value}-${at.slice(5, 7)}`)) }}>
            {years.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
      ) : (
        <label className="nl-evo-pick">
          <CalendarDays size={18} aria-hidden="true" />
          <b>{at ? longDate(at, l) : ask}</b>{at && chip && <span className="nl-evo-tag">{chip}</span>}
          <span className="nl-evo-act" aria-hidden="true">{evo(at ? 'change' : 'choose', l)}</span>
          <input key={`${prec}${timeOnly}`} type={timeOnly ? 'time' : prec === 'hour' ? 'datetime-local' : 'date'} aria-label={ask} value={timeOnly ? '' : at ?? ''} {...range}
            onClick={(e) => { try { e.currentTarget.showPicker?.() } catch { /* the native tap already opens it */ } }}
            onChange={(e) => { if (e.target.value) onChange(draftOf(timeOnly ? `${part}T${e.target.value.slice(0, 5)}` : e.target.value.slice(0, prec === 'hour' ? 16 : 10))) }} />
        </label>
      )}
    </>
  )
}

export function DateSheet({ mode, series, scale, desktop, onClose, onAdd, onMove, onRemove, onOnset }: {
  mode: DateSheetMode; series: SeriesState; scale: Scale; desktop: boolean; onClose: () => void
  onAdd: (at: Moment) => void; onMove: (id: string, at: Moment) => void; onRemove: (id: string) => void; onOnset: (o?: Onset) => void
}) {
  const { l } = useT()
  const last = series.exams[series.exams.length - 1].at
  const own = mode.kind === 'edit' ? series.exams.find((d) => d.id === mode.id) ?? activeExam(series) : undefined
  const [base, setBase] = useState<'last' | 'onset'>('last')
  const [kind, setKind] = useState<OnsetKind>(series.onset?.kind ?? 'approx')
  // A date nobody has chosen is not proposed: a new date and an unknown onset start empty, with the button disabled.
  const [draft, setDraft] = useState<Draft>(() => {
    const known = mode.kind === 'onset' ? series.onset?.at : own?.at
    return known ? draftOf(known) : { at: null, prec: mode.kind === 'new' ? PREC[scale] : 'day', part: null }
  })
  const at = draft.at
  const from = base === 'onset' && series.onset ? series.onset.at : last
  const problem = !at ? null : mode.kind === 'onset' ? (isBefore(series.exams[0].at, at) ? 'after' : null) : dateProblem(series, at, own?.id)
  const future = !!at && isBefore(today(at.length > 10 ? 'hour' : 'day'), at)
  const mixed = !!at && series.exams.some((d) => d.id !== own?.id && mixesPrecision(d.at, at))
  const title = evo(mode.kind === 'new' ? 'new.title' : mode.kind === 'edit' ? 'edit.title' : 'onset.title', l)
  const sinceOnset = at && series.onset ? sinceLabel(series.onset.at, at, l) : ''
  const rel = !at ? '' : [sinceLabel(last, at, l) && evo('rel.last', l, { x: sinceLabel(last, at, l), d: shortDate(last, l) }), sinceOnset && evo('rel.onset', l, { x: sinceOnset })].filter(Boolean).join(' · ')
  const save = () => { if (!at || problem) return; if (mode.kind === 'new') onAdd(at); else if (own) onMove(own.id, at); else onOnset({ at, kind }) }
  return (
    <Sheet title={title} subtitle={mode.kind === 'new' ? evo('last', l, { d: longDate(last, l) }) : undefined} onClose={onClose} variant={desktop ? 'dialog' : 'sheet'} footer={<>
      <button type="button" className="nl-btn nl-btn-primary" data-evo="save" disabled={!at || !!problem} onClick={save}>{evo(mode.kind === 'new' ? 'do.add' : 'do.save', l)}</button>
      <button type="button" className="nl-btn nl-btn-secondary" onClick={onClose}>{evo('cancel', l)}</button>
      {own && series.exams.length > 1 && <button type="button" className="nl-btn nl-btn-tertiary" onClick={() => onRemove(own.id)}>{evo('remove', l)}</button>}
      {mode.kind === 'onset' && series.onset && <button type="button" className="nl-btn nl-btn-tertiary" onClick={() => onOnset(undefined)}>{evo('onset.clear', l)}</button>}
    </>}>
      <div className="nl-evo-sheet">
        {mode.kind === 'new' && <>
          <div className="nl-evo-shortfrom">
            <b>{evo('short.from', l)}</b>
            <div className="nl-evo-seg" role="radiogroup" aria-label={evo('short.from', l)}>
              {(['last', 'onset'] as const).map((b) => <button key={b} type="button" role="radio" aria-checked={base === b} disabled={b === 'onset' && !series.onset} className={`nl-evo-cut${base === b ? ' is-dark' : ''}`} onClick={() => setBase(b)}>{evo(`short.${b}`, l)}</button>)}
            </div>
          </div>
          <div className="nl-evo-steps">
            {STEPS.map((s) => { const m = addStep(from, s), vague = precisionOf(from) === 'month' && s.unit !== 'month'; return ( /* «+1 d» from a month alone would invent the day */
              <button key={`${s.n}${s.unit}`} type="button" className="nl-evo-cut" data-step={`${s.n}${s.unit}`} disabled={vague} aria-pressed={m === at} onClick={() => setDraft(draftOf(m))}><b>{stepLabel(s, l)}</b><span>{vague ? '—' : shortDate(m, l)}</span></button>) })}
          </div>
        </>}
        {mode.kind === 'onset' && <>
          <b>{evo('onset.how', l)}</b>
          <div className="nl-evo-prec" role="radiogroup" aria-label={evo('onset.how', l)}>
            {(['approx', 'sudden', 'trauma'] as OnsetKind[]).map((k) => <button key={k} type="button" role="radio" aria-checked={kind === k} data-kind={k} className={`nl-evo-cut${kind === k ? ' is-on' : ''}`} onClick={() => setKind(k)}>{evo(`onset.${k}`, l)}</button>)}
          </div>
        </>}
        <b>{evo(mode.kind === 'new' ? 'exact' : 'exact.only', l)}</b>
        <ExactDate draft={draft} onChange={setDraft} year={last.slice(0, 4)} chip={mode.kind === 'onset' ? undefined : sinceOnset} />
        {mode.kind !== 'onset' && rel && <p className="nl-muted">{rel}</p>}
        {problem && <p className="nl-notice nl-notice-warn" role="alert"><TriangleAlert size={16} aria-hidden="true" />{evo(`err.${problem}`, l)}</p>}
        {!problem && future && <p className="nl-notice nl-notice-info"><Info size={16} aria-hidden="true" />{evo('note.future', l)}</p>}
        {!problem && mixed && <p className="nl-muted">{evo('note.mixed', l)}</p>}
        {mode.kind === 'new' && at && !problem && <p className="nl-muted">{evo('copies', l, { d: longDate(copySource(series, at).at, l) })}</p>}
      </div>
    </Sheet>
  )
}
