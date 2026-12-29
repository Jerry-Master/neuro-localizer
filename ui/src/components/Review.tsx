import { Check, ChevronDown, TriangleAlert, Undo2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { askWhere, type AskWhere } from '../catalog/ask-where'
import { allLeaves, lookupLeaf, SECTIONS } from '../catalog/catalog'
import { useApp, useT } from '../app/ctx'
import { ux } from '../i18n/ux'
import { leafLabel, tx } from '../model/format'
import { describePatch } from '../model/store'
import type { Entry, Pending } from '../model/types'
import { LeafControl, OriginChip, ReplacedNotice } from './FieldRow'
import { StateBadge } from './StateBadge'

const ORDER = new Map(allLeaves().map((p, i) => [p, i]))

function Original({ raw }: { raw?: string }) {
  const { t } = useT()
  const [open, setOpen] = useState(false)
  if (!raw) return null
  return (
    <div className="nl-orig">
      <button type="button" className="nl-link" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <ChevronDown size={16} aria-hidden="true" className={open ? 'nl-rot' : ''} />{open ? t('review.hideOriginal') : t('review.original')}
      </button>
      {open && <blockquote className="nl-quote">{raw}</blockquote>}
    </div>
  )
}

/** A question with a single answer is a proposal to confirm, not a choice: its term must not act as a hidden confirm button. */
export const isSingleProposal = (p: Pending) => p.options.length === 1 && p.options[0].patch.length > 0

// UI-B-28: the keyed row owns its draft. Only explicit confirmation changes the exam.
function PendingActions({ p }: { p: Pending }) {
  const { dispatch, l, toast } = useApp()
  const { t } = useT()
  const single = isSingleProposal(p)
  const [selected, setSelected] = useState<number | null>(single ? 0 : null)
  const empty = selected !== null && p.options[selected].patch.length === 0
  function confirm() {
    if (selected === null) return
    dispatch({ type: 'resolve', id: p.id, option: selected })
    toast(t(empty ? 'review.nothingAdded' : 'review.confirmedToast'))
  }
  return (
    <>
      {single ? (
        <p className="nl-rrow-proposal">{p.options[0].patch.map((x) => describePatch(x, l)).join(' · ')}</p>
      ) : p.options.length > 0 && (
        <div className="nl-chips">
          {p.options.map((o, i) => (
            <button key={i} type="button" className={selected === i ? 'nl-chip is-on' : 'nl-chip'}
              aria-pressed={selected === i} onClick={() => setSelected(i)}>
              {o.label ? tx(o.label, l) : o.patch.map((x) => describePatch(x, l)).join(' · ')}
            </button>
          ))}
        </div>
      )}
      {empty && <p className="nl-hint" role="status">{t('review.noPatch')}</p>}
      <div className="nl-rrow-actions">
        {p.options.length > 0 && (
          <button type="button" className="nl-btn nl-btn-primary sm" disabled={selected === null} onClick={confirm}>
            <Check size={16} aria-hidden="true" />{t('common.action.confirm')}
          </button>
        )}
        <button type="button" className="nl-btn nl-btn-tertiary nl-danger sm" onClick={() => dispatch({ type: 'dismiss', id: p.id })}>
          <X size={16} aria-hidden="true" />{t('common.action.discard')}
        </button>
      </div>
    </>
  )
}

/** "Revisar y confirmar": nothing reaches the engine until the doctor confirms it here or in the form. */
export function ReviewBody({ onWhere }: { /** open the place where a question without answers can be answered */ onWhere: (where: AskWhere, p: Pending) => void }) {
  const { state, dispatch, l, toast } = useApp()
  const { t, tn } = useT()
  const [undo, setUndo] = useState<{ ptr: string; entry: Entry } | null>(null)
  // Entries as they were when the review opened: the closing count says what this review added (UI-B-09).
  const [opened] = useState(() => state.entries)
  const [hadWork] = useState(() => state.pending.length > 0 || Object.values(state.entries).some((e) => !e.ok))
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const rows = Object.entries(state.entries).filter(([, e]) => !e.ok).sort((a, b) => (ORDER.get(a[0]) ?? 0) - (ORDER.get(b[0]) ?? 0))
  const discard = (ptr: string, entry: Entry) => {
    dispatch({ type: 'discard', ptr }); setUndo({ ptr, entry })
    window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setUndo(null), 5000)
  }
  const bySection = SECTIONS.map((s) => ({ s, rows: rows.filter(([p]) => lookupLeaf(p)?.ref.section.id === s.id) })).filter((x) => x.rows.length)

  return (
    <div className="nl-review">
      {state.pending.length > 0 && (
        <div className="nl-review-group">
          <h3 className="nl-group-title">{t('review.questions')}</h3>
          {state.pending.map((p) => { const where = askWhere(p); return (
            <div key={p.id} className="nl-rrow nl-row-review">
              <div className="nl-rrow-head">
                <span className="nl-badge nl-st-mild"><TriangleAlert size={16} aria-hidden="true" />{t('finding.state.review')}</span>
                <OriginChip src={p.src} />
              </div>
              <p className="nl-rrow-q">{tx(p.question, l)}</p>
              {p.note && <p className="nl-muted nl-small">{p.note}</p>}
              {where && <button type="button" className="nl-btn nl-btn-primary sm" data-where={where.kind === 'section' ? where.id : where.builder.id} onClick={() => onWhere(where, p)}>{where.kind === 'builder' ? ux('review.complete', l) : ux('review.goTo', l, { s: SECTIONS.find((s) => s.id === where.id)?.title[l] ?? '' })}</button>}
              <PendingActions p={p} />
              {p.options.length === 0 && !where && <p className="nl-hint">{t('review.chooseValue')}</p>}
              <Original raw={p.raw} />
            </div>
          ) })}
        </div>
      )}
      {bySection.map(({ s, rows }) => (
        <div key={s.id} className="nl-review-group">
          <h3 className="nl-group-title">{s.title[l]}</h3>
          {rows.map(([ptr, e]) => {
            const fl = lookupLeaf(ptr)!.ref.field
            return (
              <div key={ptr} className="nl-rrow nl-row-unconfirmed">
                <div className="nl-rrow-head">
                  <span className="nl-rrow-label">{leafLabel(ptr, l)}</span>
                  <span className="nl-row-meta"><OriginChip src={e.src} /><StateBadge state="unconfirmed" /></span>
                </div>
                <LeafControl fl={fl} ptr={ptr} compact />
                {e.replacedDefault !== undefined && <ReplacedNotice />}
                <div className="nl-rrow-actions">
                  <button type="button" className="nl-btn nl-btn-primary sm" onClick={() => { dispatch({ type: 'confirm', ptr }); toast(t('review.confirmedToast')) }}><Check size={16} aria-hidden="true" />{t('common.action.confirm')}</button>
                  <button type="button" className="nl-btn nl-btn-tertiary nl-danger sm" onClick={() => discard(ptr, e)}><X size={16} aria-hidden="true" />{t('common.action.discard')}</button>
                </div>
                <Original raw={e.raw} />
              </div>
            )
          })}
        </div>
      ))}
      {undo && (
        <div className="nl-rrow nl-rrow-discarded" role="status">
          <s>{leafLabel(undo.ptr, l)}</s>
          <button type="button" className="nl-btn nl-btn-tertiary sm" onClick={() => { dispatch({ type: 'restore', ptr: undo.ptr, entry: undo.entry }); setUndo(null) }}><Undo2 size={16} aria-hidden="true" />{t('common.action.undo')}</button>
        </div>
      )}
      {state.unparsed.length > 0 && (
        <details className="nl-review-group nl-unparsed">
          <summary className="nl-group-title">{t('review.notUnderstood')}</summary>
          <ul>{state.unparsed.map((u, i) => <li key={i}>«{u.text}»</li>)}</ul>
        </details>
      )}
      {rows.length === 0 && state.pending.length === 0 && (
        <p className="nl-muted">{(() => { const n = addedSince(opened, state.entries); return n ? tn('review.added', n) : hadWork ? t('review.nothingAdded') : t('review.empty') })()}</p>
      )}
    </div>
  )
}

/** Findings confirmed since `before`: confirmed now, not a default, and new, unconfirmed before, or changed. */
export function addedSince(before: Record<string, Entry>, now: Record<string, Entry>): number {
  return Object.entries(now).filter(([p, e]) => e.ok && e.src !== 'default' && (!before[p] || !before[p].ok || String(before[p].v) !== String(e.v))).length
}

export function reviewCounts(entries: Record<string, Entry>, pending: number) {
  const unconf = Object.values(entries).filter((e) => !e.ok).length
  return { detected: unconf + pending, pending, unconf }
}

export function ReviewFooter({ onKeep, onDone = onKeep }: { onKeep: () => void; /** everything of this review was confirmed */ onDone?: () => void }) {
  const { state, dispatch, toast } = useApp()
  const { t, tn } = useT()
  const unconf = Object.values(state.entries).filter((e) => !e.ok).length
  return (
    <div className="nl-review-foot">
      <button type="button" className="nl-btn nl-btn-primary" disabled={unconf === 0 && state.pending.length > 0} aria-disabled={unconf === 0 && state.pending.length > 0}
        onClick={() => {
          const n = Object.values(state.entries).filter((e) => !e.ok).length
          dispatch({ type: 'confirmAll' })
          toast(n ? tn('review.added', n) : t('review.allConfirmedToast'))
          onDone()
        }}>
        <Check size={18} aria-hidden="true" />{unconf > 0 ? tn('review.confirmN', unconf) : t('common.action.confirmAll')}
      </button>
      <button type="button" className="nl-btn nl-btn-secondary" onClick={onKeep}>{t('review.keep')}</button>
    </div>
  )
}
