// Catalog section: Fatigability, meningeal signs, sphincters and provocative tests.
import type { Section } from '../types'
import { t } from '../values'
import { GRADE3, GRADE3P, f, presence } from '../fields'
import { NOTE_GROUPS } from '../notes'

export const fatigability: Section = {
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
export const meningeal: Section = {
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

export const sphincters: Section = {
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

export const maneuvers: Section = { id: 'maneuvers', title: t('Maniobras, dolor y autonómico', 'Provocative tests, pain and autonomic'), folded: true, groups: [...NOTE_GROUPS.maneuvers, ...NOTE_GROUPS.autonomic] }
