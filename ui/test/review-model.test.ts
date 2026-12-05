import { describe, expect, it } from 'vitest'
import { allItems, nextPending, signUsers } from '../src/review/model'

describe('review model', () => {
  const items = allItems()
  it('counts per family (0.4.0: 24 syndrome rules, 16 discriminators; ruleset 0.7.0 +9 localize, 0.8.0 +10 localize, +4 discriminators; 0.9.0 +3 localize (AUT-002, NMJ-003, CN-011), +4 discriminators)', () => {
    expect(items.filter((i) => i.kind === 'loc').length).toBe(143)
    expect(items.filter((i) => i.kind === 'sig').length).toBe(35)
    expect(items.filter((i) => i.kind === 'dis').length).toBe(70) // +4 in 0.7.0–0.8.0: SENSORY_ALL_NORMAL, DISTAL_WEAK, THORACIC_LEVEL, SERRATUS_SPARED; +4 in 0.9.0: SERRATUS_WEAK, DIPLOPIA_OPHTHALMOPARESIS, FATIGABILITY, ORBICULARIS_WEAK
  })
  it('finds users of a derived sign', () => {
    const u = signUsers('SIGN.HORNER')
    expect(u.loc.map((x) => x.id)).toContain('LOC-BS-031')
  })
  it('nextPending skips reviewed rules', () => {
    const list = items.filter((i) => i.kind === 'loc').slice(0, 3)
    const rev = { [list[1].id]: { verdict: 'ok' as const } }
    expect(nextPending(list, rev, list[0].id)?.id).toBe(list[2].id)
  })
})
