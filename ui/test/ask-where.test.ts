import { describe, expect, it } from 'vitest'
import { askWhere, isDenial } from '../src/catalog/ask-where'
import { lostWarnings } from '../src/model/exam'
import { parseText } from '../src/parse/parser'
import type { Pending } from '../src/model/types'

const q = (raw: string, es: string, options: Pending['options'] = []): Pending => ({ id: '1', src: 'voice', raw, question: { es, en: es }, options }) as Pending
const state = (pending: Pending[]) => ({ entries: {}, pending, unparsed: [], raws: [] }) as unknown as Parameters<typeof lostWarnings>[0]

describe('dónde se contesta una pregunta dictada sin respuestas (UI-F-10)', () => {
  it('fuerza sin grupo muscular: abre «Debilidad» con la zona, el lado y el grado que se dijeron', () => {
    const p = parseText('Fuerza 3/5 en mano derecha').pending[0] as unknown as Pending
    const w = askWhere({ ...p, id: '1' })
    expect(w).toMatchObject({ kind: 'builder', side: 'R', builder: { id: 'weakness', zones: ['hand'], grade: '3' } })
  })
  it('no supone el lado, la zona ni el grado que no se dijeron', () => {
    const w = askWhere(q('paresia', 'Paresia: indica los grupos y el grado de fuerza (0–5) en el formulario'))
    expect(w).toMatchObject({ kind: 'builder', builder: { zones: [], grade: undefined } })
    expect((w as { side?: string }).side).toBeUndefined()
    expect(askWhere(q('fuerza 5/5', 'Fuerza 5: falta el grupo muscular'))).toMatchObject({ builder: { grade: undefined } })
  })
  it('sensibilidad: lleva a su apartado; con respuestas o negada, nada', () => {
    expect(askWhere(q('hipoestesia', 'Alteración sensitiva: indica modalidad, territorio y lado en el formulario'))).toEqual({ kind: 'section', id: 'sensory' })
    expect(askWhere(q('x', 'Alteración sensitiva', [{ patch: [] }]))).toBeUndefined()
    const den = q('sin paresia', 'Paresia negada: no se registra ningún grado automáticamente')
    expect(isDenial(den)).toBe(true); expect(askWhere(den)).toBeUndefined()
  })
  it('«Comprobar antes de localizar» avisa de lo dictado que no llegará al motor, sin contar las negaciones', () => {
    const open = q('hipoestesia', 'Alteración sensitiva: indica modalidad, territorio y lado en el formulario')
    expect(lostWarnings(state([open])).map((x) => x.es)).toEqual(['1 dato dictado sin completar: se localizará sin él'])
    expect(lostWarnings(state([q('sin paresia', 'Paresia negada')]))).toEqual([])
    expect(lostWarnings({ ...state([]), unparsed: [{ src: 'voice', text: 'acúfenos' }] } as any).map((x) => x.es)).toEqual(['No se ha entendido «acúfenos»: se localizará sin ello'])
  })
})
