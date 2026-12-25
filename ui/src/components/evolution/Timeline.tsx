// Timeline of the exams. Wide screens: one marker over each table column (same grid). Phones, or more dates than columns: a real
// time axis at the chosen scale, centred on the active date and draggable.
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useT } from '../../app/ctx'
import { evo, evoN } from '../../i18n/evo'
import { flagDate, headDate, longDate, monthShort, precisionOf, sinceLabel, startOf, type Moment } from '../../model/moment'
import type { Dated, SeriesState } from '../../model/series'

export type Scale = 'hour' | 'day' | 'month' | 'year'
export const SCALES: Scale[] = ['hour', 'day', 'month', 'year']
const H = 3600000, D = 24 * H
/** CSS px per ms. */
const ZOOM: Record<Scale, number> = { hour: 14 / H, day: 56 / D, month: 48 / (30.44 * D), year: 64 / (365.25 * D) }

/** Scale that separates the active date from its neighbour. */
export function autoScale(s: SeriesState, i: number): Scale {
  const a = s.exams[i].at, ref = s.exams[i - 1]?.at ?? s.onset?.at ?? s.exams[i + 1]?.at
  if (!ref) return 'day'
  const days = Math.abs(startOf(a) - startOf(ref)) / D
  return days < 1.5 ? 'hour' : days < 28 ? 'day' : days < 900 ? 'month' : 'year'
}
/** «+4 meses» since onset. */
const since = (onset: Moment | undefined, at: Moment, l: 'es' | 'en') => (onset ? sinceLabel(onset, at, l) : '')

function Flag({ d, onset, active, outlined, worse, sameDay, onSelect }: { d: Dated; onset?: Moment; active: boolean; outlined?: boolean; worse: number; sameDay: boolean; onSelect: () => void }) {
  const { l } = useT()
  const sub = since(onset, d.at, l) || (precisionOf(d.at) === 'day' ? d.at.slice(0, 4) : '')
  return (
    <button type="button" className={`nl-tl-flag${active ? ' is-active' : ''}${outlined ? ' is-ref' : ''}`} data-date={d.at} aria-pressed={active} onClick={onSelect}
      aria-label={[longDate(d.at, l), sub, worse ? evoN('worsen', worse, l) : ''].filter(Boolean).join(', ')}>
      <span className="nl-tl-box"><b>{flagDate(d.at, l)}{sameDay && precisionOf(d.at) === 'hour' ? ` ${d.at.slice(11)}` : ''}</b>{sub && <small>{sub}</small>}</span>
      {worse > 0 && (active ? <i className="nl-tl-fold" /> : <i className="nl-tl-badge">{worse}</i>)}
    </button>
  )
}

interface Props { series: SeriesState; active: number; cols: number[]; template: string; aligned: boolean; scale: Scale; worse: number[]; onSelect: (id: string) => void }

export function Timeline(p: Props) { return p.aligned ? <Aligned {...p} /> : <Axis {...p} /> }

const sameDayAs = (xs: Dated[], d: Dated) => xs.some((x) => x !== d && x.at.slice(0, 10) === d.at.slice(0, 10))

function Aligned({ series, active, cols, template, worse, onSelect }: Props) {
  const { l } = useT()
  return (
    <div className="nl-tl nl-tl-aligned" style={{ gridTemplateColumns: template }}>
      {series.onset && <span className="nl-tl-onset" style={{ gridColumn: 2 }} title={longDate(series.onset.at, l)}><i>{evo('axis.onset', l)}</i></span>}
      {cols.map((i, k) => (
        <div key={series.exams[i].id} className={`nl-tl-stop${i === active ? ' is-active' : ''}`} style={{ gridColumn: k + 2 }}>
          <Flag d={series.exams[i]} onset={series.onset?.at} active={i === active} worse={worse[i]} sameDay={sameDayAs(series.exams, series.exams[i])} onSelect={() => onSelect(series.exams[i].id)} />
        </div>
      ))}
    </div>
  )
}

function ticks(scale: Scale, from: number, to: number, l: 'es' | 'en'): { t: number; label: string }[] {
  const out: { t: number; label: string }[] = []
  const d = new Date(from)
  let t = scale === 'hour' ? Math.floor(from / (3 * H)) * 3 * H : scale === 'day' ? Math.floor(from / D) * D : scale === 'month' ? Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) : Date.UTC(d.getUTCFullYear(), 0, 1)
  for (let i = 0; t <= to && i < 80; i++) {
    const x = new Date(t)
    const label = scale === 'hour' ? (x.getUTCHours() ? `${x.getUTCHours()} h` : `${x.getUTCDate()} ${monthShort(x.getUTCMonth(), l)}`) : scale === 'day' ? String(x.getUTCDate()) : scale === 'month' ? monthShort(x.getUTCMonth(), l) : String(x.getUTCFullYear())
    if (t >= from) out.push({ t, label })
    t = scale === 'hour' ? t + 3 * H : scale === 'day' ? t + D : scale === 'month' ? Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 1) : Date.UTC(x.getUTCFullYear() + 1, 0, 1)
  }
  return out
}

const FLAG_W = 66
function Axis({ series, active, scale, worse, onSelect }: Props) {
  const { l } = useT()
  const ref = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(366)
  const [pan, setPan] = useState(0)
  const drag = useRef<{ x: number; pan: number; moved: boolean } | null>(null)
  useEffect(() => { const el = ref.current; if (!el) return; const set = () => setW(el.clientWidth); set(); if (typeof ResizeObserver === 'undefined') return; const ro = new ResizeObserver(set); ro.observe(el); return () => ro.disconnect() }, [])
  const act = series.exams[active]
  useEffect(() => setPan(0), [act.id, scale])
  const z = ZOOM[scale]
  // The previous date stays in view: the active one sits right of the centre when it has a past.
  const anchor = active > 0 || series.onset ? 0.55 : 0.4
  const x = (m: Moment | number) => ((typeof m === 'number' ? m : startOf(m)) - startOf(act.at)) * z + w * anchor + pan
  const inv = (px: number) => (px - pan - w * anchor) / z + startOf(act.at)
  const pos = series.exams.map((d) => x(d.at))
  const inside = (px: number) => px > 8 && px < w - 8
  // Flags that would overlap the active one leave the front row to it; two others that overlap keep only the later one (the axis still shows its square).
  const crowded = pos.some((q, i) => i !== active && inside(q) && Math.abs(q - pos[active]) < FLAG_W * 1.7)
  const left = Math.min(Math.max(pos[active], FLAG_W / 2), w - FLAG_W / 2)
  const shown = series.exams.map((_, i) => i === active || (inside(pos[i]) && !series.exams.some((_, j) => j > i && j !== active && inside(pos[j]) && pos[j] - pos[i] < FLAG_W)))
  const before = [...pos.keys()].reverse().find((i) => i < active && !(inside(pos[i]) && shown[i]))
  const after = [...pos.keys()].find((i) => i > active && !(inside(pos[i]) && shown[i]))
  const ox = series.onset ? x(series.onset.at) : -1
  return (
    <div className={`nl-tl nl-tl-axis${crowded ? '' : ' is-flat'}`} ref={ref}
      onPointerDown={(e) => { drag.current = { x: e.clientX, pan, moved: false } }}
      onPointerMove={(e) => { const g = drag.current; if (!g || !e.buttons) return; const dx = e.clientX - g.x; if (Math.abs(dx) > 6) g.moved = true; if (g.moved) setPan(g.pan + dx) }}
      onPointerUp={() => { const g = drag.current; if (g?.moved) window.setTimeout(() => { drag.current = null }, 0); else drag.current = null }}
      onClickCapture={(e) => { if (drag.current?.moved) { e.stopPropagation(); e.preventDefault() } }}>
      <div className="nl-tl-line" />
      {ticks(scale, inv(0), inv(w), l).map((t) => <span key={t.t} className="nl-tl-tick" style={{ left: x(t.t) }}>{t.label}</span>)}
      {inside(ox) && <span className="nl-tl-onset" style={{ left: ox }}><i>{evo('axis.onset', l)}</i></span>}
      {series.exams.map((d, i) => inside(pos[i]) && <i key={d.id} className={`nl-tl-dot${i === active ? ' is-active' : ''}`} style={{ left: pos[i] }} />)}
      {series.exams.map((d, i) => shown[i] && (i === active || inside(pos[i])) && (
        <div key={d.id} className={`nl-tl-pin${i === active && crowded ? ' is-high' : ''}`} style={{ left: i === active ? left : Math.min(Math.max(pos[i], FLAG_W / 2), w - FLAG_W / 2) }}>
          <Flag d={d} onset={series.onset?.at} active={i === active} outlined={i === active - 1} worse={worse[i]} sameDay={sameDayAs(series.exams, d)} onSelect={() => onSelect(d.id)} />
        </div>
      ))}
      {before !== undefined && <button type="button" className="nl-tl-edge is-prev" aria-label={evo('axis.prev', l, { d: headDate(series.exams[before].at, l).join(' ') })} onClick={() => onSelect(series.exams[before].id)}><ChevronLeft size={18} aria-hidden="true" /></button>}
      {after !== undefined && <button type="button" className="nl-tl-edge is-next" aria-label={evo('axis.next', l, { d: headDate(series.exams[after].at, l).join(' ') })} onClick={() => onSelect(series.exams[after].id)}><ChevronRight size={18} aria-hidden="true" /></button>}
    </div>
  )
}
