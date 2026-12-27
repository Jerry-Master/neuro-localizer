// Plays a step on the real app: a finger moves, taps, drags and types on the same controls the doctor will use, so what is
// shown is always what the app does. Every wait can be aborted (next step, exit).
export type Target = string | (() => Element | null | undefined)
export const find = (t: Target): HTMLElement | null => {
  if (typeof t === 'function') return (t() as HTMLElement | null) ?? null
  return [...document.querySelectorAll<HTMLElement>(t)].find((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 }) ?? null
}
export class Aborted extends Error {}

export interface DriverOptions {
  finger: HTMLElement
  signal: AbortSignal
  /** «Reducir movimiento»: the step goes straight to its end state, without finger or waits. */
  instant: boolean
  onSpot: (t: Target | null) => void
  /** moves the bubble to the other edge when a panel opens under it */
  onDock: (at: 'top' | 'bottom') => void
}

export class Driver {
  private at = { x: 0, y: 0 }
  private shown = false
  constructor(private o: DriverOptions) {}

  private check() { if (this.o.signal.aborted) throw new Aborted() }
  private sleep(ms: number) {
    this.check()
    return new Promise<void>((ok, no) => {
      const stop = () => { window.clearTimeout(id); no(new Aborted()) }
      const id = window.setTimeout(() => { this.o.signal.removeEventListener('abort', stop); ok() }, ms)
      this.o.signal.addEventListener('abort', stop, { once: true })
    })
  }
  wait(ms: number) { return this.sleep(this.o.instant ? 0 : ms) }
  /** Waits for something on screen; gives up quietly so a missing control never blocks the tutorial. */
  async until(t: Target, ms = 4000): Promise<HTMLElement | null> {
    const t0 = Date.now()
    for (;;) { this.check(); const el = find(t); if (el) return el; if (Date.now() - t0 > ms) return null; await this.sleep(40) }
  }
  spot(t: Target | null) { this.check(); this.o.onSpot(t) }
  dock(at: 'top' | 'bottom') { this.check(); this.o.onDock(at) }
  reveal(t: Target, block: ScrollLogicalPosition = 'center') { find(t)?.scrollIntoView({ block, inline: 'nearest' }) }

  private put(x: number, y: number, ms: number) {
    const f = this.o.finger
    f.style.transitionDuration = `${ms}ms`
    f.style.transform = `translate(${x}px, ${y}px)`
    this.at = { x, y }
  }
  private async move(x: number, y: number, ms = 480) {
    if (this.o.instant) return
    if (!this.shown) {
      this.shown = true
      this.put(Math.min(x + 90, window.innerWidth - 30), Math.min(y + 130, window.innerHeight - 30), 0)
      void this.o.finger.offsetWidth
      this.o.finger.dataset.on = ''
    }
    this.put(x, y, ms); await this.sleep(ms + 30)
  }
  private press(on: boolean) { if (on) this.o.finger.dataset.down = ''; else delete this.o.finger.dataset.down }
  hide() { this.shown = false; this.press(false); delete this.o.finger.dataset.on }
  private centre(el: Element) { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } }

  async tap(t: Target, after = 420) {
    const el = await this.until(t); if (!el) return
    const at = this.centre(el)
    if (at.y < 60 || at.y > window.innerHeight - 20) el.scrollIntoView({ block: 'center', inline: 'nearest' })
    const { x, y } = this.centre(el)
    await this.move(x, y); this.press(true); await this.wait(170)
    this.check(); el.click(); await this.wait(110); this.press(false)
    await this.sleep(this.o.instant ? 30 : after)
  }
  async type(t: Target, text: string) {
    const el = await this.until(t) as HTMLInputElement | null; if (!el) return
    for (let i = this.o.instant ? text.length : 1; i <= text.length; i++) { this.check(); setValue(el, text.slice(0, i)); await this.wait(95) }
  }
  /** Drags a range input from where it is to `to`; the finger stays on the thumb. */
  async slide(t: Target, to: number, ms = 1500) {
    const el = await this.until(t) as HTMLInputElement | null; if (!el) return
    const min = Number(el.min || 0), max = Number(el.max || 1), from = Number(el.value)
    const point = (v: number) => { const r = el.getBoundingClientRect(), pad = 9; return { x: r.left + pad + ((v - min) / (max - min)) * (r.width - 2 * pad), y: r.top + r.height / 2 } }
    if (this.o.instant) { setValue(el, String(to)); return }
    const p = point(from); await this.move(p.x, p.y); this.press(true); await this.wait(160)
    await this.frames(ms, (k) => { const v = from + (to - from) * k; setValue(el, String(v)); const q = point(v); this.put(q.x, q.y, 0) })
    this.press(false)
  }
  /** Drags on the 3D canvas with pointer events, so the camera turns as it does under a finger. */
  async drag(t: Target, dx: number, dy = 0, ms = 1300) {
    const el = await this.until(t); if (!el || this.o.instant) return
    const c = this.centre(el), x0 = c.x - dx / 2, y0 = c.y - dy / 2
    await this.move(x0, y0); this.press(true)
    const fire = (type: string, x: number, y: number, on: EventTarget, buttons: number) => on.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 77, pointerType: 'mouse', isPrimary: true, button: type === 'pointermove' ? -1 : 0, buttons, clientX: x, clientY: y }))
    fire('pointerdown', x0, y0, el, 1)
    try { await this.frames(ms, (k) => { const x = x0 + dx * k, y = y0 + dy * k; this.put(x, y, 0); fire('pointermove', x, y, document, 1) }) } finally { fire('pointerup', this.at.x, this.at.y, document, 0); this.press(false) }
  }
  /** Scrolls the page (or a scroller) smoothly to a position. */
  async scroll(get: () => number, set: (v: number) => void, to: number, ms = 1100) {
    if (this.o.instant) { set(to); return }
    const from = get(); await this.frames(ms, (k) => set(from + (to - from) * k))
  }
  private async frames(ms: number, step: (k: number) => void) {
    const t0 = performance.now()
    for (;;) {
      this.check()
      const k = Math.min(1, (performance.now() - t0) / ms)
      step(k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) ** 2)
      if (k >= 1) return
      await new Promise<void>((ok) => requestAnimationFrame(() => ok()))
    }
  }
}

/** React listens to the native setter + `input`: assigning `value` alone would not reach the component. */
function setValue(el: HTMLInputElement, v: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, v)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}
