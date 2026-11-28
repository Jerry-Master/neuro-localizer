// Side helpers (docs/medical-review.md §2.2–2.3). The contract sends the enum side ∈ {L, R, bilateral, midline};
// the UI never paints the code. In sentences: full word with agreement; abbreviations only in chips and 3D labels.
import type { Locale } from '../catalog/types'

export type SideEnum = 'L' | 'R' | 'bilateral' | 'midline'
export type Gender = 'm' | 'f'
const isSide = (s: unknown): s is SideEnum => s === 'L' || s === 'R' || s === 'bilateral' || s === 'midline'
const unknownSide = (s: unknown) => { if (import.meta.env?.DEV) console.debug('[NeuroUI] lado desconocido', s) }

/** adj(side, g): izquierdo / izquierda · derecho / derecha · bilateral. midline has no adjective → ''. */
export function adj(side: unknown, g: Gender, l: Locale, plural = false): string {
  if (!isSide(side)) { unknownSide(side); return '' }
  if (l === 'en') return side === 'L' ? 'left' : side === 'R' ? 'right' : side === 'bilateral' ? 'bilateral' : ''
  if (side === 'bilateral') return plural ? 'bilaterales' : 'bilateral'
  if (side === 'midline') return ''
  const base = side === 'L' ? 'izquierd' : 'derech'
  return base + (g === 'm' ? 'o' : 'a') + (plural ? 's' : '')
}
/** lado(side): «lado izquierdo» · «ambos lados» · «línea media» (genderless, safe inside any sentence). */
export function lado(side: unknown, l: Locale): string {
  if (!isSide(side)) { unknownSide(side); return '' }
  if (l === 'en') return side === 'L' ? 'left side' : side === 'R' ? 'right side' : side === 'bilateral' ? 'both sides' : 'midline'
  return side === 'L' ? 'lado izquierdo' : side === 'R' ? 'lado derecho' : side === 'bilateral' ? 'ambos lados' : 'línea media'
}
/** hacia(side): «hacia la izquierda» (sentences). Chips use «Hacia I» / «Hacia D» from the catalog. */
export function hacia(side: unknown, l: Locale): string {
  if (side === 'L') return l === 'es' ? 'hacia la izquierda' : 'to the left'
  if (side === 'R') return l === 'es' ? 'hacia la derecha' : 'to the right'
  if (side === 'midline') return l === 'es' ? 'hacia la línea media' : 'towards the midline'
  unknownSide(side); return ''
}
/** Ipsilateral / contralateral, computed in the UI from the finding side and the lesion side. */
export function relation(side: unknown, lesionSide: unknown): 'ipsi' | 'contra' | null {
  if ((side !== 'L' && side !== 'R') || (lesionSide !== 'L' && lesionSide !== 'R')) return null
  return side === lesionSide ? 'ipsi' : 'contra'
}
