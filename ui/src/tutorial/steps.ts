// The tutorial, step by step: where it starts, what is highlighted and what the finger does. To add or change a step, edit here.
import type { Locale } from '../catalog/types'
import type { TutKey } from '../i18n/tutorial'
import { find, type Driver, type Target } from './driver'
import type { Side } from './place'
import { WEEK_STEP, type Scene } from './practice'

export type Chapter = 'write' | 'dictate' | 'localize' | 'viewer' | 'course'
export const CHAPTERS: Chapter[] = ['write', 'dictate', 'localize', 'viewer', 'course']
export interface Step {
  id: string
  chapter: Chapter
  scene: Scene
  text: (coarse: boolean) => TutKey
  spot: Target | null
  /** fixed edge for the bubble (3D: the model needs the middle); without it, next to the highlight */
  at?: 'top' | 'bottom'
  order?: Side[]
  /** the rest of the screen goes darker (never over the 3D model) */
  dim?: boolean
  /** once played, the doctor can try the control; the demo repeats until then */
  tryIt?: boolean
  demo: (d: Driver, l: Locale) => Promise<void>
}

const ELBOW_ROW = '[data-ptr="/motor/groups/elbow_flexion/{S}"]'
const within = (root: string, sel: string, text?: RegExp): Target => () => [...document.querySelectorAll<HTMLElement>(`${root} ${sel}`)].find((e) => e.offsetWidth > 0 && (!text || text.test((e.textContent ?? '').trim())))
const SUSTAINED = '[data-ptr="/mental_status/attention/sustained"]'
const VOICE = '[data-tut="voice"]', LOCALIZE = 'button.nl-localize'
const rail = (i: number) => `.nl-vctl .nl-vbtn:nth-child(${i})`   // 1 centre · 2 structures · 3 slice · 4 find · 5 expand
const PANEL = '.nl-vpanel', CLOSE_PANEL = '.nl-vpanel-head .nl-vpanel-x'
const INSPECTOR = '.nl-vinsp', ISOLATE = '.nl-vinsp-actions button[aria-pressed]'
const loaded: Target = () => (document.querySelector('.n3d[data-loading]') ? null : document.querySelector('.nl-viewer-canvas canvas'))
/** Atlas on screen and the whole lesion in view (the frame that comes with «Ampliar» is too close on a phone). */
const enter = async (d: Driver) => { await d.until(loaded, 25_000); await d.wait(400); find(rail(1))?.click(); await d.wait(900) }
const EXPLODE = `${PANEL} input[aria-valuetext]`
const pickStructure = async (d: Driver, name: string) => {
  await d.tap(rail(4)); d.spot(`${PANEL} .nl-vfind`); await d.type(`${PANEL} input[type="search"]`, name); await d.wait(500)
  await d.tap(`${PANEL} .nl-vfind-list button`, 200); d.spot(null); d.dock('top')
  await d.until(INSPECTOR, 16_000); await d.wait(900)
}

export const TUTORIAL: Step[] = [
  { id: 'sections', chapter: 'write', scene: 'home', text: () => 'sections', spot: '[data-section-tile="motor"]', dim: true,
    demo: async (d) => { await d.wait(900); await d.tap('[data-section-tile="motor"]'); d.spot('section[data-section="motor"] .nl-section-head, section[data-section="motor"] .nl-section-toggle'); d.hide() } },
  { id: 'mark', chapter: 'write', scene: 'motor', text: () => 'mark', spot: ELBOW_ROW, dim: true,
    demo: async (d) => { await d.wait(800); await d.tap(within(ELBOW_ROW, '.nl-vb .is-a'), 600); await d.tap(within(ELBOW_ROW, '.nl-seg-btn', /^2$/)); d.hide() } },
  { id: 'scales', chapter: 'write', scene: 'scale', text: () => 'scales', spot: `${ELBOW_ROW} .nl-mrc`, dim: true,
    demo: async (d) => { await d.wait(800); await d.tap(within(ELBOW_ROW, '.nl-seg-btn', /^4$/), 600); await d.tap(within(ELBOW_ROW, '.nl-mod', /^4\+$/), 600); await d.tap(within(ELBOW_ROW, '.nl-mod', /^4.$/)); d.hide() } },
  { id: 'short', chapter: 'write', scene: 'cognition', text: () => 'short', spot: SUSTAINED, dim: true,
    demo: async (d) => { await d.wait(900); await d.tap(`${SUSTAINED} .nl-seg-btn:nth-child(2)`, 700); await d.tap(`${SUSTAINED} .nl-seg-btn:nth-child(3)`); d.hide() } },

  { id: 'dictate', chapter: 'dictate', scene: 'home', text: () => 'dictate', spot: VOICE, dim: true,
    demo: async (d) => { await d.wait(700); await d.tap(VOICE); d.spot('.nl-capture'); await d.tap('.nl-mic'); d.hide(); await d.until(() => (document.querySelector('.nl-mic.is-on') ? null : document.querySelector('.nl-mic')), 9000) } },
  { id: 'confirm', chapter: 'dictate', scene: 'review', text: () => 'confirm', spot: '.nl-review-foot .nl-btn-primary', dim: true,
    demo: async (d) => { await d.wait(1300); await d.tap('.nl-review-foot .nl-btn-primary'); d.spot('.nl-grid3'); d.hide() } },

  { id: 'localize', chapter: 'localize', scene: 'ready', text: () => 'localize', spot: LOCALIZE, dim: true,
    demo: async (d) => { await d.wait(800); await d.tap(LOCALIZE, 500); const go = '.nl-sheet-foot .nl-btn-primary'; d.spot(go); await d.wait(1100); await d.tap(go); await d.until('.nl-result', 8000); d.spot(null); d.hide() } },
  { id: 'result', chapter: 'localize', scene: 'result', text: () => 'result', spot: '.nl-result-lead', dim: true,
    demo: async () => {} },
  { id: 'matrix', chapter: 'localize', scene: 'result', text: () => 'matrix', spot: '.nl-result-actions .nl-btn-primary-blue', dim: true, order: ['above', 'below', 'left', 'right'],
    demo: async (d) => { await d.wait(700); await d.tap('.nl-result-actions .nl-btn-primary-blue'); d.reveal('.nl-matrix', 'end'); d.spot('.nl-matrix'); await d.wait(700); await d.tap('.nl-mx-cell.ko'); d.hide() } },
  { id: 'graph', chapter: 'localize', scene: 'result', text: () => 'graph', spot: '.nl-result-actions .nl-btn-secondary', at: 'bottom', dim: true,
    demo: async (d) => {
      await d.wait(600); await d.tap('.nl-result-actions .nl-btn-secondary'); d.spot('.nl-graph-scroll'); await d.wait(600)
      await d.tap('.nl-graph-col[data-col="findings"] .nl-gnode:nth-of-type(3)', 900); d.hide()
      const g = find('.nl-graph-scroll'); if (g) await d.scroll(() => g.scrollLeft, (v) => { g.scrollLeft = v }, g.scrollWidth - g.clientWidth, 3200)
    } },

  { id: 'rotate', chapter: 'viewer', scene: 'viewer', text: (coarse) => (coarse ? 'rotate.touch' : 'rotate.mouse'), spot: null, at: 'bottom', tryIt: true,
    demo: async (d) => { await enter(d); await d.drag('.nl-viewer-canvas canvas', 150); await d.wait(300); await d.drag('.nl-viewer-canvas canvas', -150); d.hide() } },
  { id: 'layers', chapter: 'viewer', scene: 'viewer', text: () => 'layers', spot: rail(2), at: 'bottom', tryIt: true,
    demo: async (d) => {
      const cortex = `${PANEL} .nl-vswitch:nth-of-type(1) input`
      if (!find(PANEL)) await enter(d)
      if (!find(PANEL)) await d.tap(rail(2))
      d.spot(PANEL); await d.wait(300); await d.tap(cortex, 200); await d.tap(CLOSE_PANEL); d.spot(rail(2)); d.hide(); await d.wait(1900)
      await d.tap(rail(2)); d.spot(PANEL); await d.tap(cortex); d.hide()
    } },
  { id: 'explode', chapter: 'viewer', scene: 'viewer', text: () => 'explode', spot: rail(3), at: 'bottom', tryIt: true,
    demo: async (d) => {
      if (!find(PANEL)) await enter(d)
      if (!find(PANEL)) await d.tap(rail(3))
      d.spot(() => find(EXPLODE)?.closest('label')); await d.slide(EXPLODE, 0.8, 1900); await d.wait(900); await d.slide(EXPLODE, 0, 1500); d.hide()
    } },
  { id: 'find', chapter: 'viewer', scene: 'viewer', text: () => 'find', spot: rail(4), at: 'bottom', tryIt: true,
    demo: async (d, l) => { await enter(d); await pickStructure(d, l === 'es' ? 'hemisferio cer' : 'cerebellar hem'); d.hide() } },
  { id: 'pathway', chapter: 'viewer', scene: 'viewer', text: () => 'pathway', spot: rail(4), at: 'bottom', tryIt: true,
    demo: async (d, l) => {
      await enter(d); await pickStructure(d, l === 'es' ? 'tracto corticoespinal iz' : 'left corticospinal tract')
      const next = '.nl-vtour .nl-icon-btn:last-child'
      d.spot('.nl-vinsp [data-pathway]'); await d.wait(300); await d.tap('.nl-vinsp [data-pathway]', 500)
      await d.until(next, 8000); d.reveal('.nl-vtour', 'end'); d.spot('.nl-vtour'); await d.wait(2200)
      for (let i = 0; i < 3; i++) await d.tap(next, 1700)
      d.hide()
    } },
  { id: 'isolate', chapter: 'viewer', scene: 'viewer', text: () => 'isolate', spot: rail(4), at: 'bottom', tryIt: true,
    demo: async (d, l) => { await enter(d); await pickStructure(d, l === 'es' ? 'tálamo iz' : 'left thal'); d.spot(ISOLATE); await d.tap(ISOLATE, 1800); d.hide() } },

  { id: 'date', chapter: 'course', scene: 'course', text: () => 'date', spot: '[data-evo="date"]', dim: true,
    demo: async (d) => { const step = `[data-step="${WEEK_STEP}"]`; await d.wait(800); await d.tap('[data-evo="date"]'); d.spot('.nl-evo-steps'); await d.tap(step, 500); d.spot('[data-evo="save"]'); await d.tap('[data-evo="save"]'); d.spot('.nl-evo-th'); d.hide() } },
  { id: 'changes', chapter: 'course', scene: 'changes', text: () => 'changes', spot: '.nl-evo-table', dim: true, order: ['above', 'below', 'right', 'left'],
    demo: async () => {} },
]
export const firstOf = (c: Chapter) => TUTORIAL.findIndex((s) => s.chapter === c)
