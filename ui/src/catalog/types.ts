// Field catalog types. The catalog is the single place that maps the exam schema (algo/schema/exam.schema.json)
// to clinical labels and controls. Updating to a new schema version = editing catalog.ts (+ SCHEMA_VERSION).
export type Locale = 'es' | 'en'
export type Txt = { es: string; en: string }
export type Side = 'L' | 'R'
export type Value = string | number | boolean | string[]
export type Control = 'mrc' | 'dtr' | 'seg' | 'select' | 'number' | 'multi' | 'bool' | 'segment' | 'measure' | 'hidden'

export interface Field {
  /** score whose values under this one count as abnormal */
  below?: number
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
  /** Extra search terms (search only, not dictation): «espasticidad» → tone, «vértigo» → head impulse. */
  terms?: string[]
}

/** One-tap pattern («síndrome» or VII preset): pointer templates (with {S}) → value ('{S}' as a value = the chosen side).
 *  Applied as a proposal «Sin confirmar» (like dictation) for the chosen side(s); the doctor confirms or removes each item. */
export interface Preset {
  id: string; label: Txt; help?: Txt; values: Record<string, Value>
  /** Side choice: 'lr' = D or I; 'lrb' = D, I or Bilateral; absent = no side. */
  sides?: 'lr' | 'lrb'
  /** Extra search terms (normalized when indexed): synonyms and abbreviations. */
  terms?: string[]
  /** Group whose quick-pattern bar shows it (e.g. 'cn.VII'); every pattern is also found by the search. */
  group?: string
  /** Dictionary of the dictation: regular expressions (on accent-folded lowercase text) that name this pattern. Unconfirmed proposal only. */
  phrases?: string[]
  /** Regular expressions that must ALSO appear in the sentence (not consumed as the pattern itself), e.g. «frente respetada». */
  needs?: string[]
  /** Dictation-only entry: not offered in the search or the pattern bars. */
  hidden?: boolean
  /** Subset of `phrases` that name the side where something DEVIATES (mouth deviated to the left): the affected side is the opposite one. */
  flip?: string[]
  /** Question shown when the dictation gives the pattern with no side (or, with no values, the whole question). */
  ask?: Txt
  /** Grades the dictation cannot know (MRC, ptosis…): '{G}' in a value is replaced by each one → one option per grade. The first is the button default. */
  grades?: string[]
  /** Concrete options when the phrase leaves territory or side open. If absent and values are empty, the phrase is not shown as a mute card. */
  offers?: { label: Txt; values: Record<string, Value> }[]
}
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
  /** Search synonyms for the whole section (e.g. «debilidad» → motor). */
  terms?: string[]
}

/** Object nodes whose keys are required as soon as the object exists (schema `required`). */
export interface Compound { base: string; required: string[]; label: Txt }
