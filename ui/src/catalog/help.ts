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
  '/mental_status/attention': t('Atención sostenida: restar 7 en serie, meses al revés', 'Sustained attention: serial 7s, months backwards'),
  '/mental_status/memory/immediate': t('Span de dígitos o registro de 3 palabras (segundos)', 'Digit span or 3-word registration (seconds)'),
  '/mental_status/memory/short_term': t('Recuerdo diferido a los 5–10 min', 'Delayed recall at 5–10 min'),
  '/mental_status/memory/long_term': t('Memoria remota o autobiográfica', 'Remote or autobiographical memory'),
  '/mental_status/executive/planning': t('Reloj, tareas de varios pasos', 'Clock drawing, multi-step tasks'),
  '/mental_status/executive/abstraction': t('Semejanzas y refranes', 'Similarities and proverbs'),
  '/mental_status/executive/judgment': t('Situaciones hipotéticas', 'Hypothetical situations'),
  '/mental_status/executive/phonemic_fluency': t('Palabras con P en 1 min', 'Words starting with P in 1 min'),
  '/mental_status/executive/inhibition': t('Go/no-go (FAB)', 'Go/no-go (FAB)'),
  '/mental_status/executive/flexibility': t('Secuencias de Luria; perseveración', 'Luria sequences; perseveration'),
  '/mental_status/executive/abulia': t('Falta de iniciativa y de conducta espontánea', 'Lack of initiative and spontaneous behaviour'),
  '/mental_status/praxis/constructional': t('Copia de un cubo o pentágonos', 'Copy a cube or pentagons'),
  '/mental_status/praxis/dressing': t('Dificultad para vestirse con la ropa del revés', 'Cannot orient clothing to the body'),
  '/mental_status/praxis/buccofacial': t('Soplar, toser o sacar la lengua a la orden', 'Blow, cough or protrude tongue on command'),
  '/mental_status/visuospatial/perception': t('Orientación de líneas, rutas en un mapa', 'Line orientation, map routes'),
  '/mental_status/visuospatial/topographic': t('Perderse en lugares conocidos', 'Getting lost in familiar places'),
  '/mental_status/visuospatial/simultanagnosia': t('No integra una escena completa, solo detalles', 'Cannot perceive a whole scene, only details'),
}
