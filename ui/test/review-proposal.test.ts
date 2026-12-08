import { describe, expect, it } from 'vitest'
import { isSingleProposal } from '../src/components/Review'
import { reducer } from '../src/model/store'
import { emptyState } from '../src/model/types'
import { parseText } from '../src/parse/parser'

describe('UI-B-01: single dictated proposal', () => {
  it('«Trömner positivo izquierdo» is a single proposal (rendered with «Confirmar», not a term chip)', () => {
    const r = parseText('Trömner positivo izquierdo')
    const s = reducer(emptyState(), { type: 'import', src: 'voice', text: 'Trömner positivo izquierdo', ...r } as any)
    const p = s.pending.find((x) => /Trömner/.test(x.question.es))!
    expect(p).toBeTruthy()
    expect(isSingleProposal(p)).toBe(true)
    const after = reducer(s, { type: 'resolve', id: p.id, option: 0 })
    expect(after.entries['/reflexes/pyramidal_signs/hoffmann/L']).toMatchObject({ v: 'present', ok: true })
  })
})
