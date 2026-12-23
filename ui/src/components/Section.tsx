import { Check, ChevronDown, CircleDashed, CircleHelp, OctagonAlert, Plus, Sparkles, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { isSided, leafPtr, leavesOf, MODALITIES, MODALITY_LABELS, PATTERN_GROUPS, SECTIONS, SYNDROMES } from '../catalog/catalog'
import { isNoteGroup } from '../catalog/notes'
import type { Field, Group, Section } from '../catalog/types'
import { useApp, useT } from '../app/ctx'
import { shortcutPatches } from '../model/store'
import { isDefaultSection, sectionSummary } from '../model/defaults'
import { ux } from '../i18n/ux'
import { SensoryLevel } from './SensoryLevel'
import { FieldRow } from './FieldRow'
import { presetPatches } from '../model/presets'
import { PresetBar } from './PresetBar'

const fieldHasValue = (fl: Field, entries: Record<string, unknown>) => leavesOf(fl).some((p) => p in entries) || Object.keys(entries).some((k) => k.startsWith(fl.ptr.replace('/{S}', '') + '/'))
const visible = (fl: Field, get: (p: string) => any) => fl.control !== 'hidden' && (!fl.visibleIf || fl.visibleIf(get))
/** Per-modality sensory levels are edited in the visual dermatome picker, not as rows. */
const inPicker = (fl: Field) => /^\/sensory\/level\/[^/]+\/\{S\}$/.test(fl.ptr)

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
  const { state, dispatch, l } = useApp()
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
      {rows.map((fl) => (
        <div key={fl.ptr} className="nl-region-row">
          <FieldRow fl={fl} />
          <button type="button" className="nl-icon-btn nl-region-x" aria-label={l === 'es' ? 'Quitar' : 'Remove'}
            onClick={() => { leavesOf(fl).forEach((pp) => dispatch({ type: 'clear', ptr: pp })); setAdded((a) => a.filter((x) => x !== fl.ptr)) }}><X size={20} aria-hidden="true" /></button>
        </div>
      ))}
      <div className="nl-regions-add">
        {byMod && (
          <div className="nl-chips" role="radiogroup" aria-label={t('section.regions.add')}>
            {MODALITIES.map((m) => <button key={m} type="button" role="radio" aria-checked={mod === m} className={`nl-chip${mod === m ? ' is-on' : ''}`} onClick={() => setMod(m)}>{MODALITY_LABELS[m][l]}</button>)}
          </div>
        )}
        <span className="nl-small nl-muted nl-regions-add-title"><Plus size={16} aria-hidden="true" />{t('section.regions.add')}</span>
        <div className="nl-seg nl-seg-wrap" role="group" aria-label={t('section.regions.add')}>
          {choices.map((f) => <button key={f.ptr} type="button" className="nl-seg-btn" onClick={() => setAdded((a) => [...a, f.ptr])}>{byMod ? f.label[l].split(' · ').slice(1).join(' · ') : f.label[l]}</button>)}
        </div>
      </div>
    </div>
  )
}

function GroupView({ g, showMoreFields }: { g: Group; showMoreFields: boolean }) {
  const { state, l } = useApp()
  const get = (p: string) => state.entries[p]?.v
  if (g.kind === 'regions') return (
    <div className="nl-group" id={`grp-${g.id}`} data-group={g.id}>
      {g.title && <h4 className="nl-group-title">{g.title[l]}</h4>}
      <RegionsGroup g={g} />
    </div>
  )
  const fields = g.fields.filter((fl) => !inPicker(fl) && visible(fl, get) && (!fl.more || showMoreFields || fieldHasValue(fl, state.entries)))
  if (!fields.length) return null
  return (
    <div className="nl-group" id={`grp-${g.id}`} data-group={g.id}>
      {g.title && <h4 className="nl-group-title">{g.title[l]}</h4>}
      {isNoteGroup(g.id) && <p className="nl-small nl-muted nl-note-hint">{ux('notes.hint', l)}</p>}
      {g.presets && <PresetBar presets={g.presets} />}
      <div className="nl-group-grid">{fields.map((fl) => <FieldRow key={fl.ptr} fl={fl} />)}</div>
      {g.id === 'sens.overall' && <SensoryPatterns />}
    </div>
  )
}

const isPattern = (id: string) => id.startsWith('sens.more.pattern.')

/** Patterns one tap away (UI-F-09): each chip opens its rows right below; half of the face fills the trigeminal fields. */
function SensoryPatterns() {
  const { l, dispatch, state, openMore, toast } = useApp()
  const [sel, setSel] = useState<string | null>(null)
  const more = openMore.has('sensory.more')
  /** Opens or folds a pattern; on a short screen it scrolls just enough to show that something opened below. */
  const pick = (id: string) => { const next = sel === id ? null : id; setSel(next); if (next) window.setTimeout(() => document.querySelector(`[id="grp-${id}"] .nl-group-title`)?.scrollIntoView({ block: 'nearest' }), 0) }
  const has = (id: string) => Object.keys(state.entries).some((k) => k.startsWith(`/sensory/patterns/${id.split('.').pop()}/`))
  const groups = SECTIONS.find((s) => s.id === 'sensory')!.groups.filter((g) => isPattern(g.id) && (g.id === sel || more || has(g.id)))
  const face = SYNDROMES.find((x) => x.id === 'hemiface')!
  const noted = (s: 'R' | 'L') => presetPatches(face, s).every((p) => state.entries[p.ptr]?.v === p.v)
  return (
    <div className="nl-presets" role="group" aria-label={ux('sens.patterns', l)}>
      <span className="nl-field-label">{ux('sens.patterns', l)}</span>
      {PATTERN_GROUPS.map((p) => { const on = has(p.id), shown = groups.some((g) => g.id === p.id); return <button key={p.id} type="button" data-pattern={p.id} aria-expanded={shown} aria-controls={shown ? `grp-${p.id}` : undefined} className={`nl-chip${on ? ' is-on' : ''}`} onClick={() => pick(p.id)}>{p.label[l]}</button> })}
      {(['R', 'L'] as const).map((s) => { const on = noted(s), name = ux('sens.hemiface', l, { s: l === 'es' ? (s === 'R' ? 'derecha' : 'izquierda') : s === 'R' ? 'Right' : 'Left' }); return <button key={s} type="button" data-pattern={`hemiface.${s}`} aria-pressed={on} className={`nl-chip${on ? ' is-on' : ''}`} onClick={() => { if (on) return; dispatch({ type: 'propose', patches: presetPatches(face, s), raw: face.label[l] }); toast(ux('sens.hemifaceNoted', l, { s: name })) }}>{name}</button> })}
      {(noted('R') || noted('L')) && <p className="nl-small nl-muted nl-presets-note" role="status">{ux('sens.hemifaceWhere', l)}</p>}
      {groups.map((g) => <GroupView key={g.id} g={g} showMoreFields />)}
    </div>
  )
}

export function SectionView({ sec, open, onToggle }: { sec: Section; open: boolean; onToggle: () => void; desktop?: boolean }) {
  const { state, dispatch, openMore, toggleMore, l } = useApp()
  const { t, tn } = useT()
  // The sensory patterns open right under their chips (SensoryPatterns), not at the end of «Más».
  const moreGroups = sec.groups.filter((g) => g.more && g.id !== 'sens.more.level' && !isPattern(g.id))
  const levelGroup = sec.groups.find((g) => g.id === 'sens.more.level')
  const hasMoreFields = sec.groups.some((g) => !g.more && g.fields.some((f) => f.more))
  const moreId = `${sec.id}.more`
  const moreOpen = openMore.has(moreId)
  const stats = useMemo(() => sectionStats(sec, state.entries, openMore), [sec, state.entries, openMore])
  const sum = useMemo(() => sectionSummary(sec, state.entries, l), [sec, state.entries, l])
  const byDefault = isDefaultSection(sec.id)
  // Second level: the groups actually shown now (titled, with something to show) are jump links.
  const groupNav = sec.groups.filter((g) => g.title && g.id !== 'sens.more.level' && !isPattern(g.id) && (!g.more || moreOpen || g.fields.some((fl) => fieldHasValue(fl, state.entries))))
  const shortcut = () => {
    const mrcOnly = sec.id === 'motor'
    dispatch({ type: 'shortcut', patches: shortcutPatches(sec.id, openMore, mrcOnly) })
  }
  const unexplore = () => {
    if (sum.status === 'abnormal' && !confirm(ux('sec.confirmUnexplored', l))) return
    dispatch({ type: 'sectionUnexplored', section: sec.id })
  }
  const SumIcon = sum.status === 'normal' ? Check : sum.status === 'abnormal' ? OctagonAlert : CircleDashed
  const bodyId = `sec-${sec.id}`
  return (
    <section className={`nl-section nl-sec-${sum.status}${open ? ' is-open' : ''}`} aria-labelledby={`${bodyId}-h`} data-section={sec.id}>
      <h3 className="nl-section-h" id={`${bodyId}-h`}>
        <button type="button" className="nl-section-toggle" aria-expanded={open} aria-controls={bodyId} onClick={onToggle}>
          <span className="nl-section-head-text">
            <span className="nl-section-title">{sec.title[l]}</span>
            <span className={`nl-section-sum nl-sum-${sum.status}`}><SumIcon size={16} aria-hidden="true" /><span>{sum.text}</span></span>
          </span>
          <span className="nl-section-meta">
            {stats.unconf > 0 && <span className="nl-pill nl-st-unconfirmed"><CircleHelp size={14} aria-hidden="true" />{tn('section.pending', stats.unconf)}</span>}
            <ChevronDown size={20} aria-hidden="true" className="nl-chev" />
          </span>
        </button>
      </h3>
      {open && (
        <div className="nl-section-body" id={bodyId}>
          <div className="nl-section-actions">
            {sum.status !== 'unexplored' && (
              <button type="button" className="nl-btn nl-btn-secondary nl-sec-btn" onClick={unexplore} title={ux('sec.action.unexploredHelp', l)}>
                <CircleDashed size={18} aria-hidden="true" />{ux('sec.action.unexplored', l)}
              </button>
            )}
            {byDefault && sum.status === 'unexplored' && (
              <button type="button" className="nl-btn nl-btn-secondary nl-sec-btn" onClick={() => dispatch({ type: 'sectionNormal', section: sec.id })} title={ux('sec.action.normalHelp', l)}>
                <Check size={18} aria-hidden="true" />{ux('sec.action.normal', l)}
              </button>
            )}
            {!byDefault && sec.shortcut && (
              <button type="button" className="nl-btn nl-btn-tertiary nl-shortcut" onClick={shortcut}><Sparkles size={16} aria-hidden="true" />{sec.shortcut[l]}</button>
            )}
          </div>
          {groupNav.length >= 3 && (
            <nav className="nl-group-nav" aria-label={ux('groups.label', l)}>
              {groupNav.map((g) => (
                <button key={g.id} type="button" className="nl-chip" onClick={() => document.getElementById(`grp-${g.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>{g.title![l]}</button>
              ))}
            </nav>
          )}
          {sec.groups.filter((g) => !g.more).map((g) => (
            <div key={g.id}>
              <GroupView g={g} showMoreFields={moreOpen} />
              {g.id === 'sens.overall' && levelGroup && <SensoryLevel />}
            </div>
          ))}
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
