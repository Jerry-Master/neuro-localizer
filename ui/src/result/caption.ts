// Caption for the main localization shown over the 3D viewer: full anatomical name with the side spelled out
// («Corteza motora primaria izquierda») and «y N más» when the highlight covers more structures.
// The viewer's own anchored label uses short names («C. motora izq. +4»); it is hidden by CSS in this app.
import type { Locale } from '../catalog/types'
import { tr, trn } from '../i18n/strings'

type CompactRow = [string | null, string, string[]?]
type ObjRow = { id?: string; parent?: string | null; name_es: string }
export type Reg = { regions: Record<string, CompactRow> | ObjRow[] | Record<string, ObjRow> }

// Grammatical gender of the head noun, by dictionary (never by word ending) — medical-review §2.3.
const FEM = new Set(['Corteza', 'Raíz', 'Médula', 'Hemimédula', 'Protuberancia', 'Arteria', 'Cápsula', 'Asta', 'Oliva', 'Ínsula', 'Radiación', 'Decusación', 'Sustancia', 'Formación', 'Comisura', 'Amígdala', 'Columna', 'Corona', 'Cola', 'Porción', 'Área', 'Vía'])
const MASC = new Set(['Núcleo', 'Nervio', 'Bulbo', 'Mesencéfalo', 'Tálamo', 'Tracto', 'Fascículo', 'Lemnisco', 'Pedúnculo', 'Plexo', 'Ganglio', 'Hemisferio', 'Lóbulo', 'Giro', 'Cuerpo', 'Tronco', 'Cerebelo', 'Putamen', 'Globo', 'Hipocampo', 'Colículo', 'Surco', 'Segmento', 'Cono', 'Istmo', 'Polo', 'Quiasma', 'Caudado', 'Subtálamo', 'Cúneo', 'Precúneo', 'Tectum'])

function sideOf(id: string): 'L' | 'R' | null {
  const seg = id.split('.').slice(1, 3)
  return seg.includes('l') ? 'L' : seg.includes('r') ? 'R' : null
}
function adjective(side: 'L' | 'R', gender: 'm' | 'f') {
  return (side === 'L' ? 'izquierd' : 'derech') + (gender === 'm' ? 'o' : 'a')
}

function lookup(reg: Reg, id: string): { parent: string | null; name: string } | null {
  const regions = reg.regions as any
  if (Array.isArray(regions)) {
    const row = regions.find((r: any) => r.id === id)
    return row?.name_es ? { parent: row.parent ?? null, name: row.name_es } : null
  }
  const row = regions[id]
  if (!row) return null
  if (Array.isArray(row) && row[1]) return { parent: row[0] ?? null, name: row[1] }
  if (row.name_es) return { parent: row.parent ?? null, name: row.name_es }
  return null
}

/** Clean full name of a region: no explanatory parentheses, no «izq./der.», side as a full word. */
export function fullName(reg: Reg, id: string): string | null {
  let cur: string | null = id
  let name: string | null = null
  for (let i = 0; cur && i < 12; i++) {
    const row = lookup(reg, cur)
    if (row?.name) { name = row.name; break }
    cur = row?.parent ?? (cur.includes('.') ? cur.slice(0, cur.lastIndexOf('.')) : null)
  }
  if (!name) return null
  const side = sideOf(id)
  const n = name.replace(/\s*\([^)]*\)/g, '').replace(/^N\. /, 'Nervio ').replace(/\s+(izq|der)\.\s*$/, '').replace(/\s{2,}/g, ' ').trim()
  if (!side) return n
  const head = n.split(' ')[0]
  if (FEM.has(head)) return `${n} ${adjective(side, 'f')}`
  if (MASC.has(head)) return `${n} ${adjective(side, 'm')}`
  return `${n} (${side === 'L' ? 'lado izquierdo' : 'lado derecho'})`
}

export interface Caption { name: string; more: number }
export function lesionCaption(payload: { regions: { atlas_id: string; role?: string; label?: string }[]; spans?: { atlas_id: string; role?: string; label?: string; from?: string; to?: string }[] } | null, reg: Reg | null): Caption | null {
  if (!payload) return null
  const lesion = (payload.regions ?? []).filter((r) => (r.role ?? 'lesion') === 'lesion')
  const names: string[] = []
  for (const r of lesion) {
    const n = (r.label && r.label.trim()) || (reg ? fullName(reg, r.atlas_id) : null)
    if (n && !names.includes(n)) names.push(n)
  }
  return names.length ? { name: names[0], more: names.length - 1 } : null
}
export const captionMore = (more: number, l: Locale) => (more > 0 ? trn('viewer.more', more, l) : '')
export const captionTitle = (l: Locale) => tr('viewer.caption', l)
