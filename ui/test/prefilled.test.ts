import { describe, expect, it } from 'vitest'
import { suggestions } from '../src/result/present'

describe('suggestions over pre-filled values (MedBot)', () => {
  const out = { suggested_exams: [{ pointer: '/cranial_nerves/VII/forehead/R' }, { pointer: '/reflexes/plantar/R' }] }
  it('a pointer that is only pre-filled reads «Confirma», the rest stays «explora»', () => {
    const s = suggestions(out, 'es', ['/cranial_nerves/VII/forehead/R'])
    expect(s).toMatch(/Confirma: /)
    expect(s.split('Confirma')[0]).not.toMatch(/Frente/i)
  })
  it('no pre-filled pointers → unchanged', () => {
    expect(suggestions(out, 'es')).not.toMatch(/Confirma/)
  })
})
