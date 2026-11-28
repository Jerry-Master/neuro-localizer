import { useCallback, useEffect, useRef, useState } from 'react'
import { Neuro3DViewer } from './viewer/Neuro3DViewer'
import { LESION_NAMES_ES, roleColor } from './viewer/styles'
import type { HighlightPayload, LesionType, Neuro3DViewerHandle, ResolvedEntry } from './viewer/types'
import { assetUrl } from './viewer/assetUrl'

const CASES = [
  { file: 'demo/ictus-acm-izq.json', name: 'Ictus ACM izquierda (corteza)' },
  { file: 'demo/lacunar-lls-izq.json', name: 'Lacunar lenticuloestriado izq. (territorio profundo)' },
  { file: 'demo/oclusion-m1-izq.json', name: 'Oclusión M1 izq. + territorio (vasos)' },
  { file: 'demo/ids-no-disponibles.json', name: 'Prueba: tronco/médula no disponibles' },
]
const STATUS: Record<ResolvedEntry['status'], string> = { ok: '✓ resaltado', fallback: '↳ fallback', layer_unavailable: '⚠ capa no disponible', unknown_id: '✗ ID desconocido' }

export function App() {
  const q = new URLSearchParams(location.search)
  const [caseFile, setCaseFile] = useState(q.get('case') ?? CASES[0].file)
  const [payload, setPayload] = useState<HighlightPayload | null>(null)
  const [res, setRes] = useState<ResolvedEntry[]>([])
  const [picked, setPicked] = useState<string | null>(null)
  const [credits, setCredits] = useState<string | null>(null)
  const [apiUsed, setApiUsed] = useState(false)
  const viewer = useRef<Neuro3DViewerHandle>(null)

  useEffect(() => {
    setApiUsed(false)
    if (!caseFile) { setPayload(null); return }
    fetch(assetUrl(caseFile)).then(r => r.json()).then(setPayload)
  }, [caseFile])
  const onResolved = useCallback((r: ResolvedEntry[]) => setRes(r), [])
  const onPick = useCallback((id: string, label: string) => setPicked(`${label} (${id})`), [])
  const types = [...new Set(res.filter(r => r.renderIds.length).map(r => (r.entry.lesion_type ?? 'unspecified') as LesionType))]

  const unavailable = [...new Set(res.filter(r => r.status === 'layer_unavailable').map(r => r.layer!))]

  return (
    <div className="app">
      <div className="warn" role="alert">PROTOTIPO — NO APTO PARA USO CLÍNICO</div>
      <div className="main">
        <div className="viewer">
          <Neuro3DViewer ref={viewer} payload={payload} lod={(q.get('lod') as 'high' | 'low') ?? 'auto'} baseMode={q.get('base') === 'territories' ? 'territories' : 'parcels'}
            onResolved={onResolved} onRegionSelected={onPick} />
          {types.length > 0 && <div className="legend">{types.map(t =>
            <span key={t}><i style={{ background: roleColor(t) }} />{LESION_NAMES_ES[t]}</span>)}
            <span><i style={{ background: roleColor(types[0], 'candidate') }} />candidata (atenuado)</span></div>}
          {unavailable.length > 0 && <div className="unavail">⚠ Capa no disponible todavía: {unavailable.join(', ')}</div>}
        </div>
        <aside className="panel">
          <h1>NeuroLoc · Visor 3D</h1>
          <label>Caso demo{' '}
            <select value={caseFile} onChange={e => setCaseFile(e.target.value)}>
              {CASES.map(c => <option key={c.file} value={c.file}>{c.name}</option>)}
              <option value="">(sin resaltado)</option>
            </select>
          </label>
          <div className="row">
            <button onClick={() => { setApiUsed(true); viewer.current?.highlight(['ctx.r.lobe_occipital'], 'hemorrhagic') }}>API: highlight(['ctx.r.lobe_occipital'], 'hemorrhagic')</button>
            <button onClick={() => { setCaseFile(''); viewer.current?.clear() }}>Limpiar</button>
          </div>
          {!apiUsed && payload?.title && <p className="title">{payload.title}</p>}
          <ul className="res">
            {res.map((r, i) => <li key={i} className={r.status}>
              <b>{STATUS[r.status]}</b> <code>{r.requested}</code>
              {r.status === 'fallback' && <> → <code>{r.used}</code></>}
              {r.status === 'layer_unavailable' && <> — {r.layer}</>}
              {r.entry.role && <em> · {r.entry.role}</em>}
            </li>)}
          </ul>
          {picked && <p className="picked">Seleccionado: {picked}</p>}
          <p className="small">Toca/clic sobre la corteza para identificar una región. Arrastra para rotar.{' '}
            <a href="#" onClick={e => { e.preventDefault(); fetch(assetUrl('CREDITS.md')).then(r => r.text()).then(setCredits) }}>Créditos y licencias</a></p>
          {credits && <pre className="credits" onClick={() => setCredits(null)}>{credits}</pre>}
        </aside>
      </div>
    </div>
  )
}
