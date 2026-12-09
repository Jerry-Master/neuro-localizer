import { Search as SearchIcon, Sparkles, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { Preset } from '../catalog/types'
import { useApp } from '../app/ctx'
import { ux } from '../i18n/ux'
import { syndromePhrases } from '../model/syndrome-phrases'
import { presetPatches, presetSides, type PresetSide } from '../model/presets'
import { hitLabel, hitPath, search, type Hit } from '../model/search'
import { SidePicker } from './SensoryLevel'

/** One field over every item, group, section and one-word pattern. Picking an item opens its section at that row. */
export function SearchBox({ onPick }: { onPick: (h: Hit) => void }) {
  const { l } = useApp()
  const [q, setQ] = useState('')
  const hits = useMemo(() => search(q), [q])
  const pick = (h: Hit) => { setQ(''); onPick(h) }
  return (
    <div className="nl-search" role="search">
      <label className="nl-search-field">
        <SearchIcon size={20} aria-hidden="true" />
        <span className="nl-sr">{ux('search.label', l)}</span>
        <input type="search" className="nl-search-input" value={q} placeholder={ux('search.placeholder', l)} autoComplete="off" enterKeyHint="search"
          aria-controls="nl-search-results" aria-expanded={hits.length > 0}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && hits[0]) pick(hits[0]); if (e.key === 'Escape') setQ('') }} />
        {q && <button type="button" className="nl-icon-btn" aria-label={ux('search.clear', l)} onClick={() => setQ('')}><X size={20} aria-hidden="true" /></button>}
      </label>
      {q.trim().length >= 2 && (
        <ul id="nl-search-results" className="nl-search-results" role="listbox" aria-label={ux('search.results', l)}>
          {hits.length === 0 && <li className="nl-search-empty nl-muted">{ux('search.none', l)}</li>}
          {hits.map((h, i) => (
            <li key={i} role="none">
              <button type="button" role="option" aria-selected={false} className={`nl-search-hit is-${h.kind}`} onClick={() => pick(h)}>
                <span className="nl-search-hit-label">{h.kind === 'syndrome' && <Sparkles size={16} aria-hidden="true" />}{hitLabel(h, l)}</span>
                <span className="nl-search-hit-path nl-small nl-muted">{h.kind === 'syndrome' ? ux('search.kind.syndrome', l) : h.kind === 'section' ? ux('search.kind.section', l) : hitPath(h, l)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** «Patrón»: what a one-word pattern will propose, with the side. Applied «Sin confirmar» (same flow as dictation). */
export function SyndromeBody({ preset, onApply, initialSide }: { preset: Preset; onApply: (side: PresetSide) => void; initialSide?: PresetSide }) {
  const { l } = useApp()
  const opts = presetSides(preset)
  // A side typed in the search («hemiparesia derecha») preselects it.
  const defaultSide: PresetSide = initialSide && opts.includes(initialSide) ? initialSide : (preset.id === 'neglect' || preset.id === 'q_neglect') ? 'L' : 'R'
  const [side, setSide] = useState<PresetSide>(defaultSide)
  const patches = presetPatches(preset, side)
  return (
    <div className="nl-syndrome">
      {preset.help && <p>{preset.help[l]}</p>}
      {opts.length > 0 && (
        <div className="nl-syndrome-side">
          <span className="nl-field-label">{ux(preset.id === 'neglect' || preset.id === 'q_neglect' ? 'syndrome.sideIgnored' : preset.id === 'hemiparesis' ? 'syndrome.sideDeficit' : 'syndrome.side', l)}</span>
          <SidePicker value={side} onChange={setSide} options={opts} />
        </div>
      )}
      <h3 className="nl-group-title">{ux('syndrome.items', l)}</h3>
      <ul className="nl-syndrome-items">{syndromePhrases(patches, l).map((x) => <li key={x}>{x}</li>)}</ul>
      <p className="nl-small nl-muted">{ux('syndrome.note', l)}</p>
      <button type="button" className="nl-btn nl-btn-primary nl-block" onClick={() => onApply(side)}>{ux('syndrome.apply', l)}</button>
    </div>
  )
}
