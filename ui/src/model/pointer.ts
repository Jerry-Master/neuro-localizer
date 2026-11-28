// RFC 6901 helpers (our keys never contain '~' or '/').
export const split = (ptr: string) => ptr.split('/').slice(1)
export function getAt(obj: any, ptr: string): any {
  let cur = obj
  for (const k of split(ptr)) { if (cur == null || typeof cur !== 'object') return undefined; cur = cur[k] }
  return cur
}
export function setAt(obj: any, ptr: string, v: unknown) {
  const ks = split(ptr); let cur = obj
  ks.slice(0, -1).forEach((k) => { if (typeof cur[k] !== 'object' || cur[k] === null) cur[k] = {}; cur = cur[k] })
  cur[ks[ks.length - 1]] = v
}
export const parent = (ptr: string) => ptr.slice(0, ptr.lastIndexOf('/'))
export const last = (ptr: string) => ptr.slice(ptr.lastIndexOf('/') + 1)
/** Flattens an object into leaf pointers (arrays are leaves). */
export function flatten(obj: any, base = ''): [string, unknown][] {
  if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) return [[base, obj]]
  return Object.entries(obj).flatMap(([k, v]) => flatten(v, `${base}/${k}`))
}
