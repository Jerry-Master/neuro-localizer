// Minimal hash router: the only extra route is #/visor (the 3D viewer, full screen). Back button = close.
// Kept apart from App.tsx on purpose; the viewer overlay (components/Viewer.tsx) is the only consumer.
import { useSyncExternalStore } from 'react'

export type Route = 'main' | 'visor'
const VISOR = '#/visor'
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((f) => f())
let pushed = false   // true when the app itself pushed the #/visor entry (so closing can go back)
// When history.back() is ignored we close with replaceState, which leaves a spent entry.
// The next Ampliar must reuse it (replaceState → #/visor) instead of pushing a second one.
let staleEntry = false

const read = (): Route => (typeof location !== 'undefined' && location.hash === VISOR ? 'visor' : 'main')
const clean = () => history.replaceState(history.state, '', location.pathname + location.search)
const forceClose = () => { staleEntry = true; clean(); notify() }

if (typeof window !== 'undefined') {
  // The case is not persisted: a reload on #/visor would have nothing to show, so start from the normal view.
  if (location.hash === VISOR) clean()
  const onNav = () => {
    if (read() !== 'visor') { pushed = false; staleEntry = false }
    notify()
  }
  window.addEventListener('hashchange', onNav)
  window.addEventListener('popstate', onNav)
}

export function useHashRoute(): Route {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => { listeners.delete(cb) } }, read, () => 'main' as Route)
}
export function openVisor() {
  if (read() === 'visor') return
  pushed = true
  if (staleEntry) {
    staleEntry = false
    history.replaceState(history.state, '', location.pathname + location.search + VISOR)
    notify()
  } else {
    location.hash = '/visor'
  }
}
export function closeVisor() {
  if (read() !== 'visor') return
  if (pushed) {
    pushed = false
    history.back()
    // If back did not leave #/visor (ignored, or the entry was already gone), force-close and mark the entry as spent.
    // The timer is cancelled if a hashchange/popstate arrives first, so a merely slow back is not double-closed.
    const cancel = () => clearTimeout(tid)
    window.addEventListener('hashchange', cancel, { once: true })
    window.addEventListener('popstate', cancel, { once: true })
    const tid = window.setTimeout(() => {
      window.removeEventListener('hashchange', cancel)
      window.removeEventListener('popstate', cancel)
      if (read() === 'visor') {
        forceClose()
        // history.back is what the QA stub disables; go(-1) drops the spent entry so a later "atrás" leaves the app.
        // If go also fails, staleEntry stays set and the next Ampliar reuses this entry instead of stacking another.
        try { history.go(-1) } catch { /* ignored */ }
      }
    }, 350)
  } else {
    forceClose()
  }
}
