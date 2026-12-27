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

// Guided tutorial: the viewer opens full screen without a #/visor entry, so the browser history only holds the tutorial's own
// entry. Back, «Cerrar» or Escape while it is held end the tutorial (onLeave) instead of leaving the viewer half shown.
let held: { open: boolean; onLeave: () => void } | null = null
const read = (): Route => (held ? (held.open ? 'visor' : 'main') : typeof location !== 'undefined' && location.hash === VISOR ? 'visor' : 'main')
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
/** The tutorial takes over the viewer route until `releaseVisor`. Any #/visor left from before is closed first. */
export function holdVisor(onLeave: () => void) {
  if (location.hash === VISOR) { pushed = false; forceClose() }
  held = { open: false, onLeave }
}
/** Opens or closes the viewer for the tutorial, without history and without calling onLeave. */
export function showHeldVisor(open: boolean) { if (held && held.open !== open) { held.open = open; notify() } }
export function releaseVisor() { if (!held) return; held = null; notify() }
export function openVisor() {
  if (held) { showHeldVisor(true); return }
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
/** The viewer went away (new exam, remount): leaves #/visor, but never ends the tutorial, which owns the viewer while held. */
export function dropVisor() { if (!held) closeVisor() }
export function closeVisor() {
  if (held) { if (held.open) held.onLeave(); return }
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
