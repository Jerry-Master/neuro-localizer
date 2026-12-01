// Field catalog for exam schema 0.3.0 (algo/schema/exam.schema.json).
// Every leaf the schema accepts is reachable from here; test/catalog.test.ts checks it against the schema.
import type { Compound, Field, Group, Section, Txt, Value } from './types'
import { SEVERITY, SEVERITY_LABELS, t } from './values'
import schema from '../../../algo/schema/exam.schema.json'

/** Taken from the contract itself so a schema bump does not need a code change here. */
export const SCHEMA_VERSION: string = (schema as any).properties.schema_version.const
export const UI_VERSION = '0.1.0'

// ---------- enums (mirrors of schema $defs) ----------
export const MRC = ['0', '1', '2', '2+', '3-', '3', '3+', '4-', '4', '4+', '5-', '5'] as const
export const DTR = ['0', '1+', '2+', '3+', '4+'] as const
const PRESENCE = ['absent', 'present'] as const
const INTACT = ['intact', 'impaired'] as const
const ORIENTED = ['oriented', 'disoriented'] as const
const GRADE3 = ['normal', 'reduced', 'absent'] as const
const GRADE3P = ['present', 'reduced', 'absent'] as const
const TONE = ['normal', 'reduced', 'spastic', 'rigid_leadpipe', 'rigid_cogwheel'] as const
const WALK = ['normal', 'impaired', 'unable'] as const
export const MODALITIES = ['pain_temp', 'light_touch', 'vibration', 'proprioception'] as const
const SENS = ['normal', 'hypo', 'anesthesia', 'hyper'] as const
const ASHWORTH = ['0', '1', '1+', '2', '3', '4'] as const
const NWEAK = ['normal', 'weak'] as const
const DIRS = ['none', 'L', 'R'] as const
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
type Opt = Partial<Field>
const f = (ptr: string, label: Txt, control: Field['control'], options?: readonly string[], o: Opt = {}): Field =>
  ({ ptr, label, control, options, ...o })
const presence = (ptr: string, label: Txt, o: Opt = {}) => f(ptr, label, 'seg', PRESENCE, { normal: 'absent', ...o })
const mrcF = (ptr: string, label: Txt, o: Opt = {}) =>
  f(ptr, label, 'mrc', MRC, { normal: '5', severe: ['0', '1', '2', '2+', '3-', '3', '3+'], ...o })
/** Neuropsychology item (✓ Normal; ✗ then Leve/Moderada/Grave). */
const sevF = (ptr: string, label: Txt, o: Opt = {}) =>
  f(ptr, label, 'seg', SEVERITY, { normal: 'intact', severe: ['severe'], optLabels: SEVERITY_LABELS, ...o })
/** ROT labels (MedBot §1.2): the amber values show their meaning, never just "Alterado". */
export const DTR_LABELS: Record<string, Txt> = {
  '0': t('Ausente', 'Absent'), '1+': t('Disminuido', 'Diminished'), '2+': t('Normal', 'Normal'), '3+': t('Vivo', 'Brisk'), '4+': t('Muy vivo', 'Very brisk'),
}
const dtrF = (ptr: string, label: Txt, o: Opt = {}) => f(ptr, label, 'dtr', DTR, { normal: '2+', severe: ['0', '4+'], optLabels: DTR_LABELS, ...o })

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
const MORE_GROUPS: Record<string, Txt> = {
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

const isHomonymous = (get: (p: string) => Value | undefined) =>
  String(get('/cranial_nerves/II/visual_fields/pattern') ?? '').startsWith('homonymous')
const needsEye = (get: (p: string) => Value | undefined) =>
  ['monocular_loss', 'central_scotoma', 'altitudinal_superior', 'altitudinal_inferior'].includes(String(get('/cranial_nerves/II/visual_fields/pattern') ?? ''))
const hasVFDeficit = (get: (p: string) => Value | undefined) => {
  const p = get('/cranial_nerves/II/visual_fields/pattern'); return p !== undefined && p !== 'full'
}

// ---------- sections ----------
const mental: Section = {
  id: 'mental', title: t('Estado mental, lenguaje y habla', 'Mental status, language and speech'),
  shortcut: t('Todo normal en este apartado', 'All normal in this section'),
  groups: [
    {
      id: 'mental.main', fields: [
        f('/mental_status/consciousness', t('Nivel de consciencia', 'Level of consciousness'), 'seg', ['alert', 'drowsy', 'stupor', 'coma'], { normal: 'alert', severe: ['stupor', 'coma'] }),
        f('/mental_status/orientation/person', t('Orientación en persona', 'Oriented to person'), 'seg', ORIENTED, { normal: 'oriented' }),
        f('/mental_status/orientation/place', t('Orientación en lugar', 'Oriented to place'), 'seg', ORIENTED, { normal: 'oriented' }),
        f('/mental_status/orientation/time', t('Orientación en tiempo', 'Oriented to time'), 'seg', ORIENTED, { normal: 'oriented' }),
        f('/mental_status/language/fluency', t('Fluencia del lenguaje', 'Speech fluency'), 'seg', ['fluent', 'nonfluent', 'mute'], { normal: 'fluent' }),
        f('/mental_status/language/comprehension', t('Comprensión', 'Comprehension'), 'seg', INTACT, { normal: 'intact' }),
        f('/mental_status/language/repetition', t('Repetición', 'Repetition'), 'seg', INTACT, { normal: 'intact' }),
        f('/mental_status/language/naming', t('Denominación', 'Naming'), 'seg', INTACT, { normal: 'intact' }),
        f('/mental_status/language/aphasia_type', t('Tipo de afasia', 'Aphasia type'), 'select',
          ['none', 'broca', 'wernicke', 'global', 'conduction', 'transcortical_motor', 'transcortical_sensory', 'mixed_transcortical', 'anomic', 'unclassified'],
          {
            normal: 'none', optLabels: {
              none: t('Sin afasia', 'No aphasia'), broca: t('Broca', 'Broca'), wernicke: t('Wernicke', 'Wernicke'), global: t('Global', 'Global'),
              conduction: t('De conducción', 'Conduction'), transcortical_motor: t('Transcortical motora', 'Transcortical motor'),
              transcortical_sensory: t('Transcortical sensitiva', 'Transcortical sensory'), mixed_transcortical: t('Transcortical mixta', 'Mixed transcortical'),
              anomic: t('Anómica', 'Anomic'), unclassified: t('No clasificable', 'Unclassified'),
            },
          }),
        presence('/speech/dysarthria', t('Disartria', 'Dysarthria')),
      ],
    },
    {
      id: 'mental.more', more: true, fields: [
        f('/mental_status/gcs', t('Glasgow', 'Glasgow Coma Scale'), 'number', undefined, { min: 3, max: 15, normal: 15 }),
        f('/mental_status/orientation/situation', t('Orientación en situación', 'Oriented to situation'), 'seg', ORIENTED, { normal: 'oriented' }),
        f('/mental_status/orientation/count', t('Esferas orientadas (0–4)', 'Orientation count (0–4)'), 'number', undefined, { min: 0, max: 4, neutral: [0, 1, 2, 3, 4] }),
        f('/mental_status/language/reading', t('Lectura', 'Reading'), 'seg', INTACT, { normal: 'intact' }),
        f('/mental_status/language/writing', t('Escritura', 'Writing'), 'seg', INTACT, { normal: 'intact' }),
        f('/mental_status/language/dominant_hemisphere', t('Hemisferio dominante (lenguaje)', 'Language-dominant hemisphere'), 'seg', ['L', 'R', 'bilateral', 'unknown'],
          { neutral: ['L', 'R', 'bilateral', 'unknown'], optLabels: { L: t('Izquierdo', 'Left'), R: t('Derecho', 'Right') } }),
        f('/meta/handedness', t('Lateralidad manual', 'Handedness'), 'seg', ['right', 'left', 'ambidextrous', 'unknown'],
          { neutral: ['right', 'left', 'ambidextrous', 'unknown'], optLabels: { right: t('Diestro', 'Right'), left: t('Zurdo', 'Left'), ambidextrous: t('Ambidiestro', 'Ambidextrous') } }),
        f('/mental_status/neglect/side', t('Heminegligencia', 'Neglect'), 'seg', ['none', 'L', 'R'],
          { normal: 'none', optLabels: { none: t('No', 'None'), L: t('Izquierda', 'Left'), R: t('Derecha', 'Right') } }),
        f('/mental_status/neglect/modalities', t('Negligencia: modalidades', 'Neglect: modalities'), 'multi', ['visual', 'tactile', 'motor', 'auditory'],
          { requires: 'side', neutral: [], optLabels: { visual: t('Visual', 'Visual'), tactile: t('Táctil', 'Tactile'), motor: t('Motora', 'Motor'), auditory: t('Auditiva', 'Auditory') } }),
        presence('/mental_status/cortical_signs/anosognosia', t('Anosognosia', 'Anosognosia')),
        presence('/mental_status/cortical_signs/gerstmann', t('Síndrome de Gerstmann', 'Gerstmann syndrome')),
        f('/speech/dysarthria_type', t('Tipo de disartria', 'Dysarthria type'), 'select', ['spastic', 'flaccid', 'ataxic_scanning', 'hypokinetic', 'hyperkinetic', 'mixed'],
          {
            optLabels: {
              spastic: t('Espástica', 'Spastic'), flaccid: t('Flácida', 'Flaccid'), ataxic_scanning: t('Atáxica (escándida)', 'Ataxic (scanning)'),
              hypokinetic: t('Hipocinética', 'Hypokinetic'), hyperkinetic: t('Hipercinética', 'Hyperkinetic'), mixed: t('Mixta', 'Mixed'),
            },
          }),
        presence('/speech/apraxia_of_speech', t('Apraxia del habla', 'Apraxia of speech')),
        f('/meta/nihss', t('NIHSS (0–42)', 'NIHSS (0–42)'), 'number', undefined, { min: 0, max: 42, normal: 0 }),
      ],
    },
  ],
}

/** Domain = binary parent (overall) + optional breakdown. Children are indented and only shown once the parent is altered or a child has a value. */
const domain = (base: string, parent: Field, children: Field[]): Field[] => {
  const kids = children.map((c) => c.ptr)
  const show = (get: (p: string) => Value | undefined) => {
    const pv = get(`${base}/overall`)
    return (pv !== undefined && String(pv) !== String(parent.normal)) || kids.some((p) => get(p) !== undefined)
  }
  const par: Field = parent.normal === 'intact' ? { ...parent, options: ['intact', 'impaired'], severe: ['impaired'], optLabels: { intact: t('Normal', 'Normal'), impaired: t('Alterada', 'Altered') } } : parent
  return [par, ...children.map((c) => ({ ...c, child: true, direct: true, visibleIf: c.visibleIf ? (g: (p: string) => Value | undefined) => show(g) && c.visibleIf!(g) : show }))]
}
const RECOGNITION = ['improves', 'no_improvement'] as const
const MATERIAL = ['verbal', 'visual', 'both'] as const
const LIMBS = ['both', 'left_only', 'right_only'] as const
const cognition: Section = {
  id: 'cognition', title: t('Cognición', 'Cognition (neuropsychology)'),
  shortcut: t('Todo normal en este apartado', 'All normal in this section'),
  groups: [
    {
      id: 'cognition.attention', title: t('Atención (Sohlberg y Mateer → redes de Posner)', 'Attention (Sohlberg & Mateer → Posner networks)'), fields: domain('/mental_status/attention',
        sevF('/mental_status/attention/overall', t('Atención', 'Attention')), [
          sevF('/mental_status/attention/alertness', t('Alerta (arousal)', 'Alertness (arousal)')),
          sevF('/mental_status/attention/focused', t('Focalizada', 'Focused')),
          sevF('/mental_status/attention/sustained', t('Sostenida (mantenimiento)', 'Sustained (vigilance)')),
          sevF('/mental_status/attention/selective', t('Selectiva', 'Selective')),
          sevF('/mental_status/attention/alternating', t('Alternante', 'Alternating')),
          sevF('/mental_status/attention/divided', t('Dividida', 'Divided')),
        ]),
    },
    {
      id: 'cognition.memory', title: t('Memoria', 'Memory'), fields: domain('/mental_status/memory',
        sevF('/mental_status/memory/overall', t('Memoria', 'Memory')), [
          sevF('/mental_status/memory/immediate', t('Inmediata', 'Immediate')),
          sevF('/mental_status/memory/working', t('De trabajo', 'Working')),
          sevF('/mental_status/memory/short_term', t('A corto plazo (recuerdo diferido)', 'Short-term (delayed recall)')),
          sevF('/mental_status/memory/long_term', t('A largo plazo (remota)', 'Long-term (remote)')),
          sevF('/mental_status/memory/semantic', t('Semántica', 'Semantic')),
          sevF('/mental_status/memory/procedural', t('Procedimental', 'Procedural')),
          f('/mental_status/memory/recognition', t('Con claves o reconocimiento', 'With cues or recognition'), 'seg', RECOGNITION,
            { neutral: RECOGNITION, optLabels: { improves: t('Mejora', 'Improves'), no_improvement: t('No mejora', 'No improvement') } }),
          f('/mental_status/memory/material', t('Material afectado', 'Affected material'), 'seg', MATERIAL,
            { neutral: MATERIAL, optLabels: { verbal: t('Verbal', 'Verbal'), visual: t('Visual', 'Visual'), both: t('Ambos', 'Both') } }),
        ]),
    },
    {
      id: 'cognition.executive', title: t('Funciones ejecutivas', 'Executive functions'), fields: domain('/mental_status/executive',
        sevF('/mental_status/executive/overall', t('Funciones ejecutivas', 'Executive functions')), [
          sevF('/mental_status/executive/planning', t('Planificación', 'Planning')),
          sevF('/mental_status/executive/abstraction', t('Abstracción', 'Abstraction')),
          sevF('/mental_status/executive/judgment', t('Juicio', 'Judgment')),
          sevF('/mental_status/executive/phonemic_fluency', t('Fluencia fonética', 'Phonemic fluency')),
          sevF('/mental_status/executive/inhibition', t('Inhibición', 'Inhibition')),
          sevF('/mental_status/executive/flexibility', t('Flexibilidad cognitiva', 'Cognitive flexibility')),
          presence('/mental_status/executive/abulia', t('Abulia', 'Abulia')),
        ]),
    },
    {
      id: 'cognition.praxis', title: t('Praxias', 'Praxis'), fields: domain('/mental_status/praxis',
        presence('/mental_status/praxis/overall', t('Apraxia', 'Apraxia')), [
          presence('/mental_status/praxis/ideomotor', t('Ideomotora', 'Ideomotor')),
          f('/mental_status/praxis/ideomotor_limbs', t('Extremidades (ideomotora)', 'Limbs (ideomotor)'), 'seg', LIMBS,
            { neutral: LIMBS, visibleIf: (g) => g('/mental_status/praxis/ideomotor') === 'present',
              optLabels: { both: t('Ambas', 'Both'), left_only: t('Solo izquierda', 'Left only'), right_only: t('Solo derecha', 'Right only') } }),
          presence('/mental_status/praxis/ideational', t('Ideatoria', 'Ideational')),
          presence('/mental_status/praxis/constructional', t('Constructiva', 'Constructional')),
          presence('/mental_status/praxis/dressing', t('Del vestir', 'Dressing')),
          presence('/mental_status/praxis/buccofacial', t('Bucofacial', 'Buccofacial')),
        ]),
    },
    {
      id: 'cognition.visuospatial', title: t('Visuoespacial y visuoperceptivo', 'Visuospatial and visuoperceptual'), fields: domain('/mental_status/visuospatial',
        sevF('/mental_status/visuospatial/overall', t('Función visuoespacial', 'Visuospatial function')), [
          sevF('/mental_status/visuospatial/perception', t('Percepción visuoespacial', 'Visuospatial perception')),
          sevF('/mental_status/visuospatial/topographic', t('Orientación topográfica', 'Topographic orientation')),
          presence('/mental_status/visuospatial/object_agnosia', t('Agnosia visual de objetos', 'Visual object agnosia')),
          presence('/mental_status/visuospatial/prosopagnosia', t('Prosopagnosia', 'Prosopagnosia')),
          presence('/mental_status/visuospatial/simultanagnosia', t('Simultanagnosia (Bálint)', 'Simultanagnosia (Bálint)')),
          presence('/mental_status/visuospatial/optic_ataxia', t('Ataxia óptica (Bálint)', 'Optic ataxia (Bálint)')),
          presence('/mental_status/visuospatial/ocular_apraxia', t('Apraxia ocular (Bálint)', 'Ocular apraxia (Bálint)')),
        ]),
    },
  ],
}

const sensF = (ptr: string, label: Txt, o: Opt = {}) => f(ptr, label, 'seg', SENS, { normal: 'normal', severe: ['anesthesia'], ...o })
const vfOpt: Record<string, Txt> = {
  full: t('Normales', 'Full'), homonymous_hemianopia: t('Hemianopsia homónima', 'Homonymous hemianopia'),
  homonymous_superior_quadrantanopia: t('Cuadrantanopsia homónima superior', 'Homonymous superior quadrantanopia'),
  homonymous_inferior_quadrantanopia: t('Cuadrantanopsia homónima inferior', 'Homonymous inferior quadrantanopia'),
  bitemporal_hemianopia: t('Hemianopsia bitemporal', 'Bitemporal hemianopia'), binasal_hemianopia: t('Hemianopsia binasal', 'Binasal hemianopia'),
  monocular_loss: t('Pérdida monocular', 'Monocular loss'), central_scotoma: t('Escotoma central', 'Central scotoma'),
  altitudinal_superior: t('Altitudinal superior', 'Superior altitudinal'), altitudinal_inferior: t('Altitudinal inferior', 'Inferior altitudinal'),
  constricted: t('Constricción concéntrica', 'Constricted'),
}
const cranial: Section = {
  id: 'cranial', title: t('Pares craneales', 'Cranial nerves'),
  shortcut: t('Todo normal en este apartado', 'All normal in this section'),
  groups: [
    { id: 'cn.I', title: t('I · Olfato', 'I · Smell'), fields: [f('/cranial_nerves/I/smell/{S}', t('Olfato', 'Smell'), 'seg', GRADE3, { normal: 'normal', severe: ['absent'] })] },
    {
      id: 'cn.II', title: t('II · Visión', 'II · Vision'), fields: [
        f('/cranial_nerves/II/acuity/{S}', t('Agudeza visual', 'Visual acuity'), 'select', ['normal', 'reduced', 'light_perception', 'no_light_perception'],
          { normal: 'normal', severe: ['light_perception', 'no_light_perception'], optLabels: { light_perception: t('Percibe luz', 'Light perception'), no_light_perception: t('No percibe luz', 'No light perception') } }),
        f('/cranial_nerves/II/visual_fields/pattern', t('Campos visuales', 'Visual fields'), 'select', Object.keys(vfOpt), { normal: 'full', optLabels: vfOpt }),
        f('/cranial_nerves/II/visual_fields/hemifield', t('Hemicampo afectado', 'Affected hemifield'), 'seg', ['L', 'R'],
          { requires: 'pattern', neutral: ['L', 'R'], visibleIf: isHomonymous, optLabels: { L: t('Hemicampo izquierdo', 'Left hemifield'), R: t('Hemicampo derecho', 'Right hemifield') } }),
        f('/cranial_nerves/II/visual_fields/eye', t('Ojo afectado', 'Affected eye'), 'seg', ['L', 'R', 'bilateral'],
          { requires: 'pattern', neutral: ['L', 'R', 'bilateral'], visibleIf: needsEye, optLabels: { L: t('Izquierdo', 'Left'), R: t('Derecho', 'Right'), bilateral: t('Ambos', 'Both') } }),
        f('/cranial_nerves/II/visual_fields/macular_sparing', t('Respeto macular', 'Macular sparing'), 'bool', undefined, { requires: 'pattern', neutral: [true, false], visibleIf: hasVFDeficit }),
        f('/cranial_nerves/II/rapd', t('Defecto pupilar aferente', 'Relative afferent pupillary defect'), 'seg', ['none', 'L', 'R'],
          { normal: 'none', optLabels: { none: t('No', 'None'), L: t('Ojo izquierdo', 'Left eye'), R: t('Ojo derecho', 'Right eye') } }),
        f('/cranial_nerves/II/fundus/{S}', t('Fondo de ojo', 'Fundus'), 'seg', ['normal', 'papilledema', 'optic_atrophy', 'other'],
          { normal: 'normal', optLabels: { papilledema: t('Papiledema', 'Papilloedema'), optic_atrophy: t('Atrofia óptica', 'Optic atrophy'), other: t('Otro', 'Other') } }),
      ],
    },
    {
      id: 'cn.pupils', title: t('Pupilas y párpados', 'Pupils and eyelids'), fields: [
        f('/cranial_nerves/pupils/size/{S}', t('Tamaño pupilar', 'Pupil size'), 'seg', ['normal', 'miotic', 'mydriatic'], { normal: 'normal' }),
        f('/cranial_nerves/pupils/light_reaction/{S}', t('Reflejo fotomotor directo', 'Direct light reflex'), 'seg', ['brisk', 'sluggish', 'nonreactive'], { normal: 'brisk', severe: ['nonreactive'] }),
        f('/cranial_nerves/eyelids/ptosis/{S}', t('Ptosis', 'Ptosis'), 'seg', ['none', 'partial', 'complete'], { normal: 'none', severe: ['complete'] }),
      ],
    },
    {
      id: 'cn.eom', title: t('III, IV, VI · Motilidad ocular', 'III, IV, VI · Eye movements'), fields: [
        f('/cranial_nerves/eom/cn3_palsy/{S}', t('Paresia del III', 'CN III palsy'), 'seg', ['none', 'partial', 'complete'], { normal: 'none', severe: ['complete'] }),
        presence('/cranial_nerves/eom/cn4_palsy/{S}', t('Paresia del IV', 'CN IV palsy')),
        f('/cranial_nerves/eom/cn6_palsy/{S}', t('Paresia del VI', 'CN VI palsy'), 'seg', ['none', 'partial', 'complete'], { normal: 'none', severe: ['complete'] }),
        presence('/cranial_nerves/eom/ino/{S}', t('Oftalmoplejía internuclear (ojo que no aduce)', 'INO (eye failing to adduct)')),
        f('/cranial_nerves/eom/gaze_deviation', t('Desviación conjugada de la mirada', 'Conjugate gaze deviation'), 'seg', DIRS, { normal: 'none', dir: true }),
        f('/cranial_nerves/eom/horizontal_gaze_palsy', t('Parálisis de la mirada horizontal', 'Horizontal gaze palsy'), 'seg', ['none', 'L', 'R', 'bilateral'],
          { normal: 'none', optLabels: { none: t('No', 'None'), L: t('Hacia I', 'Leftward'), R: t('Hacia D', 'Rightward'), bilateral: t('Ambas', 'Both') } }),
        f('/cranial_nerves/eom/vertical_gaze_palsy', t('Parálisis de la mirada vertical', 'Vertical gaze palsy'), 'seg', ['none', 'upgaze', 'downgaze', 'both'],
          { normal: 'none', optLabels: { none: t('No', 'None'), upgaze: t('Supraversión', 'Upgaze'), downgaze: t('Infraversión', 'Downgaze'), both: t('Ambas', 'Both') } }),
        presence('/cranial_nerves/eom/skew_deviation', t('Desviación oblicua (skew)', 'Skew deviation')),
        f('/cranial_nerves/eom/diplopia', t('Diplopía', 'Diplopia'), 'select', ['absent', 'binocular_horizontal', 'binocular_vertical', 'monocular'],
          { normal: 'absent', optLabels: { absent: t('No', 'None'), binocular_horizontal: t('Binocular horizontal', 'Binocular horizontal'), binocular_vertical: t('Binocular vertical', 'Binocular vertical'), monocular: t('Monocular', 'Monocular') } }),
        presence('/cranial_nerves/eom/nystagmus/present', t('Nistagmo', 'Nystagmus')),
        f('/cranial_nerves/eom/nystagmus/type', t('Tipo de nistagmo', 'Nystagmus type'), 'select', ['horizontal', 'horizontal_torsional', 'vertical_upbeat', 'vertical_downbeat', 'torsional', 'gaze_evoked'],
          {
            requires: 'present', visibleIf: (g) => g('/cranial_nerves/eom/nystagmus/present') === 'present', optLabels: {
              horizontal: t('Horizontal', 'Horizontal'), horizontal_torsional: t('Horizontal-rotatorio', 'Horizontal-torsional'), vertical_upbeat: t('Vertical hacia arriba', 'Upbeat'),
              vertical_downbeat: t('Vertical hacia abajo', 'Downbeat'), torsional: t('Rotatorio', 'Torsional'), gaze_evoked: t('Evocado por la mirada', 'Gaze-evoked'),
            },
          }),
        f('/cranial_nerves/eom/nystagmus/fast_phase', t('Fase rápida', 'Fast phase'), 'select', ['L', 'R', 'direction_changing', 'up', 'down'],
          {
            requires: 'present', visibleIf: (g) => g('/cranial_nerves/eom/nystagmus/present') === 'present', optLabels: {
              L: t('Hacia I', 'Leftward'), R: t('Hacia D', 'Rightward'), direction_changing: t('Cambia de dirección', 'Direction-changing'), up: t('Hacia arriba', 'Up'), down: t('Hacia abajo', 'Down'),
            },
          }),
      ],
    },
    {
      id: 'cn.V', title: t('V · Trigémino', 'V · Trigeminal'), fields: [
        ...(['V1', 'V2', 'V3'] as const).flatMap((b) => [
          sensF(`/cranial_nerves/V/sensation/light_touch/${b}/{S}`, t(`Sensibilidad táctil ${b}`, `Light touch ${b}`)),
          sensF(`/cranial_nerves/V/sensation/pain_temp/${b}/{S}`, t(`Sensibilidad termoalgésica ${b}`, `Pain/temperature ${b}`)),
        ]),
        f('/cranial_nerves/V/corneal_reflex/{S}', t('Reflejo corneal', 'Corneal reflex'), 'seg', GRADE3, { normal: 'normal', severe: ['absent'] }),
        f('/cranial_nerves/V/jaw_motor/{S}', t('Masticación', 'Jaw strength'), 'seg', NWEAK, { normal: 'normal' }),
      ],
    },
    {
      id: 'cn.VII', title: t('VII · Paresia facial', 'VII · Facial palsy'),
      presets: [
        { id: 'central', label: t('Central', 'Central'), help: t('Tercio inferior débil; frente y cierre ocular normales (lesión del lado opuesto)', 'Lower face weak; forehead and eye closure normal (opposite-side lesion)'),
          values: { '/cranial_nerves/VII/lower_face/{S}': 'weak', '/cranial_nerves/VII/forehead/{S}': 'normal', '/cranial_nerves/VII/eye_closure/{S}': 'normal' } },
        { id: 'peripheral', label: t('Periférica', 'Peripheral'), help: t('Frente y tercio inferior débiles (el cierre ocular se deja como está)', 'Forehead and lower face weak (eye closure left as is)'),
          values: { '/cranial_nerves/VII/lower_face/{S}': 'weak', '/cranial_nerves/VII/forehead/{S}': 'weak' } },
        { id: 'complete', label: t('Completa', 'Complete'), help: t('Frente, cierre ocular y tercio inferior débiles', 'Forehead, eye closure and lower face weak'),
          values: { '/cranial_nerves/VII/lower_face/{S}': 'weak', '/cranial_nerves/VII/forehead/{S}': 'weak', '/cranial_nerves/VII/eye_closure/{S}': 'weak' } },
      ],
      fields: [
        f('/cranial_nerves/VII/forehead/{S}', t('Frente', 'Forehead'), 'seg', NWEAK, { normal: 'normal' }),
        f('/cranial_nerves/VII/eye_closure/{S}', t('Cierre ocular', 'Eye closure'), 'seg', NWEAK, { normal: 'normal' }),
        f('/cranial_nerves/VII/lower_face/{S}', t('Tercio inferior', 'Lower face'), 'seg', NWEAK, { normal: 'normal' }),
      ],
    },
    {
      id: 'cn.VIII', title: t('VIII · Audición', 'VIII · Hearing'), fields: [
        f('/cranial_nerves/VIII/hearing/{S}', t('Audición', 'Hearing'), 'seg', GRADE3, { normal: 'normal', severe: ['absent'] }),
        f('/cranial_nerves/VIII/weber', t('Weber', 'Weber'), 'seg', ['midline', 'lateralizes_L', 'lateralizes_R'],
          { normal: 'midline', optLabels: { midline: t('Centrado', 'Midline'), lateralizes_L: t('Lateraliza a I', 'Lateralizes left'), lateralizes_R: t('Lateraliza a D', 'Lateralizes right') } }),
        f('/cranial_nerves/VIII/rinne/{S}', t('Rinne', 'Rinne'), 'seg', ['positive', 'negative'], { normal: 'positive' }),
      ],
    },
    {
      id: 'cn.IX', title: t('IX–XII · Pares bajos', 'IX–XII · Lower cranial nerves'), fields: [
        f('/cranial_nerves/IX_X/palate_elevation/{S}', t('Elevación del velo del paladar', 'Palate elevation'), 'seg', NWEAK, { normal: 'normal' }),
        f('/cranial_nerves/IX_X/uvula_deviation', t('Desviación de la úvula', 'Uvula deviation'), 'seg', DIRS, { normal: 'none', dir: true }),
        f('/cranial_nerves/IX_X/gag/{S}', t('Reflejo nauseoso', 'Gag reflex'), 'seg', GRADE3, { normal: 'normal' }),
        presence('/cranial_nerves/IX_X/dysphagia', t('Disfagia', 'Dysphagia')),
        presence('/cranial_nerves/IX_X/dysphonia', t('Disfonía', 'Dysphonia')),
        mrcF('/cranial_nerves/XI/scm/{S}', t('XI · Esternocleidomastoideo', 'XI · Sternocleidomastoid')),
        mrcF('/cranial_nerves/XI/trapezius/{S}', t('XI · Trapecio', 'XI · Trapezius')),
        f('/cranial_nerves/XII/deviation', t('XII · Desviación de la lengua', 'XII · Tongue deviation'), 'seg', DIRS, { normal: 'none', dir: true }),
        presence('/cranial_nerves/XII/atrophy/{S}', t('XII · Atrofia lingual', 'XII · Tongue atrophy')),
        presence('/cranial_nerves/XII/fasciculations', t('XII · Fasciculaciones linguales', 'XII · Tongue fasciculations')),
      ],
    },
    {
      id: 'cn.more', more: true, fields: [
        f('/cranial_nerves/pupils/size_mm/{S}', t('Diámetro pupilar', 'Pupil diameter'), 'number', undefined, { min: 1, max: 9, step: 0.5, unit: t('mm', 'mm'), neutral: [] }),
        f('/cranial_nerves/pupils/anisocoria_mm', t('Anisocoria', 'Anisocoria'), 'number', undefined, { min: 0, max: 8, step: 0.5, unit: t('mm', 'mm'), normal: 0 }),
        f('/cranial_nerves/pupils/anisocoria_greater_in', t('Anisocoria mayor con', 'Anisocoria greater in'), 'seg', ['none', 'light', 'dark'],
          { normal: 'none', optLabels: { none: t('Igual', 'Equal'), light: t('Luz', 'Light'), dark: t('Oscuridad', 'Dark') } }),
        f('/cranial_nerves/pupils/accommodation/{S}', t('Reflejo de acomodación', 'Accommodation (near) reaction'), 'seg', ['brisk', 'sluggish', 'nonreactive'], { normal: 'brisk', severe: ['nonreactive'] }),
        f('/cranial_nerves/II/acuity_measured/{S}', t('Agudeza visual medida (Snellen o decimal)', 'Measured visual acuity (Snellen or decimal)'), 'measure', undefined, { neutral: [] }),
        f('/cranial_nerves/pupils/light_reaction_consensual/{S}', t('Reflejo consensual', 'Consensual light reflex'), 'seg', ['brisk', 'sluggish', 'nonreactive'], { normal: 'brisk', severe: ['nonreactive'] }),
        presence('/cranial_nerves/II/visual_extinction', t('Extinción visual', 'Visual extinction')),
        f('/cranial_nerves/V/jaw_deviation', t('Desviación mandibular', 'Jaw deviation'), 'seg', DIRS, { normal: 'none', dir: true }),
        presence('/cranial_nerves/VII/automatic_voluntary_dissociation/{S}', t('Disociación automático-voluntaria (VII)', 'Automatic-voluntary dissociation (VII)')),
        f('/cranial_nerves/VII/taste_anterior/{S}', t('Gusto (2/3 anteriores)', 'Taste (anterior 2/3)'), 'seg', GRADE3, { normal: 'normal' }),
        presence('/cranial_nerves/VII/hyperacusis/{S}', t('Hiperacusia', 'Hyperacusis')),
        f('/cranial_nerves/VIII/head_impulse/{S}', t('Impulso cefálico', 'Head impulse test'), 'seg', ['normal', 'abnormal'], { normal: 'normal', optLabels: { abnormal: t('Patológico', 'Abnormal') } }),
      ],
    },
  ],
}

const toneLabels: Record<string, Txt> = {
  reduced: t('Hipotonía', 'Reduced'), spastic: t('Espástico', 'Spastic'), rigid_leadpipe: t('Rigidez en tubo de plomo', 'Lead-pipe rigidity'), rigid_cogwheel: t('Rigidez en rueda dentada', 'Cogwheel rigidity'),
}
const motor: Section = {
  id: 'motor', title: t('Fuerza y tono (motor)', 'Strength and tone (motor)'),
  shortcut: t('Fuerza 5 en todos los grupos visibles', 'Strength 5 in all visible groups'),
  groups: [
    { id: 'motor.upper', title: t('Miembros superiores (MRC)', 'Upper limbs (MRC)'), fields: MUSCLES.filter((m) => UPPER_DEFAULT.includes(m.id)).map((m) => mrcF(`/motor/groups/${m.id}/{S}`, m.label)) },
    { id: 'motor.lower', title: t('Miembros inferiores (MRC)', 'Lower limbs (MRC)'), fields: MUSCLES.filter((m) => LOWER_DEFAULT.includes(m.id)).map((m) => mrcF(`/motor/groups/${m.id}/{S}`, m.label)) },
    {
      id: 'motor.tone', title: t('Tono y maniobras', 'Tone and drift'), fields: [
        f('/motor/tone/upper_limb/{S}', t('Tono MMSS', 'Tone, upper limb'), 'select', TONE, { normal: 'normal', optLabels: toneLabels }),
        f('/motor/tone/lower_limb/{S}', t('Tono MMII', 'Tone, lower limb'), 'select', TONE, { normal: 'normal', optLabels: toneLabels }),
        f('/motor/maintenance/arm/{S}', t('Barré / pronación (MMSS)', 'Arm drift'), 'select', ['none', 'pronator_drift', 'downward_drift', 'upward_lateral_drift'],
          { normal: 'none', optLabels: { none: t('Sin claudicación', 'No drift'), pronator_drift: t('Pronación', 'Pronator drift'), downward_drift: t('Claudica hacia abajo', 'Downward drift'), upward_lateral_drift: t('Hacia arriba y fuera', 'Upward-lateral drift') } }),
        f('/motor/maintenance/leg/{S}', t('Mingazzini (MMII)', 'Leg drift'), 'seg', ['none', 'downward_drift'],
          { normal: 'none', optLabels: { none: t('Sin claudicación', 'No drift'), downward_drift: t('Claudica', 'Drift') } }),
      ],
    },
    ...Object.entries(MORE_GROUPS).map(([g, title]): Group => ({
      id: `motor.more.${g}`, title, more: true,
      fields: MUSCLES.filter((m) => m.more === g).map((m) => mrcF(`/motor/groups/${m.id}/{S}`, m.label)),
    })),
    {
      id: 'motor.more.other', title: t('Espasticidad y otros', 'Spasticity and other'), more: true, fields: [
        f('/motor/ashworth/upper_limb/{S}', t('Ashworth modificada MMSS', 'Modified Ashworth, upper limb'), 'seg', ASHWORTH, { normal: '0', severe: ['2', '3', '4'] }),
        f('/motor/ashworth/lower_limb/{S}', t('Ashworth modificada MMII', 'Modified Ashworth, lower limb'), 'seg', ASHWORTH, { normal: '0', severe: ['2', '3', '4'] }),
        presence('/motor/scapular_winging/{S}', t('Escápula alada', 'Scapular winging')),
      ],
    },
    { id: 'motor.more.atrophy', title: t('Atrofia', 'Atrophy'), more: true, fields: MUSCLES.map((m) => presence(`/motor/atrophy/${m.id}/{S}`, m.label)) },
    { id: 'motor.more.fasc', title: t('Fasciculaciones', 'Fasciculations'), more: true, fields: MUSCLES.map((m) => presence(`/motor/fasciculations/${m.id}/{S}`, m.label)) },
  ],
}

const PYR: [string, Txt][] = [
  ['hoffmann', t('Hoffmann', 'Hoffmann')], ['chaddock', t('Chaddock', 'Chaddock')], ['oppenheim', t('Oppenheim', 'Oppenheim')],
  ['gordon', t('Gordon', 'Gordon')], ['rossolimo', t('Rossolimo', 'Rossolimo')], ['schaeffer', t('Schaeffer', 'Schaeffer')],
]
const reflexes: Section = {
  id: 'reflexes', title: t('Reflejos', 'Reflexes'),
  shortcut: t('Todo normal en este apartado', 'All normal in this section'),
  groups: [
    { id: 'rfx.dtr', title: t('Osteotendinosos (0–4+)', 'Deep tendon (0–4+)'), fields: DTRS.filter((d) => !d.more).map((d) => dtrF(`/reflexes/deep_tendon/${d.id}/{S}`, d.label)) },
    {
      id: 'rfx.plantar', title: t('Cutáneo-plantar', 'Plantar response'), fields: [
        f('/reflexes/plantar/{S}/response', t('Respuesta plantar', 'Plantar response'), 'seg', ['flexor', 'extensor', 'mute', 'equivocal', 'not_obtainable'],
          { normal: 'flexor', severe: ['extensor'], neutral: ['mute', 'equivocal', 'not_obtainable'] }),
        f('/reflexes/plantar/{S}/inferred', t('Plantar inferido del texto', 'Plantar inferred from text'), 'hidden', undefined, { requires: 'response', neutral: [true, false] }),
      ],
    },
    {
      id: 'rfx.more.dtr', title: t('Otros reflejos osteotendinosos', 'Other deep tendon reflexes'), more: true, fields: [
        ...DTRS.filter((d) => d.more).map((d) => dtrF(`/reflexes/deep_tendon/${d.id}/{S}`, d.label)),
        dtrF('/reflexes/jaw_jerk', t('Mandibular (maseterino)', 'Jaw jerk')),
      ],
    },
    {
      id: 'rfx.more.clonus', title: t('Clonus', 'Clonus'), more: true, fields: [
        ...(['ankle', 'patellar'] as const).flatMap((c) => [
          f(`/reflexes/clonus/${c}/{S}/state`, c === 'ankle' ? t('Clonus aquíleo', 'Ankle clonus') : t('Clonus rotuliano', 'Patellar clonus'), 'seg', ['absent', 'unsustained', 'sustained'],
            { normal: 'absent', severe: ['sustained'] }),
          f(`/reflexes/clonus/${c}/{S}/beats`, c === 'ankle' ? t('Clonus aquíleo: sacudidas', 'Ankle clonus: beats') : t('Clonus rotuliano: sacudidas', 'Patellar clonus: beats'), 'number', undefined,
            { min: 0, max: 99, requires: 'state', neutral: [] }),
        ]),
      ],
    },
    { id: 'rfx.more.pyr', title: t('Signos piramidales', 'Pyramidal signs'), more: true, fields: PYR.map(([id, label]) => presence(`/reflexes/pyramidal_signs/${id}/{S}`, label)) },
    {
      id: 'rfx.more.sup', title: t('Superficiales', 'Superficial reflexes'), more: true, fields: [
        f('/reflexes/superficial/abdominal_upper/{S}', t('Cutaneoabdominal superior', 'Upper abdominal'), 'seg', GRADE3P, { normal: 'present' }),
        f('/reflexes/superficial/abdominal_lower/{S}', t('Cutaneoabdominal inferior', 'Lower abdominal'), 'seg', GRADE3P, { normal: 'present' }),
        f('/reflexes/superficial/cremasteric/{S}', t('Cremastérico', 'Cremasteric'), 'seg', GRADE3P, { normal: 'present' }),
        f('/reflexes/superficial/anal/{S}', t('Anal', 'Anal'), 'seg', GRADE3P, { normal: 'present' }),
        f('/reflexes/superficial/bulbocavernosus/{S}', t('Bulbocavernoso', 'Bulbocavernosus'), 'seg', GRADE3P, { normal: 'present' }),
      ],
    },
    {
      id: 'rfx.more.reinf', title: t('Obtenido con refuerzo (Jendrassik)', 'Obtained with reinforcement'), more: true,
      fields: DTRS.map((d) => f(`/reflexes/reinforced/${d.id}/{S}`, d.label, 'bool', undefined, { neutral: [true, false] })),
    },
    {
      id: 'rfx.more.frontal', title: t('Liberación frontal', 'Frontal release signs'), more: true, fields: [
        presence('/reflexes/frontal_release/grasp/{S}', t('Prensión', 'Grasp')),
        presence('/reflexes/frontal_release/palmomental/{S}', t('Palmomentoniano', 'Palmomental')),
        presence('/reflexes/frontal_release/snout', t('Hociqueo', 'Snout')),
        presence('/reflexes/frontal_release/sucking', t('Succión', 'Sucking')),
        presence('/reflexes/frontal_release/glabellar', t('Glabelar', 'Glabellar')),
      ],
    },
  ],
}

const nerveLabel = (r: string): Txt => NERVE_LABELS[r] ?? t('Territorio nervioso', 'Nerve territory')
const regionLabel = (r: string): Txt => (r.startsWith('n.') ? nerveLabel(r) : t(`Dermatoma ${r}`, `Dermatome ${r}`))
const PATTERNS: [string, Txt][] = [
  ['hemibody', t('Hemicorporal', 'Hemibody')], ['stocking', t('En calcetín', 'Stocking')], ['stocking_glove', t('En guante y calcetín', 'Glove and stocking')],
  ['saddle', t('En silla de montar', 'Saddle')], ['suspended', t('Suspendido', 'Suspended')], ['crossed', t('Cruzado (cara y cuerpo)', 'Crossed (face and body)')],
]
const segOpts = SEGMENTS as readonly string[]
const sensory: Section = {
  id: 'sensory', title: t('Sensibilidad', 'Sensation'),
  shortcut: t('Todo normal en este apartado', 'All normal in this section'),
  groups: [
    {
      id: 'sens.overall', title: t('Resumen por modalidad', 'Summary by modality'),
      fields: MODALITIES.map((m) => f(`/sensory/overall/${m}`, MODALITY_LABELS[m], 'seg', ['normal', 'abnormal'], { normal: 'normal' })),
    },
    {
      id: 'sens.dermatomes', title: t('Dermatomas', 'Dermatomes'), kind: 'regions',
      fields: MODALITIES.flatMap((m) => DERMATOMES.map((d) => sensF(`/sensory/regions/${m}/${d}/{S}`, t(`${MODALITY_LABELS[m].es} · ${d}`, `${MODALITY_LABELS[m].en} · ${d}`)))),
    },
    {
      id: 'sens.more.nerves', title: t('Territorios nerviosos', 'Peripheral nerve territories'), kind: 'regions', more: true,
      fields: MODALITIES.flatMap((m) => NERVES.map((n) => sensF(`/sensory/regions/${m}/${n}/{S}`, t(`${MODALITY_LABELS[m].es} · ${nerveLabel(n).es}`, `${MODALITY_LABELS[m].en} · ${nerveLabel(n).en}`)))),
    },
    {
      id: 'sens.more.level', title: t('Nivel sensitivo', 'Sensory level'), more: true, fields: [
        ...MODALITIES.map((m) => f(`/sensory/level/${m}/{S}`, t(`Nivel ${MODALITY_LABELS[m].es.toLowerCase()}`, `${MODALITY_LABELS[m].en} level`), 'segment', segOpts)),
        f('/sensory/level_convention', t('El nivel anotado es', 'The recorded level is'), 'seg', ['last_normal', 'first_abnormal'],
          { neutral: ['last_normal', 'first_abnormal'], optLabels: { last_normal: t('Último segmento normal', 'Last normal segment'), first_abnormal: t('Primer segmento alterado', 'First abnormal segment') } }),
      ],
    },
    ...PATTERNS.map(([p, title]): Group => ({
      id: `sens.more.pattern.${p}`, title: t(`Patrón ${title.es.toLowerCase()}`, `${title.en} pattern`), more: true, fields: [
        f(`/sensory/patterns/${p}/side`, t('Lado', 'Side'), 'seg', ['L', 'R', 'bilateral'], { neutral: ['L', 'R', 'bilateral'], optLabels: { L: t('Izquierdo', 'Left'), R: t('Derecho', 'Right') } }),
        f(`/sensory/patterns/${p}/modalities`, t('Modalidades', 'Modalities'), 'multi', MODALITIES, { neutral: [], optLabels: MODALITY_LABELS }),
        f(`/sensory/patterns/${p}/value`, t('Alteración', 'Change'), 'seg', ['hypo', 'anesthesia', 'hyper'], { severe: ['anesthesia'] }),
        f(`/sensory/patterns/${p}/includes_face`, t('Incluye la cara', 'Includes face'), 'bool', undefined, { neutral: [true, false] }),
        f(`/sensory/patterns/${p}/upper_bound`, t('Límite superior', 'Upper limit'), 'select', ['toes', 'ankle', 'mid_calf', 'knee', 'thigh', 'fingers', 'wrist', 'forearm'],
          {
            neutral: ['toes', 'ankle', 'mid_calf', 'knee', 'thigh', 'fingers', 'wrist', 'forearm'], optLabels: {
              toes: t('Dedos del pie', 'Toes'), ankle: t('Tobillo', 'Ankle'), mid_calf: t('Mitad de la pantorrilla', 'Mid-calf'), knee: t('Rodilla', 'Knee'),
              thigh: t('Muslo', 'Thigh'), fingers: t('Dedos de la mano', 'Fingers'), wrist: t('Muñeca', 'Wrist'), forearm: t('Antebrazo', 'Forearm'),
            },
          }),
        f(`/sensory/patterns/${p}/from`, t('Desde', 'From'), 'segment', segOpts, { neutral: segOpts }),
        f(`/sensory/patterns/${p}/to`, t('Hasta', 'To'), 'segment', segOpts, { neutral: segOpts }),
      ],
    })),
    {
      id: 'sens.more.cortical', title: t('Sensibilidad cortical', 'Cortical sensation'), more: true, fields: [
        f('/sensory/cortical/graphesthesia/{S}', t('Grafestesia', 'Graphesthesia'), 'seg', INTACT, { normal: 'intact' }),
        f('/sensory/cortical/stereognosis/{S}', t('Estereognosia', 'Stereognosis'), 'seg', INTACT, { normal: 'intact' }),
        f('/sensory/cortical/two_point_discrimination/{S}', t('Discriminación de dos puntos', 'Two-point discrimination'), 'seg', INTACT, { normal: 'intact' }),
        presence('/sensory/extinction/{S}', t('Extinción sensitiva', 'Sensory extinction')),
      ],
    },
    {
      id: 'sens.more.positive', title: t('Síntomas positivos', 'Positive symptoms'), kind: 'regions', more: true,
      fields: [...DERMATOMES, ...NERVES].map((r) => f(`/sensory/positive/${r}/{S}`, regionLabel(r), 'seg', ['paresthesia', 'dysesthesia', 'allodynia'],
        { optLabels: { paresthesia: t('Parestesias', 'Paraesthesia'), dysesthesia: t('Disestesias', 'Dysaesthesia'), allodynia: t('Alodinia', 'Allodynia') } })),
    },
  ],
}

const coordination: Section = {
  id: 'coordination', title: t('Coordinación', 'Coordination'),
  shortcut: t('Todo normal en este apartado', 'All normal in this section'),
  groups: [
    {
      id: 'coord.main', fields: [
        f('/coordination/finger_nose/{S}', t('Dedo-nariz', 'Finger-nose'), 'seg', ['normal', 'dysmetria', 'intention_tremor', 'limited_by_weakness'],
          { normal: 'normal', neutral: ['limited_by_weakness'], optLabels: { dysmetria: t('Dismetría', 'Dysmetria'), intention_tremor: t('Temblor intencional', 'Intention tremor'), limited_by_weakness: t('No valorable por paresia', 'Limited by weakness') } }),
        f('/coordination/heel_shin/{S}', t('Talón-rodilla', 'Heel-shin'), 'seg', ['normal', 'ataxic', 'limited_by_weakness'],
          { normal: 'normal', neutral: ['limited_by_weakness'], optLabels: { ataxic: t('Atáxico', 'Ataxic'), limited_by_weakness: t('No valorable por paresia', 'Limited by weakness') } }),
        f('/coordination/rapid_alternating/{S}', t('Movimientos alternantes', 'Rapid alternating movements'), 'seg', ['normal', 'dysdiadochokinesia', 'limited_by_weakness'],
          { normal: 'normal', neutral: ['limited_by_weakness'], optLabels: { dysdiadochokinesia: t('Disdiadococinesia', 'Dysdiadochokinesia'), limited_by_weakness: t('No valorable por paresia', 'Limited by weakness') } }),
        presence('/coordination/truncal_ataxia', t('Ataxia troncal', 'Truncal ataxia')),
      ],
    },
    { id: 'coord.more', more: true, fields: [f('/coordination/rebound/{S}', t('Rebote', 'Rebound'), 'seg', ['normal', 'impaired'], { normal: 'normal', optLabels: { impaired: t('Alterado', 'Impaired') } })] },
  ],
}

const gaitPatterns: Record<string, Txt> = {
  normal: t('Normal', 'Normal'), hemiparetic: t('Hemiparética', 'Hemiparetic'), spastic_paraparetic: t('Paraparética espástica', 'Spastic paraparetic'),
  spastic_scissoring: t('En tijera', 'Scissoring'), cerebellar_ataxic: t('Atáxica cerebelosa', 'Cerebellar ataxic'), sensory_ataxic: t('Atáxica sensitiva', 'Sensory ataxic'),
  vestibular: t('Vestibular', 'Vestibular'), apraxic_frontal: t('Apráxica (frontal)', 'Apraxic (frontal)'), parkinsonian: t('Parkinsoniana', 'Parkinsonian'),
  steppage: t('En estepaje', 'Steppage'), waddling: t('Anadeante', 'Waddling'), antalgic: t('Antiálgica', 'Antalgic'), unable: t('No deambula', 'Unable to walk'), other: t('Otra', 'Other'),
}
const gait: Section = {
  id: 'gait', title: t('Marcha y equilibrio', 'Gait and balance'),
  shortcut: t('Todo normal en este apartado', 'All normal in this section'),
  groups: [
    {
      id: 'gait.main', fields: [
        f('/gait/pattern', t('Patrón de marcha', 'Gait pattern'), 'select', Object.keys(gaitPatterns), { normal: 'normal', severe: ['unable'], neutral: ['other'], optLabels: gaitPatterns }),
        f('/gait/tandem', t('Marcha en tándem', 'Tandem gait'), 'seg', WALK, { normal: 'normal', optLabels: { impaired: t('Alterada', 'Impaired'), unable: t('Imposible', 'Unable') } }),
        f('/gait/heel_walk/{S}', t('Marcha de talones', 'Heel walking'), 'seg', WALK, { normal: 'normal', optLabels: { impaired: t('Alterada', 'Impaired'), unable: t('Imposible', 'Unable') } }),
        f('/gait/toe_walk/{S}', t('Marcha de puntillas', 'Toe walking'), 'seg', WALK, { normal: 'normal', optLabels: { impaired: t('Alterada', 'Impaired'), unable: t('Imposible', 'Unable') } }),
        f('/gait/lateropulsion', t('Lateropulsión', 'Lateropulsion'), 'seg', DIRS, { normal: 'none', dir: true, optLabels: { none: t('No', 'None') } }),
        f('/gait/romberg/result', t('Romberg', 'Romberg'), 'seg', ['negative', 'positive', 'unable_to_stand'], { normal: 'negative', optLabels: { unable_to_stand: t('No se mantiene en pie', 'Unable to stand') } }),
      ],
    },
    {
      id: 'gait.more', more: true, fields: [
        f('/gait/romberg/fall_direction', t('Romberg: dirección de la caída', 'Romberg: fall direction'), 'seg', ['L', 'R', 'forward', 'backward'],
          { requires: 'result', neutral: ['L', 'R', 'forward', 'backward'], optLabels: { L: t('Hacia I', 'Left'), R: t('Hacia D', 'Right'), forward: t('Adelante', 'Forward'), backward: t('Atrás', 'Backward') } }),
        f('/gait/romberg/unsteady_eyes_open', t('Romberg: inestable con ojos abiertos', 'Romberg: unsteady with eyes open'), 'bool', undefined, { requires: 'result', neutral: [true, false] }),
      ],
    },
  ],
}

const fatigability: Section = {
  id: 'fatigability', title: t('Fatigabilidad', 'Fatigability'), folded: true,
  groups: [{
    id: 'fat.main', fields: [
      presence('/fatigability/ptosis/{S}', t('Ptosis fatigable', 'Fatigable ptosis')),
      presence('/fatigability/diplopia', t('Diplopía fatigable', 'Fatigable diplopia')),
      presence('/fatigability/bulbar', t('Fatigabilidad bulbar', 'Bulbar fatigability')),
      presence('/fatigability/limb', t('Fatigabilidad de miembros', 'Limb fatigability')),
    ],
  }],
}
const meningeal: Section = {
  id: 'meningeal', title: t('Signos meníngeos', 'Meningeal signs'), folded: true,
  shortcut: t('Todo normal en este apartado', 'All normal in this section'),
  groups: [{
    id: 'men.main', fields: [
      presence('/meningeal/nuchal_rigidity', t('Rigidez de nuca', 'Neck stiffness')),
      presence('/meningeal/kernig', t('Kernig', 'Kernig')),
      presence('/meningeal/brudzinski', t('Brudzinski', 'Brudzinski')),
    ],
  }],
}

const sphincters: Section = {
  id: 'sphincters', title: t('Esfínteres y función sacra', 'Sphincters and sacral function'), folded: true,
  groups: [{
    id: 'sph.main', fields: [
      f('/sphincters/anal_tone', t('Tono anal', 'Anal tone'), 'seg', GRADE3, { normal: 'normal', severe: ['absent'] }),
      f('/sphincters/voluntary_anal_contraction', t('Contracción anal voluntaria', 'Voluntary anal contraction'), 'seg', GRADE3P, { normal: 'present', severe: ['absent'] }),
      f('/sphincters/bladder', t('Vejiga', 'Bladder'), 'select', ['normal', 'retention', 'overflow_incontinence', 'urgency_incontinence'],
        { normal: 'normal', optLabels: { retention: t('Retención', 'Retention'), overflow_incontinence: t('Incontinencia por rebosamiento', 'Overflow incontinence'), urgency_incontinence: t('Incontinencia de urgencia', 'Urgency incontinence') } }),
      f('/sphincters/bowel', t('Intestino', 'Bowel'), 'seg', ['normal', 'incontinence', 'constipation'],
        { normal: 'normal', optLabels: { incontinence: t('Incontinencia', 'Incontinence'), constipation: t('Estreñimiento', 'Constipation') } }),
    ],
  }],
}

export const SECTIONS: Section[] = [mental, cognition, cranial, motor, reflexes, sensory, coordination, gait, fatigability, meningeal, sphincters]

/** Objects whose keys become required once the object exists (schema `required`). */
export const COMPOUNDS: Compound[] = [
  { base: '/reflexes/plantar/{S}', required: ['response'], label: t('Respuesta plantar', 'Plantar response') },
  { base: '/reflexes/clonus/ankle/{S}', required: ['state'], label: t('Clonus aquíleo', 'Ankle clonus') },
  { base: '/reflexes/clonus/patellar/{S}', required: ['state'], label: t('Clonus rotuliano', 'Patellar clonus') },
  { base: '/mental_status/neglect', required: ['side'], label: t('Heminegligencia', 'Neglect') },
  { base: '/cranial_nerves/eom/nystagmus', required: ['present'], label: t('Nistagmo', 'Nystagmus') },
  { base: '/cranial_nerves/II/visual_fields', required: ['pattern'], label: t('Campos visuales', 'Visual fields') },
  { base: '/gait/romberg', required: ['result'], label: t('Romberg', 'Romberg') },
  ...PATTERNS.map(([p, title]) => ({ base: `/sensory/patterns/${p}`, required: ['side', 'modalities', 'value'], label: t(`Patrón ${title.es.toLowerCase()}`, `${title.en} pattern`) })),
]

// ---------- indexes ----------
export interface FieldRef { field: Field; section: Section; group: Group }
export const FIELDS: FieldRef[] = SECTIONS.flatMap((section) => section.groups.flatMap((group) => group.fields.map((field) => ({ field, section, group }))))
export const isSided = (fl: Field) => fl.ptr.includes('{S}')
export const leafPtr = (fl: Field, side?: 'L' | 'R') => (side ? fl.ptr.replace('{S}', side) : fl.ptr)
export const leavesOf = (fl: Field): string[] => (isSided(fl) ? [leafPtr(fl, 'R'), leafPtr(fl, 'L')] : [fl.ptr])

const LEAF_INDEX = new Map<string, { ref: FieldRef; side?: 'L' | 'R' }>()
for (const ref of FIELDS) {
  if (isSided(ref.field)) for (const s of ['L', 'R'] as const) LEAF_INDEX.set(leafPtr(ref.field, s), { ref, side: s })
  else LEAF_INDEX.set(ref.field.ptr, { ref })
}
export const lookupLeaf = (ptr: string) => LEAF_INDEX.get(ptr)
export const allLeaves = () => [...LEAF_INDEX.keys()]
