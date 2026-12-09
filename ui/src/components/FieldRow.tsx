import { ArrowLeftRight, Camera, Check, X, Ellipsis, Info, Mic, PencilLine, PlusCircle, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { DTR, isSided, leafPtr, lookupLeaf } from '../catalog/catalog'
import { DTR_HELP, FIELD_HELP, MRC_HELP, MRC_MODS, PLANTAR_HELP } from '../catalog/help'
import type { Field, Value } from '../catalog/types'
import { useApp, useT } from '../app/ctx'
import { entryState, optionLabel, rowState, valueState, valueText, type VisualState } from '../model/format'
import { parent, last } from '../model/pointer'
import type { Entry, Source } from '../model/types'
import { Segmented, type SegOption } from './Segmented'
import { StateBadge } from './StateBadge'
import { SidePicker } from './SensoryLevel'
import { ux } from '../i18n/ux'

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
  if (src === 'form' || src === 'default') return null
  const Icon = src === 'voice' ? Mic : src === 'ocr' ? Camera : src === 'shortcut' ? Sparkles : PencilLine
  const label = src === 'voice' ? t('common.origin.voice') : src === 'ocr' ? t('common.origin.photo') : t('common.origin.shortcut')
  return <span className="nl-origin"><Icon size={14} aria-hidden="true" />{label}</span>
}

/** The control for one leaf (one side). */
function LeafControlInner({ fl: fl0, ptr, also, compact, hideNormal }: { fl: Field; ptr: string; also?: string[]; compact?: boolean; hideNormal?: boolean }) {
  // After ✗ the scale never repeats the normal option (the ✓ already says it).
  const fl: Field = hideNormal && fl0.normal !== undefined && fl0.options ? { ...fl0, options: fl0.options.filter((o) => String(o) !== String(fl0.normal)) } : fl0
  const { state, dispatch, l } = useApp()
  const { t } = useT()
  const [showMods, setShowMods] = useState(false)
  // `also`: the same value is written to these leaves too ("Bilateral" = D and I in one tap).
  const targets = [ptr, ...(also ?? [])]
  const vals = targets.map((p) => state.entries[p]?.v)
  const same = vals.every((x) => String(x) === String(vals[0]))
  const e = state.entries[ptr]
  const v = same ? e?.v : undefined
  const prefilled = targets.some((p) => state.entries[p]?.src === 'default')
  const unconf = targets.some((p) => state.entries[p] && !state.entries[p].ok)
  // Review card (compact): an edit stays unconfirmed and a tap never clears the proposal; only «Descartar» removes it (UI-B-11).
  const set = (nv: Value | undefined) => {
    if (compact && (nv === undefined || nv === '')) return
    for (const p of targets) dispatch(nv === undefined || nv === '' ? { type: 'clear', ptr: p } : { type: 'set', ptr: p, v: nv, keep: compact })
  }
  const label = fl.label[l]
  const opt = (o: string, help?: string): SegOption => ({ value: o, label: optionLabel(fl, o, l), state: stateOf(fl, ptr, o, state.entries), help })

  switch (fl.control) {
    case 'mrc': {
      const cur = v === undefined ? undefined : String(v)
      const base = cur?.[0]
      const mod = cur?.slice(1) as '' | '-' | '+' | undefined
      const bases: SegOption[] = ['0', '1', '2', '3', '4', '5'].filter((b) => !(hideNormal && String(fl.normal) === b)).map((b) => ({
        value: b, label: b, state: stateOf(fl, ptr, b === base && mod ? cur : b, state.entries), help: MRC_HELP[b === base && mod ? cur! : b]?.[l],
      }))
      return (
        <div className="nl-mrc">
          <Segmented label={label} options={bases} value={base} unconfirmed={unconf}
            onChange={(b) => set(b === undefined ? undefined : b)} />
          {base && MRC_MODS[base].length > 0 && !(mod || showMods || base !== '5') && (
            <button type="button" className="nl-mod nl-mod-more" aria-label={ux('mrc.subgradesShow', l)} title={ux('mrc.subgradesShow', l)} onClick={() => setShowMods(true)}><PlusCircle size={16} aria-hidden="true" />±</button>
          )}
          {base && MRC_MODS[base].length > 0 && (mod || showMods || base !== '5') && (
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
      const rptrs = targets.map((p) => p.match(/^\/reflexes\/deep_tendon\/([^/]+)\/(L|R)$/)).filter(Boolean).map((x) => `/reflexes/reinforced/${x![1]}/${x![2]}`)
      const reinforced = state.entries[rptr]?.v === true
      return (
        <div className="nl-dtr">
          <Segmented label={label} options={DTR.filter((o) => !(hideNormal && String(fl.normal) === o)).map((o) => ({ ...opt(o, DTR_HELP[o]?.[l]), label: o }))} value={v === undefined ? undefined : String(v)} unconfirmed={unconf} onChange={set} />
          {m && (v === '0' || v === '1+') && (
            <label className="nl-switch-inline">
              <input type="checkbox" checked={reinforced} onChange={(ev) => rptrs.forEach((rp) => dispatch(ev.target.checked ? { type: 'set', ptr: rp, v: true } : { type: 'clear', ptr: rp }))} />
              <span>{t('finding.reinforced')}</span>
            </label>
          )}
          {v === '4+' && !compact && <p className="nl-hint">{t('finding.clonusHint')}</p>}
        </div>
      )
    }
    case 'seg': {
      const help = ptr.includes('/plantar/') ? PLANTAR_HELP : undefined
      return <Segmented label={label} options={(fl.options ?? []).map((o) => opt(o, help?.[o]?.[l]))} value={v === undefined ? undefined : String(v)} unconfirmed={unconf} prefilled={prefilled} onChange={set} />
    }
    case 'bool':
      return <Segmented label={label} options={[opt('true'), opt('false')].map((o) => ({ ...o, state: stateOf(fl, ptr, o.value === 'true', state.entries) }))}
        value={v === undefined ? undefined : String(v)} unconfirmed={unconf} onChange={(x) => set(x === undefined ? undefined : x === 'true')} />
    case 'select':
    case 'segment':
      // Segmented buttons (≥ 44 px) instead of a native select; long lists wrap.
      return <Segmented label={label} wrap options={(fl.options ?? []).map((o) => opt(o))} value={v === undefined ? undefined : String(v)} unconfirmed={unconf} onChange={set} />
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

const BINARY_CONTROLS = ['mrc', 'dtr', 'seg', 'bool', 'select', 'segment']
/** Cota: ✓ Normal / ✗ Alterado first; the scale (MRC, ROT, options) only appears after ✗. */
export function LeafControl({ normalAlso, ...props }: { fl: Field; ptr: string; also?: string[]; compact?: boolean; normalAlso?: string[] }) {
  const { fl, ptr, also } = props
  const { state, dispatch, l } = useApp()
  const { t } = useT()
  const [alt, setAlt] = useState(false)
  const binary = fl.normal !== undefined && BINARY_CONTROLS.includes(fl.control)
  const targets = [ptr, ...(also ?? [])]
  const vals = targets.map((p) => state.entries[p]?.v)
  const same = vals.every((x) => String(x) === String(vals[0]))
  const v = same ? vals[0] : undefined
  const isNormal = binary && v !== undefined && String(v) === String(fl.normal)
  const isAlt = binary && v !== undefined && !isNormal
  useEffect(() => { if (isNormal) setAlt(false) }, [isNormal])
  if (!binary || fl.direct) return <LeafControlInner {...props} />
  const { compact } = props
  const clear = () => { if (!compact) targets.forEach((p) => dispatch({ type: 'clear', ptr: p })) }
  const write = (ps: string[], v: Value) => ps.forEach((p) => dispatch({ type: 'set', ptr: p, v, keep: compact }))
  const prefilled = targets.some((p) => state.entries[p]?.src === 'default')
  // `normalAlso`: leaves that ✓ confirms too (the other side, still a default normal, shown as one row with this one: UI-B-03).
  const normalTargets = [...targets, ...(normalAlso ?? []).filter((p) => state.entries[p]?.src === 'default')]
  const pickNormal = () => {
    if (isNormal && !prefilled && normalTargets.length === targets.length) { clear(); return }
    write(normalTargets, fl.normal as Value); setAlt(false)
  }
  const altOpts = fl.control === 'bool' ? [!(String(fl.normal) === 'true')] : ['seg', 'select', 'segment'].includes(fl.control) ? (fl.options ?? []).filter((o) => String(o) !== String(fl.normal)) : null
  const single = altOpts && altOpts.length === 1 ? altOpts[0] : undefined
  const pickAlt = () => {
    if (isAlt) { if (!compact) { clear(); setAlt(false) } return }
    if (single !== undefined) { write(targets, single as Value); return }
    if (isNormal) clear()
    setAlt(compact ? true : !(alt && !isNormal))
  }
  return (
    <div className="nl-verdict">
      <span className="nl-vb" role="group" aria-label={fl.label[l]}>
        <button type="button" className={`is-n${prefilled && isNormal ? ' is-prefilled' : ''}`} aria-pressed={isNormal} aria-label={t('finding.state.normal')} onClick={pickNormal}><Check size={22} strokeWidth={2.6} aria-hidden="true" /></button>
        <button type="button" className="is-a" aria-pressed={isAlt || (alt && !isNormal)} aria-label={t('finding.state.abnormal')} onClick={pickAlt}><X size={22} strokeWidth={2.6} aria-hidden="true" /></button>
      </span>
      {prefilled && isNormal && <span className="nl-prefilled">{ux('finding.prefilled', l)}</span>}
      {(isAlt || alt) && !isNormal && single === undefined && <LeafControlInner {...props} hideNormal />}
    </div>
  )
}

function sideValueText(fl: Field, ptr: string, entries: Record<string, Entry>, l: 'es' | 'en') {
  const e = entries[ptr]
  if (!e) return undefined
  return valueText(fl, e.v, l)
}

/** Short visible notice: this abnormal value replaced (or contradicts) a default normal. */
export function ReplacedNotice() {
  const { l } = useApp()
  return <p className="nl-replaced"><Info size={14} aria-hidden="true" />{ux('replaced.default', l)}</p>
}

/** «Asimetría D/I»: both sides explored and ≥ 1 ROT grade apart. */
export function dtrAsymmetry(fl: Field, r: Value | undefined, li: Value | undefined): { r: string; l: string } | null {
  if (fl.control !== 'dtr' || r === undefined || li === undefined) return null
  return Math.abs(DTR.indexOf(String(r) as any) - DTR.indexOf(String(li) as any)) >= 1 ? { r: String(r), l: String(li) } : null
}

/** One finding: label + one control with D · I · Bilateral + state + origin. */
export function FieldRow({ fl }: { fl: Field }) {
  const { state, dispatch, l, focus } = useApp()
  const { t } = useT()
  const [menu, setMenu] = useState(false)
  const [target, setTarget] = useState<'R' | 'L' | 'both' | null>(null)
  // A search with a side or a suggestion opens this row on that side.
  useEffect(() => { if (focus && focus.ptr === fl.ptr && isSided(fl)) setTarget(focus.side) }, [focus?.n]) // eslint-disable-line react-hooks/exhaustive-deps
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
  const srcs = [...new Set(ptrs.map((p) => state.entries[p]?.src).filter((s): s is Source => !!s && s !== 'form' && s !== 'default'))]
  const anyValue = ptrs.some((p) => state.entries[p])
  const dense = fl.control === 'mrc' || fl.control === 'dtr'
  const binaryRow = fl.normal !== undefined && BINARY_CONTROLS.includes(fl.control) && agg !== 'unconfirmed'
  const sideVals = ptrs.map((p) => state.entries[p]?.v)
  const sidesEqual = ptrs.length === 2 && String(sideVals[0]) === String(sideVals[1])
  // One control, one tap per side: D, I, or Bilateral (two values, each side can differ). Equal sides start on D
  // with the other side shown below; different sides start on Bilateral so both values are visible.
  const tgt: 'R' | 'L' | 'both' = target ?? (sidesEqual ? 'R' : 'both')
  // UI-B-03: the row shows one side (the doctor chose none) and the other is still a default normal: ✓ confirms both.
  const otherPtr = ptrs.length === 2 && tgt !== 'both' ? ptrs[tgt === 'R' ? 1 : 0] : undefined
  const otherDefault = !!otherPtr && state.entries[otherPtr]?.src === 'default'
  const normalAlso = target === null && otherDefault ? [otherPtr!] : undefined
  const sidedText = ptrs.length === 2
    ? (sidesEqual ? stateText(fl, ptrs[0], states[0], state.entries, l, t)
      : `${t('finding.side.R')} ${stateText(fl, ptrs[0], states[0], state.entries, l, t)} · ${t('finding.side.L')} ${stateText(fl, ptrs[1], states[1], state.entries, l, t)}`)
    : undefined

  // ROT asymmetry badge: both sides explored and ≥1 grade apart. Never red, never says which side is abnormal.
  const asym = ptrs.length === 2 ? dtrAsymmetry(fl, state.entries[ptrs[0]]?.v, state.entries[ptrs[1]]?.v) : null

  return (
    <div className={`nl-row nl-row-${agg}${dense ? ' nl-row-dense' : ''}${fl.child ? ' nl-row-child' : ''}`} data-ptr={fl.ptr}>
      <div className="nl-row-head">
        <span className="nl-row-label" title={FIELD_HELP[fl.ptr]?.[l]}>{fl.label[l]}</span>
        <span className="nl-row-meta">
          {srcs.map((s) => <OriginChip key={s} src={s} />)}
          {!binaryRow && !isSided(fl) && <StateBadge state={states[0]} text={stateText(fl, ptrs[0], states[0], state.entries, l, t)} info={fl.control === 'dtr'} />}
          {!binaryRow && isSided(fl) && <StateBadge state={agg} text={sidedText} info={fl.control === 'dtr'} />}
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
          <SidePicker value={tgt} onChange={setTarget} />
          {(tgt === 'both' ? SIDES : [tgt]).map((sd) => {
            const i = sd === 'R' ? 0 : 1
            return (
              <div key={sd} className={`nl-side nl-side-${states[i]}`}>
                {tgt === 'both' && <span className="nl-side-tag" aria-label={sd === 'R' ? 'derecho' : 'izquierdo'}>{t(sd === 'R' ? 'finding.side.R' : 'finding.side.L')}</span>}
                <div className="nl-side-body">
                  <LeafControl fl={fl} ptr={ptrs[i]} normalAlso={normalAlso} />
                  {sd === 'R' && tgt === 'both' && asym && (
                    <span className="nl-asym" title={t('finding.asymHelp', asym)}><ArrowLeftRight size={14} aria-hidden="true" />{t('finding.asym')}</span>
                  )}
                </div>
              </div>
            )
          })}
          {tgt !== 'both' && asym && (
            <span className="nl-asym" title={t('finding.asymHelp', asym)}><ArrowLeftRight size={14} aria-hidden="true" />{t('finding.asym')}</span>
          )}
          {tgt !== 'both' && (
            <p className="nl-side-other nl-muted nl-small">
              {ux(tgt === 'R' ? 'side.other.L' : 'side.other.R', l, { value: (otherDefault && states[tgt === 'R' ? 1 : 0] === 'normal' ? ux('finding.prefilled', l) : stateText(fl, ptrs[tgt === 'R' ? 1 : 0], states[tgt === 'R' ? 1 : 0], state.entries, l, t)) ?? '' })}
            </p>
          )}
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
  if (st === 'normal') return fl.control === 'mrc' ? (l === 'es' ? 'Fuerza 5/5' : 'Strength 5/5') : t('finding.state.normal')
  return sideValueText(fl, ptr, entries, l)
}

export const leafField = (ptr: string) => lookupLeaf(ptr)?.ref.field
export { last }
