// The course screen (several dates): pending reviews per date, the timeline table, and its own action bar.
import { ListChecks, Plus, TriangleAlert } from 'lucide-react'
import type { Ref } from 'react'
import type { Locale } from '../catalog/types'
import { lookupLeaf } from '../catalog/catalog'
import { tr, trn } from '../i18n/strings'
import { evo, evoN } from '../i18n/evo'
import { longDate } from '../model/moment'
import type { SeriesState } from '../model/series'
import type { Row as EvolutionRow } from '../model/evolution-rows'
import { EvolutionView } from '../components/evolution/EvolutionView'
import type { Scale } from '../components/evolution/Timeline'
import { reviewCounts } from '../components/Review'
import type { FocusSide } from './ctx'

export function EvoBar({ l, barRef, nAbnormal, nWorse, busy, canLocalize, onDate, onLocalize }: {
  l: Locale; barRef: Ref<HTMLDivElement>; nAbnormal: number; nWorse: number; busy: boolean; canLocalize: boolean; onDate: () => void; onLocalize: () => void
}) {
  const t = (k: Parameters<typeof tr>[0]) => tr(k, l)
  return (
    <div className="nl-actionbar nl-evo-bar" ref={barRef}>
      <div className="nl-evo-counts">{/* same count as the form (fields); how many signs the table groups them in is on its own switch */}<span>{evoN('altered', nAbnormal, l)}</span>{nWorse > 0 && <b>{evoN('worsen', nWorse, l)}</b>}</div>
      <button type="button" className="nl-btn nl-btn-primary-blue" data-evo="date" onClick={onDate}><Plus size={20} aria-hidden="true" />{evo('date', l)}</button>
      <button type="button" className="nl-btn nl-btn-primary nl-localize" disabled={busy || !canLocalize} onClick={onLocalize} aria-label={`${t('common.action.localize')}, ${evoN('altered', nAbnormal, l)}`}>
        {busy ? t('copy.loading.localize') : t('common.action.localize')}{!busy && nAbnormal > 0 && <span className="nl-localize-count" aria-hidden="true">{nAbnormal}</span>}
      </button>
    </div>
  )
}

export interface EvoMainProps {
  l: Locale; desktop: boolean; engineError: boolean; series: SeriesState; rows: EvolutionRow[]; scale: Scale; picked: boolean
  onScale: (s: Scale) => void; onSelect: (id: string) => void; onReview: (id: string) => void; onOnset: () => void; onDictate: () => void
  onEditDate: (id: string) => void; onAddChange: () => void
  /** go to a field of the form (section, field, group, «Más», side) */ goTo: (id: string, ptr?: string, group?: string, more?: boolean, side?: FocusSide) => void
}

export function EvoMain(p: EvoMainProps) {
  const { l, series } = p
  const t = (k: Parameters<typeof tr>[0]) => tr(k, l)
  return (
    <main className="nl-evo-main">
      {p.engineError && <p className="nl-notice nl-notice-warn" role="alert"><TriangleAlert size={16} aria-hidden="true" />{t('copy.error.engine')}</p>}
      {series.exams.map((d) => ({ d, n: reviewCounts(d.state.entries, d.state.pending.length).unconf + d.state.pending.length })).filter((x) => x.n > 0).map(({ d, n }) => (
        <button key={d.id} type="button" className="nl-review-banner" data-review-date={d.at} onClick={() => p.onReview(d.id)}>
          <ListChecks size={20} aria-hidden="true" />{longDate(d.at, l)}: {trn('actionbar.pending', n, l)}<span className="nl-review-banner-cta">{t('actionbar.review')}</span>
        </button>))}
      <EvolutionView series={series} rows={p.rows} scale={p.scale} picked={p.picked} onScale={p.onScale} desktop={p.desktop} onSelect={p.onSelect} onOnset={p.onOnset}
        onDictate={p.onDictate} onEditDate={p.onEditDate} onAddChange={p.onAddChange}
        onCell={(ptr) => { const hit = lookupLeaf(ptr); if (hit) p.goTo(hit.ref.section.id, hit.ref.field.ptr, hit.ref.group.id, !!hit.ref.group.more || !!hit.ref.field.more, hit.side) }} />
    </main>
  )
}
