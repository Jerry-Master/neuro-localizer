import { House, Layers, LocateFixed, Focus } from 'lucide-react'
import { lazy, Suspense, useMemo, useRef, useState } from 'react'
import type { HighlightPayload, LayerUiState, LesionType, Neuro3DViewerHandle, ViewName } from '../../../viewer3d/src/viewer/types'
import { LAYERS } from '../../../viewer3d/src/viewer/layers'
import { useT } from '../app/ctx'
import type { Key } from '../i18n/strings'

const Neuro3DViewer = lazy(() => import('../../../viewer3d/src/viewer/Neuro3DViewer').then((m) => ({ default: m.Neuro3DViewer })))

// Same rule as viewer3d layerDefaults (kept here so the 3D bundle stays lazy-loaded).
function layerDefaults(p: HighlightPayload | null): Record<string, LayerUiState> {
  const doms = new Set([...(p?.regions ?? []), ...(p?.spans ?? [])].map((r) => r.atlas_id.split('.')[0]))
  const out: Record<string, LayerUiState> = {}
  for (const L of LAYERS) {
    if (!L.url) continue
    const inCase = L.domains.some((d) => doms.has(d))
    out[L.key] = { visible: L.key === 'territories' ? inCase : L.key === 'vessels' ? (!p || inCase || doms.has('terr')) : true, opacity: 1 }
  }
  return out
}

const VIEWS: ViewName[] = ['left', 'right', 'superior', 'inferior', 'anterior', 'posterior', 'sagittal']
const ROLES = ['lesion', 'candidate', 'pathway', 'spared'] as const

export function ViewerPanel({ payload, lesionType, compact }: { payload: HighlightPayload | null; lesionType?: LesionType; compact?: boolean }) {
  const { t } = useT()
  const ref = useRef<Neuro3DViewerHandle>(null)
  const [layers, setLayers] = useState<Record<string, LayerUiState> | null>(null)
  const [panel, setPanel] = useState(false)
  const [isolate, setIsolate] = useState(false)
  const [view, setView] = useState<ViewName | null>(null)
  const effective = useMemo(() => {
    if (!payload) return null
    const regions = payload.regions.map((r) => ({ ...r, lesion_type: lesionType ?? 'unspecified' as LesionType }))
    return { ...payload, regions }
  }, [payload, lesionType])
  const cur = layers ?? layerDefaults(effective)
  const roles = new Set((effective?.regions ?? []).map((r) => r.role ?? 'lesion'))
  const hasTerr = (effective?.regions ?? []).some((r) => r.atlas_id.startsWith('terr.'))
  return (
    <div className={`nl-viewer${compact ? ' is-compact' : ''}`}>
      <div className="nl-viewer-canvas">
        <Suspense fallback={<div className="nl-viewer-loading" role="status">…</div>}>
          <Neuro3DViewer ref={ref} payload={effective} layers={cur} isolate={isolate} autoGhost onViewChange={setView} />
        </Suspense>
        {roles.size > 0 && (
          <ul className="nl-legend" aria-label="Leyenda">
            {ROLES.filter((r) => roles.has(r)).map((r) => <li key={r}><span className={`nl-swatch nl-role-${r}`} aria-hidden="true" />{t(`viewer.role.${r}` as Key)}</li>)}
            {hasTerr && <li><span className="nl-swatch nl-role-territory" aria-hidden="true" />{t('viewer.role.territory')}</li>}
          </ul>
        )}
        <div className="nl-viewer-tools" role="toolbar" aria-label={t('viewer.title')}>
          <button type="button" className="nl-tool" aria-expanded={panel} onClick={() => setPanel((p) => !p)} title={t('viewer.structures')}><Layers size={20} aria-hidden="true" /><span>{t('viewer.structures')}</span></button>
          <button type="button" className={`nl-tool${isolate ? ' is-on' : ''}`} aria-pressed={isolate} onClick={() => setIsolate((x) => !x)} title={t('viewer.isolate')}><Focus size={20} aria-hidden="true" /><span>{t('viewer.isolate')}</span></button>
          <button type="button" className="nl-tool" onClick={() => ref.current?.focusLesion()} title={t('viewer.center')} disabled={!effective}><LocateFixed size={20} aria-hidden="true" /><span className="nl-sr">{t('viewer.center')}</span></button>
          <button type="button" className="nl-tool" onClick={() => ref.current?.resetView()} title={t('viewer.reset')}><House size={20} aria-hidden="true" /><span className="nl-sr">{t('viewer.reset')}</span></button>
        </div>
        {panel && (
          <div className="nl-structures" role="dialog" aria-label={t('viewer.structures')}>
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
      <div className="nl-views" role="group" aria-label={t('viewer.views')}>
        <span className="nl-views-label">{t('viewer.views')}</span>
        {VIEWS.map((v) => (
          <button key={v} type="button" className={`nl-chip sm${view === v ? ' is-on' : ''}`} aria-pressed={view === v} onClick={() => ref.current?.setView(v)}>{t(`viewer.view.${v}` as Key)}</button>
        ))}
      </div>
    </div>
  )
}
