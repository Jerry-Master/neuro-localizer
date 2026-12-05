import { LOWER_DEFAULT, MUSCLES, UPPER_DEFAULT } from '../catalog/catalog'
import type { Locale, Preset, Txt, Value } from '../catalog/types'
import { t } from '../catalog/values'
import type { PendingOption } from './types'

export type PresetSide = 'R' | 'L' | 'both'
const sides = (s: PresetSide): ('R' | 'L')[] => (s === 'both' ? ['R', 'L'] : [s])
const opposite = (s: 'R' | 'L') => (s === 'R' ? 'L' : 'R')

/** Side choices a pattern offers (none = not lateralized). */
export const presetSides = (p: Preset): PresetSide[] => (p.sides === 'lrb' ? ['R', 'L', 'both'] : p.sides === 'lr' ? ['R', 'L'] : [])

/**
 * Patches (pointer, value) that applying `preset` writes for the chosen side(s).
 * '{S}' in a pointer or as a value = the side; '{O}' = the opposite side; '{G}' in a value = `grade` (default: the first grade).
 */
/** Sentinel: keep non-grade patches and drop every value that still has '{G}'. The exam schema has no ungraded MRC. */
export const UNGRADED = 'ungraded'
export const ungradedLabel = t('Débil, sin graduar', 'Weak, ungraded')

export function presetPatches(preset: Preset, side: PresetSide, grade?: string): { ptr: string; v: Value }[] {
  const skipGrade = grade === UNGRADED
  const g = skipGrade ? undefined : (grade ?? preset.grades?.[0])
  const fill = (v: Value, sd?: 'R' | 'L'): Value => {
    if (typeof v !== 'string') return v
    const w = v === '{S}' && sd ? sd : v === '{O}' && sd ? opposite(sd) : v
    return g ? w.replace('{G}', g) : w
  }
  const keep = (v: Value) => !(typeof v === 'string' && v.includes('{G}'))
  if (!preset.sides) return Object.entries(preset.values).map(([ptr, v]) => ({ ptr, v: fill(v) })).filter((x) => keep(x.v))
  const out = new Map<string, Value>()
  for (const sd of sides(side)) for (const [ptr, v] of Object.entries(preset.values)) {
    const filled = fill(v, sd)
    if (!keep(filled)) continue
    out.set(ptr.replace('{S}', sd).replace('{O}', opposite(sd)), filled)
  }
  return [...out].map(([ptr, v]) => ({ ptr, v }))
}

/** MRC grade chips plus «Débil, sin graduar» (resolves the question without sending a grade). */
export function gradeOptions(preset: Preset, side: PresetSide): { label: import('../catalog/types').Txt; patch: { ptr: string; v: Value }[] }[] {
  const grades = preset.grades ?? []
  const mrc = grades.filter((g) => /^[0-5]/.test(g))
  const other = grades.filter((g) => !/^[0-5]/.test(g))
  const opts = [...mrc, ...other].map((g) => ({ label: gradeLabel(g), patch: presetPatches(preset, side, g) }))
  if (mrc.length) opts.push({ label: ungradedLabel, patch: presetPatches(preset, side, UNGRADED) })
  return opts
}

/** The preset whose values all match the entries for the chosen side(s), if any (the most specific wins). */
export function activePreset(presets: Preset[], side: PresetSide, entries: Record<string, { v: unknown } | undefined>): Preset | undefined {
  const match = presets.filter((p) => presetPatches(p, side).every((x) => String(entries[x.ptr]?.v) === String(x.v)))
  return match.sort((a, b) => Object.keys(b.values).length - Object.keys(a.values).length)[0]
}

export const gradeLabel = (g: string): Txt => (/^[0-5]/.test(g) ? t(`${g}/5`, `${g}/5`) : t(g, g))

const motorIds = (preset: Preset): string[] => [...new Set(Object.keys(preset.values).map((p) => p.match(/^\/motor\/groups\/([^/]+)/)?.[1]).filter((x): x is string => !!x))]

const muscleName = (id: string, l: Locale): string => {
  const lab = MUSCLES.find((m) => m.id === id)?.label[l] ?? id
  return lab.charAt(0).toLowerCase() + lab.slice(1)
}

/** Clinical strength question: side + muscle/limb, labelled «Fuerza (0–5)». */
export function forceQuestion(preset: Preset, side?: PresetSide, locale: Locale = 'es'): Txt | undefined {
  const ids = motorIds(preset)
  if (!ids.length || !preset.grades?.some((g) => /^[0-5]/.test(g))) return undefined
  const lower = ids.every((id) => LOWER_DEFAULT.includes(id))
  const upper = ids.every((id) => UPPER_DEFAULT.includes(id))
  const mixed = !lower && !upper && ids.some((id) => LOWER_DEFAULT.includes(id)) && ids.some((id) => UPPER_DEFAULT.includes(id))
  let scopeEs: string
  let scopeEn: string
  if (lower) { scopeEs = 'de la pierna'; scopeEn = 'leg' }
  else if (upper) { scopeEs = 'del brazo'; scopeEn = 'arm' }
  else if (mixed) { scopeEs = 'del brazo y la pierna'; scopeEn = 'arm and leg' }
  else if (ids.length <= 2) {
    const es = ids.map((id) => muscleName(id, 'es')).join(' y ')
    const en = ids.map((id) => muscleName(id, 'en')).join(' and ')
    scopeEs = `de la ${es}`
    scopeEn = en
  } else { scopeEs = 'del brazo y la pierna'; scopeEn = 'arm and leg' }
  const sideEs = side === 'L' ? ' izquierda' : side === 'R' ? ' derecha' : side === 'both' ? ' de ambos lados' : ''
  const sideEn = side === 'L' ? 'Left ' : side === 'R' ? 'Right ' : side === 'both' ? 'Bilateral ' : ''
  return t(`Fuerza ${scopeEs}${sideEs} (0–5)`, `${sideEn}${scopeEn} strength (0–5)`.replace(/^./, (c) => c.toUpperCase()))
}

/** Apply a pattern: if it has several grades, return a pending question with the first grade preselected (no finding is written yet). */
export function proposePreset(preset: Preset, side: PresetSide, locale: Locale = 'es'):
  { type: 'propose'; patches: { ptr: string; v: Value }[]; raw: string } |
  { type: 'import'; src: 'shortcut'; text: string; findings: { ptr: string; v: Value }[]; pending: { raw: string; question: Txt; options: PendingOption[] }[]; unparsed: [] } {
  const raw = preset.label[locale]
  const grades = preset.grades && preset.grades.length > 1 ? preset.grades : undefined
  if (!grades) return { type: 'propose', patches: presetPatches(preset, side), raw }
  const question = forceQuestion(preset, side, locale) ?? preset.ask ?? preset.label
  const immediate = presetPatches(preset, side, UNGRADED)
  return {
    type: 'import', src: 'shortcut', text: raw, findings: immediate, unparsed: [],
    pending: [{ raw, question, options: gradeOptions(preset, side) }],
  }
}
