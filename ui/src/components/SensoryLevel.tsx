import { X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { lookupLeaf, MODALITIES, MODALITY_LABELS, SEGMENTS } from '../catalog/catalog'
import { useApp } from '../app/ctx'
import { ux, type UxKey } from '../i18n/ux'
import { LeafControl } from './FieldRow'

type Target = 'R' | 'L' | 'both'
const REGIONS = ['C', 'T', 'L', 'S'] as const
const LEVELS = SEGMENTS.filter((s) => s !== 'C1')
/** Schematic front view: approximate top of each dermatome band on the trunk / legs (viewBox 0 0 120 260). */
const Y: Record<string, number> = {
  C2: 30, C3: 42, C4: 47, C5: 50, C6: 52, C7: 54, C8: 56, T1: 58, T2: 62, T3: 70, T4: 78, T5: 86, T6: 94, T7: 102, T8: 110,
  T9: 118, T10: 126, T11: 132, T12: 138, L1: 144, L2: 160, L3: 180, L4: 205, L5: 225, S1: 240, S2: 244, S3: 248, S4: 252, S5: 256,
}
const lp = (m: string, s: 'L' | 'R') => `/sensory/level/${m}/${s}`
const CONV = '/sensory/level_convention'

function Figure({ levels, firstAbnormal, l }: { levels: Partial<Record<'L' | 'R', string>>; firstAbnormal: boolean; l: 'es' | 'en' }) {
  const startY = (lv?: string) => {
    if (!lv) return null
    const i = LEVELS.indexOf(lv as (typeof LEVELS)[number])
    const at = firstAbnormal ? lv : LEVELS[Math.min(i + 1, LEVELS.length - 1)]
    return Y[at] ?? null
  }
  const yr = startY(levels.R), yl = startY(levels.L)
  const body = 'M60 6a16 16 0 1 1 0 32a16 16 0 1 1 0-32Z M52 37h16v10H52Z M34 46h52l-4 94H38Z M34 48l-10 4-12 88 8 2 12-62Z M86 48l10 4 12 88-8 2-12-62Z M38 140h21l-3 110H42Z M61 140h21l-4 110H64Z'
  return (
    <svg className="nl-level-fig" viewBox="0 0 120 268" role="img" aria-label={ux('level.figure', l)}>
      <defs><clipPath id="nl-body-clip"><path d={body} /></clipPath></defs>
      <path d={body} className="nl-level-body" />
      <g clipPath="url(#nl-body-clip)">
        {yr !== null && <rect x="0" y={yr} width="60" height={268 - yr} className="nl-level-shade" />}
        {yl !== null && <rect x="60" y={yl} width="60" height={268 - yl} className="nl-level-shade" />}
      </g>
      {yr !== null && <line x1="4" x2="60" y1={yr} y2={yr} className="nl-level-line" />}
      {yl !== null && <line x1="60" x2="116" y1={yl} y2={yl} className="nl-level-line" />}
      {/* Front view: the patient's right is on the viewer's left. */}
      <text x="22" y="265" className="nl-level-side">{ux('side.R', l)}</text>
      <text x="92" y="265" className="nl-level-side">{ux('side.L', l)}</text>
    </svg>
  )
}

/** Visual sensory-level picker: modalities + side + dermatome grid, with a schematic of the area below. */
export function SensoryLevel() {
  const { state, dispatch, l } = useApp()
  const get = (p: string) => state.entries[p]?.v as string | undefined
  const recorded = MODALITIES.filter((m) => get(lp(m, 'R')) || get(lp(m, 'L')))
  const [mods, setMods] = useState<string[]>(recorded.length ? recorded : ['pain_temp'])
  const initialTarget: Target = (() => {
    const m = recorded[0]; if (!m) return 'both'
    const r = get(lp(m, 'R')), li = get(lp(m, 'L'))
    return r && li ? (r === li ? 'both' : 'R') : r ? 'R' : 'L'
  })()
  const [target, setTarget] = useState<Target>(initialTarget)
  const sides: ('L' | 'R')[] = target === 'both' ? ['R', 'L'] : [target]
  const firstAbnormal = get(CONV) === 'first_abnormal'

  const current = useMemo(() => {
    const vals = new Set(mods.flatMap((m) => sides.map((s) => get(lp(m, s)) ?? '')))
    return vals.size === 1 ? [...vals][0] || undefined : undefined
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mods, target, state.entries])
  const figLevels = useMemo(() => {
    const pick = (s: 'L' | 'R') => (mods.map((m) => get(lp(m, s))).find(Boolean) ?? MODALITIES.map((m) => get(lp(m, s))).find(Boolean))
    return { R: pick('R'), L: pick('L') }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mods, state.entries])

  const choose = (lv: string) => {
    const clear = current === lv
    for (const m of mods) for (const s of sides) dispatch(clear ? { type: 'clear', ptr: lp(m, s) } : { type: 'set', ptr: lp(m, s), v: lv })
  }
  const clearAll = () => { for (const m of mods) for (const s of sides) dispatch({ type: 'clear', ptr: lp(m, s) }) }
  const toggleMod = (m: string) => setMods((xs) => (xs.includes(m) ? (xs.length > 1 ? xs.filter((x) => x !== m) : xs) : [...xs, m]))
  const conv = lookupLeaf(CONV)?.ref.field
  const any = MODALITIES.some((m) => get(lp(m, 'R')) || get(lp(m, 'L')))

  return (
    <div className="nl-group nl-level" data-picker="sensory-level">
      <h4 className="nl-group-title">{ux('level.title', l)}</h4>
      <div className="nl-level-controls">
        <div className="nl-chips" role="group" aria-label={ux('level.modalities', l)}>
          {MODALITIES.map((m) => (
            <button key={m} type="button" aria-pressed={mods.includes(m)} className={`nl-chip${mods.includes(m) ? ' is-on' : ''}`} onClick={() => toggleMod(m)}>{MODALITY_LABELS[m][l]}</button>
          ))}
        </div>
        <SidePicker value={target} onChange={setTarget} />
      </div>
      <div className="nl-level-body-wrap">
        <Figure levels={figLevels} firstAbnormal={firstAbnormal} l={l} />
        <div className="nl-level-grid">
          {REGIONS.map((r) => (
            <div key={r} className="nl-level-region">
              <span className="nl-level-region-title">{ux(`level.region.${r}` as UxKey, l)}</span>
              <div className="nl-level-btns" role="radiogroup" aria-label={ux(`level.region.${r}` as UxKey, l)}>
                {LEVELS.filter((s) => s.startsWith(r)).map((s) => (
                  <button key={s} type="button" role="radio" aria-checked={current === s} className={`nl-seg-btn nl-level-btn${current === s ? ' is-on nl-fill-mild' : ''}`} onClick={() => choose(s)}>{s}</button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      <p className="nl-muted nl-small">{ux(firstAbnormal ? 'level.helpFirst' : 'level.help', l)}</p>
      {any && conv && <div className="nl-level-conv"><span className="nl-small">{conv.label[l]}</span><LeafControl fl={conv} ptr={CONV} /></div>}
      {any && <button type="button" className="nl-btn nl-btn-tertiary" onClick={clearAll}><X size={16} aria-hidden="true" />{ux('level.clear', l)}</button>}
    </div>
  )
}

/** D · I · Bilateral, one tap. */
export function SidePicker({ value, onChange, options }: { value: Target; onChange: (t: Target) => void; options?: Target[] }) {
  const { l } = useApp()
  const opts: Target[] = options ?? ['R', 'L', 'both']
  return (
    <div className="nl-sidepick" role="radiogroup" aria-label={ux('side.label', l)}>
      {opts.map((o) => (
        <button key={o} type="button" role="radio" aria-checked={value === o} className={`nl-chip nl-sidepick-btn${value === o ? ' is-on' : ''}`} onClick={() => onChange(o)}>
          {ux(o === 'both' ? 'side.both' : (`side.${o}` as UxKey), l)}
        </button>
      ))}
    </div>
  )
}
