import { describe, expect, it } from 'vitest'
import { allItems } from '../src/review/model'
import { CITATIONS, citationsFor, EVIDENCE_ES, shortQuote } from '../src/review/evidence'

describe('review evidence', () => {
  it('loads every evidence/rules file for a known localization rule', () => {
    const loc = new Set(allItems().filter((i) => i.kind === 'loc').map((i) => i.id))
    expect(Object.keys(CITATIONS).length).toBeGreaterThan(50)
    for (const id of Object.keys(CITATIONS)) expect(loc.has(id), id).toBe(true)
  })
  it('exposes verdict, claim and sources', () => {
    expect(citationsFor('LOC-BS-031')?.verdict).toBe('supported')
    expect(citationsFor('LOC-BS-031')?.sources[0].page).toBe('658-659')
    expect(citationsFor('LOC-BS-041')?.verdict).toBe('partial')
    expect(citationsFor('LOC-BS-023')?.verdict).toBe('corrected')
    expect(citationsFor('LOC-CRS-099')).toBeUndefined()
    expect(EVIDENCE_ES.supported).toBe('Confirmada')
  })
  it('shortens long quotes on a word boundary', () => {
    expect(shortQuote('a'.repeat(10))).toBe('a'.repeat(10))
    expect(shortQuote('uno dos tres cuatro', 10)).toBe('uno dos …')
  })
})
