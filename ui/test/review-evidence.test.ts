import { CATCH_ALL } from '../../algo/src/index.ts'
import { describe, expect, it } from 'vitest'
import { allItems } from '../src/review/model'
import { CITATIONS, citationsFor, EVIDENCE_ES } from '../src/review/evidence'

describe('review evidence', () => {
  it('loads every evidence/rules file for a known rule', () => {
    const loc = new Set([...allItems().map((i) => i.id), CATCH_ALL])
    expect(Object.keys(CITATIONS).length).toBeGreaterThan(150)
    for (const id of Object.keys(CITATIONS)) expect(loc.has(id), id).toBe(true)
  })
  it('exposes verdict, claim and sources', () => {
    expect(citationsFor('LOC-BS-031')?.verdict).toBe('supported')
    expect(citationsFor('LOC-BS-031')?.sources[0].page).toBe('658-659')
    expect(citationsFor('LOC-BS-041')?.verdict).toBe('partial')
    expect(citationsFor('LOC-BS-023')?.verdict).toBe('corrected')
    expect(citationsFor('LOC-BS-031')?.sources[0].ref).toMatch(/^Blumenfeld H\. .*2021$/)
    expect(citationsFor('LOC-NOPE')).toBeUndefined()
    expect(EVIDENCE_ES.supported).toBe('Confirmada')
  })
  it('cites and paraphrases: no literal quotes anywhere', () => {
    for (const c of Object.values(CITATIONS)) for (const s of c.sources) { expect(s.says.length).toBeGreaterThan(14); expect(s).not.toHaveProperty('quote') }
  })
})
