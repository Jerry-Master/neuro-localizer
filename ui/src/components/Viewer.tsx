import { BookOpen, ChevronLeft, ChevronRight, Crosshair, Info, Layers3, LocateFixed, Maximize2, Minimize2, Route, Search, Slice, Focus, X } from 'lucide-react'
import type { PointerEvent as RPointerEvent, TouchEvent as RTouchEvent } from 'react'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ClipState, HighlightPayload, LayerUiState, LesionType, Neuro3DViewerHandle, ResolvedEntry, ViewName } from '../../../viewer3d/src/viewer/types'
import type { RegionPick } from '../../../viewer3d/src/viewer/Neuro3DViewer'
import { blurbOf, fidelityOf, type FidelityRegistry, pathStations, pathwayOf, stationName, SYSTEM_ES } from '../../../viewer3d/src/viewer/anatomy'
import RENDERABLE from '../../../viewer3d/pipeline/renderable-ids.json'   // every id with geometry, loaded or not (a pathway may cross layers not yet shown)
import { ux, type UxKey } from '../i18n/ux'
import { findingText } from '../model/format'
import { getAt } from '../model/pointer'
import { hypothesisTitle, structureName } from '../result/present'
import { LAYERS, layerDefaults } from '../../../viewer3d/src/viewer/layers'   // single default-layers rule (also for the standalone viewer)
import { useT } from '../app/ctx'
import { loadRegistry } from '../engine/run'
import type { Key } from '../i18n/strings'
import { captionMore, captionTitle, fullName, lesionCaption, type Reg } from '../result/caption'
import { invalidate } from '@react-three/fiber'
import { closeVisor, dropVisor, openVisor, useHashRoute } from '../router/hash'
import { viewerBridge } from '../tutorial/bridge'
import '../styles/viewer.css'

const Neuro3DViewer = lazy(() => import('../../../viewer3d/src/viewer/Neuro3DViewer').then((m) => ({ default: m.Neuro3DViewer })))

// "Vista": presets inside the Estructuras panel (not first level). v3: six orthogonal views + the whole model.
const VIEWS: { view: ViewName; label: UxKey }[] = [
  { view: 'left', label: 'v3.view.left' }, { view: 'right', label: 'v3.view.right' }, { view: 'anterior', label: 'v3.view.anterior' },
  { view: 'posterior', label: 'v3.view.posterior' }, { view: 'superior', label: 'v3.view.superior' }, { view: 'inferior', label: 'v3.view.inferior' },
  { view: 'neuraxis', label: 'v3.view.all' },
]
const SLICES: (ClipState['axis'] | null)[] = [null, 'sagittal', 'coronal', 'axial']
// The four switches of the Estructuras panel mapped onto the viewer layers (layers.ts).
// "Nervios" = pns layer; it only shows once that layer has a glb (url) – no dead switch.
const GROUPS: { id: 'brain' | 'deep' | 'stem' | 'nerves' | 'arteries'; label: Key | UxKey; v3?: boolean; keys: string[] }[] = [
  { id: 'brain', label: 'viewer.sw.brain', keys: ['cortex'] },
  { id: 'deep', label: 'v3.sw.deep', v3: true, keys: ['deep'] },
  { id: 'stem', label: 'viewer.sw.stem', keys: ['brainstem', 'spinal'] },
  { id: 'nerves', label: 'v3.sw.nerves', v3: true, keys: ['pns'] },
  { id: 'arteries', label: 'viewer.sw.arteries', keys: ['vessels', 'territories'] },
]
const hasUrl = (k: string) => LAYERS.some((L) => L.key === k && L.url)
const ROLES = ['lesion', 'candidate', 'pathway', 'spared'] as const
const HINT_MS = 5000
const ALL_IDS: string[] = (RENDERABLE as { ids: string[] }).ids
const layerOf = (id: string) => LAYERS.find((L) => L.domains.includes(id.split('.')[0]))?.key
/** Whole pathway on screen: its ordered ids, its stations (for the tour) and the active one. */
export interface PathSel { ids: string[]; stations: { ids: string[]; name: string }[]; i: number; label: string }

/** Activation that does not depend on `click` alone: iOS Safari can drop the click after a touch that something else
 *  handled. Fires on pointerup (if the finger is still over the button); the click that belongs to that same touch is
 *  then swallowed, so it neither counts as a second press (the panel opened and closed) nor lands on whatever was under
 *  the overlay (e.g. «Editar la exploración»). No clocks: on a busy phone that click can arrive a second later, and
 *  Safari stamps it with the time it is sent. It is the one that comes before the next pointerdown. */
function swallowOwnClick() {
  const onClick = (e: MouseEvent) => {
    if (e.detail === 0) return   // keyboard or script: not the click of the touch
    e.preventDefault(); e.stopImmediatePropagation(); done()
  }
  const done = () => { document.removeEventListener('click', onClick, true); document.removeEventListener('pointerdown', done, true) }
  document.addEventListener('click', onClick, true)
  document.addEventListener('pointerdown', done, true)
}
function tapProps(fn: () => void) {
  return {
    onPointerDown: (e: RPointerEvent) => e.stopPropagation(),
    onTouchStart: (e: RTouchEvent) => e.stopPropagation(),
    onPointerUp: (e: RPointerEvent<HTMLButtonElement>) => {
      if (e.pointerType === 'mouse') return
      e.stopPropagation()
      const el = document.elementFromPoint(e.clientX, e.clientY)
      if (el && e.currentTarget.contains(el)) { swallowOwnClick(); fn() }
    },
    onClick: () => fn(),
  }
}

export function ViewerPanel({ payload, lesionType, compact, out, exam }: { payload: HighlightPayload | null; lesionType?: LesionType; compact?: boolean; out?: any; exam?: any }) {
  const { t, l } = useT()
  const ref = useRef<Neuro3DViewerHandle>(null)
  useEffect(() => {
    viewerBridge.orbit = (a) => ref.current?.orbit(a); viewerBridge.zoom = (f) => ref.current?.zoom(f); viewerBridge.resetLayers = () => setLayers(null)
    return () => { viewerBridge.orbit = undefined; viewerBridge.zoom = undefined; viewerBridge.resetLayers = undefined }
  }, [])
  const panelRef = useRef<HTMLDivElement>(null)
  const panelBtnRef = useRef<HTMLButtonElement>(null)
  const expandBtnRef = useRef<HTMLButtonElement>(null)
  const closeBtnRef = useRef<HTMLButtonElement>(null)
  const canvasRef = useRef<HTMLDivElement>(null)
  const [layers, setLayers] = useState<Record<string, LayerUiState> | null>(null)
  const [panel, setPanel] = useState(false)
  const [tab, setTab] = useState<'layers' | 'cut' | 'search'>('layers')
  const railRef = useRef<HTMLDivElement>(null)
  const [isolate, setIsolate] = useState(false)
  const lastPick = useRef<string | null>(null)
  const [view, setView] = useState<ViewName | null>(null)
  const [hint, setHint] = useState(true)
  const [reg, setReg] = useState<Reg | null>(null)
  const [resolved, setResolved] = useState<ResolvedEntry[]>([])
  const [explode, setExplode] = useState(0)
  const [clip, setClip] = useState<ClipState | null>(null)
  const [pick, setPick] = useState<RegionPick | null>(null)
  // #71 review: turning or zooming the model folds the selection card to its title, so it stops hiding the brain; a tap on it unfolds it
  const [pickMin, setPickMin] = useState(false)
  useEffect(() => setPickMin(false), [pick])
  const [path, setPath] = useState<PathSel | null>(null)
  const [query, setQuery] = useState('')
  const coarse = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches
  const full = useHashRoute() === 'visor'   // #/visor: the same viewer instance, fixed full screen (no remount, same case and highlight)

  // Estructuras panel: closed by default and for every new case; closes on Esc and on a pointerdown outside it.
  useEffect(() => { setPanel(false); setLayers(null); setPick(null); setPath(null); setExplode(0); setClip(null) }, [payload])
  useEffect(() => {
    if (!panel) return
    const down = (e: PointerEvent) => { const t = e.target as Node; if (!panelRef.current?.contains(t) && !railRef.current?.contains(t)) setPanel(false) }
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
    return () => { root.classList.remove('nl-viewer-lock'); document.body.classList.remove('nl-viewer-lock'); document.removeEventListener('keydown', key) }
  }, [full, panel])
  // «Cerrar» takes the focus when the viewer goes full screen, not each time a panel opens or closes (U21).
  useEffect(() => { if (full) closeBtnRef.current?.focus({ preventScroll: true }) }, [full])
  const wasFull = useRef(false)
  useEffect(() => {
    if (wasFull.current === full) return
    wasFull.current = full; setPanel(false)
    if (!full) expandBtnRef.current?.focus({ preventScroll: true })
    invalidate()
    const raf = requestAnimationFrame(() => invalidate())
    const id = window.setTimeout(() => { invalidate(); ref.current?.focusLesion() }, 250)   // after the canvas has taken its new size
    return () => { cancelAnimationFrame(raf); window.clearTimeout(id) }
  }, [full])
  useEffect(() => {
    const el = canvasRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => invalidate())
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useEffect(() => () => dropVisor(), [])   // the panel goes away (e.g. new exam): don't leave #/visor behind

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
    if (!lesion.length || lesion.some((r) => r.renderIds.length || r.status === 'layer_unavailable')) return null   // still downloading is not «not in the atlas»
    const first = lesion[0]
    return fullName(reg, first.used ?? first.requested) ?? null
  }, [effective, reg, resolved])

  /** What is painted as the lesion without being it: asked structure → the volume drawn instead. Said next to the title, not only in the list. */
  const approxNote = useMemo(() => {
    if (!reg) return null
    const pairs = new Map<string, string>()
    for (const r of resolved) if (r.approx && r.renderIds.length && (r.entry.role ?? 'lesion') === 'lesion') {
      const [a, b] = approxNames(reg, r); if (a && b && !pairs.has(a)) pairs.set(a, b)
    }
    if (!pairs.size) return null
    const [[name, used]] = [...pairs]
    return t('viewer.approxNote', { name, used }) + (pairs.size > 1 ? ` ${t('viewer.approxMore', { n: pairs.size - 1 })}` : '')
  }, [resolved, reg, t])

  const defaults = useMemo(() => layerDefaults(effective), [effective])
  const lesionHyps = useMemo(() => (out?.multifocal?.lesions ?? []).map((id: string) => out.hypotheses.find((h: any) => h.id === id)).filter(Boolean), [out])
  const toggleTab = (tb: 'layers' | 'cut' | 'search') => { if (panel && tab === tb) setPanel(false); else { setTab(tb); setPanel(true) } }
  const setOpacity = (v: number) => { const next = { ...cur }; next.cortex = { visible: cur.cortex?.visible ?? true, opacity: v, manual: true }; setLayers(next) }
  const caseList = useMemo(() => {
    const seen = new Map<string, { name: string; ids: string[]; role: string; approx?: boolean }>()
    for (const r of resolved) {
      if (!r.renderIds.length) continue
      // An approximation is listed as what was asked for, and says so: it is not that structure that is drawn.
      const name = reg ? fullName(reg, r.approx ? r.requested : r.used ?? r.requested) : null; if (!name || seen.has(name)) continue
      seen.set(name, { name, ids: r.renderIds, role: r.entry.role ?? 'lesion', approx: r.approx })
    }
    return [...seen.values()].slice(0, 12)
  }, [resolved, reg])
  // «Vía completa»: show the layers the pathway crosses, isolate it (the rest goes faint), draw it and start the tour at the
  // first station. The selection completes itself as the missing layers load.
  const showPath = (ids: string[], label: string, line = true) => {
    const need = [...new Set(ids.map(layerOf).filter((k): k is string => !!k && hasUrl(k)))]
    if (need.some((k) => !cur[k]?.visible)) {
      const next = { ...cur }
      for (const k of need) next[k] = { visible: true, opacity: cur[k]?.opacity ?? defaults[k]?.opacity ?? 1 }
      setLayers(next)
    }
    const lab = (id: string) => ref.current?.getLabel(id) ?? (reg ? fullName(reg, id) : null)
    const stations = pathStations(ids).map((st) => ({ ids: st.ids, name: stationName(st, lab, l) }))
    ref.current?.selectIds(ids, true, label, { path: true, line, lang: l })
    setIsolate(true)
    setPath({ ids, stations, i: 0, label })
  }
  // Search pick: the structure may live in a layer not shown/loaded yet (nerves, cord). Show that layer, then select once
  // its geometry has loaded (polls the viewer for up to 15 s).
  const pickRef = useRef<ReturnType<typeof setInterval> | null>(null)
  useEffect(() => () => { if (pickRef.current) clearInterval(pickRef.current) }, [])
  const pickId = (id: string) => {
    const k = layerOf(id)
    if (k && hasUrl(k) && !cur[k]?.visible) setLayers({ ...cur, [k]: { visible: true, opacity: cur[k]?.opacity ?? defaults[k]?.opacity ?? 1 } })
    if (pickRef.current) clearInterval(pickRef.current)
    const t0 = Date.now()
    const tryPick = () => {
      if (ref.current?.getRenderable().includes(id)) { ref.current.selectIds([id]); return true }
      return Date.now() - t0 > 15_000
    }
    if (!tryPick()) pickRef.current = setInterval(() => { if (tryPick() && pickRef.current) { clearInterval(pickRef.current); pickRef.current = null } }, 250)
  }
  const stepPath = (d: number) => setPath((p) => {
    if (!p) return p
    const i = Math.max(0, Math.min(p.stations.length - 1, p.i + d)); if (i === p.i) return p
    ref.current?.focusPathStation(i)
    return { ...p, i }
  })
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
      {lesionHyps.length > 1 && (
        <div className={`nl-vlesions${full ? ' is-full' : ''}`} role="group" aria-label={ux('mf.title', l)}>
          {lesionHyps.map((h: any, i: number) => (
            <button key={h.id} type="button" className="nl-vlesion-chip" onClick={() => {
              const ids = resolved.filter((r) => r.entry.hypothesis === h.id && (r.entry.role ?? 'lesion') === 'lesion').flatMap((r) => r.renderIds)
              ref.current?.focusRegion(ids)
            }}><span className="nl-mf-badge" aria-hidden="true">{i + 1}</span>{structureName(h, l) || hypothesisTitle(h, l)}</button>
          ))}
        </div>
      )}
      {!full && caption && (
        <div className="nl-viewer-caption">
          <small>{captionTitle(l)}</small>
          <strong>{caption.name}{caption.more > 0 && <> <span className="nl-more-count">{captionMore(caption.more, l)}</span></>}</strong>
          {/* the short tag replaces the sentence only where the panel is an index (phone, review page); the sentence is in «Ampliar» */}
          {approxNote && <><span className="nl-viewer-approx" data-approx>{approxNote}</span><span className="nl-viewer-approxtag" title={approxNote}>{t('viewer.approx')}</span></>}
        </div>
      )}
      <div className="nl-viewer-canvas" ref={canvasRef} onPointerDown={() => { if (pick) setPickMin(true) }} onWheel={() => { if (pick) setPickMin(true) }}>
        <Suspense fallback={<div className="nl-viewer-loading" role="status">…</div>}>
          <Neuro3DViewer ref={ref} payload={effective} layers={cur} isolate={isolate} autoGhost gizmo lang={l} onViewChange={setView} onResolved={onResolved}
            explode={explode} clip={clip} onRegionSelected={(p) => { if (!p || p.id !== lastPick.current) { setIsolate(false); setPath(null) } lastPick.current = p?.id ?? null; setPick(p); if (p) setPanel(false) }} />
        </Suspense>
        {full && (
          <button type="button" ref={closeBtnRef} className="nl-vbtn nl-vclose" {...tapProps(closeVisor)} aria-label={t('common.action.close')} title={t('common.action.close')}><span aria-hidden="true">←</span> {t('common.action.close')}</button>
        )}
        {full && caption && <div className="nl-vpill" title={caption.name}><span>{caption.name}</span></div>}
        {full && approxNote && <p className="nl-vapprox" data-approx>{approxNote}</p>}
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
        <div className="nl-vctl" role="toolbar" aria-label={t('viewer.title')} ref={railRef}>
          <button type="button" className="nl-vbtn" {...tapProps(() => ref.current?.focusLesion())} aria-label={t('viewer.recenter')} title={t('viewer.recenter')}><LocateFixed size={22} aria-hidden="true" /></button>
          <button type="button" ref={panelBtnRef} className={`nl-vbtn${panel && tab === 'layers' ? ' is-on' : ''}`} aria-expanded={panel && tab === 'layers'} {...tapProps(() => toggleTab('layers'))} aria-label={t('viewer.structures')} title={t('viewer.structures')}><Layers3 size={22} aria-hidden="true" /></button>
          <button type="button" className={`nl-vbtn${panel && tab === 'cut' ? ' is-on' : ''}`} aria-expanded={panel && tab === 'cut'} {...tapProps(() => toggleTab('cut'))} aria-label={ux('v3.slice', l)} title={ux('v3.slice', l)}><Slice size={22} aria-hidden="true" /></button>
          <button type="button" className={`nl-vbtn${panel && tab === 'search' ? ' is-on' : ''}`} aria-expanded={panel && tab === 'search'} {...tapProps(() => toggleTab('search'))} aria-label={ux('v3.find', l)} title={ux('v3.find', l)}><Search size={22} aria-hidden="true" /></button>
          <button type="button" ref={expandBtnRef} className="nl-vbtn" {...tapProps(full ? closeVisor : openVisor)} aria-label={t(full ? 'viewer.collapse' : 'viewer.expand')} title={t(full ? 'viewer.collapse' : 'viewer.expand')}>
            {full ? <Minimize2 size={22} aria-hidden="true" /> : <Maximize2 size={22} aria-hidden="true" />}
          </button>
        </div>
        {panel && (
          <div className="nl-vpanel" ref={panelRef} role="dialog" aria-label={tab === 'layers' ? t('viewer.structures') : tab === 'cut' ? ux('v3.slice', l) : ux('v3.find', l)}>
            <div className="nl-vpanel-head">
              <h3>{tab === 'layers' ? t('viewer.structures') : tab === 'cut' ? ux('v3.slice', l) : ux('v3.find', l)}</h3>
              <button type="button" className="nl-vpanel-x" {...tapProps(() => setPanel(false))} aria-label={t('common.action.close')} title={t('common.action.close')}><span aria-hidden="true">←</span> {t('common.action.close')}</button>
            </div>
            {tab === 'layers' && <>
              {GROUPS.filter((g) => g.keys.some(hasUrl)).map((g) => (
                <label key={g.id} className="nl-vswitch">
                  <span>{g.id === 'stem' ? (l === 'es' ? 'Tronco y pares craneales' : 'Brainstem and cranial nerves') : g.v3 ? ux(g.label as UxKey, l) : t(g.label as Key)}</span>
                  <input type="checkbox" role="switch" checked={groupOn(g.keys)} onChange={(e) => setGroup(g.keys, e.target.checked)} />
                </label>
              ))}
              {hasUrl('cortex') && <label className="nl-vrange"><span>{l === 'es' ? 'Opacidad' : 'Opacity'}</span>
                <input type="range" min={0.05} max={1} step={0.01} value={cur.cortex?.manual ? cur.cortex.opacity : (ref.current?.getLayerOpacity('cortex') ?? cur.cortex?.opacity ?? 1)} onChange={(e) => setOpacity(Number(e.target.value))} aria-label={l === 'es' ? 'Opacidad' : 'Opacity'} /></label>}
              <label className="nl-vswitch">
                <span>{t('viewer.isolateLesion')}</span>
                <input type="checkbox" role="switch" checked={isolate} onChange={(e) => setIsolate(e.target.checked)} />
              </label>
              <div className="nl-vseg nl-vseg-views" role="group" aria-label={t('viewer.views')}>
                {VIEWS.map((v) => (
                  <button key={v.view} type="button" className={view === v.view ? 'is-on' : ''} aria-pressed={view === v.view} onClick={() => ref.current?.setView(v.view)}>{ux(v.label, l)}</button>
                ))}
              </div>
            </>}
            {tab === 'cut' && <>
              <div className="nl-vseg" role="group" aria-label={ux('v3.slice', l)}>
                {SLICES.map((a) => (
                  <button key={a ?? 'none'} type="button" className={(clip?.axis ?? null) === a ? 'is-on' : ''} aria-pressed={(clip?.axis ?? null) === a}
                    onClick={() => setClip(a ? { axis: a, pos: clip?.pos ?? 0.5 } : null)}>{ux(a ? (`v3.slice.${a}` as UxKey) : 'v3.slice.none', l)}</button>
                ))}
              </div>
              {clip && <label className="nl-vrange"><span className="nl-sr">{ux('v3.slice.pos', l)}</span>
                <input type="range" min={0.02} max={0.98} step={0.01} value={clip.pos} onChange={(e) => setClip({ ...clip, pos: Number(e.target.value) })} aria-label={ux('v3.slice.pos', l)} /></label>}
              <label className="nl-vrange">
                <span>{ux('v3.explode', l)}</span>
                <input type="range" min={0} max={1} step={0.05} value={explode} onChange={(e) => setExplode(Number(e.target.value))} aria-valuetext={`${Math.round(explode * 100)} %`} />
              </label>
            </>}
            {tab === 'search' && <>
              <StructureSearch reg={reg} query={query} setQuery={setQuery} onPick={(id) => { pickId(id); setPanel(false) }} />
              {query.trim().length < 2 && caseList.length > 0 && (
                <ul className="nl-vfind-list nl-vcase">{caseList.map((c) => (
                  <li key={c.name}><button type="button" onClick={() => { ref.current?.focusRegion(c.ids); setPanel(false) }}><span className={`nl-swatch nl-role-${c.role}`} aria-hidden="true" />{c.name}{c.approx && <small> · {t('viewer.approx')}</small>}</button></li>
                ))}</ul>
              )}
            </>}
          </div>
        )}
      </div>
      {pick && <Inspector min={pickMin} onExpand={() => setPickMin(false)} pick={pick} reg={reg} full={full} resolved={resolved} out={out} exam={exam} viewer={ref} isolated={isolate} onIsolate={() => setIsolate((x) => !x)}
        path={path} onPath={showPath} onStep={stepPath}
        onClose={() => { setIsolate(false); setPick(null); setPath(null); ref.current?.selectIds([], false) }} />}
      {noModel && <p className="nl-notice nl-notice-info nl-viewer-note" role="status"><Info size={16} aria-hidden="true" />{t('viewer.noModel', { name: low(noModel) })}</p>}
    </div>
  )
}

const STEM: Record<string, string> = { medulla: 'bulbo', pons: 'protuberancia', midbrain: 'mesencéfalo' }
/** The structure asked for and the one drawn instead, told apart when both carry the same name (vestibular nuclei of medulla and pons). */
const approxNames = (reg: Reg, r: ResolvedEntry): [string, string] => {
  const a = fullName(reg, r.requested) ?? '', b = fullName(reg, r.used ?? '') ?? ''
  if (a !== b) return [a, b]
  const at = (n: string, id = '') => { const z = STEM[id.split('.')[1]]; return !z ? n : n.endsWith(')') ? n.replace(/ \(([^()]*)\)$/, ` (${z}, $1)`) : `${n} (${z})` }
  return [at(a, r.requested), at(b, r.used)]
}

/** Structure name inside a sentence; roman numerals and acronyms keep their capitals. */
const low = (s: string) => (/^[A-ZÁÉÍÓÚ]{2}/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1))

/** v3 «Buscar estructura»: any structure with geometry, by its clinical name; a tap selects and centres it. */
function StructureSearch({ reg, query, setQuery, onPick }: { reg: Reg | null; query: string; setQuery: (q: string) => void; onPick: (id: string) => void }) {
  const { l } = useT()
  const names = useMemo(() => {
    // every structure with geometry, loaded or not (nerves and cord load lazily: searching only the loaded ones missed them)
    const ids = ALL_IDS
    const seen = new Map<string, string>()
    for (const id of ids) { const n = reg ? fullName(reg, id) : null; if (n && !seen.has(n)) seen.set(n, id) }
    return [...seen].map(([name, id]) => ({ name, id }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reg])
  const norm = (x: string) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  const hits = query.trim().length >= 2 ? names.filter((n) => norm(n.name).includes(norm(query.trim()))).slice(0, 8) : []
  return (
    <div className="nl-vfind">
      <label className="nl-vfind-box"><Search size={16} aria-hidden="true" /><span className="nl-sr">{ux('v3.find', l)}</span>
        <input type="search" value={query} placeholder={ux('v3.find.ph', l)} aria-label={ux('v3.find', l)} onChange={(e) => setQuery(e.target.value)} /></label>
      {query.trim().length >= 2 && (hits.length ? (
        <ul className="nl-vfind-list">{hits.map((h) => (
          <li key={h.id}><button type="button" onClick={() => { setQuery(''); onPick(h.id) }}>{h.name}</button></li>
        ))}</ul>
      ) : <p className="nl-small nl-muted">{ux('v3.find.none', l)}</p>)}
    </div>
  )
}

/** v3 inspector: what was tapped, its role in THIS result, the patient's findings it explains, and what a lesion there causes. */
function Inspector({ min, onExpand, pick, reg, full, resolved, out, exam, viewer, isolated, onIsolate, onClose, path: sel, onPath, onStep }: { min?: boolean; onExpand?: () => void; pick: RegionPick; reg: Reg | null; full: boolean; resolved: ResolvedEntry[]; out?: any; exam?: any;
  viewer: React.RefObject<Neuro3DViewerHandle | null>; isolated: boolean; onIsolate: () => void; onClose: () => void
  path: PathSel | null; onPath: (ids: string[], label: string, line?: boolean) => void; onStep: (d: number) => void }) {
  const { t, l } = useT()
  const unit = pick.unit ?? [pick.id]
  const hits = resolved.filter((r) => r.renderIds.some((id) => unit.includes(id)))
  const ORDER = ['lesion', 'candidate', 'pathway', 'territory', 'spared']
  const best = hits.sort((a, b) => ORDER.indexOf(a.entry.role ?? 'lesion') - ORDER.indexOf(b.entry.role ?? 'lesion'))[0]
  const role = best ? (best.requested.startsWith('terr.') ? 'territory' : best.entry.role ?? 'lesion') : 'none'
  const h = best?.entry.hypothesis ? out?.hypotheses?.find((x: any) => x.id === best.entry.hypothesis) : null
  const explains = h && (role === 'lesion' || role === 'candidate') ? [...new Set((h.explains ?? []).map((p: string) => findingText(p, getAt(exam, p), l)).filter(Boolean))] as string[] : []
  const blurb = blurbOf(pick.id, l)
  const path = sel ? null : pathwayOf(pick.id, new Set([...ALL_IDS, ...(viewer.current?.getRenderable() ?? [])]))
  const [card, setCard] = useState(false)
  return (
    <aside className={`nl-vinsp${full ? ' is-full' : ''}${min ? ' is-min' : ''}`} aria-label={pick.label ?? ''}>
      <header className="nl-vinsp-head">
        <div {...(min && onExpand ? { role: 'button', tabIndex: 0, 'aria-expanded': false, onClick: onExpand, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') onExpand() } } : {})}>
          <h3>{pick.label}</h3>
          <p className="nl-small nl-muted">{SYSTEM_ES[pick.layer ?? ''] ?? ''}{fidelityOf(pick.id, reg as FidelityRegistry | null) === 'schematic'
            ? <span className="nl-vinsp-schem" data-fidelity="schematic"> · {ux('v3.insp.schematic', l)}</span>
            : <span className="nl-vinsp-atlas" data-fidelity="atlas"> · {ux('v3.insp.atlas', l)}</span>}</p>
        </div>
        <button type="button" className="nl-vpanel-x" {...tapProps(onClose)} aria-label={t('common.action.close')} title={t('common.action.close')}><X size={18} aria-hidden="true" /></button>
      </header>
      <p className={`nl-vinsp-role nl-role-tag-${role}`}>{ux(`v3.insp.role.${role}` as UxKey, l)}{h && <> · {hypothesisTitle(h, l)}</>}</p>
      {best?.approx && reg && <p className="nl-small" data-approx>{t('viewer.approxNote', { name: approxNames(reg, best)[0], used: approxNames(reg, best)[1] })}</p>}
      {card && explains.length > 0 && <div className="nl-small"><strong>{ux('v3.insp.explains', l)}:</strong> {explains.join('; ')}</div>}
      {card && blurb && <p className="nl-small">{blurb}</p>}
      <div className="nl-vinsp-actions">
        <button type="button" className="nl-btn nl-btn-tertiary" onClick={() => viewer.current?.focusRegion(unit)}><Crosshair size={16} aria-hidden="true" />{ux('v3.insp.center', l)}</button>
        {path && path.ids.length > 1 && <button type="button" className="nl-btn nl-btn-tertiary" data-pathway={path.key} onClick={() => onPath(path.ids, `${ux('v3.insp.pathway', l)}: ${(pick.label ?? '').replace(/^Vía completa: /, '')}`, path.line !== false)}><Route size={16} aria-hidden="true" />{ux('v3.insp.pathway', l)}</button>}
        <button type="button" className="nl-btn nl-btn-tertiary" aria-pressed={isolated} onClick={onIsolate}><Focus size={16} aria-hidden="true" />{ux('v3.insp.isolate', l)}</button>
        {(blurb || explains.length > 0) && <button type="button" className="nl-btn nl-btn-tertiary" aria-pressed={card} onClick={() => setCard((x) => !x)}><BookOpen size={16} aria-hidden="true" />{l === 'es' ? 'Ficha' : 'Info'}</button>}
      </div>
      {sel && sel.stations.length > 1 && (
        <div className="nl-vtour" role="group" aria-label={ux('v3.tour.title', l)}>
          <button type="button" className="nl-icon-btn" disabled={sel.i === 0} onClick={() => onStep(-1)} aria-label={ux('v3.tour.prev', l)}><ChevronLeft size={20} aria-hidden="true" /></button>
          <p className="nl-vtour-now" aria-live="polite"><small>{ux('v3.tour.station', l, { i: sel.i + 1, n: sel.stations.length })}</small><b>{sel.stations[sel.i]?.name}</b></p>
          <button type="button" className="nl-icon-btn" disabled={sel.i >= sel.stations.length - 1} onClick={() => onStep(1)} aria-label={ux('v3.tour.next', l)}><ChevronRight size={20} aria-hidden="true" /></button>
        </div>
      )}
    </aside>
  )
}
