// Clinical review of the rule base (v3). Every localization rule rendered as a readable decision tree, with what it explains,
// what counts against it, its discriminators and frequency weight. A clinician marks each rule «conforme / objeción / dudas»
// with a comment; the review stays in this browser and is exported as JSON or CSV for the engineering team.
// «Probar con un caso» evaluates every rule against an example exam and colours each condition true/false.
import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Download, FlaskConical } from 'lucide-react'
import { DERIVE, DISCRIMINATORS, LOCALIZE, RULESET_VERSION, ENGINE_VERSION, RANK_RULE } from '../../../algo/src/index.ts'
import { EXAMPLES, EXAMPLE_GROUPS } from '../app/examples'
import { condToNode, globLabel, nodeText, templateText, type Node } from '../result/explain'
import { loadRegistry, runTrace } from '../engine/run'
import type { Locale } from '../catalog/types'

type Verdict = 'ok' | 'objection' | 'unsure'
type Review = Record<string, { verdict?: Verdict; comment?: string; at?: string }>
const KEY = `nl.review.v1.${RULESET_VERSION}`
const load = (): Review => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') } catch { return {} } }
const LEVEL_ES: Record<string, string> = {
  cortex: 'Corteza', hemisphere: 'Hemisferio', subcortical: 'Subcortical', brainstem: 'Tronco del encéfalo', cerebellum: 'Cerebelo', spinal_cord: 'Médula espinal',
  root: 'Raíz', plexus: 'Plexo', peripheral_nerve: 'Nervio periférico', cranial_nerve: 'Par craneal', visual_pathway: 'Vía visual', nmj: 'Unión neuromuscular', muscle: 'Músculo',
  cns_unspecified: 'SNC (aproximada)', pns_unspecified: 'SNP (aproximada)', undetermined: 'No determinable',
}
const STATUS_ES: Record<string, string> = { approved: 'Validada', corrected_pending_recheck: 'Corregida, pendiente de recomprobar', pending: 'Pendiente de validar' }
const KIND_ES: Record<string, string> = { hard: 'Contradicción fuerte (penaliza ×3)', incompatible: 'Hallazgo incompatible', soft: 'Esperado alterado y está normal (penaliza ×0,5)' }

function Tree({ n, l, traced }: { n: Node; l: Locale; traced: boolean }) {
  const cls = traced && n.ok !== undefined ? (n.ok ? ' is-true' : ' is-false') : ''
  const kids = n.children ?? []
  return (
    <li className={`rv-node rv-${n.op}${cls}`}>
      <span className="rv-node-text">{traced && n.ok !== undefined && <b className="rv-mark" aria-label={n.ok ? 'se cumple' : 'no se cumple'}>{n.ok ? '✓' : '✗'}</b>}{nodeText(n, l)}</span>
      {kids.length > 0 && <ul>{kids.map((k, i) => <Tree key={i} n={k} l={l} traced={traced} />)}</ul>}
    </li>
  )
}

function RuleCard({ r, l, rev, setRev, trace, names }: { r: any; l: Locale; rev: Review[string] | undefined; setRev: (v: Review[string]) => void; trace: any[] | null; names: Map<string, string> }) {
  const tr = trace?.filter((t) => t.rule_id === r.id) ?? []
  const firedSides = tr.filter((t) => t.fired).map((t) => t.side ?? '—')
  const shown = tr.find((t) => t.fired) ?? tr[0]
  const tree: Node = shown ? shown.tree : condToNode(r.when)
  const tpls = [r.hyp, ...(r.variants ?? []).map((v: any) => ({ ...r.hyp, ...v.set }))]
  const explains = [...new Set(tpls.flatMap((t: any) => t.explains).filter((g: string) => !g.includes('{ROOT_MUSCLES}')).map((g: string) => globLabel(g, l)))]
  const discs = r.hyp.discriminators ?? []
  const hl = [...new Set<string>(r.hyp.highlight.map((h: any) => names.get(h.atlas_id.replace(/\{s\}/g, 'l').replace(/\{o\}/g, 'r').replace(/\{root\}/g, (r.root ?? 'c5').toLowerCase())) ?? ''))].filter(Boolean)
  return (
    <article className={`rv-card${trace ? (firedSides.length ? ' is-fired' : ' is-silent') : ''}`} id={r.id}>
      <header className="rv-card-head">
        <div>
          <h3>{templateText(r.hyp.structure.es, l)}</h3>
          <p className="rv-meta"><span className="rv-chip">{LEVEL_ES[r.hyp.level] ?? r.hyp.level}</span><span className={`rv-chip rv-st-${r.validation}`}>{STATUS_ES[r.validation]}</span>
            <span className="rv-chip">Frecuencia {r.hyp.prior >= 1 ? 'alta' : r.hyp.prior <= -0.5 ? 'baja' : 'media'} ({r.hyp.prior > 0 ? '+' : ''}{r.hyp.prior})</span>
            {r.coarse && <span className="rv-chip">Red de seguridad (aproximada)</span>}<code className="rv-id">{r.id}</code></p>
        </div>
        {trace && <span className={`rv-fired${firedSides.length ? ' is-yes' : ''}`}>{firedSides.length ? `Se activa${firedSides[0] !== '—' ? ` (síntomas ${firedSides.map((s) => (s === 'L' ? 'izq.' : s === 'R' ? 'der.' : s)).join(', ')})` : ''}` : 'No se activa'}</span>}
      </header>
      <div className="rv-grid">
        <section><h4>Se activa si…</h4><ul className="rv-tree"><Tree n={tree} l={l} traced={!!shown} /></ul>
          {r.forEach === 'side' && <p className="rv-note">Se evalúa por separado para cada lado del cuerpo; «del lado estudiado» es ese lado.</p>}</section>
        <section>
          <h4>Explica</h4><p className="rv-list">{explains.join(' · ') || '—'}</p>
          {r.hyp.contradicts.length > 0 && <><h4>En contra</h4><ul className="rv-plain">{r.hyp.contradicts.map((c: any, i: number) => <li key={i}><b>{KIND_ES[c.kind]}:</b> {nodeText(condToNode(c.when), l)}</li>)}</ul></>}
          {discs.length > 0 && <><h4>Discriminadores</h4><ul className="rv-plain">{discs.map((d: any) => <li key={d.id}><span className={d.weight > 0 ? 'rv-pro' : 'rv-con'}>{d.weight > 0 ? '+' : ''}{d.weight}</span> {DISCRIMINATORS[d.id]?.[l] ?? d.id}</li>)}</ul></>}
          {hl.length > 0 && <><h4>Se resalta en 3D</h4><p className="rv-list">{hl.join(' · ')}</p></>}
          <h4>Texto del razonamiento</h4><p className="rv-quote">{templateText(r.text.es, l)}</p>
        </section>
      </div>
      <footer className="rv-review" role="group" aria-label={`Revisión de ${r.id}`}>
        {(['ok', 'objection', 'unsure'] as Verdict[]).map((v) => (
          <button key={v} type="button" aria-pressed={rev?.verdict === v} className={`rv-verdict rv-v-${v}${rev?.verdict === v ? ' is-on' : ''}`}
            onClick={() => setRev({ ...rev, verdict: rev?.verdict === v ? undefined : v, at: new Date().toISOString() })}>{v === 'ok' ? 'Conforme' : v === 'objection' ? 'Objeción' : 'Dudas'}</button>
        ))}
        <textarea placeholder="Comentario clínico (qué cambiarías y por qué)" value={rev?.comment ?? ''} onChange={(e) => setRev({ ...rev, comment: e.target.value, at: new Date().toISOString() })} rows={2} />
      </footer>
    </article>
  )
}

export function ReviewApp() {
  const l: Locale = 'es'
  const [rev, setRevAll] = useState<Review>(load)
  const [q, setQ] = useState('')
  const [level, setLevel] = useState('')
  const [status, setStatus] = useState('')
  const [showCoarse, setShowCoarse] = useState(false)
  const [caseId, setCaseId] = useState('')
  const [exam, setExam] = useState<any>(null)
  const [names, setNames] = useState(new Map<string, string>())
  useEffect(() => { loadRegistry().then((r: any) => setNames(new Map((r.regions ?? []).map((x: any) => [x.id, x.name_es])))) }, [])
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(rev)) } catch { /* private mode */ } }, [rev])
  useEffect(() => { const ex = EXAMPLES.find((e) => e.id === caseId); if (!ex) { setExam(null); return } ex.load().then(setExam) }, [caseId])
  const trace = useMemo(() => (exam ? runTrace(exam) : null), [exam])
  const rules = (LOCALIZE as any[]).filter((r) => (showCoarse || !r.coarse) && (!level || r.hyp.level === level) && (!status || r.validation === status)
    && (!q || `${r.id} ${r.hyp.structure.es} ${r.text.es}`.toLowerCase().includes(q.toLowerCase())))
  const total = (LOCALIZE as any[]).filter((r) => showCoarse || !r.coarse).length
  const done = Object.values(rev).filter((x) => x.verdict).length
  const exportFile = (kind: 'json' | 'csv') => {
    const items = (LOCALIZE as any[]).map((r) => ({ rule_id: r.id, structure: r.hyp.structure.es, validation_status: r.validation, verdict: rev[r.id]?.verdict ?? '', comment: rev[r.id]?.comment ?? '', at: rev[r.id]?.at ?? '' }))
    const body = kind === 'json' ? JSON.stringify({ ruleset_version: RULESET_VERSION, engine_version: ENGINE_VERSION, exported_at: new Date().toISOString(), items }, null, 2)
      : ['rule_id;structure;validation_status;verdict;comment;at', ...items.map((i) => [i.rule_id, i.structure, i.validation_status, i.verdict, i.comment, i.at].map((x) => `"${String(x).replaceAll('"', '""')}"`).join(';'))].join('\n')
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([body], { type: kind === 'json' ? 'application/json' : 'text/csv' }))
    a.download = `neuroloc-revision-reglas-${RULESET_VERSION}.${kind}`; a.click(); URL.revokeObjectURL(a.href)
  }
  return (
    <div className="rv-app">
      <header className="rv-head">
        <a className="rv-back" href="./"><ArrowLeft size={18} aria-hidden="true" />Volver a la exploración</a>
        <h1>Revisión clínica de las reglas</h1>
        <p className="rv-sub">Motor {ENGINE_VERSION} · reglas {RULESET_VERSION} · {(LOCALIZE as any[]).length} reglas de localización y {(DERIVE as any[]).length} de signos. Prototipo, no apto para uso clínico.</p>
        <p className="rv-sub">Cómo puntúa: {RANK_RULE.id ? 'más hallazgos explicados − sin explicar − 3 × contradicción fuerte − incompatibles − 0,5 × esperados normales + discriminadores; la frecuencia solo desempata.' : ''}</p>
        <div className="rv-bar">
          <span className="rv-progress" aria-live="polite"><b>{done}</b> de {total} revisadas</span>
          <button type="button" className="nl-btn nl-btn-secondary" onClick={() => exportFile('json')}><Download size={16} aria-hidden="true" />Exportar JSON</button>
          <button type="button" className="nl-btn nl-btn-secondary" onClick={() => exportFile('csv')}><Download size={16} aria-hidden="true" />Exportar CSV</button>
        </div>
      </header>
      <div className="rv-filters">
        <input type="search" placeholder="Buscar (estructura, texto o código)" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar regla" />
        <select value={level} onChange={(e) => setLevel(e.target.value)} aria-label="Nivel"><option value="">Todos los niveles</option>{Object.entries(LEVEL_ES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Estado"><option value="">Cualquier estado</option>{Object.entries(STATUS_ES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <label className="rv-check"><input type="checkbox" checked={showCoarse} onChange={(e) => setShowCoarse(e.target.checked)} />Incluir reglas aproximadas</label>
        <label className="rv-case"><FlaskConical size={16} aria-hidden="true" />Probar con un caso:
          <select value={caseId} onChange={(e) => setCaseId(e.target.value)} aria-label="Caso de ejemplo"><option value="">— ninguno —</option>{EXAMPLE_GROUPS.map((g) => <optgroup key={g.id} label={g.es}>{g.items.map((e) => <option key={e.id} value={e.id}>{e.name?.es}</option>)}</optgroup>)}</select></label>
      </div>
      <main className="rv-list-wrap">
        <p className="rv-count">{rules.length} reglas{trace ? ` · ${rules.filter((r) => trace.some((t: any) => t.rule_id === r.id && t.fired)).length} se activan con el caso` : ''}</p>
        {rules.map((r) => <RuleCard key={r.id} r={r} l={l} rev={rev[r.id]} setRev={(v) => setRevAll((s) => ({ ...s, [r.id]: v }))} trace={trace} names={names} />)}
      </main>
    </div>
  )
}
