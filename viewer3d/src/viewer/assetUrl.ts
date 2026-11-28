/** Prefijo estable para assets estáticos (dev: `/`, GitHub Pages: `/neuro-localizer/`). */
export function assetUrl(path: string): string {
  const base = import.meta.env.BASE_URL
  if (!path) return base
  if (/^https?:\/\//i.test(path) || path.startsWith(base)) return path
  return `${base}${path.replace(/^\//, '')}`
}
