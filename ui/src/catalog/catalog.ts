// Field catalog for exam schema 0.3.0 (algo/schema/exam.schema.json).
// Every leaf the schema accepts is reachable from here; test/catalog.test.ts checks it against the schema.
// The catalog is split by clinical section (sections/<section>.ts); this file gathers them in display order and builds the
// indexes. Building blocks live in fields.ts, the one-word patterns in syndromes.ts.
import type { Compound, Field, Group, Section } from './types'
import { t } from './values'
import schema from '../../../algo/schema/exam.schema.json'
import { NOTE_GROUPS } from './notes'
import { mental } from './sections/mental'
import { cognition } from './sections/cognition'
import { cranial } from './sections/cranial'
import { motor } from './sections/motor'
import { reflexes } from './sections/reflexes'
import { sensory, PATTERNS } from './sections/sensory'
import { coordination, gait } from './sections/gait'
import { fatigability, meningeal, sphincters, maneuvers } from './sections/other'

export { MRC, DTR, MODALITIES, SEGMENTS, DERMATOMES, NERVES, NERVE_LABELS, MODALITY_LABELS, DTR_LABELS, MUSCLES, UPPER_DEFAULT, LOWER_DEFAULT, DTRS, DTR_DEFAULT } from './fields'
export { MEDBOT_LEXICON, SYNDROMES } from './syndromes'
export { AREA_LABELS, PATTERN_GROUPS } from './sections/sensory'


/** Taken from the contract itself so a schema bump does not need a code change here. */
export const SCHEMA_VERSION: string = (schema as any).properties.schema_version.const
export const UI_VERSION = '0.1.0'

const withNotes = (s: Section, extra: Group[]): Section => ({ ...s, groups: [...s.groups, ...extra] })

export const SECTIONS: Section[] = [withNotes(mental, NOTE_GROUPS.mental), withNotes(cognition, NOTE_GROUPS.cognition), withNotes(cranial, NOTE_GROUPS.cranial), withNotes(motor, NOTE_GROUPS.motor), reflexes,
  sensory, coordination, withNotes(gait, NOTE_GROUPS.gait), fatigability, meningeal, sphincters, maneuvers]

/** Objects whose keys become required once the object exists (schema `required`). */
export const COMPOUNDS: Compound[] = [
  { base: '/reflexes/plantar/{S}', required: ['response'], label: t('Respuesta plantar', 'Plantar response') },
  { base: '/reflexes/clonus/ankle/{S}', required: ['state'], label: t('Clonus aquíleo', 'Ankle clonus') },
  { base: '/reflexes/clonus/patellar/{S}', required: ['state'], label: t('Clonus rotuliano', 'Patellar clonus') },
  { base: '/mental_status/neglect', required: ['side'], label: t('Heminegligencia', 'Neglect') },
  { base: '/cranial_nerves/eom/nystagmus', required: ['present'], label: t('Nistagmo', 'Nystagmus') },
  { base: '/cranial_nerves/II/visual_fields', required: ['pattern'], label: t('Campos visuales', 'Visual fields') },
  { base: '/gait/romberg', required: ['result'], label: t('Romberg', 'Romberg') },
  ...PATTERNS.map(([p, title]) => ({ base: `/sensory/patterns/${p}`, required: ['side', 'modalities', 'value'], label: t(`Patrón ${title.es.toLowerCase()}`, `${title.en} pattern`) })),
]

// ---------- indexes ----------
export interface FieldRef { field: Field; section: Section; group: Group }
export const FIELDS: FieldRef[] = SECTIONS.flatMap((section) => section.groups.flatMap((group) => group.fields.map((field) => ({ field, section, group }))))
export const isSided = (fl: Field) => fl.ptr.includes('{S}')
export const leafPtr = (fl: Field, side?: 'L' | 'R') => (side ? fl.ptr.replace('{S}', side) : fl.ptr)
export const leavesOf = (fl: Field): string[] => (isSided(fl) ? [leafPtr(fl, 'R'), leafPtr(fl, 'L')] : [fl.ptr])

const LEAF_INDEX = new Map<string, { ref: FieldRef; side?: 'L' | 'R' }>()
for (const ref of FIELDS) {
  if (isSided(ref.field)) for (const s of ['L', 'R'] as const) LEAF_INDEX.set(leafPtr(ref.field, s), { ref, side: s })
  else LEAF_INDEX.set(ref.field.ptr, { ref })
}
export const lookupLeaf = (ptr: string) => LEAF_INDEX.get(ptr)
export const allLeaves = () => [...LEAF_INDEX.keys()]
