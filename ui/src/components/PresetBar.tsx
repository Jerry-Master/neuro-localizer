import { useState } from 'react'
import type { Preset } from '../catalog/types'
import { useApp } from '../app/ctx'
import { activePreset, presetPatches, type PresetSide } from '../model/presets'
import { SidePicker } from './SensoryLevel'

/** VII quick patterns: proposed «Sin confirmar» for the chosen side (same flow as dictation and the search patterns). */
export function PresetBar({ presets }: { presets: Preset[] }) {
  const { state, dispatch, l } = useApp()
  const [side, setSide] = useState<PresetSide>('R')
  const active = activePreset(presets, side, state.entries)
  return (
    <div className="nl-presets" role="group" aria-label={l === 'es' ? 'Patrón rápido' : 'Quick pattern'}>
      <SidePicker value={side} onChange={setSide} />
      {presets.map((p) => (
        <button key={p.id} type="button" title={p.help?.[l]} aria-pressed={active?.id === p.id} className={`nl-chip${active?.id === p.id ? ' is-on' : ''}`}
          onClick={() => dispatch({ type: 'propose', patches: presetPatches(p, side), raw: p.label[l] })}>{p.label[l]}</button>
      ))}
    </div>
  )
}
