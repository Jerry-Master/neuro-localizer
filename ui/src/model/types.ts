import type { Txt, Value } from '../catalog/types'

/** 'default' = explicit normal value the section starts with ("normal por defecto"); sent as form input. */
export type Source = 'form' | 'voice' | 'ocr' | 'shortcut' | 'default'
/** One recorded leaf. Absent from the map = not examined (omitted from the exam). */
export interface Entry {
  v: Value; src: Source; ok: boolean; raw?: string
  /** An abnormal value that replaced (or contradicts) a default normal: the default it replaced. Shown as «Sustituye el normal por defecto». */
  replacedDefault?: Value
  /** A proposal written over an identical default normal: discarding it brings the default back. */
  wasDefault?: boolean
}
export interface Patch { ptr: string; v: Value }
export interface PendingOption { label?: Txt; patch: Patch[] }
/** Something the doctor must decide before localizing (ambiguous abbreviation, missing grade/side, conflict). */
export interface Pending {
  id: string
  src: Source
  raw: string
  question: Txt
  options: PendingOption[]
  /** Optional clarification, e.g. the possible meanings of an abbreviation. */
  note?: string
}
export interface ExamState {
  entries: Record<string, Entry>
  pending: Pending[]
  /** Fragments of dictated text that produced nothing (shown, non-blocking). */
  unparsed: { src: Source; text: string }[]
  /** Original texts, kept folded in the review panel. */
  sources: { src: Source; text: string }[]
}
/** Untouched default normal ("normal por defecto"), as opposed to a value the doctor set or confirmed. */
export const isDefault = (e?: Entry) => e?.src === 'default'
export const emptyState = (): ExamState => ({ entries: {}, pending: [], unparsed: [], sources: [] })
