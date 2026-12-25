import { FIELDS, isSided, leafPtr, lookupLeaf, SECTIONS } from '../catalog/catalog'
import type { Field, Locale, Txt, Value } from '../catalog/types'
import { DIR_LABELS, SIDE_SHORT, SIDE_WORD, VALUE_LABELS } from '../catalog/values'
import type { Entry } from './types'

export const tx = (x: Txt | undefined, l: Locale) => (x ? x[l] : '')

export function optionLabel(fl: Field, v: Value, l: Locale): string {
  if (Array.isArray(v)) return v.map((x) => optionLabel(fl, x, l)).join(', ')
  const k = String(v)
  if (fl.optLabels?.[k]) return fl.optLabels[k][l]
  if (fl.dir && DIR_LABELS[k]) return DIR_LABELS[k][l]
  if (fl.control === 'mrc' || fl.control === 'dtr' || fl.control === 'segment' || fl.control === 'number') return k + (fl.unit ? ` ${fl.unit[l]}` : '')
  return VALUE_LABELS[k]?.[l] ?? k
}

/** Value as shown in rows and lists: "Fuerza 4/5", "1+ · Disminuido", "Flexor". */
export function valueText(fl: Field, v: Value, l: Locale): string {
  if (fl.control === 'mrc') return l === 'es' ? `Fuerza ${v}/5` : `Strength ${v}/5`
  if (fl.control === 'dtr') return `${v} · ${optionLabel(fl, v, l)}`
  return optionLabel(fl, v, l)
}

/** Clinical label of a leaf: "Flexión de codo D". */
const MUSCLE_SIGN: Record<string, Txt> = { atrophy: { es: 'Atrofia', en: 'Atrophy' }, fasciculations: { es: 'Fasciculaciones', en: 'Fasciculations' } }
/** Name of a field outside its own block of the form. Atrophy and fasciculations list muscles: without the sign,
 *  «Extensión de rodilla D: Presente» would read as movement. */
export function fieldName(fl: Field, l: Locale): string {
  const sign = MUSCLE_SIGN[/^\/motor\/(atrophy|fasciculations)\//.exec(fl.ptr)?.[1] ?? '']
  return sign ? `${sign[l]} · ${fl.label[l]}` : fl.label[l]
}
export function leafLabel(ptr: string, l: Locale): string {
  const hit = lookupLeaf(ptr)
  if (!hit) return pointerLabel(ptr, l)
  const name = fieldName(hit.ref.field, l)
  return hit.side ? `${name} ${SIDE_SHORT[hit.side][l]}` : name
}
export function findingText(ptr: string, v: Value, l: Locale): string {
  const hit = lookupLeaf(ptr)
  if (!hit) return pointerLabel(ptr, l)
  const fl = hit.ref.field
  const val = valueText(fl, v, l)
  return `${leafLabel(ptr, l)}: ${val}`
}

/** Best clinical label for any pointer (leaf or object), e.g. engine citations and suggestions. */
export function pointerLabel(ptr: string, l: Locale): string {
  const hit = lookupLeaf(ptr)
  if (hit) return leafLabel(ptr, l)
  const matches = FIELDS.filter(({ field }) => {
    const leaves = isSided(field) ? [leafPtr(field, 'L'), leafPtr(field, 'R'), field.ptr.replace('/{S}', '')] : [field.ptr]
    return leaves.some((p) => p === ptr || p.startsWith(ptr + '/'))
  })
  if (!matches.length) return SECTIONS.find((s) => ptr.startsWith(`/${s.id}`))?.title[l] ?? ''
  // side-qualified object (e.g. /reflexes/plantar/R) → field label + side
  const sideM = ptr.match(/\/(L|R)$/)
  if (matches.length <= 2 && matches.every((m) => m.field === matches[0].field || m.group === matches[0].group)) {
    const base = matches[0].field.label[l]
    return sideM ? `${base} ${SIDE_WORD[sideM[1] as 'L' | 'R'][l]}` : base
  }
  const g = matches[0].group
  if (matches.every((m) => m.group === g) && g.title) return g.title[l]
  // e.g. /sensory/regions/pain_temp → "Sensibilidad · Termoalgésica"
  const s = matches[0].section
  return s.title[l]
}

export type VisualState = 'unexplored' | 'normal' | 'mild' | 'severe' | 'neutral' | 'unconfirmed'
export function valueState(fl: Field, v: Value | undefined): Exclude<VisualState, 'unconfirmed'> {
  if (v === undefined) return 'unexplored'
  if (fl.below !== undefined) return Number(v) < fl.below ? 'mild' : 'normal'
  const eq = (a: Value, b: Value) => String(a) === String(b)
  if (fl.normal !== undefined && eq(fl.normal, v)) return 'normal'
  if (fl.neutral && (fl.neutral.length === 0 || fl.neutral.some((n) => eq(n, v)))) return 'neutral'
  if (fl.severe?.some((n) => eq(n, v))) return 'severe'
  return 'mild'
}
export function entryState(fl: Field, e: Entry | undefined): VisualState {
  if (!e) return 'unexplored'
  if (!e.ok) return 'unconfirmed'
  return valueState(fl, e.v)
}
/** Aggregate state of a row (all sides): unconfirmed > severe > mild > normal > neutral > unexplored. */
export function rowState(states: VisualState[]): VisualState {
  const order: VisualState[] = ['unconfirmed', 'severe', 'mild', 'normal', 'neutral', 'unexplored']
  return order.find((s) => states.includes(s)) ?? 'unexplored'
}
