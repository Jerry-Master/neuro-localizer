import { describe, expect, it } from 'vitest'
import { allItems, nextPending, signUsers } from '../src/review/model'

describe('review model', () => {
  const items = allItems()
  it('counts per family (0.4.0: 24 syndrome rules, 16 discriminators; ruleset 0.7.0 +9 localize, 0.8.0 +10 localize, +4 discriminators; 0.9.0 +3 localize (AUT-002, NMJ-003, CN-011), +4 discriminators; 0.9.1 +2 localize (SC-008, SC-009), +1 discriminator; 0.9.2 +2 localize (CTX-009, SC-010), +1 derived sign (MONOPARESIS_ARM); 0.10.0 +3 localize (CTX-010, VIS-001, VIS-002); 0.11.0 +3 coarse (CRS-069, CRS-070, CRS-071); 0.12.0 +1 localize (CTX-011); 0.13.0 +1 discriminator (SADDLE); 0.14.0 +2 localize (SC-011, CTX-012), +2 discriminators (SACRAL_SPARING, BILAT_UMN_LEGS))', () => {
    expect(items.filter((i) => i.kind === 'loc').length).toBe(156)
    expect(items.filter((i) => i.kind === 'sig').length).toBe(36)
    expect(items.filter((i) => i.kind === 'dis').length).toBe(79) // +2 in 0.14.0: SACRAL_SPARING, BILAT_UMN_LEGS; +1 in 0.13.0: SADDLE; +4 in 0.7.0–0.8.0: SENSORY_ALL_NORMAL, DISTAL_WEAK, THORACIC_LEVEL, SERRATUS_SPARED; +4 in 0.9.0: SERRATUS_WEAK, DIPLOPIA_OPHTHALMOPARESIS, FATIGABILITY, ORBICULARIS_WEAK; +1 in 0.9.1: DISSOCIATED_SENSORY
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
