import { ChevronDown, Info } from 'lucide-react'
import { useState } from 'react'
import type { LesionType } from '../../../viewer3d/src/viewer/types'
import { useT } from '../app/ctx'
import type { Key } from '../i18n/strings'
import { against, discriminators, hypothesisTitle, notExplained, notices, present, reasoningSplit, scaleOf, structureName, suggestions, territoryName } from '../result/present'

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

export function ResultCard({ out, nature, setNature }: { out: any; nature: string; setNature: (n: string) => void }) {
  const { t, l } = useT()
  const [others, setOthers] = useState(false)
  const [missing, setMissing] = useState(false)
  const [help, setHelp] = useState(false)
  const [full, setFull] = useState(false)
  const [natOpen, setNatOpen] = useState(false)
  const p = present(out)
  if (p.status === 'none') return (
    <article className="nl-result"><p className="nl-notice nl-notice-info">{t('result.none')}</p><Footer /></article>
  )
  const h = p.main
  const terr = territoryName(h, l)
  const sug = suggestions(out, l)
  const notes = notices(out, l)
  const hyps = out.hypotheses
  const split = reasoningSplit(h, out, l)
  const ScaleTag = ({ hh }: { hh: any }) => <span className={`nl-scale nl-scale-${scaleOf(hh, hyps)}`}>{t(`result.scale.${scaleOf(hh, hyps)}` as Key)}</span>
  const nat = NATURES.find((n) => n.id === nature)
  return (
    <article className="nl-result" aria-labelledby="res-title">
      <div className="nl-result-head">
        <ScaleTag hh={h} />
        <h2 id="res-title" className="nl-result-title">{hypothesisTitle(h, l)}</h2>
        {p.low && <p className="nl-notice nl-notice-info">{t('result.lowConfidence')}</p>}
      </div>
      <dl className="nl-summary">
        <div><dt>{t('result.location')}</dt><dd>{structureName(h, l)}</dd></div>
        {terr && <div><dt>{t('result.territory')}</dt><dd>{terr}</dd></div>}
      </dl>
      {/* Optional and folded: the doctor's own hypothesis of the cause only recolours the 3D view. */}
      <section className="nl-fold nl-nature-fold">
        <button type="button" className="nl-fold-btn" aria-expanded={natOpen} onClick={() => setNatOpen((x) => !x)}>
          <ChevronDown size={18} aria-hidden="true" className={natOpen ? 'nl-rot' : ''} />{t('result.nature')}{nat && !natOpen ? `: ${nat[l]}` : ''}
        </button>
        {natOpen && (
          <>
            <div className="nl-chips" role="radiogroup" aria-label={t('result.nature')}>
              {NATURES.map((n) => (
                <button key={n.id} type="button" role="radio" aria-checked={nature === n.id} className={`nl-chip${nature === n.id ? ' is-on' : ''}`} onClick={() => setNature(nature === n.id ? '' : n.id)}>{n[l]}</button>
              ))}
            </div>
            <p className="nl-muted nl-small">{t('result.natureHelp')}</p>
          </>
        )}
      </section>
      <section className="nl-reasoning">
        <h3>{t('result.reasoning')}</h3>
        <ul>{split.main.map((s, i) => <li key={i}>{s}</li>)}</ul>
        {split.rest.length > 0 && (
          <div className="nl-fold-reasoning">
            <button type="button" className="nl-fold-btn" aria-expanded={full} onClick={() => setFull((x) => !x)}>
              <ChevronDown size={18} aria-hidden="true" className={full ? 'nl-rot' : ''} />{full ? t('result.reasoningLess') : t('result.reasoningFull')}
            </button>
            {full && <><ul>{split.rest.map((s, i) => <li key={i}>{s}</li>)}</ul><Disc h={h} /></>}
          </div>
        )}
        {split.rest.length === 0 && <Disc h={h} />}
      </section>
      {notes.length > 0 && (
        <section className="nl-notes">
          <h3>{t('result.notices')}</h3>
          {notes.map((n, i) => <p key={i} className="nl-notice nl-notice-info"><Info size={16} aria-hidden="true" />{n}</p>)}
        </section>
      )}
      {p.others.length > 0 && (
        <section className="nl-fold">
          <div className="nl-fold-head">
            <button type="button" className="nl-fold-btn" aria-expanded={others} onClick={() => setOthers((o) => !o)}>
              <ChevronDown size={18} aria-hidden="true" className={others ? 'nl-rot' : ''} />{t('result.others')} ({p.others.length})
            </button>
            <button type="button" className="nl-icon-btn sm" aria-expanded={help} aria-label={t('result.scaleHelp')} onClick={() => setHelp((x) => !x)}><Info size={18} /></button>
          </div>
          {help && <p className="nl-muted nl-small">{t('result.scaleHelp')} {t('result.orderHelp')}</p>}
          {others && (
            <ul className="nl-hyps">
              {p.others.map((o: any) => {
                const ne = notExplained(o, l), ag = against(o, l)
                return (
                  <li key={o.id} className="nl-hyp">
                    <div className="nl-hyp-head"><strong>{hypothesisTitle(o, l)}</strong><ScaleTag hh={o} /></div>
                    <p className="nl-small">{structureName(o, l)}</p>
                    {territoryName(o, l) && <p className="nl-small nl-muted">{t('result.territory')}: {territoryName(o, l)}</p>}
                    {ne && <p className="nl-small">{t('result.notExplained', { list: ne })}</p>}
                    {ag && <p className="nl-small">{t('result.against', { list: ag })}</p>}
                    <Disc h={o} />
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      )}
      {sug && (
        <section className="nl-fold">
          <button type="button" className="nl-fold-btn" aria-expanded={missing} onClick={() => setMissing((o) => !o)}>
            <ChevronDown size={18} aria-hidden="true" className={missing ? 'nl-rot' : ''} />{t('result.suggest')}
          </button>
          {missing && <p>{t('result.suggestText', { list: sug })}</p>}
        </section>
      )}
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

function Footer() {
  const { t } = useT()
  return (
    <footer className="nl-proto">
      <p>{t('result.disclaimer')}</p>
      <p>{t('result.validationNote')}</p>
    </footer>
  )
}
