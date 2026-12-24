import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Neuro3DViewer, layerDefaults, type RegionPick } from './viewer/Neuro3DViewer'
import { LAYERS } from './viewer/layers'
import { Registry, type RegistryJson } from './viewer/registry'
import { LESION_NAMES_ES, ROLE_NAMES_ES, SYS_COLORS, TERRITORY_ROLE_ES, lesionColor, roleColor } from './viewer/styles'
import { Icon } from './viewer/icons'
import type { ContextMode, HighlightPayload, LayerUiState, LesionType, Neuro3DViewerHandle, ResolvedEntry, Role, ViewName } from './viewer/types'
import { assetUrl } from './viewer/assetUrl'

/** Casos de ejemplo con título clínico (diseño 04b A: sin «prueba», sin «ejemplo ilustrativo»). */
const CASES = [
  { file: 'demo/ictus-acm-izq.json', name: 'Ictus isquémico de ACM izquierda, división superior' },
  { file: 'demo/lacunar-lls-izq.json', name: 'Infarto lacunar lenticuloestriado izquierdo' },
  { file: 'demo/oclusion-m1-izq.json', name: 'Oclusión de ACM izquierda, segmento M1' },
  { file: 'demo/tronco-benedikt-izq.json', name: 'Lesión mesencefálica paramediana izquierda (Benedikt)' },
  { file: 'demo/tronco-abducens-izq.json', name: 'Lesión pontina del núcleo del VI izquierdo' },
  { file: 'demo/medula-c5-der.json', name: 'Hemisección medular C5 derecha (Brown-Séquard)' },
  { file: 'demo/cortical-frontoparietal-izq.json', name: 'Lesión cortical frontoparietal izquierda' },
]
const DEBUG_CASES = ['demo/ids-no-disponibles.json', 'demo/perf-combinada.json', 'demo/alineacion-tronco-medula.json']
const STATUS: Record<ResolvedEntry['status'], string> = { ok: 'ok', fallback: 'fallback', layer_unavailable: 'capa no disponible', unknown_id: 'ID desconocido', not_at_level: 'no existe en ese nivel' }
/** Panel «Estructuras» (diseño §8.2 v0.2 / MedBot §3.1): orden y nombres exactos. Cada fila se enlaza con la capa de
 *  layers.ts cuya clave coincide; solo se listan las que tienen malla (url). Sin venas. */
const STRUCTURES: { name: string; keys: string[] }[] = [
  { name: 'Corteza cerebral', keys: ['cortex'] },
  { name: 'Sustancia blanca', keys: ['white', 'white_matter'] },
  { name: 'Núcleos profundos', keys: ['deep'] },
  { name: 'Cerebelo', keys: ['cerebellum'] },
  { name: 'Tronco del encéfalo', keys: ['brainstem'] },
  { name: 'Pares craneales', keys: ['cranial_nerves', 'cn'] },
  { name: 'Médula espinal', keys: ['spinal'] },
  { name: 'Raíces, plexos y nervios', keys: ['pns'] },
  { name: 'Arterias', keys: ['vessels'] },
  { name: 'Territorios arteriales', keys: ['territories'] },
]
const VIEWS: { v: ViewName; name: string }[] = [
  { v: 'left', name: 'Lateral izq.' }, { v: 'right', name: 'Lateral der.' }, { v: 'superior', name: 'Superior' }, { v: 'inferior', name: 'Inferior' },
  { v: 'anterior', name: 'Anterior' }, { v: 'posterior', name: 'Posterior' }, { v: 'sagittal', name: 'Sagital medio' }, { v: 'neuraxis', name: 'Neuroeje' },
]
const CONTEXTS: { v: ContextMode; name: string }[] = [{ v: 'solid', name: 'Sólido' }, { v: 'translucent', name: 'Translúcido' }, { v: 'outline', name: 'Contorno' }]
const LEVEL_RE = /\s(?:[CTLS]\d{1,2}|Co1)\b/

const q = new URLSearchParams(location.search)
const DEBUG = q.get('debug') === '1'
const cleanTitle = (t?: string) => (t ?? '').replace(/\s*\([^)]*\)/g, '').replace(/^[^:]{1,12}:\s*/, '').trim()

interface Item { key: string; name: string; ids?: string[]; type?: LesionType; role: Role }

export function App() {
  const [caseFile, setCaseFile] = useState(q.get('case') ?? CASES[0].file)
  const [payload, setPayload] = useState<HighlightPayload | null>(null)
  const [caseError, setCaseError] = useState(false)
  const [caseAttempt, setCaseAttempt] = useState(0)
  const [registry, setRegistry] = useState<Registry | null>(null)
  const [res, setRes] = useState<ResolvedEntry[]>([])
  const [pick, setPick] = useState<RegionPick | null>(null)
  const [layerUi, setLayerUi] = useState<Record<string, LayerUiState>>(() => layerDefaults(null))
  const [context, setContext] = useState<ContextMode>('solid')
  const [autoGhost, setAutoGhost] = useState(true)
  const [isolate, setIsolate] = useState(false)
  const [view, setView] = useState<ViewName | null>(null)
  const [panel, setPanel] = useState<'layers' | 'views' | null>(null)
  const [showOpacity, setShowOpacity] = useState(false)
  const [legendOpen, setLegendOpen] = useState(() => window.innerWidth >= 720)
  const [credits, setCredits] = useState<string | null>(null)
  const viewer = useRef<Neuro3DViewerHandle>(null)

  useEffect(() => { fetch(assetUrl('registry.json')).then(r => r.json()).then((j: RegistryJson) => setRegistry(new Registry(j))).catch(() => {}) }, [])
  useEffect(() => {
    setCaseError(false); setPick(null); setIsolate(false)
    if (!caseFile) { setPayload(null); setLayerUi(layerDefaults(null)); return }
    fetch(assetUrl(caseFile)).then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json() })
      .then((p: HighlightPayload) => { setPayload(p); setLayerUi(layerDefaults(p)) })
      .catch(e => { console.error('[neurospot] caso', e); setCaseError(true) })
  }, [caseFile, caseAttempt])
  const onResolved = useCallback((r: ResolvedEntry[]) => setRes(r), [])
  const onPick = useCallback((p: RegionPick | null) => setPick(p), [])
  const onView = useCallback((v: ViewName | null) => setView(v), [])

  const name = useCallback((id: string) => registry?.label(id) ?? null, [registry])
  // resumen clínico: agrupado por rol, deduplicado por nombre; tramos medulares resumidos en una línea
  const summary = useMemo(() => {
    const by: Record<Role, Item[]> = { lesion: [], candidate: [], pathway: [], spared: [] }
    const terr: Item[] = []; const seen = new Set<string>()
    const push = (list: Item[], it: Item) => { const k = it.role + it.name; if (!seen.has(k)) { seen.add(k); list.push(it) } }
    for (const e of payload?.regions ?? []) {
      const n = name(e.atlas_id); if (!n) continue
      const role = (e.role ?? 'lesion') as Role
      const r = res.find(x => x.requested === e.atlas_id)
      const it: Item = { key: e.atlas_id, name: n, ids: r?.renderIds.length ? r.renderIds : undefined, type: e.lesion_type, role }
      push(e.atlas_id.startsWith('terr.') ? terr : by[role], it)
    }
    for (const s of payload?.spans ?? []) {
      const [, lat, tract] = s.atlas_id.split('.')
      const n = name(`sc.${s.from}.${lat}.${tract}`); if (!n) continue
      const ids = res.filter(x => x.entry === s || (x.requested.startsWith('sc.') && x.requested.endsWith(`.${lat}.${tract}`))).flatMap(x => x.renderIds)
      push(by[(s.role ?? 'pathway') as Role], { key: s.atlas_id, name: `${n.replace(LEVEL_RE, '')} (${s.from.toUpperCase()}–${s.to.toUpperCase()})`, ids: ids.length ? ids : undefined, type: s.lesion_type, role: (s.role ?? 'pathway') as Role })
    }
    return { ...by, terr }
  }, [payload, res, name])
  // naturaleza de la lesión: solo si se indicó (≠ unspecified); si no, color único --nl-lesion-default y sin leyenda de tipos
  const indicatedTypes = useMemo(() => [...new Set([...summary.lesion, ...summary.candidate, ...summary.pathway, ...summary.terr]
    .map(i => i.type).filter((t): t is LesionType => !!t && t !== 'unspecified'))], [summary])
  const legendType: LesionType = indicatedTypes.length === 1 ? indicatedTypes[0] : 'unspecified'
  const rolesPresent = useMemo(() => (['lesion', 'pathway', 'candidate', 'spared'] as Role[]).filter(r =>
    res.some(x => (x.entry.role ?? 'lesion') === r && x.renderIds.length && !x.requested.startsWith('terr.'))), [res])
  const caseName = CASES.find(c => c.file === caseFile)?.name ?? cleanTitle(payload?.title)
  const meshLayers = STRUCTURES.flatMap(st => { const l = LAYERS.find(x => x.url && st.keys.includes(x.key)); return l ? [{ key: l.key, name: st.name }] : [] })
  const pickRoles = useMemo(() => pick ? [...new Set(res.filter(r => r.renderIds.includes(pick.id)).map(r => (r.entry.role ?? 'lesion') as Role))] : [], [pick, res])

  const setLayer = (k: string, patch: Partial<LayerUiState>) => setLayerUi(s => ({ ...s, [k]: { ...(s[k] ?? { visible: true, opacity: 1 }), ...patch } }))
  const toggle = (p: 'layers' | 'views') => setPanel(x => x === p ? null : p)
  const focus = (it: Item) => it.ids && viewer.current?.focusRegion(it.ids)

  const layerPanel = (
    <div className="pnl" role="dialog" aria-label="Estructuras">
      <div className="pnl-h"><h2>Estructuras</h2><button type="button" className="ibtn" aria-label="Cerrar" onClick={() => setPanel(null)}><Icon name="x" size={20} /></button></div>
      <ul className="layers">
        {meshLayers.map(l => { const st = layerUi[l.key] ?? { visible: false, opacity: 1 }; return (
          <li key={l.key}>
            <button type="button" className="lrow" aria-pressed={st.visible} onClick={() => setLayer(l.key, { visible: !st.visible })}>
              <i className="sw" style={{ background: SYS_COLORS[l.key] }} />
              <span>{l.name}</span>
              <Icon name={st.visible ? 'eye' : 'eye-off'} size={20} />
            </button>
            {showOpacity && <label className="opa"><span>Opacidad</span>
              <input type="range" min={0} max={100} step={5} value={Math.round(st.opacity * 100)} disabled={!st.visible}
                onChange={e => setLayer(l.key, { opacity: +e.target.value / 100 })} aria-label={`Opacidad de ${l.name}`} /></label>}
          </li>) })}
      </ul>
      {layerUi.territories?.visible && meshLayers.some(l => l.key === 'territories') && <p className="muted">Territorios: patrones de localización; no indican la causa.</p>}
      <p className="lbl">Estructuras no implicadas</p>
      <div className="seg" role="radiogroup" aria-label="Estructuras no implicadas">
        {CONTEXTS.map(c => <button key={c.v} type="button" role="radio" aria-checked={context === c.v} onClick={() => setContext(c.v)}>{c.name}</button>)}
      </div>
      <label className="sw-row"><input type="checkbox" checked={autoGhost} onChange={e => setAutoGhost(e.target.checked)} />
        <span>Corteza translúcida si la lesión es profunda</span></label>
      <button type="button" className="tbtn" aria-expanded={showOpacity} onClick={() => setShowOpacity(v => !v)}>
        <Icon name="sliders-horizontal" size={20} />{showOpacity ? 'Ocultar opacidad' : 'Más: opacidad por capa'}</button>
    </div>
  )
  const viewChips = (cls: string) => (
    <div className={cls} role="toolbar" aria-label="Vista">
      {VIEWS.map(v => <button key={v.v} type="button" aria-pressed={view === v.v} onClick={() => viewer.current?.setView(v.v)}>{v.name}</button>)}
    </div>
  )
  const legend = rolesPresent.length > 0 && panel !== 'layers' && (
    <div className={'legend' + (legendOpen ? '' : ' closed')}>
      <button type="button" className="legend-h" aria-expanded={legendOpen} onClick={() => setLegendOpen(o => !o)}>
        Leyenda <Icon name="chevron-down" size={16} /></button>
      {legendOpen && <ul>
        {indicatedTypes.length > 0 && indicatedTypes.map(t => <li key={t}><i style={{ background: lesionColor(t) }} />{LESION_NAMES_ES[t]}</li>)}
        {rolesPresent.map(r => <li key={r}><i style={{ background: roleColor(legendType, r) }} />{ROLE_NAMES_ES[r]}</li>)}
        {summary.terr.some(i => i.ids) && <li><i style={{ background: roleColor(legendType, 'candidate') }} />{TERRITORY_ROLE_ES}</li>}
      </ul>}
    </div>
  )
  const list = (items: Item[]) => <ul className="items">{items.map(it => <li key={it.key + it.role}>
    {it.ids ? <button type="button" onClick={() => focus(it)}><i className="dot" style={{ background: roleColor(it.type, it.role) }} />
      <span>{it.name}</span><Icon name="locate-fixed" size={18} /></button>
      : <span className="muted-row"><i className="dot" style={{ background: roleColor(it.type, it.role) }} />{it.name}</span>}
  </li>)}</ul>

  return (
    <div className="app">
      <header className="hdr">
        <div className="brand">neurospot <span>Resultado</span></div>
        <label className="case"><span className="n3d-sr">Caso de ejemplo</span>
          <select value={caseFile} onChange={e => setCaseFile(e.target.value)} aria-label="Caso de ejemplo">
            {CASES.map(c => <option key={c.file} value={c.file}>{c.name}</option>)}
            {DEBUG && DEBUG_CASES.map(f => <option key={f} value={f}>{f}</option>)}
            {DEBUG && <option value="">(sin resaltado)</option>}
          </select>
        </label>
      </header>

      <main className="main">
        <section className="stage" aria-label="Visor 3D">
          <div className="canvas-wrap">
            <Neuro3DViewer ref={viewer} payload={payload} debug={DEBUG} lod={(q.get('lod') as 'high' | 'low') ?? 'auto'}
              layers={layerUi} context={context} autoGhost={autoGhost} isolate={isolate}
              onResolved={onResolved} onRegionSelected={onPick} onViewChange={onView} />
            {legend}
            <div className="vbar" role="toolbar" aria-label="Controles del visor">
              <button type="button" aria-pressed={panel === 'layers'} onClick={() => toggle('layers')}><Icon name="layers" /><span>Estructuras</span></button>
              <button type="button" className="only-m" aria-pressed={panel === 'views'} onClick={() => toggle('views')}><Icon name="rotate-3d" /><span>Vistas</span></button>
              <button type="button" aria-pressed={isolate} onClick={() => setIsolate(v => !v)}><Icon name="focus" /><span>Aislar</span></button>
              <button type="button" className="only-d" onClick={() => viewer.current?.focusLesion()}><Icon name="locate-fixed" /><span>Centrar lesión</span></button>
              <button type="button" onClick={() => viewer.current?.resetView()}><Icon name="home" /><span>Restablecer</span></button>
            </div>
            {panel === 'layers' && <div className="popover only-d">{layerPanel}</div>}
            {viewChips('views only-d')}
          </div>
        </section>

        <aside className="side">
          {panel && <div className="sheet only-m">
            {panel === 'layers' ? layerPanel : <div className="pnl" role="dialog" aria-label="Vista">
              <div className="pnl-h"><h2>Vista</h2><button type="button" className="ibtn" aria-label="Cerrar" onClick={() => setPanel(null)}><Icon name="x" size={20} /></button></div>
              {viewChips('views-grid')}
              <button type="button" className="tbtn" onClick={() => viewer.current?.focusLesion()}><Icon name="locate-fixed" size={20} />Centrar en la lesión</button>
            </div>}
          </div>}
          <div className={'card' + (panel ? ' hide-m' : '')}>
            {caseError ? <div className="inline-notice" role="alert"><Icon name="triangle-alert" size={20} />
              <p>No se ha podido cargar el caso. Inténtalo de nuevo.</p><button type="button" onClick={() => setCaseAttempt(a => a + 1)}>Reintentar</button></div>
              : <>
                <div><p className="lbl">Caso de ejemplo</p><h1>{caseName}</h1></div>
                {pick && pick.label && <div className="picked" aria-live="polite">
                  <p className="lbl">Estructura seleccionada</p>
                  <p className="pname">{pick.label}{DEBUG && <code> {pick.id}</code>}</p>
                  {pick.territoryLabel && (layerUi.territories?.visible) && <p className="muted">{pick.territoryLabel}</p>}
                  {pickRoles.length > 0 && <p className="muted">{pickRoles.map(r => ROLE_NAMES_ES[r]).join(' · ')}</p>}
                  <div className="row"><button type="button" className="tbtn" onClick={() => viewer.current?.focusRegion(pick.id)}><Icon name="locate-fixed" size={20} />Enfocar</button>
                    <button type="button" className="tbtn" onClick={() => setPick(null)}><Icon name="x" size={20} />Cerrar</button></div>
                </div>}
                {summary.lesion.length > 0 && <section><p className="lbl">Localización</p>{list(summary.lesion)}</section>}
                {summary.terr.length > 0 && <section><p className="lbl">{TERRITORY_ROLE_ES}</p>{list(summary.terr)}</section>}
                {indicatedTypes.length > 0 && <section><p className="lbl">Naturaleza de la lesión (indicada por ti)</p>
                  <div className="chips">{indicatedTypes.map(t => <span key={t} className="chip chip-ctx"><i style={{ background: lesionColor(t) }} />{LESION_NAMES_ES[t]}</span>)}</div></section>}
                {summary.pathway.length > 0 && <section><p className="lbl">Vías implicadas</p>{list(summary.pathway.slice(0, 4))}
                  {summary.pathway.length > 4 && <p className="muted">y {summary.pathway.length - 4} más</p>}</section>}
                {summary.candidate.length > 0 && <details><summary>Otras posibilidades ({summary.candidate.length})</summary>{list(summary.candidate)}</details>}
                {summary.spared.length > 0 && <details><summary>{ROLE_NAMES_ES.spared} ({summary.spared.length})</summary>{list(summary.spared)}</details>}
              </>}
            <p className="proto"><Icon name="info" size={16} /><span>Prototipo de investigación, no apto para uso clínico. No sustituye el juicio clínico. Pendiente de validación por neurología.</span></p>
            {DEBUG && <DebugPanel res={res} viewer={viewer} credits={credits} setCredits={setCredits} />}
          </div>
        </aside>
      </main>
    </div>
  )
}

/** Solo con ?debug=1: estados de resolución con IDs, API, avisos de capa y créditos. */
function DebugPanel({ res, viewer, credits, setCredits }: { res: ResolvedEntry[]; viewer: React.RefObject<Neuro3DViewerHandle | null>; credits: string | null; setCredits: (s: string | null) => void }) {
  const unavailable = [...new Set(res.filter(r => r.status === 'layer_unavailable').map(r => r.layer!))]
  return (
    <details className="debug" open>
      <summary>Depuración</summary>
      <div className="row">
        <button type="button" onClick={() => viewer.current?.highlight(['ctx.r.lobe_occipital'], 'hemorrhagic')}>API: highlight(['ctx.r.lobe_occipital'], 'hemorrhagic')</button>
        <button type="button" onClick={() => viewer.current?.clear()}>clear()</button>
      </div>
      {unavailable.length > 0 && <p className="warn-d">Capa no disponible: {unavailable.join(', ')}</p>}
      <ul className="res">{res.map((r, i) => <li key={i} className={r.status}><b>{STATUS[r.status]}</b> <code>{r.requested}</code>
        {r.status === 'fallback' && <> → <code>{r.used}</code></>}{r.entry.role && <em> · {r.entry.role}</em>}</li>)}</ul>
      <button type="button" onClick={() => credits ? setCredits(null) : fetch(assetUrl('CREDITS.md')).then(r => r.text()).then(setCredits)}>Créditos y licencias</button>
      {credits && <pre className="credits">{credits}</pre>}
    </details>
  )
}
