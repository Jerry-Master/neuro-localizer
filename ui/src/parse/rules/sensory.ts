// Rule for sensation: modalities, dermatomes, sensory levels and body areas.
import { t } from '../../catalog/values'
import { negatedBefore } from '../negation'
import { MOD_LEX, meanings, type Rule, type Side } from './shared'

/** Body areas in dictation (ALG-F-14). «Brazo» and «pierna» in clinical speech mean the whole limb unless the text also names its parts. */
const AREA_LEX: [RegExp, string][] = [
  [/\b(peri(bucal|oral)|alrededor de la boca|perioral|around the mouth)\b/, 'perioral'], [/\b(hemicara|cara|face)\b/, 'face'], [/\b(hombros?|shoulders?)\b/, 'shoulder'],
  [/\b(antebrazos?|forearms?)\b/, 'forearm'], [/\b(dedos? de las? manos?|dedos|fingers?)\b/, 'fingers'], [/\b(manos?|hands?)\b/, 'hand'], [/\b(torax|pecho|chest)\b/, 'chest'],
  [/\b(abdomen|barriga)\b/, 'abdomen'], [/\b(muslos?|thighs?)\b/, 'thigh'], [/\b(pies?|foot|feet)\b/, 'foot'], [/\b(perine|periné|perineum|genitales)\b/, 'perineum'],
]
export const areasIn = (low: string): string[] => {
  const s = low.replace(/\bdedos? (de los? pies?|gordo)\b/g, 'pie').replace(/\b(dorso|palma|planta) de(l| la) /g, '')
  const out = AREA_LEX.filter(([re]) => re.test(s)).map(([, a]) => a)
  const whole = (re: RegExp, parts: string[], all: string[]) => { if (re.test(s)) out.push(...(parts.some((p) => out.includes(p)) ? all.slice(0, 1) : all)) }
  whole(/\b(brazos?|arms?|miembros? superior(es)?|extremidad(es)? superior(es)?|mss|msd|msi)\b/, ['forearm', 'hand', 'fingers', 'shoulder'], ['arm', 'forearm', 'hand'])
  whole(/\b(piernas?|legs?|miembros? inferior(es)?|extremidad(es)? inferior(es)?|mmii|mid|mii)\b/, ['thigh', 'foot'], ['leg', 'thigh', 'foot'])
  return [...new Set(out)]
}
const DERM = /\b([CTLSD])\s?(\d{1,2})\b/g
export const sensory: Rule = (s, si, o) => {
  const low = s.low
  if (negatedBefore(low, /\b(hemihipoestesi|hemianestesi|hipoestesi|anestesi|parestesi|hiperestesi|nivel sensitivo|alteracion(es)? (de la )?sensibilidad|deficit sensitivo)/)) {
    o.ask(s.raw, t('Alteración sensitiva negada: revisa el apartado de sensibilidad', 'Sensory change denied: check the sensation section'), [])
    return true
  }
  if (/\bhemihipoestesi\w*|\bhemianestesi\w*|\bhemihypo?esthesi\w*/.test(low)) {
    const value = /anestesi/.test(low) ? 'anesthesia' : 'hypo'
    const sides = si.sides?.length === 1 ? si.sides[0] : undefined
    const mods = MOD_LEX.filter(([re]) => re.test(low)).flatMap(([, m]) => m)
    const modOpts = mods.length ? [mods] : [['pain_temp', 'light_touch'], ['pain_temp', 'light_touch', 'vibration', 'proprioception']]
    const opts = (sides ? [sides] : (['R', 'L'] as Side[])).flatMap((sd) => modOpts.map((ms) => ({
      label: t(`Hemicorporal ${sd === 'R' ? 'derecha' : 'izquierda'} · ${ms.length === 4 ? 'todas las modalidades' : ms.length === 2 && ms.includes('light_touch') ? 'táctil y termoalgésica' : ms.join(', ')}`,
        `${sd === 'R' ? 'Right' : 'Left'} hemibody · ${ms.length === 4 ? 'all modalities' : ms.length === 2 && ms.includes('light_touch') ? 'touch and pain/temperature' : ms.join(', ')}`),
      patch: [{ ptr: '/sensory/patterns/hemibody/side', v: sd }, { ptr: '/sensory/patterns/hemibody/modalities', v: ms }, { ptr: '/sensory/patterns/hemibody/value', v: value }],
    })))
    o.ask(s.raw, t('Hemihipoestesia: confirma el lado y las modalidades', 'Hemisensory loss: confirm the side and modalities'), opts)
    return true
  }
  const sensWord = /\bsensibilidad\b|\bsensitiv\w*|\bsensation\b|\bsensory\b|\bhipoestesi\w*|\bhipoest\b|\bhipoalgesi\w*|\banestesi\w*|\banalgesi\w*|\bhiperestesi\w*|\bhypo?esthesi\w*|\bhypalgesi\w*|\bparestesi\w*|\bnivel sensitivo\b|\bsensory level\b/.test(low)
  if (!sensWord) return false
  const mods = [...new Set(MOD_LEX.filter(([re]) => re.test(low)).flatMap(([, m]) => m))]
  // Sensory level ("nivel sensitivo T10"): convention varies → ask modality; convention defaults to ASIA in the form.
  const lvl = low.match(/\b(nivel sensitivo|sensory level)\s*(?:en\s*|at\s*)?([ctlsd])\s?(\d{1,2})\b/)
  if (lvl) {
    const seg = `${lvl[2] === 'd' ? 'T' : lvl[2].toUpperCase()}${lvl[3]}`
    const sides: Side[] = si.sides ?? ['R', 'L']
    const modOpts = mods.length ? mods : ['pain_temp', 'light_touch', 'vibration', 'proprioception']
    o.ask(s.raw, t(`Nivel sensitivo ${seg}: ¿de qué modalidad? (revisa también la convención del nivel)`, `Sensory level ${seg}: which modality? (also check the level convention)`),
      modOpts.map((m) => ({ patch: sides.map((sd) => ({ ptr: `/sensory/level/${m}/${sd}`, v: seg })) })))
    return true
  }
  if (/\b(conservad\w*|normal(es)?|sin alteraciones|intact)\b/.test(low) && !/\b(hipo|anest|hiper|parest|alterad)/.test(low)) {
    const ms = mods.length ? mods : ['pain_temp', 'light_touch', 'vibration', 'proprioception']
    o.ask(s.raw, t('Sensibilidad conservada: ¿registrarla como normal en el resumen?', 'Sensation intact: record it as normal in the summary?'),
      [{ label: t(`Normal: ${ms.length === 4 ? 'las 4 modalidades' : ms.map((m) => m).join(', ')}`, `Normal: ${ms.length === 4 ? 'all 4 modalities' : ms.join(', ')}`), patch: ms.map((m) => ({ ptr: `/sensory/overall/${m}`, v: 'normal' })) }])
    return true
  }
  const value = /\b(anestesi\w*|analgesi\w*)\b/.test(low) ? 'anesthesia' : /\b(hiperestesi\w*|hiperalgesi\w*|hyperesthesi\w*)\b/.test(low) ? 'hyper' : /\b(hipo\w*|hypo\w*|disminuid\w*|reduced)\b/.test(low) ? 'hypo' : undefined
  const derms = [...s.fold.matchAll(DERM)].map((m) => `${m[1] === 'D' ? 'T' : m[1]}${m[2]}`).filter((d) => /^(C[2-8]|T([1-9]|1[0-2])|L[1-5]|S[1-5])$/.test(d))
  const areas = derms.length || /\bn\.|\bnervio\b|\bnerve\b|\bdermatom/.test(low) ? [] : areasIn(low)
  if (value && areas.length) {
    const modSets = mods.length ? [mods] : [['light_touch'], ['pain_temp'], ['pain_temp', 'light_touch']]
    const both = /\bambas?\b|\bambos\b|\bbilateral\w*|\bboth\b/.test(low)
    const sides: Side[] | undefined = si.sides ?? (both ? ['R', 'L'] : undefined)
    const patch = (ms: string[], ss: Side[]) => ss.flatMap((sd) => ms.flatMap((m) => areas.map((a) => ({ ptr: `/sensory/areas/${m}/${a}/${sd}`, v: value }))))
    if (mods.length && sides) { patch(mods, sides).forEach((x) => o.add(x.ptr, x.v, s.raw)); return true }
    const sideSets: Side[][] = sides ? [sides] : [['R'], ['L'], ['R', 'L']]
    o.ask(s.raw, t('Alteración sensitiva por zonas: confirma modalidad y lado', 'Sensory change by body area: confirm modality and side'),
      modSets.flatMap((ms) => sideSets.map((ss) => ({ patch: patch(ms, ss) }))))
    return true
  }
  if (!value || !derms.length) {
    o.ask(s.raw, t('Alteración sensitiva: indica modalidad, territorio y lado en el formulario', 'Sensory change: record modality, territory and side in the form'), [], meanings('Sens'))
    return true
  }
  const modSets = mods.length ? [mods] : [['pain_temp'], ['light_touch'], ['pain_temp', 'light_touch']]
  const sideSets: Side[][] = si.sides ? [si.sides] : [['R'], ['L'], ['R', 'L']]
  if (mods.length && si.sides) { si.sides.forEach((sd) => mods.forEach((m) => derms.forEach((d) => o.add(`/sensory/regions/${m}/${d}/${sd}`, value, s.raw)))); return true }
  o.ask(s.raw, t('Alteración sensitiva: confirma modalidad y lado', 'Sensory change: confirm modality and side'),
    modSets.flatMap((ms) => sideSets.map((ss) => ({ patch: ss.flatMap((sd) => ms.flatMap((m) => derms.map((d) => ({ ptr: `/sensory/regions/${m}/${d}/${sd}`, v: value })))) }))))
  return true
}
