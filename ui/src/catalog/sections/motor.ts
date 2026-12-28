// Catalog section: Motor: tone, strength by muscle, involuntary movements.
import type { Group, Section, Txt } from '../types'
import { t } from '../values'
import { TONE, ASHWORTH, f, presence, mrcF, MUSCLES, UPPER_DEFAULT, LOWER_DEFAULT, MORE_GROUPS } from '../fields'

export const toneLabels: Record<string, Txt> = {
  reduced: t('Hipotonía', 'Reduced'), spastic: t('Espástico', 'Spastic'), rigid_leadpipe: t('Rigidez en tubo de plomo', 'Lead-pipe rigidity'), rigid_cogwheel: t('Rigidez en rueda dentada', 'Cogwheel rigidity'),
}
export const motor: Section = {
  id: 'motor', title: t('Fuerza y tono (motor)', 'Strength and tone (motor)'),
  shortcut: t('Fuerza 5 en todos los grupos visibles', 'Strength 5 in all visible groups'),
  terms: ['debilidad', 'paresia', 'plejia', 'flojera', 'balance muscular', 'weakness', 'paresis'],
  groups: [
    { id: 'motor.upper', title: t('Miembros superiores (MRC)', 'Upper limbs (MRC)'), fields: MUSCLES.filter((m) => UPPER_DEFAULT.includes(m.id)).map((m) => mrcF(`/motor/groups/${m.id}/{S}`, m.label)) },
    { id: 'motor.lower', title: t('Miembros inferiores (MRC)', 'Lower limbs (MRC)'), fields: MUSCLES.filter((m) => LOWER_DEFAULT.includes(m.id)).map((m) => mrcF(`/motor/groups/${m.id}/{S}`, m.label)) },
    {
      id: 'motor.tone', title: t('Tono y maniobras', 'Tone and drift'), fields: [
        f('/motor/tone/upper_limb/{S}', t('Tono MMSS', 'Tone, upper limb'), 'select', TONE, { normal: 'normal', optLabels: toneLabels, terms: ['espasticidad', 'espástico', 'espástica', 'hipertonía', 'spasticity', 'hypertonia'] }),
        f('/motor/tone/lower_limb/{S}', t('Tono MMII', 'Tone, lower limb'), 'select', TONE, { normal: 'normal', optLabels: toneLabels, terms: ['espasticidad', 'espástico', 'espástica', 'hipertonía', 'spasticity', 'hypertonia'] }),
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
