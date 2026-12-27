// Cota result, three reading levels. 1: headline + certainty ladder + doubts + quick questions. 2: evidence matrix.
// 3: audited chain (decision graph + full reasoning). Everything comes from the engine output; nothing is invented.
import { Check, ChevronDown, GitBranch, Minus, X } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useApp, useT, type FocusSide } from '../app/ctx'
import { discriminators, doubtItems, headlineAlternatives, hypothesisTitle, reasoningSplit, renderStep, scaleOf, structureName, suggestions, territoryName } from '../result/present'
import { pointerLabel } from '../model/format'
import { runEngine } from '../engine/run'
import { DecisionGraph } from './DecisionGraph'
import { NextExams } from './ResultV3'
import { Sheet } from './Sheet'
import { ux } from '../i18n/ux'
import { evidencePhrases } from '../result/evidence'
import { affectedOf } from '../result/affected'
import { loadRegistry } from '../engine/run'
import type { Reg } from '../result/caption'

const LETTERS = 'abcdefgh'
const HEAD_MAX = 4
const pct = (h: any) => Math.round((h?.confidence ?? 0) * 100)
const pctText = (h: any) => (pct(h) < 1 ? '<1' : String(pct(h)))

/** «Corteza frontal izquierda» under «Corteza frontal izquierda (opérculo…)» repeats itself: only what adds something is written. */
const beyond = (structure: string, title?: string) => {
  if (!title || !structure.toLowerCase().startsWith(title.toLowerCase())) return structure
  const rest = structure.slice(title.length).trim().replace(/^\(([\s\S]*)\)$/, '$1')
  return rest.charAt(0).toUpperCase() + rest.slice(1)
}

/** «Afectado» / «Respetado»: the regions the engine lights up in the viewer, in words (UI-F-17). Only when it says more than the headline. */
export function AffectedLists({ out, h, exam }: { out: any; h: any; exam: any }) {
  const { l } = useT()
  const [reg, setReg] = useState<Reg | null>(null)
  useEffect(() => { let on = true; loadRegistry().then((r) => { if (on) setReg(r as unknown as Reg) }).catch(() => {}); return () => { on = false } }, [])
  const a = useMemo(() => affectedOf(out, h, exam, reg, l), [out, h, exam, reg, l])
  // QA3-65-R5-01: one line is shown too, unless it only repeats the headline.
  const head = String(hypothesisTitle(h, l) ?? '').toLowerCase()
  if (!reg || (!a.affected.length && !a.spared.length) || (a.affected.length === 1 && !a.spared.length && a.affected[0].split(' — ')[0].toLowerCase() === head)) return null
  const col = (title: string, xs: string[], k: string) => xs.length > 0 && (
    <div data-affected={k}><h3 className="nl-lbl">{title}</h3><ul>{xs.map((x) => { const [n, f] = x.split(' — '); return <li key={x}>{n}{f && <small> · {f}</small>}</li> })}</ul></div>)
  return <section className="nl-affected">{col(ux(a.probable ? 'result.affectedMaybe' : 'result.affected', l), a.affected, 'lesion')}{col(ux('result.spared', l), a.spared, 'spared')}</section>
}

/** Headline, location and the lettered evidence sentence. */
export function CotaHead({ h, out, exam, label }: { h: any; out: any; exam: any; label?: string }) {
  const { l } = useT()
  const alts = headlineAlternatives(out)
  const tie = alts.length >= 2 && !out?.summary?.most_likely
  const terr = !tie ? territoryName(h, l) : undefined
  const pro = !tie ? evidencePhrases(h, exam, l) : []
  const title = label ?? (tie ? alts.join(l === 'es' ? ' o ' : ' or ') : (out?.summary?.most_likely || out?.summary?.confident ? hypothesisTitle(h, l) : undefined))
  return (
    <>
      <div className="nl-result-head">
        <h2 id="res-title" className="nl-result-title">{title}</h2>
        {!tie && <p className="nl-result-lead"><span className="nl-lbl nl-lbl-or">{ux('result.proposed', l)}</span> <b>· {pctText(h)} %</b></p>}
        {!tie && <p className="nl-result-loc">{[beyond(structureName(h, l), title), terr].filter(Boolean).join(' · ')}</p>}
      </div>
      {pro.length > 0 && (
        <p className="nl-evsent">
          {l === 'es' ? 'Por ' : 'Because of '}
          {pro.slice(0, HEAD_MAX).map((x, i) => <span key={i}><b>{x.text}</b><i className="nl-let">{LETTERS[i]}</i>{i < Math.min(pro.length, HEAD_MAX) - 1 ? ', ' : ''}</span>)}
          {pro.length > HEAD_MAX && ` ${ux(pro.length - HEAD_MAX === 1 ? 'result.moreFindings.one' : 'result.moreFindings', l, { n: pro.length - HEAD_MAX })}`}
        </p>
      )}
    </>
  )
}

/** 0.4.0 «no lo sé»: the engine abstains. Say so plainly, then what is known (most specific confident ladder step). */
export function UndeterminedHead({ out }: { out: any }) {
  const { l } = useT()
  const known = out.summary?.confident
  const frame = out.summary?.indeterminate === 'height' ? out.summary?.frame : null
  if (frame) return (
    <div className="nl-result-head nl-undetermined" data-status="undetermined">
      <h2 id="res-title" className="nl-result-title">{ux('undetermined.height.title', l)}</h2>
      <p className="nl-result-loc">{frame.label} ({Math.round(frame.probability * 100)} %). {ux('undetermined.height.lead', l)}</p>
    </div>
  )
  return (
    <div className="nl-result-head nl-undetermined" data-status="undetermined">
      <h2 id="res-title" className="nl-result-title">{ux('undetermined.title', l)}</h2>
      <p className="nl-result-loc">{ux('undetermined.lead', l)}</p>
      {known && <p className="nl-small"><b>{ux('undetermined.known', l)}:</b> {known.label} ({Math.round(known.probability * 100)} %)</p>}
    </div>
  )
}

/** «En duda»: the other hypotheses with their percentage; one opens with for / against and what to examine.
 *  0.4.0: the unmodelled share («otra localización») is listed too, so the percentages add up honestly. */
export function Doubts({ out, others, exam, onExamine, title }: { out: any; others: any[]; exam: any; onExamine?: (s: string, p?: string, side?: FocusSide) => void; title?: string }) {
  const { l } = useT()
  const [open, setOpen] = useState<string>('')
  const o = others.find((x) => x.id === open)
  const unknown = typeof out?.unknown_mass === 'number' ? Math.round(out.unknown_mass * 100) : 0
  if (!others.length && unknown < 5) return null
  // The findings themselves count too: what it explains is in favour, what it leaves out is against. An empty column is not drawn.
  const names = (ps?: string[]) => [...new Set((ps ?? []).map((p) => pointerLabel(p, l)).filter(Boolean))]
  const some = (xs: string[]) => [...new Set(xs)].slice(0, 6)
  const pro = o ? some([...discriminators(o, l).pro, ...names(o.explains)]) : []
  const con = o ? some([...discriminators(o, l).con, ...names(o.contradicting), ...names(o.unexplained)]) : []
  return (
    <section className="nl-doubts" aria-label={l === 'es' ? 'En duda' : 'In doubt'}>
      <h3 className="nl-lbl">{title ?? (l === 'es' ? 'En duda' : 'In doubt')}</h3>
      <div className="nl-doubt-btns" role="group">
        {doubtItems(out, others, l).slice(0, 4).map(({ h: x, title: name }) => (
          <button key={x.id} type="button" className={`nl-doubt${open === x.id ? ' is-on' : ''}`} aria-expanded={open === x.id} onClick={() => setOpen(open === x.id ? '' : x.id)}>
            <span>{name}</span><b>{pctText(x)}</b>
          </button>
        ))}
        {unknown >= 5 && (
          <span className="nl-doubt nl-doubt-unknown" data-unknown title={ux('unknown.help', l)}>
            <span>{ux('unknown.label', l)}</span><b>{unknown}</b>
          </span>
        )}
      </div>
      {o && (
        <div className="nl-doubt-body">
          <div className="nl-pbar"><i style={{ width: `${pct(o)}%` }} /></div>
          <p className="nl-small">{structureName(o, l)}{territoryName(o, l) ? ` · ${territoryName(o, l)}` : ''}</p>
          <div className="nl-forcon">
            {pro.length > 0 && <div><h4 className="nl-lbl">{l === 'es' ? 'A favor' : 'For'}</h4>{pro.map((x) => <p key={x}><Check size={16} aria-hidden="true" />{x}</p>)}</div>}
            {con.length > 0 && <div><h4 className="nl-lbl nl-lbl-or">{l === 'es' ? 'En contra' : 'Against'}</h4>{con.map((x) => <p key={x}><X size={16} aria-hidden="true" />{x}</p>)}</div>}
          </div>
          <NextExams exam={exam} out={out} onExamine={onExamine} bare lead={l === 'es' ? 'Explorar para decidir' : 'Examine to decide'} />
        </div>
      )}
    </section>
  )
}

/** Three quick doubts a clinician has, one line each. */
export function Questions({ h, others, out }: { h: any; others: any[]; out: any }) {
  const { l } = useT()
  const { state } = useApp()
  const [q, setQ] = useState<'why' | 'whynot' | 'missing' | ''>('')
  const split = reasoningSplit(h, out, l)
  const o = others[0]
  const sug = suggestions(out, l, Object.entries(state.entries).filter(([, e]) => e.src === 'default').map(([ptr]) => ptr))
  const answer = q === 'why' ? split.main.slice(0, 2).join(' ')
    : q === 'whynot' && o ? ([...discriminators(o, l).con, ...[...new Set((o.contradicting ?? []).map((p: string) => pointerLabel(p, l)).filter(Boolean))] as string[]].slice(0, 3).join('; ') || (l === 'es' ? 'No hay hallazgos claramente en contra.' : 'Nothing clearly against.'))
    : q === 'missing' ? (sug || (l === 'es' ? 'Nada relevante pendiente.' : 'Nothing relevant pending.')) : ''
  const chip = (id: typeof q, label: string) => <button type="button" className={`nl-chip${q === id ? ' is-on' : ''}`} aria-pressed={q === id} onClick={() => setQ(q === id ? '' : id)}>{label}</button>
  return (
    <section className="nl-questions">
      <div className="nl-chips">
        {chip('why', l === 'es' ? '¿Por qué?' : 'Why?')}
        {o && chip('whynot', l === 'es' ? `¿Por qué no ${hypothesisTitle(o, l).toLowerCase()}?` : `Why not ${hypothesisTitle(o, l).toLowerCase()}?`)}
        {chip('missing', l === 'es' ? '¿Qué falta?' : 'What is missing?')}
      </div>
      {answer && <p className="nl-answer">{answer}</p>}
    </section>
  )
}

/** Level 2: hypotheses in columns, findings in rows, ✓ ✗ –. Built from the engine's discriminators. */
export function Matrix({ hyps, exam }: { hyps: any[]; exam: any }) {
  const { l } = useT()
  // A letter of the headline stands for one or more form fields: each of their rows carries it.
  const letterOf = useMemo(() => new Map(evidencePhrases(hyps[0], exam, l).slice(0, HEAD_MAX).flatMap((x, i) => x.ptrs.map((p) => [pointerLabel(p, l), LETTERS[i]] as const))), [hyps, exam, l])
  const cols = hyps.slice(0, 3)
  const [sel, setSel] = useState<[number, number] | null>(null)
  const rows = useMemo(() => {
    const m = new Map<string, number[]>()
    const put = (label: string, c: number, v: number) => { if (!label) return; const row = m.get(label) ?? cols.map(() => 0); if (Math.abs(v) >= Math.abs(row[c])) row[c] = v; m.set(label, row) }
    cols.forEach((h, c) => {
      for (const d of (h.discriminators ?? []) as any[]) if (d.weight) put(String(d.label ?? '').trim(), c, d.weight > 0 ? 1 : -1)
      for (const ptr of (h.explains ?? []) as string[]) put(pointerLabel(ptr, l), c, 1)
      for (const ptr of (h.contradicting ?? []) as string[]) put(pointerLabel(ptr, l), c, -1)
    })
    // Findings that tell hypotheses apart first, then the shared ones.
    const ranked = [...m.entries()].sort((x, y) => new Set(y[1]).size - new Set(x[1]).size)
    // ALG-B-12: an abnormal finding that NO listed hypothesis explains is always shown (a row of dashes), never lost to the 10-row cut.
    const orphan = [...new Set(((cols[0]?.unexplained ?? []) as string[]).filter((p) => cols.every((h) => !(h.explains ?? []).includes(p))).map((p) => pointerLabel(p, l)))].filter((x) => x && !m.has(x))
    return [...ranked.slice(0, Math.max(4, 10 - orphan.length)), ...orphan.slice(0, 6).map((x) => [x, cols.map(() => 0)] as [string, number[]])]
  }, [cols, l])
  if (!rows.length) return <p className="nl-small">{l === 'es' ? 'Sin hallazgos discriminantes.' : 'No discriminating findings.'}</p>
  const cell = (v: number) => v > 0 ? <Check size={20} strokeWidth={2.6} aria-label="✓" /> : v < 0 ? <X size={20} strokeWidth={2.6} aria-label="✗" /> : <Minus size={18} aria-label="–" />
  return (
    <div className="nl-matrix" role="table">
      <div className="nl-mx-row nl-mx-head" role="row"><span /> {cols.map((h) => <b key={h.id} role="columnheader">{hypothesisTitle(h, l)}<small>{pctText(h)}</small></b>)}</div>
      {rows.map(([label, vs], r) => (
        <div key={label} className="nl-mx-row" role="row">
          <span className="nl-mx-label" role="rowheader">{letterOf.get(label) ? <i className="nl-let">{letterOf.get(label)}</i> : <i className="nl-let nl-let-none" />}{label}</span>
          {vs.map((v, c) => <button key={c} type="button" className={`nl-mx-cell ${v > 0 ? 'ok' : v < 0 ? 'ko' : ''}${sel && sel[0] === r && sel[1] === c ? ' is-sel' : ''}`} onClick={() => setSel([r, c])}>{cell(v)}</button>)}
        </div>
      ))}
      <p className="nl-legend-row"><span className="ok"><Check size={16} aria-hidden="true" />{l === 'es' ? 'a favor' : 'for'}</span><span className="ko"><X size={16} aria-hidden="true" />{l === 'es' ? 'en contra' : 'against'}</span><span><Minus size={16} aria-hidden="true" />{l === 'es' ? 'no discrimina' : 'neutral'}</span></p>
      {sel && (() => { const v = rows[sel[0]][1][sel[1]]; const h = cols[sel[1]]; return (
        <p className="nl-mx-detail">{v > 0 ? (l === 'es' ? 'A favor de' : 'For') : v < 0 ? (l === 'es' ? 'En contra de' : 'Against') : (l === 'es' ? 'No discrimina' : 'Neutral for')} <b>{hypothesisTitle(h, l)}</b>: {rows[sel[0]][0]}</p>) })()}
    </div>
  )
}

/** Level 3: audited chain. Steps with their rule, what each part adds to the score, and a real «what if it weren't there»
 *  (the engine is run again without that finding). The full decision graph stays one more tap away. */
function removeLeaf(exam: any, ptr: string) {
  const c = JSON.parse(JSON.stringify(exam)); const parts = ptr.split('/').slice(1); let o = c
  for (let i = 0; i < parts.length - 1; i++) { o = o?.[parts[i]]; if (!o) return c }
  if (o) delete o[parts[parts.length - 1]]
  return c
}
const BREAK: Record<string, [string, string]> = {
  explained: ['Hallazgos que explica', 'Findings explained'], discriminators: ['Hallazgos que la distinguen', 'Distinguishing findings'],
  unexplained: ['Sin explicar', 'Unexplained'], soft: ['En contra (leve)', 'Against (mild)'], hard: ['En contra (fuerte)', 'Against (strong)'], incompatible: ['Incompatibles', 'Incompatible'],
}
function ChainAudit({ h, out, exam }: { h: any; out: any; exam: any }) {
  const { l } = useT()
  const chain: any[] = out.reasoning_chain ?? []
  const ids: string[] = h.reasoning_step_ids ?? []
  const steps = ids.map((id) => chain.find((c) => c.id === id)).filter(Boolean).map((st) => ({ st, text: renderStep(st, l, chain) })).filter((x) => x.text)
  const b = h.score_breakdown ?? {}
  const rows = Object.entries(BREAK).map(([k, lab]) => [k, lab[l === 'es' ? 0 : 1], Number(b[k] ?? 0)] as const).filter((r) => r[2] !== 0)
  const max = Math.max(1, ...rows.map((r) => Math.abs(r[2])))
  const ptrs = useMemo(() => {
    const seen = new Set<string>(); const res: string[] = []
    for (const p of (h.explains ?? []) as string[]) { const lab = pointerLabel(p, l); if (!seen.has(lab)) { seen.add(lab); res.push(p) } }
    return res.slice(0, 5)
  }, [h, l])
  const [loo, setLoo] = useState<{ ptr: string; title: string; conf: number }[] | null>(null)
  useEffect(() => {
    let alive = true
    if (!exam) { setLoo([]); return }
    Promise.all(ptrs.map(async (ptr) => { try { const o = await runEngine(removeLeaf(exam, ptr)); const top = o.hypotheses?.[0]; return { ptr, title: top ? hypothesisTitle(top, l) : '—', conf: Math.round((o.summary?.confident?.probability ?? top?.confidence ?? 0) * 100) } } catch { return null } }))
      .then((r) => { if (alive) setLoo(r.filter(Boolean) as any) })
    return () => { alive = false }
  }, [ptrs, exam, l])
  const base = Math.round((out.summary?.confident?.probability ?? h.confidence ?? 0) * 100)
  return (
    <div className="nl-audit">
      <h3 className="nl-lbl">{l === 'es' ? 'Pasos y reglas' : 'Steps and rules'}</h3>
      <ol className="nl-audit-steps">
        {steps.map(({ st, text }, i) => (
          <li key={st.id}><span className="nl-audit-n">{i + 1}</span><span>{text}</span>
            <small className="nl-audit-meta">{(st.supporting_findings?.length ?? 0) > 0 && `${st.supporting_findings.length} ${l === 'es' ? 'hallazgos' : 'findings'}`}</small></li>
        ))}
      </ol>
      <h3 className="nl-lbl">{l === 'es' ? 'Qué suma cada parte' : 'What each part adds'}</h3>
      <div className="nl-audit-bars">
        {rows.map(([k, lab, v]) => (
          <div key={k} className="nl-audit-bar"><span>{lab}</span><div className={`nl-pbar${v < 0 || k === 'unexplained' ? ' is-neg' : ''}`}><i style={{ width: `${(Math.abs(v) / max) * 100}%` }} /></div><b>{v > 0 && k !== 'explained' && k !== 'discriminators' ? '−' : '+'}{Math.abs(v)}</b></div>
        ))}
      </div>
      <h3 className="nl-lbl">{l === 'es' ? '¿Y si no estuviera?' : 'What if it were absent?'}</h3>
      {!loo ? <p className="nl-small" role="status">…</p> : loo.length === 0 ? <p className="nl-small">—</p> : (
        <ul className="nl-audit-loo">
          {loo.map((x) => {
            const same = x.title === hypothesisTitle(h, l)
            return <li key={x.ptr}><span className="nl-audit-what">{l === 'es' ? 'Sin' : 'Without'} <b>{pointerLabel(x.ptr, l)}</b></span><span className={same ? '' : 'nl-audit-changes'}>{same ? (l === 'es' ? 'sigue igual' : 'unchanged') : x.title}</span><b>{base}% → {x.conf}%</b></li>
          })}
        </ul>
      )}
    </div>
  )
}
export function Cadena({ out, exam, extra, h }: { out: any; exam: any; extra: ReactNode; h: any }) {
  const { l } = useT()
  const [open, setOpen] = useState(false)
  const [expl, setExpl] = useState(false)
  const name = l === 'es' ? 'Grafo de síntomas' : 'Symptom graph'
  return (
    <>
      <button type="button" className="nl-btn nl-btn-secondary" onClick={() => setOpen(true)}><GitBranch size={18} aria-hidden="true" />{name}</button>
      {open && (
        <Sheet title={name} onClose={() => setOpen(false)} tall variant="dialog">
          <DecisionGraph out={out} exam={exam} />
          <button type="button" className="nl-fold-btn" aria-expanded={expl} onClick={() => setExpl((x) => !x)}><ChevronDown size={18} aria-hidden="true" className={expl ? 'nl-rot' : ''} />{l === 'es' ? 'Explicaciones' : 'Explanations'}</button>
          {expl && <><ChainAudit h={h} out={out} exam={exam} />{extra}</>}
        </Sheet>
      )}
    </>
  )
}

export function MatrixToggle({ hyps, exam }: { hyps: any[]; exam: any }) {
  const { l } = useT()
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className="nl-btn nl-btn-primary-blue" aria-expanded={open} onClick={() => setOpen((x) => !x)}>{l === 'es' ? 'Matriz de evidencia' : 'Evidence matrix'}<ChevronDown size={16} aria-hidden="true" className={open ? 'nl-rot' : ''} /></button>
      {open && <div className="nl-matrix-wrap"><Matrix hyps={hyps} exam={exam} /></div>}
    </>
  )
}
export { scaleOf }
