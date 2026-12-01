import type { Preset } from '../catalog/types'

export type PresetSide = 'R' | 'L' | 'both'
const sides = (s: PresetSide): ('R' | 'L')[] => (s === 'both' ? ['R', 'L'] : [s])

/** Patches (pointer, value) that applying `preset` writes for the chosen side(s). */
export function presetPatches(preset: Preset, side: PresetSide): { ptr: string; v: string }[] {
  return sides(side).flatMap((sd) => Object.entries(preset.values).map(([ptr, v]) => ({ ptr: ptr.replace('{S}', sd), v })))
}

/** The preset whose values all match the entries for the chosen side(s), if any (the most specific wins). */
export function activePreset(presets: Preset[], side: PresetSide, entries: Record<string, { v: unknown } | undefined>): Preset | undefined {
  const match = presets.filter((p) => presetPatches(p, side).every((x) => String(entries[x.ptr]?.v) === x.v))
  return match.sort((a, b) => Object.keys(b.values).length - Object.keys(a.values).length)[0]
}
