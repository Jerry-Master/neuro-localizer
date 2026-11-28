import { CircleDashed, OctagonAlert, TriangleAlert } from 'lucide-react'
import { lookupLeaf, SECTIONS } from '../catalog/catalog'
import { useApp, useT } from '../app/ctx'
import { blockers, softWarnings } from '../model/exam'
import { pointerLabel, tx } from '../model/format'

/** Final confirmation (03 §6): summary per system + what was not examined. "Localizar" always passes here. */
export function FinalCheck({ problems }: { problems: string[] }) {
  const { state, l } = useApp()
  const { t, tn } = useT()
  const bl = blockers(state)
  const warn = softWarnings(state)
  const per = SECTIONS.map((s) => ({ s, n: Object.keys(state.entries).filter((p) => lookupLeaf(p)?.ref.section.id === s.id).length }))
  return (
    <div className="nl-final">
      {bl.length > 0 && (
        <div className="nl-notice nl-notice-warn" role="alert">
          <strong>{t('final.blocked')}</strong>
          <ul>{bl.map((b, i) => <li key={i}>{b.kind === 'incomplete' && b.ptr ? t('final.incomplete', { name: pointerLabel(b.ptr, l) || tx(b.text, l) }) : tx(b.text, l)}</li>)}</ul>
        </div>
      )}
      {problems.length > 0 && <p className="nl-notice nl-notice-warn" role="alert"><OctagonAlert size={16} aria-hidden="true" />{t('copy.error.validation', { list: problems.join(', ') })}</p>}
      {warn.map((w, i) => <p key={i} className="nl-notice nl-notice-info"><TriangleAlert size={16} aria-hidden="true" />{tx(w, l)}</p>)}
      <h3 className="nl-group-title">{t('final.recorded')}</h3>
      <ul className="nl-final-list">
        {per.filter((x) => x.n > 0).map(({ s, n }) => <li key={s.id}><span>{s.title[l]}</span><span className="nl-counter">{tn('final.findings', n)}</span></li>)}
      </ul>
      <h3 className="nl-group-title">{t('final.omitted')}</h3>
      {per.some((x) => x.n === 0)
        ? <ul className="nl-final-list nl-omitted">{per.filter((x) => x.n === 0).map(({ s }) => <li key={s.id}><CircleDashed size={16} aria-hidden="true" />{s.title[l]}</li>)}</ul>
        : <p className="nl-muted">{t('final.omittedNone')}</p>}
    </div>
  )
}
