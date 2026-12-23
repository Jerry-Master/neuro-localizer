// «Afectado» and «Respetado» of the main hypothesis (UI-F-17): the regions the engine already highlights, in clinical words.
import type { Locale } from '../catalog/types'
import { fullName, type Reg } from './caption'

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

interface Group { name: string; words?: ReturnType<typeof e>; sides: Set<string>; lv: number[] }
export interface Affected { affected: string[]; spared: string[]; /** the engine only calls them candidates */ probable: boolean }

function lines(items: { atlas_id: string; from?: string; to?: string }[], reg: Reg | null, l: Locale): string[] {
  const groups = new Map<string, Group>()
  for (const r of items) {
    const seg = r.atlas_id.split('.')
    const span = seg[0] === 'sc' && !!r.from && !!r.to
    const key = seg[0] === 'sc' ? seg[span ? 2 : 3] ?? seg[1] : seg[seg.length - 1]
    const side = seg.slice(1, 3).find((x) => x === 'l' || x === 'r') ?? ''
    const lv = span ? [LEVELS.indexOf(r.from!), LEVELS.indexOf(r.to!)] : seg[0] === 'sc' ? [LEVELS.indexOf(seg[1])] : []
    const words = ['sc', 'bs', 'ctx'].includes(seg[0]) ? WORDS[key] : undefined
    // The atlas names only exist in Spanish; without a clinical name in English the line is left out rather than mixed.
    const name = words ? words[l] : l === 'es' && reg ? fullName(reg, r.atlas_id)?.replace(/ (izquierd[oa]|derech[oa])$| \(lado (izquierdo|derecho)\)$/, '') : null
    if (!name) continue
    const g = groups.get(name) ?? { name, words, sides: new Set<string>(), lv: [] }
    if (side) g.sides.add(side)
    g.lv.push(...lv.filter((x) => x >= 0)); groups.set(name, g)
  }
  // A structure listed once in the midline and again per side («cola de caballo») is one line.
  return [...groups.values()].map((g) => {
    const a = Math.min(...g.lv), b = Math.max(...g.lv)
    const lv = g.lv.length ? ` ${LEVELS[a].toUpperCase()}${b > a ? `–${LEVELS[b].toUpperCase()}` : ''}` : ''
    const [head, tail] = g.name.split(' — ')
    const s = g.sides.size > 1 ? (l === 'es' ? ', ambos lados' : ', both sides') : g.sides.size ? (l === 'es' ? `, lado ${g.sides.has('l') ? 'izquierdo' : 'derecho'}` : `, ${g.sides.has('l') ? 'left' : 'right'} side`) : ''
    return `${head}${lv}${s}${tail ? ` — ${tail}` : ''}`
  })
}

export function affectedOf(out: any, h: any, reg: Reg | null, l: Locale): Affected {
  const all = [...(out?.highlight?.regions ?? []), ...(out?.highlight?.spans ?? [])].filter((r: any) => typeof r.atlas_id === 'string' && (r.hypothesis ?? h?.id) === h?.id)
  const by = (role: string) => all.filter((r: any) => (r.role ?? 'lesion') === role)
  const lesion = by('lesion'), cand = by('candidate')
  return { affected: lines(lesion.length ? lesion : cand, reg, l), spared: lines(by('spared'), reg, l), probable: !lesion.length && cand.length > 0 }
}
