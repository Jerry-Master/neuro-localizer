// A dictated finding that nobody can turn into a field on its own («fuerza 3/5 en mano derecha», «hipoestesia derecha») arrives as a question without
// answers. This says where the doctor can answer it: the sheet that asks where, on which side and how much, or a section of the form (UI-F-10).
import { norm } from '../model/search'
import type { Pending } from '../model/types'
import { BUILDERS, GRADES, type Builder, type BuilderSide } from './builders'

export type AskWhere = { kind: 'builder'; builder: Builder; side?: BuilderSide } | { kind: 'section'; id: string }

const ZONE_WORDS: [RegExp, string[]][] = [
  [/\bhombros?\b|\bshoulders?\b/, ['shoulder']], [/\bcodos?\b|\belbows?\b/, ['elbow']], [/\b(manos?|dedos?|munecas?|hands?|fingers?|wrists?)\b/, ['hand']],
  [/\bcaderas?\b|\bhips?\b/, ['hip']], [/\brodillas?\b|\bknees?\b/, ['knee']], [/\b(pies?|tobillos?|foot|feet|ankles?)\b/, ['foot']],
  [/\b(brazos?|miembros? superior(es)?|arms?)\b/, ['shoulder', 'elbow', 'hand']], [/\b(piernas?|miembros? inferior(es)?|legs?)\b/, ['hip', 'knee', 'foot']],
]
const SECTION_WORDS: [RegExp, string][] = [
  [/orientacion|glasgow/, 'mental'], [/pupil|facial|campimetr|campos visuales|pares craneales|abreviatura ambigua.*pc/, 'cranial'], [/sensitiv|sensibilidad/, 'sensory'],
  [/clonus|reflejo|\brot\b/, 'reflexes'], [/coordinacion/, 'coordination'], [/marcha/, 'gait'], [/meninge/, 'meningeal'], [/fuerza|paresia|plejia/, 'motor'],
]
/** A denial («sin debilidad») only informs: there is nothing left to complete. */
export const isDenial = (p: Pending) => /negad[oa]s?\b/.test(norm(p.question.es))

export function askWhere(p: Pending): AskWhere | undefined {
  if (p.options.length || isDenial(p)) return undefined
  const q = norm(p.question.es), raw = norm(p.raw)
  if (/^fuerza [0-5].*grupo|^(paresia|plejia).*grupos|^fuerza .*rango|^grado de fuerza/.test(q)) {
    const zones = [...new Set(ZONE_WORDS.filter(([re]) => re.test(raw)).flatMap(([, z]) => z))]
    const g = /^fuerza ([0-5])\b(?![+-])/.exec(q)?.[1] ?? (/^plejia/.test(q) ? '0' : undefined)
    const R = /\b(derech[oa]s?|dch[oa]?|right)\b/.test(raw), L = /\b(izquierd[oa]s?|izq|izd[oa]?|left)\b/.test(raw), both = /\b(ambos|ambas|bilateral(es)?|both)\b/.test(raw) || (R && L)
    return {
      kind: 'builder', builder: { ...BUILDERS[0], zones, grade: GRADES.strength.some((x) => x.v === g) ? g : undefined },
      side: both ? 'both' : R ? 'R' : L ? 'L' : undefined,
    }
  }
  const hit = SECTION_WORDS.find(([re]) => re.test(q))
  return hit && { kind: 'section', id: hit[1] }
}
