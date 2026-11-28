import { Info, Layers3, LocateFixed, Maximize2, Minimize2, X } from 'lucide-react'
import type { PointerEvent as RPointerEvent, TouchEvent as RTouchEvent } from 'react'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { HighlightPayload, LayerUiState, LesionType, Neuro3DViewerHandle, ResolvedEntry, ViewName } from '../../../viewer3d/src/viewer/types'
import { LAYERS, layerDefaults } from '../../../viewer3d/src/viewer/layers'   // single default-layers rule (also for the standalone viewer)
import { useT } from '../app/ctx'
import { loadRegistry } from '../engine/run'
import type { Key } from '../i18n/strings'
import { captionMore, captionTitle, fullName, lesionCaption, type Reg } from '../result/caption'
import { closeVisor, openVisor, useHashRoute } from '../router/hash'
import '../styles/viewer.css'

const Neuro3DViewer = lazy(() => import('../../../viewer3d/src/viewer/Neuro3DViewer').then((m) => ({ default: m.Neuro3DViewer })))

// "Vista": four presets, inside the Estructuras panel (not first level).
const VIEWS: { view: ViewName; label: Key }[] = [
  { view: 'left', label: 'viewer.view.left' }, { view: 'right', label: 'viewer.view.right' },
  { view: 'superior', label: 'viewer.view.superior' }, { view: 'anterior', label: 'viewer.view.frontal' },
]
// The four switches of the Estructuras panel mapped onto the viewer layers (layers.ts).
// "Nervios" = pns layer; it only shows once that layer has a glb (url) – no dead switch.
const GROUPS: { id: 'brain' | 'stem' | 'nerves' | 'arteries'; label: Key; keys: string[] }[] = [
  { id: 'brain', label: 'viewer.sw.brain', keys: ['cortex'] },
  { id: 'stem', label: 'viewer.sw.stem', keys: ['brainstem', 'spinal'] },
  { id: 'nerves', label: 'viewer.sw.nerves', keys: ['pns'] },
  { id: 'arteries', label: 'viewer.sw.arteries', keys: ['vessels', 'territories'] },
]
const hasUrl = (k: string) => LAYERS.some((L) => L.key === k && L.url)
const ROLES = ['lesion', 'candidate', 'pathway', 'spared'] as const
const HINT_MS = 5000

/** Activation that does not depend on `click` alone: iOS Safari can drop the click after a touch that something else
 *  handled. Fires on pointerup (if the finger is still over the button) and on click (de-duplicated).
 *  After a touch that already ran the action, the next document click is swallowed so it cannot land on
 *  whatever was under the overlay (e.g. «Editar la exploración»). */
let lastTap = 0   // module-level: the component re-renders between pointerup and click
function swallowNextClick(ms = 500) {
  const t0 = Date.now()
  const onClick = (e: Event) => {
    if (Date.now() - t0 > ms) { cleanup(); return }
    e.preventDefault(); e.stopPropagation(); (e as Event & { stopImmediatePropagation?: () => void }).stopImmediatePropagation?.()
    cleanup()
  }
  const cleanup = () => { document.removeEventListener('click', onClick, true); clearTimeout(tid) }
  const tid = window.setTimeout(cleanup, ms)
  document.addEventListener('click', onClick, true)
}
function tapProps(fn: () => void) {
  return {
    onPointerDown: (e: RPointerEvent) => e.stopPropagation(),
    onTouchStart: (e: RTouchEvent) => e.stopPropagation(),
    onPointerUp: (e: RPointerEvent<HTMLButtonElement>) => {
      if (e.pointerType === 'mouse') return
      e.stopPropagation()
      const el = document.elementFromPoint(e.clientX, e.clientY)
      if (el && e.currentTarget.contains(el)) { lastTap = Date.now(); swallowNextClick(500); fn() }
    },
    onClick: () => { if (Date.now() - lastTap > 700) fn() },
  }
}

export function ViewerPanel({ payload, lesionType, compact }: { payload: HighlightPayload | null; lesionType?: LesionType; compact?: boolean }) {
  const { t, l } = useT()
  const ref = useRef<Neuro3DViewerHandle>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const panelBtnRef = useRef<HTMLButtonElement>(null)
  const expandBtnRef = useRef<HTMLButtonElement>(null)
  const closeBtnRef = useRef<HTMLButtonElement>(null)
  const [layers, setLayers] = useState<Record<string, LayerUiState> | null>(null)
  const [panel, setPanel] = useState(false)
  const [isolate, setIsolate] = useState(false)
  const [view, setView] = useState<ViewName | null>(null)
  const [hint, setHint] = useState(true)
  const [reg, setReg] = useState<Reg | null>(null)
  const [resolved, setResolved] = useState<ResolvedEntry[]>([])
  const coarse = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches
  const full = useHashRoute() === 'visor'   // #/visor: the same viewer instance, fixed full screen (no remount, same case and highlight)

  // Estructuras panel: closed by default and for every new case; closes on Esc and on a pointerdown outside it.
  useEffect(() => { setPanel(false); setLayers(null) }, [payload])
  useEffect(() => {
    if (!panel) return
    const down = (e: PointerEvent) => { const t = e.target as Node; if (!panelRef.current?.contains(t) && !panelBtnRef.current?.contains(t)) setPanel(false) }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setPanel(false); panelBtnRef.current?.focus() } }
    document.addEventListener('pointerdown', down); document.addEventListener('keydown', key)
    return () => { document.removeEventListener('pointerdown', down); document.removeEventListener('keydown', key) }
  }, [panel])

  // Full screen: lock page scroll, Esc closes (the open panel takes the first Esc), re-frame the lesion for the new size.
  useEffect(() => {
    if (!full) return
    const root = document.documentElement
    root.classList.add('nl-viewer-lock'); document.body.classList.add('nl-viewer-lock')
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !panel) closeVisor() }
    document.addEventListener('keydown', key)
    closeBtnRef.current?.focus({ preventScroll: true })
    return () => { root.classList.remove('nl-viewer-lock'); document.body.classList.remove('nl-viewer-lock'); document.removeEventListener('keydown', key) }
  }, [full, panel])
  const wasFull = useRef(false)
  useEffect(() => {
    if (wasFull.current === full) return
    wasFull.current = full; setPanel(false)
    if (!full) expandBtnRef.current?.focus({ preventScroll: true })
    const id = window.setTimeout(() => ref.current?.focusLesion(), 250)   // after the canvas has taken its new size
    return () => window.clearTimeout(id)
  }, [full])
  useEffect(() => () => closeVisor(), [])   // the panel goes away (e.g. new exam): don't leave #/visor behind

  useEffect(() => { loadRegistry().then((r) => setReg(r as Reg)) }, [])
  useEffect(() => { setHint(true); const id = window.setTimeout(() => setHint(false), HINT_MS); return () => window.clearTimeout(id) }, [payload])
  const onResolved = useCallback((r: ResolvedEntry[]) => setResolved(r), [])

  const effective = useMemo(() => {
    if (!payload) return null
    return { ...payload, regions: payload.regions.map((r) => ({ ...r, lesion_type: lesionType ?? ('unspecified' as LesionType) })) }
  }, [payload, lesionType])
  const cur = layers ?? layerDefaults(effective)
  const roles = new Set((effective?.regions ?? []).map((r) => r.role ?? 'lesion'))
  const hasTerr = (effective?.regions ?? []).some((r) => r.atlas_id.startsWith('terr.'))
  const caption = useMemo(() => lesionCaption(effective, reg), [effective, reg])

  // Lesion regions the atlas cannot draw: say so (design system §10) instead of leaving the viewer silently empty.
  const noModel = useMemo(() => {
    if (!effective || !reg || !resolved.length) return null
    const lesion = resolved.filter((r) => (r.entry.role ?? 'lesion') === 'lesion')
    if (!lesion.length || lesion.some((r) => r.renderIds.length)) return null
    const first = lesion[0]
    return fullName(reg, first.used ?? first.requested) ?? null
  }, [effective, reg, resolved])

  const defaults = useMemo(() => layerDefaults(effective), [effective])
  const groupOn = (keys: string[]) => keys.some((k) => cur[k]?.visible)
  const setGroup = (keys: string[], on: boolean) => {
    const next = { ...cur }
    for (const k of keys) {
      if (!hasUrl(k)) continue
      // Arterias on: vessels yes; territories only if the case itself asks for them (their default)
      const visible = on && k === 'territories' ? (defaults.territories?.visible ?? false) : on
      next[k] = { visible, opacity: cur[k]?.opacity ?? defaults[k]?.opacity ?? 1 }
    }
    setLayers(next)
  }

  return (
    <div className={`nl-viewer${compact ? ' is-compact' : ''}${full ? ' is-full' : ''}`} role={full ? 'dialog' : undefined} aria-modal={full ? true : undefined} aria-label={full ? t('viewer.title') : undefined}>
      {!full && caption && (
        <div className="nl-viewer-caption">
          <small>{captionTitle(l)}</small>
          <strong>{caption.name}{caption.more > 0 && <> <span className="nl-more-count">{captionMore(caption.more, l)}</span></>}</strong>
        </div>
      )}
      <div className="nl-viewer-canvas">
        <Suspense fallback={<div className="nl-viewer-loading" role="status">…</div>}>
          <Neuro3DViewer ref={ref} payload={effective} layers={cur} isolate={isolate} autoGhost gizmo={false} onViewChange={setView} onResolved={onResolved} />
        </Suspense>
        {full && (
          <button type="button" ref={closeBtnRef} className="nl-vbtn nl-vclose" {...tapProps(closeVisor)} aria-label={t('common.action.close')} title={t('common.action.close')}><X size={20} aria-hidden="true" /></button>
        )}
        {full && caption && <div className="nl-vpill" title={caption.name}><span>{caption.name}</span></div>}
        {hint && (
          <button type="button" className="nl-viewer-hint" onClick={() => setHint(false)}>
            <Info size={14} aria-hidden="true" />{t(coarse ? 'viewer.hintTouch' : 'viewer.hintMouse')}<X size={14} aria-hidden="true" /><span className="nl-sr">{t('common.action.close')}</span>
          </button>
        )}
        {roles.size > 0 && (
          <ul className="nl-legend" aria-label={t('viewer.title')}>
            {ROLES.filter((r) => roles.has(r)).map((r) => <li key={r}><span className={`nl-swatch nl-role-${r}`} aria-hidden="true" />{t(`viewer.role.${r}` as Key)}</li>)}
            {hasTerr && <li><span className="nl-swatch nl-role-territory" aria-hidden="true" />{t('viewer.role.territory')}</li>}
          </ul>
        )}
        {full && <p className="nl-vproto">{t('viewer.proto')}</p>}
        <div className="nl-vctl" role="toolbar" aria-label={t('viewer.title')}>
          <button type="button" ref={expandBtnRef} className="nl-vbtn" {...tapProps(full ? closeVisor : openVisor)} aria-label={t(full ? 'viewer.collapse' : 'viewer.expand')} title={t(full ? 'viewer.collapse' : 'viewer.expand')}>
            {full ? <Minimize2 size={20} aria-hidden="true" /> : <Maximize2 size={20} aria-hidden="true" />}
          </button>
          <button type="button" ref={panelBtnRef} className={`nl-vbtn${panel ? ' is-on' : ''}`} aria-expanded={panel} {...tapProps(() => setPanel((p) => !p))} aria-label={t('viewer.structures')} title={t('viewer.structures')}><Layers3 size={20} aria-hidden="true" /></button>
          <button type="button" className="nl-vbtn" {...tapProps(() => ref.current?.focusLesion())} aria-label={t('viewer.recenter')} title={t('viewer.recenter')}><LocateFixed size={20} aria-hidden="true" /></button>
        </div>
        {panel && (
          <div className="nl-vpanel" ref={panelRef} role="dialog" aria-label={t('viewer.structures')}>
            <div className="nl-vpanel-head">
              <h3>{t('viewer.structures')}</h3>
              <button type="button" className="nl-vpanel-x" onClick={() => { setPanel(false); panelBtnRef.current?.focus() }} aria-label={t('common.action.close')}><X size={20} aria-hidden="true" /></button>
            </div>
            {GROUPS.filter((g) => g.keys.some(hasUrl)).map((g) => (
              <label key={g.id} className="nl-vswitch">
                <span>{t(g.label)}</span>
                <input type="checkbox" role="switch" checked={groupOn(g.keys)} onChange={(e) => setGroup(g.keys, e.target.checked)} />
              </label>
            ))}
            <div className="nl-vseg-wrap">
              <span className="nl-vseg-label" id="nl-vseg-label">{t('viewer.views')}</span>
              <div className="nl-vseg" role="group" aria-labelledby="nl-vseg-label">
                {VIEWS.map((v) => (
                  <button key={v.view} type="button" className={view === v.view ? 'is-on' : ''} aria-pressed={view === v.view} onClick={() => ref.current?.setView(v.view)}>{t(v.label)}</button>
                ))}
              </div>
            </div>
            <label className="nl-vswitch">
              <span>{t('viewer.isolateLesion')}</span>
              <input type="checkbox" role="switch" checked={isolate} onChange={(e) => setIsolate(e.target.checked)} />
            </label>
          </div>
        )}
      </div>
      {noModel && <p className="nl-notice nl-notice-info nl-viewer-note" role="status"><Info size={16} aria-hidden="true" />{t('viewer.noModel', { name: noModel.charAt(0).toLowerCase() + noModel.slice(1) })}</p>}
    </div>
  )
}
