import { CalendarDays } from 'lucide-react'
import { useState } from 'react'
import { useT } from '../../app/ctx'
import { evo } from '../../i18n/evo'
import { addStep, longDate, monthNames, precisionOf, shortDate, sinceLabel, STEPS, stepLabel, today, withPrecision, type Moment, type Precision } from '../../model/moment'
import { activeExam, copySource, dateProblem, isBefore, type Onset, type OnsetKind, type SeriesState } from '../../model/series'
import { Sheet } from '../Sheet'

export type DateSheetMode = { kind: 'new' } | { kind: 'edit'; id: string } | { kind: 'onset' }

/** The exact date: precision first, then the browser's own picker (month and year as lists: not every browser has a month picker). */
function ExactDate({ value, onChange, chip }: { value: Moment; onChange: (m: Moment) => void; chip?: string }) {
  const { l } = useT()
  const p = precisionOf(value)
  const y = +value.slice(0, 4), now = +today().slice(0, 4)
  const years = Array.from({ length: Math.max(now, y) - Math.min(now - 60, y) + 1 }, (_, i) => Math.max(now, y) - i)
  return (
    <>
      <div className="nl-evo-prec" role="radiogroup" aria-label={evo('date', l)}>
        {(['hour', 'day', 'month'] as Precision[]).map((x) => (
          <button key={x} type="button" role="radio" aria-checked={p === x} data-prec={x} className={`nl-evo-cut${p === x ? ' is-on' : ''}`} onClick={() => onChange(withPrecision(value, x))}>{evo(`prec.${x}`, l)}</button>
        ))}
      </div>
      {p === 'month' ? (
        <div className="nl-evo-month">
          <select className="nl-select" aria-label={evo('month', l)} value={value.slice(5, 7)} onChange={(e) => onChange(`${value.slice(0, 4)}-${e.target.value}`)}>
            {monthNames(l).map((n, i) => <option key={n} value={String(i + 1).padStart(2, '0')}>{n}</option>)}
          </select>
          <select className="nl-select" aria-label={evo('year', l)} value={value.slice(0, 4)} onChange={(e) => onChange(`${e.target.value}-${value.slice(5, 7)}`)}>
            {years.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
      ) : (
        <label className="nl-evo-pick">
          <CalendarDays size={18} aria-hidden="true" />
          <b>{longDate(value, l)}</b>{chip && <span className="nl-evo-tag">{chip}</span>}
          <span className="nl-evo-act" aria-hidden="true">{evo('change', l)}</span>
          <input type={p === 'hour' ? 'datetime-local' : 'date'} aria-label={evo('pick', l)} value={value}
            onClick={(e) => { try { e.currentTarget.showPicker?.() } catch { /* the native tap already opens it */ } }}
            onChange={(e) => { if (e.target.value) onChange(e.target.value.slice(0, p === 'hour' ? 16 : 10)) }} />
        </label>
      )}
    </>
  )
}

export function DateSheet({ mode, series, desktop, onClose, onAdd, onMove, onRemove, onOnset }: {
  mode: DateSheetMode; series: SeriesState; desktop: boolean; onClose: () => void
  onAdd: (at: Moment) => void; onMove: (id: string, at: Moment) => void; onRemove: (id: string) => void; onOnset: (o?: Onset) => void
}) {
  const { l } = useT()
  const last = series.exams[series.exams.length - 1].at
  const own = mode.kind === 'edit' ? series.exams.find((d) => d.id === mode.id) ?? activeExam(series) : undefined
  const [base, setBase] = useState<'last' | 'onset'>('last')
  const [kind, setKind] = useState<OnsetKind>(series.onset?.kind ?? 'approx')
  // A new date starts on today when that is later than the last one, else on the day after it.
  const [at, setAt] = useState<Moment>(() => mode.kind === 'onset' ? series.onset?.at ?? withPrecision(series.exams[0].at, 'day')
    : own ? own.at : isBefore(last, today()) ? today() : addStep(last, { n: 1, unit: 'day' }))
  const from = base === 'onset' && series.onset ? series.onset.at : last
  const problem = mode.kind === 'onset' ? (isBefore(series.exams[0].at, at) ? 'after' : null) : dateProblem(series, at, own?.id)
  const future = isBefore(today(at.length > 10 ? 'hour' : 'day'), at)
  const title = evo(mode.kind === 'new' ? 'new.title' : mode.kind === 'edit' ? 'edit.title' : 'onset.title', l)
  const sinceOnset = series.onset ? sinceLabel(series.onset.at, at, l) : ''
  const rel = [sinceLabel(last, at, l) && evo('rel.last', l, { x: sinceLabel(last, at, l), d: shortDate(last, l) }), sinceOnset && evo('rel.onset', l, { x: sinceOnset })].filter(Boolean).join(' · ')
  const save = () => { if (problem) return; if (mode.kind === 'new') onAdd(at); else if (own) onMove(own.id, at); else onOnset({ at, kind }) }
  return (
    <Sheet title={title} subtitle={mode.kind === 'new' ? evo('last', l, { d: longDate(last, l) }) : undefined} onClose={onClose} variant={desktop ? 'dialog' : 'sheet'} footer={<>
      <button type="button" className="nl-btn nl-btn-primary" data-evo="save" disabled={!!problem} onClick={save}>{evo(mode.kind === 'new' ? 'do.add' : 'do.save', l)}</button>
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
            {STEPS.map((s) => { const m = addStep(from, s); return (
              <button key={`${s.n}${s.unit}`} type="button" className="nl-evo-cut" data-step={`${s.n}${s.unit}`} aria-pressed={m === at} onClick={() => setAt(m)}><b>{stepLabel(s, l)}</b><span>{shortDate(m, l)}</span></button>) })}
          </div>
        </>}
        {mode.kind === 'onset' && <>
          <b>{evo('onset.how', l)}</b>
          <div className="nl-evo-prec" role="radiogroup" aria-label={evo('onset.how', l)}>
            {(['approx', 'sudden', 'trauma'] as OnsetKind[]).map((k) => <button key={k} type="button" role="radio" aria-checked={kind === k} data-kind={k} className={`nl-evo-cut${kind === k ? ' is-on' : ''}`} onClick={() => setKind(k)}>{evo(`onset.${k}`, l)}</button>)}
          </div>
        </>}
        <b>{evo(mode.kind === 'new' ? 'exact' : 'exact.only', l)}</b>
        <ExactDate value={at} onChange={setAt} chip={mode.kind === 'onset' ? undefined : sinceOnset} />
        {mode.kind !== 'onset' && rel && <p className="nl-muted">{rel}</p>}
        {problem && <p className="nl-notice nl-notice-warn" role="alert">{evo(`err.${problem}`, l)}</p>}
        {!problem && future && <p className="nl-notice nl-notice-info">{evo('note.future', l)}</p>}
        {mode.kind === 'new' && !problem && <p className="nl-muted">{evo('copies', l, { d: longDate(copySource(series, at).at, l) })}</p>}
      </div>
    </Sheet>
  )
}
