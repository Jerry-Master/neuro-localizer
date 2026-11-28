import type { Txt, Value } from '../catalog/types'

export type Source = 'form' | 'voice' | 'ocr' | 'shortcut'
/** One recorded leaf. Absent from the map = not examined (omitted from the exam). */
export interface Entry { v: Value; src: Source; ok: boolean; raw?: string }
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
  /** Fragments of dictated / photographed text that produced nothing (shown, non-blocking). */
  unparsed: { src: Source; text: string }[]
  /** Original texts, kept folded in the review panel. */
  sources: { src: Source; text: string }[]
}
export const emptyState = (): ExamState => ({ entries: {}, pending: [], unparsed: [], sources: [] })
