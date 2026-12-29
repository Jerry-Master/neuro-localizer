// «Afectado» and «Respetado» of the main hypothesis (UI-F-17): the regions the engine already highlights, in clinical words.
import type { Locale } from '../catalog/types'
import { fullName, type Reg } from './caption'
import { expandSpan, viewerPayload } from './highlight'
import { headlineAlternatives, isTied } from './present'

const e = (es: string, en: string) => ({ es, en })
/** Structure → name and what it carries. The rest keep the name of the atlas. */
const WORDS: Record<string, ReturnType<typeof e>> = {
  lateral_corticospinal: e('Vía corticoespinal lateral — fuerza', 'Lateral corticospinal tract — strength'),
  corticospinal_tract: e('Vía corticoespinal — fuerza', 'Corticospinal tract — strength'),
  lateral_spinothalamic: e('Vía espinotalámica — dolor y temperatura', 'Spinothalamic tract — pain and temperature'),
  spinothalamic_tract: e('Vía espinotalámica — dolor y temperatura', 'Spinothalamic tract — pain and temperature'),
  fasciculus_gracilis: e('Fascículo grácil — vibración y posición de la pierna', 'Fasciculus gracilis — vibration and position, leg'),
  fasciculus_cuneatus: e('Fascículo cuneiforme — vibración y posición del brazo', 'Fasciculus cuneatus — vibration and position, arm'),
  medial_lemniscus: e('Lemnisco medial — vibración y posición', 'Medial lemniscus — vibration and position'),
  ventral_horn: e('Asta anterior — segunda motoneurona', 'Ventral horn — lower motor neuron'),
  dorsal_horn: e('Asta posterior — entrada sensitiva', 'Dorsal horn — sensory entry'),
  anterior_white_commissure: e('Comisura blanca anterior — cruce de dolor y temperatura', 'Anterior white commissure — crossing of pain and temperature'),
  descending_sympathetic: e('Vía simpática descendente — pupila y párpado', 'Descending sympathetic tract — pupil and eyelid'),
  onuf: e('Núcleo de Onuf — esfínteres', "Onuf's nucleus — sphincters"),
  sacral_parasympathetic: e('Parasimpático sacro — vejiga y recto', 'Sacral parasympathetic — bladder and rectum'),
  hemicord: e('Hemimédula', 'Hemicord'),
  precentral: e('Corteza motora primaria — fuerza', 'Primary motor cortex — strength'), paracentral: e('Lóbulo paracentral — pierna', 'Paracentral lobule — leg'),
  parsopercularis: e('Giro frontal inferior, porción opercular', 'Inferior frontal gyrus, pars opercularis'), parstriangularis: e('Giro frontal inferior, porción triangular', 'Inferior frontal gyrus, pars triangularis'),
  caudalmiddlefrontal: e('Giro frontal medio, parte caudal', 'Middle frontal gyrus, caudal part'), superiorfrontal: e('Giro frontal superior', 'Superior frontal gyrus'),
  grp_fef: e('Campo ocular frontal — mirada', 'Frontal eye field — gaze'), grp_broca: e('Área de Broca — lenguaje', "Broca's area — language"), grp_wernicke: e('Área de Wernicke — lenguaje', "Wernicke's area — language"),
  inferiorparietal: e('Lóbulo parietal inferior', 'Inferior parietal lobule'), supramarginal: e('Giro supramarginal', 'Supramarginal gyrus'),
  pericalcarine: e('Corteza pericalcarina — visión', 'Pericalcarine cortex — vision'), lingual: e('Giro lingual', 'Lingual gyrus'), cuneus: e('Cúneo', 'Cuneus'),
  cord: e('Toda la sección medular', 'Whole cord section'),
}
const LEVELS = [...Array.from({ length: 8 }, (_, i) => `c${i + 1}`), ...Array.from({ length: 12 }, (_, i) => `t${i + 1}`), ...Array.from({ length: 5 }, (_, i) => `l${i + 1}`), ...Array.from({ length: 5 }, (_, i) => `s${i + 1}`)]

/** Atlas name in English, without the side (it goes at the end of the line) nor explanations in brackets. */
function englishName(reg: Reg, id: string): string | null {
  const rows = reg.regions as unknown as { id: string; parent?: string | null; name_en?: string }[]
  if (!Array.isArray(rows)) return null
  const row = rows.find((r) => r.id === id)
  const tract = Object.values((reg.patterns ?? {}) as Record<string, { tracts?: { key: string; name_en?: string }[] }>).flatMap((p) => p.tracts ?? []).find((t) => id.startsWith('sc.') && id.endsWith(`.${t.key}`))
  const n = (row?.name_en ?? tract?.name_en)?.replace(/\s*\([^)]*\)/g, '').replace(/^(left|right) /i, '').replace(/,? (left|right)$/i, '').replace(/_/g, ' ').trim()
  return n ? n.charAt(0).toUpperCase() + n.slice(1) : null
}

interface Group { name: string; words?: ReturnType<typeof e>; sides: Set<string>; lv: number[] }
export interface Affected { affected: string[]; spared: string[]; /** the engine only calls them candidates */ probable: boolean }

function lines(items: { atlas_id: string; from?: string; to?: string }[], reg: Reg | null, l: Locale): string[] {
  const groups = new Map<string, Group>()
  for (const item of items) {
    const ids = item.from && item.to ? expandSpan(item) : [item.atlas_id]
    if (!ids.length) continue
    const r = { atlas_id: ids[0] }
    const seg = r.atlas_id.split('.')
    const key = seg[0] === 'sc' ? seg[3] ?? seg[1] : seg[seg.length - 1]
    const side = seg.slice(1, 3).find((x) => x === 'l' || x === 'r') ?? ''
    const lv = seg[0] === 'sc' ? ids.map(id => LEVELS.indexOf(id.split('.')[1])) : []
    const words = ['sc', 'bs', 'ctx'].includes(seg[0]) ? WORDS[key] : undefined
    const name = words ? words[l] : !reg ? null : l === 'en' ? englishName(reg, r.atlas_id) : fullName(reg, r.atlas_id)?.replace(/ (izquierd[oa]|derech[oa])$| \(lado (izquierdo|derecho)\)$/, '')
    if (!name) continue
    const g = groups.get(name) ?? { name, words, sides: new Set<string>(), lv: [] }
    if (side) g.sides.add(side)
    g.lv.push(...lv.filter((x) => x >= 0)); groups.set(name, g)
  }
  // A structure listed once in the midline and again per side («cola de caballo») is one line.
  return [...groups.values()].map((g) => {
    const runs: number[][] = []
    for (const i of [...new Set(g.lv)].sort((a, b) => a - b)) {
      const last = runs[runs.length - 1]
      if (last && last[1] + 1 === i) last[1] = i
      else runs.push([i, i])
    }
    const lv = runs.length ? ' ' + runs.map(([a, b]) => a === b ? LEVELS[a] : `${LEVELS[a]}–${LEVELS[b]}`).join(', ').toUpperCase() : ''
    const [head, tail] = g.name.split(' — ')
    const s = g.sides.size > 1 ? (l === 'es' ? ', ambos lados' : ', both sides') : g.sides.size ? (l === 'es' ? `, lado ${g.sides.has('l') ? 'izquierdo' : 'derecho'}` : `, ${g.sides.has('l') ? 'left' : 'right'} side`) : ''
    return `${head}${lv}${s}${tail ? ` — ${tail}` : ''}`
  })
}

const at = (o: any, ptr: string): any => ptr.split('/').slice(1).reduce((x, k) => x?.[k], o)
const OK = new Set(['normal', '5', 'none'])
/** «Respetado» is a claim about the patient: it needs its function examined and normal. A structure the rule merely expects to be
 *  spared, with nothing examined that shows it, is not listed. */
function provenSpared(id: string, exam: any): boolean {
  const key = id.split('.').pop()!, side = id.split('.').slice(1, 3).find((x) => x === 'l' || x === 'r')
  const S = side === 'l' ? 'L' : 'R', O = side === 'l' ? 'R' : 'L'
  const o = exam?.sensory?.overall ?? {}
  const all = (xs: unknown[]) => xs.length > 0 && xs.every((v) => OK.has(String(v)))
  const muscles = (s: string, only?: string[]) => (only ?? Object.keys(exam?.motor?.groups ?? {})).map((m) => at(exam, `/motor/groups/${m}/${s}`)).filter((v) => only || v !== undefined)
  switch (key) {
    case 'fasciculus_gracilis': case 'fasciculus_cuneatus': case 'medial_lemniscus': return all([o.vibration, o.proprioception].filter((v) => v !== undefined))
    case 'lateral_spinothalamic': case 'spinothalamic_tract': return all([o.pain_temp])
    case 'vpl': return all([o.pain_temp, o.light_touch]) && all([o.vibration, o.proprioception].filter((v) => v !== undefined).concat('normal'))
    // brainstem and above: the opposite half of the body
    case 'corticospinal_tract': { const m = muscles(O); const pl = at(exam, `/reflexes/plantar/${O}`); return m.length >= 3 && all(m) && (pl?.response ?? pl) !== 'extensor' }
    case 'tibial': return all(muscles(S, ['ankle_inversion', 'ankle_plantarflexion']))
    case 'superficial_peroneal': return all(muscles(S, ['ankle_eversion']))
    case 'anterior_interosseous': return all(muscles(S, ['thumb_flexion', 'finger_flexion_median']))
    case 'long_thoracic': return all(muscles(S, ['scapular_protraction']))
    case 'descending_sympathetic': return all([at(exam, `/cranial_nerves/pupils/size/${S}`), at(exam, `/cranial_nerves/eyelids/ptosis/${S}`)])
    default: return false
  }
}

/** What the viewer may paint: a structure is «spared» only when this exam proves it (the conus next to a cauda equina lesion is not). */
export const shownPayload = (out: any, exam: any): ReturnType<typeof viewerPayload> => {
  const p = viewerPayload(out)
  const ok = (r: any) => r.role !== 'spared' || provenSpared(r.atlas_id, exam)
  return p && { ...p, regions: (p.regions ?? []).filter(ok), ...(p.spans ? { spans: p.spans.filter(ok) } : {}) }
}

/** Same highlight the viewer paints (viewerPayload), so the lists and the 3D never disagree. A tie lists every alternative as «probable». */
export function affectedOf(out: any, h: any, exam: any, reg: Reg | null, l: Locale): Affected {
  const alts = out?.summary?.most_likely ? [] : headlineAlternatives(out)
  const tied = alts.length >= 2 ? (out?.hypotheses ?? []).filter((x: any) => isTied(x, alts)).map((x: any) => x.id) : []
  const ids = new Set<string>([h?.id, ...tied]), tie = ids.size > 1
  const all = [...(viewerPayload(out)?.regions ?? []), ...(viewerPayload(out)?.spans ?? [])].filter((r) => ids.has(r.hypothesis ?? h?.id))
  const by = (role: string) => all.filter((r) => (r.role ?? 'lesion') === role)
  const lesion = by('lesion'), cand = by('candidate')
  const hit = new Set([...lesion, ...cand].map((r) => r.atlas_id))
  return { affected: lines(lesion.length ? lesion : cand, reg, l), spared: tie ? [] : lines(by('spared').filter((r) => !hit.has(r.atlas_id) && provenSpared(r.atlas_id, exam)), reg, l), probable: tie || (!lesion.length && cand.length > 0) }
}
