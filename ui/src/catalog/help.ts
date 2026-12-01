// Help texts (≤ 60 chars) from docs/medical-review.md §1 (MedBot). ⚑ thresholds pending neurologist validation.
import type { Txt } from './types'
import { t } from './values'

export const MRC_HELP: Record<string, Txt> = {
  '0': t('Sin contracción visible ni palpable', 'No visible or palpable contraction'),
  '1': t('Contracción visible o palpable, sin movimiento', 'Visible or palpable contraction, no movement'),
  '2': t('Movimiento solo con la gravedad eliminada', 'Movement with gravity eliminated only'),
  '2+': t('Subgrado informal: entre 2 y 3', 'Informal subgrade: between 2 and 3'),
  '3-': t('Vence la gravedad solo en parte del recorrido', 'Against gravity through part of the range'),
  '3': t('Vence la gravedad, no vence resistencia', 'Against gravity, not against resistance'),
  '3+': t('Vence la gravedad y una resistencia mínima', 'Against gravity and minimal resistance'),
  '4-': t('Vence resistencia leve', 'Against slight resistance'),
  '4': t('Vence gravedad y resistencia moderada, pero débil', 'Against moderate resistance, but weak'),
  '4+': t('Vence casi toda la resistencia; aún débil', 'Against almost full resistance; still weak'),
  '5-': t('Casi normal: ligera debilidad', 'Almost normal: slight weakness'),
  '5': t('Fuerza normal', 'Normal strength'),
}
export const DTR_HELP: Record<string, Txt> = {
  '0': t('Ausente, también con reforzamiento', 'Absent, also with reinforcement'),
  '1+': t('Disminuido; puede ser normal', 'Diminished; may be normal'),
  '2+': t('Normal', 'Normal'),
  '3+': t('Vivo; puede ser normal si es simétrico', 'Brisk; may be normal if symmetric'),
  '4+': t('Muy vivo; suele acompañarse de clonus', 'Very brisk; usually with clonus'),
}
export const PLANTAR_HELP: Record<string, Txt> = {
  flexor: t('Flexión del dedo gordo (normal)', 'Flexion of the big toe (normal)'),
  extensor: t('Extensión del dedo gordo (Babinski)', 'Extension of the big toe (Babinski)'),
  mute: t('Sin respuesta', 'No response'),
  equivocal: t('Respuesta dudosa; repite o confirma', 'Doubtful response; repeat or confirm'),
  not_obtainable: t('No se puede explorar', 'Cannot be examined'),
}
/** −/+ only where they exist: base 2 → +; 3 and 4 → − +; 5 → −; 0 and 1 → none. */
export const MRC_MODS: Record<string, ('-' | '+')[]> = { '0': [], '1': [], '2': ['+'], '3': ['-', '+'], '4': ['-', '+'], '5': ['-'] }

/** One-line operational definition of the neuropsychology items, keyed by field pointer (shown as the row tooltip). */
export const FIELD_HELP: Record<string, Txt> = {
  '/cranial_nerves/VII/forehead/{S}': t('Arrugar la frente. Débil con tercio inferior débil = periférica (nervio facial). Conservada = central', 'Wrinkle the forehead. Weak with weak lower face = peripheral (facial nerve). Spared = central'),
  '/cranial_nerves/VII/eye_closure/{S}': t('Cerrar los ojos con fuerza. Débil = periférica. Conservado con tercio inferior débil = central', 'Close eyes tightly. Weak = peripheral. Spared with weak lower face = central'),
  '/cranial_nerves/VII/lower_face/{S}': t('Sonreír, enseñar los dientes. Débil con frente y cierre ocular normales = parálisis facial central (corteza/cápsula, lado opuesto)', 'Smile, show teeth. Weak with normal forehead and eye closure = central facial palsy (cortex/capsule, opposite side)'),
  '/mental_status/attention/overall': t('Orientación general de la atención (restar 7 en serie, meses al revés)', 'Overall attention (serial 7s, months backwards)'),
  '/mental_status/attention/alertness': t('Nivel de alerta y activación. Red de alerta (tronco, tálamo, frontoparietal derecho)', 'Arousal. Alerting network (brainstem, thalamus, right frontoparietal)'),
  '/mental_status/attention/focused': t('Responder a estímulos. Red de alerta', 'Respond to stimuli. Alerting network'),
  '/mental_status/attention/sustained': t('CPT o cancelación prolongada. Red de alerta', 'CPT or prolonged cancellation. Alerting network'),
  '/mental_status/attention/selective': t('Stroop o cancelación con distractores. Red de orientación (parietal, FEF, colículo superior)', 'Stroop or cancellation with distractors. Orienting network (parietal, FEF, superior colliculus)'),
  '/mental_status/attention/alternating': t('Trail Making B. Red de control ejecutivo (cíngulo anterior, prefrontal)', 'Trail Making B. Executive control network (anterior cingulate, prefrontal)'),
  '/mental_status/attention/divided': t('Doble tarea. Red de control ejecutivo', 'Dual task. Executive control network'),
  '/mental_status/memory/overall': t('Memoria global; el desglose es opcional', 'Overall memory; the breakdown is optional'),
  '/mental_status/memory/immediate': t('Span de dígitos o registro de 3 palabras (segundos)', 'Digit span or 3-word registration (seconds)'),
  '/mental_status/memory/working': t('Dígitos inversos. Prefrontal dorsolateral', 'Backward digit span. Dorsolateral prefrontal'),
  '/mental_status/memory/short_term': t('Recuerdo diferido a los 5–10 min. Lóbulo temporal medial', 'Delayed recall at 5–10 min. Medial temporal lobe'),
  '/mental_status/memory/long_term': t('Memoria remota o autobiográfica', 'Remote or autobiographical memory'),
  '/mental_status/memory/semantic': t('Conocimiento de conceptos y objetos. Temporal anterior', 'Knowledge of concepts and objects. Anterior temporal'),
  '/mental_status/memory/procedural': t('Aprendizaje de habilidades motoras. Ganglios basales y cerebelo', 'Motor skill learning. Basal ganglia and cerebellum'),
  '/mental_status/memory/recognition': t('Si mejora con claves o reconocimiento: fallo de recuperación (frontosubcortical); si no, de almacenamiento (temporal medial)', 'Improves with cues or recognition: retrieval deficit (frontosubcortical); if not, storage deficit (medial temporal)'),
  '/mental_status/memory/material': t('Verbal: temporal medial dominante; visual: no dominante', 'Verbal: dominant medial temporal; visual: non-dominant'),
  '/mental_status/executive/overall': t('Funciones ejecutivas globales; el desglose es opcional', 'Overall executive function; the breakdown is optional'),
  '/mental_status/executive/planning': t('Reloj, tareas de varios pasos. Prefrontal dorsolateral', 'Clock drawing, multi-step tasks. Dorsolateral prefrontal'),
  '/mental_status/executive/abstraction': t('Semejanzas y refranes. Prefrontal dorsolateral', 'Similarities and proverbs. Dorsolateral prefrontal'),
  '/mental_status/executive/judgment': t('Situaciones hipotéticas. Orbitofrontal', 'Hypothetical situations. Orbitofrontal'),
  '/mental_status/executive/phonemic_fluency': t('Palabras con P en 1 min. Prefrontal dorsolateral', 'Words starting with P in 1 min. Dorsolateral prefrontal'),
  '/mental_status/executive/inhibition': t('Go/no-go (FAB). Orbitofrontal', 'Go/no-go (FAB). Orbitofrontal'),
  '/mental_status/executive/flexibility': t('Secuencias de Luria; perseveración. Prefrontal dorsolateral', 'Luria sequences; perseveration. Dorsolateral prefrontal'),
  '/mental_status/executive/abulia': t('Falta de iniciativa y de conducta espontánea. Frontal medial', 'Lack of initiative and spontaneous behaviour. Medial frontal'),
  '/mental_status/praxis/overall': t('Apraxia sin especificar subtipo', 'Apraxia, subtype not specified'),
  '/mental_status/praxis/ideomotor': t('Imitar gestos y uso pantomímico. Parietal dominante', 'Gesture imitation and pantomime. Dominant parietal'),
  '/mental_status/praxis/ideomotor_limbs': t('Solo la mano no dominante sugiere desconexión callosal', 'Non-dominant hand only suggests callosal disconnection'),
  '/mental_status/praxis/ideational': t('Secuencia de varios pasos con objetos', 'Multi-step sequence with objects'),
  '/mental_status/praxis/constructional': t('Copia de un cubo o pentágonos', 'Copy a cube or pentagons'),
  '/mental_status/praxis/dressing': t('Dificultad para vestirse con la ropa del revés', 'Cannot orient clothing to the body'),
  '/mental_status/praxis/buccofacial': t('Soplar, toser o sacar la lengua a la orden', 'Blow, cough or protrude tongue on command'),
  '/mental_status/visuospatial/overall': t('Función visuoespacial global', 'Overall visuospatial function'),
  '/mental_status/visuospatial/perception': t('Orientación de líneas, rutas en un mapa', 'Line orientation, map routes'),
  '/mental_status/visuospatial/topographic': t('Perderse en lugares conocidos. Parahipocampo y retroesplenial', 'Getting lost in familiar places. Parahippocampal and retrosplenial'),
  '/mental_status/visuospatial/object_agnosia': t('No reconoce objetos por la vista. Vía ventral', 'Cannot recognise objects by sight. Ventral pathway'),
  '/mental_status/visuospatial/prosopagnosia': t('No reconoce caras. Vía ventral (fusiforme)', 'Cannot recognise faces. Ventral pathway (fusiform)'),
  '/mental_status/visuospatial/simultanagnosia': t('No integra una escena completa, solo detalles. Bálint', 'Cannot perceive a whole scene, only details. Bálint'),
  '/mental_status/visuospatial/optic_ataxia': t('Error al alcanzar objetos bajo control visual. Bálint', 'Misreaching under visual guidance. Bálint'),
  '/mental_status/visuospatial/ocular_apraxia': t('No dirige la mirada a un objetivo a la orden. Bálint', 'Cannot direct gaze to a target on command. Bálint'),
}
