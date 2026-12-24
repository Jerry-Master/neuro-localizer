import { Check, ChevronLeft, ChevronRight, CircleDashed } from 'lucide-react'
import { useMemo } from 'react'
import { SECTIONS } from '../catalog/catalog'
import { isNoteGroup } from '../catalog/notes'
import { ux } from '../i18n/ux'
import { useApp } from '../app/ctx'
import { sectionSummary } from '../model/defaults'
import { shortcutPatches } from '../model/store'
import { sectionStats } from './Section'

/** Cota: the nine sections as a 3×3 grid. Each tile = progress bar + altered findings + one-tap «rest normal». */
export function SectionGrid({ onOpen }: { onOpen: (id: string) => void }) {
  const { state, dispatch, openMore, l } = useApp()
  const tiles = useMemo(() => SECTIONS.map((sec, i) => {
    const st = sectionStats(sec, state.entries, openMore)
    const sum = sectionSummary(sec, state.entries, l)
    const alts = sum.phrases
    // Nothing there counts to localize: offering «rest normal» would only fill fields for nothing.
    const noteOnly = sec.groups.every((g) => isNoteGroup(g.id))
    const fresh = noteOnly ? [] : shortcutPatches(sec.id, openMore, sec.id === 'motor').filter((p) => !state.entries[p.ptr])
    const a = Math.min(alts.length, st.total)
    const def = sum.byDefault / Math.max(sum.byDefault + sum.confirmed, 1)   // share of the normals nobody has confirmed
    return { sec, sum, def, n: i + 1, noteOnly, st, alts, a, fresh, total: Math.max(st.total, st.done, 1) }
  }), [state.entries, openMore, l])
  return (
    <div className="nl-grid3" role="list">
      {tiles.map(({ sec, sum, def, n, noteOnly, st, alts, a, fresh, total }) => (
        <div key={sec.id} role="listitem" className="nl-tile-wrap" style={{ display: 'flex' }}>
          <div className="nl-tile" role="button" tabIndex={0} data-section-tile={sec.id} onClick={() => onOpen(sec.id)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(sec.id) } }}>
            <div className="nl-tile-head"><span className="nl-tile-n">{n}</span><span className="nl-tile-name">{sec.title[l]}</span></div>
            <div className="nl-tile-bar" aria-hidden="true">
              <i className="a" style={{ flex: a }} /><i className="n" style={{ flex: Math.max(st.done - a, 0) * (1 - def) }} /><i className="d" style={{ flex: Math.max(st.done - a, 0) * def }} /><i className="u" style={{ flex: Math.max(total - st.done, 0) }} />
            </div>
            <div className="nl-tile-count">{alts.length > 0 && <span style={{ color: 'var(--nl-state-abnormal-fg)' }}>{alts.length}✗ · </span>}{st.done}/{st.total}</div>
            <div className="nl-tile-alts">
              {alts.slice(0, 4).map((p) => <div key={p} className="nl-tile-alt"><b aria-hidden="true">✗</b><span>{p}</span></div>)}
              {alts.length > 4 && <div className="nl-tile-alt">+{alts.length - 4}</div>}
            </div>
            <div className="nl-tile-foot">
              {/* phones have no «Resto normal» on the tile: the state is still said */}
              {fresh.length > 0 && sum.byDefault > 0 && <span className="nl-tile-default nl-only-phone"><CircleDashed size={16} aria-hidden="true" />{ux('tile.default', l)}</span>}
              {fresh.length > 0
                ? <button type="button" className="nl-btn" onClick={(e) => { e.stopPropagation(); dispatch({ type: 'shortcut', patches: fresh }) }}><Check size={16} aria-hidden="true" />{l === 'es' ? 'Resto normal' : 'Rest normal'}</button>
                : noteOnly ? <span className="nl-small nl-muted">{ux('tile.noteOnly', l)}</span>
                : sum.byDefault > 0 ? <span className="nl-tile-default"><CircleDashed size={16} aria-hidden="true" />{ux('tile.default', l)}</span>
                : st.done > 0 ? <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><Check size={18} aria-hidden="true" />{l === 'es' ? 'Completo' : 'Complete'}</span> : null}
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

export function MiniMap({ current, onOpen }: { current: string; onOpen: (id: string) => void }) {
  const { state, openMore, l } = useApp()
  return (
    <nav className="nl-minimap" aria-label={l === 'es' ? 'Apartados' : 'Sections'}>
      {SECTIONS.map((s, i) => {
        const has = sectionSummary(s, state.entries, l).status === 'abnormal'
        return <button key={s.id} type="button" title={s.title[l]} aria-current={s.id === current} className={has ? 'has-alt' : ''} onClick={() => onOpen(s.id)}>{i + 1}</button>
      })}
    </nav>
  )
}

/** Foot of an open section: the neighbours by name, so nobody has to go back up to the numbers (UI-F-10). */
export function SectionSteps({ current, onOpen }: { current: string; onOpen: (id: string) => void }) {
  const { l } = useApp()
  const i = SECTIONS.findIndex((s) => s.id === current), prev = SECTIONS[i - 1], next = SECTIONS[i + 1]
  return (
    <nav className="nl-steps" aria-label={ux('nav.sections', l)}>
      {prev ? <button type="button" data-step="prev" onClick={() => onOpen(prev.id)}><ChevronLeft size={20} aria-hidden="true" /><span>{prev.title[l]}</span></button> : <span />}
      {next && <button type="button" data-step="next" onClick={() => onOpen(next.id)}><span>{next.title[l]}</span><ChevronRight size={20} aria-hidden="true" /></button>}
    </nav>
  )
}
