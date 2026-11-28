// Minimal hash router: the only extra route is #/visor (the 3D viewer, full screen). Back button = close.
// Kept apart from App.tsx on purpose; the viewer overlay (components/Viewer.tsx) is the only consumer.
import { useSyncExternalStore } from 'react'

export type Route = 'main' | 'visor'
const VISOR = '#/visor'
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((f) => f())
let pushed = false   // true when the app itself pushed the #/visor entry (so closing can go back)

const read = (): Route => (typeof location !== 'undefined' && location.hash === VISOR ? 'visor' : 'main')
const clean = () => history.replaceState(history.state, '', location.pathname + location.search)

if (typeof window !== 'undefined') {
  // The case is not persisted: a reload on #/visor would have nothing to show, so start from the normal view.
  if (location.hash === VISOR) clean()
  window.addEventListener('hashchange', () => { if (read() !== 'visor') pushed = false; notify() })
  window.addEventListener('popstate', notify)
}

export function useHashRoute(): Route {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => { listeners.delete(cb) } }, read, () => 'main' as Route)
}
export function openVisor() { if (read() === 'visor') return; pushed = true; location.hash = '/visor' }
export function closeVisor() {
  if (read() !== 'visor') return
  if (pushed) { pushed = false; history.back() } else { clean(); notify() }
}
