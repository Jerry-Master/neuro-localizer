// Clinical review of the rule base (v3, design «Cota»). The task is split into small rules that can be checked one by one:
// three families (localization · derived signs · discriminators), navigated by anatomical level (map) or sign family.
// A clinician gives each rule a verdict (Conforme / Objeción / Dudas, keys C · O · D) and an optional comment; the review stays in this
// browser and is exported as JSON or CSV. «Probar con un caso» evaluates every rule against an example exam (✓/✗ per condition).
import { Logo } from '../components/Logo'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, ChevronDown, ChevronRight, Download, Ellipsis, FlaskConical, Route, Search, X } from 'lucide-react'
import { ENGINE_VERSION, RULESET_VERSION, DISCRIMINATORS } from '../../../algo/src/index.ts'
import { EXAMPLES, EXAMPLE_GROUPS } from '../app/examples'
import { condToNode, globLabel, nodeText, signLabel, templateText, type Node } from '../result/explain'
import { loadRegistry, runTrace, traceCondFor } from '../engine/run'
import type { Locale } from '../catalog/types'
import {
  allItems, discriminatorUsers, groupsOf, groupTitle, itemOfSign, KIND_ES, LEVEL_ES, nextPending, REVIEW_KEY, reviewed, signUsers, statsOf, STATUS_ES, STATUS_LONG,
  type Group, type Item, type Review, type Stats, type Tab, type Verdict,
} from './model'
import { Evidence, Legend, LevelMap, Sq, SegBar } from './parts'
import { citationsFor } from './evidence'
import { ViewerPanel } from '../components/Viewer'
import { Ctx } from '../app/ctx'
import { mapHighlight } from '../result/highlight'

const l: Locale = 'es'
const load = (): Review => { try { return JSON.parse(localStorage.getItem(REVIEW_KEY) ?? '{}') } catch { return {} } }
const KIND_CONTRA: Record<string, string> = { hard: '×3', incompatible: '✗', soft: '×0,5' }
const TABS: { id: Tab; label: string; short: string }[] = [{ id: 'loc', label: 'Localización', short: 'Localiz.' }, { id: 'sig', label: 'Signos derivados', short: 'Signos' }, { id: 'dis', label: 'Discriminadores', short: 'Discrim.' }]
const SIDE_ES: Record<string, string> = { L: 'izquierdo', R: 'derecho' }
type Trace = { side: string | null; tree: any; fired: boolean }

function Tree({ n, traced, onJump }: { n: Node; traced: boolean; onJump: (i: Item) => void }) {
  const rows: React.JSX.Element[] = []
  const walk = (x: Node, d: number, key: string) => {
    const kids = x.children ?? []
    const mark = traced && x.ok !== undefined ? (x.ok ? <Check size={16} strokeWidth={2.8} className="rv-ok" aria-label="se cumple" /> : <X size={16} strokeWidth={2.8} className="rv-no" aria-label="no se cumple" />) : null
    if (kids.length || x.op === 'not') {
      const label = x.op === 'all' ? 'Todas estas condiciones' : x.op === 'any' ? 'Al menos una de estas' : x.op === 'atLeast' ? `Al menos ${x.n}` : 'No debe darse'
      const count = x.op === 'not' ? '' : traced ? `${kids.filter((k) => k.ok).length} de ${kids.length}` : x.op === 'atLeast' ? `de ${kids.length}` : ''
      rows.push(<div key={key} className="rv-to" style={{ paddingLeft: d * 18 }}>{mark}<span className="rv-lbl rv-ink">{label}</span><span className="rv-mono rv-mu">{count}</span></div>)
      kids.forEach((k, i) => walk(k, d + 1, `${key}.${i}`))
      return
    }
    const sign = x.op === 'sign' ? itemOfSign(x.sign ?? '') : undefined
    rows.push(
      <div key={key} className={`rv-tl${traced && x.ok === false ? ' is-false' : ''}`} style={{ paddingLeft: d * 18 }}>
        {mark ?? <i className="rv-dot" />}<span>{nodeText(x, l)}</span>
        {sign && <button type="button" className="rv-dl" onClick={() => onJump(sign)} title={`Ir a la regla ${sign.id}`}><Route size={11} strokeWidth={2.4} aria-hidden="true" />{sign.id}</button>}
      </div>,
    )
  }
  walk(n, 0, 'r')
  return <div className="rv-tree">{rows}</div>
}

/** On phones each block is a fold: the condition tree is what is being reviewed, the rest is one tap away. */
function Block({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  return <div className={`rv-block${open ? ' is-open' : ''}`}><button type="button" className="rv-blockh" aria-expanded={open} onClick={() => setOpen(!open)}><span className="rv-lbl">{title}</span><ChevronDown size={16} aria-hidden="true" /></button><div className="rv-block-body">{children}</div></div>
}

function Verdicts({ v, onPick, comment, onComment }: { v?: Verdict; onPick: (v: Verdict) => void; comment: string; onComment: (s: string) => void }) {
  const B = ({ id, cls, icon, label, k }: { id: Verdict; cls: string; icon: React.ReactNode; label: string; k: string }) => (
    <button type="button" className={`rv-vbtn ${cls}${v === id ? ' is-on' : ''}`} aria-pressed={v === id} onClick={() => onPick(id)}>{icon}{label}<b>{k}</b></button>
  )
  return (
    <div className="rv-verdict" role="group" aria-label="Veredicto sobre esta regla">
      <div className="rv-vrow">
        <B id="ok" cls="n" icon={<Check size={20} strokeWidth={2.6} aria-hidden="true" />} label="Conforme" k="C" />
        <B id="objection" cls="a" icon={<X size={20} strokeWidth={2.6} aria-hidden="true" />} label="Objeción" k="O" />
        <B id="unsure" cls="q" icon={<span aria-hidden="true">?</span>} label="Dudas" k="D" />
      </div>
      <textarea className="rv-ta" rows={2} placeholder="Comentario clínico: qué cambiarías y por qué" value={comment} onChange={(e) => onComment(e.target.value)} aria-label="Comentario clínico" />
    </div>
  )
}

function UserRow({ item, extra, onJump }: { item: Item; extra?: string; onJump: (i: Item) => void }) {
  return (
    <button type="button" className="rv-userrow" onClick={() => onJump(item)}>
      <span><b>{item.title}</b><small className="rv-mono rv-mu">{item.id}{extra ? ` · ${extra}` : ''}</small></span><ArrowRight size={18} strokeWidth={2.4} aria-hidden="true" />
    </button>
  )
}

export function ReviewApp() {
  const items = useMemo(allItems, [])
  const [rev, setRevAll] = useState<Review>(load)
  const [tab, setTab] = useState<Tab>('loc')
  const [gk, setGk] = useState<Record<Tab, string>>({ loc: 'brainstem', sig: 'Autonómico', dis: '' })
  const [sel, setSel] = useState('LOC-BS-031')
  const [q, setQ] = useState('')
  const [fPend, setFPend] = useState(false)
  const [fObj, setFObj] = useState(false)
  const [fFired, setFFired] = useState(false)
  const [coarseOpen, setCoarseOpen] = useState(true)
  const [caseId, setCaseId] = useState('')
  const [exam, setExam] = useState<any>(null)
  const [names, setNames] = useState(new Map<string, string>())
  const [pane, setPane] = useState<'nav' | 'list' | 'detail'>('nav')
  const searchRef = useRef<HTMLInputElement>(null)
  const [tools, setTools] = useState(false)   // phones: test case, progress and export under «…»
  const topRef = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!tools) return
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setTools(false) }
    const out = (e: PointerEvent) => { if (!topRef.current?.contains(e.target as Element)) setTools(false) }
    window.addEventListener('keydown', key); window.addEventListener('pointerdown', out)
    return () => { window.removeEventListener('keydown', key); window.removeEventListener('pointerdown', out) }
  }, [tools])
  // Phones: the map and the list of the chosen level share a screen; the detail opens at its top and going back returns to the same rule.
  const listY = useRef(0)
  const openDetail = (id: string) => { listY.current = window.scrollY; setSel(id); setPane('detail') }
  const backToList = () => setPane(tab === 'loc' && !q ? 'nav' : 'list')
  useEffect(() => { window.scrollTo(0, pane === 'detail' ? 0 : listY.current) }, [pane])

  useEffect(() => { loadRegistry().then((r: any) => setNames(new Map((r.regions ?? []).map((x: any) => [x.id, x.name_es])))) }, [])
  useEffect(() => { try { localStorage.setItem(REVIEW_KEY, JSON.stringify(rev)) } catch { /* private mode */ } }, [rev])
  useEffect(() => { const ex = EXAMPLES.find((e) => e.id === caseId); if (!ex) { setExam(null); return } ex.load().then(setExam) }, [caseId])

  const groups = useMemo(() => groupsOf(tab, items), [tab, items])
  const gkey = groups.find((g) => g.key === gk[tab])?.key ?? groups[0]?.key ?? ''
  const group: Group | undefined = groups.find((g) => g.key === gkey)
  const statsByGroup = useMemo(() => Object.fromEntries(groups.map((g) => [g.key, statsOf(g.items, rev)])) as Record<string, Stats>, [groups, rev])
  const total = useMemo(() => statsOf(items, rev), [items, rev])

  // Trace of every rule against the chosen case (localization via the engine's trace; the other two evaluate their bare condition)
  const traces = useMemo(() => {
    if (!exam) return null
    const m = new Map<string, Trace[]>()
    for (const t of runTrace(exam)) m.set(t.rule_id, [...(m.get(t.rule_id) ?? []), { side: t.side, tree: t.tree, fired: t.fired }])
    for (const i of items) {
      if (i.kind === 'loc') continue
      try { m.set(i.id, traceCondFor(exam, i.rule.when, i.rule.forEach ?? 'side').map((t) => ({ ...t, fired: t.tree.ok }))) } catch { /* needs a root context */ }
    }
    return m
  }, [exam, items])
  const firedSides = (id: string) => traces?.get(id)?.filter((t) => t.fired).map((t) => t.side) ?? []
  const isFired = (id: string) => firedSides(id).length > 0
  const firedByGroup = useMemo(() => {
    const out: Record<string, number> = {}
    if (traces) for (const g of groups) out[g.key] = g.items.filter((i) => (traces.get(i.id) ?? []).some((t) => t.fired)).length
    return out
  }, [traces, groups])

  const needle = q.trim().toLowerCase()
  const wide = !!needle || (fFired && !!traces)
  const pool = wide ? items.filter((i) => i.kind === tab) : group?.items ?? []
  const visible = pool.filter((i) => (!needle || `${i.id} ${i.title} ${i.rule.text?.es ?? i.rule.es ?? ''}`.toLowerCase().includes(needle))
    && (!fPend || !rev[i.id]?.verdict) && (!fObj || rev[i.id]?.verdict === 'objection') && (!fFired || isFired(i.id)))
  const main = visible.filter((i) => !i.coarse), coarse = visible.filter((i) => i.coarse)
  const flat = [...main, ...(coarseOpen || wide ? coarse : [])]
  const item = items.find((i) => i.id === sel) ?? flat[0]

  const setRev = (id: string, v: Review[string]) => setRevAll((s) => ({ ...s, [id]: v }))
  const pick = (id: string, v: Verdict) => setRev(id, { ...rev[id], verdict: rev[id]?.verdict === v ? undefined : v, at: new Date().toISOString() })
  const go = (i: Item) => { setTab(i.kind); setGk((s) => ({ ...s, [i.kind]: i.group })); setSel(i.id); setQ(''); listY.current = 0; setPane('detail') }
  const openGroup = (k: string) => { setGk((s) => ({ ...s, [tab]: k })); setQ(''); const g = groups.find((x) => x.key === k); if (g) setSel(g.items.find((i) => !i.coarse)?.id ?? g.items[0].id); if (tab === 'loc') window.setTimeout(() => { if (window.innerWidth < 1100) document.querySelector('.rv-col-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }, 0); else { listY.current = 0; setPane('list') } }
  const switchTab = (t: Tab) => { setTab(t); setQ(''); const g = groupsOf(t, items); const k = g.find((x) => x.key === gk[t])?.key ?? g[0]?.key; const first = g.find((x) => x.key === k)?.items[0]; if (first) setSel(first.id); listY.current = 0; setPane('nav'); window.scrollTo(0, 0) }
  const advance = () => { const n = nextPending(flat, rev, item?.id); if (n) openDetail(n.id) }

  const keys = useRef({ item, flat, rev })
  keys.current = { item, flat, rev }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || e.metaKey || e.ctrlKey || e.altKey) return
      const { item: it, flat: fl, rev: rv } = keys.current
      if (e.key === '/') { e.preventDefault(); searchRef.current?.focus(); return }
      if (!it) return
      const k = e.key.toLowerCase()
      if (k === 'c' || k === 'o' || k === 'd') { pick(it.id, k === 'c' ? 'ok' : k === 'o' ? 'objection' : 'unsure'); return }
      if (e.key === 'Enter') { const n = nextPending(fl, rv, it.id); if (n) setSel(n.id); return }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); const i = fl.findIndex((x) => x.id === it.id); const n = fl[i + (e.key === 'ArrowDown' ? 1 : -1)]; if (n) setSel(n.id)
      }
    }
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const exportFile = (kind: 'json' | 'csv') => {
    setTools(false)
    const rows = items.map((i) => ({ rule_id: i.id, kind: KIND_ES[i.kind], structure: i.title, validation_status: i.status, verdict: rev[i.id]?.verdict ?? '', comment: rev[i.id]?.comment ?? '', at: rev[i.id]?.at ?? '' }))
    const body = kind === 'json' ? JSON.stringify({ ruleset_version: RULESET_VERSION, engine_version: ENGINE_VERSION, exported_at: new Date().toISOString(), items: rows }, null, 2)
      : ['rule_id;kind;structure;validation_status;verdict;comment;at', ...rows.map((i) => [i.rule_id, i.kind, i.structure, i.validation_status, i.verdict, i.comment, i.at].map((x) => `"${String(x).replaceAll('"', '""')}"`).join(';'))].join('\n')
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([body], { type: kind === 'json' ? 'application/json' : 'text/csv' }))
    a.download = `neurospot-revision-reglas-${RULESET_VERSION}.${kind}`; a.click(); URL.revokeObjectURL(a.href)
  }

  const exName = EXAMPLES.find((e) => e.id === caseId)?.name?.es

  // 3D: the same viewer as the app, painted with the selected rule (side = the one that fires with the case, else left)
  const payload = useMemo(() => {
    if (!item || item.kind !== 'loc') return null
    const sd = (traces?.get(item.id)?.find((t) => t.fired)?.side ?? 'L') === 'R' ? 'r' : 'l'
    const sub = (a: string) => a.replace(/\{s\}/g, sd).replace(/\{o\}/g, sd === 'l' ? 'r' : 'l').replace(/\{root\}/g, String(item.rule.root ?? 'c5').toLowerCase())
    const regions = (item.rule.hyp.highlight ?? []).filter((h: any) => !h.when && !/[{]/.test(sub(h.atlas_id))).map((h: any) => ({ atlas_id: sub(h.atlas_id), role: h.role ?? 'lesion', hypothesis: item.id }))
    return mapHighlight({ regions, spans: [] } as any, [{ id: item.id, structure: { label: item.title } }])
  }, [item?.id, traces]) // eslint-disable-line react-hooks/exhaustive-deps
  const viewerCtx = useMemo(() => ({ l, state: {} as any, dispatch: () => {}, toast: () => {}, openMore: new Set<string>(), toggleMore: () => {} }), [])
  const viewer = <Ctx.Provider value={viewerCtx}><ViewerPanel payload={payload} compact /></Ctx.Provider>

  // ---------- columns ----------
  const nav = tab === 'loc'
    ? <LevelMap stats={statsByGroup} active={gkey} onPick={openGroup} firedBy={firedByGroup} viewer={viewer} />
    : (
      <section className="rv-fam">
        <div className="rv-pad"><span className="rv-lbl">{tab === 'sig' ? 'Familia de signos' : 'Nivel de la localización que los usa'}</span>
          <h2 className="rv-h2">{items.filter((i) => i.kind === tab).length} {tab === 'sig' ? 'signos' : 'discriminadores'}</h2>
          <p className="rv-mono rv-mu rv-small">{tab === 'sig' ? 'signos que el médico marca o el sistema deduce; alimentan las reglas de localización' : 'hallazgos que suman o restan puntos a una localización'}</p></div>
        <div className="rv-famlist">
          {groups.map((g) => { const s = statsByGroup[g.key]; return (
            <button key={g.key} type="button" className={`rv-famrow${g.key === gkey ? ' is-on' : ''}`} aria-pressed={g.key === gkey} onClick={() => openGroup(g.key)}>
              <span>{g.label}</span><SegBar s={s} h={6} /><span className="rv-mono">{reviewed(s)}/{s.total}</span>
            </button>) })}
        </div>
        <div className="rv-pad"><Legend /></div>
      </section>
    )

  const list = (
    <section className="rv-list">
      <div className="rv-pad">
        <span className="rv-lbl">{needle ? 'Búsqueda' : wide ? 'Todos los niveles · caso' : tab === 'sig' ? 'Familia' : 'Nivel'}</span>
        <h2 className="rv-h1">{needle ? `${visible.length} resultados` : wide ? `${visible.length} ${tab === 'loc' ? 'se activan' : 'presentes'}` : group ? groupTitle(tab, group.key) : ''}</h2>
        {!wide && group && <p className="rv-mono rv-mu rv-small">{group.items.filter((i) => !i.coarse).length} {group.items.filter((i) => !i.coarse).length === 1 ? 'regla' : 'reglas'}{group.items.some((i) => i.coarse) ? ` + ${group.items.filter((i) => i.coarse).length} aproximadas` : ''} · {reviewed(statsByGroup[group.key])} de {group.items.length} revisadas</p>}
      </div>
      <div className="rv-pad rv-searchwrap">
        <label className="rv-search"><Search size={16} aria-hidden="true" /><input ref={searchRef} type="search" placeholder="Buscar regla, estructura o código" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar regla" /><kbd>/</kbd></label>
      </div>
      <div className="rv-pad rv-chips">
        <button type="button" className={`rv-tg${fPend ? ' is-on' : ''}`} aria-pressed={fPend} onClick={() => setFPend(!fPend)}>Pendientes<span className="rv-mono">{pool.filter((i) => !rev[i.id]?.verdict).length}</span></button>
        <button type="button" className={`rv-tg${fObj ? ' is-on' : ''}`} aria-pressed={fObj} onClick={() => setFObj(!fObj)}>Objeciones<span className="rv-mono">{pool.filter((i) => rev[i.id]?.verdict === 'objection').length}</span></button>
        {traces && <button type="button" className={`rv-tg${fFired ? ' is-on' : ''}`} aria-pressed={fFired} onClick={() => { const on = !fFired; setFFired(on); if (on) { const f = items.find((i) => i.kind === tab && isFired(i.id)); if (f) setSel(f.id) } }}>{tab === 'loc' ? 'Se activa con el caso' : 'Presentes en el caso'}<span className="rv-mono">{pool.filter((i) => isFired(i.id)).length}</span></button>}
      </div>
      <div className="rv-rows" role="list">
        {main.map((i) => <Row key={i.id} i={i} on={i.id === item?.id} v={rev[i.id]?.verdict} fired={isFired(i.id)} onPick={() => openDetail(i.id)} showGroup={wide ? groupTitle(i.kind, i.group) : ''} />)}
        {coarse.length > 0 && !wide && (
          <button type="button" className="rv-fold" aria-expanded={coarseOpen} onClick={() => setCoarseOpen(!coarseOpen)}>
            {coarseOpen ? <ChevronDown size={14} strokeWidth={2.4} aria-hidden="true" /> : <ChevronRight size={14} strokeWidth={2.4} aria-hidden="true" />}Aproximadas · red de seguridad · {coarse.length}
          </button>
        )}
        {(coarseOpen || wide) && coarse.map((i) => <Row key={i.id} i={i} on={i.id === item?.id} v={rev[i.id]?.verdict} fired={isFired(i.id)} onPick={() => openDetail(i.id)} showGroup={wide ? groupTitle(i.kind, i.group) : ''} />)}
        {!visible.length && <p className="rv-empty rv-mu">Ninguna regla con estos filtros.</p>}
      </div>
      <div className="rv-pad"><button type="button" className="rv-next" onClick={advance} disabled={!nextPending(flat, rev, item?.id)}>Siguiente pendiente<ArrowRight size={18} strokeWidth={2.4} aria-hidden="true" /><kbd>⏎</kbd></button></div>
    </section>
  )

  return (
    <div className="rv-app" data-pane={pane} data-tab={tab}>
      <header ref={topRef} className={`rv-top${tools ? ' is-tools' : ''}`}>
        {pane === 'detail' && item && <button type="button" className="rv-mback" onClick={backToList} aria-label="Volver a la lista"><ArrowLeft size={20} aria-hidden="true" /><span className="rv-mono">{item.id}</span></button>}
        <a className="rv-logo" href="./" aria-label="Volver a la exploración"><ArrowLeft size={18} aria-hidden="true" className="rv-back-ic" /><Logo /></a>
        <span className="rv-mtools">
          <button type="button" className="rv-ic" aria-label="Buscar regla" onClick={() => { listY.current = 0; setPane('list'); window.setTimeout(() => searchRef.current?.focus(), 0) }}><Search size={20} aria-hidden="true" /></button>
          <button type="button" className="rv-ic" aria-label="Caso de prueba, progreso y exportar" aria-expanded={tools} onClick={() => setTools(!tools)}><Ellipsis size={20} aria-hidden="true" /></button>
        </span>
        <span className="rv-lbl rv-mu rv-title">Revisión</span>
        <nav className="rv-tabs" aria-label="Familia de reglas">
          {TABS.map((t) => <button key={t.id} type="button" className={`rv-tg${tab === t.id ? ' is-on' : ''}`} aria-pressed={tab === t.id} onClick={() => switchTab(t.id)}><span className="rv-tlong">{t.label}</span><span className="rv-tshort" aria-hidden="true">{t.short}</span><span className="rv-mono">{items.filter((i) => i.kind === t.id).length}</span>{traces && <span className="rv-tabfire" title="Activas con el caso"><i />{items.filter((i) => i.kind === t.id && isFired(i.id)).length}</span>}</button>)}
        </nav>
        <span className="rv-flex" />
        <div className="rv-progress" aria-live="polite"><span className="rv-mono"><b>{reviewed(total)}</b> / {total.total}</span><SegBar s={total} /></div>
        <label className={`rv-case${caseId ? ' is-on' : ''}`}><FlaskConical size={16} aria-hidden="true" />
          <select value={caseId} onChange={(e) => { setCaseId(e.target.value); setTools(false) }} aria-label="Probar con un caso">
            <option value="">Probar con un caso</option>{EXAMPLE_GROUPS.map((g) => <optgroup key={g.id} label={g.es}>{g.items.map((e) => <option key={e.id} value={e.id}>Caso: {e.name?.es}</option>)}</optgroup>)}
          </select></label>
        <div className="rv-export"><button type="button" className="rv-tg" onClick={() => exportFile('json')}><Download size={16} aria-hidden="true" />JSON</button><button type="button" className="rv-tg" onClick={() => exportFile('csv')}><Download size={16} aria-hidden="true" />CSV</button></div>
      </header>
      <div className="rv-body">
        <div className="rv-col rv-col-nav">{nav}</div>
        <div className="rv-col rv-col-list">{list}</div>
        <div className="rv-col rv-col-detail">
          {item
            ? <Detail item={item} rev={rev[item.id]} traces={traces?.get(item.id)} exName={exName} names={names} onJump={go} 
                onPick={(v) => pick(item.id, v)} onComment={(s) => setRev(item.id, { ...rev[item.id], comment: s, at: new Date().toISOString() })} />
            : <main className="rv-detail"><p className="rv-empty rv-mu">Elija una regla.</p></main>}
        </div>
      </div>
      <div className="rv-hints" aria-hidden="true">{[['C', 'conforme'], ['O', 'objeción'], ['D', 'dudas'], ['⏎', 'siguiente'], ['↑↓', 'regla'], ['/', 'buscar']].map(([k, v]) => <span key={k}><kbd>{k}</kbd>{v}</span>)}</div>
    </div>
  )
}

function Row({ i, on, v, fired, onPick, showGroup }: { i: Item; on: boolean; v?: Verdict; fired: boolean; onPick: () => void; showGroup: string }) {
  return (
    <button type="button" role="listitem" className={`rv-row${on ? ' is-on' : ''}`} aria-current={on} onClick={onPick}>
      <Sq v={v} />
      <span className="rv-rowmain"><b>{i.title}</b>
        <span className="rv-rowmeta"><span className="rv-mono rv-mu">{i.id}</span>{showGroup && <span className="rv-mu rv-small">{showGroup}</span>}</span></span>
      {fired && <span className="rv-fired"><i />{i.kind === 'loc' ? 'SE ACTIVA' : 'PRESENTE'}</span>}
    </button>
  )
}

function Detail({ item, rev, traces, exName, names, onJump, onPick, onComment }: {
  item: Item; rev?: Review[string]; traces?: Trace[]; exName?: string; names: Map<string, string>
  onJump: (i: Item) => void; onPick: (v: Verdict) => void; onComment: (s: string) => void
}) {
  const r = item.rule
  const shown = traces?.find((t) => t.fired) ?? traces?.[0]
  const fired = traces?.filter((t) => t.fired).map((t) => t.side) ?? []
  const tree: Node = shown ? shown.tree : condToNode(r.when)
  const norm = (x: string) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').split(' ').filter((w) => w.length > 2).sort().join(' ')
  // Signs and discriminators are what the doctor enters or the system deduces; a lone condition that only restates the title is noise.
  const tt = nodeText(tree, l), A = norm(tt).split(' ').filter(Boolean), B = norm(item.title).split(' ').filter(Boolean)
  const showTree = item.kind === 'loc' || !!tree.children?.length || (A.length > 0 && !(A.every((w) => B.includes(w)) || B.every((w) => A.includes(w))))
  const [paren, ...rest] = item.title.split(/\s(?=\()/)
  const sub = rest.join(' ')
  const sideTxt = fired[0] && fired[0] !== null ? ` · ${r.forEach === 'side' || item.kind !== 'loc' ? 'lado' : 'síntomas'} ${SIDE_ES[fired[0] as string] ?? ''}` : ''

  let blocks: React.JSX.Element | null = null
  let used: React.JSX.Element | null = null
  let quote = ''
  if (item.kind === 'loc') {
    const tpls = [r.hyp, ...(r.variants ?? []).map((v: any) => ({ ...r.hyp, ...v.set }))]
    const explains = [...new Set(tpls.flatMap((t: any) => t.explains).filter((g: string) => !g.includes('{ROOT_MUSCLES}')).map((g: string) => globLabel(g, l)))] as string[]
    const hl = [...new Set<string>(r.hyp.highlight.map((h: any) => names.get(h.atlas_id.replace(/\{s\}/g, 'l').replace(/\{o\}/g, 'r').replace(/\{root\}/g, (r.root ?? 'c5').toLowerCase())) ?? ''))].filter(Boolean)
    const disc = r.hyp.discriminators ?? []
    blocks = (
      <div className="rv-blocks">
        <Block title="Explica">{explains.slice(0, 6).map((x) => <div key={x}>{x}</div>)}{explains.length > 6 && <div className="rv-mu">+{explains.length - 6} más</div>}{!explains.length && '—'}</Block>
        <Block title="En contra">{r.hyp.contradicts.length ? r.hyp.contradicts.map((c: any, i: number) => <div key={i} className="rv-contra"><span className="rv-mono rv-ko" title={c.kind}>{KIND_CONTRA[c.kind]}</span><span>{nodeText(condToNode(c.when), l)}</span></div>) : <span className="rv-mu">Ninguna</span>}
          {disc.length > 0 && disc.map((d: any) => <div key={d.id} className="rv-contra"><span className={`rv-mono ${d.weight > 0 ? 'rv-ok' : 'rv-ko'}`}>{d.weight > 0 ? '+' : ''}{d.weight}</span><span>{(DISCRIMINATORS as any)[d.id]?.es ?? d.id}</span></div>)}</Block>
        <Block title="Se resalta en 3D">{hl.slice(0, 6).map((x) => <div key={x}>{x}</div>)}{!hl.length && '—'}</Block>
      </div>
    )
    quote = templateText(r.text.es, l)
  } else if (item.kind === 'sig') {
    const u = signUsers(item.code ?? '')
    used = (
      <div><span className="rv-lbl">Para qué sirve · lo usan {u.loc.length + u.sig.length} {u.loc.length + u.sig.length === 1 ? 'regla' : 'reglas'}</span>
        <div className="rv-users">{[...u.loc, ...u.sig].map((x) => <UserRow key={x.id} item={x} extra={x.kind === 'loc' ? groupTitle('loc', x.group) : 'signo'} onJump={onJump} />)}{!u.loc.length && !u.sig.length && <p className="rv-mu rv-small">Ninguna regla la usa todavía.</p>}</div></div>
    )
    quote = templateText(r.text.es, l)
  } else {
    const u = discriminatorUsers(item.id)
    used = (
      <div><span className="rv-lbl">Efecto en {u.length} {u.length === 1 ? 'localización' : 'localizaciones'}</span>
        <div className="rv-users">{[...u].sort((a, b) => b.weight - a.weight).map(({ item: x, weight }) => <UserRow key={x.id} item={x} extra={weight > 0 ? `suma ${weight} puntos` : `resta ${-weight} puntos`} onJump={onJump} />)}{!u.length && <p className="rv-mu rv-small">Ninguna regla la usa todavía.</p>}</div></div>
    )
  }

  return (
    <main className="rv-detail">
      <div className="rv-scroll">
      <div className="rv-dmeta">
        <span className="rv-chip">{item.kind === 'loc' ? LEVEL_ES[r.hyp.level] ?? '' : item.kind === 'sig' ? 'Signo derivado' : 'Discriminador'}</span>
        
        <span className="rv-mono rv-mu">{item.id}</span><span className="rv-flex" />
        {traces && <span className={`rv-chip ${fired.length ? 'rv-fired-chip' : ''}`}>{fired.length ? <><i />{item.kind === 'loc' ? 'Se activa' : 'Presente'}{sideTxt}</> : `${item.kind === 'loc' ? 'No se activa' : 'Ausente'} con ${exName ?? 'el caso'}`}</span>}
      </div>
      <h1 className="rv-h1 rv-dtitle">{paren}{sub && <span className="rv-mu"> {sub}</span>}</h1>
      {showTree && <div className="rv-treewrap">
        <div className="rv-treehead"><span className="rv-lbl rv-ink">{item.kind === 'loc' ? 'Se activa si…' : item.kind === 'sig' ? (tree.children?.length ? 'Lo deduce el sistema de' : 'Lo marca el médico al registrar') : 'Se cumple cuando'}</span>{traces && <span className="rv-treekey"><span className="rv-mu">Con {exName ?? 'el caso'}:</span><span><Check size={13} strokeWidth={3} className="rv-ok" aria-hidden="true" />se cumple</span><span><X size={13} strokeWidth={3} className="rv-no" aria-hidden="true" />no se cumple</span></span>}</div>
        <Tree n={tree} traced={!!shown} onJump={onJump} />
        {r.forEach === 'side' && item.kind === 'loc' && <p className="rv-mu rv-small">Se evalúa por separado para cada lado; «del lado estudiado» es ese lado.</p>}
      </div>}
      {blocks}{used}
      <Evidence c={citationsFor(item.id)} />
      {quote && <details className="rv-quote"><summary>Texto que ve el médico</summary><p>{quote}</p></details>}
      </div>
      <Verdicts v={rev?.verdict} onPick={onPick} comment={rev?.comment ?? ''} onComment={onComment} />
    </main>
  )
}
