import { ChevronDown, ChevronRight, Info, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import type { LesionType } from '../../../viewer3d/src/viewer/types'
import { useApp, useT, type FocusSide } from '../app/ctx'
import { abnormalCount, hasDefaults, contextPhrases, pendingItems } from '../model/defaults'
import type { Key } from '../i18n/strings'
import { against, discriminators, headlineAlternatives, headlineTitle, hypothesisTitle, isCoarse, contextNotices, notices, present, reasoningSplit, scaleOf, structureName, suggestions, territoryName, unexplainedPhrases } from '../result/present'
import { SECTIONS } from '../catalog/catalog'
import { ux } from '../i18n/ux'
import { ExploreThis, Ladder, Multifocal } from './ResultV3'
import { EvolutionNote, TimeNote } from './evolution/EvolutionNote'
import { AffectedLists, Cadena, CotaHead, Doubts, MatrixToggle, Questions, UndeterminedHead } from './ResultCota'

// Optional, entered by the doctor; never inferred by the engine and never changes the ranking.
export const NATURES: { id: string; es: string; en: string; viewer: LesionType }[] = [
  { id: 'vascularIschemic', es: 'Vascular isquémica', en: 'Ischaemic vascular', viewer: 'ischemic' },
  { id: 'vascularHemorrhagic', es: 'Vascular hemorrágica', en: 'Haemorrhagic vascular', viewer: 'hemorrhagic' },
  { id: 'vascularMalformation', es: 'Malformación vascular', en: 'Vascular malformation', viewer: 'vascular_malformation' },
  { id: 'tumoral', es: 'Tumoral', en: 'Tumoral', viewer: 'neoplastic' },
  { id: 'demyelinating', es: 'Desmielinizante', en: 'Demyelinating', viewer: 'demyelinating' },
  { id: 'inflammatory', es: 'Inflamatoria (no infecciosa)', en: 'Inflammatory (non-infectious)', viewer: 'autoimmune' },
  { id: 'infectious', es: 'Infecciosa', en: 'Infectious', viewer: 'inflammatory_infectious' },
  { id: 'traumatic', es: 'Traumática', en: 'Traumatic', viewer: 'traumatic' },
  { id: 'compressive', es: 'Compresiva (extrínseca)', en: 'Compressive (extrinsic)', viewer: 'compressive' },
  { id: 'degenerative', es: 'Degenerativa', en: 'Degenerative', viewer: 'degenerative' },
  { id: 'metabolic', es: 'Metabólico-tóxica', en: 'Metabolic-toxic', viewer: 'metabolic_toxic' },
  { id: 'hereditary', es: 'Hereditaria', en: 'Hereditary', viewer: 'hereditary' },
]

/** «Sin explicar»: clinical phrases, never pointers. */
function Unexplained({ h, exam }: { h: any; exam: any }) {
  const { l } = useT()
  const xs = unexplainedPhrases(h, exam, l)
  if (!xs.length) return null
  return (
    <div className="nl-unexplained">
      <h4 className="nl-group-title">{ux('result.unexplained', l)}</h4>
      <ul>{xs.map((x, i) => <li key={i}>{x}</li>)}</ul>
    </div>
  )
}
const CoarseTag = ({ h }: { h: any }) => { const { l } = useT(); return isCoarse(h) ? <span className="nl-coarse">{ux('result.coarse', l)}</span> : null }

export function ResultCard({ out, nature, setNature, exam, onExamine }: { out: any; nature: string; setNature: (n: string) => void; exam?: any; onExamine?: (section: string, ptr?: string, side?: FocusSide) => void }) {
  const { t, l } = useT()
  const [others, setOthers] = useState(false)
  const [missing, setMissing] = useState(false)
  const [help, setHelp] = useState(false)
  const [full, setFull] = useState(false)
  const { state } = useApp()
  const p = present(out)
  // VP: with no abnormal finding marked there is nothing to localize, whatever the engine says. List only what is
  // still «No explorado» (never what shows as normal by default), each item opening its section.
  // With several dates a sign that has recovered still localizes: nothing abnormal today is not «nothing».
  if (abnormalCount(state.entries) === 0 && !out.evolution?.carried?.length) {
    const items = pendingItems(state.entries)
    return (
      <article className="nl-result" data-result="zero">
        <p className="nl-notice nl-notice-info"><Info size={16} aria-hidden="true" />{ux(contextPhrases(state.entries, l).length ? 'result.zeroContext' : 'result.zero', l)}</p>
        <Context out={out} />
        <section className="nl-examine">
          <h3>{ux('result.pending.title', l)}</h3>
          {items.length > 0 ? <>
            <ul>
              {items.map((it) => (
                <li key={it.ptr ?? it.section}>
                  <button type="button" className="nl-example" data-examine={it.section} data-ptr={it.ptr} onClick={() => onExamine?.(it.section, it.ptr)}>
                    <span>{it.label[l]}{it.ptr && <span className="nl-muted nl-small"> · {SECTIONS.find((x) => x.id === it.section)!.title[l]}</span>}</span><ChevronRight size={18} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </> : <p className="nl-muted">{ux('result.pending.none', l)}</p>}
        </section>
        <Footer />
      </article>
    )
  }
  const examine = p.examine.filter((id) => !hasDefaults(id, state.entries))
  if (p.status === 'none') return (
    <article className="nl-result">
      <p className="nl-notice nl-notice-info"><Info size={16} aria-hidden="true" />{t('result.none')}</p>
      {examine.length > 0 && (
        <section className="nl-examine">
          <h3>{ux('result.examine.title', l)}</h3>
          <ul>
            {examine.map((id) => (
              <li key={id}>
                <button type="button" className="nl-example" data-examine={id} onClick={() => onExamine?.(id)}>
                  <span>{SECTIONS.find((x) => x.id === id)!.title[l]}</span><ChevronRight size={18} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Context out={out} />
      <Footer />
    </article>
  )
  const h = p.main
  const terr = territoryName(h, l)
  const sug = suggestions(out, l, Object.entries(state.entries).filter(([, e]) => e.src === 'default').map(([ptr]) => ptr))
  const notes = notices(out, l)
  const hyps = out.hypotheses
  const split = reasoningSplit(h, out, l)
  const ScaleTag = ({ hh }: { hh: any }) => <span className={`nl-scale nl-scale-${scaleOf(hh, hyps)}`}>{t(`result.scale.${scaleOf(hh, hyps)}` as Key)}</span>
  const multi = p.lesions && p.lesions.length > 1
  const title = headlineTitle(out, p.headline, (k, prm) => ux(k, l, prm))
  const extra = (
    <section className="nl-reasoning nl-reasoning-full">
      <h3>{t('result.reasoning')}</h3>
      <ul>{[...split.main, ...split.rest].map((x, i) => <li key={i}>{x}</li>)}</ul>
      <Disc h={h} />
      <Unexplained h={h} exam={exam} />
      {notes.length > 0 && notes.map((n, i) => <p key={i} className="nl-notice nl-notice-info"><Info size={16} aria-hidden="true" />{n}</p>)}
    </section>
  )
  return (
    <article className="nl-result nl-cota-result" aria-labelledby="res-title">
      {p.lowStatus && <p className="nl-notice nl-notice-warn" role="status"><TriangleAlert size={16} aria-hidden="true" />{ux('result.lowConfidence', l)}</p>}
      {p.low && <p className="nl-notice nl-notice-info"><Info size={16} aria-hidden="true" />{t('result.lowConfidence')}</p>}
      {multi ? (
        <>
          <div className="nl-result-head"><h2 id="res-title" className="nl-result-title">{title ?? ux('graph.res.multi', l, { n: p.lesions?.length ?? 0 })}</h2></div>
          <Multifocal out={out} lesions={p.lesions ?? []} exam={exam} />
        </>
      ) : p.undetermined ? <UndeterminedHead out={out} /> : <CotaHead h={h} out={out} exam={exam} label={title} />}
      <EvolutionNote out={out} />
      <TimeNote out={out} onExamine={onExamine} />
      {p.undetermined && (
        <ExploreThis exam={exam} out={out} onExamine={onExamine} lead={ux('undetermined.next', l)} />
      )}
      <Ladder out={out} />
      {!multi && !p.undetermined && <AffectedLists out={out} h={h} exam={exam} />}
      {!multi && <Doubts out={out} others={(p.undetermined || (headlineAlternatives(out).length >= 2 && !out?.summary?.most_likely)) ? [h, ...p.others].filter(Boolean) : p.others} exam={exam} onExamine={onExamine} title={p.undetermined ? ux('undetermined.closest', l) : (headlineAlternatives(out).length >= 2 && !out?.summary?.most_likely ? (l === 'es' ? 'Candidatas' : 'Candidates') : undefined)} />}
      {!multi && !p.undetermined && <Questions h={h} others={p.others} out={out} />}
      <div className="nl-result-actions">
        {!multi && <MatrixToggle hyps={[h, ...p.others]} exam={exam} />}
        <Cadena out={out} exam={exam} extra={extra} h={h} />
      </div>
      <Context out={out} />
      <Footer />
    </article>
  )
}

function Disc({ h }: { h: any }) {
  const { t, l } = useT()
  const d = discriminators(h, l)
  if (!d.pro.length && !d.con.length) return null
  const list = (xs: string[]) => xs.join('; ')
  return (
    <div className="nl-disc">
      {d.pro.length > 0 && <p className="nl-small nl-disc-pro">{t('result.pro', { list: list(d.pro) })}</p>}
      {d.con.length > 0 && <p className="nl-small nl-disc-con">{t('result.con', { list: list(d.con) })}</p>}
    </div>
  )
}

/** What was recorded as context and the notices it opens: said apart, so nobody thinks the percentage took it into account. */
function Context({ out }: { out: any }) {
  const { l } = useT()
  const { state } = useApp()
  const xs = contextPhrases(state.entries, l), warns = contextNotices(out)
  if (!xs.length && !warns.length) return null
  return (
    <section className="nl-noted" data-result="context">
      <h3 className="nl-lbl">{ux('result.context', l)}</h3>
      {xs.length > 0 && <p>{xs.join(' · ')}</p>}
      {warns.map((w) => <p key={w} className="nl-notice nl-notice-info"><Info size={16} aria-hidden="true" />{w}</p>)}
      {xs.length > 0 && <p className="nl-small nl-muted">{ux('result.contextHelp', l)}</p>}
    </section>
  )
}

function Footer() {
  const { t } = useT()
  return (
    <footer className="nl-proto">
      <p>{t('result.disclaimer')}</p>
      <p>{t('result.validationNote')}</p>
    </footer>
  )
}
