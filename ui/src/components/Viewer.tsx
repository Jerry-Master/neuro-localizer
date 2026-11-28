import { ChevronRight, Focus, House, Info, Layers, LocateFixed, X } from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { HighlightPayload, LayerUiState, LesionType, Neuro3DViewerHandle, ResolvedEntry, ViewName } from '../../../viewer3d/src/viewer/types'
import { LAYERS, layerDefaults } from '../../../viewer3d/src/viewer/layers'   // single default-layers rule (also for the standalone viewer)
import { useT } from '../app/ctx'
import { loadRegistry } from '../engine/run'
import type { Key } from '../i18n/strings'
import { captionMore, captionTitle, fullName, lesionCaption, type Reg } from '../result/caption'

const Neuro3DViewer = lazy(() => import('../../../viewer3d/src/viewer/Neuro3DViewer').then((m) => ({ default: m.Neuro3DViewer })))

const VIEWS: ViewName[] = ['left', 'right', 'superior', 'inferior', 'anterior', 'posterior', 'sagittal']
const ROLES = ['lesion', 'candidate', 'pathway', 'spared'] as const
const HINT_MS = 5000

export function ViewerPanel({ payload, lesionType, compact }: { payload: HighlightPayload | null; lesionType?: LesionType; compact?: boolean }) {
  const { t, l } = useT()
  const ref = useRef<Neuro3DViewerHandle>(null)
  const viewsRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const panelBtnRef = useRef<HTMLButtonElement>(null)
  const [layers, setLayers] = useState<Record<string, LayerUiState> | null>(null)
  const [panel, setPanel] = useState(false)
  const [isolate, setIsolate] = useState(false)
  const [view, setView] = useState<ViewName | null>(null)
  const [hint, setHint] = useState(true)
  const [reg, setReg] = useState<Reg | null>(null)
  const [resolved, setResolved] = useState<ResolvedEntry[]>([])
  const [atEnd, setAtEnd] = useState(false)
  const coarse = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches

  // Structures panel: closed by default and for every new case; closes on Esc and on a pointerdown outside it.
  useEffect(() => { setPanel(false); setLayers(null) }, [payload])
  useEffect(() => {
    if (!panel) return
    const down = (e: PointerEvent) => { const t = e.target as Node; if (!panelRef.current?.contains(t) && !panelBtnRef.current?.contains(t)) setPanel(false) }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setPanel(false); panelBtnRef.current?.focus() } }
    document.addEventListener('pointerdown', down); document.addEventListener('keydown', key)
    return () => { document.removeEventListener('pointerdown', down); document.removeEventListener('keydown', key) }
  }, [panel])
  useEffect(() => { loadRegistry().then((r) => setReg(r as Reg)) }, [])
  useEffect(() => { setHint(true); const id = window.setTimeout(() => setHint(false), HINT_MS); return () => window.clearTimeout(id) }, [payload])
  const onResolved = useCallback((r: ResolvedEntry[]) => setResolved(r), [])
  const updateEnd = useCallback(() => { const el = viewsRef.current; if (el) setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 4) }, [])
  useEffect(() => { updateEnd(); window.addEventListener('resize', updateEnd); return () => window.removeEventListener('resize', updateEnd) }, [updateEnd])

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

  return (
    <div className={`nl-viewer${compact ? ' is-compact' : ''}${hint ? ' has-hint' : ''}`}>
      {caption && (
        <div className="nl-viewer-caption">
          <small>{captionTitle(l)}</small>
          <strong>{caption.name}{caption.more > 0 && <> <span className="nl-more-count">{captionMore(caption.more, l)}</span></>}</strong>
        </div>
      )}
      <div className="nl-viewer-canvas">
        <Suspense fallback={<div className="nl-viewer-loading" role="status">…</div>}>
          <Neuro3DViewer ref={ref} payload={effective} layers={cur} isolate={isolate} autoGhost onViewChange={setView} onResolved={onResolved} />
        </Suspense>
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
        <div className="nl-viewer-tools" role="toolbar" aria-label={t('viewer.title')}>
          <button type="button" ref={panelBtnRef} className="nl-tool" aria-expanded={panel} onClick={() => setPanel((p) => !p)} title={t('viewer.structures')}><Layers size={20} aria-hidden="true" /><span>{t('viewer.structures')}</span></button>
          <button type="button" className={`nl-tool${isolate ? ' is-on' : ''}`} aria-pressed={isolate} onClick={() => setIsolate((x) => !x)} title={t('viewer.isolate')}><Focus size={20} aria-hidden="true" /><span>{t('viewer.isolate')}</span></button>
          <button type="button" className="nl-tool" onClick={() => ref.current?.focusLesion()} title={t('viewer.center')} disabled={!effective}><LocateFixed size={20} aria-hidden="true" /><span className="nl-sr">{t('viewer.center')}</span></button>
          <button type="button" className="nl-tool" onClick={() => ref.current?.resetView()} title={t('viewer.reset')}><House size={20} aria-hidden="true" /><span className="nl-sr">{t('viewer.reset')}</span></button>
        </div>
        {panel && (
          <div className="nl-structures" ref={panelRef} role="dialog" aria-label={t('viewer.structures')}>
            <h3>{t('viewer.structures')}</h3>
            {LAYERS.filter((L) => L.url).map((L) => (
              <label key={L.key} className="nl-switch-row">
                <span className={`nl-swatch nl-sys-${L.key}`} aria-hidden="true" />
                <span>{t(`viewer.layer.${L.key}` as Key)}</span>
                <input type="checkbox" checked={cur[L.key]?.visible ?? false} onChange={(e) => setLayers({ ...cur, [L.key]: { visible: e.target.checked, opacity: cur[L.key]?.opacity ?? 1 } })} />
              </label>
            ))}
            <p className="nl-muted nl-small">{t('viewer.territoryHelp')}</p>
          </div>
        )}
      </div>
      {noModel && <p className="nl-notice nl-notice-info nl-viewer-note" role="status"><Info size={16} aria-hidden="true" />{t('viewer.noModel', { name: noModel.charAt(0).toLowerCase() + noModel.slice(1) })}</p>}
      <div className={`nl-views-wrap${atEnd ? ' is-end' : ''}`}>
        <div className="nl-views" ref={viewsRef} onScroll={updateEnd} role="group" aria-label={t('viewer.views')}>
          <span className="nl-views-label">{t('viewer.views')}</span>
          {VIEWS.map((v) => (
            <button key={v} type="button" className={`nl-chip sm${view === v ? ' is-on' : ''}`} aria-pressed={view === v} onClick={() => ref.current?.setView(v)}>{t(`viewer.view.${v}` as Key)}</button>
          ))}
        </div>
        <button type="button" className="nl-views-next" aria-label={t('viewer.scrollViews')} tabIndex={atEnd ? -1 : 0} onClick={() => viewsRef.current?.scrollBy({ left: 180, behavior: 'smooth' })}><ChevronRight size={18} aria-hidden="true" /></button>
      </div>
    </div>
  )
}
