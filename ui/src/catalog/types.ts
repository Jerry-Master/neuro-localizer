// Field catalog types. The catalog is the single place that maps the exam schema (algo/schema/exam.schema.json)
// to clinical labels and controls. Updating to a new schema version = editing catalog.ts (+ SCHEMA_VERSION).
export type Locale = 'es' | 'en'
export type Txt = { es: string; en: string }
export type Side = 'L' | 'R'
export type Value = string | number | boolean | string[]
export type Control = 'mrc' | 'dtr' | 'seg' | 'select' | 'number' | 'multi' | 'bool' | 'segment' | 'measure' | 'hidden'

export interface Field {
  /** JSON Pointer template into the exam. '{S}' = body side (L/R). */
  ptr: string
  label: Txt
  control: Control
  options?: readonly string[]
  /** Per-field option labels (fall back to the shared value dictionary). */
  optLabels?: Record<string, Txt>
  min?: number
  max?: number
  step?: number
  unit?: Txt
  /** Value set by "Normal en todo el sistema" and shown as Normal (green). */
  normal?: Value
  /** Values that are neither normal nor abnormal (grey). */
  neutral?: readonly Value[]
  /** Abnormal values shown in clinical red (others in amber). */
  severe?: readonly Value[]
  /** Render all options at once (normal included), skipping the ✓/✗ first step. */
  direct?: boolean
  /** Breakdown row of a domain: indented under its parent. */
  child?: boolean
  /** Infrequent: shown under "Más". */
  more?: boolean
  /** Option values are directions ("Hacia D"), not body sides. */
  dir?: boolean
  /** Sibling leaf (same object) that must have a value first, e.g. 'state' for clonus beats. */
  requires?: string
  /** Only shown when this predicate holds (reads current values by pointer). */
  visibleIf?: (get: (ptr: string) => Value | undefined) => boolean
}

/** One-tap preset: pointer templates (with {S}) → value, written as confirmed form values for the chosen side(s). */
export interface Preset { id: string; label: Txt; help?: Txt; values: Record<string, string> }
export interface Group {
  id: string
  presets?: Preset[]
  title?: Txt
  fields: Field[]
  more?: boolean
  /** Rendering variant. */
  kind?: 'rows' | 'regions'
}

export interface Section {
  id: string
  title: Txt
  groups: Group[]
  /** Label of the "all normal" shortcut for this section. */
  shortcut?: Txt
  /** Whole section folded into "Más" by default (still visible as a section). */
  folded?: boolean
}

/** Object nodes whose keys are required as soon as the object exists (schema `required`). */
export interface Compound { base: string; required: string[]; label: Txt }
