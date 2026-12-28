// Rule for strength (MRC grades by muscle, limb or side).
import { LOWER_DEFAULT, MRC, UPPER_DEFAULT } from '../../catalog/catalog'
import { t } from '../../catalog/values'
import { negatedBefore } from '../negation'
import { MUSCLE_LEX, sideTxt, meanings, type Rule } from './shared'

const RANGE_STRENGTH = /\b([0-5])\s*-\s*([0-5])\b(?!\s*\/)|\b[0-5]\/5\s*-\s*[0-5]\/5\b/
function mrcGrade(low: string): { v?: string; bad?: string } | undefined {
  const m = low.match(/\b([0-5])\s*([+-])?\s*\/\s*5\b/) ?? low.match(/\bm([0-5])([+-])?(?![a-z0-9])/) ??
    low.match(/\b(?:fuerza|fza|balance muscular|bm|fm|mrc|strength|power)\s*(?:de\s*|:\s*)?([0-5])\s*([+-])?(?!\s*\/\s*4)(?![0-9])/)
  if (!m) return undefined
  const v = m[1] + (m[2] ?? '')
  return (MRC as readonly string[]).includes(v) ? { v } : { bad: v }
}
export const strength: Rule = (s, si, o) => {
  const low = s.low
  const topic = /\b(fuerza|fza|balance muscular|mrc|strength|power|bm|fm)\b|\b[0-5][+-]?\/5\b|\bm[0-5][+-]?\b/.test(low)
  const plegia = /\b(hemi|para|tetra|cuadri|mono)?(plejia|pleji\w*|plegia)\b/.test(low)
  const paresis = /\b(hemi|para|tetra|cuadri|mono)?(paresia|paresis)\b|\bhmp\b|\bfaciobraquiocrural\b/.test(low)
  if (!topic && !plegia && !paresis) return false
  if ((plegia || paresis) && negatedBefore(low, /\b\w*(plejia|plegia|paresia|paresis)\b/)) { o.ask(s.raw, t('Paresia negada: no se registra ningún grado automáticamente', 'Weakness denied: no grade is recorded automatically'), []); return true }
  if (RANGE_STRENGTH.test(low) && topic) { o.ask(s.raw, t('Fuerza expresada como rango: indica el grado en el formulario', 'Strength given as a range: record the grade in the form'), []); return true }
  const g = mrcGrade(low)
  const muscles = MUSCLE_LEX.filter(([re]) => re.test(low)).map(([, id]) => id)
  // biceps/triceps inside "triceps sural" is not the arm muscle
  const ms = [...new Set(muscles)].filter((id) => !(id === 'elbow_extension' && /triceps sural/.test(low)))
  if (si.ambiguousMII) { o.ask(s.raw, t('«MII»: ¿miembro inferior izquierdo o ambos miembros inferiores?', '“MII”: left lower limb or both lower limbs?'), [], meanings('MII')); return true }
  if (g?.bad) { o.ask(s.raw, t(`Grado de fuerza «${g.bad}» no válido: revísalo`, `Strength grade “${g.bad}” is not valid: please check`), []); return true }
  const limbIds = si.limb === 'upper' ? UPPER_DEFAULT : si.limb === 'lower' ? LOWER_DEFAULT : undefined
  if (plegia && !g) {
    if (limbIds && si.sides) {
      o.ask(s.raw, t('Plejía: ¿registrar fuerza 0/5 en los grupos visibles del miembro?', 'Plegia: record strength 0/5 for the visible muscle groups of the limb?'),
        [{ label: t(`Fuerza 0/5 en ${si.limb === 'upper' ? 'miembro superior' : 'miembro inferior'} (${sideTxt(si.sides).es})`, `Strength 0/5 in ${si.limb} limb (${sideTxt(si.sides).en})`), patch: si.sides.flatMap((sd) => limbIds.map((id) => ({ ptr: `/motor/groups/${id}/${sd}`, v: '0' }))) }])
    } else o.ask(s.raw, t('Plejía: indica los grupos musculares en el formulario (fuerza 0/5)', 'Plegia: record the muscle groups in the form (strength 0/5)'), [], meanings('Paresia / plejía'))
    return true
  }
  if (!g) {
    if (paresis) {
      const side = si.sides ? ` (${sideTxt(si.sides).es})` : ''
      o.ask(s.raw, t(`Paresia${side}: indica los grupos y el grado de fuerza (0–5) en el formulario`, `Weakness${si.sides ? ` (${sideTxt(si.sides).en})` : ''}: record the groups and strength grade (0–5) in the form`), [], meanings('HMP') ?? meanings('Paresia / plejía'))
      return true
    }
    if (/\b(conservad|normal|5\/5)/.test(low) && (limbIds || /\bglobal|4 (extremidades|miembros)|cuatro miembros\b/.test(low))) {
      const ids = limbIds ?? [...UPPER_DEFAULT, ...LOWER_DEFAULT]
      const sides = si.sides ?? ['R', 'L']
      o.ask(s.raw, t('Fuerza normal: ¿registrar fuerza 5/5 en los grupos visibles?', 'Normal strength: record strength 5/5 for the visible groups?'),
        [{ label: t('Fuerza 5/5 en los grupos visibles', 'Strength 5/5 for the visible groups'), patch: sides.flatMap((sd) => ids.map((id) => ({ ptr: `/motor/groups/${id}/${sd}`, v: '5' }))) }])
      return true
    }
    return false
  }
  const v = g.v!
  // «2/5 con inversión normal, eversión débil»: a muscle with its own word does not take the grade; a weak one without grade is left unread.
  const own = (id: string, word: RegExp) => MUSCLE_LEX.some(([re, m]) => m === id && new RegExp(`(?:${re.source})[^,;/0-9]{0,12}?${word.source}`).test(low))
  const normal = ms.filter((id) => own(id, /\b(?:normal|conservad[oa]s?)\b/)), vague = ms.filter((id) => !normal.includes(id) && own(id, /\b(?:debil(?:es)?|disminuid[oa]s?)\b/))
  if (normal.length + vague.length && ms.length) {
    const graded = ms.filter((id) => !normal.includes(id) && !vague.includes(id))
    if (normal.length) o.sided((sd) => normal.map((id) => ({ ptr: `/motor/groups/${id}/${sd}`, v: '5' })), si, s.raw, t('Fuerza normal', 'Normal strength'))
    if (graded.length) o.sided((sd) => graded.map((id) => ({ ptr: `/motor/groups/${id}/${sd}`, v })), si, s.raw, t(`Fuerza ${v}`, `Strength ${v}`))
    if (vague.length) o.ask(s.raw, t('Debilidad sin grado: indica la fuerza (0–5) en el formulario', 'Weakness without a grade: record the strength (0–5) in the form'), [])
    return true
  }
  if (ms.length) {
    o.sided((sd) => ms.map((id) => ({ ptr: `/motor/groups/${id}/${sd}`, v })), si, s.raw, t(`Fuerza ${v}`, `Strength ${v}`))
    return true
  }
  if (limbIds) {
    const sides = si.sides ?? ['R', 'L']
    o.ask(s.raw, t(`Fuerza ${v} en el miembro: ¿en qué grupos? (no se reparte sola)`, `Strength ${v} in the limb: which groups? (never spread automatically)`),
      [{ label: t(`Fuerza ${v}/5 en los grupos visibles del ${si.limb === 'upper' ? 'miembro superior' : 'miembro inferior'} (${sideTxt(sides).es})`, `Strength ${v}/5 for the visible ${si.limb} limb groups (${sideTxt(sides).en})`), patch: sides.flatMap((sd) => limbIds.map((id) => ({ ptr: `/motor/groups/${id}/${sd}`, v }))) }])
    return true
  }
  o.ask(s.raw, t(`Fuerza ${v}: falta el grupo muscular`, `Strength ${v}: muscle group missing`), [])
  return true
}
