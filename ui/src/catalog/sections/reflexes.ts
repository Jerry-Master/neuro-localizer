// Catalog section: Reflexes: tendon, plantar, pyramidal signs, clonus, primitive reflexes.
import type { Section, Txt } from '../types'
import { t } from '../values'
import { GRADE3P, f, presence, dtrF, DTRS } from '../fields'

export const PYR: [string, Txt][] = [
  ['hoffmann', t('Hoffmann', 'Hoffmann')], ['chaddock', t('Chaddock', 'Chaddock')], ['oppenheim', t('Oppenheim', 'Oppenheim')],
  ['gordon', t('Gordon', 'Gordon')], ['rossolimo', t('Rossolimo', 'Rossolimo')], ['schaeffer', t('Schaeffer', 'Schaeffer')],
]
export const reflexes: Section = {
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
        // Jaw jerk: absent or trace is common in healthy people; only 3+/4+ are abnormal (ALG-B-01, UI-B-10).
        dtrF('/reflexes/jaw_jerk', t('Mandibular (maseterino)', 'Jaw jerk'), { neutral: ['0', '1+'], severe: ['4+'] }),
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
