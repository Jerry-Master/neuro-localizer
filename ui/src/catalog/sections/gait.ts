// Catalog section: Coordination and gait.
import type { Section, Txt } from '../types'
import { t } from '../values'
import { WALK, DIRS, f, presence } from '../fields'

export const coordination: Section = {
  id: 'coordination', title: t('Coordinación', 'Coordination'),
  shortcut: t('Todo normal en este apartado', 'All normal in this section'),
  groups: [
    {
      id: 'coord.main', title: t('Pruebas de coordinación', 'Coordination tests'), fields: [
        f('/coordination/finger_nose/{S}', t('Dedo-nariz', 'Finger-nose'), 'seg', ['normal', 'dysmetria', 'intention_tremor', 'limited_by_weakness'],
          { normal: 'normal', neutral: ['limited_by_weakness'], optLabels: { dysmetria: t('Dismetría', 'Dysmetria'), intention_tremor: t('Temblor intencional', 'Intention tremor'), limited_by_weakness: t('No valorable por paresia', 'Limited by weakness') } }),
        f('/coordination/heel_shin/{S}', t('Talón-rodilla', 'Heel-shin'), 'seg', ['normal', 'ataxic', 'limited_by_weakness'],
          { normal: 'normal', neutral: ['limited_by_weakness'], optLabels: { ataxic: t('Atáxico', 'Ataxic'), limited_by_weakness: t('No valorable por paresia', 'Limited by weakness') } }),
        f('/coordination/rapid_alternating/{S}', t('Movimientos alternantes', 'Rapid alternating movements'), 'seg', ['normal', 'dysdiadochokinesia', 'limited_by_weakness'],
          { normal: 'normal', neutral: ['limited_by_weakness'], optLabels: { dysdiadochokinesia: t('Disdiadococinesia', 'Dysdiadochokinesia'), limited_by_weakness: t('No valorable por paresia', 'Limited by weakness') } }),
        presence('/coordination/truncal_ataxia', t('Ataxia troncal', 'Truncal ataxia')),
      ],
    },
    { id: 'coord.more', title: t('Rebote', 'Rebound'), more: true, fields: [f('/coordination/rebound/{S}', t('Rebote', 'Rebound'), 'seg', ['normal', 'impaired'], { normal: 'normal', optLabels: { impaired: t('Alterado', 'Impaired') } })] },
  ],
}

export const gaitPatterns: Record<string, Txt> = {
  normal: t('Normal', 'Normal'), hemiparetic: t('Hemiparética', 'Hemiparetic'), spastic_paraparetic: t('Paraparética espástica', 'Spastic paraparetic'),
  spastic_scissoring: t('En tijera', 'Scissoring'), cerebellar_ataxic: t('Atáxica cerebelosa', 'Cerebellar ataxic'), sensory_ataxic: t('Atáxica sensitiva', 'Sensory ataxic'),
  vestibular: t('Vestibular', 'Vestibular'), apraxic_frontal: t('Apráxica (frontal)', 'Apraxic (frontal)'), parkinsonian: t('Parkinsoniana', 'Parkinsonian'),
  steppage: t('En estepaje', 'Steppage'), waddling: t('Anadeante', 'Waddling'), antalgic: t('Antiálgica', 'Antalgic'), unable: t('No deambula', 'Unable to walk'), other: t('Otra', 'Other'),
}
export const gait: Section = {
  id: 'gait', title: t('Marcha y equilibrio', 'Gait and balance'),
  shortcut: t('Todo normal en este apartado', 'All normal in this section'),
  groups: [
    {
      id: 'gait.main', title: t('Marcha y Romberg', 'Gait and Romberg'), fields: [
        f('/gait/pattern', t('Patrón de marcha', 'Gait pattern'), 'select', Object.keys(gaitPatterns), { normal: 'normal', severe: ['unable'], neutral: ['other'], optLabels: gaitPatterns }),
        f('/gait/tandem', t('Marcha en tándem', 'Tandem gait'), 'seg', WALK, { normal: 'normal', optLabels: { impaired: t('Alterada', 'Impaired'), unable: t('Imposible', 'Unable') } }),
        f('/gait/heel_walk/{S}', t('Marcha de talones', 'Heel walking'), 'seg', WALK, { normal: 'normal', optLabels: { impaired: t('Alterada', 'Impaired'), unable: t('Imposible', 'Unable') } }),
        f('/gait/toe_walk/{S}', t('Marcha de puntillas', 'Toe walking'), 'seg', WALK, { normal: 'normal', optLabels: { impaired: t('Alterada', 'Impaired'), unable: t('Imposible', 'Unable') } }),
        f('/gait/lateropulsion', t('Lateropulsión', 'Lateropulsion'), 'seg', DIRS, { normal: 'none', dir: true, optLabels: { none: t('No', 'None') } }),
        f('/gait/romberg/result', t('Romberg', 'Romberg'), 'seg', ['negative', 'positive', 'unable_to_stand'], { normal: 'negative', optLabels: { unable_to_stand: t('No se mantiene en pie', 'Unable to stand') } }),
      ],
    },
    {
      id: 'gait.more', title: t('Detalle del Romberg', 'Romberg details'), more: true, fields: [
        f('/gait/romberg/fall_direction', t('Romberg: dirección de la caída', 'Romberg: fall direction'), 'seg', ['L', 'R', 'forward', 'backward'],
          { requires: 'result', neutral: ['L', 'R', 'forward', 'backward'], optLabels: { L: t('Hacia I', 'Left'), R: t('Hacia D', 'Right'), forward: t('Adelante', 'Forward'), backward: t('Atrás', 'Backward') } }),
        f('/gait/romberg/unsteady_eyes_open', t('Romberg: inestable con ojos abiertos', 'Romberg: unsteady with eyes open'), 'bool', undefined, { requires: 'result', neutral: [true, false] }),
      ],
    },
  ],
}
