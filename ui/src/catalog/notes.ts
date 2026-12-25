// Named signs, manoeuvres, symptoms and scores (UI-F-02 … UI-F-09, UI-F-19; rules since ALG-F-07). They travel in `signs` of the exam. A few (headache,
// neck and back pain, mood, comprehension) are context: they open notices in the result and never localize (algo/src/signs-data.ts).
import { SCORE_CUT } from '../../../algo/src/index.ts'
import type { Field, Group, Txt, Value } from './types'
import { t } from './values'

export const SIGNS = '/signs/'
export const isSign = (ptr: string) => ptr.startsWith(SIGNS)
/** Groups of these fields: optional, so they are never pre-filled nor listed as pending. */
export const isNoteGroup = (id: string) => id.startsWith('notes.')
const title = t
const CUT: Record<string, number> = Object.fromEntries(Object.entries(SCORE_CUT).map(([k, v]) => [`cognition/${k}`, v]))
const seg = (path: string, label: Txt, options: Record<string, Txt>, normal: string | null, o: Partial<Field> = {}): Field =>
  ({ ptr: SIGNS + path, label, control: Object.keys(options).length > 4 ? 'select' : 'seg', options: Object.keys(options), optLabels: options, ...(normal === null ? { neutral: [] as Value[] } : { normal }), ...o })
const yes = (path: string, label: Txt, terms?: string[]): Field => ({ ptr: SIGNS + path, label, control: 'seg', options: ['absent', 'present'], normal: 'absent', ...(terms ? { terms } : {}) })
const num = (path: string, label: Txt, max: number): Field => ({ ptr: SIGNS + path, label, control: 'number', min: 0, max, neutral: [], ...(path in CUT ? { below: CUT[path] } : {}) })
const N = t('Normal', 'Normal'), NO = t('No', 'No')
const group = (id: string, name: Txt, fields: Field[]): Group => ({ id, title: name, more: true, fields })
const MUSCLE: [string, Txt][] = [
  ['lateral_rectus', t('Recto lateral', 'Lateral rectus')], ['medial_rectus', t('Recto medial', 'Medial rectus')], ['superior_rectus', t('Recto superior', 'Superior rectus')],
  ['inferior_rectus', t('Recto inferior', 'Inferior rectus')], ['superior_oblique', t('Oblicuo superior', 'Superior oblique')], ['inferior_oblique', t('Oblicuo inferior', 'Inferior oblique')],
]

export const NOTE_GROUPS: Record<'mental' | 'cognition' | 'cranial' | 'motor' | 'gait' | 'maneuvers' | 'autonomic', Group[]> = {
  mental: [group('notes.uncooperative', title('Paciente que no colabora', 'Uncooperative patient'), [
    seg('response/comprehension', t('Comprensión parcial', 'Partial comprehension'), { full: t('Obedece órdenes complejas', 'Follows complex commands'), simple: t('Solo órdenes sencillas', 'Simple commands only'), axial: t('Solo órdenes axiales', 'Axial commands only'), imitates: t('Imita gestos', 'Imitates gestures'), none: t('Ninguna', 'None') }, 'full'),
    seg('response/pain/{S}', t('Respuesta al dolor', 'Response to pain'), { localizes: t('Localiza', 'Localizes'), withdraws: t('Retira', 'Withdraws'), decorticate: t('Decorticación', 'Decorticate'), decerebrate: t('Descerebración', 'Decerebrate'), none: t('Sin respuesta', 'No response') }, 'localizes'),
    seg('response/threat_blink/{S}', t('Parpadeo a la amenaza', 'Blink to threat'), { present: t('Presente', 'Present'), absent: t('Ausente', 'Absent') }, 'present'),
  ]), group('notes.speech', title('Otras alteraciones del habla', 'Other speech findings'), [yes('speech/palilalia', t('Palilalia', 'Palilalia'))])],
  cognition: [group('notes.cognition', title('Puntuaciones y estado', 'Scores and state'), [
    num('cognition/mmse', t('MMSE (0–30)', 'MMSE (0–30)'), 30), num('cognition/moca', t('MoCA (0–30)', 'MoCA (0–30)'), 30),
    yes('cognition/delirium', t('Delirium', 'Delirium'), ['síndrome confusional', 'confusión', 'CAM']),
    seg('cognition/mood', t('Ánimo', 'Mood'), { normal: N, low: t('Bajo', 'Low'), anxious: t('Ansioso', 'Anxious'), elevated: t('Elevado', 'Elevated'), apathetic: t('Apático', 'Apathetic') }, 'normal'),
  ])],
  cranial: [group('notes.eye', title('Nistagmo posicional y movimientos oculares', 'Positional nystagmus and eye movements'), [
    seg('eye/dix_hallpike/{S}', t('Dix-Hallpike', 'Dix-Hallpike'), { negative: t('Negativo', 'Negative'), positive: t('Positivo', 'Positive') }, 'negative', { terms: ['vértigo', 'vértigo posicional', 'VPPB'] }),
    seg('eye/positional_nystagmus', t('Nistagmo posicional', 'Positional nystagmus'), { absent: NO, fatigable: t('Con latencia y agotable', 'With latency, fatigable'), persistent: t('Inmediato o persistente', 'Immediate or persistent') }, 'absent'),
    seg('eye/saccades', t('Sacadas', 'Saccades'), { normal: N, slow: t('Lentas', 'Slow'), hypometric: t('Hipométricas', 'Hypometric'), hypermetric: t('Hipermétricas', 'Hypermetric') }, 'normal'),
    seg('eye/pursuit', t('Persecución', 'Smooth pursuit'), { normal: N, saccadic: t('Sacádica', 'Saccadic') }, 'normal'),
    seg('eye/convergence', t('Convergencia', 'Convergence'), { normal: N, impaired: t('Alterada', 'Impaired') }, 'normal'),
    yes('eye/convergence_retraction', t('Nistagmo de convergencia-retracción', 'Convergence-retraction nystagmus')),
    ...MUSCLE.map(([id, lab]) => seg(`eye/limitation/${id}/{S}`, t(`Limitación del ${lab.es.toLowerCase()}`, `${lab.en} limitation`), { none: NO, partial: t('Parcial', 'Partial'), complete: t('Completa', 'Complete') }, 'none')),
  ]), group('notes.face', title('VII: signos con nombre', 'VII: named signs'), [
    yes('face/bell/{S}', t('Signo de Bell', 'Bell phenomenon')), yes('face/synkinesis/{S}', t('Sincinesias faciales', 'Facial synkinesis')),
    seg('face/house_brackmann/{S}', t('House-Brackmann', 'House-Brackmann'), Object.fromEntries(['I', 'II', 'III', 'IV', 'V', 'VI'].map((g) => [g, t(`Grado ${g}`, `Grade ${g}`)])), 'I'),
    yes('face/hypomimia', t('Hipomimia', 'Hypomimia'), ['cara de máscara', 'amimia']),
  ]), group('notes.cn', title('Pupilas y otros pares', 'Pupils and other nerves'), [
    yes('cn/tonic_pupil/{S}', t('Pupila tónica (Adie)', 'Tonic pupil (Adie)')), yes('cn/argyll_robertson', t('Pupilas de Argyll-Robertson', 'Argyll Robertson pupils')),
    yes('cn/red_desaturation/{S}', t('Desaturación del rojo', 'Red desaturation')), yes('cn/parosmia', t('Parosmia', 'Parosmia')),
    seg('cn/tongue_strength/{S}', t('Fuerza lingual', 'Tongue strength'), { normal: N, weak: t('Débil', 'Weak') }, 'normal'),
    seg('cn/onion_skin/{S}', t('Distribución facial en capas (Sölder)', 'Onion-skin facial distribution (Sölder)'), { none: NO, perioral: t('Perioral', 'Perioral'), peripheral: t('Periférica', 'Peripheral') }, 'none'),
  ])],
  motor: [group('notes.movement', title('Movimientos anormales y parkinsonismo', 'Abnormal movements and parkinsonism'), [
    yes('movement/rest_tremor/{S}', t('Temblor de reposo', 'Rest tremor')), yes('movement/postural_tremor/{S}', t('Temblor postural', 'Postural tremor')), yes('movement/bradykinesia/{S}', t('Bradicinesia', 'Bradykinesia')),
    yes('movement/chorea/{S}', t('Corea', 'Chorea')), yes('movement/hemiballism/{S}', t('Hemibalismo', 'Hemiballism')), yes('movement/athetosis/{S}', t('Atetosis', 'Athetosis')), yes('movement/dystonia/{S}', t('Distonía', 'Dystonia')), yes('movement/myoclonus/{S}', t('Mioclonías', 'Myoclonus')),
    yes('movement/asterixis/{S}', t('Asterixis', 'Asterixis')), yes('movement/myotonia', t('Miotonía', 'Myotonia')),
    seg('movement/pull_test', t('Test de retropulsión', 'Pull test'), { normal: N, recovers: t('Da pasos y se recupera', 'Steps, recovers'), falls: t('Se caería', 'Would fall') }, 'normal'),
  ])],
  gait: [group('notes.gait', title('Otros signos de la marcha', 'Other gait signs'), [yes('gait/trendelenburg/{S}', t('Trendelenburg', 'Trendelenburg')), yes('gait/freezing', t('Congelación de la marcha', 'Freezing of gait'), ['freezing'])])],
  maneuvers: [{ id: 'notes.radicular', title: title('Raíz', 'Root'), fields: [
    yes('maneuvers/lasegue/{S}', t('Lasègue', 'Straight leg raise (Lasègue)')), yes('maneuvers/crossed_lasegue/{S}', t('Lasègue cruzado (pierna que se eleva)', 'Crossed straight leg raise (raised leg)')), yes('maneuvers/bragard/{S}', t('Bragard', 'Bragard')), yes('maneuvers/spurling/{S}', t('Spurling', 'Spurling')), yes('maneuvers/lhermitte', t('Lhermitte', 'Lhermitte')),
  ] }, { id: 'notes.nerve', title: title('Nervio', 'Nerve'), fields: [
    yes('maneuvers/tinel_wrist/{S}', t('Tinel en la muñeca', 'Tinel at the wrist')), yes('maneuvers/tinel_elbow/{S}', t('Tinel en el codo', 'Tinel at the elbow')), yes('maneuvers/phalen/{S}', t('Phalen', 'Phalen')), yes('maneuvers/froment/{S}', t('Froment', 'Froment')),
  ] }, { id: 'notes.effort', title: title('Tras el esfuerzo', 'After exertion'), fields: [
    yes('maneuvers/facilitation', t('Facilitación: más fuerza o reflejos tras 10 s de contracción máxima', 'Facilitation: more strength or reflexes after 10 s of maximal contraction'), ['Lambert-Eaton', 'potenciación postejercicio']),
  ] }, { id: 'notes.pain', title: title('Dolor', 'Pain'), fields: [
    seg('pain/headache', t('Cefalea', 'Headache'), { absent: NO, thunderclap: t('Brusca, en trueno', 'Sudden, thunderclap'), progressive: t('Progresiva', 'Progressive'), episodic: t('Episódica', 'Episodic') }, 'absent'),
    yes('pain/neck', t('Dolor cervical', 'Neck pain')), yes('pain/back', t('Dolor lumbar', 'Back pain')), yes('pain/radicular/{S}', t('Dolor irradiado', 'Radiating pain'), ['ciática', 'cervicobraquialgia']),
  ] }],
  autonomic: [{ id: 'notes.autonomic', title: title('Función autonómica', 'Autonomic function'), fields: [
    yes('autonomic/orthostatic', t('Hipotensión ortostática', 'Orthostatic hypotension')),
    seg('autonomic/sweating', t('Sudoración', 'Sweating'), { normal: N, reduced: t('Disminuida', 'Reduced'), increased: t('Aumentada', 'Increased') }, 'normal'),
    yes('autonomic/dryness', t('Sequedad ocular o bucal', 'Dry eyes or mouth')), yes('autonomic/sexual', t('Disfunción sexual', 'Sexual dysfunction')), yes('autonomic/gastroparesis', t('Saciedad precoz o vómitos', 'Early satiety or vomiting')),
  ] }],
}
