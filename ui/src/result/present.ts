// Turns the engine output (contract 0.2.1) into clinical copy: title, location, territory, reasoning (templates
// T01–T18, medical-review §2.4, re-rendered from template_id + params), scale, notices. Never shows IDs, rule
// codes, scores, UMN/LMN, or raw side codes.
import { FIELDS, lookupLeaf, NERVE_LABELS, SECTIONS } from '../catalog/catalog'
import { findingPhrase } from '../model/defaults'
import { getAt } from '../model/pointer'
import type { Locale } from '../catalog/types'
import { adj, hacia, lado, relation } from '../i18n/side'
import { tr } from '../i18n/strings'
import { pointerLabel } from '../model/format'

type P = Record<string, any>
type Tpl = (p: P, l: Locale, ctx: Ctx) => string | null
interface Ctx { chain: any[] }

const APHASIA: Record<string, { es: string; en: string }> = {
  broca: { es: 'de Broca', en: "Broca's" }, wernicke: { es: 'de Wernicke', en: "Wernicke's" }, global: { es: 'global', en: 'global' },
  conduction: { es: 'de conducción', en: 'conduction' }, transcortical_motor: { es: 'transcortical motora', en: 'transcortical motor' },
  transcortical_sensory: { es: 'transcortical sensitiva', en: 'transcortical sensory' }, anomic: { es: 'anómica', en: 'anomic' },
  mixed_transcortical: { es: 'transcortical mixta', en: 'mixed transcortical' },
}
const nerveName = (id: string, l: Locale) => NERVE_LABELS[id]?.[l] ?? ''
const list = (xs: string[], l: Locale) => {
  const a = xs.filter(Boolean)
  if (a.length <= 1) return a.join('')
  return `${a.slice(0, -1).join(', ')} ${l === 'es' ? 'y' : 'and'} ${a[a.length - 1]}`
}
const roots = (s: unknown) => String(s ?? '').split(',').map((x) => x.trim()).filter((x) => /^[CTLS]\d|^Co/.test(x))

/** Side of the hemiparesis in the chain (for T15a/b). */
const paresisSide = (ctx: Ctx) => ctx.chain.find((s) => /^drv\.(mot\.00[2-5]|umn\.00[12])$/.test(s.template_id) && (s.params?.side === 'L' || s.params?.side === 'R'))?.params.side

const ES: Record<string, Tpl> = {
  'drv.umn.001': (p, l) => `Debilidad en el ${lado(p.side, l)} con signos de primera motoneurona.`,
  'drv.umn.002': (p, l) => `Debilidad en el ${lado(p.side, l)} sin signos de primera motoneurona (plantar no extensor): por sí sola no permite localizar.`,
  'drv.lmn.001': (p, l) => `Debilidad en el ${lado(p.side, l)} con signos de segunda motoneurona (reflejos disminuidos o abolidos, atrofia, fasciculaciones o hipotonía).`,
  'drv.mot.000': () => 'Fuerza normal en los cuatro miembros y plantares no extensores: sin signos de afectación piramidal.',
  'drv.mot.002': (p, l) => p.face
    ? `Hemiparesia braquiofacial ${adj(p.side, 'f', l)}: están más afectados la cara y el brazo que la pierna (fuerza distal media: brazo ${p.arm_mean}, pierna ${p.leg_mean}).`
    : `Hemiparesia ${adj(p.side, 'f', l)} de predominio braquial: el brazo está más afectado que la pierna (fuerza distal media: brazo ${p.arm_mean}, pierna ${p.leg_mean}).`,
  'drv.mot.003': (p, l) => `Hemiparesia ${adj(p.side, 'f', l)} de predominio crural: la pierna está más afectada que el brazo${p.leg_mean !== undefined ? ` (fuerza distal media: pierna ${p.leg_mean}, brazo ${p.arm_mean})` : ''}.`,
  'drv.mot.004': (p, l) => `Monoparesia crural ${adj(p.side, 'f', l)}, con los brazos y la otra pierna normales.`,
  'drv.mot.006': (p, l) => `Monoparesia braquial ${adj(p.side, 'f', l)}: un solo brazo débil, sin debilidad en el otro brazo ni en las piernas.`,
  'drv.mot.005': (p, l) => `Hemiparesia ${adj(p.side, 'f', l)} proporcionada: cara, brazo y pierna afectados de forma parecida.`,
  'drv.sen.001': (p) => `Nivel sensitivo en ${p.level}: primer segmento alterado con los inferiores también alterados. El segmento medular no coincide con la vértebra.`,
  'drv.sen.004': () => 'Hipoestesia termoalgésica con vibración y posición normales: disociación espinotalámica.',
  'drv.sen.005': (p, l) => `Hipoestesia termoalgésica en la cara ${adj(p.side, 'f', l)} y en el hemicuerpo ${adj(p.opposite_side, 'm', l)}: patrón cruzado (alterno).`,
  'drv.sen.006': (p, l) => `Afectación de los cordones posteriores del ${lado(p.side, l)} (nivel ${p.dc_level}) y de la vía espinotalámica del ${lado(p.opposite_side, l)} (nivel ${p.stt_level}): disociación de hemimédula.`,
  'drv.ctx.001': (p) => `Afasia ${APHASIA[p.type]?.es ?? ''}: se atribuye al hemisferio dominante para el lenguaje.`.replace('Afasia :', 'Afasia:'),
  'drv.ctx.002': (p, l, ctx) => {
    const ps = paresisSide(ctx)
    if (ps && ps !== p.toward) return `Desviación conjugada de la mirada ${hacia(p.toward, l)}, en sentido contrario a la hemiparesia: patrón hemisférico (la mirada se dirige hacia la lesión).`
    if (ps && ps === p.toward) return `Desviación conjugada de la mirada ${hacia(p.toward, l)}, hacia el mismo lado que la hemiparesia: orienta a protuberancia o tálamo (la mirada se aparta de la lesión).`
    return `Desviación conjugada de la mirada ${hacia(p.toward, l)}.`
  },
  'drv.aut.001': (p, l) => `Ptosis parcial y miosis en el ojo ${adj(p.side, 'm', l)}: síndrome de Horner ${adj(p.side, 'm', l)}; por sí solo no localiza (vía simpática ipsilateral).`,
  'drv.cn.010': (p, l) => `Paladar asimétrico, más débil en el ${lado(p.side, l)}, con disfagia o disfonía: afectación de los pares IX y X del ${lado(p.side, l)} (núcleo ambiguo o nervio).`,
  'drv.crb.001': (p, l) => `Ataxia de los miembros del ${lado(p.side, l)} con fuerza y sensibilidad profunda conservadas: orienta a cerebelo o pedúnculo cerebeloso ipsilateral.`,
  'drv.pn.010': (p, l) => `Debilidad de dorsiflexión, extensión del dedo gordo y eversión, con inversión algo mejor y flexión plantar normal: patrón del nervio peroneo común ${adj(p.side, 'm', l)}.`,
  'drv.pn.011': (p, l) => `Alteración sensitiva del ${lado(p.side, l)} limitada al territorio de: ${list(String(p.nerves ?? '').split(',').map((n) => nerveName(n.trim(), l)), l)}.`,
  'drv.pn.020': (p, l) => `Debilidad del abductor corto del pulgar o hipoestesia de los dedos I a III de la mano ${adj(p.side, 'f', l)}, con el nervio cubital indemne: patrón del nervio mediano distal.`,
  'drv.pn.030': (p, l) => `Debilidad de interóseos o del abductor del meñique, o hipoestesia cubital de la mano ${adj(p.side, 'f', l)}, con el nervio mediano indemne: patrón cubital.`,
  'drv.pn.040': (p, l) => `Caída de la muñeca y de los dedos de la mano ${adj(p.side, 'f', l)} (extensores débiles).`,
  'drv.rad.005': (p, l) => `Hay debilidad en ${p.affected} músculos de nervios distintos con la raíz ${p.root} en común y músculos de raíces vecinas mejor conservados: es compatible con afectación de la raíz ${p.root} ${adj(p.side, 'f', l)}. Un único nervio periférico no lo explicaría.`,
  'drv.rad.006': (p, l) => `Alteración sensitiva limitada al dermatoma ${p.root} del ${lado(p.side, l)}.`,
  'drv.rad.007': (p, l) => `Debilidad en músculos de ${p.nerves} nervios distintos con raíz común (${list(roots(p.roots), l)}): compatible con afectación de raíz o de plexo.`,
  'drv.rad.008': (p, l) => `Debilidad de segunda motoneurona en miotomas no contiguos de las piernas (${list(roots(p.roots), l)}): patrón polirradicular.`,
  'drv.sac.001': () => 'Hipoestesia en silla de montar (S3–S5).',
  'drv.sac.002': () => 'Disfunción de esfínteres o reflejos sacros (anal o bulbocavernoso) abolidos.',
}
const EN: Record<string, Tpl> = {
  'drv.umn.001': (p, l) => `Weakness on the ${lado(p.side, l)} with upper motor neuron signs.`,
  'drv.umn.002': (p, l) => `Weakness on the ${lado(p.side, l)} without upper motor neuron signs (plantar not extensor): not localizing by itself.`,
  'drv.lmn.001': (p, l) => `Weakness on the ${lado(p.side, l)} with lower motor neuron signs (reduced or absent reflexes, atrophy, fasciculations or hypotonia).`,
  'drv.mot.000': () => 'Normal strength in all four limbs and non-extensor plantars: no signs of pyramidal involvement.',
  'drv.mot.002': (p, l) => `${p.face ? 'Faciobrachial hemiparesis' : 'Arm-predominant hemiparesis'} on the ${lado(p.side, l)} (mean distal strength: arm ${p.arm_mean}, leg ${p.leg_mean}).`,
  'drv.mot.003': (p, l) => `Leg-predominant hemiparesis on the ${lado(p.side, l)}.`,
  'drv.mot.004': (p, l) => `Crural monoparesis on the ${lado(p.side, l)}, with normal arms and other leg.`,
  'drv.mot.006': (p, l) => `Arm monoparesis on the ${lado(p.side, l)}: one arm weak, other arm and both legs not weak.`,
  'drv.mot.005': (p, l) => `Proportionate hemiparesis on the ${lado(p.side, l)}: face, arm and leg similarly affected.`,
  'drv.sen.001': (p) => `Sensory level at ${p.level}: first altered segment with the lower ones also altered. The cord segment does not match the vertebra.`,
  'drv.sen.004': () => 'Pain and temperature loss with normal vibration and position: spinothalamic dissociation.',
  'drv.sen.005': (p, l) => `Pain and temperature loss on the ${adj(p.side, 'f', l)} face and the ${adj(p.opposite_side, 'm', l)} body: crossed (alternating) pattern.`,
  'drv.sen.006': (p, l) => `Posterior column involvement on the ${lado(p.side, l)} (level ${p.dc_level}) and spinothalamic involvement on the ${lado(p.opposite_side, l)} (level ${p.stt_level}): hemicord dissociation.`,
  'drv.ctx.001': (p) => `${APHASIA[p.type]?.en ?? ''} aphasia: attributed to the language-dominant hemisphere.`.trim(),
  'drv.ctx.002': (p, l, ctx) => {
    const ps = paresisSide(ctx)
    if (ps && ps !== p.toward) return `Conjugate gaze deviation ${hacia(p.toward, l)}, away from the hemiparesis: hemispheric pattern (the eyes look towards the lesion).`
    if (ps && ps === p.toward) return `Conjugate gaze deviation ${hacia(p.toward, l)}, towards the hemiparesis: suggests pons or thalamus.`
    return `Conjugate gaze deviation ${hacia(p.toward, l)}.`
  },
  'drv.aut.001': (p, l) => `Partial ptosis and miosis of the ${adj(p.side, 'm', l)} eye: ${adj(p.side, 'm', l)} Horner syndrome; not localizing by itself.`,
  'drv.crb.001': (p, l) => `Limb ataxia on the ${lado(p.side, l)} with preserved strength and deep sensation: suggests ipsilateral cerebellum or cerebellar peduncle.`,
  'drv.pn.010': (p, l) => `Weak dorsiflexion, hallux extension and eversion with better inversion and normal plantar flexion: ${adj(p.side, 'm', l)} common peroneal nerve pattern.`,
  'drv.pn.040': (p, l) => `Wrist and finger drop of the ${adj(p.side, 'f', l)} hand (weak extensors).`,
  'drv.rad.005': (p, l) => `Weakness in ${p.affected} muscles of different nerves sharing root ${p.root}, with neighbouring roots better preserved: compatible with involvement of the ${adj(p.side, 'f', l)} ${p.root} root.`,
  'drv.rad.006': (p, l) => `Sensory change limited to the ${p.root} dermatome on the ${lado(p.side, l)}.`,
}

const HIDDEN = /^(nrm|rnk)\./
/** Sanitizes engine free text when no UI template exists: no IDs, no UMN/LMN, sides spelled out. */
export function sanitize(text: string, l: Locale): string {
  let s = String(text ?? '')
  s = s.replace(/\s*Discriminadores?:.*$/s, '').replace(/\s*Discriminators?:.*$/s, '')
  s = s.replace(/\(([^()]*?)(prior|recalculado por el motor)[^()]*\)/g, '').replace(/\bprior\b/g, l === 'es' ? 'frecuencia' : 'frequency')
  s = s.replace(/\bUMN\b/g, l === 'es' ? 'primera motoneurona' : 'upper motor neuron').replace(/\bLMN\b/g, l === 'es' ? 'segunda motoneurona' : 'lower motor neuron')
  s = s.replace(/\bclono\b/g, 'clonus').replace(/\bfuerte\(s\)/g, '')
  s = s.replace(/\bn\. (glúteo|tibial|mediano|cubital|radial|peroneo|ciático|femoral|obturador|axilar|musculocutáneo)\b/g, 'nervio $1')
  s = s.replace(/\bn\. ([a-z_]+)\b/g, (m, id) => nerveName(`n.${id}`, l) || m)
  s = s.replace(/\b(ACM|ACA|ACP|PICA|AICA|SCA|ACoP|ACI)\s+(izq|der)\./g, (_m, a, sd) => `${a} ${sd === 'izq' ? 'izquierda' : 'derecha'}`)
  s = s.replace(/\b[Nn]\. ([a-záéíóú]+(?: [a-záéíóú]+)?) (izq|der)\./g, (_m, n, sd) => `nervio ${n} ${sd === 'izq' ? 'izquierdo' : 'derecho'}`)
  s = s.replace(/\b(izq|der)\.(?=\s|$|[,;:)])/g, (_m, sd) => (sd === 'izq' ? '(lado izquierdo)' : '(lado derecho)'))
  s = s.replace(/\s{2,}/g, ' ').replace(/\s+([.,;:])/g, '$1').trim()
  return s
}

export function renderStep(step: any, l: Locale, chain: any[]): string | null {
  if (!step || HIDDEN.test(step.template_id ?? '')) return null
  const tpl = (l === 'es' ? ES : EN)[step.template_id]
  const out = tpl?.(step.params ?? {}, l, { chain })
  if (out) return out
  if (l === 'en') return null // engine fallback text is Spanish-only in places; better silent than mixed
  return sanitize(step.text, l)
}

/** Scale (MedBot §2.5 ⚑): rank 1 and any within 0.10 = Más; others ≥ 0.15 = También; < 0.15 = Menos. */
export type Scale = 'most' | 'also' | 'less'
export function scaleOf(h: any, hyps: any[]): Scale {
  // 0.2.2: the engine gives the bucket (most / also / less); our own estimate only for older outputs.
  if (h?.compatibility === 'most' || h?.compatibility === 'also' || h?.compatibility === 'less') return h.compatibility
  const top = hyps[0]?.confidence ?? 0
  if (h === hyps[0] || top - (h.confidence ?? 0) <= 0.1) return 'most'
  return (h.confidence ?? 0) >= 0.15 ? 'also' : 'less'
}

const LEVEL_TITLE: Record<string, { es: string; en: string; g: 'm' | 'f' }> = {
  cortex: { es: 'Afectación cortical', en: 'Cortical involvement', g: 'f' },
  subcortical: { es: 'Afectación subcortical', en: 'Subcortical involvement', g: 'f' },
  brainstem: { es: 'Afectación del tronco del encéfalo', en: 'Brainstem involvement', g: 'm' },
  cerebellum: { es: 'Afectación cerebelosa', en: 'Cerebellar involvement', g: 'f' },
  spinal_cord: { es: 'Afectación medular', en: 'Spinal cord involvement', g: 'f' },
  root: { es: 'Afectación radicular', en: 'Root involvement', g: 'f' },
  plexus: { es: 'Afectación del plexo', en: 'Plexus involvement', g: 'm' },
  peripheral_nerve: { es: 'Afectación de nervio periférico', en: 'Peripheral nerve involvement', g: 'm' },
  muscle: { es: 'Afectación muscular', en: 'Muscle involvement', g: 'f' },
  nmj: { es: 'Afectación de la unión neuromuscular', en: 'Neuromuscular junction involvement', g: 'f' },
}
/** Titles of the alternatives in «En duda». Two with the same title («Afectación subcortical izquierda» twice), or one titled like the main
 *  result, say their structure instead. A generic one is left out when a specific one of the same level and side is there. */
export function doubtItems(out: any, others: any[], l: Locale): { h: any; title: string }[] {
  const all: any[] = out?.hypotheses ?? others
  const repeats = (x: any) => x.specificity === 'coarse' && all.some((y) => y !== x && y.specificity !== 'coarse' && y.level === x.level && (y.side === x.side || x.side === 'bilateral' || x.side === 'midline'))
  const kept = others.filter((x) => !repeats(x))
  const titles = new Map<string, number>()
  for (const x of new Set([...all, ...others])) if (!repeats(x)) { const t = hypothesisTitle(x, l); titles.set(t, (titles.get(t) ?? 0) + 1) }
  return kept.map((h) => {
    const t = hypothesisTitle(h, l), short = h.structure?.short_label ? sanitize(h.structure.short_label, l) : ''
    return { h, title: (titles.get(t) ?? 0) > 1 && short ? short : t }
  })
}

/** Certainty ladder steps to show. Hides a step that is within 2 points of the next, more specific one (unless it is the confident
 *  one), and the system-side step («SNC, lado izquierdo 0 %») when the lesion is bilateral or midline (UI-B-06). */
export function ladderSteps(out: any): any[] {
  const s = out?.summary
  const steps: any[] = s?.ladder ?? []
  const top = (out?.hypotheses ?? []).find((h: any) => h.specificity !== 'coarse') ?? out?.hypotheses?.[0]
  const sideStep = steps.find((st) => st.scope === 'side')
  const notLateral = (top && top.side !== 'L' && top.side !== 'R') || /\.(bilateral|midline)$/.test(sideStep?.code ?? '')
  return steps
    .filter((st) => !(notLateral && st.scope === 'system_side'))
    .filter((st, i, xs) => !(xs[i + 1] && Math.abs(Math.round(xs[i + 1].probability * 100) - Math.round(st.probability * 100)) <= 2 && !(s.confident && st.label === s.confident.label)))
}

/** Lesion patterns that tell apart hypotheses of the same level and side (UI-B-05: anterior and transverse cord were both
 *  «Afectación medular bilateral»). These patterns are bilateral by nature, so the side is left out. */
const PATTERN_TITLE: Record<string, { es: string; en: string }> = {
  'spinal_cord:anterior_cord': { es: 'Afectación medular anterior', en: 'Anterior spinal cord involvement' },
  'spinal_cord:posterior_cord': { es: 'Afectación medular posterior', en: 'Posterior spinal cord involvement' },
  'spinal_cord:central_cord': { es: 'Afectación medular central', en: 'Central spinal cord involvement' },
  'spinal_cord:transverse': { es: 'Afectación medular transversa', en: 'Transverse spinal cord involvement' },
  'peripheral_nerve:length_dependent': { es: 'Afectación de nervios periféricos dependiente de la longitud', en: 'Length-dependent peripheral nerve involvement' },
  'peripheral_nerve:polyradicular': { es: 'Afectación polirradicular', en: 'Polyradicular involvement' },
}
/** Clinical title in one sentence, side as a full word: «Afectación cortical izquierda». */
export function hypothesisTitle(h: any, l: Locale): string {
  const lt = LEVEL_TITLE[h.level]
  if (!lt) { const n = structureName(h, l); return n.charAt(0).toUpperCase() + n.slice(1) }
  const side = h.side
  const pt = PATTERN_TITLE[`${h.level}:${h.lesion_pattern}`]
  if (pt) return pt[l]
  if (h.level === 'spinal_cord' && h.lesion_pattern === 'hemisection' && (side === 'L' || side === 'R')) {
    return l === 'es' ? `${lt.es} ${adj(side, 'f', l)} (hemisección)` : `${lt.en} (${lado(side, l)}, hemisection)`
  }
  if (side === 'L' || side === 'R') {
    if (lt.g === 'f' && l === 'es') return `${lt.es} ${adj(side, 'f', l)}`
    return l === 'es' ? `${lt.es} (${lado(side, l)})` : `${lt.en} (${lado(side, l)})`
  }
  if (side === 'bilateral') return l === 'es' ? `${lt.es} bilateral` : `Bilateral ${lt.en.toLowerCase()}`
  if (side === 'midline') return l === 'es' ? `${lt.es} (línea media)` : `${lt.en} (midline)`
  return lt[l]
}
export const structureName = (h: any, l: Locale) => sanitize(h.structure?.label ?? '', l)
export function territoryName(h: any, l: Locale): string | null {
  const lab = h.vascular_territory?.label
  if (!lab) return null
  return sanitize(String(lab).split(' — ')[0], l)
}

/** Ipsilateral/contralateral sentence computed from finding sides (derive steps) and the lesion side. */
export function lateralitySentence(h: any, chain: any[], l: Locale): string | null {
  const lesion = h.side
  if (lesion !== 'L' && lesion !== 'R') return null
  const sides = new Set<string>()
  for (const s of chain) {
    if (s.stage !== 'derive') continue
    const sd = s.params?.body_side ?? s.params?.side
    if (sd === 'L' || sd === 'R') sides.add(sd)
    if (s.template_id === 'drv.sen.005' || s.template_id === 'drv.sen.006') { sides.add('L'); sides.add('R') }
  }
  if (!sides.size) return null
  const other = lesion === 'L' ? 'R' : 'L'
  const rels = [...sides].map((sd) => relation(sd, lesion))
  if (rels.includes('ipsi') && rels.includes('contra')) return tr('result.lesionSideMixed', l, { side: lado(lesion, l), side2: lado(lesion, l), other: lado(other, l) })
  if (rels.includes('contra')) return tr('result.lesionSide', l, { side: lado(lesion, l), other: lado(other, l) })
  return tr('result.lesionSideIpsi', l, { side: lado(lesion, l) })
}

/** Clinical sentences for the leading hypothesis (no numbering, no IDs), in three parts. */
function reasoningParts(h: any, out: any, l: Locale) {
  const chain: any[] = out.reasoning_chain ?? []
  // Derived signs describe this patient's findings (shared by all hypotheses); localize steps are summarized below.
  let derive = chain.filter((s) => s.stage === 'derive').map((s) => renderStep(s, l, chain)).filter((x): x is string => !!x)
  // 0.4.0: syndrome rules built on predicates (polyneuropathy, myasthenia…) derive no named sign; then the rule's own
  // localize step for this hypothesis is the finding-level explanation.
  if (!derive.length) derive = chain.filter((s) => s.stage === 'localize' && (h?.reasoning_step_ids ?? []).includes(s.id)).map((s) => renderStep(s, l, chain)).filter((x): x is string => !!x)
  const nm = structureName(h, l)
  const closing = [tr('result.compatible', l, { name: /^[A-ZÁÉÍÓÚ][a-záéíóúñ]/.test(nm) ? nm[0].toLowerCase() + nm.slice(1) : nm })]
  const lat = lateralitySentence(h, chain, l)
  if (lat) closing.push(lat)
  const terr = territoryName(h, l)
  return { derive, closing, territory: terr ? [tr('result.territoryText', l, { name: terr })] : [] }
}
/** All sentences in reading order. */
export function reasoningFor(h: any, out: any, l: Locale): string[] {
  const p = reasoningParts(h, out, l)
  return [...p.derive, ...p.closing, ...p.territory]
}
/** 3–5 sentences up front (findings, then the inference); the rest goes under «Ver razonamiento completo». */
export function reasoningSplit(h: any, out: any, l: Locale): { main: string[]; rest: string[] } {
  const p = reasoningParts(h, out, l)
  const room = Math.max(1, 5 - p.closing.length)
  return { main: [...p.derive.slice(0, room), ...p.closing], rest: [...p.derive.slice(room), ...p.territory] }
}

const labelList = (ptrs: string[] | undefined, l: Locale) => [...new Set((ptrs ?? []).map((p) => pointerLabel(p, l)).filter(Boolean))].join(', ')
export const notExplained = (h: any, l: Locale) => labelList(h.unexplained, l)
export const against = (h: any, l: Locale) => labelList(h.contradicting, l)
/** Suggested exams. A pointer whose value is only pre-filled («Normal» by default, not confirmed) reads «Confirma: …», never «explora». */
export const suggestions = (out: any, l: Locale, defaulted: string[] = []) => {
  const ptrs: string[] = (out.suggested_exams ?? []).map((s: any) => s.pointer)
  const d = new Set(defaulted)
  const explore = labelList(ptrs.filter((p) => !d.has(p)), l), confirm = labelList(ptrs.filter((p) => d.has(p)), l)
  return [explore, confirm && `${l === 'es' ? 'Confirma' : 'Confirm'}: ${confirm}`].filter(Boolean).join('. ')
}

const WARN: Record<string, { es: string; en: string }> = {
  ASSUMPTION_LEFT_LANGUAGE_DOMINANCE: { es: 'No se indicó la dominancia manual ni del lenguaje: se asume el hemisferio izquierdo.', en: 'Hand and language dominance were not indicated: the left hemisphere is assumed.' },
  CROSSED_APHASIA: { es: 'Afasia con hemiparesia ipsilateral al hemisferio dominante: infrecuente; valora lesión bilateral u otra.', en: 'Aphasia with hemiparesis ipsilateral to the dominant hemisphere: uncommon; consider a bilateral or other lesion.' },
  ACUTE_PHASE_UMN_MAY_BE_FLACCID: { es: 'En la fase aguda, una lesión de primera motoneurona puede cursar con flacidez y sin reflejos; la ausencia de signos piramidales no la descarta.', en: 'In the acute phase, an upper motor neuron lesion may be flaccid and areflexic; absent pyramidal signs do not exclude it.' },
  // TIME_DEPENDENT and FLACCID_PERSISTS have their own block (components/evolution/EvolutionNote.tsx), not repeated as a notice
  SEGMENT_NOT_VERTEBRAL: { es: 'El segmento medular no coincide con el nivel vertebral (±1 nivel, variable entre personas).', en: 'The cord segment does not match the vertebral level (±1 level, variable between people).' },
  SENSORY_ATAXIA_NOT_EXCLUDED: { es: 'Ataxia con propiocepción y vibración no exploradas: no se descarta una ataxia sensitiva.', en: 'Ataxia with proprioception and vibration not examined: sensory ataxia is not excluded.' },
  MULTIFOCAL_OR_UNEXPLAINED: { es: 'La posibilidad principal deja {n} hallazgos sin explicar: valora una afectación multifocal o difusa.', en: 'The leading possibility leaves {n} findings unexplained: consider multifocal or diffuse involvement.' },
  // UNDETERMINED and HEIGHT_UNDETERMINED are shown by the result head itself (UndeterminedHead), not repeated as a notice
  HORNER_CAROTID_DISSECTION: { es: 'Síndrome de Horner: si es agudo o se acompaña de dolor cervical, facial o cefalea, hay que descartar una disección carotídea (urgente).', en: 'Horner syndrome: if acute or with neck, face or head pain, carotid dissection must be ruled out (urgent).' },
  MENINGEAL_SIGNS: { es: 'Signos meníngeos: sugieren irritación meníngea (infección o hemorragia subaracnoidea), no una lesión focal; requiere valoración urgente.', en: 'Meningeal signs: suggest meningeal irritation (infection or subarachnoid haemorrhage), not a focal lesion; needs urgent assessment.' },
  NEGLECT_IN_DOMINANT_HEMISPHERE: { es: 'Negligencia con el hemisferio contralateral dominante para el lenguaje: posible, aunque infrecuente.', en: 'Neglect with a language-dominant contralateral hemisphere: possible but uncommon.' },
}
/** Notices opened by the named fields (headache, pain, scores…): the engine writes them in the language of the exam. */
const fromSigns = (w: any) => !!w.pointers?.length && w.pointers.every((p: string) => p.startsWith('/signs/')) && !WARN[w.code]
export const contextNotices = (out: any): string[] => [...new Set<string>((out?.warnings ?? []).filter(fromSigns).map((w: any) => String(w.text)))]
export function notices(out: any, l: Locale): string[] {
  return (out.warnings ?? []).flatMap((w: any) => {
    const tpl = WARN[w.code]
    if (!tpl && fromSigns(w)) return []
    if (!tpl) { if (import.meta.env?.DEV) console.debug('[NeuroUI] aviso sin texto clínico', w.code); return [] }
    const n = w.params?.n ?? (String(w.text ?? '').match(/deja (\d+)/)?.[1] ?? '')
    return [tpl[l].replace('{n}', String(n))]
  })
}

/**
 * What the head of the result may claim, by engine state, so a located title never sits above «No puedo localizar con seguridad»:
 *  localized: a title with a place; approximate: the same, flagged «baja confianza»; undetermined: no title, only the closest candidates;
 *  none: nothing to locate (insufficient_data or no hypotheses).
 */
export type Headline = 'localized' | 'approximate' | 'undetermined' | 'undetermined_height' | 'multifocal' | 'none'
/** Engine headline (localization 0.4.1): {view, label}. Optional: older outputs have none, then the state is derived from `status`. */
const ENGINE_VIEWS: Record<string, Headline> = { insufficient: 'none', undetermined: 'undetermined', undetermined_height: 'undetermined_height', approximate: 'approximate', localized: 'localized', multifocal: 'multifocal' }
export function engineHeadline(out: any): { view: Headline; label?: string } | undefined {
  const v = ENGINE_VIEWS[String(out?.headline?.view ?? '')]
  return v ? { view: v, label: typeof out.headline.label === 'string' ? out.headline.label : undefined } : undefined
}
/** Title text for the head: the engine's own label when it sends one (never rebuilt from the structure), else undefined. */
/**
 * Title for the head by engine view. `label` is already written in the language of the exam (meta.locale), never translated here
 * (a language change re-runs localize()). Only located views get a title from it; an abstention keeps its fixed sentence and
 * never names a structure (undetermined_height: the label is the system + side frame, shown below the title).
 */
/** 0.4.3: a tie ships headline.alternatives (≥2) and summary.most_likely is null. Never take the title from hypotheses[0]. */
export function headlineAlternatives(out: any): string[] {
  const a = out?.headline?.alternatives
  return Array.isArray(a) ? a.filter((x: unknown): x is string => typeof x === 'string' && !!x.trim()) : []
}

/** Hypotheses tied in the headline. A cortical one is there by its region, without the gyri (engine 0.25.0). */
export const isTied = (h: any, alts: string[]): boolean => alts.includes(h?.structure?.label) || alts.includes(h?.structure?.short_label) || (!!h?.structure?.region && alts.includes(h.structure.region)) || (!!h?.parts && alts.includes(String(h?.structure?.short_label).split(': ')[0]))

export function headlineTitle(out: any, view: Headline, ux: (k: 'headline.approx' | 'headline.multi', p?: Record<string, number>) => string): string | undefined {
  const alts = headlineAlternatives(out)
  const raw = typeof out?.headline?.label === 'string' ? out.headline.label.trim() : ''
  const lab = raw || (alts.length >= 2 ? alts.join(' o ') : '')
  if (!lab) return undefined
  if (view === 'localized') return lab
  if (view === 'approximate') return ux('headline.approx') + lab
  if (view === 'multifocal') return ux('headline.multi', { n: out?.multifocal?.lesions?.length ?? lab.split(' + ').length }) + lab
  return undefined
}
/** «Explora esto»: suggested_exams with code DISCRIMINATE (pointer, if_normal, if_abnormal), as the engine orders them. */
export interface Discriminate { pointer: string; ifNormal?: string; ifAbnormal?: string; reason?: string }
/** Compatibility and validation of the engine output use `schema_version` (contract 0.4.1), never engine.version / ruleset_version (debug only). */
export function contractVersion(out: any): string | undefined {
  return typeof out?.schema_version === 'string' ? out.schema_version : undefined
}
function hypLabelOf(h: any, id: unknown): string | undefined {
  const short = typeof h?.structure?.short_label === 'string' ? h.structure.short_label.trim() : ''
  const lab = typeof h?.structure?.label === 'string' ? h.structure.label.trim() : ''
  const s = short || lab
  if (!s || s === String(id)) return undefined
  return s
}
export function discriminateExams(out: any, l: Locale = 'es'): Discriminate[] {
  // if_normal / if_abnormal are hypothesis ids (h1, h2…); resolve to that hypothesis' short_label/label. `reason` is the fallback. The id is never shown.
  const title = (id: unknown) => {
    if (id == null || id === '') return undefined
    const h = (out?.hypotheses ?? []).find((x: any) => x.id === id)
    return h ? hypLabelOf(h, id) : undefined
  }
  return (out?.suggested_exams ?? []).filter((x: any) => x.code === 'DISCRIMINATE' && x.pointer)
    .map((x: any) => ({ pointer: String(x.pointer), ifNormal: title(x.if_normal), ifAbnormal: title(x.if_abnormal), reason: typeof x.reason === 'string' ? x.reason : undefined }))
}
export interface Presented {
  headline: Headline
  status: 'ok' | 'none'
  /** Older heuristic (no 0.2.2 status): few findings. */
  low: boolean
  /** 0.2.2 status low_confidence. */
  lowStatus: boolean
  /** 0.4.0 status undetermined: the engine abstains («no lo sé»); hypotheses are only the closest candidates. */
  undetermined: boolean
  /** 0.4.0 share of probability left to a location the rules do not model (0 when absent). */
  unknown: number
  /** v3: members of the multifocal explanation (main = lesions[0]) */
  lesions?: any[]
  /** Sections to examine (EXAMINE_SECTION). */
  examine: string[]
  main?: any
  others: any[]
}
export function present(out: any): Presented {
  const p = presentBase(out)
  const eh = engineHeadline(out)
  // The engine's view wins; a hypothesis list never turns an abstention into a located title.
  if (!eh || p.status === 'none') return p
  const und = eh.view === 'undetermined' || eh.view === 'undetermined_height'
  return { ...p, headline: eh.view, undetermined: und, lowStatus: eh.view === 'approximate', low: false }
}
function presentBase(out: any): Presented {
  const hyps: any[] = out?.hypotheses ?? []
  const lowStatus = out?.status === 'low_confidence'
  const undetermined = out?.status === 'undetermined'
  const unknown = typeof out?.unknown_mass === 'number' ? out.unknown_mass : 0
  const base = { undetermined, unknown }
  if (!hyps.length || out.status === 'insufficient_data') return { headline: 'none', status: 'none', low: false, lowStatus: false, ...base, undetermined: false, others: [], examine: examineSections(out) }
  // v3 multifocal: the lesion set is shown together; «otras posibilidades» are only the remaining hypotheses
  const ids: string[] = out.multifocal?.lesions ?? []
  if (ids.length) {
    const lesions = ids.map((id) => hyps.find((h) => h.id === id)).filter(Boolean)
    return { headline: 'localized', status: 'ok', low: false, lowStatus: false, ...base, main: lesions[0], lesions, others: hyps.filter((h) => !ids.includes(h.id)), examine: examineSections(out) }
  }
  return { headline: undetermined ? (out?.summary?.indeterminate === 'height' ? 'undetermined_height' : 'undetermined') : lowStatus ? 'approximate' : 'localized', status: 'ok', low: !lowStatus && !undetermined && (hyps[0].confidence ?? 1) < 0.5, lowStatus, ...base, main: hyps[0], others: hyps.slice(1), examine: examineSections(out) }
}

/** 0.2.2 coarse fallback hypotheses are shown softly as «Localización aproximada». */
export const isCoarse = (h: any) => h?.specificity === 'coarse'

/** Section of the form for an exam pointer (section or finding), e.g. '/gait' → gait, '/cranial_nerves/II' → cranial. */
export function sectionForPointer(ptr: string): string | undefined {
  const hit = lookupLeaf(ptr); if (hit) return hit.ref.section.id
  const f = FIELDS.find(({ field }) => field.ptr === ptr || field.ptr.startsWith(ptr + '/'))
  return f?.section.id
}
/** suggested_exams with code EXAMINE_SECTION → form sections to examine (deduplicated, form order). */
export function examineSections(out: any): string[] {
  const ids = new Set((out?.suggested_exams ?? []).filter((x: any) => x.code === 'EXAMINE_SECTION').map((x: any) => sectionForPointer(String(x.pointer))).filter(Boolean))
  return SECTIONS.filter((x) => ids.has(x.id)).map((x) => x.id)
}

/** «Sin explicar»: clinical phrases of the unexplained findings, read from the exam that was sent. Never pointers. */
export function unexplainedPhrases(h: any, exam: any, l: Locale): string[] {
  const out: string[] = []
  for (const ptr of (h?.unexplained ?? []) as string[]) {
    const hit = lookupLeaf(ptr)
    const v = exam ? getAt(exam, ptr) : undefined
    const phrase = hit && v !== undefined && v !== null && (typeof v !== 'object' || Array.isArray(v))
      ? findingPhrase(hit.ref.field, v as any, hit.side, l)
      : pointerLabel(ptr, l)
    if (phrase && !out.includes(phrase)) out.push(phrase)
  }
  return out
}

/** Discriminators (contract 0.2.1): «A favor» / «En contra», never weights or IDs. */
export function discriminators(h: any, l: Locale): { pro: string[]; con: string[] } {
  const ds: any[] = h.discriminators ?? []
  const lab = (d: any) => sanitize(String(d.label ?? ''), l) || labelList(d.findings, l)
  return { pro: ds.filter((d) => d.weight > 0).map(lab).filter(Boolean), con: ds.filter((d) => d.weight < 0).map(lab).filter(Boolean) }
}



/** 0.4.2: summary.confident may be null when the top hypothesis is capped. Treat as no safe ladder step. */
export function confidentStep(out: any): { label: string; probability: number; scope?: string } | null {
  const c = out?.summary?.confident
  if (!c || typeof c !== 'object' || typeof c.label !== 'string') return null
  return c
}
