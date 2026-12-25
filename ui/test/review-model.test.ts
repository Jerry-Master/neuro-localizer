import { describe, expect, it } from 'vitest'
import { CATCH_ALL, DERIVE, DISCRIMINATORS, LOCALIZE } from '../../algo/src/index.ts'
import { allItems, nextPending, signUsers } from '../src/review/model'

describe('review model', () => {
  const items = allItems()
  it('lists every rule, sign and discriminator of the engine', () => {
    expect(items.filter((i) => i.kind === 'loc').map((i) => i.id).sort()).toEqual(LOCALIZE.map((r) => r.id).filter((id) => id !== CATCH_ALL).sort())   // the catch-all has nothing to review
    expect(items.filter((i) => i.kind === 'sig').map((i) => i.id).sort()).toEqual(DERIVE.map((r) => r.id).sort())
    expect(items.filter((i) => i.kind === 'dis').map((i) => i.id).sort()).toEqual(Object.keys(DISCRIMINATORS).sort())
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
