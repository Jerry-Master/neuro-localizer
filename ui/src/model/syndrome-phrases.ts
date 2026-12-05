import { lookupLeaf, MODALITY_LABELS } from '../catalog/catalog'
import type { Locale, Value } from '../catalog/types'
import { SIDE_SHORT, VALUE_LABELS } from '../catalog/values'
import { optionLabel } from './format'
import type { Patch } from './types'

const lowerFirst = (s: string) => (/^\p{Lu}\p{Ll}/u.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s)

const PATTERN_WHERE: Record<string, { es: string; en: string }> = {
  hemibody: { es: 'hemicuerpo', en: 'the hemibody' },
  stocking: { es: 'territorio en calcetín', en: 'a stocking distribution' },
  stocking_glove: { es: 'territorio en guante y calcetín', en: 'a glove-and-stocking distribution' },
  saddle: { es: 'territorio en silla de montar', en: 'a saddle distribution' },
  suspended: { es: 'territorio suspendido', en: 'a suspended distribution' },
  crossed: { es: 'patrón cruzado (cara y cuerpo)', en: 'a crossed face-and-body distribution' },
}
const SENSORY_ADJ: Record<string, { es: string; en: string }> = {
  hypo: { es: 'disminuida', en: 'decreased' },
  anesthesia: { es: 'ausente', en: 'absent' },
  absent: { es: 'ausente', en: 'absent' },
  hyper: { es: 'aumentada', en: 'increased' },
  normal: { es: 'normal', en: 'normal' },
}
const SIDE_LONG: Record<'L' | 'R', { es: string; en: string }> = {
  L: { es: 'izquierdo', en: 'left' },
  R: { es: 'derecho', en: 'right' },
}

function sensoryPhrase(kind: string, side: 'L' | 'R' | undefined, modalities: string[], value: string, l: Locale): string {
  const mods = modalities.map((m) => MODALITY_LABELS[m]?.[l]).filter(Boolean).map((x) => lowerFirst(x!))
  const adj = SENSORY_ADJ[value]?.[l] ?? lowerFirst(VALUE_LABELS[value]?.[l] ?? value)
  const where = PATTERN_WHERE[kind]?.[l]
  const sideW = side ? SIDE_LONG[side][l] : ''
  const sens = l === 'es' ? 'Sensibilidad' : 'Sensation'
  const head = mods.length ? `${sens} ${mods.join(l === 'es' ? ' y ' : ' and ')}` : sens
  if (l === 'es') return where ? `${head} ${adj} en ${where}${sideW ? ` ${sideW}` : ''}` : `${head} ${adj}`
  return where ? `${head} ${adj} in ${sideW ? `${sideW} ` : ''}${where}` : `${head} ${adj}`
}

const NAMED_VALUE = new Set(['miotic', 'mydriatic'])

function leafPhrase(ptr: string, v: Value, l: Locale): string {
  const hit = lookupLeaf(ptr)
  if (!hit) return ''
  const fl = hit.ref.field
  const side = hit.side ? ` ${SIDE_SHORT[hit.side][l]}` : ''
  if (fl.control === 'mrc') {
    const muscle = lowerFirst(fl.label[l])
    return (l === 'es' ? `Fuerza ${v}/5 en ${muscle}` : `Strength ${v}/5 in ${muscle}`) + side
  }
  if (v === 'L' || v === 'R') return `${fl.label[l]} ${SIDE_SHORT[v][l]}`
  if (v === 'present') return fl.label[l] + side
  if (typeof v === 'string' && NAMED_VALUE.has(v)) return (VALUE_LABELS[v]?.[l] ?? optionLabel(fl, v, l)) + side
  if (Array.isArray(v)) return `${fl.label[l]} ${v.map((x) => optionLabel(fl, x, l)).join(', ')}${side}`.trim()
  const val = optionLabel(fl, v, l)
  return `${fl.label[l]} ${lowerFirst(val)}${side}`.trim()
}

/** Clinical phrases for the patches a pattern will propose. Sensory pattern fields (side, modality, value) become one sentence. */
export function syndromePhrases(patches: Patch[], l: Locale): string[] {
  const used = new Set<string>()
  const grouped = new Map<string, { side?: 'L' | 'R'; value?: string; modalities?: string[] }>()
  for (const p of patches) {
    const m = p.ptr.match(/^\/sensory\/patterns\/([^/]+)\/(side|value|modalities)$/)
    if (!m) continue
    used.add(p.ptr)
    const rec = grouped.get(m[1]) ?? {}
    if (m[2] === 'side' && (p.v === 'L' || p.v === 'R')) rec.side = p.v
    if (m[2] === 'value') rec.value = String(p.v)
    if (m[2] === 'modalities') rec.modalities = Array.isArray(p.v) ? p.v.map(String) : [String(p.v)]
    grouped.set(m[1], rec)
  }
  const out: string[] = []
  for (const [kind, rec] of grouped) out.push(sensoryPhrase(kind, rec.side, rec.modalities ?? [], rec.value ?? 'hypo', l))
  // Ipsilateral facial pain/temp (V1–V3) → one phrase. Ipsilateral dorsal-column regions → one phrase.
  const face: { side?: 'L' | 'R'; value?: string } = {}
  const dorsal: { side?: 'L' | 'R'; mods: Set<string> } = { mods: new Set() }
  for (const p of patches) {
    const faceM = p.ptr.match(/^\/cranial_nerves\/V\/sensation\/pain_temp\/V[123]\/(L|R)$/)
    if (faceM) { used.add(p.ptr); face.side = faceM[1] as 'L' | 'R'; face.value = String(p.v); continue }
    const col = p.ptr.match(/^\/sensory\/regions\/(vibration|proprioception)\/[^/]+\/(L|R)$/)
    if (col) { used.add(p.ptr); dorsal.side = col[2] as 'L' | 'R'; dorsal.mods.add(col[1]); }
  }
  if (face.side) {
    const adj = SENSORY_ADJ[face.value ?? 'hypo']?.[l] ?? (l === 'es' ? 'disminuida' : 'decreased')
    const sd = SIDE_SHORT[face.side][l]
    out.push(l === 'es' ? `Sensibilidad termoalgésica facial ${adj} ${sd}` : `Facial pain and temperature ${adj} ${sd}`)
  }
  if (dorsal.side && dorsal.mods.size) {
    const sd = SIDE_LONG[dorsal.side][l]
    out.push(l === 'es' ? `Vibración y propiocepción disminuidas en la pierna ${sd}` : `Decreased vibration and proprioception in the ${sd} leg`)
  }
  for (const p of patches) {
    if (used.has(p.ptr)) continue
    const s = leafPhrase(p.ptr, p.v, l)
    if (s) out.push(s)
  }
  return out
}
