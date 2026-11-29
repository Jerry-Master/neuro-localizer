/** Prefijo estable para assets estáticos (`./` relativo: vale en https://neurospot.es/ y en /neuro-localizer/ de GitHub Pages; BASE_PATH lo cambia). */
export function assetUrl(path: string): string {
  const base = import.meta.env.BASE_URL
  if (!path) return base
  if (/^https?:\/\//i.test(path) || path.startsWith(base)) return path
  return `${base}${path.replace(/^\//, '')}`
}
