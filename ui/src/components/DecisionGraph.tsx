// «Cómo se ha llegado» (v3): the engine's reasoning for THIS exam as a layered graph a clinician can audit:
// hallazgos → signos derivados → giros (si la localización es cortical) → hipótesis (con su balance) → resultado. Tap a node to highlight its links and read why;
// «¿Por qué no…?» lists the localization rules that nearly fired and the condition that failed.
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useT } from '../app/ctx'
import type { Locale } from '../catalog/types'
import { findingText, pointerLabel } from '../model/format'
import { getAt } from '../model/pointer'
import { headlineAlternatives, hypothesisTitle, isTied, renderStep, structureName } from '../result/present'
import { nodeText, templateText, type Node } from '../result/explain'
import { LOCALIZE, runTrace, runWhyNot } from '../engine/run'
import { ux } from '../i18n/ux'

type Col = 'findings' | 'signs' | 'gyri' | 'hyps' | 'result'
type GNode = { id: string; col: Col; label: string; sub?: string; tone?: 'abn' | 'sign' | 'gyrus' | 'hyp' | 'hyp-main' | 'res' }
type Edge = { from: string; to: string; kind: 'support' | 'explains' | 'against' }

const pct = (x: number) => `${Math.round((x ?? 0) * 100)} %`
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const sideWord = (s: string | null, l: Locale) => (s === 'L' ? (l === 'es' ? 'izquierdo' : 'left') : s === 'R' ? (l === 'es' ? 'derecho' : 'right') : '')

export function buildGraph(out: any, exam: any, l: Locale) {
  const chain: any[] = out.reasoning_chain ?? []
  const abn: string[] = chain.find((s) => s.stage === 'normalize')?.supporting_findings ?? []
  const nodes: GNode[] = []; const edges: Edge[] = []
  for (const p of abn) nodes.push({ id: `f:${p}`, col: 'findings', label: findingText(p, getAt(exam, p), l) || pointerLabel(p, l), tone: 'abn' })
  const derive = chain.filter((s) => s.stage === 'derive')
  for (const s of derive) {
    const txt = renderStep(s, l, chain); if (!txt) continue
    nodes.push({ id: `s:${s.id}`, col: 'signs', label: txt, tone: 'sign' })
    for (const p of s.supporting_findings ?? []) if (abn.includes(p)) edges.push({ from: `f:${p}`, to: `s:${s.id}`, kind: 'support' })
  }
  const mf = out.multifocal?.lesions as string[] | undefined
  // The engine abstains: no hypothesis is the result, so none is drawn as the main one nor joined to the result node.
  const abstains = !mf && (out.status === 'undetermined' || /^undetermined/.test(String(out.headline?.view ?? '')))
  // In a tie no single one is the main result: each tied one shows its gyri.
  const alts = out?.summary?.most_likely ? [] : headlineAlternatives(out)
  const tied = (h: any) => alts.length >= 2 && isTied(h, alts)
  for (const h of out.hypotheses ?? []) {
    const main = mf ? mf.includes(h.id) : h.rank === 1 && !abstains
    nodes.push({ id: `h:${h.id}`, col: 'hyps', label: hypothesisTitle(h, l), sub: `${structureName(h, l)} · ${pct(h.confidence)}`, tone: main ? 'hyp-main' : 'hyp' })
    const signSteps = new Set(h.reasoning_step_ids ?? [])
    for (const s of derive) if (signSteps.has(s.id) && nodes.some((n) => n.id === `s:${s.id}`)) edges.push({ from: `s:${s.id}`, to: `h:${h.id}`, kind: 'support' })
    // Cortical result: finding → gyrus → localization. Only for the main one (or the tied ones), so that the alternatives do not fill the graph.
    const viaGyrus = new Set<string>()
    for (const part of main || tied(h) ? h.parts ?? [] : []) {
      const id = `g:${h.id}:${part.atlas_id}`, found = part.findings.filter((p: string) => abn.includes(p)); if (!found.length) continue
      nodes.push({ id, col: 'gyri', label: capital(part.label) + (part.role === 'candidate' ? ` (${l === 'es' ? 'posible' : 'possible'})` : ''), tone: 'gyrus' })
      for (const p of found) { viaGyrus.add(p); edges.push({ from: `f:${p}`, to: id, kind: 'explains' }) }
      edges.push({ from: id, to: `h:${h.id}`, kind: 'support' })
    }
    for (const p of h.explains ?? []) if (abn.includes(p) && !viaGyrus.has(p)) edges.push({ from: `f:${p}`, to: `h:${h.id}`, kind: 'explains' })
    for (const p of h.contradicting ?? []) if (abn.includes(p) || getAt(exam, p) !== undefined) {
      if (!nodes.some((n) => n.id === `f:${p}`)) nodes.push({ id: `f:${p}`, col: 'findings', label: findingText(p, getAt(exam, p), l) || pointerLabel(p, l) })
      edges.push({ from: `f:${p}`, to: `h:${h.id}`, kind: 'against' })
    }
  }
  const resLabel = mf ? ux('graph.res.multi', l).replace('{n}', String(mf.length)) : abstains ? ux('graph.res.undetermined', l) : out.status === 'low_confidence' ? ux('graph.res.low', l) : ux('graph.res.main', l)
  nodes.push({ id: 'r', col: 'result', label: resLabel, sub: mf ? pct(out.multifocal.confidence) : out.summary?.confident ? `${out.summary.confident.label} · ${pct(out.summary.confident.probability)}` : undefined, tone: 'res' })
  for (const h of out.hypotheses ?? []) if (mf ? mf.includes(h.id) : h.rank === 1 && !abstains) edges.push({ from: `h:${h.id}`, to: 'r', kind: 'support' })
  return { nodes, edges }
}

function Breakdown({ h, l }: { h: any; l: Locale }) {
  const b = h.score_breakdown ?? {}
  const labels = (ps: string[] | undefined) => [...new Set((ps ?? []).map((p) => pointerLabel(p, l)).filter(Boolean))]
  const prior = (h.prior ?? 0) >= 1 ? ux('graph.prior.high', l) : (h.prior ?? 0) <= -0.5 ? ux('graph.prior.low', l) : ux('graph.prior.mid', l)
  const pro = (h.discriminators ?? []).filter((d: any) => d.weight > 0).map((d: any) => d.label)
  const con = (h.discriminators ?? []).filter((d: any) => d.weight < 0).map((d: any) => d.label)
  return (
    <div className="nl-graph-detail">
      <h4>{hypothesisTitle(h, l)}</h4>
      <p className="nl-small nl-muted">{structureName(h, l)}</p>
      <ul className="nl-graph-balance">
        <li className="is-pro">{ux('graph.explains', l).replace('{n}', String(h.explains?.length ?? b.explained ?? 0))}{labels(h.explains).length > 0 && <>: {labels(h.explains).join(', ')}</>}</li>
        {(h.parts ?? []).map((p: any) => <li key={p.atlas_id} className={p.role === 'candidate' ? 'is-neutral' : 'is-pro'} data-gyrus={p.atlas_id}>{capital(p.label)}{p.role === 'candidate' ? ` (${l === 'es' ? 'posible' : 'possible'})` : ''}: {labels(p.findings).join(', ')}</li>)}
        {(h.unexplained?.length ?? 0) > 0 && <li className="is-neutral">{ux('graph.unexplained', l).replace('{n}', String(h.unexplained.length))}: {labels(h.unexplained).join(', ')}</li>}
        {(h.contradicting?.length ?? 0) > 0 && <li className="is-con">{ux('graph.against', l).replace('{n}', String(h.contradicting.length))}: {labels(h.contradicting).join(', ')}</li>}
        {(b.hard ?? 0) > 0 && <li className="is-con">{ux('graph.hard', l)}</li>}
        {pro.length > 0 && <li className="is-pro">{ux('graph.disc.pro', l)}: {pro.join('; ')}</li>}
        {con.length > 0 && <li className="is-con">{ux('graph.disc.con', l)}: {con.join('; ')}</li>}
        <li className="is-neutral">{ux('graph.prior', l)}: {prior}</li>
      </ul>
    </div>
  )
}

/** Something the rule asks for is present in this exam (not just the absence of what it forbids). */
const metSome = (n: any, want = true): boolean => (n.children ? n.children.some((c: any) => metSome(c, n.op === 'not' ? !want : want)) : want && n.ok)
/** Localization rules that did not fire, closest first, with the conditions that failed (non-coarse, ≤ 3 failures). */
export function nearMisses(exam: any, out: any, l: Locale, max = 6) {
  const fired = new Set((out.hypotheses ?? []).map((h: any) => h.rule_ids[0]))
  const abn: string[] = (out.reasoning_chain ?? []).find((s: any) => s.stage === 'normalize')?.supporting_findings ?? []
  const re = (g: string) => new RegExp('^' + g.split('#')[0].split('/').slice(1).map((x) => (x === '**' ? '(?:/[^/]+)*' : x === '*' ? '/[^/]+' : '/' + x.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))).join('') + '$')
  // only rules that would explain something this patient has, on that side (a median-nerve rule is no «near miss» for a leg)
  const relevant = (t: any) => {
    const rule = LOCALIZE.find((r: any) => r.id === t.rule_id); if (!rule) return false
    const S = t.side ?? 'L', O = S === 'L' ? 'R' : 'L'
    // it must explain at least a third of what is abnormal
    const globs = rule.hyp.explains.filter((g: string) => !g.includes('{ROOT_MUSCLES}')).map((g: string) => re(g.replaceAll('{S}', S).replaceAll('{O}', O)))
    const n = abn.filter((p) => globs.some((g: RegExp) => g.test(p))).length
    return (n > 0 && n * 3 >= abn.length) || (rule.root && abn.some((p) => p.startsWith('/motor/groups/') && p.endsWith(`/${S}`)))
  }
  const tr = runTrace(exam).filter((t: any) => !t.fired && !t.coarse && t.failed.length <= 3 && !fired.has(t.rule_id) && metSome(t.tree) && relevant(t))
  const seen = new Set<string>(); const out2: { title: string; side: string; failed: { text: string; kind: 'missing' | 'extra' }[] }[] = []
  for (const t of tr.sort((a: any, b: any) => a.failed.length - b.failed.length || (a.rule_id < b.rule_id ? -1 : 1))) {
    const rule = LOCALIZE.find((r: any) => r.id === t.rule_id); if (!rule) continue
    const ls = rule.hyp.lesionSide; const S = t.side as string | null
    const lesionSide = !S ? null : ls === 'ipsi' ? S : ls === 'contra' || ls === 'dominant' ? (S === 'L' ? 'R' : 'L') : null
    const title = templateText(rule.hyp.structure[l], l, lesionSide)
    const key = `${title}|${t.side}`; if (seen.has(key)) continue; seen.add(key)
    out2.push({ title, side: sideWord(t.side, l), failed: (t.failed as any[]).map((n) => ({ text: nodeText(n as Node, l), kind: n.ok ? ('extra' as const) : ('missing' as const) })) })
    if (out2.length >= max) break
  }
  return out2
}

export function DecisionGraph({ out, exam }: { out: any; exam: any }) {
  const { l } = useT()
  const g = useMemo(() => buildGraph(out, exam, l), [out, exam, l])
  const misses = useMemo(() => nearMisses(exam, out, l), [exam, out, l])
  const labels = (ps: string[]) => [...new Set(ps.map((p) => pointerLabel(p, l)).filter(Boolean))]
  const levels = useMemo(() => runWhyNot(exam, out, l), [exam, out, l])
  const [sel, setSel] = useState<string | null>(() => { const m = g.nodes.find((n) => n.tone === 'hyp-main'); return m?.id ?? null })
  const wrap = useRef<HTMLDivElement>(null)
  const [paths, setPaths] = useState<{ d: string; kind: Edge['kind']; on: boolean }[]>([])
  const linked = useMemo(() => {
    if (!sel) return new Set<string>()
    const s = new Set<string>([sel]); for (const e of g.edges) { if (e.from === sel) s.add(e.to); if (e.to === sel) s.add(e.from) }
    // a gyrus is a step in between: the localization also lights the findings behind its gyri, and a finding the localization it reaches
    for (const id of [...s]) if (id.startsWith('g:') && id !== sel) for (const e of g.edges) { if (sel.startsWith('h:') && e.to === id) s.add(e.from); if (sel.startsWith('f:') && e.from === id) s.add(e.to) }
    return s
  }, [sel, g.edges])
  useLayoutEffect(() => {
    const el = wrap.current; if (!el) return
    const measure = () => {
      const R = el.getBoundingClientRect(); const box = (id: string) => el.querySelector<HTMLElement>(`[data-gid="${CSS.escape(id)}"]`)?.getBoundingClientRect()
      setPaths(g.edges.map((e) => {
        const a = box(e.from), b = box(e.to); if (!a || !b) return null
        const x1 = a.right - R.left + el.scrollLeft, y1 = a.top + a.height / 2 - R.top + el.scrollTop, x2 = b.left - R.left + el.scrollLeft, y2 = b.top + b.height / 2 - R.top + el.scrollTop
        const dx = Math.max(24, (x2 - x1) / 2)
        return { d: `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}`, kind: e.kind, on: !sel || e.from === sel || e.to === sel || ((e.from.startsWith('g:') || e.to.startsWith('g:')) && linked.has(e.from) && linked.has(e.to)) }
      }).filter(Boolean) as any)
    }
    measure(); const ro = new ResizeObserver(measure); ro.observe(el); return () => ro.disconnect()
  }, [g, sel, linked])
  const hyp = sel?.startsWith('h:') ? (out.hypotheses ?? []).find((h: any) => `h:${h.id}` === sel) : null
  const whiteMatter = g.nodes.some((n) => n.col === 'gyri' && n.id.includes(':wm.'))
  const cols = (['findings', 'signs', 'gyri', 'hyps', 'result'] as Col[]).filter((c) => c !== 'gyri' || g.nodes.some((n) => n.col === 'gyri'))
  return (
    <div className="nl-graph">
      <div className="nl-graph-scroll" ref={wrap} data-cols={cols.length}>
        <svg className="nl-graph-edges" aria-hidden="true">
          {paths.map((p, i) => <path key={i} d={p.d} className={`nl-edge nl-edge-${p.kind}${p.on ? ' is-on' : ''}`} />)}
        </svg>
        {cols.map((c) => (
          <div key={c} className="nl-graph-col" data-col={c}>
            <h4 className="nl-graph-col-title">{ux(c === 'gyri' && whiteMatter ? 'graph.col.gyriWm' : `graph.col.${c}`, l)}</h4>
            {g.nodes.filter((n) => n.col === c).map((n) => (
              <button key={n.id} type="button" data-gid={n.id} aria-pressed={sel === n.id}
                className={`nl-gnode nl-gnode-${n.tone ?? 'plain'}${sel && !linked.has(n.id) ? ' is-dim' : ''}${sel === n.id ? ' is-sel' : ''}`}
                onClick={() => setSel(sel === n.id ? null : n.id)}>
                <span>{n.label}</span>{n.sub && <small>{n.sub}</small>}
              </button>
            ))}
            {c === 'signs' && !g.nodes.some((n) => n.col === 'signs') && <p className="nl-small nl-muted">{ux('graph.noSigns', l)}</p>}
          </div>
        ))}
      </div>
      <ul className="nl-graph-legend nl-small">
        <li><i className="nl-node-key nl-key-abn" />{l === 'es' ? 'Hallazgo alterado' : 'Abnormal finding'}</li>
        <li><i className="nl-node-key nl-key-sign" />{l === 'es' ? 'Signo derivado' : 'Derived sign'}</li>
        {cols.includes('gyri') && <li><i className="nl-node-key nl-key-gyrus" />{l === 'es' ? 'Giro al que apunta' : 'Gyrus it points to'}</li>}
        <li><i className="nl-edge-key nl-edge-support" />{ux('graph.legend.support', l)}</li>
        <li><i className="nl-edge-key nl-edge-explains" />{ux('graph.legend.explains', l)}</li>
        <li><i className="nl-edge-key nl-edge-against" />{ux('graph.legend.against', l)}</li>
      </ul>
      {hyp && <Breakdown h={hyp} l={l} />}
      <section className="nl-whynot">
        <h4>{ux('graph.whynot', l)}</h4>
        {levels.length === 0 ? <p className="nl-small">{ux('graph.whynot.noLevels', l)}</p> : (
          <ul data-whynot="levels">{levels.map((w) => (
            <li key={w.level}><strong>{ux(`level.${w.level}`, l)}</strong><span className="nl-muted"> · {ux(`graph.whynot.${w.strength}`, l)}</span>
              <ul className="nl-whynot-fail">{w.reasons.map((r) => <li key={r.id} className="nl-fail nl-fail-extra">{r.text}{labels(r.findings).length > 0 && <span className="nl-muted"> ({labels(r.findings).slice(0, 3).join(', ')}{labels(r.findings).length > 3 ? '…' : ''})</span>}</li>)}</ul></li>
          ))}</ul>
        )}
        {misses.length > 0 && <details className="nl-whynot-near"><summary>{ux('graph.whynot.help', l)}</summary>
        <p className="nl-fail-legend"><span className="nl-fail-missing"><b>{l === 'es' ? 'Falta' : 'Missing'}</b> {l === 'es' ? 'no está y haría falta' : 'absent but needed'}</span><span className="nl-fail-extra"><b>{l === 'es' ? 'Sobra' : 'Extra'}</b> {l === 'es' ? 'está y no encajaría' : 'present but would not fit'}</span></p>
        {(
          <ul>{misses.map((m, i) => (
            <li key={i}><strong>{m.title}</strong>{m.side && <span className="nl-muted"> · {ux('graph.symptomSide', l)} {m.side}</span>}
              <ul className="nl-whynot-fail">{m.failed.map((f, j) => <li key={j} className={`nl-fail nl-fail-${f.kind}`}><b>{f.kind === 'missing' ? (l === 'es' ? 'Falta' : 'Missing') : (l === 'es' ? 'Sobra' : 'Extra')}</b> {f.text}</li>)}</ul></li>
          ))}</ul>
        )}</details>}
      </section>
    </div>
  )
}
