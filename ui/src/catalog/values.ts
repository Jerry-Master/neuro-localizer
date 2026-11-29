import type { Txt } from './types'
export const t = (es: string, en: string): Txt => ({ es, en })

/** Shared clinical labels for schema enum values. Field-level optLabels override these. */
export const VALUE_LABELS: Record<string, Txt> = {
  normal: t('Normal', 'Normal'),
  reduced: t('Disminuido', 'Reduced'),
  absent: t('Ausente', 'Absent'),
  present: t('Presente', 'Present'),
  weak: t('Débil', 'Weak'),
  intact: t('Conservada', 'Intact'),
  impaired: t('Alterada', 'Impaired'),
  mild: t('Leve', 'Mild'),
  moderate: t('Moderada', 'Moderate'),
  severe: t('Grave', 'Severe'),
  oriented: t('Orientado', 'Oriented'),
  disoriented: t('Desorientado', 'Disoriented'),
  none: t('No', 'None'),
  partial: t('Parcial', 'Partial'),
  complete: t('Completa', 'Complete'),
  hypo: t('Hipo', 'Hypo'),
  anesthesia: t('Anestesia', 'Anaesthesia'),
  hyper: t('Hiper', 'Hyper'),
  abnormal: t('Alterada', 'Abnormal'),
  brisk: t('Normal', 'Brisk'),
  sluggish: t('Lenta', 'Sluggish'),
  nonreactive: t('Arreactiva', 'Non-reactive'),
  miotic: t('Miosis', 'Miotic'),
  mydriatic: t('Midriasis', 'Mydriatic'),
  alert: t('Alerta', 'Alert'),
  drowsy: t('Somnoliento', 'Drowsy'),
  stupor: t('Estupor', 'Stupor'),
  coma: t('Coma', 'Coma'),
  fluent: t('Fluente', 'Fluent'),
  nonfluent: t('No fluente', 'Non-fluent'),
  mute: t('Mudo', 'Mute'),
  positive: t('Positivo', 'Positive'),
  negative: t('Negativo', 'Negative'),
  unable: t('Incapaz', 'Unable'),
  flexor: t('Flexor', 'Flexor'),
  extensor: t('Extensor', 'Extensor'),
  equivocal: t('Equívoco', 'Equivocal'),
  not_obtainable: t('No obtenible', 'Not obtainable'),
  unsustained: t('Agotable', 'Unsustained'),
  sustained: t('Sostenido', 'Sustained'),
  true: t('Sí', 'Yes'),
  false: t('No', 'No'),
  L: t('Izq.', 'Left'),
  R: t('Der.', 'Right'),
  bilateral: t('Bilateral', 'Bilateral'),
  unknown: t('Desconocido', 'Unknown'),
  verbal: t('Verbal', 'Verbal'),
  visual: t('Visual', 'Visual'),
  both: t('Ambos', 'Both'),
  improves: t('Mejora', 'Improves'), no_improvement: t('No mejora', 'No improvement'), left_only: t('Solo izquierda', 'Left only'), right_only: t('Solo derecha', 'Right only'),
}

/** Severity scale shared by the neuropsychology items (schema $defs.severity). */
export const SEVERITY = ['intact', 'mild', 'moderate', 'severe'] as const
export const SEVERITY_LABELS: Record<string, Txt> = { intact: t('Intacta', 'Intact'), mild: t('Leve', 'Mild'), moderate: t('Moderada', 'Moderate'), severe: t('Grave', 'Severe') }

export const SIDE_SHORT: Record<'L' | 'R', Txt> = { R: t('D', 'R'), L: t('I', 'L') }
export const SIDE_WORD: Record<'L' | 'R', Txt> = { R: t('(lado derecho)', '(right side)'), L: t('(lado izquierdo)', '(left side)') }
export const DIR_LABELS: Record<string, Txt> = {
  none: t('Sin desviación', 'None'),
  L: t('Hacia I', 'To the left'),
  R: t('Hacia D', 'To the right'),
}
