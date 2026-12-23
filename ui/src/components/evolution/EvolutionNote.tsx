// Result blocks that depend on time: the course over the dated exams and «reassess in 1–2 weeks» (engine notice TIME_DEPENDENT).
import { Info } from 'lucide-react'
import { useT, type FocusSide } from '../../app/ctx'
import { FIELDS, lookupLeaf } from '../../catalog/catalog'
import { evo } from '../../i18n/evo'
import { pointerLabel } from '../../model/format'
import { addStep, shortDate, withPrecision } from '../../model/moment'

export function EvolutionNote({ out }: { out: any }) {
  const { l } = useT()
  const ev = out?.evolution
  if (!ev?.text) return null
  return (
    <section className="nl-evo-note" data-result="evolution" aria-labelledby="res-evo">
      <Info size={18} aria-hidden="true" />
      <div><h3 id="res-evo">{evo('res.title', l)} · {(ev.dates as string[]).map((d) => shortDate(d, l)).join(' → ')}</h3><p>{ev.text}</p></div>
    </section>
  )
}

/** Fields to examine again, both sides of one field as a single button. */
function fieldsOf(ptrs: string[]): { ptr: string; section: string; side?: FocusSide }[] {
  const out: { ptr: string; section: string; side?: FocusSide }[] = []
  for (const p of ptrs) {
    const hit = lookupLeaf(p) ?? lookupLeaf(`${p}/response`); if (!hit) continue
    const same = out.find((x) => x.ptr === hit.ref.field.ptr)
    if (same) { if (hit.side && same.side !== hit.side) same.side = 'both' } else out.push({ ptr: hit.ref.field.ptr, section: hit.ref.section.id, side: hit.side })
  }
  return out
}

export function TimeNote({ out, onExamine }: { out: any; onExamine?: (section: string, ptr?: string, side?: FocusSide) => void }) {
  const { l } = useT()
  const w = (out?.warnings ?? []).find((x: any) => x.code === 'TIME_DEPENDENT' || x.code === 'FLACCID_PERSISTS')
  if (!w) return null
  const last = (out.evolution?.dates ?? []).at(-1) as string | undefined
  const t = w.time
  const [a, b] = last && t && last.length > 7 ? t.reassess_days.map((n: number) => shortDate(addStep(withPrecision(last, 'day'), { n, unit: 'day' }), l)) : []
  const title = !t ? evo('persist.title', l) : a ? evo('time.title.on', l, { a, b }) : evo('time.title', l)
  return (
    <section className="nl-evo-note is-time" data-result="time" aria-labelledby="res-time">
      <Info size={18} aria-hidden="true" />
      <div>
        <h3 id="res-time">{title}</h3>
        <p>{w.text}{t && <> {t.would_change}</>}</p>
        {t && <div className="nl-evo-again"><b>{evo('time.fields', l)}</b>{fieldsOf(t.reexamine).map((f) => <button key={f.ptr} type="button" className="nl-evo-cut" onClick={() => onExamine?.(f.section, f.ptr, f.side)}>{FIELDS.find((x) => x.field.ptr === f.ptr)?.field.label[l] ?? pointerLabel(f.ptr, l)}</button>)}</div>}
      </div>
    </section>
  )
}
