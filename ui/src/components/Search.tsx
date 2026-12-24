import { Search as SearchIcon, Sparkles, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { Preset } from '../catalog/types'
import { useApp } from '../app/ctx'
import { ux, type UxKey } from '../i18n/ux'
import { builderPatches, GRADES, zonesOf, type Builder } from '../catalog/builders'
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
                <span className="nl-search-hit-label">{(h.kind === 'syndrome' || h.kind === 'builder') && <Sparkles size={16} aria-hidden="true" />}{hitLabel(h, l)}</span>
                <span className="nl-search-hit-path nl-small nl-muted">{h.kind === 'builder' ? ux(`search.kind.${h.builder.kind}` as UxKey, l) : h.kind === 'syndrome' ? ux('search.kind.syndrome', l) : h.kind === 'section' ? ux('search.kind.section', l) : hitPath(h, l)}</span>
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

/** «Debilidad»: where, on which side and how much. The button waits for the three answers; what the word already says comes filled in. */
export function BuilderBody({ builder: b, initialSide, onApply }: { builder: Builder; initialSide?: PresetSide; onApply: (patches: { ptr: string; v: string }[]) => void }) {
  const { l } = useApp()
  const [zones, setZones] = useState<string[]>(b.zones ?? [])
  const [side, setSide] = useState<PresetSide | undefined>(b.side ?? initialSide)
  const [grade, setGrade] = useState<string | undefined>(b.grade)
  const all = zonesOf(b.kind)
  const patches = builderPatches(b, { zones, side, grade })
  const toggle = (ids: string[]) => setZones((z) => (ids.every((x) => z.includes(x)) ? z.filter((x) => !ids.includes(x)) : [...new Set([...z, ...ids])]))
  const chip = (key: string, on: boolean, label: string, click: () => void, radio = false) => (
    <button key={key} type="button" className={`nl-chip nl-builder-chip${on ? ' is-on' : ''}`} data-choice={key} {...(radio ? { role: 'radio', 'aria-checked': on } : { 'aria-pressed': on })} onClick={click}>{label}</button>)
  return (
    <div className="nl-syndrome" data-builder={b.id}>
      <span className="nl-field-label">{ux('builder.where', l)}</span>
      {(['arm', 'leg'] as const).map((limb) => {
        const mine = all.filter((z) => z.limb === limb), ids = mine.map((z) => z.id)
        return (
          <div key={limb} className="nl-builder-limb" role="group" aria-label={ux(`builder.${limb}`, l)}>
            {chip(limb, ids.every((x) => zones.includes(x)), ux(`builder.${limb}`, l), () => toggle(ids))}
            {mine.map((z) => chip(z.id, zones.includes(z.id), z.label[l], () => toggle([z.id])))}
          </div>)
      })}
      <span className="nl-field-label">{ux('syndrome.side', l)}</span>
      <div className="nl-builder-limb" role="radiogroup" aria-label={ux('syndrome.side', l)}>
        {(['R', 'L', 'both'] as const).map((s) => chip(`side-${s}`, side === s, ux(`side.${s}` as UxKey, l), () => setSide(s), true))}
      </div>
      <span className="nl-field-label">{ux(b.kind === 'strength' ? 'builder.grade' : 'builder.reflex', l)}</span>
      <div className="nl-builder-limb" role="radiogroup" aria-label={ux(b.kind === 'strength' ? 'builder.grade' : 'builder.reflex', l)}>
        {GRADES[b.kind].map((g) => chip(`grade-${g.v}`, grade === g.v, g.label[l], () => setGrade(g.v), true))}
      </div>
      {patches.length > 0 && <>
        <h3 className="nl-group-title">{ux('syndrome.items', l)}</h3>
        <ul className="nl-syndrome-items">{syndromePhrases(patches, l).map((x) => <li key={x}>{x}</li>)}</ul>
      </>}
      <p className="nl-small nl-muted">{ux(patches.length ? 'syndrome.note' : 'builder.missing', l)}</p>
      <button type="button" className="nl-btn nl-btn-primary nl-block" disabled={!patches.length} onClick={() => onApply(patches)}>{ux('syndrome.apply', l)}</button>
    </div>
  )
}
