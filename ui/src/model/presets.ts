import type { Preset, Value } from '../catalog/types'

export type PresetSide = 'R' | 'L' | 'both'
const sides = (s: PresetSide): ('R' | 'L')[] => (s === 'both' ? ['R', 'L'] : [s])
const opposite = (s: 'R' | 'L') => (s === 'R' ? 'L' : 'R')

/** Side choices a pattern offers (none = not lateralized). */
export const presetSides = (p: Preset): PresetSide[] => (p.sides === 'lrb' ? ['R', 'L', 'both'] : p.sides === 'lr' ? ['R', 'L'] : [])

/**
 * Patches (pointer, value) that applying `preset` writes for the chosen side(s).
 * '{S}' in a pointer or as a value = the side; '{O}' = the opposite side; '{G}' in a value = `grade` (default: the first grade).
 */
export function presetPatches(preset: Preset, side: PresetSide, grade?: string): { ptr: string; v: Value }[] {
  const g = grade ?? preset.grades?.[0]
  const fill = (v: Value, sd?: 'R' | 'L'): Value => {
    if (typeof v !== 'string') return v
    const w = v === '{S}' && sd ? sd : v === '{O}' && sd ? opposite(sd) : v
    return g ? w.replace('{G}', g) : w
  }
  if (!preset.sides) return Object.entries(preset.values).map(([ptr, v]) => ({ ptr, v: fill(v) }))
  const out = new Map<string, Value>()
  for (const sd of sides(side)) for (const [ptr, v] of Object.entries(preset.values)) out.set(ptr.replace('{S}', sd).replace('{O}', opposite(sd)), fill(v, sd))
  return [...out].map(([ptr, v]) => ({ ptr, v }))
}

/** The preset whose values all match the entries for the chosen side(s), if any (the most specific wins). */
export function activePreset(presets: Preset[], side: PresetSide, entries: Record<string, { v: unknown } | undefined>): Preset | undefined {
  const match = presets.filter((p) => presetPatches(p, side).every((x) => String(entries[x.ptr]?.v) === String(x.v)))
  return match.sort((a, b) => Object.keys(b.values).length - Object.keys(a.values).length)[0]
}
