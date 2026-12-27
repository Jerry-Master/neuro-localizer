// The tutorial, step by step: where it starts, what is highlighted and what the finger does. To add or change a step, edit here.
import type { Locale } from '../catalog/types'
import type { TutKey } from '../i18n/tutorial'
import { find, type Driver, type Target } from './driver'
import type { Side } from './place'
import { viewerBridge } from './bridge'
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
  /** the same on a phone only, where there is no room beside what is explained */
  phoneAt?: 'top' | 'bottom'
  order?: Side[]
  /** what else the bubble must not cover (the ladder of percentages, a legend) */
  avoid?: string[]
  /** on a short phone the bubble may cover the app bar, so a long table fits below it */
  tight?: boolean
  /** the rest of the screen goes darker (never over the 3D model); 'soft' where it has to be read */
  dim?: boolean | 'soft'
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
export const loaded: Target = () => (document.querySelector('.n3d[data-loading]') ? null : document.querySelector('.nl-viewer-canvas canvas'))
/** Atlas on screen and the whole lesion in view (the frame that comes with «Ampliar» is too close on a phone). */
const enter = async (d: Driver) => { await d.until(loaded, 40_000); find(rail(1))?.click(); await d.wait(600) }
const EXPLODE = `${PANEL} input[aria-valuetext]`
/** The structure of steps 14–16: implicated in the practice result and drawn as a whole pathway. Found once and kept. */
const TRACT = { es: 'tracto corticoespinal iz', en: 'left corticospinal tract' }
const PATHWAY = '.nl-vinsp [data-pathway]'
const pickTract = async (d: Driver, l: Locale, again = false, need: Target = PATHWAY) => {
  // A card folded by turning the model (#71) unfolds first, so its buttons can be shown and pressed.
  if (!again) find('.nl-vinsp.is-min .nl-vinsp-head > div')?.click()
  if (!again && find(need)) return
  if (find(INSPECTOR)) find(`${INSPECTOR} .nl-vpanel-x`)?.click()
  await d.tap(rail(4)); d.spot(`${PANEL} .nl-vfind`); await d.type(`${PANEL} input[type="search"]`, TRACT[l]); await d.wait(300)
  await d.tap(`${PANEL} .nl-vfind-list button`, 200); d.spot(null); d.dock('top')
  await d.until(INSPECTOR, 16_000); await d.wait(400)
}
const turn = (a: number) => viewerBridge.orbit?.(a)
// A phone on its side keeps the bubble in a column on the right, so it is laid out like a computer there.
const PHONE = 720, land = () => window.innerHeight < 480 && window.innerWidth > window.innerHeight
const phone = () => window.innerWidth < PHONE && !land(), short = () => window.innerHeight < 700
/** Just below the bubble, for what has to be read next to it on a phone. */
/** Evolución on a phone: on a short one the bubble on top and the whole table under it; otherwise the bubble below. */
const evoView = async (d: Driver) => {
  if (!phone()) { d.lift('.nl-evo-legend', 60); return }
  if (!short()) { d.dock('bottom'); d.lift('.nl-evo-legend', 60); return }
  d.dock('top'); await d.wait(250); d.lift('.nl-evo-legend', underBubble() - 8)
}
const underBubble = () => (document.querySelector('.nl-tut-bubble')?.getBoundingClientRect().bottom ?? 200) + 16

export const TUTORIAL: Step[] = [
  { id: 'sections', chapter: 'write', scene: 'home', text: () => 'sections', spot: '[data-section-tile="motor"]', dim: true, avoid: ['.nl-search'],
    demo: async (d) => { await d.wait(900); await d.tap('[data-section-tile="motor"]'); d.spot('section[data-section="motor"] .nl-section-head, section[data-section="motor"] .nl-section-toggle'); d.hide() } },
  { id: 'mark', chapter: 'write', scene: 'motor', text: () => 'mark', spot: ELBOW_ROW, dim: true, order: ['above', 'below', 'right', 'left'],
    demo: async (d) => { await d.wait(800); await d.tap(within(ELBOW_ROW, '.nl-vb .is-a'), 600); await d.tap(within(ELBOW_ROW, '.nl-seg-btn', /^2$/)); d.hide() } },
  { id: 'scales', chapter: 'write', scene: 'scale', text: () => 'scales', spot: `${ELBOW_ROW} .nl-mrc`, dim: true, order: ['above', 'below', 'right', 'left'],
    demo: async (d) => { await d.wait(800); await d.tap(within(ELBOW_ROW, '.nl-seg-btn', /^4$/), 600); await d.tap(within(ELBOW_ROW, '.nl-mod', /^4\+$/), 600); await d.tap(within(ELBOW_ROW, '.nl-mod', /^4.$/)); d.hide() } },
  { id: 'short', chapter: 'write', scene: 'cognition', text: () => 'short', spot: SUSTAINED, dim: true,
    demo: async (d) => { await d.wait(900); await d.tap(`${SUSTAINED} .nl-seg-btn:nth-child(2)`, 700); await d.tap(`${SUSTAINED} .nl-seg-btn:nth-child(3)`); d.hide() } },

  { id: 'dictate', chapter: 'dictate', scene: 'home', text: () => 'dictate', spot: VOICE, dim: true, order: ['right', 'below', 'above', 'left'],
    demo: async (d) => { await d.wait(700); await d.tap(VOICE); d.spot('.nl-capture'); await d.tap('.nl-mic'); d.hide(); await d.until(() => (document.querySelector('.nl-mic.is-on') ? null : document.querySelector('.nl-mic')), 9000) } },
  { id: 'confirm', chapter: 'dictate', scene: 'review', text: () => 'confirm', spot: '.nl-review-foot .nl-btn-primary', dim: true, avoid: ['.nl-review-foot'],
    demo: async (d) => { await d.wait(1300); await d.tap('.nl-review-foot .nl-btn-primary'); d.spot('.nl-grid3'); d.hide() } },

  { id: 'localize', chapter: 'localize', scene: 'ready', text: () => 'localize', spot: LOCALIZE, dim: true,
    demo: async (d) => {
      await d.wait(800); await d.tap(LOCALIZE, 500); const go = '.nl-sheet-foot .nl-btn-primary'; d.spot(go); await d.wait(1100); await d.tap(go)
      await d.until('.nl-result', 8000); d.lift('.nl-result-loc'); d.spot('.nl-result-loc'); d.hide()
    } },
  { id: 'result', chapter: 'localize', scene: 'result', text: () => 'result', spot: () => find(phone() ? '.nl-ladder' : '.nl-result-lead'), avoid: ['.nl-ladder', '.nl-result-loc'], dim: 'soft', phoneAt: 'top',
    // On a phone the bubble goes on top and the ladder of percentages right under it.
    demo: async (d) => { if (!phone()) { d.lift('.nl-result-lead'); return } await d.wait(250); d.lift('.nl-ladder', underBubble()) } },
  { id: 'matrix', chapter: 'localize', scene: 'result', text: () => 'matrix', spot: '.nl-result-actions .nl-btn-primary-blue', dim: 'soft', order: ['above', 'below', 'left', 'right'], avoid: ['.nl-matrix', '.nl-doubts'], phoneAt: 'bottom',
    demo: async (d) => { await d.wait(700); await d.tap('.nl-result-actions .nl-btn-primary-blue'); d.lift('.nl-matrix'); d.spot('.nl-matrix'); await d.wait(700); await d.tap(() => [...document.querySelectorAll('.nl-mx-cell')].find((c) => !c.classList.contains('ok')) ?? document.querySelector('.nl-mx-cell')); d.hide() } },
  { id: 'graph', chapter: 'localize', scene: 'result', text: () => 'graph', spot: '.nl-result-actions .nl-btn-secondary', order: ['below', 'above', 'right', 'left'], avoid: ['.nl-graph-scroll'], dim: 'soft',
    demo: async (d) => {
      await d.wait(600); await d.tap('.nl-result-actions .nl-btn-secondary'); d.spot('.nl-graph-scroll'); await d.wait(600)
      const g = find('.nl-graph-scroll'); if (g) g.scrollLeft = 0
      await d.tap('.nl-graph-col[data-col="findings"] .nl-gnode:nth-of-type(3)', 600); d.hide()
      // Along to the result and back to the finding that was tapped, so the screen ends with the whole line in view.
      if (g && phone()) { g.scrollLeft = 0; return }
      if (g) { const end = g.scrollWidth - g.clientWidth; await d.scroll(() => g.scrollLeft, (v) => { g.scrollLeft = v }, end, 1700); await d.wait(400); await d.scroll(() => g.scrollLeft, (v) => { g.scrollLeft = v }, 0, 1000); g.scrollTo({ left: 0, behavior: 'instant' }); await d.wait(120); g.scrollLeft = 0; await d.wait(400); g.scrollLeft = 0 }
    } },

  // 3D: the viewer stays open across these steps (same case, same layers); each step only does its own gesture.
  { id: 'rotate', chapter: 'viewer', scene: 'viewer', text: (coarse) => (coarse ? 'rotate.touch' : 'rotate.mouse'), spot: null, at: 'bottom', tryIt: true,
    demo: async (d) => {
      await enter(d); if (find(PANEL)) find(CLOSE_PANEL)?.click(); viewerBridge.resetLayers?.()   // back from step 12: the whole model again
      // With reduced motion, one turn and stay there, on a phone and on a computer alike.
      if (d.instant) { await d.orbit('.nl-viewer-canvas canvas', 150, turn); return }
      await d.orbit('.nl-viewer-canvas canvas', 150, turn); await d.wait(300); await d.orbit('.nl-viewer-canvas canvas', -150, turn); d.hide()
      d.spot(rail(5)); await d.wait(800); d.spot('.nl-vclose'); await d.wait(800); d.spot(null) } },
  { id: 'layers', chapter: 'viewer', scene: 'viewer', text: () => 'layers', spot: rail(2), at: 'bottom', tryIt: true,
    demo: async (d) => {
      const cortex = `${PANEL} .nl-vswitch:nth-of-type(1) input`
      if (!find(PANEL)) await d.until(loaded, 40_000)
      if (!find(PANEL)) await d.tap(rail(2))
      d.spot(PANEL); await d.wait(300); await d.tap(cortex, 200); await d.tap(CLOSE_PANEL); d.spot('.nl-legend'); d.hide(); await d.wait(1200)
      await d.tap(rail(2)); d.spot(PANEL); await d.tap(cortex, 300); await d.tap(CLOSE_PANEL); d.spot('.nl-legend'); d.hide()
    } },
  { id: 'explode', chapter: 'viewer', scene: 'viewer', text: () => 'explode', spot: rail(3), at: 'bottom', tryIt: true,
    demo: async (d) => {
      if (!find(PANEL)) await d.until(loaded, 40_000)
      if (!find(EXPLODE)) { if (find(PANEL)) find(CLOSE_PANEL)?.click(); await d.tap(rail(3)) }
      d.spot(() => find(EXPLODE)?.closest('label')); await d.slide(EXPLODE, 0.8, 1300); await d.wait(600); await d.slide(EXPLODE, 0, 1000); d.hide()
    } },
  { id: 'find', chapter: 'viewer', scene: 'viewer', text: () => 'find', spot: rail(4), at: 'bottom', phoneAt: 'top', tryIt: true,
    demo: async (d, l) => { await d.until(loaded, 40_000); if (find(PANEL)) find(CLOSE_PANEL)?.click(); await pickTract(d, l, true); viewerBridge.zoom?.(-0.9); d.hide() } },
  { id: 'pathway', chapter: 'viewer', scene: 'viewer', text: () => 'pathway', spot: PATHWAY, at: 'top', tryIt: true,
    demo: async (d, l) => {
      await d.until(loaded, 40_000); await pickTract(d, l)
      const next = '.nl-vtour .nl-icon-btn:last-child'
      d.spot(PATHWAY); await d.tap(PATHWAY, 300)
      await d.until(next, 8000); d.reveal('.nl-vtour', 'end'); d.spot('.nl-vtour'); await d.wait(700); if (phone()) viewerBridge.zoom?.(-0.35); await d.wait(900)
      await d.tap(next, 700); if (phone()) viewerBridge.zoom?.(-0.35); await d.wait(800)
      d.hide()
    } },
  { id: 'isolate', chapter: 'viewer', scene: 'viewer', text: () => 'isolate', spot: ISOLATE, at: 'top', tryIt: true,
    demo: async (d, l) => {
      await d.until(loaded, 40_000); await pickTract(d, l)
      find(ISOLATE)?.scrollIntoView({ block: 'nearest' }); d.spot(ISOLATE); if (find(ISOLATE)?.getAttribute('aria-pressed') === 'true') { await d.tap(ISOLATE, 600) }
      await d.tap(ISOLATE, 1200); d.hide()
    } },

  { id: 'date', chapter: 'course', tight: true, scene: 'course', text: () => 'date', spot: '[data-evo="date"]', dim: true, avoid: ['.nl-evo-table', '.nl-evo-legend'],
    demo: async (d) => {
      const step = `[data-step="${WEEK_STEP}"]`; await d.wait(800); await d.tap('[data-evo="date"]'); d.spot('.nl-evo-steps'); await d.tap(step, 500)
      d.spot('[data-evo="save"]'); await d.tap('[data-evo="save"]'); d.lift('.nl-evo-legend'); d.spot('.nl-evo-th'); d.hide()
      await evoView(d)
    } },
  { id: 'changes', chapter: 'course', tight: true, scene: 'changes', text: () => 'changes', spot: '.nl-evo-table', dim: 'soft', order: ['above', 'below', 'right', 'left'], avoid: ['.nl-evo-legend', '.nl-evo-seg'], phoneAt: 'bottom',
    demo: async (d) => { await evoView(d) } },
]
export const firstOf = (c: Chapter) => TUTORIAL.findIndex((s) => s.chapter === c)
