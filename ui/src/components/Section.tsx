import { ChevronDown, CircleHelp, Plus, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import { isSided, leafPtr, leavesOf, MODALITIES, MODALITY_LABELS } from '../catalog/catalog'
import type { Field, Group, Section } from '../catalog/types'
import { useApp, useT } from '../app/ctx'
import { shortcutPatches } from '../model/store'
import { FieldRow } from './FieldRow'

const fieldHasValue = (fl: Field, entries: Record<string, unknown>) => leavesOf(fl).some((p) => p in entries) || Object.keys(entries).some((k) => k.startsWith(fl.ptr.replace('/{S}', '') + '/'))
const visible = (fl: Field, get: (p: string) => any) => fl.control !== 'hidden' && (!fl.visibleIf || fl.visibleIf(get))

export function sectionStats(sec: Section, entries: Record<string, any>, openMore: Set<string>) {
  const get = (p: string) => entries[p]?.v
  let total = 0, done = 0, unconf = 0
  for (const g of sec.groups) {
    const shown = !g.more || openMore.has(g.id)
    for (const fl of g.fields) {
      if (!visible(fl, get)) continue
      const has = leavesOf(fl).some((p) => entries[p])
      if (leavesOf(fl).some((p) => entries[p] && !entries[p].ok)) unconf += leavesOf(fl).filter((p) => entries[p] && !entries[p].ok).length
      if (g.kind === 'regions') { if (has) { total++; done++ } continue }
      if (!shown && !has) continue
      if (fl.requires && !has) continue
      total++
      if (has) done++
    }
  }
  return { total, done, unconf }
}

function RegionsGroup({ g }: { g: Group }) {
  const { state, l } = useApp()
  const { t } = useT()
  const [added, setAdded] = useState<string[]>([])
  const [mod, setMod] = useState<string>(MODALITIES[0])
  const withValue = g.fields.filter((fl) => leavesOf(fl).some((p) => state.entries[p]))
  const rows = [...new Set([...withValue.map((f) => f.ptr), ...added])].map((p) => g.fields.find((f) => f.ptr === p)!).filter(Boolean)
  const byMod = g.fields.some((f) => MODALITIES.some((m) => f.ptr.includes(`/${m}/`)))
  const choices = g.fields.filter((f) => !byMod || f.ptr.includes(`/${mod}/`)).filter((f) => !rows.includes(f))
  return (
    <div className="nl-regions">
      {rows.length === 0 && <p className="nl-muted nl-small">{t('section.regions.none')}</p>}
      {rows.map((fl) => <FieldRow key={fl.ptr} fl={fl} />)}
      <div className="nl-regions-add">
        {byMod && (
          <select className="nl-select" aria-label={t('section.regions.add')} value={mod} onChange={(e) => setMod(e.target.value)}>
            {MODALITIES.map((m) => <option key={m} value={m}>{MODALITY_LABELS[m][l]}</option>)}
          </select>
        )}
        <select className="nl-select" aria-label={t('section.regions.add')} value="" onChange={(e) => { if (e.target.value) setAdded((a) => [...a, e.target.value]) }}>
          <option value="">{t('section.regions.add')}…</option>
          {choices.map((f) => <option key={f.ptr} value={f.ptr}>{byMod ? f.label[l].split(' · ').slice(1).join(' · ') : f.label[l]}</option>)}
        </select>
        <Plus size={18} aria-hidden="true" className="nl-muted" />
      </div>
    </div>
  )
}

function GroupView({ g, showMoreFields }: { g: Group; showMoreFields: boolean }) {
  const { state, l } = useApp()
  const get = (p: string) => state.entries[p]?.v
  if (g.kind === 'regions') return (
    <div className="nl-group">
      {g.title && <h4 className="nl-group-title">{g.title[l]}</h4>}
      <RegionsGroup g={g} />
    </div>
  )
  const fields = g.fields.filter((fl) => visible(fl, get) && (!fl.more || showMoreFields || fieldHasValue(fl, state.entries)))
  if (!fields.length) return null
  return (
    <div className="nl-group">
      {g.title && <h4 className="nl-group-title">{g.title[l]}</h4>}
      <div className="nl-group-grid">{fields.map((fl) => <FieldRow key={fl.ptr} fl={fl} />)}</div>
    </div>
  )
}

export function SectionView({ sec, open, onToggle, desktop }: { sec: Section; open: boolean; onToggle: () => void; desktop: boolean }) {
  const { state, dispatch, openMore, toggleMore, l } = useApp()
  const { t, tn } = useT()
  const moreGroups = sec.groups.filter((g) => g.more)
  const hasMoreFields = sec.groups.some((g) => !g.more && g.fields.some((f) => f.more))
  const moreId = `${sec.id}.more`
  const moreOpen = openMore.has(moreId)
  const stats = useMemo(() => sectionStats(sec, state.entries, openMore), [sec, state.entries, openMore])
  const expanded = desktop || open
  const shortcut = () => {
    const mrcOnly = sec.id === 'motor'
    dispatch({ type: 'shortcut', patches: shortcutPatches(sec.id, openMore, mrcOnly) })
  }
  const bodyId = `sec-${sec.id}`
  return (
    <section className={`nl-section${expanded ? ' is-open' : ''}`} aria-labelledby={`${bodyId}-h`}>
      <h3 className="nl-section-h" id={`${bodyId}-h`}>
        <button type="button" className="nl-section-toggle" aria-expanded={expanded} aria-controls={bodyId} onClick={onToggle} disabled={desktop}>
          <span className="nl-section-title">{sec.title[l]}</span>
          <span className="nl-section-meta">
            {stats.unconf > 0 && <span className="nl-pill nl-st-unconfirmed"><CircleHelp size={14} aria-hidden="true" />{tn('section.pending', stats.unconf)}</span>}
            <span className="nl-counter" aria-label={t('section.counterAria', { done: stats.done, total: stats.total, name: sec.title[l] })}>{t('section.counter', { done: stats.done, total: stats.total })}</span>
            {!desktop && <ChevronDown size={20} aria-hidden="true" className="nl-chev" />}
          </span>
        </button>
      </h3>
      {expanded && (
        <div className="nl-section-body" id={bodyId}>
          {sec.shortcut && (
            <button type="button" className="nl-btn nl-btn-tertiary nl-shortcut" onClick={shortcut}><Sparkles size={16} aria-hidden="true" />{sec.shortcut[l]}</button>
          )}
          {sec.groups.filter((g) => !g.more).map((g) => <GroupView key={g.id} g={g} showMoreFields={moreOpen} />)}
          {moreGroups.filter((g) => moreOpen || g.fields.some((fl) => fieldHasValue(fl, state.entries))).map((g) => <GroupView key={g.id} g={g} showMoreFields />)}
          {(moreGroups.length > 0 || hasMoreFields) && (
            <button type="button" className="nl-more" aria-expanded={moreOpen} onClick={() => { toggleMore(moreId); moreGroups.forEach((g) => toggleMore(g.id, !moreOpen)) }}>
              <ChevronDown size={18} aria-hidden="true" className={moreOpen ? 'nl-rot' : ''} />
              {moreOpen ? t('common.action.less') : t('section.more')}
            </button>
          )}
        </div>
      )}
    </section>
  )
}
export { isSided, leafPtr }
