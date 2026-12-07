import { describe, expect, it } from 'vitest'
import { SECTIONS } from '../src/catalog/catalog'
import { activePreset, presetPatches } from '../src/model/presets'

const vii = SECTIONS.flatMap((s) => s.groups).find((g) => g.id === 'cn.VII')!
const P = (id: string) => vii.presets!.find((p) => p.id === id)!

describe('VII presets', () => {
  it('Central on the right writes weak lower face and confirmed normal forehead and eye closure', () => {
    const p = presetPatches(P('central'), 'R')
    expect(p).toContainEqual({ ptr: '/cranial_nerves/VII/lower_face/R', v: 'weak' })
    expect(p).toContainEqual({ ptr: '/cranial_nerves/VII/forehead/R', v: 'normal' })
    expect(p).toContainEqual({ ptr: '/cranial_nerves/VII/eye_closure/R', v: 'normal' })
    expect(p.every((x) => x.ptr.endsWith('/R'))).toBe(true)
  })
  it('Peripheral includes weak eye closure together with forehead and lower face', () => {
    const p = presetPatches(P('peripheral'), 'L')
    expect(p).toContainEqual({ ptr: '/cranial_nerves/VII/eye_closure/L', v: 'weak' })
    expect(p).toContainEqual({ ptr: '/cranial_nerves/VII/forehead/L', v: 'weak' })
    expect(p).toContainEqual({ ptr: '/cranial_nerves/VII/lower_face/L', v: 'weak' })
  })
  it('both sides doubles the patches; the active preset is the matching one', () => {
    expect(presetPatches(P('complete'), 'both')).toHaveLength(6)
    const entries = Object.fromEntries(presetPatches(P('complete'), 'L').map((x) => [x.ptr, { v: x.v }]))
    // Peripheral and Complete now share the same three values (eye closure included).
    expect(['complete', 'peripheral']).toContain(activePreset(vii.presets!, 'L', entries)?.id)
    expect(activePreset(vii.presets!, 'R', entries)).toBeUndefined()
  })
})
