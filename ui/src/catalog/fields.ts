// Building blocks of the field catalog: enums mirrored from the exam schema, field constructors, muscles and tendon
// reflexes. The sections (sections/) and the one-word patterns (syndromes.ts) are built from these.
import type { Field, Txt, Value } from './types'
import { SEVERITY, SEVERITY_LABELS, t } from './values'
import schema from './../../../algo/schema/exam.schema.json'

// ---------- enums (mirrors of schema $defs) ----------
export const MRC = ['0', '1', '2', '2+', '3-', '3', '3+', '4-', '4', '4+', '5-', '5'] as const
export const DTR = ['0', '1+', '2+', '3+', '4+'] as const
export const PRESENCE = ['absent', 'present'] as const
export const INTACT = ['intact', 'impaired'] as const
export const ORIENTED = ['oriented', 'disoriented'] as const
export const GRADE3 = ['normal', 'reduced', 'absent'] as const
export const GRADE3P = ['present', 'reduced', 'absent'] as const
export const TONE = ['normal', 'reduced', 'spastic', 'rigid_leadpipe', 'rigid_cogwheel'] as const
export const WALK = ['normal', 'impaired', 'unable'] as const
export const MODALITIES = ['pain_temp', 'light_touch', 'vibration', 'proprioception'] as const
export const SENS = ['normal', 'hypo', 'anesthesia', 'hyper'] as const
export const ASHWORTH = ['0', '1', '1+', '2', '3', '4'] as const
export const NWEAK = ['normal', 'weak'] as const
export const DIRS = ['none', 'L', 'R'] as const
export const SEGMENTS = [
  'C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8',
  'T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10', 'T11', 'T12',
  'L1', 'L2', 'L3', 'L4', 'L5', 'S1', 'S2', 'S3', 'S4', 'S5',
] as const
export const DERMATOMES = SEGMENTS.filter((s) => s !== 'C1')
/** Nerve territories come from the contract ($defs.nerveTerritory) so new ones appear without code changes. */
export const NERVES: readonly string[] = (schema as any).$defs.nerveTerritory.enum
export const NERVE_LABELS: Record<string, Txt> = {
  'n.axillary': t('N. axilar', 'Axillary n.'),
  'n.musculocutaneous': t('N. musculocutáneo', 'Musculocutaneous n.'),
  'n.radial_superficial': t('N. radial superficial', 'Superficial radial n.'),
  'n.medial_antebrachial_cutaneous': t('N. cutáneo medial del antebrazo', 'Medial antebrachial cutaneous n.'),
  'n.median': t('N. mediano', 'Median n.'),
  'n.ulnar': t('N. cubital', 'Ulnar n.'),
  'n.ulnar_dorsal_cutaneous': t('Rama cutánea dorsal del cubital', 'Dorsal cutaneous branch of ulnar n.'),
  'n.median_palmar_cutaneous': t('Rama cutánea palmar del mediano', 'Palmar cutaneous branch of median n.'),
  'n.lateral_femoral_cutaneous': t('N. femorocutáneo lateral', 'Lateral femoral cutaneous n.'),
  'n.femoral_saphenous': t('N. femoral / safeno', 'Femoral / saphenous n.'),
  'n.obturator': t('N. obturador', 'Obturator n.'),
  'n.superficial_peroneal': t('N. peroneo superficial', 'Superficial peroneal n.'),
  'n.deep_peroneal': t('N. peroneo profundo', 'Deep peroneal n.'),
  'n.sural': t('N. sural', 'Sural n.'),
  'n.tibial_plantar': t('N. tibial (planta)', 'Tibial n. (sole)'),
}
export const MODALITY_LABELS: Record<string, Txt> = {
  pain_temp: t('Termoalgésica', 'Pain / temperature'),
  light_touch: t('Táctil', 'Light touch'),
  vibration: t('Vibratoria', 'Vibration'),
  proprioception: t('Posicional', 'Proprioception'),
}

// ---------- helpers ----------
export type Opt = Partial<Field>
export const f = (ptr: string, label: Txt, control: Field['control'], options?: readonly string[], o: Opt = {}): Field =>
  ({ ptr, label, control, options, ...o })
export const presence = (ptr: string, label: Txt, o: Opt = {}) => f(ptr, label, 'seg', PRESENCE, { normal: 'absent', ...o })
export const mrcF = (ptr: string, label: Txt, o: Opt = {}) =>
  f(ptr, label, 'mrc', MRC, { normal: '5', severe: ['0', '1', '2', '2+', '3-', '3', '3+'], ...o })
/** Neuropsychology item (✓ Normal; ✗ then Leve/Moderada/Grave). */
export const sevF = (ptr: string, label: Txt, o: Opt = {}) =>
  f(ptr, label, 'seg', SEVERITY, { normal: 'intact', severe: ['severe'], optLabels: SEVERITY_LABELS, ...o })
/** ROT labels (MedBot §1.2): the amber values show their meaning, never just "Alterado". */
export const DTR_LABELS: Record<string, Txt> = {
  '0': t('Ausente', 'Absent'), '1+': t('Disminuido', 'Diminished'), '2+': t('Normal', 'Normal'), '3+': t('Vivo', 'Brisk'), '4+': t('Muy vivo', 'Very brisk'),
}
export const dtrF = (ptr: string, label: Txt, o: Opt = {}) => f(ptr, label, 'dtr', DTR, { normal: '2+', severe: ['0', '4+'], optLabels: DTR_LABELS, ...o })

// ---------- muscles ----------
export const MUSCLES: { id: string; label: Txt; more?: string }[] = [
  { id: 'shoulder_abduction', label: t('Abducción de hombro', 'Shoulder abduction') },
  { id: 'elbow_flexion', label: t('Flexión de codo', 'Elbow flexion') },
  { id: 'elbow_extension', label: t('Extensión de codo', 'Elbow extension') },
  { id: 'wrist_extension', label: t('Extensión de muñeca', 'Wrist extension') },
  { id: 'finger_flexion', label: t('Flexión de dedos', 'Finger flexion') },
  { id: 'finger_abduction', label: t('Abducción de dedos', 'Finger abduction') },
  { id: 'hip_flexion', label: t('Flexión de cadera', 'Hip flexion') },
  { id: 'knee_extension', label: t('Extensión de rodilla', 'Knee extension') },
  { id: 'knee_flexion', label: t('Flexión de rodilla', 'Knee flexion') },
  { id: 'ankle_dorsiflexion', label: t('Dorsiflexión de tobillo', 'Ankle dorsiflexion') },
  { id: 'ankle_plantarflexion', label: t('Flexión plantar', 'Ankle plantarflexion') },
  { id: 'hallux_extension', label: t('Extensión del primer dedo', 'Hallux extension') },
  { id: 'neck_flexion', label: t('Flexión de cuello', 'Neck flexion'), more: 'neck' },
  { id: 'neck_extension', label: t('Extensión de cuello', 'Neck extension'), more: 'neck' },
  { id: 'shoulder_initial_abduction', label: t('Abducción inicial de hombro', 'Initial shoulder abduction'), more: 'shoulder' },
  { id: 'shoulder_adduction', label: t('Aducción de hombro', 'Shoulder adduction'), more: 'shoulder' },
  { id: 'shoulder_external_rotation', label: t('Rotación externa de hombro', 'Shoulder external rotation'), more: 'shoulder' },
  { id: 'scapular_protraction', label: t('Protracción escapular', 'Scapular protraction'), more: 'shoulder' },
  { id: 'forearm_pronation', label: t('Pronación', 'Forearm pronation'), more: 'hand' },
  { id: 'forearm_supination', label: t('Supinación', 'Forearm supination'), more: 'hand' },
  { id: 'wrist_flexion', label: t('Flexión de muñeca', 'Wrist flexion'), more: 'hand' },
  { id: 'finger_extension', label: t('Extensión de dedos', 'Finger extension'), more: 'hand' },
  { id: 'finger_flexion_median', label: t('Flexión de dedos (mediano)', 'Finger flexion (median)'), more: 'hand' },
  { id: 'finger_flexion_ulnar', label: t('Flexión de dedos (cubital)', 'Finger flexion (ulnar)'), more: 'hand' },
  { id: 'elbow_flexion_brachioradialis', label: t('Flexión de codo (braquiorradial)', 'Elbow flexion (brachioradialis)'), more: 'hand' },
  { id: 'wrist_flexion_ulnar', label: t('Flexión cubital de muñeca', 'Ulnar wrist flexion'), more: 'hand' },
  { id: 'thumb_abduction', label: t('Abducción del pulgar', 'Thumb abduction'), more: 'hand' },
  { id: 'thumb_extension', label: t('Extensión del pulgar', 'Thumb extension'), more: 'hand' },
  { id: 'thumb_flexion', label: t('Flexión del pulgar', 'Thumb flexion'), more: 'hand' },
  { id: 'hip_extension', label: t('Extensión de cadera', 'Hip extension'), more: 'hip' },
  { id: 'hip_abduction', label: t('Abducción de cadera', 'Hip abduction'), more: 'hip' },
  { id: 'hip_adduction', label: t('Aducción de cadera', 'Hip adduction'), more: 'hip' },
  { id: 'ankle_inversion', label: t('Inversión de tobillo', 'Ankle inversion'), more: 'hip' },
  { id: 'ankle_eversion', label: t('Eversión de tobillo', 'Ankle eversion'), more: 'hip' },
]
export const UPPER_DEFAULT = ['shoulder_abduction', 'elbow_flexion', 'elbow_extension', 'wrist_extension', 'finger_flexion', 'finger_abduction']
export const LOWER_DEFAULT = ['hip_flexion', 'knee_extension', 'knee_flexion', 'ankle_dorsiflexion', 'ankle_plantarflexion', 'hallux_extension']
export const MORE_GROUPS: Record<string, Txt> = {
  neck: t('Cuello', 'Neck'),
  shoulder: t('Hombro y escápula', 'Shoulder and scapula'),
  hand: t('Antebrazo y mano', 'Forearm and hand'),
  hip: t('Cadera y pie', 'Hip and foot'),
}

export const DTRS: { id: string; label: Txt; more?: boolean }[] = [
  { id: 'biceps', label: t('Bicipital', 'Biceps') },
  { id: 'brachioradialis', label: t('Estilorradial', 'Brachioradialis') },
  { id: 'triceps', label: t('Tricipital', 'Triceps') },
  { id: 'patellar', label: t('Rotuliano', 'Patellar') },
  { id: 'achilles', label: t('Aquíleo', 'Achilles') },
  { id: 'finger_flexor', label: t('Flexor de los dedos', 'Finger flexor'), more: true },
  { id: 'adductor', label: t('Aductor', 'Adductor'), more: true },
  { id: 'medial_hamstring', label: t('Isquiotibial medial', 'Medial hamstring'), more: true },
  { id: 'tibialis_posterior', label: t('Tibial posterior', 'Tibialis posterior'), more: true },
]
export const DTR_DEFAULT = DTRS.filter((d) => !d.more).map((d) => d.id)

export const isHomonymous = (get: (p: string) => Value | undefined) =>
  String(get('/cranial_nerves/II/visual_fields/pattern') ?? '').startsWith('homonymous')
export const needsEye = (get: (p: string) => Value | undefined) =>
  ['monocular_loss', 'central_scotoma', 'altitudinal_superior', 'altitudinal_inferior'].includes(String(get('/cranial_nerves/II/visual_fields/pattern') ?? ''))
export const hasVFDeficit = (get: (p: string) => Value | undefined) => {
  const p = get('/cranial_nerves/II/visual_fields/pattern'); return p !== undefined && p !== 'full'
}
export const sensF = (ptr: string, label: Txt, o: Opt = {}) => f(ptr, label, 'seg', SENS, { normal: 'normal', severe: ['anesthesia'], ...o })
