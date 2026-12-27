// Where the bubble goes: next to what it explains, never on top of it when there is room.
export interface Box { x: number; y: number; w: number; h: number }
export type Side = 'below' | 'above' | 'right' | 'left' | 'free'
export interface Placed { x: number; y: number; side: Side; /** position of the pointer along the bubble's edge */ tip: number }
const GAP = 16, EDGE = 12
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(v, Math.max(a, b)))
const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))

/** `at`: a fixed edge for scenes where the target moves or the model needs the middle of the screen. */
/** `avoid`: what else must stay visible (a legend, the ladder of percentages); it weighs less than the highlight itself. */
/** `topInset` / `bottomInset`: bars that must stay visible (the viewer's «Cerrar», its legend and notice). */
export function place(size: { w: number; h: number }, spot: Box | null, view: { w: number; h: number }, at?: 'top' | 'bottom', order: Side[] = ['below', 'above', 'right', 'left'], topInset = EDGE, avoid: Box[] = [], bottomInset = EDGE): Placed {
  const maxX = view.w - size.w - EDGE, maxY = view.h - size.h - bottomInset
  if (at || !spot) return { x: clamp((view.w - size.w) / 2, EDGE, maxX), y: at === 'top' ? topInset : Math.max(topInset, maxY), side: 'free', tip: 0 }
  const cx = spot.x + spot.w / 2, cy = spot.y + spot.h / 2
  const all = order.map((side): Placed & { bad: number } => {
    const raw = side === 'below' ? { x: cx - size.w / 2, y: spot.y + spot.h + GAP } : side === 'above' ? { x: cx - size.w / 2, y: spot.y - size.h - GAP }
      : side === 'right' ? { x: spot.x + spot.w + GAP, y: cy - size.h / 2 } : { x: spot.x - size.w - GAP, y: cy - size.h / 2 }
    const x = clamp(raw.x, EDGE, maxX), y = clamp(raw.y, EDGE, maxY)
    const vertical = side === 'below' || side === 'above'
    const me = { x, y, ...size }
    return { x, y, side, tip: vertical ? clamp(cx - x, 20, size.w - 20) : clamp(cy - y, 20, size.h - 20), bad: overlap(me, spot) * 4 + avoid.reduce((n, b) => n + overlap(me, b), 0) }
  })
  const best = all.reduce((a, b) => (b.bad < a.bad ? b : a))
  const { bad, ...p } = best
  return overlap({ x: p.x, y: p.y, ...size }, spot) > 0 ? { ...p, side: 'free' } : p
}

/** How much a bubble already on screen covers what it must not: 0 means it can stay where it is. */
export function cost(p: Placed, size: { w: number; h: number }, spot: Box | null, view: { w: number; h: number }, avoid: Box[] = []): number {
  const me = { x: p.x, y: p.y, ...size }
  if (p.x < 0 || p.y < 0 || p.x + size.w > view.w || p.y + size.h > view.h) return Infinity
  return (spot && p.side !== 'free' ? overlap(me, spot) * 4 : 0) + avoid.reduce((n, b) => n + overlap(me, b), 0)
}
