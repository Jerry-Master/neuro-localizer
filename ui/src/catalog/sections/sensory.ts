// Catalog section: Sensation: modalities by dermatome and nerve, and the sensory patterns.
import type { Group, Section, Txt } from '../types'
import { t } from '../values'
import { INTACT, MODALITIES, SEGMENTS, DERMATOMES, NERVES, NERVE_LABELS, MODALITY_LABELS, f, presence, sensF } from '../fields'

export const nerveLabel = (r: string): Txt => NERVE_LABELS[r] ?? t('Territorio nervioso', 'Nerve territory')
export const regionLabel = (r: string): Txt => (r.startsWith('n.') ? nerveLabel(r) : t(`Dermatoma ${r}`, `Dermatome ${r}`))
/** Body areas (ALG-F-14): where it is numb, without choosing a root or a nerve. */
export const AREA_LABELS: Record<string, Txt> = {
  face: t('Cara', 'Face'), perioral: t('Alrededor de la boca', 'Around the mouth'), shoulder: t('Hombro', 'Shoulder'), arm: t('Brazo', 'Upper arm'), forearm: t('Antebrazo', 'Forearm'),
  hand: t('Mano', 'Hand'), fingers: t('Dedos de la mano', 'Fingers'), chest: t('Tórax', 'Chest'), abdomen: t('Abdomen', 'Abdomen'), thigh: t('Muslo', 'Thigh'), leg: t('Pierna', 'Lower leg'),
  foot: t('Pie', 'Foot'), perineum: t('Periné', 'Perineum'),
}
export const PATTERNS: [string, Txt][] = [
  ['hemibody', t('Hemicorporal', 'Hemibody')], ['stocking', t('En calcetín', 'Stocking')], ['stocking_glove', t('En guante y calcetín', 'Glove and stocking')],
  ['saddle', t('En silla de montar', 'Saddle')], ['suspended', t('Suspendido', 'Suspended')], ['crossed', t('Cruzado (cara y cuerpo)', 'Crossed (face and body)')],
]
export const PATTERN_GROUPS = PATTERNS.map(([p, title]) => ({ id: `sens.more.pattern.${p}`, label: title }))
export const segOpts = SEGMENTS as readonly string[]
export const sensory: Section = {
  id: 'sensory', title: t('Sensibilidad', 'Sensation'),
  terms: ['anestesia', 'hipoestesia', 'hiperestesia', 'parestesias', 'disestesia', 'hormigueo', 'acorchamiento', 'numbness', 'paresthesia'],
  shortcut: t('Todo normal en este apartado', 'All normal in this section'),
  groups: [
    {
      id: 'sens.overall', title: t('Resumen por modalidad', 'Summary by modality'),
      fields: MODALITIES.map((m) => f(`/sensory/overall/${m}`, MODALITY_LABELS[m], 'seg', ['normal', 'abnormal'], { normal: 'normal' })),
    },
    {
      id: 'sens.areas', title: t('Zonas del cuerpo', 'Body areas'), kind: 'regions',
      fields: MODALITIES.flatMap((m) => Object.entries(AREA_LABELS).map(([a, lab]) => sensF(`/sensory/areas/${m}/${a}/{S}`, t(`${MODALITY_LABELS[m].es} · ${lab.es}`, `${MODALITY_LABELS[m].en} · ${lab.en}`)))),
    },
    {
      id: 'sens.dermatomes', title: t('Dermatomas', 'Dermatomes'), kind: 'regions',
      fields: MODALITIES.flatMap((m) => DERMATOMES.map((d) => sensF(`/sensory/regions/${m}/${d}/{S}`, t(`${MODALITY_LABELS[m].es} · ${d}`, `${MODALITY_LABELS[m].en} · ${d}`)))),
    },
    {
      id: 'sens.more.nerves', title: t('Territorios nerviosos', 'Peripheral nerve territories'), kind: 'regions', more: true,
      fields: MODALITIES.flatMap((m) => NERVES.map((n) => sensF(`/sensory/regions/${m}/${n}/{S}`, t(`${MODALITY_LABELS[m].es} · ${nerveLabel(n).es}`, `${MODALITY_LABELS[m].en} · ${nerveLabel(n).en}`)))),
    },
    {
      id: 'sens.more.level', title: t('Nivel sensitivo', 'Sensory level'), more: true, fields: [
        ...MODALITIES.map((m) => f(`/sensory/level/${m}/{S}`, t(`Nivel ${MODALITY_LABELS[m].es.toLowerCase()}`, `${MODALITY_LABELS[m].en} level`), 'segment', segOpts)),
        f('/sensory/level_convention', t('El nivel anotado es', 'The recorded level is'), 'seg', ['last_normal', 'first_abnormal'],
          { neutral: ['last_normal', 'first_abnormal'], optLabels: { last_normal: t('Último segmento normal', 'Last normal segment'), first_abnormal: t('Primer segmento alterado', 'First abnormal segment') } }),
      ],
    },
    ...PATTERNS.map(([p, title]): Group => ({
      id: `sens.more.pattern.${p}`, title: t(`Patrón ${title.es.toLowerCase()}`, `${title.en} pattern`), more: true, fields: [
        f(`/sensory/patterns/${p}/side`, t('Lado', 'Side'), 'seg', ['L', 'R', 'bilateral'], { neutral: ['L', 'R', 'bilateral'], optLabels: { L: t('Izquierdo', 'Left'), R: t('Derecho', 'Right') } }),
        f(`/sensory/patterns/${p}/modalities`, t('Modalidades', 'Modalities'), 'multi', MODALITIES, { neutral: [], optLabels: MODALITY_LABELS }),
        f(`/sensory/patterns/${p}/value`, t('Alteración', 'Change'), 'seg', ['hypo', 'anesthesia', 'hyper'], { severe: ['anesthesia'] }),
        f(`/sensory/patterns/${p}/includes_face`, t('Incluye la cara', 'Includes face'), 'bool', undefined, { neutral: [true, false] }),
        f(`/sensory/patterns/${p}/upper_bound`, t('Límite superior', 'Upper limit'), 'select', ['toes', 'ankle', 'mid_calf', 'knee', 'thigh', 'fingers', 'wrist', 'forearm'],
          {
            neutral: ['toes', 'ankle', 'mid_calf', 'knee', 'thigh', 'fingers', 'wrist', 'forearm'], optLabels: {
              toes: t('Dedos del pie', 'Toes'), ankle: t('Tobillo', 'Ankle'), mid_calf: t('Mitad de la pantorrilla', 'Mid-calf'), knee: t('Rodilla', 'Knee'),
              thigh: t('Muslo', 'Thigh'), fingers: t('Dedos de la mano', 'Fingers'), wrist: t('Muñeca', 'Wrist'), forearm: t('Antebrazo', 'Forearm'),
            },
          }),
        f(`/sensory/patterns/${p}/from`, t('Desde', 'From'), 'segment', segOpts, { neutral: segOpts }),
        f(`/sensory/patterns/${p}/to`, t('Hasta', 'To'), 'segment', segOpts, { neutral: segOpts }),
      ],
    })),
    {
      id: 'sens.more.cortical', title: t('Sensibilidad cortical', 'Cortical sensation'), more: true, fields: [
        f('/sensory/cortical/graphesthesia/{S}', t('Grafestesia', 'Graphesthesia'), 'seg', INTACT, { normal: 'intact' }),
        f('/sensory/cortical/topognosis/{S}', t('Topognosia', 'Topognosis'), 'seg', INTACT, { normal: 'intact' }),
        f('/sensory/cortical/stereognosis/{S}', t('Estereognosia', 'Stereognosis'), 'seg', INTACT, { normal: 'intact' }),
        f('/sensory/cortical/two_point_discrimination/{S}', t('Discriminación de dos puntos', 'Two-point discrimination'), 'seg', INTACT, { normal: 'intact' }),
        presence('/sensory/extinction/{S}', t('Extinción sensitiva', 'Sensory extinction')),
      ],
    },
    {
      id: 'sens.more.positive', title: t('Síntomas positivos', 'Positive symptoms'), kind: 'regions', more: true,
      fields: [...DERMATOMES, ...NERVES].map((r) => f(`/sensory/positive/${r}/{S}`, regionLabel(r), 'seg', ['paresthesia', 'dysesthesia', 'allodynia'],
        { optLabels: { paresthesia: t('Parestesias', 'Paraesthesia'), dysesthesia: t('Disestesias', 'Dysaesthesia'), allodynia: t('Alodinia', 'Allodynia') } })),
    },
  ],
}
