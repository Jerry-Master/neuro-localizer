// «Debilidad», «hemiparesia», «hiperreflexia»…: words that name a syndrome but not where, on which side or how much (UI-F-15). Picking one in the
// search opens a sheet that asks exactly that and fills the fields. Nothing is preselected that the word itself does not say.
import type { Txt } from './types'

import { t } from './values'

export type BuilderKind = 'strength' | 'reflex'
export type BuilderSide = 'R' | 'L' | 'both'
export interface Zone { id: string; limb: 'arm' | 'leg'; label: Txt; ids: string[] }
export interface Builder { id: string; kind: BuilderKind; label: Txt; terms: string[]; /** zones the word names */ zones?: string[]; side?: BuilderSide; grade?: string }

const zone = (id: string, limb: 'arm' | 'leg', label: Txt, ids: string[]): Zone => ({ id, limb, label, ids })
export const STRENGTH_ZONES: Zone[] = [
  zone('shoulder', 'arm', t('Hombro', 'Shoulder'), ['shoulder_abduction']), zone('elbow', 'arm', t('Codo', 'Elbow'), ['elbow_flexion', 'elbow_extension']),
  zone('hand', 'arm', t('Muñeca y dedos', 'Wrist and fingers'), ['wrist_extension', 'finger_flexion', 'finger_abduction']),
  zone('hip', 'leg', t('Cadera', 'Hip'), ['hip_flexion']), zone('knee', 'leg', t('Rodilla', 'Knee'), ['knee_extension', 'knee_flexion']),
  zone('foot', 'leg', t('Tobillo y pie', 'Ankle and foot'), ['ankle_dorsiflexion', 'ankle_plantarflexion', 'hallux_extension']),
]
export const REFLEX_ZONES: Zone[] = [
  zone('biceps', 'arm', t('Bicipital', 'Biceps'), ['biceps']), zone('brachioradialis', 'arm', t('Estilorradial', 'Brachioradialis'), ['brachioradialis']), zone('triceps', 'arm', t('Tricipital', 'Triceps'), ['triceps']),
  zone('patellar', 'leg', t('Rotuliano', 'Patellar'), ['patellar']), zone('achilles', 'leg', t('Aquíleo', 'Achilles'), ['achilles']),
]
export const zonesOf = (k: BuilderKind): Zone[] => (k === 'strength' ? STRENGTH_ZONES : REFLEX_ZONES)

const ARM = ['shoulder', 'elbow', 'hand'], LEG = ['hip', 'knee', 'foot']
export const BUILDERS: Builder[] = [
  { id: 'weakness', kind: 'strength', label: t('Debilidad', 'Weakness'), terms: ['paresia', 'parálisis', 'plejia', 'pérdida de fuerza', 'falta de fuerza', 'flojera'] },
  { id: 'hemiparesis', kind: 'strength', label: t('Hemiparesia', 'Hemiparesis'), terms: ['HMP', 'hemiplejia', 'hemiplejía', 'paresia hemicorporal'], zones: [...ARM, ...LEG] },
  { id: 'paraparesis', kind: 'strength', label: t('Paraparesia', 'Paraparesis'), terms: ['paraplejia', 'paraplejía', 'debilidad de piernas'], zones: LEG, side: 'both' },
  { id: 'tetraparesis', kind: 'strength', label: t('Tetraparesia', 'Tetraparesis'), terms: ['tetraplejia', 'tetraplejía', 'cuadriparesia', 'cuadriplejia'], zones: [...ARM, ...LEG], side: 'both' },
  { id: 'mono_arm', kind: 'strength', label: t('Monoparesia braquial', 'Arm monoparesis'), terms: ['monoplejia braquial', 'debilidad del brazo', 'paresia braquial'], zones: ARM },
  { id: 'mono_leg', kind: 'strength', label: t('Monoparesia crural', 'Leg monoparesis'), terms: ['monoplejia crural', 'debilidad de la pierna', 'paresia crural'], zones: LEG },
  { id: 'hyperreflexia', kind: 'reflex', label: t('Hiperreflexia', 'Hyperreflexia'), terms: ['reflejos vivos', 'reflejos exaltados', 'ROT vivos'], grade: '3+' },
  { id: 'hyporeflexia', kind: 'reflex', label: t('Hiporreflexia', 'Hyporeflexia'), terms: ['reflejos disminuidos', 'ROT disminuidos'], grade: '1+' },
  { id: 'areflexia', kind: 'reflex', label: t('Arreflexia', 'Areflexia'), terms: ['reflejos abolidos', 'reflejos ausentes', 'ROT abolidos'], grade: '0' },
]

export const GRADES: Record<BuilderKind, { v: string; label: Txt }[]> = {
  strength: ['4', '3', '2', '1', '0'].map((v) => ({ v, label: t(`${v}/5`, `${v}/5`) })),
  reflex: [{ v: '4+', label: t('4+ · Muy vivo', '4+ · Very brisk') }, { v: '3+', label: t('3+ · Vivo', '3+ · Brisk') }, { v: '1+', label: t('1+ · Disminuido', '1+ · Diminished') }, { v: '0', label: t('0 · Ausente', '0 · Absent') }],
}
const PATH: Record<BuilderKind, string> = { strength: '/motor/groups', reflex: '/reflexes/deep_tendon' }
/** Fields the answers fill; empty while something is missing. */
export function builderPatches(b: Builder, a: { zones: string[]; side?: BuilderSide; grade?: string }): { ptr: string; v: string }[] {
  if (!a.zones.length || !a.side || !a.grade) return []
  const sides = a.side === 'both' ? ['R', 'L'] : [a.side]
  return zonesOf(b.kind).filter((z) => a.zones.includes(z.id)).flatMap((z) => z.ids).flatMap((id) => sides.map((s) => ({ ptr: `${PATH[b.kind]}/${id}/${s}`, v: a.grade! })))
}
