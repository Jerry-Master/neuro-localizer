import { ArrowLeftRight, Camera, Ellipsis, Mic, PencilLine, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { DTR, isSided, leafPtr, lookupLeaf } from '../catalog/catalog'
import { DTR_HELP, MRC_HELP, MRC_MODS, PLANTAR_HELP } from '../catalog/help'
import type { Field, Value } from '../catalog/types'
import { useApp, useT } from '../app/ctx'
import { entryState, optionLabel, rowState, valueState, valueText, type VisualState } from '../model/format'
import { parent, last } from '../model/pointer'
import type { Entry, Source } from '../model/types'
import { Segmented, type SegOption } from './Segmented'
import { StateBadge } from './StateBadge'

const SIDES = ['R', 'L'] as const

/** Visual state of a value, including the ROT reinforcement rule (0 and 1+ amber when reinforced). */
export function stateOf(fl: Field, ptr: string, v: Value | undefined, entries: Record<string, Entry>): Exclude<VisualState, 'unconfirmed'> {
  const st = valueState(fl, v)
  if (fl.control === 'dtr' && (v === '0' || v === '1+')) {
    const m = ptr.match(/^\/reflexes\/deep_tendon\/([^/]+)\/(L|R)$/)
    if (m && entries[`/reflexes/reinforced/${m[1]}/${m[2]}`]?.v === true) return 'mild'
  }
  return st
}
export function displayState(fl: Field, ptr: string, entries: Record<string, Entry>): VisualState {
  const e = entries[ptr]
  if (!e) return 'unexplored'
  if (!e.ok) return 'unconfirmed'
  return stateOf(fl, ptr, e.v, entries)
}

export function OriginChip({ src }: { src: Source }) {
  const { t } = useT()
  if (src === 'form') return null
  const Icon = src === 'voice' ? Mic : src === 'ocr' ? Camera : src === 'shortcut' ? Sparkles : PencilLine
  const label = src === 'voice' ? t('common.origin.voice') : src === 'ocr' ? t('common.origin.photo') : t('common.origin.shortcut')
  return <span className="nl-origin"><Icon size={14} aria-hidden="true" />{label}</span>
}

/** The control for one leaf (one side). */
export function LeafControl({ fl, ptr, compact }: { fl: Field; ptr: string; compact?: boolean }) {
  const { state, dispatch, l } = useApp()
  const { t } = useT()
  const e = state.entries[ptr]
  const v = e?.v
  const unconf = !!e && !e.ok
  const set = (nv: Value | undefined) => dispatch(nv === undefined || nv === '' ? { type: 'clear', ptr } : { type: 'set', ptr, v: nv })
  const label = fl.label[l]
  const opt = (o: string, help?: string): SegOption => ({ value: o, label: optionLabel(fl, o, l), state: stateOf(fl, ptr, o, state.entries), help })

  switch (fl.control) {
    case 'mrc': {
      const cur = v === undefined ? undefined : String(v)
      const base = cur?.[0]
      const mod = cur?.slice(1) as '' | '-' | '+' | undefined
      const bases: SegOption[] = ['0', '1', '2', '3', '4', '5'].map((b) => ({
        value: b, label: b, state: stateOf(fl, ptr, b === base && mod ? cur : b, state.entries), help: MRC_HELP[b === base && mod ? cur! : b]?.[l],
      }))
      return (
        <div className="nl-mrc">
          <Segmented label={label} options={bases} value={base} unconfirmed={unconf}
            onChange={(b) => set(b === undefined ? undefined : b)} />
          {base && MRC_MODS[base].length > 0 && (
            <div className="nl-mods" role="group" aria-label={t('finding.modifier')}>
              {MRC_MODS[base].map((m) => {
                const val = base + m, on = mod === m
                return (
                  <button key={m} type="button" aria-pressed={on} className={`nl-mod${on ? ` is-on nl-fill-${unconf ? 'unconfirmed' : stateOf(fl, ptr, val, state.entries)}` : ''}`}
                    title={MRC_HELP[val]?.[l]} aria-label={`MRC ${val}`} onClick={() => set(on ? base : val)}>{base}{m === '-' ? '−' : '+'}</button>
                )
              })}
            </div>
          )}
        </div>
      )
    }
    case 'dtr': {
      const m = ptr.match(/^\/reflexes\/deep_tendon\/([^/]+)\/(L|R)$/)
      const rptr = m ? `/reflexes/reinforced/${m[1]}/${m[2]}` : ''
      const reinforced = state.entries[rptr]?.v === true
      return (
        <div className="nl-dtr">
          <Segmented label={label} options={DTR.map((o) => ({ ...opt(o, DTR_HELP[o]?.[l]), label: o }))} value={v === undefined ? undefined : String(v)} unconfirmed={unconf} onChange={set} />
          {m && (v === '0' || v === '1+') && (
            <label className="nl-switch-inline">
              <input type="checkbox" checked={reinforced} onChange={(ev) => dispatch(ev.target.checked ? { type: 'set', ptr: rptr, v: true } : { type: 'clear', ptr: rptr })} />
              <span>{t('finding.reinforced')}</span>
            </label>
          )}
          {v === '4+' && !compact && <p className="nl-hint">{t('finding.clonusHint')}</p>}
        </div>
      )
    }
    case 'seg': {
      const help = ptr.includes('/plantar/') ? PLANTAR_HELP : undefined
      return <Segmented label={label} options={(fl.options ?? []).map((o) => opt(o, help?.[o]?.[l]))} value={v === undefined ? undefined : String(v)} unconfirmed={unconf} onChange={set} />
    }
    case 'bool':
      return <Segmented label={label} options={[opt('true'), opt('false')].map((o) => ({ ...o, state: stateOf(fl, ptr, o.value === 'true', state.entries) }))}
        value={v === undefined ? undefined : String(v)} unconfirmed={unconf} onChange={(x) => set(x === undefined ? undefined : x === 'true')} />
    case 'select':
    case 'segment':
      return (
        <select className={`nl-select${unconf ? ' is-unconfirmed' : ''}`} aria-label={label} value={v === undefined ? '' : String(v)} onChange={(ev) => set(ev.target.value || undefined)}>
          <option value="">{t('finding.state.unexplored')}</option>
          {(fl.options ?? []).map((o) => <option key={o} value={o}>{optionLabel(fl, o, l)}</option>)}
        </select>
      )
    case 'number':
      return (
        <span className="nl-num">
          <input className={`nl-input${unconf ? ' is-unconfirmed' : ''}`} type="number" inputMode="decimal" aria-label={label} min={fl.min} max={fl.max} step={fl.step ?? 1}
            value={v === undefined ? '' : String(v)} onChange={(ev) => set(ev.target.value === '' ? undefined : Number(ev.target.value))} />
          {fl.unit && <span className="nl-unit">{fl.unit[l]}</span>}
        </span>
      )
    case 'measure':
      return (
        <input className={`nl-input${unconf ? ' is-unconfirmed' : ''}`} type="text" inputMode="text" aria-label={label} placeholder="20/40 · 0,5"
          value={v === undefined ? '' : String(v)}
          onChange={(ev) => {
            const s = ev.target.value.trim().replace(',', '.')
            set(s === '' ? undefined : /^(0?\.\d+|1(\.0+)?|[0-2]\.\d+)$/.test(s) ? Number(s) : s)
          }} />
      )
    case 'multi': {
      const arr = Array.isArray(v) ? v : []
      return (
        <div className="nl-chips" role="group" aria-label={label}>
          {(fl.options ?? []).map((o) => {
            const on = arr.includes(o)
            return <button key={o} type="button" aria-pressed={on} className={`nl-chip${on ? ' is-on' : ''}`}
              onClick={() => { const n = on ? arr.filter((x) => x !== o) : [...arr, o]; set(n.length ? n : undefined) }}>{optionLabel(fl, o, l)}</button>
          })}
        </div>
      )
    }
    default:
      return null
  }
}

function sideValueText(fl: Field, ptr: string, entries: Record<string, Entry>, l: 'es' | 'en') {
  const e = entries[ptr]
  if (!e) return undefined
  return valueText(fl, e.v, l)
}

/** One finding: label + control(s) + state + origin. Paired fields show D above I. */
export function FieldRow({ fl }: { fl: Field }) {
  const { state, dispatch, l } = useApp()
  const { t } = useT()
  const [menu, setMenu] = useState(false)
  if (fl.control === 'hidden') return null
  if (fl.visibleIf && !fl.visibleIf((p) => state.entries[p]?.v)) return null
  if (fl.requires) {
    const ptr0 = isSided(fl) ? leafPtr(fl, 'R') : fl.ptr
    const sibling = `${parent(ptr0)}/${fl.requires}`
    const siblingL = isSided(fl) ? `${parent(leafPtr(fl, 'L'))}/${fl.requires}` : sibling
    if (!state.entries[sibling] && !state.entries[siblingL]) return null
  }
  const ptrs = isSided(fl) ? SIDES.map((s) => leafPtr(fl, s)) : [fl.ptr]
  const states = ptrs.map((p) => displayState(fl, p, state.entries))
  const agg = rowState(states)
  const srcs = [...new Set(ptrs.map((p) => state.entries[p]?.src).filter((s): s is Source => !!s && s !== 'form'))]
  const anyValue = ptrs.some((p) => state.entries[p])
  const dense = fl.control === 'mrc' || fl.control === 'dtr'

  // ROT asymmetry badge: both sides explored and ≥1 grade apart. Never red, never says which side is abnormal.
  let asym: { r: string; l: string } | null = null
  if (fl.control === 'dtr' && ptrs.length === 2) {
    const [r, li] = ptrs.map((p) => state.entries[p]?.v)
    if (r !== undefined && li !== undefined && Math.abs(DTR.indexOf(String(r) as any) - DTR.indexOf(String(li) as any)) >= 1) asym = { r: String(r), l: String(li) }
  }

  return (
    <div className={`nl-row nl-row-${agg}${dense ? ' nl-row-dense' : ''}`} data-ptr={fl.ptr}>
      <div className="nl-row-head">
        <span className="nl-row-label">{fl.label[l]}</span>
        <span className="nl-row-meta">
          {srcs.map((s) => <OriginChip key={s} src={s} />)}
          {!isSided(fl) && <StateBadge state={states[0]} text={stateText(fl, ptrs[0], states[0], state.entries, l, t)} info={fl.control === 'dtr'} />}
          {anyValue && (
            <span className="nl-menu">
              <button type="button" className="nl-icon-btn sm" aria-label={t('app.menu')} aria-expanded={menu} onClick={() => setMenu((m) => !m)}><Ellipsis size={18} /></button>
              {menu && <span className="nl-menu-pop" role="menu">
                <button type="button" role="menuitem" onClick={() => { ptrs.forEach((p) => dispatch({ type: 'clear', ptr: p })); setMenu(false) }}>{t('common.action.clear')}</button>
              </span>}
            </span>
          )}
        </span>
      </div>
      {isSided(fl) ? (
        <div className="nl-sides">
          {SIDES.map((s, i) => (
            <div key={s} className={`nl-side nl-side-${states[i]}`}>
              <span className="nl-side-tag" aria-label={s === 'R' ? 'derecho' : 'izquierdo'}>{t(s === 'R' ? 'finding.side.R' : 'finding.side.L')}</span>
              <div className="nl-side-body">
                <LeafControl fl={fl} ptr={ptrs[i]} />
                <StateBadge state={states[i]} text={stateText(fl, ptrs[i], states[i], state.entries, l, t)} info={fl.control === 'dtr'} />
                {i === 0 && asym && (
                  <span className="nl-asym" title={t('finding.asymHelp', asym)}><ArrowLeftRight size={14} aria-hidden="true" />{t('finding.asym')}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="nl-single"><LeafControl fl={fl} ptr={fl.ptr} /></div>
      )}
      {ptrs.map((p) => state.entries[p]).filter((e) => e && !e.ok && e.raw).slice(0, 1).map((e, i) => <p key={i} className="nl-row-raw">«{e!.raw}»</p>)}
    </div>
  )
}

function stateText(fl: Field, ptr: string, st: VisualState, entries: Record<string, Entry>, l: 'es' | 'en', t: (k: any) => string): string | undefined {
  if (st === 'unexplored') return t('finding.state.unexplored')
  if (st === 'unconfirmed') return t('finding.state.unconfirmed')
  if (st === 'normal') return fl.control === 'mrc' ? 'MRC 5' : t('finding.state.normal')
  return sideValueText(fl, ptr, entries, l)
}

export const leafField = (ptr: string) => lookupLeaf(ptr)?.ref.field
export { last }
