// Practice case of the tutorial: one patient, built with the same parser and reducer as a real examination.
import type { Locale } from '../catalog/types'
import { initialState } from '../model/defaults'
import { addStep, STEPS, today, type Moment } from '../model/moment'
import { seriesOf, type SeriesState } from '../model/series'
import { reducer } from '../model/store'
import type { ExamState } from '../model/types'
import { parseText } from '../parse/parser'
import type { SttProvider } from '../providers/stt'

// Hemianopia instead of gaze deviation: with the gaze the matrix gave one finding for and against the same place (UI-B-22).
export const PRACTICE: Record<Locale, string[]> = {
  es: ['Fuerza 2 de 5 en flexión de codo derecho.', 'Afasia de Broca.', 'Babinski derecho.', 'Hemianopsia homónima derecha.'],
  en: ['Strength 2 out of 5 right elbow flexion.', 'Broca.', 'Right Babinski.', 'Right homonymous hemianopia.'],
}
export const ELBOW = '/motor/groups/elbow_flexion/R'

/** What every step starts from. Each step sets its own scene, so any of them can be opened directly. */
export type Scene = 'home' | 'motor' | 'scale' | 'cognition' | 'review' | 'ready' | 'result' | 'viewer' | 'course' | 'changes'

const proposed = (l: Locale): ExamState => {
  const text = PRACTICE[l].join(' '), out = parseText(text)
  return reducer(initialState(), { type: 'import', src: 'voice', text, findings: out.findings, pending: out.pending, unparsed: out.unparsed })
}
const ready = (l: Locale) => reducer(proposed(l), { type: 'confirmAll' })
const WEEK = STEPS.find((s) => s.unit === 'week')!
export const WEEK_STEP = `${WEEK.n}${WEEK.unit}`

export function practiceSeries(scene: Scene, l: Locale): SeriesState {
  const now = today()
  // The first examination was a week ago, so the date the demo adds is today.
  const before = ((): Moment => { const d = new Date(`${now.slice(0, 10)}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - 7); return d.toISOString().slice(0, 10) })()
  switch (scene) {
    case 'home': case 'motor': return seriesOf([{ at: now, state: initialState() }])
    case 'scale': return seriesOf([{ at: now, state: reducer(initialState(), { type: 'set', ptr: ELBOW, v: '2' }) }])
    case 'cognition': return seriesOf([{ at: now, state: reducer(initialState(), { type: 'set', ptr: '/mental_status/attention/overall', v: 'impaired' }) }])
    case 'review': return seriesOf([{ at: now, state: proposed(l) }])
    case 'ready': case 'result': case 'viewer': return seriesOf([{ at: now, state: ready(l) }])
    case 'course': return seriesOf([{ at: before, state: ready(l) }])
    case 'changes': {
      const first = ready(l)
      const second = reducer(reducer(first, { type: 'set', ptr: ELBOW, v: '4' }), { type: 'set', ptr: '/reflexes/deep_tendon/biceps/R', v: '3+' })
      return seriesOf([{ at: before, state: first }, { at: addStep(before, WEEK), state: second }])
    }
  }
}

/** Dictation of the tutorial: writes the practice phrases as if they were being heard. The microphone is never opened. */
export const scriptedStt: SttProvider = {
  supported: true,
  start(l, h) {
    const words = PRACTICE[l].map((p) => p.split(' '))
    let i = 0, k = 0, done = ''
    const id = window.setInterval(() => {
      if (i >= words.length) { window.clearInterval(id); h.onEnd(); return }
      k += 1
      if (k >= words[i].length) { done = `${done} ${words[i].join(' ')}`.trim(); h.onText(done, ''); i += 1; k = 0 } else h.onText(done, words[i].slice(0, k).join(' '))
    }, 130)
    return { stop: () => { window.clearInterval(id); h.onEnd() } }
  },
}
