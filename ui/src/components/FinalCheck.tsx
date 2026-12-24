import { CircleDashed, OctagonAlert, TriangleAlert } from 'lucide-react'
import { lookupLeaf, SECTIONS } from '../catalog/catalog'
import { useApp, useT } from '../app/ctx'
import { ux } from '../i18n/ux'
import { evo } from '../i18n/evo'
import { blockers, lostWarnings, softWarnings } from '../model/exam'
import { pointerLabel, tx } from '../model/format'
import { sectionSummary, untouchedSections } from '../model/defaults'
import { sectionStats } from './Section'
import { phrasesFromEntries } from '../model/syndrome-phrases'

/** Final confirmation (03 §6): summary per system + what was not examined. "Localizar" always passes here. */
export function FinalCheck({ problems, confirmDefaults, setConfirmDefaults, dates = 1 }: { /** number of dated exams that will be sent */ dates?: number; problems: string[]; confirmDefaults: boolean; setConfirmDefaults: (v: boolean) => void }) {
  const { state, l, openMore } = useApp()
  const { t } = useT()
  const bl = blockers(state)
  const warn = softWarnings(state), lost = lostWarnings(state)
  const unconfirmed = Object.values(state.entries).some((e) => !e.ok)   // its notice is the first of softWarnings and has the violet of «sin confirmar»
  const untouched = untouchedSections(state.entries)
  const per = SECTIONS.map((s) => ({ s, n: Object.keys(state.entries).filter((p) => lookupLeaf(p)?.ref.section.id === s.id).length, sum: sectionSummary(s, state.entries, l) }))
  return (
    <div className="nl-final">
      {bl.length > 0 && (
        <div className="nl-notice nl-notice-warn" role="alert">
          <strong>{t('final.blocked')}</strong>
          <ul>{bl.map((b, i) => <li key={i}>{b.kind === 'incomplete' && b.ptr ? t('final.incomplete', { name: pointerLabel(b.ptr, l) || tx(b.text, l) }) : tx(b.text, l)}</li>)}</ul>
        </div>
      )}
      {problems.length > 0 && <p className="nl-notice nl-notice-warn" role="alert"><OctagonAlert size={16} aria-hidden="true" />{t('copy.error.validation', { list: problems.join(', ') })}</p>}
      {lost.map((w, i) => <p key={`l${i}`} className="nl-notice nl-notice-warn" data-lost><TriangleAlert size={16} aria-hidden="true" />{tx(w, l)}</p>)}
      {warn.map((w, i) => <p key={i} className={`nl-notice ${i === 0 && unconfirmed ? 'nl-notice-unconfirmed' : 'nl-notice-info'}`}><TriangleAlert size={16} aria-hidden="true" />{tx(w, l)}</p>)}
      <h3 className="nl-group-title">{t('final.recorded')}</h3>
      <ul className="nl-final-list">
        {per.filter((x) => x.n > 0).map(({ s, sum }) => {
          const st = sectionStats(s, state.entries, openMore)
          const counter = `${sum.phrases.length ? `${sum.phrases.length}✗ · ` : ''}${st.done}/${st.total}`
          return (
            <li key={s.id} className={`nl-final-${sum.status}`}>
              <span>
                <span className="nl-final-name">{s.title[l]}</span>
                {sum.status === 'abnormal' && <span className="nl-final-sum">{(phrasesFromEntries(state.entries, s.id, l).join(' · ') || sum.text)}</span>}
              </span>
              <span className="nl-counter">{st.total ? counter : ''}</span>
            </li>
          )
        })}
      </ul>
      {untouched.length > 0 && (
        <div className="nl-confirm-defaults">
          <label className="nl-check">
            <input type="checkbox" checked={confirmDefaults} onChange={(e) => setConfirmDefaults(e.target.checked)} />
            <span>{ux('final.confirmDefaults', l)}</span>
          </label>
          <p className="nl-small nl-muted">{untouched.map((s) => s.title[l]).join(' · ')}</p>
          <p className="nl-small nl-muted">{ux('final.confirmDefaultsHelp', l)}{dates > 1 && ` ${evo('confirmAll', l)}`}</p>
        </div>
      )}
      <h3 className="nl-group-title">{t('final.omitted')}</h3>
      {per.some((x) => x.n === 0)
        ? <ul className="nl-final-list nl-omitted">{per.filter((x) => x.n === 0).map(({ s }) => <li key={s.id}><CircleDashed size={16} aria-hidden="true" />{s.title[l]}</li>)}</ul>
        : <p className="nl-muted">{t('final.omittedNone')}</p>}
    </div>
  )
}
