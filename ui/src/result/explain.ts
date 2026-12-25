// Plain-language rendering of the engine's logic for clinicians (v3): derived signs, named predicates, rule condition
// trees and rule traces. Used by the per-case decision graph («Cómo se ha llegado», «¿Por qué no…?») and by the rule
// review page. Never shows pointers or identifiers: everything goes through catalog labels.
import type { Locale } from '../catalog/types'
import { pointerLabel } from '../model/format'
import { VALUE_LABELS } from '../catalog/values'

type L2 = { es: string; en: string }
const MODALITY: Record<string, L2> = { pain_temp: { es: 'termoalgésica', en: 'pain/temperature' }, vibration: { es: 'vibratoria', en: 'vibration' },
  proprioception: { es: 'posicional', en: 'position' }, light_touch: { es: 'táctil', en: 'light touch' } }
const SIGN: Record<string, L2> = {
  'SIGN.UMN_PATTERN': { es: 'debilidad con signos de primera motoneurona', en: 'weakness with upper motor neuron signs' },
  'SIGN.NO_UMN_SIGNS': { es: 'debilidad sin signos de primera motoneurona', en: 'weakness without upper motor neuron signs' },
  'SIGN.LMN_PATTERN': { es: 'debilidad con signos de segunda motoneurona', en: 'weakness with lower motor neuron signs' },
  'SIGN.NO_PYRAMIDAL_SIGNS': { es: 'sin signos piramidales', en: 'no pyramidal signs' },
  'SIGN.HEMIPARESIS_ARM_GT_LEG': { es: 'hemiparesia de predominio braquial', en: 'arm-predominant hemiparesis' },
  'SIGN.HEMIPARESIS_LEG_GT_ARM': { es: 'hemiparesia de predominio crural', en: 'leg-predominant hemiparesis' },
  'SIGN.HEMIPARESIS_EQUAL': { es: 'hemiparesia proporcionada', en: 'proportionate hemiparesis' },
  'SIGN.MONOPARESIS_LEG': { es: 'monoparesia crural', en: 'leg monoparesis' },
  'SIGN.MONOPARESIS_ARM': { es: 'monoparesia braquial', en: 'arm monoparesis' },
  'SIGN.APHASIA': { es: 'afasia', en: 'aphasia' },
  'SIGN.CONJUGATE_GAZE_DEVIATION': { es: 'desviación conjugada de la mirada', en: 'conjugate gaze deviation' },
  'SIGN.NEGLECT': { es: 'heminegligencia', en: 'hemineglect' },
  'SIGN.HORNER': { es: 'síndrome de Horner', en: 'Horner syndrome' },
  'SIGN.BULBAR_LMN_IX_X': { es: 'afectación de los pares IX y X', en: 'cranial nerve IX/X involvement' },
  'SIGN.APPENDICULAR_ATAXIA': { es: 'ataxia de los miembros', en: 'limb ataxia' },
  'SIGN.MIDLINE_ATAXIA': { es: 'ataxia axial o de la marcha', en: 'truncal or gait ataxia' },
  'SIGN.SENSORY_LEVEL': { es: 'nivel sensitivo', en: 'sensory level' },
  'SIGN.DISSOCIATED_SENSORY_LOSS': { es: 'disociación espinotalámica', en: 'spinothalamic dissociation' },
  'SIGN.DISSOCIATED_POSTERIOR_COLUMN': { es: 'afectación aislada de cordones posteriores', en: 'isolated posterior column loss' },
  'SIGN.CROSSED_SENSORY_FACE_BODY': { es: 'hipoestesia cruzada cara–cuerpo', en: 'crossed face–body sensory loss' },
  'SIGN.HEMISENSORY_FACE_BODY_SAME_SIDE': { es: 'hipoestesia de hemicara y hemicuerpo del mismo lado', en: 'same-side face and body sensory loss' },
  'SIGN.HEMICORD_SENSORY_DISSOCIATION': { es: 'disociación de hemimédula', en: 'hemicord sensory dissociation' },
  'SIGN.MULTI_NERVE_SAME_ROOT': { es: 'debilidad en varios nervios con raíz común', en: 'weakness across nerves sharing a root' },
  'SIGN.PERONEAL_MOTOR_PATTERN': { es: 'patrón motor del peroneo común', en: 'common peroneal motor pattern' },
  'SIGN.DEEP_PERONEAL_PATTERN': { es: 'patrón del peroneo profundo', en: 'deep peroneal pattern' },
  'SIGN.MEDIAN_HAND_PATTERN': { es: 'patrón del mediano en la mano', en: 'median hand pattern' },
  'SIGN.AIN_PATTERN': { es: 'patrón del interóseo anterior', en: 'anterior interosseous pattern' },
  'SIGN.ULNAR_HAND_PATTERN': { es: 'patrón cubital en la mano', en: 'ulnar hand pattern' },
  'SIGN.WRIST_DROP': { es: 'caída de la muñeca', en: 'wrist drop' },
  'SIGN.FINGER_DROP_NO_WRIST_DROP': { es: 'caída de los dedos sin caída de la muñeca', en: 'finger drop without wrist drop' },
  'SIGN.SADDLE_SENSORY_LOSS': { es: 'hipoestesia en silla de montar', en: 'saddle sensory loss' },
  'SIGN.SPHINCTER_DYSFUNCTION': { es: 'disfunción de esfínteres', en: 'sphincter dysfunction' },
  'SIGN.POLYRADICULAR_LMN': { es: 'patrón polirradicular', en: 'polyradicular pattern' },
  'SIGN.NERVE_TERRITORY_SENSORY_LOSS': { es: 'alteración sensitiva en territorio de un nervio', en: 'sensory loss in a nerve territory' },
}
export function signLabel(code: string, l: Locale): string {
  const m = code.match(/^SIGN\.(MYOTOME|DERMATOME)_(.+)$/)
  if (m) return l === 'es' ? `${m[1] === 'MYOTOME' ? 'debilidad en el miotoma' : 'alteración sensitiva en el dermatoma'} ${m[2]}` : `${m[1] === 'MYOTOME' ? 'weakness in the' : 'sensory change in the'} ${m[2]} ${m[1] === 'MYOTOME' ? 'myotome' : 'dermatome'}`
  return SIGN[code]?.[l] ?? (l === 'es' ? 'signo clínico' : 'clinical sign')
}

const sideTxt = (s: unknown, l: Locale, rel: 'S' | 'O' = 'S', fem = false) => {
  if (s === 'L' || s === 'R') return l === 'es' ? (s === 'L' ? (fem ? 'izquierda' : 'izquierdo') : fem ? 'derecha' : 'derecho') : s === 'L' ? 'left' : 'right'
  if (s === 'S' || s === undefined) return l === 'es' ? (rel === 'S' ? 'del lado estudiado' : 'del lado opuesto') : rel === 'S' ? 'on the side studied' : 'on the opposite side'
  if (s === 'O') return l === 'es' ? 'del lado opuesto' : 'on the opposite side'
  return ''
}
const limbTxt = (x: unknown, l: Locale) => (x === 'arm' ? (l === 'es' ? 'el brazo' : 'the arm') : x === 'leg' ? (l === 'es' ? 'la pierna' : 'the leg') : l === 'es' ? 'algún miembro' : 'a limb')
const muscleLabel = (g: string, l: Locale) => pointerLabel(`/motor/groups/${g}/L`, l).replace(/\s+(I|izquierdo|izquierda|left|L)$/i, '') || g
const listOf = (xs: string[], l: Locale) => xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} ${l === 'es' ? 'o' : 'or'} ${xs[xs.length - 1]}`
/** Pointer glob (with {S}/{O}/*) → clinical words. */
export function globLabel(g: string, l: Locale, side?: 'L' | 'R'): string {
  const S = side ?? 'L'; const O = S === 'L' ? 'R' : 'L'
  const p = g.replaceAll('{S}', S).replaceAll('{O}', O)
  let base = pointerLabel(p.replace(/\/\*\*.*$/, '').replace(/\/\*(?=\/|$).*$/, ''), l)
  const generic = !side && (g.includes('{S}') || g.includes('{O}'))
  if (generic) base = base.replace(/\s+(I|D|izquierdo|derecho|izquierda|derecha|left|right|L|R)$/i, '')   // the side is a variable here
  const withSide = !generic ? '' : g.includes('{S}') ? ` (${sideTxt('S', l)})` : ` (${sideTxt('O', l, 'O')})`
  return (base || (l === 'es' ? 'exploración' : 'examination')) + withSide
}

/** Named predicate (predicates.ts) → plain words. */
export function predicateText(fn: string, a: Record<string, any>, l: Locale): string {
  const es = l === 'es'
  switch (fn) {
    case 'weakIn': {
      const g = (a.groups as string[] | undefined)?.map((x) => muscleLabel(x, l))
      const what = g ? listOf(g, l) : limbTxt(a.limb, l)
      const n = a.min ? (es ? ` (al menos ${a.min} grupos)` : ` (at least ${a.min} groups)`) : ''
      const def = a.definite === false ? (es ? ', aunque sea leve' : ', even mild') : ''
      return es ? `debilidad en ${what} ${sideTxt(a.side, l, 'S', !g && a.limb === 'leg')}${n}${def}` : `weakness in ${what} ${sideTxt(a.side, l)}${n}${def}`
    }
    case 'level': return es ? `nivel sensitivo${a.modalities ? ` (${a.modalities.map((m: string) => MODALITY[m]?.es ?? m).join(', ')})` : ''}${a.side ? ` ${sideTxt(a.side, l, a.side)}` : ''}` : `sensory level${a.side ? ` ${sideTxt(a.side, l, a.side)}` : ''}`
    case 'anyVal': return es ? `alguno alterado: ${listOf((a.pointers ?? []).map((p: string) => globLabel(p, l)), l)}` : `any abnormal: ${listOf((a.pointers ?? []).map((p: string) => globLabel(p, l)), l)}`
    case 'abn': return es ? `algún hallazgo alterado en: ${listOf([...new Set((a.items ?? []).map((i: any) => globLabel(i.g, l)))] as string[], l)}` : `any abnormal finding in: ${listOf([...new Set((a.items ?? []).map((i: any) => globLabel(i.g, l)))] as string[], l)}`
    case 'dtrIs': { const r = a.reflexes ?? [a.reflex]; const is = a.is === 'reduced' ? (es ? 'disminuido o abolido' : 'reduced or absent') : a.is === 'increased' ? (es ? 'exaltado' : 'brisk') : (es ? 'normal' : 'normal')
      return es ? `reflejo ${listOf(r.map((x: string) => pointerLabel(`/reflexes/deep_tendon/${x}/L`, l).replace(/\s+(I|izquierdo)$/, '')), l)} ${is}${a.side ? ` (${sideTxt(a.side, l, 'S')})` : ''}` : `${listOf(r, l)} reflex ${is}` }
    case 'saddle': return es ? 'hipoestesia en silla de montar' : 'saddle sensory loss'
    case 'sphincter': return es ? 'disfunción de esfínteres o reflejos sacros abolidos' : 'sphincter dysfunction or absent sacral reflexes'
    case 'hemibodyDc': return es ? `pérdida de vibración o posición en el hemicuerpo ${a.side === 'O' ? 'contrario' : 'del mismo lado'}, sin la cara` : `vibration or position loss of the ${a.side === 'O' ? 'opposite' : 'same'} half of the body, sparing the face`
    case 'dermatomesOnly': return es ? 'solo hay dermatomas de raíz alterados en los dos pies' : 'only root dermatomes are abnormal in both feet'
    case 'polyradicular': return es ? 'debilidad de segunda motoneurona en miotomas no contiguos' : 'LMN weakness in non-contiguous myotomes'
    case 'moreAffected': return es ? 'este lado está más afectado que el otro' : 'this side is more affected'
    case 'mainRootWeak': return es ? 'debilidad en un músculo cuya raíz principal es esta' : 'weakness in a muscle whose main root is this one'
    case 'rootListedWeak': return es ? 'debilidad en músculos de esta raíz' : 'weakness in muscles of this root'
    case 'multiNerveThisRoot': return es ? 'debilidad en músculos de nervios distintos que comparten esta raíz' : 'weakness in muscles of different nerves sharing this root'
    case 'mainRootSpared': return es ? 'músculos de esta raíz conservados' : 'muscles of this root spared'
    case 'rootReflexNormal': return es ? 'reflejo de esta raíz normal' : 'reflex of this root normal'
    case 'umn': return es ? `debilidad con signos de primera motoneurona${a.side ? ` (${sideTxt(a.side, l, 'S')})` : ''}` : 'weakness with UMN signs'
    case 'noUmn': return es ? 'debilidad sin signos de primera motoneurona' : 'weakness without UMN signs'
    case 'lmn': return es ? `debilidad con signos de segunda motoneurona${a.side ? ` (${sideTxt(a.side, l, 'S')})` : ''}` : 'weakness with LMN signs'
    case 'noPyramidal': return es ? 'fuerza normal y plantares no extensores' : 'normal strength and non-extensor plantars'
    case 'hemiparesis': return es ? `hemiparesia${a.mode === 'arm_gt_leg' ? ' de predominio braquial' : a.mode === 'leg_gt_arm' ? ' de predominio crural' : a.mode === 'equal' ? ' proporcionada' : ''}` : 'hemiparesis'
    case 'monoLeg': return es ? 'monoparesia crural' : 'leg monoparesis'
    case 'monoArm': return es ? 'monoparesia braquial' : 'arm monoparesis'
    case 'aphasia': return es ? 'afasia' : 'aphasia'
    case 'gaze': case 'gazeRel': return es ? 'desviación conjugada de la mirada' : 'conjugate gaze deviation'
    case 'neglect': return es ? 'heminegligencia o extinción' : 'neglect or extinction'
    case 'horner': return es ? 'ptosis y miosis (Horner)' : 'ptosis and miosis (Horner)'
    case 'bulbar': return es ? 'paladar asimétrico con disfagia o disfonía' : 'asymmetric palate with dysphagia or dysphonia'
    case 'ataxia': return es ? 'ataxia de los miembros con fuerza y sensibilidad profunda conservadas' : 'limb ataxia with strength and deep sensation preserved'
    case 'midlineAtaxia': return es ? 'ataxia axial o de la marcha' : 'truncal or gait ataxia'
    case 'dissocStt': return es ? 'hipoalgesia con vibración y posición normales' : 'pain loss with vibration/position preserved'
    case 'dissocDc': return es ? 'pérdida de vibración y posición con termoalgesia normal' : 'vibration/position loss with pain preserved'
    case 'crossed': return es ? 'hipoestesia de una hemicara y del hemicuerpo opuesto' : 'face and opposite body sensory loss'
    case 'sameSideHemi': return es ? 'hipoestesia de hemicara y hemicuerpo del mismo lado' : 'same-side face and body sensory loss'
    case 'hemicord': return es ? 'cordones posteriores de un lado y espinotalámica del otro' : 'posterior columns one side, spinothalamic the other'
    case 'myotome': return es ? 'debilidad en el miotoma de la raíz' : 'weakness in the root myotome'
    case 'dermatome': return es ? 'alteración sensitiva en el dermatoma de la raíz' : 'sensory change in the root dermatome'
    case 'multiNerve': return es ? 'debilidad en varios nervios con raíz común' : 'weakness in several nerves sharing a root'
    case 'peroneal': return es ? 'patrón del peroneo común (dorsiflexión y eversión débiles, inversión mejor)' : 'common peroneal pattern'
    case 'deepPeroneal': return es ? 'patrón del peroneo profundo' : 'deep peroneal pattern'
    case 'territoryLoss': return es ? 'alteración sensitiva en el territorio de un nervio' : 'sensory loss in a nerve territory'
    case 'legNormal': return es ? 'pierna normal' : 'normal leg'
    case 'flaccid': return es ? 'flacidez y arreflexia' : 'flaccidity and areflexia'
    case 'mus': {
      const gs = (a.groups ?? [a.group]).filter(Boolean).map((g: string) => muscleLabel(g, l)), what = listOf(gs, l)
      const st = a.is === 'weak' ? (es ? 'debilidad' : 'weakness') : a.is === 'normal' ? (es ? 'fuerza normal' : 'normal strength') : (es ? 'fuerza' : 'strength')
      const n = a.min ? (es ? ` (al menos ${a.min} de ${gs.length})` : ` (at least ${a.min} of ${gs.length})`) : ''
      return `${st} ${es ? 'en' : 'in'} ${what}${n}`
    }
    case 'musBetter': { const lab = (g: string) => muscleLabel(g, l)
      return es ? `${lab(a.group)} mejor conservado que ${listOf((a.than ?? []).map(lab), l)}` : `${lab(a.group)} better preserved than ${listOf((a.than ?? []).map(lab), l)}` }
    case 'sensIs': {
      const reg = (x: string) => /^n\./.test(x) ? `${es ? 'nervio' : 'nerve'} ${x.slice(2).replace(/_/g, ' ')}` : `${es ? 'dermatoma' : 'dermatome'} ${x}`
      const where = (a.regions ?? []).length ? listOf((a.regions as string[]).map(reg), l) : ''
      const st = a.is === 'normal' ? (es ? 'sensibilidad normal' : 'normal sensation') : (es ? 'sensibilidad alterada' : 'abnormal sensation')
      return where ? `${st} ${es ? 'en' : 'in'} ${where}` : st
    }
    case 'sensoryDeficit': return es ? 'déficit sensitivo' : 'sensory deficit'
    case 'legSymmetry': return es ? 'afectación simétrica de las piernas' : 'symmetric leg involvement'
    case 'dominantIs': return es ? 'hemisferio dominante del lado indicado' : 'dominant hemisphere on the given side'
    case 'sacralLevel': return es ? 'nivel sensitivo sacro' : 'sacral sensory level'
    case 'patternSpan': return es ? 'patrón sensitivo suspendido' : 'suspended sensory pattern'
    // 0.4.0 syndrome predicates (algo/src/predicates.ts)
    case 'bilatUmn': { const w = a.limbs === 'legs' ? (es ? ' en las piernas' : ' in the legs') : a.limbs === 'arms' ? (es ? ' en los brazos' : ' in the arms') : ''
      return es ? `signos de primera motoneurona en ambos lados${w}` : `upper motor neuron signs on both sides${w}` }
    case 'armsGtLegs': return es ? 'brazos más débiles que piernas (distal)' : 'arms weaker than legs (distally)'
    case 'centralSpan': return es ? 'tramo medular del patrón suspendido (por defecto C5–T1)' : 'cord span of the suspended pattern (default C5–T1)'
    case 'areflexia': return es ? `reflejos disminuidos o abolidos en ambos lados (al menos ${a.min ?? 4})` : `reduced or absent reflexes on both sides (at least ${a.min ?? 4})`
    // ruleset 0.13.x (D-0.13.1): without these the review view rendered every one of them as «criterio clínico»
    case 'centralMarker': return es ? 'marcador central (nivel sensitivo por encima de L2, pérdida termoalgésica aislada, signo piramidal sólido, parálisis facial central o afasia)' : 'central marker (sensory level above L2, isolated pain/temperature loss, solid pyramidal sign, central facial palsy or aphasia)'
    case 'sttOnly': return es ? 'pérdida termoalgésica con tacto, vibración y posición explorados y normales, en distribución medular' : 'pain/temperature loss with touch, vibration and position examined and normal, in a cord distribution'
    case 'pyramidalSolid': return es ? 'signo piramidal sólido (plantar extensor, espasticidad, clono sostenido, o dos signos de apoyo)' : 'solid pyramidal sign (extensor plantar, spasticity, sustained clonus, or two supporting signs)'
    case 'legWeakProx': return a.distal ? (es ? 'debilidad proximal y distal en ambas piernas' : 'proximal and distal weakness in both legs') : (es ? 'debilidad proximal (cadera o rodilla) en ambas piernas' : 'proximal (hip or knee) weakness in both legs')
    case 'proximalSym': return es ? 'debilidad proximal simétrica' : 'symmetric proximal weakness'
    case 'distalSensoryBilateral': return es ? 'hipoestesia distal en ambas piernas (calcetín o guante)' : 'distal sensory loss in both legs (stocking or glove)'
    case 'rigidity': return es ? `rigidez${a.side ? ` (${sideTxt(a.side, l, 'S')})` : ''}` : 'rigidity'
    case 'alsPattern': return es ? 'signos de segunda motoneurona en ≥ 2 regiones con signos de primera motoneurona' : 'lower motor neuron signs in ≥ 2 regions with upper motor neuron signs'
    default: return es ? 'criterio clínico' : 'clinical criterion'
  }
}

export type Node = { op: string; ok?: boolean; children?: Node[]; n?: number; met?: number; pointer?: string; in?: unknown[]; actual?: unknown; sign?: string; side?: string; fn?: string; args?: any }
const valTxt = (v: unknown, l: Locale): string => {
  if (v === undefined) return l === 'es' ? 'no explorado' : 'not examined'
  if (v && typeof v === 'object') return Object.values(v as object).map((x) => valTxt(x, l)).join(' ')
  const k = String(v)
  if (k === '{S}') return l === 'es' ? 'hacia el lado estudiado' : 'toward the side studied'
  if (k === '{O}') return l === 'es' ? 'hacia el lado opuesto' : 'toward the opposite side'
  return VALUE_LABELS[k]?.[l] ?? MODALITY[k]?.[l] ?? k
}
/** One condition node (trace or bare rule condition) → sentence. */
export function nodeText(n: Node, l: Locale): string {
  const es = l === 'es'
  switch (n.op) {
    case 'all': return es ? 'TODAS estas condiciones' : 'ALL of'
    case 'any': return es ? 'AL MENOS UNA de estas' : 'ANY of'
    case 'atLeast': return es ? `AL MENOS ${n.n}${n.met !== undefined ? ` (cumple ${n.met})` : ''}` : `AT LEAST ${n.n}${n.met !== undefined ? ` (met ${n.met})` : ''}`
    case 'not': return es ? 'NO debe darse' : 'must NOT hold'
    case 'val': return `${globLabel(n.pointer ?? '', l)}: ${(n.in ?? []).map((x) => valTxt(x, l)).join(es ? ' o ' : ' or ')}${n.actual !== undefined || n.ok === false ? (es ? ` — encontrado: ${valTxt(n.actual, l)}` : ` — found: ${valTxt(n.actual, l)}`) : ''}`
    case 'sign': return `${signLabel(n.sign ?? '', l)}${n.side === 'O' ? (es ? ' (lado opuesto)' : ' (opposite side)') : n.side === 'any' ? '' : ''}`
    case 'fn': return predicateText(n.fn ?? '', n.args ?? {}, l)
    default: return ''
  }
}
/** A rule condition (dsl Cond) as an untraced node tree. */
export function condToNode(c: any): Node {
  if ('all' in c) return { op: 'all', children: c.all.map(condToNode) }
  if ('any' in c) return { op: 'any', children: c.any.map(condToNode) }
  if ('atLeast' in c) return { op: 'atLeast', n: c.atLeast, children: c.of.map(condToNode) }
  if ('not' in c) return { op: 'not', children: [condToNode(c.not)] }
  if ('val' in c) return { op: 'val', pointer: c.val, in: c.in }
  if ('sign' in c) return { op: 'sign', sign: c.sign, side: c.side }
  return { op: 'fn', fn: c.fn, args: c.args ?? {} }
}
/** Structure template («Raíz {root} {s_lado}») with generic words for the placeholders. */
export function templateText(t: string, l: Locale, side?: string | null): string {
  const es = l === 'es'
  if (side === 'L' || side === 'R') {
    const m = es ? (side === 'L' ? 'izquierdo' : 'derecho') : side === 'L' ? 'left' : 'right', f = es ? (side === 'L' ? 'izquierda' : 'derecha') : m
    t = t.replace(/\{s_lado\}/g, es ? `del lado ${m}` : `on the ${m}`).replace(/\{s_f\}/g, f).replace(/\{s\}/g, m)
  }
  return t.replace(/\blado \{[sSO](_f)?\}/g, es ? 'lado correspondiente' : 'relevant side').replace(/\{s_lado\}|\{S_lado\}|\{O_lado\}/g, es ? 'del lado correspondiente' : 'on the relevant side').replace(/\{s_f\}|\{S_f\}|\{O_f\}|\{s\}|\{S\}|\{O\}/g, es ? '(lado)' : '(side)')
    .replace(/\{root\}/g, es ? '(raíz)' : '(root)').replace(/\{range\}/g, es ? '(nivel)' : '(level)').replace(/\{[a-z_]+\}/gi, '…').replace(/\s{2,}/g, ' ').trim()
}
