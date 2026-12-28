// Catalog section: Cognition domains (memory, executive, visuospatial…).
import type { Field, Section, Value } from '../types'
import { t } from '../values'
import { f, presence, sevF } from '../fields'

export const domain = (base: string, parent: Field, children: Field[]): Field[] => {
  const kids = children.map((c) => c.ptr)
  const show = (get: (p: string) => Value | undefined) => {
    const pv = get(`${base}/overall`)
    return (pv !== undefined && String(pv) !== String(parent.normal)) || kids.some((p) => get(p) !== undefined)
  }
  const par: Field = parent.normal === 'intact' ? { ...parent, options: ['intact', 'impaired'], severe: ['impaired'], optLabels: { intact: t('Normal', 'Normal'), impaired: t('Alterada', 'Altered') } } : parent
  return [par, ...children.map((c) => ({ ...c, child: true, direct: true, visibleIf: c.visibleIf ? (g: (p: string) => Value | undefined) => show(g) && c.visibleIf!(g) : show }))]
}
export const RECOGNITION = ['improves', 'no_improvement'] as const
export const MATERIAL = ['verbal', 'visual', 'both'] as const
export const LIMBS = ['both', 'left_only', 'right_only'] as const
export const cognition: Section = {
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
