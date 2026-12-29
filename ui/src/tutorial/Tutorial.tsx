// Guided tutorial over the real app: a highlight, a finger that does the gesture and a small bubble next to it.
// The five segments of the bubble are the chapters: they show progress and, on tap, jump there.
import { ArrowLeft, ChevronDown, RotateCcw, X } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Locale } from '../catalog/types'
import { tut, type TutKey } from '../i18n/tutorial'
import { Aborted, Driver, find, type Target } from './driver'
import { cost, place, type Box, type Placed } from './place'
import type { Scene } from './practice'
import { CHAPTERS, firstOf, loaded, TUTORIAL } from './steps'
import '../styles/tutorial.css'

const PAD = 6, REPEAT_MS = 2600, PHONE = 720, GUARD_MS = 500, SIDE = 12
/** A phone on its side: the bubble becomes a column on the right and the app narrows beside it (see tutorial.css). */
export const landscape = () => window.innerHeight < 480 && window.innerWidth > window.innerHeight
const media = (q: string) => typeof matchMedia !== 'undefined' && matchMedia(q).matches
const boxOf = (t: Target | null): Box | null => {
  const el = t && find(t); if (!el) return null
  const r = el.getBoundingClientRect()
  const x = Math.max(3, r.left - PAD), y = Math.max(3, r.top - PAD)
  const w = Math.min(window.innerWidth - 3, r.right + PAD) - x, h = Math.min(window.innerHeight - 3, r.bottom + PAD) - y
  return w > 0 && h > 0 ? { x, y, w, h } : null
}

export default function Tutorial({ l, start, onStep, setScene, onExit }: {
  l: Locale; start: number; onStep: (i: number) => void
  /** puts the app where the step begins (practice case) and resolves when it is on screen */
  setScene: (s: Scene) => Promise<void>
  onExit: (finished: boolean) => void
}) {
  const [i, setI] = useState(() => Math.min(Math.max(start, 0), TUTORIAL.length - 1))
  const [run, setRun] = useState(0)
  const [ready, setReady] = useState(false)
  const [trying, setTrying] = useState(false)
  const firstTry = useRef<string | null>(null)
  const [done, setDone] = useState(false)       // the demo has played once
  const [moving, setMoving] = useState(false)   // the bubble has just moved: taps on it wait a moment
  const [pos, setPos] = useState<(Placed & { step: number }) | null>(null)
  const [waiting, setWaiting] = useState(false)   // 3D steps: the model is still loading
  const [slow, setSlow] = useState(false)         // the step takes a while to appear: say so
  const [menu, setMenu] = useState(false)         // the chapter list under «Evolución · 17/18» (U22)
  const step = TUTORIAL[i]
  const target = useRef<Target | null>(null), dock = useRef<'top' | 'bottom' | undefined>(undefined)
  const finger = useRef<HTMLDivElement>(null), ring = useRef<HTMLDivElement>(null), bubble = useRef<HTMLElement>(null), next = useRef<HTMLButtonElement>(null)
  const last = i === TUTORIAL.length - 1
  // Once placed, the bubble stays put while it covers nothing it must not; a tap that lands just after a move is dropped (U24).
  const movedAt = useRef(0)

  const go = useCallback((n: number) => {
    if (n < 0) return
    if (n >= TUTORIAL.length) { onExit(true); return }
    setI(n); setRun((r) => r + 1); setMenu(false); onStep(n)
  }, [onExit, onStep])

  // One run of the step: scene, then the demo. Changing step, repeating or leaving aborts it at its next wait.
  useEffect(() => {
    const ctl = new AbortController(), s = TUTORIAL[i], instant = media('(prefers-reduced-motion: reduce)')
    const phone = window.innerWidth < PHONE
    target.current = null; dock.current = phone ? (s.phoneAt ?? s.at) : s.at; setReady(false); setTrying(false); setDone(false)
    ;(async () => {
      await setScene(s.scene)
      if (ctl.signal.aborted || !finger.current) return
      const d = new Driver({ finger: finger.current, signal: ctl.signal, instant, onSpot: (t) => { target.current = t }, onDock: (at) => { if (!s.at || at === s.at) dock.current = at } })
      if (s.spot && !s.at) {
        const el = await d.until(s.spot), r = el?.getBoundingClientRect()
        if (r && (r.top < 60 || r.bottom > window.innerHeight - 150)) d.reveal(s.spot)
      }
      target.current = s.spot; setReady(true)
      await s.demo(d, l)
      // The last scroll of a demo can still move the bubble: «done» only once it has settled.
      await new Promise((ok) => window.setTimeout(ok, 250)); if (ctl.signal.aborted) return
      setDone(true)
      if (!s.tryIt) return
      firstTry.current ??= s.id
      setTrying(true)
      // Gestures of the viewer repeat until the doctor touches something. Steps that travel (search, pathway) play once.
      if (instant || !['rotate', 'layers', 'explode'].includes(s.id)) return
      const stop = (e: Event) => { if (e.isTrusted && !bubble.current?.contains(e.target as Node)) ctl.abort() }
      window.addEventListener('pointerdown', stop, true)
      ctl.signal.addEventListener('abort', () => { window.removeEventListener('pointerdown', stop, true); d.hide() }, { once: true })
      for (;;) { await d.wait(REPEAT_MS); await s.demo(d, l) }
    })().catch((e) => { if (!(e instanceof Aborted)) { console.error('[NeuroUI] tutorial', e); setReady(true) } })
    return () => { ctl.abort(); if (finger.current) { delete finger.current.dataset.on; delete finger.current.dataset.down } }
  }, [i, run, l, setScene])

  // The highlight follows its control every frame (sheets slide in, sections grow, the page scrolls) and the bubble goes with it.
  useLayoutEffect(() => {
    let raf = 0, seen = '', still = 0, cur: Placed | null = null, frame = '', shown = false
    const bottomOf = (q: string) => { const r = find(q)?.getBoundingClientRect(); return r && r.height ? r.bottom : 0 }
    const topOf = (q: string) => { const r = find(q)?.getBoundingClientRect(); return r && r.height ? r.top : Infinity }
    const tick = () => {
      const b = boxOf(target.current), r = ring.current, el = bubble.current
      const key = b ? [b.x, b.y, b.w, b.h].map(Math.round).join() : ''
      if (r) { r.style.opacity = b ? '1' : '0'; if (b) Object.assign(r.style, { transform: `translate(${b.x}px, ${b.y}px)`, width: `${b.w}px`, height: `${b.h}px` }) }
      still = key === seen ? still + 1 : 0; seen = key
      if (el && still >= 3) {
        const size = { w: el.offsetWidth, h: el.offsetHeight }, view = { w: window.innerWidth, h: window.innerHeight }
        const avoid = (step.avoid ?? []).map((q) => boxOf(q)).filter((x): x is Box => !!x)
        // In 3D, «Cerrar» and the structure's name stay visible above; on a phone, the legend and the prototype notice below.
        const viewer = step.chapter === 'viewer'
        const top = viewer ? Math.max(66, bottomOf('.nl-vclose') + 8, bottomOf('.nl-vpill') + 8) : step.tight && view.w < PHONE && view.h < 700 ? 12 : 66
        const low = viewer && view.w < PHONE ? Math.min(topOf('.nl-legend'), topOf('.nl-vproto')) : Infinity
        const bottom = Number.isFinite(low) ? Math.max(12, view.h - low + 8) : 12
        const f = [size.w, size.h, view.w, view.h, dock.current ?? '', Math.round(top), Math.round(bottom)].join('|')
        if (!cur || f !== frame || cost(cur, size, b, view, avoid) > 0) {
          const side = !viewer && landscape()
          const p: Placed = side
            ? { x: view.w - size.w - SIDE, y: Math.min(Math.max(SIDE, b ? b.y + b.h / 2 - size.h / 2 : SIDE), view.h - size.h - SIDE), side: 'free', tip: 0 }
            : place(size, b, view, dock.current, step.order, top, avoid, bottom)
          const better = !cur || f !== frame || cost(p, size, b, view, avoid) < cost(cur, size, b, view, avoid)
          if (better && (!cur || Math.abs(p.x - cur.x) + Math.abs(p.y - cur.y) > 2 || p.tip !== cur.tip)) {
            if (cur) { movedAt.current = performance.now(); setMoving(true); window.setTimeout(() => setMoving(performance.now() - movedAt.current < GUARD_MS), GUARD_MS + 20) }
            cur = p; setPos({ ...p, step: i })
          }
          frame = f
        }
      }
      // «Cargando…» only until the model is first on screen: a layer loading later must not resize the bubble under the finger.
      { shown ||= step.chapter !== 'viewer' || !!find(loaded); const w = !shown; setWaiting((x) => (x === w ? x : w)) }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [step, i])

  const chapter = CHAPTERS.indexOf(step.chapter)
  // Placed for this step and ready: only then can it be seen, focused or pressed, with the keyboard too (N-UI-2).
  const shown = !!pos && pos.step === i && ready
  // Hidden, the bubble lets go of the focus at once (the browser may keep it on an inert button); shown, «Siguiente» takes it.
  useLayoutEffect(() => {
    if (shown) { next.current?.focus({ preventScroll: true }); return }
    const el = document.activeElement as HTMLElement | null
    if (el && bubble.current?.contains(el)) el.blur()
  }, [shown])
  useEffect(() => {
    if (shown) { setSlow(false); return }
    const t = window.setTimeout(() => setSlow(true), 700)
    return () => window.clearTimeout(t)
  }, [shown, i, run])
  // What the doctor may reach with Tab: the bubble, and while trying, the part of the app the step is about (N5/U30).
  const zone = useCallback((): HTMLElement[] => {
    const own = [...(bubble.current?.querySelectorAll<HTMLElement>('button:not(:disabled)') ?? [])]
    if (!trying) return own
    const area = step.chapter === 'viewer' ? find('.nl-viewer') : step.spot ? find(step.spot) : null
    const more = area ? [...area.querySelectorAll<HTMLElement>('button:not(:disabled), input, select, textarea, [href], [tabindex]:not([tabindex="-1"])')].filter((el) => el.offsetParent !== null || el.getClientRects().length > 0) : []
    return [...own, ...more]
  }, [trying, step])
  useEffect(() => {
    // Focus moves only by the doctor's hand: the demo or the viewer moving it brings it back to «Siguiente» (U21).
    let touched = 0
    const user = (e: Event) => { if (e.isTrusted) touched = performance.now() }
    const keep = (e: FocusEvent) => {
      const el = e.target as HTMLElement, b = bubble.current
      if (!b || !shown || b.contains(el)) return
      if (trying && performance.now() - touched < 600 && zone().includes(el)) return
      next.current?.focus({ preventScroll: true })
    }
    window.addEventListener('pointerdown', user, true); window.addEventListener('keydown', user, true)
    document.addEventListener('focusin', keep)
    return () => { window.removeEventListener('pointerdown', user, true); window.removeEventListener('keydown', user, true); document.removeEventListener('focusin', keep) }
  }, [trying, shown, zone])
  useEffect(() => {
    // Captured before the sheets and the viewer, which also listen to Escape.
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); onExit(false); return }
      const move = e.key === 'ArrowRight' ? () => go(i + 1) : e.key === 'ArrowLeft' ? () => go(i - 1) : null
      // Arrows and Tab wait for the bubble: a key must not act on a step that cannot be seen yet.
      if (move || e.key === 'Tab') { if (!shown) { e.preventDefault(); e.stopImmediatePropagation(); return } }
      if (move) { e.preventDefault(); e.stopImmediatePropagation(); move(); return }
      if (e.key !== 'Tab') return
      const all = zone(), at = all.indexOf(document.activeElement as HTMLElement)
      if (!all.length) return
      e.preventDefault(); all[(at + (e.shiftKey ? -1 : 1) + all.length) % all.length]?.focus()
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [go, i, onExit, shown, zone])

  // A «tight» step on a short phone hides the bottom bar it does not use, so the whole table fits (U9).
  useEffect(() => {
    const root = document.documentElement
    if (step.tight) root.dataset.tutTight = ''
    root.dataset.tutStep = step.id
    return () => { delete root.dataset.tutTight; delete root.dataset.tutStep }
  }, [step])
  // During a demo the app below takes no taps, except the viewer's «Cerrar», which ends the tutorial at the first press.
  const through = (e: React.MouseEvent) => {
    if (document.elementsFromPoint(e.clientX, e.clientY).some((el) => el.closest('.nl-vclose'))) onExit(false)
  }
  return (
    <div className="nl-tut" data-tutorial={step.id} data-ready={ready || undefined} data-done={done || undefined} data-moving={moving || undefined}>
      <div className={`nl-tut-block${trying ? ' is-open' : ''}`} aria-hidden="true" onClick={through} />
      <div ref={ring} className={`nl-tut-ring${step.dim === 'soft' ? ' is-dim is-soft' : step.dim ? ' is-dim' : ''}`} aria-hidden="true" />
      <div ref={finger} className="nl-tut-finger" aria-hidden="true"><i /></div>
      {slow && !shown && <p className="nl-tut-wait" role="status">{tut(step.chapter === 'viewer' && waiting ? 'loading' : 'preparing', l)}</p>}
      <section ref={bubble} onClickCapture={(e) => { if (performance.now() - movedAt.current < GUARD_MS && !(e.target as HTMLElement).closest('.nl-tut-next, .nl-tut-where, .nl-tut-menu')) { e.preventDefault(); e.stopPropagation() } }} className={`nl-tut-bubble${shown ? ' is-in' : ''}`} inert={!shown} role="dialog" aria-modal="true" aria-label={tut('step', l, { i: i + 1, n: TUTORIAL.length })} data-side={pos?.side}
        style={pos ? { transform: `translate(${Math.round(pos.x)}px, ${Math.round(pos.y)}px)`, ['--tip' as string]: `${Math.round(pos.tip)}px` } : undefined}>
        <div className="nl-tut-chapters">
          {CHAPTERS.map((c, k) => {
            const from = firstOf(c), n = TUTORIAL.filter((s) => s.chapter === c).length, name = tut(`ch.${c}` as TutKey, l)
            const done = k < chapter ? 1 : k > chapter ? 0 : (i - from + 1) / n
            return <button key={c} type="button" onClick={() => go(from)} aria-label={name} title={name} aria-current={k === chapter ? 'step' : undefined}><i><b style={{ width: `${done * 100}%` }} /></i></button>
          })}
        </div>
        <div className="nl-tut-top">
          <div className="nl-tut-text">
            <button type="button" className="nl-tut-where" aria-haspopup="menu" aria-expanded={menu} aria-label={`${tut('chapters', l)}: ${tut('where', l, { ch: tut(`ch.${step.chapter}` as TutKey, l), i: i + 1, n: TUTORIAL.length })}`} onClick={() => setMenu((m) => !m)}>
              {tut('where', l, { ch: tut(`ch.${step.chapter}` as TutKey, l), i: i + 1, n: TUTORIAL.length })}<ChevronDown size={14} aria-hidden="true" />
            </button>
            {menu && (
              <ul className="nl-tut-menu" role="menu" aria-label={tut('chapters', l)}>
                {CHAPTERS.map((c, k) => (
                  <li key={c} role="none"><button type="button" role="menuitem" aria-current={k === chapter ? 'step' : undefined} onClick={() => go(firstOf(c))}>
                    <span>{tut(`ch.${c}` as TutKey, l)}</span><small>{firstOf(c) + 1}/{TUTORIAL.length}</small>
                  </button></li>
                ))}
              </ul>
            )}
            <p aria-live="polite">{tut(step.text(media('(pointer: coarse)')), l)}</p>
            {waiting && <span className="nl-tut-note" role="status">{tut('loading', l)}</span>}
            {trying && !waiting && firstTry.current === step.id && <span className="nl-tut-note nl-tut-try">{tut('try', l)}</span>}
          </div>
          <button type="button" className="nl-tut-icon" onClick={() => onExit(false)} aria-label={tut('exit', l)} title={tut('exit', l)}><X size={18} aria-hidden="true" /></button>
        </div>
        <div className="nl-tut-bar">
          {i > 0 && <button type="button" className="nl-tut-icon" onClick={() => go(i - 1)} aria-label={tut('back', l)} title={tut('back', l)}><ArrowLeft size={18} aria-hidden="true" /></button>}
          <button type="button" className="nl-tut-icon" onClick={() => setRun((r) => r + 1)} aria-label={tut('replay', l)} title={tut('replay', l)}><RotateCcw size={18} aria-hidden="true" /></button>
          <button type="button" ref={next} className="nl-tut-next" onClick={() => go(i + 1)}>{tut(last ? 'finish' : 'next', l)}</button>
        </div>
      </section>
    </div>
  )
}
