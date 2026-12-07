import { describe, expect, it } from 'vitest'
import { DICTATION_EXAMPLES } from '../src/model/dictation-examples'
import { parseText } from '../src/parse/parser'

describe('dictation empty state', () => {
  for (const l of ['es', 'en'] as const) for (const x of DICTATION_EXAMPLES[l]) it(`${l}: «${x}» is understood`, () => {
    const o = parseText(x)
    expect(o.findings.length + o.pending.length, 'something is read').toBeGreaterThan(0)
    expect(o.unparsed, 'nothing is left unread').toEqual([])
    expect(o.pending.filter((q) => !q.options.length), 'no question without options').toEqual([])
  })
})
