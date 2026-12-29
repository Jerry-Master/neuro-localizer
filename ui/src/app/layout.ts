// Layout hooks of the app shell: desktop vs mobile, and the real height of the fixed action bar.
import { useEffect, useState, type RefObject } from 'react'

export type Panel = null | 'voice' | 'review' | 'final' | 'examples' | 'syndrome' | 'builder'

export const useDesktop = () => {
  const q = '(min-width: 1100px)'
  const [d, setD] = useState(() => typeof matchMedia !== 'undefined' && matchMedia(q).matches)
  useEffect(() => { const m = matchMedia(q); const f = () => setD(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  return d
}

/** The fixed «Localizar» bar can wrap and grow: publish its real height so nothing (checkbox, last cards, Anosognosia) hides under it.
 *  Runs after every render, as the bar may have been swapped for another one (form, evolution). */
export const useActionBarHeight = (barRef: RefObject<HTMLDivElement | null>) => {
  useEffect(() => {
    const el = barRef.current
    const root = document.documentElement
    if (!el) { root.style.removeProperty('--nl-actionbar-real'); return }
    const set = () => root.style.setProperty('--nl-actionbar-real', `${el.offsetHeight}px`)
    set()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(set); ro.observe(el)
    return () => { ro.disconnect(); root.style.removeProperty('--nl-actionbar-real') }
  })
}
