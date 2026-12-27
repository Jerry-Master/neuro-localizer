// Guided tutorial over the real app: a highlight, a finger that does the gesture and a small bubble next to it.
// The five segments of the bubble are the chapters: they show progress and, on tap, jump there.
import { ArrowLeft, RotateCcw, X } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Locale } from '../catalog/types'
import { tut, type TutKey } from '../i18n/tutorial'
import { Aborted, Driver, find, type Target } from './driver'
import { place, type Box, type Placed } from './place'
import type { Scene } from './practice'
import { CHAPTERS, firstOf, loaded, TUTORIAL } from './steps'
import '../styles/tutorial.css'

const PAD = 6, REPEAT_MS = 2600, PHONE = 720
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
  const [pos, setPos] = useState<Placed | null>(null)
  const [waiting, setWaiting] = useState(false)   // 3D steps: the model is still loading
  const step = TUTORIAL[i]
  const target = useRef<Target | null>(null), dock = useRef<'top' | 'bottom' | undefined>(undefined)
  const finger = useRef<HTMLDivElement>(null), ring = useRef<HTMLDivElement>(null), bubble = useRef<HTMLElement>(null), next = useRef<HTMLButtonElement>(null)
  const last = i === TUTORIAL.length - 1

  const go = useCallback((n: number) => {
    if (n < 0) return
    if (n >= TUTORIAL.length) { onExit(true); return }
    setI(n); setRun((r) => r + 1); onStep(n)
  }, [onExit, onStep])

  // One run of the step: scene, then the demo. Changing step, repeating or leaving aborts it at its next wait.
  useEffect(() => {
    const ctl = new AbortController(), s = TUTORIAL[i], instant = media('(prefers-reduced-motion: reduce)')
    const phone = window.innerWidth < PHONE
    target.current = null; dock.current = s.at ?? (phone ? s.phoneAt : undefined); setReady(false); setTrying(false)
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
      if (!s.tryIt) return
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
    let raf = 0, seen = '', placed = '', still = 0
    const tick = () => {
      const b = boxOf(target.current), r = ring.current, el = bubble.current
      const key = b ? [b.x, b.y, b.w, b.h].map(Math.round).join() : ''
      if (r) { r.style.opacity = b ? '1' : '0'; if (b) Object.assign(r.style, { transform: `translate(${b.x}px, ${b.y}px)`, width: `${b.w}px`, height: `${b.h}px` }) }
      still = key === seen ? still + 1 : 0; seen = key
      if (el && still >= 3) {
        const size = { w: el.offsetWidth, h: el.offsetHeight }, view = { w: window.innerWidth, h: window.innerHeight }
        const k = [key, size.w, size.h, view.w, view.h, dock.current ?? ''].join('|')
        const avoid = (step.avoid ?? []).map((q) => boxOf(q)).filter((x): x is Box => !!x)
        const k2 = k + avoid.map((a) => [a.x, a.y, a.w, a.h].map(Math.round).join()).join(';')
        if (k2 !== placed) { placed = k2; setPos(place(size, b, view, dock.current, step.order, 66, avoid)) }
      }
      if (step.chapter === 'viewer') { const w = !find(loaded); setWaiting((x) => (x === w ? x : w)) }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [step])

  useEffect(() => { if (ready) next.current?.focus({ preventScroll: true }) }, [ready, i])
  useEffect(() => {
    // The viewer moves the focus to «Cerrar» when it opens; while the demo plays, the focus stays on the bubble.
    const keep = (e: FocusEvent) => { if (!trying && bubble.current && !bubble.current.contains(e.target as Node)) next.current?.focus({ preventScroll: true }) }
    document.addEventListener('focusin', keep)
    return () => document.removeEventListener('focusin', keep)
  }, [trying])
  useEffect(() => {
    // Captured before the sheets and the viewer, which also listen to Escape.
    const key = (e: KeyboardEvent) => {
      const move = e.key === 'Escape' ? () => onExit(false) : e.key === 'ArrowRight' ? () => go(i + 1) : e.key === 'ArrowLeft' ? () => go(i - 1) : null
      if (move) { e.preventDefault(); e.stopImmediatePropagation(); move(); return }
      if (e.key !== 'Tab' || trying || !bubble.current) return
      const all = [...bubble.current.querySelectorAll<HTMLElement>('button:not(:disabled)')], at = all.indexOf(document.activeElement as HTMLElement)
      e.preventDefault(); all[(at + (e.shiftKey ? -1 : 1) + all.length) % all.length]?.focus()
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [go, i, onExit, trying])

  const chapter = CHAPTERS.indexOf(step.chapter)
  return (
    <div className="nl-tut" data-tutorial={step.id} data-ready={ready || undefined}>
      <div className={`nl-tut-block${trying ? ' is-open' : ''}`} aria-hidden="true" />
      <div ref={ring} className={`nl-tut-ring${step.dim === 'soft' ? ' is-dim is-soft' : step.dim ? ' is-dim' : ''}`} aria-hidden="true" />
      <div ref={finger} className="nl-tut-finger" aria-hidden="true"><i /></div>
      <section ref={bubble} className={`nl-tut-bubble${pos && ready ? ' is-in' : ''}`} role="dialog" aria-modal="true" aria-label={tut('step', l, { i: i + 1, n: TUTORIAL.length })} data-side={pos?.side}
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
            <span className="nl-tut-where">{tut('where', l, { ch: tut(`ch.${step.chapter}` as TutKey, l), i: i + 1, n: TUTORIAL.length })}</span>
            <p aria-live="polite">{tut(step.text(media('(pointer: coarse)')), l)}</p>
            {waiting && <span className="nl-tut-note" role="status">{tut('loading', l)}</span>}
            {trying && !waiting && <span className="nl-tut-note nl-tut-try">{tut('try', l)}</span>}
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
