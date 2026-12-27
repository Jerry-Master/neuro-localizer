// Course of the patient: onset, timeline and one table (signs × dates). Faithful to the approved proposal (UI-F-14).
import { Mic, Plus } from 'lucide-react'
import { Fragment, useMemo, useState } from 'react'
import { useT } from '../../app/ctx'
import { evo, evoN, type EvoKey } from '../../i18n/evo'
import { countWorse, isChanged, type Cell, type Row } from '../../model/evolution-rows'
import { headDate, longDate, shortDate, sinceLabel } from '../../model/moment'
import { activeIndex, type SeriesState } from '../../model/series'
import { Sheet } from '../Sheet'
import { SCALES, Timeline, type Scale } from './Timeline'

const MAX_COLS = 4
/** «Cambios del |12 jun| respecto…» → the piece between bars in bold. */
export const Bold = ({ text }: { text: string }) => <>{text.split('|').map((x, i) => (i % 2 ? <b key={i}>{x}</b> : <Fragment key={i}>{x}</Fragment>))}</>

/** The doctor's own choice between «Solo cambios» and «Todo», kept like the theme (nl-theme). */
const MODE = 'nl-evo-mode'
const savedOnly = () => { try { return localStorage.getItem(MODE) !== 'all' } catch { return true } }

/** Directions with a symbol in their label (triangle down, triangle up, square). */
const TAGGED: string[] = ['worse', 'better', 'expected']

export function EvolutionView({ series, rows, scale, picked, onScale, desktop, onSelect, onOnset, onEditDate, onAddChange, onDictate, onCell }: {
  series: SeriesState; rows: Row[]; scale: Scale; /** the doctor chose the scale for this date */ picked: boolean; onScale: (s: Scale) => void; desktop: boolean; onSelect: (id: string) => void; onOnset: () => void; onEditDate: (id: string) => void; onAddChange: () => void; onDictate: () => void; onCell: (ptr: string) => void
}) {
  const { l } = useT()
  const i = activeIndex(series), act = series.exams[i], prev = series.exams[i - 1]
  const [onlyPref, setPref] = useState(savedOnly)
  const setOnly = (v: boolean) => { setPref(v); setTourAll(false); try { localStorage.setItem(MODE, v ? 'only' : 'all') } catch { /* private mode */ } }
  const [why, setWhy] = useState<string | null>(null)
  // The tutorial shows «Todo» (a new date copies the last one, so «Solo cambios» would start empty) without saving it;
  // read on every render, so leaving the tutorial brings back the doctor's choice.
  const touring = document.documentElement.classList.contains('nl-tut-on')
  const [tourAll, setTourAll] = useState(true)   // until the doctor picks a view during the tutorial
  const only = !(touring && tourAll) && onlyPref && !!prev
  const n = series.exams.length
  // Columns: the active date and the ones before it; on wide screens also later ones while they fit.
  const cols = useMemo(() => {
    const size = desktop ? MAX_COLS : 2
    const end = desktop ? Math.min(n - 1, Math.max(i, size - 1)) : i
    const start = Math.max(0, end - size + 1)
    return Array.from({ length: end - start + 1 }, (_, k) => start + k)
  }, [desktop, i, n])
  const template = desktop ? `282px ${cols.map((c) => (c === i ? 'minmax(0,1.5fr)' : c === cols[0] ? 'minmax(0,1fr)' : 'minmax(0,1.24fr)')).join(' ')}` : `minmax(0,1.36fr) ${cols.map(() => 'minmax(0,1fr)').join(' ')}`
  const changed = rows.filter((r) => isChanged(r, i))
  const visible = only ? changed : rows
  const rest = rows.length - changed.length
  const legend: [string, EvoKey][] = [['or', 'lg.worse'], ['bl', 'lg.better'], ['bk', 'lg.expected'], ['eq', 'lg.same'], ['un', 'lg.under']]
  let sec = ''
  return (
    <div className="nl-evo" data-evolution>
      <section className="nl-evo-card nl-evo-onset" aria-labelledby="evo-onset">
        <div><h2 id="evo-onset" className="nl-evo-lbl">{evo('onset', l)}</h2><strong>{series.onset ? longDate(series.onset.at, l) : evo('onset.none', l)}</strong><p>{evo(series.onset ? `onset.${series.onset.kind}` : 'onset.hint', l)}</p></div>
        <button type="button" className="nl-evo-act" onClick={onOnset} aria-label={`${evo(series.onset ? 'change' : 'add', l)}: ${evo('onset', l)}`}>{evo(series.onset ? 'change' : 'add', l)}</button>
      </section>
      <section className="nl-evo-card" aria-labelledby="evo-line">
        <div className="nl-evo-head">
          <h2 id="evo-line" className="nl-evo-lbl">{evo('res.title', l)}</h2>
          <div className="nl-evo-seg" role="radiogroup" aria-label={evo('scale', l)}>
            {SCALES.map((s) => <button key={s} type="button" role="radio" aria-checked={scale === s} data-scale={s} className={`nl-evo-cut${scale === s ? ' is-dark' : ''}`} onClick={() => { if (s !== scale) onScale(s) }}>{evo(`scale.${s}`, l)}</button>)}
          </div>
        </div>
        <Timeline series={series} active={i} cols={cols} template={template} aligned={desktop && n <= MAX_COLS && !picked} scale={scale} worse={series.exams.map((_, k) => countWorse(rows, k))} onSelect={onSelect} />
      </section>
      <section className="nl-evo-card" aria-labelledby="evo-exam">
        <div className="nl-evo-head nl-evo-exam">
          <div><h2 id="evo-exam" className="nl-evo-lbl">{evo('exam', l)}</h2>
            <p><Bold text={!prev ? evo('sub.one', l, { a: shortDate(act.at, l) }) : only ? evo('sub.changes', l, { a: shortDate(act.at, l), b: shortDate(prev.at, l) }) : evo('sub.all', l, { a: shortDate(act.at, l) })} /></p></div>
          {prev && <div className="nl-evo-seg" role="radiogroup" aria-label={evo('exam', l)}>
            <button type="button" role="radio" aria-checked={only} data-evo="only" className={`nl-evo-cut${only ? ' is-dark' : ''}`} onClick={() => setOnly(true)}>{evo('only', l)}<em>{changed.length}</em></button>
            <button type="button" role="radio" aria-checked={!only} data-evo="all" className={`nl-evo-cut${only ? '' : ' is-dark'}`} onClick={() => setOnly(false)}>{evo('all', l)}<em>{rows.length}</em></button>
          </div>}
        </div>
        {prev && <ul className="nl-evo-legend">{legend.map(([c, k]) => <li key={c}><i className={`nl-evo-k-${c}`} aria-hidden="true">{c === 'eq' ? '=' : ''}</i>{evo(k, l)}</li>)}</ul>}
        <div className="nl-evo-table" role="table" aria-label={evo('exam', l)}>
          <div className="nl-evo-tr nl-evo-th" role="row" style={{ gridTemplateColumns: template }}>
            <span role="columnheader" className="nl-evo-lbl">{evo('sign', l)}</span>
            {cols.map((c) => { const d = series.exams[c], h = headDate(d.at, l), since = series.onset ? sinceLabel(series.onset.at, d.at, l) : ''; return (
              <div key={d.id} role="columnheader" className={c === i ? 'is-active' : ''}>
                <button type="button" data-col={d.at} aria-label={c === i ? `${evo('edit.title', l)}: ${longDate(d.at, l)}` : longDate(d.at, l)} onClick={() => (c === i ? onEditDate(d.id) : onSelect(d.id))}><b>{h[0]}</b><span>{h[1]}</span>{since && <em>{since}</em>}</button>
              </div>) })}
          </div>
          {visible.map((r) => {
            const head = !only && r.sectionTitle !== sec ? (sec = r.sectionTitle) : ''
            const dir = r.cells[i].dir
            return (
              <Fragment key={r.id}>
                {head && <div role="row" className="nl-evo-sec"><span role="rowheader" className="nl-evo-lbl">{head}</span></div>}
                <div role="row" className={`nl-evo-tr nl-evo-row is-${dir ?? 'same'}`} data-row={r.id} data-dir={dir} style={{ gridTemplateColumns: template }}>
                  <div role="rowheader" className="nl-evo-sign"><span>{r.label}</span>
                    {r.chips.filter((c) => c.index === i).map((c) => <button key={c.code} type="button" data-chip={c.code} className={`nl-evo-chip${c.expected ? ' is-expected' : ''}`} onClick={() => setWhy(c.code)}>{evo(`chip.${c.code}` as EvoKey, l)} ›</button>)}
                  </div>
                  {cols.map((c) => <div key={c} role="cell" className={c === i ? 'is-active' : ''}>
                    {c === i ? <button type="button" className="nl-evo-cell" onClick={() => onCell(r.ptrs[0])} aria-label={`${r.label}: ${cellAria(r.cells[c], l, c > 0)}. ${evo('change', l)}`}><CellBody c={r.cells[c]} first={c === 0} l={l} unchanged={c > 0 && !r.cells[c].dir} /></button>
                      : <div className="nl-evo-cell"><CellBody c={r.cells[c]} first={c === 0} l={l} unchanged={c > 0 && !r.cells[c].dir} /></div>}
                  </div>)}
                </div>
              </Fragment>)
          })}
        </div>
        {!visible.length && <p className="nl-evo-empty">{evo(rows.length ? 'none.changes' : 'none.all', l)}</p>}
        {only && rest > 0 && <button type="button" className="nl-evo-rest" onClick={() => setOnly(false)}><span>{evoN('rest', rest, l)}</span><b className="nl-evo-act">{evo('see', l)}</b></button>}
        <div className="nl-evo-adds">
          <button type="button" className="nl-evo-add nl-evo-cut" data-evo="change" onClick={onAddChange}><Plus size={18} aria-hidden="true" />{evo('addChange', l)}</button>
          <button type="button" className="nl-evo-add nl-evo-cut" data-evo="dictate" onClick={onDictate}><Mic size={18} aria-hidden="true" />{evo('dictate', l)}</button>
        </div>
        {n > 1 && <p className="nl-evo-single" data-evo="single">{evo('single', l)}</p>}
      </section>
      {why && <Sheet title={evo(`chip.${why}` as EvoKey, l)} onClose={() => setWhy(null)} variant="dialog"><p>{evo(`why.${why}` as EvoKey, l)}</p><p className="nl-small nl-muted">{evo('why.note', l)}</p></Sheet>}
    </div>
  )
}

const note = (c: Cell, l: 'es' | 'en') => (c.dir === 'first' ? evo('first.note', l) : c.from ? evo('from', l, { v: c.from }) : '')
const cellAria = (c: Cell, l: 'es' | 'en', later: boolean) => [c.text, c.dir ? evo(c.dir, l) : later && !c.empty && evo('same', l), c.dir && note(c, l), c.isDefault && evo('default', l)].filter(Boolean).join(', ')
function CellBody({ c, first, unchanged, l }: { c: Cell; first: boolean; unchanged: boolean; l: 'es' | 'en' }) {
  return (
    <>
      <span className={`nl-evo-v is-${c.empty ? 'empty' : c.dir ?? (first ? 'base' : 'same')}`}><b className={first && c.abnormal ? 'is-under' : ''}>{c.empty ? '—' : c.text}</b>
        {c.dir ? <small><strong>{evo(c.dir, l)}</strong>{note(c, l) && (TAGGED.includes(c.dir) ? <> <span className="nl-evo-from">{note(c, l)}</span></> : ` · ${note(c, l)}`)}</small> : c.empty ? <small>{evo('unexplored', l)}</small> : c.isDefault ? <small>{evo('default', l)}</small> : null}</span>
      {unchanged && !c.empty && <i className="nl-evo-eq" role="img" aria-label={evo('same', l)} title={evo('same', l)}>=</i>}
    </>
  )
}
