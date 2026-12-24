// Example cases (algo/fixtures), named in clinical language and grouped by where the lesion is. Loaded into the form as
// confirmed findings. 0.4.0: 45 cases, chosen by how often they are seen in neurology clinics in Spain.
import type { Series } from '../../../algo/src/index.ts'
import type { OnsetKind } from '../model/series'
const files = { ...import.meta.glob('../../../algo/fixtures/*.input.json', { import: 'default' }), ...import.meta.glob('../../../algo/fixtures/multifocal/*.input.json', { import: 'default' }), ...import.meta.glob('../../../algo/fixtures/cognition/*.input.json', { import: 'default' }) }

export type ExampleGroup = 'cortex' | 'brainstem' | 'spinal' | 'pns' | 'cognition' | 'multi'
export const GROUPS: { id: ExampleGroup; es: string; en: string }[] = [
  { id: 'cortex', es: 'Corteza y hemisferios cerebrales', en: 'Cortex and cerebral hemispheres' },
  { id: 'brainstem', es: 'Tronco del encéfalo, cerebelo y pares craneales', en: 'Brainstem, cerebellum and cranial nerves' },
  { id: 'spinal', es: 'Médula espinal', en: 'Spinal cord' },
  { id: 'pns', es: 'Sistema nervioso periférico', en: 'Peripheral nervous system' },
  { id: 'cognition', es: 'Cognición: atención, memoria, praxias y visuoespacial', en: 'Cognition: attention, memory, praxis and visuospatial' },
  { id: 'multi', es: 'Varias lesiones', en: 'More than one lesion' },
]
type Name = { es: string; en: string; group: ExampleGroup }
const n = (group: ExampleGroup, es: string, en: string): Name => ({ es, en, group })
const NAMES: Record<string, Name> = {
  // ---- cortex and hemispheres
  left_mca: n('cortex', 'Afasia y hemiparesia derecha', 'Aphasia and right hemiparesis'),
  mca_global_aphasia: n('cortex', 'Afasia global con hemiplejia derecha', 'Global aphasia with right hemiplegia'),
  mca_superior_sensorimotor_left: n('cortex', 'Afasia no fluente con debilidad e hipoestesia de cara y brazo derechos', 'Non-fluent aphasia with right face and arm weakness and numbness'),
  cortical_hand_left: n('cortex', 'Mano derecha torpe que no reconoce objetos por el tacto', 'Clumsy right hand that cannot recognize objects by touch'),
  sensory_leg_paracentral_left: n('cortex', 'Hipoestesia de la pierna derecha con grafestesia alterada', 'Right leg numbness with impaired graphesthesia'),
  right_mca_neglect: n('cortex', 'Heminegligencia y hemiparesia izquierda', 'Neglect and left hemiparesis'),
  neglect_isolated_left: n('cortex', 'Heminegligencia izquierda aislada', 'Isolated left neglect'),
  wernicke_left_temporal: n('cortex', 'Afasia fluente con defecto del campo superior derecho', 'Fluent aphasia with right upper field defect'),
  broca_isolated: n('cortex', 'Afasia no fluente sin debilidad', 'Non-fluent aphasia without weakness'),
  pca_hemianopia_right: n('cortex', 'Hemianopsia derecha y alexia sin agrafia', 'Right hemianopia and alexia without agraphia'),
  aca_left_crural: n('cortex', 'Debilidad de la pierna derecha con reflejo de prensión', 'Right leg weakness with grasp reflex'),
  parasagittal_meningioma: n('cortex', 'Paraparesia espástica con prensión bilateral y abulia', 'Spastic paraparesis with bilateral grasp and abulia'),
  stroke_acute_flaccid_right: n('cortex', 'Hemiplejia derecha flácida aguda con afasia', 'Acute flaccid right hemiplegia with aphasia'),
  cheiro_oral_thalamus_right: n('cortex', 'Hipoestesia de la boca y la mano izquierdas', 'Left mouth and hand numbness'),
  lacunar_pure_motor_right: n('cortex', 'Hemiparesia derecha motora pura', 'Pure motor right hemiparesis'),
  thalamic_pure_sensory_left: n('cortex', 'Hipoestesia de cara y hemicuerpo izquierdos', 'Left face and body numbness'),
  parkinsonism_right: n('cortex', 'Rigidez derecha y marcha a pasos cortos', 'Right-sided rigidity and shuffling gait'),
  // ---- brainstem, cerebellum, cranial nerves
  wallenberg_right: n('brainstem', 'Síndrome cruzado con Horner derecho', 'Crossed syndrome with right Horner'),
  aica_right: n('brainstem', 'Parálisis facial, hipoacusia y ataxia derechas', 'Right facial palsy, hearing loss and ataxia'),
  weber_left: n('brainstem', 'Ptosis y midriasis izquierdas con hemiparesia derecha', 'Left ptosis and mydriasis with right hemiparesis'),
  millard_gubler_left: n('brainstem', 'Diplopía y parálisis facial izquierdas con hemiparesia derecha', 'Left diplopia and facial palsy with right hemiparesis'),
  ino_right: n('brainstem', 'Diplopía horizontal con aducción derecha limitada', 'Horizontal diplopia with impaired right adduction'),
  cerebellar_left: n('brainstem', 'Torpeza de los miembros izquierdos y nistagmo', 'Left limb clumsiness and nystagmus'),
  vestibular_neuritis_right: n('brainstem', 'Vértigo agudo con impulso cefálico patológico', 'Acute vertigo with abnormal head impulse'),
  bell_palsy_right: n('brainstem', 'Parálisis facial derecha que incluye la frente', 'Right facial palsy including the forehead'),
  cn6_palsy_left: n('brainstem', 'Diplopía horizontal al mirar a la izquierda', 'Horizontal diplopia on left gaze'),
  cn3_pupil_right: n('brainstem', 'Ptosis derecha con pupila dilatada', 'Right ptosis with a dilated pupil'),
  // ---- spinal cord
  cervical_myelopathy: n('spinal', 'Torpeza de manos y marcha espástica', 'Clumsy hands and spastic gait'),
  transverse_myelitis_t6: n('spinal', 'Paraparesia con nivel sensitivo y retención urinaria', 'Paraparesis with a sensory level and urinary retention'),
  brown_sequard_right_t8: n('spinal', 'Hemisección medular con nivel torácico', 'Hemicord syndrome with thoracic level'),
  anterior_cord_t10: n('spinal', 'Paraplejia con tacto y vibración conservados', 'Paraplegia with touch and vibration preserved'),
  asa_infarct_day0_flaccid: n('spinal', 'Paraplejia flácida aguda sin nivel, con tacto conservado', 'Acute flaccid paraplegia without a level, touch preserved'),
  asa_infarct_day7_spastic: n('spinal', 'Paraparesia espástica sin nivel, con tacto conservado', 'Spastic paraparesis without a level, touch preserved'),
  spastic_paraparesis_no_level: n('spinal', 'Paraparesia espástica sin nivel sensitivo', 'Spastic paraparesis without a sensory level'),
  brown_sequard_incomplete_left_sphincters: n('spinal', 'Paraparesia de predominio izquierdo con algesia derecha disminuida desde T7', 'Left-predominant paraparesis with right pain loss from T7'),
  central_cord: n('spinal', 'Brazos más débiles que piernas e hipoestesia en capa', 'Arms weaker than legs and cape sensory loss'),
  central_cord_sacral_sparing: n('spinal', 'Brazos más débiles que piernas con respeto sacro', 'Arms weaker than legs with sacral sparing'),
  subacute_combined_degeneration: n('spinal', 'Romberg positivo con plantares extensores', 'Positive Romberg with extensor plantars'),
  als: n('spinal', 'Atrofia y fasciculaciones con reflejos vivos', 'Atrophy and fasciculations with brisk reflexes'),
  conus_medullaris: n('spinal', 'Silla de montar y esfínteres', 'Saddle and sphincters'),
  // ---- peripheral nervous system
  median_cts_right: n('pns', 'Parestesias de la mano derecha (mediano)', 'Right hand paraesthesia (median)'),
  ulnar_elbow_left: n('pns', 'Debilidad de la mano izquierda (cubital)', 'Left hand weakness (ulnar)'),
  radial_spiral_groove_right: n('pns', 'Caída de la muñeca derecha', 'Right wrist drop'),
  common_peroneal_left: n('pns', 'Pie caído izquierdo', 'Left foot drop'),
  foot_drop_l5_dermatome: n('pns', 'Pie caído izquierdo con hipoestesia en la pierna', 'Left foot drop with leg numbness'),
  l5_radiculopathy_left: n('pns', 'Debilidad L5 izquierda', 'Left L5 weakness'),
  l4_radiculopathy: n('pns', 'Debilidad del cuádriceps izquierdo con rotuliano abolido', 'Left quadriceps weakness with absent knee jerk'),
  s1_radiculopathy_left: n('pns', 'Ciática izquierda con aquíleo abolido', 'Left sciatica with absent ankle jerk'),
  c6_radiculopathy_right: n('pns', 'Dolor cervical con debilidad del brazo derecho', 'Neck pain with right arm weakness'),
  cauda_equina: n('pns', 'Debilidad de piernas con silla de montar', 'Leg weakness with saddle anaesthesia'),
  cauda_equina_symmetric_central_disc: n('pns', 'Paraparesia flácida simétrica con silla de montar', 'Symmetric flaccid paraparesis with saddle anaesthesia'),
  meralgia_paresthetica_left: n('pns', 'Hormigueo en la cara externa del muslo izquierdo', 'Tingling on the outer left thigh'),
  diabetic_polyneuropathy: n('pns', 'Hipoestesia en calcetín y aquíleos abolidos', 'Stocking sensory loss and absent ankle jerks'),
  guillain_barre: n('pns', 'Debilidad ascendente con arreflexia', 'Ascending weakness with areflexia'),
  guillain_barre_early_reflexes_kept: n('pns', 'Debilidad ascendente con reflejos aún conservados', 'Ascending weakness with reflexes still present'),
  myasthenia_gravis: n('pns', 'Ptosis y diplopía que empeoran con el esfuerzo', 'Ptosis and diplopia worse with effort'),
  // ---- cognition
  attention_isolated: n('cognition', 'Déficit de atención global aislado', 'Isolated global attention deficit'),
  att_sustained_alerting: n('cognition', 'Atención sostenida alterada (red de alerta)', 'Impaired sustained attention (alerting network)'),
  att_selective_orienting: n('cognition', 'Atención selectiva alterada (red de orientación)', 'Impaired selective attention (orienting network)'),
  att_divided_executive: n('cognition', 'Atención alternante y dividida alterada (control ejecutivo)', 'Impaired alternating and divided attention (executive control)'),
  amnesic_medial_temporal: n('cognition', 'Amnesia que no mejora con claves (temporal medial)', 'Amnesia not improving with cues (medial temporal)'),
  memory_retrieval_frontosubcortical: n('cognition', 'Fallo de recuperación que mejora con claves', 'Retrieval deficit improving with cues'),
  verbal_memory_left_mtl: n('cognition', 'Amnesia verbal (temporal medial izquierdo)', 'Verbal amnesia (left medial temporal)'),
  semantic_anterior_temporal: n('cognition', 'Pérdida de memoria semántica (temporal anterior)', 'Semantic memory loss (anterior temporal)'),
  dysexecutive_prefrontal: n('cognition', 'Síndrome disejecutivo prefrontal dorsolateral', 'Dorsolateral prefrontal dysexecutive syndrome'),
  orbitofrontal_disinhibition: n('cognition', 'Desinhibición y mal juicio (orbitofrontal)', 'Disinhibition and poor judgment (orbitofrontal)'),
  abulia_medial_frontal: n('cognition', 'Abulia (frontal medial)', 'Abulia (medial frontal)'),
  callosal_left_hand_apraxia: n('cognition', 'Apraxia de la mano izquierda en diestro (calloso)', 'Left-hand apraxia in a right-hander (callosal)'),
  ideomotor_dominant_parietal: n('cognition', 'Apraxia ideomotora de ambas manos (parietal dominante)', 'Bilateral ideomotor apraxia (dominant parietal)'),
  balint_bilateral_parietooccipital: n('cognition', 'Síndrome de Bálint (parietooccipital bilateral)', 'Bálint syndrome (bilateral parieto-occipital)'),
  prosopagnosia_ventral: n('cognition', 'Prosopagnosia y agnosia de objetos (vía ventral)', 'Prosopagnosia and object agnosia (ventral pathway)'),
  right_parietal_neglect_dressing: n('cognition', 'Negligencia izquierda con apraxia del vestir', 'Left neglect with dressing apraxia'),
  // ---- more than one lesion (multifocal search)
  wallenberg_right__peroneal_left: n('multi', 'Síndrome cruzado y pie caído contralateral', 'Crossed syndrome plus contralateral foot drop'),
  median_right__ulnar_left: n('multi', 'Mano derecha (mediano) y mano izquierda (cubital)', 'Right median and left ulnar hands'),
  left_mca__peroneal_left: n('multi', 'Afasia con hemiparesia derecha y pie caído izquierdo', 'Aphasia with right hemiparesis plus left foot drop'),
}
const ORDER = Object.keys(NAMES)
export const EXAMPLES = Object.keys(files).map((path) => {
  const id = path.split('/').pop()!.replace('.input.json', '')
  return { id, name: NAMES[id] ?? null, group: NAMES[id]?.group, load: files[path] as () => Promise<unknown> }
}).filter((x) => x.name).sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id))
/** Patients with several dated exams (algo/fixtures/series): loaded into the evolution screen, not into a single exam. */
const seriesFiles = import.meta.glob('../../../algo/fixtures/series/*.series.json', { import: 'default' })
const SERIES_NAMES: Record<string, { es: string; en: string; kind: OnsetKind }> = {
  left_frontal_progressive: { es: 'Debilidad del brazo derecho que progresa en 6 meses', en: 'Right arm weakness progressing over 6 months', kind: 'approx' },
  cord_shock_to_spastic: { es: 'Paraplejia flácida tras un traumatismo que se vuelve espástica', en: 'Flaccid paraplegia after trauma that turns spastic', kind: 'trauma' },
  stroke_aphasia_recovered: { es: 'Hemiparesia derecha brusca con afasia que se recupera', en: 'Sudden right hemiparesis with aphasia that recovers', kind: 'sudden' },
}
export const SERIES_EXAMPLES = Object.entries(SERIES_NAMES).map(([id, { kind, ...name }]) => ({ id, kind, name, load: seriesFiles[`../../../algo/fixtures/series/${id}.series.json`] as () => Promise<Series> }))
export const EXAMPLE_GROUPS = GROUPS.map((g) => ({ ...g, items: EXAMPLES.filter((e) => e.group === g.id) })).filter((g) => g.items.length)
