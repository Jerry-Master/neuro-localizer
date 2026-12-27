// v3 result blocks: multifocal lesions, certainty ladder («qué es seguro y qué no»), next most useful examination and the
// entry to the decision graph. All copy goes through catalog labels: no pointers, ids or codes on screen.
import { ChevronRight, GitBranch, Layers, Microscope } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useT, type FocusSide } from '../app/ctx'
import { lookupLeaf, SECTIONS } from '../catalog/catalog'
import { leafLabel, valueText } from '../model/format'
import { discriminateExams, hypothesisTitle, ladderSteps, structureName, unexplainedPhrases } from '../result/present'
import { runNextExams } from '../engine/run'
import { ux } from '../i18n/ux'
import { DecisionGraph } from './DecisionGraph'
import { Sheet } from './Sheet'

const pct = (x: number) => `${Math.round((x ?? 0) * 100)} %`

export function Multifocal({ out, lesions, exam }: { out: any; lesions: any[]; exam: any }) {
  const { l } = useT()
  const uniq: string[][] = out.multifocal?.unique ?? []
  return (
    <section className="nl-mf" data-result="multifocal" aria-labelledby="nl-mf-title">
      <h3 id="nl-mf-title"><Layers size={18} aria-hidden="true" />{ux('mf.title', l)}</h3>
      <p className="nl-small nl-muted">{ux('mf.help', l, { n: lesions.length })}</p>
      <ol className="nl-mf-list">
        {lesions.map((h, i) => {
          const own = unexplainedPhrases({ unexplained: uniq[i] ?? [] }, exam, l)
          return (
            <li key={h.id} className="nl-mf-item">
              <span className="nl-mf-badge" aria-hidden="true">{i + 1}</span>
              <div>
                <strong>{hypothesisTitle(h, l)}</strong>
                <p className="nl-small">{structureName(h, l)}</p>
                {own.length > 0 && <p className="nl-small nl-muted">{ux('mf.own', l)}: {own.join('; ')}</p>}
              </div>
            </li>
          )
        })}
      </ol>
      <p className="nl-small" data-ladder-note>{ux('ladder.note', l)}</p>
    </section>
  )
}

export function Ladder({ out }: { out: any }) {
  const { l } = useT()
  const s = out.summary
  if (!s?.ladder?.length || out.multifocal) return null
  return (
    <section className="nl-ladder" aria-labelledby="nl-ladder-title">
      <h3 id="nl-ladder-title">{ux('ladder.title', l)}</h3>
      {!s.confident && <p className="nl-small">{ux('ladder.noStep', l)}</p>}
      <ol>
        {ladderSteps(out).map((st: any, i: number) => {
          const sure = s.confident && st.scope === s.confident.scope && st.label === s.confident.label
          const likely = s.most_likely && st.label === s.most_likely.label && st.scope === s.most_likely.scope
          return (
            <li key={i} className={`nl-ladder-step${st.probability >= 0.7 ? ' is-sure' : ''}${sure ? ' is-key' : ''}`}>
              <div className="nl-ladder-row">
                <span className="nl-ladder-label">{st.label.charAt(0).toUpperCase() + st.label.slice(1)}</span>
                <span className="nl-ladder-pct">{pct(st.probability)}</span>
              </div>
              <div className="nl-ladder-bar" aria-hidden="true"><i style={{ width: `${Math.round((st.probability ?? 0) * 100)}%` }} /></div>
              {(sure || likely) && <span className={`nl-ladder-tag${sure ? ' is-sure' : ''}`}>{sure ? ux('ladder.confident', l) : ux('ladder.likely', l)}</span>}
            </li>
          )
        })}
      </ol>
      <p className="nl-legend-row"><span><i className="nl-sw nl-sw-or" />{l === 'es' ? 'localización propuesta' : 'proposed localization'}</span></p>
    </section>
  )
}

/** Value of a simulated outcome in clinical words (catalog field labels; «Plantar: extensor»). */
function outcomeValue(ptr: string, v: unknown, l: 'es' | 'en') {
  const hit = lookupLeaf(ptr)
  const raw = v && typeof v === 'object' ? Object.values(v as object)[0] : v
  return hit ? valueText(hit.ref.field, raw as any, l) : String(raw ?? '')
}

export function NextExams({ exam, out, onExamine, bare, lead }: { exam: any; out: any; onExamine?: (section: string, ptr?: string, side?: FocusSide) => void; bare?: boolean; lead?: string }) {
  const { l } = useT()
  const [items, setItems] = useState<any[] | null>(null)
  useEffect(() => {
    let alive = true; setItems(null)
    if (!exam || out?.status === 'insufficient_data') { setItems([]); return }
    runNextExams(exam).then((x) => { if (alive) setItems(x) }).catch(() => { if (alive) setItems([]) })
    return () => { alive = false }
  }, [exam, out])
  if (items && !items.length) return null
  const outLabel = (o: any) => (o?.top ? [...new Set([hypothesisTitle(o.top, l), o.confident ?? structureName({ structure: { label: o.top.label } }, l)].filter(Boolean))].join(' — ') : ux('next.same', l))
  const body = (
    <section className="nl-next" aria-labelledby="nl-next-title">
      {!bare && <h3 id="nl-next-title"><Microscope size={18} aria-hidden="true" />{ux('next.title', l)}</h3>}
      {!items ? <p className="nl-small nl-muted" role="status">{ux('next.loading', l)}</p> : <>
        {!bare && <p className="nl-small nl-muted">{ux('next.help', l)}</p>}
        <ul>
          {items.map((x) => {
            const hit = lookupLeaf(x.pointer)
            const section = hit?.ref.section.id ?? SECTIONS[0].id
            const normal = x.outcomes.find((o: any) => !o.abnormal); const abn = x.outcomes.filter((o: any) => o.abnormal)
            return (
              <li key={x.pointer}>
                <button type="button" className="nl-next-item" data-next={section} onClick={() => onExamine?.(section, hit?.ref.field.ptr, hit?.side)}>
                  <span className="nl-next-what">{leafLabel(x.pointer, l)}<ChevronRight size={18} aria-hidden="true" /></span>
                  <span className="nl-next-if"><b>{ux('next.ifNormal', l)}:</b> {outLabel(normal)}</span>
                  {abn.slice(0, 1).map((o: any, i: number) => <span key={i} className="nl-next-if"><b>{ux('next.ifAbnormal', l)} ({outcomeValue(x.pointer, o.value, l)}):</b> {outLabel(o)}</span>)}
                </button>
              </li>
            )
          })}
        </ul>
      </>}
    </section>
  )
  // `lead`: the caller's heading lives here so it disappears with the list when there is nothing left to examine.
  return lead ? (
    <section className="nl-next-lead" aria-label={lead}>
      <h3 className="nl-lbl">{lead}</h3>
      {body}
    </section>
  ) : body
}

/** «Explora esto»: the engine's own DISCRIMINATE suggestions (ordered, with what each outcome would say); without them, the older next-exam search. */
export function ExploreThis({ exam, out, onExamine, lead }: { exam: any; out: any; onExamine?: (section: string, ptr?: string, side?: FocusSide) => void; lead: string }) {
  const { l } = useT()
  const disc = discriminateExams(out, l)
  if (!disc.length) return <NextExams exam={exam} out={out} onExamine={onExamine} bare lead={lead} />
  return (
    <section className="nl-next-lead" aria-label={lead}>
      <h3 className="nl-lbl">{lead}</h3>
      <section className="nl-next">
        <ul>
          {disc.map((x, i) => {
            const hit = lookupLeaf(x.pointer)
            const section = hit?.ref.section.id ?? SECTIONS[0].id
            return (
              <li key={x.pointer}>
                <button type="button" className="nl-next-item" data-next={section} onClick={() => onExamine?.(section, hit?.ref.field.ptr, hit?.side)}>
                  <span className="nl-next-what">{leafLabel(x.pointer, l)}<ChevronRight size={18} aria-hidden="true" /></span>
                  {/* the same sentence for the next test is said once */}
                  {!x.ifNormal && !x.ifAbnormal && x.reason && x.reason !== disc[i - 1]?.reason && <span className="nl-next-if">{x.reason}</span>}
                  {x.ifNormal && <span className="nl-next-if"><b>{ux('next.ifNormal', l)}:</b> {x.ifNormal}</span>}
                  {x.ifAbnormal && <span className="nl-next-if"><b>{ux('next.ifAbnormal', l)}:</b> {x.ifAbnormal}</span>}
                </button>
              </li>
            )
          })}
        </ul>
      </section>
    </section>
  )
}

export function GraphEntry({ out, exam }: { out: any; exam: any }) {
  const { l } = useT()
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className="nl-btn nl-btn-secondary nl-graph-open" onClick={() => setOpen(true)}><GitBranch size={18} aria-hidden="true" />{ux('graph.open', l)}</button>
      {open && <Sheet title={ux('graph.title', l)} onClose={() => setOpen(false)} tall variant="dialog"><DecisionGraph out={out} exam={exam} /></Sheet>}
    </>
  )
}
