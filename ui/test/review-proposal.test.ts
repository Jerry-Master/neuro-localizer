import { describe, expect, it } from 'vitest'
import { addedSince, isSingleProposal } from '../src/components/Review'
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

describe('UI-B-11: an edit inside the review card stays a proposal', () => {
  const start = () => {
    const r = parseText('midriasis derecha')
    return reducer(emptyState(), { type: 'import', src: 'voice', text: 'midriasis derecha', ...r } as any)
  }
  it('«midriasis derecha» is an unconfirmed entry on the right pupil', () => {
    expect(start().entries['/cranial_nerves/pupils/size/R']).toMatchObject({ v: 'mydriatic', ok: false })
  })
  it('set with keep changes the value but not the confirmation, origin or quote', () => {
    const s = start()
    const before = s.entries['/cranial_nerves/pupils/size/R']
    const after = reducer(s, { type: 'set', ptr: '/cranial_nerves/pupils/size/R', v: 'miotic', keep: true }).entries['/cranial_nerves/pupils/size/R']
    expect(after).toMatchObject({ v: 'miotic', ok: false, src: before.src, raw: before.raw })
  })
})

describe('UI-B-09: the closing count only counts what this review added', () => {
  it('ignores defaults and findings confirmed before the review opened', () => {
    const before = { '/a': { v: 'normal', src: 'default', ok: true }, '/b': { v: '3', src: 'form', ok: true }, '/c': { v: 'present', src: 'voice', ok: false } } as any
    const now = { ...before, '/c': { ...before['/c'], ok: true }, '/d': { v: 'x', src: 'voice', ok: true } }
    expect(addedSince(before, now)).toBe(2)
    expect(addedSince(before, before)).toBe(0)
  })
})

describe('conflict «Hay dos valores distintos»: choosing the dictated value applies it', () => {
  it('pupil normal in the form, «midriasis derecha» dictated: Midriasis replaces it; Normal keeps it', () => {
    let s = reducer(emptyState(), { type: 'set', ptr: '/cranial_nerves/pupils/size/R', v: 'normal' })
    const r = parseText('midriasis derecha')
    s = reducer(s, { type: 'import', src: 'voice', text: 'midriasis derecha', ...r } as any)
    const q = s.pending.find((p) => /dos valores/.test(p.question.es))!
    expect(q).toBeTruthy()
    const mid = reducer(s, { type: 'resolve', id: q.id, option: 1 })
    expect(mid.pending).toHaveLength(0)
    expect(mid.entries['/cranial_nerves/pupils/size/R']).toMatchObject({ v: 'mydriatic', ok: true })
    const nor = reducer(s, { type: 'resolve', id: q.id, option: 0 })
    expect(nor.pending).toHaveLength(0)
    expect(nor.entries['/cranial_nerves/pupils/size/R']).toMatchObject({ v: 'normal', ok: true })
  })
})
