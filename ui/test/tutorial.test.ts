import { describe, expect, it } from 'vitest'
import { abnormalCount } from '../src/model/defaults'
import { activeExam } from '../src/model/series'
import { tut } from '../src/i18n/tutorial'
import { cost, place } from '../src/tutorial/place'
import { ELBOW, practiceSeries, type Scene } from '../src/tutorial/practice'
import { CHAPTERS, firstOf, TUTORIAL } from '../src/tutorial/steps'

describe('tutorial: pasos', () => {
  it('cada capítulo tiene pasos seguidos y en orden', () => {
    expect(CHAPTERS.map(firstOf)).toEqual([...CHAPTERS.map(firstOf)].sort((a, b) => a - b))
    expect(CHAPTERS.map(firstOf)).not.toContain(-1)
    expect(TUTORIAL.map((s) => CHAPTERS.indexOf(s.chapter))).toEqual([...TUTORIAL.map((s) => CHAPTERS.indexOf(s.chapter))].sort((a, b) => a - b))
    expect(new Set(TUTORIAL.map((s) => s.id)).size).toBe(TUTORIAL.length)
  })
  it('una o dos frases cortas por paso, en los dos idiomas', () => {
    for (const s of TUTORIAL) for (const coarse of [true, false]) for (const l of ['es', 'en'] as const) {
      const text = tut(s.text(coarse), l)
      expect(text.length, `${s.id} ${l}`).toBeGreaterThan(10)
      expect(text.split(' ').length, `${s.id} ${l}`).toBeLessThanOrEqual(24)
    }
  })
})

describe('tutorial: caso de práctica', () => {
  const at = (scene: Scene, l: 'es' | 'en' = 'es') => activeExam(practiceSeries(scene, l)).state
  it.each(['es', 'en'] as const)('el dictado de ejemplo se entiende entero (%s)', (l) => {
    const st = at('review', l)
    expect(st.pending).toEqual([]); expect(st.unparsed).toEqual([])
    expect(Object.values(st.entries).filter((e) => !e.ok)).toHaveLength(l === 'es' ? 5 : 8)   // hemianopia fills pattern and side; in English «Broca» also marks fluency, comprehension and repetition (UI-B-23)
    expect(at('ready', l).entries[ELBOW]).toMatchObject({ v: '2', ok: true })
    expect(abnormalCount(at('ready').entries)).toBe(4)
  })
  it('empieza en blanco y la evolución tiene una mejoría y un signo nuevo', () => {
    expect(abnormalCount(at('home').entries)).toBe(0)
    expect(practiceSeries('course', 'es').exams).toHaveLength(1)
    const s = practiceSeries('changes', 'es')
    expect(s.exams).toHaveLength(2)
    expect(s.exams.map((d) => d.state.entries[ELBOW].v)).toEqual(['2', '4'])
  })
})

describe('tutorial: sitio del globo', () => {
  const size = { w: 300, h: 110 }, phone = { w: 390, h: 664 }
  const hits = (p: { x: number; y: number }, b: { x: number; y: number; w: number; h: number }) => p.x < b.x + b.w && b.x < p.x + size.w && p.y < b.y + b.h && b.y < p.y + size.h
  it('al lado de lo que explica, sin taparlo y dentro de la pantalla', () => {
    for (const spot of [{ x: 6, y: 300, w: 130, h: 190 }, { x: 230, y: 600, w: 150, h: 50 }, { x: 10, y: 60, w: 120, h: 80 }, { x: 10, y: 240, w: 370, h: 400 }]) {
      const p = place(size, spot, phone)
      expect(hits(p, spot), JSON.stringify(spot)).toBe(false)
      expect(p.x).toBeGreaterThanOrEqual(12); expect(p.x + size.w).toBeLessThanOrEqual(phone.w - 12)
      expect(p.y).toBeGreaterThanOrEqual(12); expect(p.y + size.h).toBeLessThanOrEqual(phone.h - 12)
      expect(p.side).not.toBe('free')
    }
  })
  it('si lo destacado ocupa toda la pantalla, flota sin pico', () => {
    expect(place(size, { x: 0, y: 0, w: 390, h: 664 }, phone).side).toBe('free')
    expect(place(size, null, phone, 'bottom')).toMatchObject({ side: 'free', y: 542 })
  })
  it('en 3D deja a la vista «Cerrar» arriba y la leyenda abajo', () => {
    expect(place(size, null, phone, 'top', undefined, 70).y).toBe(70)
    expect(place(size, null, phone, 'bottom', undefined, 66, [], 120).y).toBe(phone.h - 120 - size.h)
  })
  it('no se mueve mientras no tape nada (U24)', () => {
    const spot = { x: 10, y: 300, w: 200, h: 60 }, p = place(size, spot, phone)
    expect(cost(p, size, { ...spot, y: 310 }, phone)).toBe(0)
    expect(cost(p, size, { ...spot, y: p.y }, phone)).toBeGreaterThan(0)
  })
})
