// Catalog section: Cranial nerves.
import type { Section, Txt } from '../types'
import { t } from '../values'
import { GRADE3, NWEAK, DIRS, f, presence, mrcF, isHomonymous, needsEye, hasVFDeficit, sensF } from '../fields'
import { SYNDROMES } from '../syndromes'

export const vfOpt: Record<string, Txt> = {
  full: t('Normales', 'Full'), homonymous_hemianopia: t('Hemianopsia homónima', 'Homonymous hemianopia'),
  homonymous_superior_quadrantanopia: t('Cuadrantanopsia homónima superior', 'Homonymous superior quadrantanopia'),
  homonymous_inferior_quadrantanopia: t('Cuadrantanopsia homónima inferior', 'Homonymous inferior quadrantanopia'),
  bitemporal_hemianopia: t('Hemianopsia bitemporal', 'Bitemporal hemianopia'), binasal_hemianopia: t('Hemianopsia binasal', 'Binasal hemianopia'),
  monocular_loss: t('Pérdida monocular', 'Monocular loss'), central_scotoma: t('Escotoma central', 'Central scotoma'),
  altitudinal_superior: t('Altitudinal superior', 'Superior altitudinal'), altitudinal_inferior: t('Altitudinal inferior', 'Inferior altitudinal'),
  constricted: t('Constricción concéntrica', 'Constricted'),
}
export const cranial: Section = {
  id: 'cranial', title: t('Pares craneales', 'Cranial nerves'),
  shortcut: t('Todo normal en este apartado', 'All normal in this section'),
  groups: [
    { id: 'cn.I', title: t('I · Olfato', 'I · Smell'), fields: [f('/cranial_nerves/I/smell/{S}', t('Olfato', 'Smell'), 'seg', GRADE3, { normal: 'normal', severe: ['absent'] })] },
    {
      id: 'cn.II', title: t('II · Visión', 'II · Vision'), fields: [
        f('/cranial_nerves/II/acuity/{S}', t('Agudeza visual', 'Visual acuity'), 'select', ['normal', 'reduced', 'light_perception', 'no_light_perception'],
          { normal: 'normal', severe: ['light_perception', 'no_light_perception'], optLabels: { light_perception: t('Percibe luz', 'Light perception'), no_light_perception: t('No percibe luz', 'No light perception') } }),
        f('/cranial_nerves/II/visual_fields/pattern', t('Campos visuales', 'Visual fields'), 'select', Object.keys(vfOpt), { normal: 'full', optLabels: vfOpt }),
        f('/cranial_nerves/II/visual_fields/hemifield', t('Hemicampo afectado', 'Affected hemifield'), 'seg', ['L', 'R'],
          { requires: 'pattern', neutral: ['L', 'R'], visibleIf: isHomonymous, optLabels: { L: t('Hemicampo izquierdo', 'Left hemifield'), R: t('Hemicampo derecho', 'Right hemifield') } }),
        f('/cranial_nerves/II/visual_fields/eye', t('Ojo afectado', 'Affected eye'), 'seg', ['L', 'R', 'bilateral'],
          { requires: 'pattern', neutral: ['L', 'R', 'bilateral'], visibleIf: needsEye, optLabels: { L: t('Izquierdo', 'Left'), R: t('Derecho', 'Right'), bilateral: t('Ambos', 'Both') } }),
        f('/cranial_nerves/II/visual_fields/macular_sparing', t('Respeto macular', 'Macular sparing'), 'bool', undefined, { requires: 'pattern', neutral: [true, false], visibleIf: hasVFDeficit }),
        f('/cranial_nerves/II/rapd', t('Defecto pupilar aferente', 'Relative afferent pupillary defect'), 'seg', ['none', 'L', 'R'],
          { normal: 'none', optLabels: { none: t('No', 'None'), L: t('Ojo izquierdo', 'Left eye'), R: t('Ojo derecho', 'Right eye') } }),
        f('/cranial_nerves/II/fundus/{S}', t('Fondo de ojo', 'Fundus'), 'seg', ['normal', 'papilledema', 'optic_atrophy', 'other'],
          { normal: 'normal', optLabels: { papilledema: t('Papiledema', 'Papilloedema'), optic_atrophy: t('Atrofia óptica', 'Optic atrophy'), other: t('Otro', 'Other') } }),
      ],
    },
    {
      id: 'cn.pupils', title: t('Pupilas y párpados', 'Pupils and eyelids'), fields: [
        f('/cranial_nerves/pupils/size/{S}', t('Tamaño pupilar', 'Pupil size'), 'seg', ['normal', 'miotic', 'mydriatic'], { normal: 'normal' }),
        f('/cranial_nerves/pupils/light_reaction/{S}', t('Reflejo fotomotor directo', 'Direct light reflex'), 'seg', ['brisk', 'sluggish', 'nonreactive'], { normal: 'brisk', severe: ['nonreactive'] }),
        f('/cranial_nerves/eyelids/ptosis/{S}', t('Ptosis', 'Ptosis'), 'seg', ['none', 'partial', 'complete'], { normal: 'none', severe: ['complete'] }),
      ],
    },
    {
      id: 'cn.eom', title: t('III, IV, VI · Motilidad ocular', 'III, IV, VI · Eye movements'), fields: [
        f('/cranial_nerves/eom/cn3_palsy/{S}', t('Paresia del III', 'CN III palsy'), 'seg', ['none', 'partial', 'complete'], { normal: 'none', severe: ['complete'] }),
        presence('/cranial_nerves/eom/cn4_palsy/{S}', t('Paresia del IV', 'CN IV palsy')),
        f('/cranial_nerves/eom/cn6_palsy/{S}', t('Paresia del VI', 'CN VI palsy'), 'seg', ['none', 'partial', 'complete'], { normal: 'none', severe: ['complete'] }),
        presence('/cranial_nerves/eom/ino/{S}', t('Oftalmoplejía internuclear (ojo que no aduce)', 'INO (eye failing to adduct)')),
        f('/cranial_nerves/eom/gaze_deviation', t('Desviación conjugada de la mirada', 'Conjugate gaze deviation'), 'seg', DIRS, { normal: 'none', dir: true }),
        f('/cranial_nerves/eom/horizontal_gaze_palsy', t('Parálisis de la mirada horizontal', 'Horizontal gaze palsy'), 'seg', ['none', 'L', 'R', 'bilateral'],
          { normal: 'none', optLabels: { none: t('No', 'None'), L: t('Hacia I', 'Leftward'), R: t('Hacia D', 'Rightward'), bilateral: t('Ambas', 'Both') } }),
        f('/cranial_nerves/eom/vertical_gaze_palsy', t('Parálisis de la mirada vertical', 'Vertical gaze palsy'), 'seg', ['none', 'upgaze', 'downgaze', 'both'],
          { normal: 'none', optLabels: { none: t('No', 'None'), upgaze: t('Supraversión', 'Upgaze'), downgaze: t('Infraversión', 'Downgaze'), both: t('Ambas', 'Both') } }),
        presence('/cranial_nerves/eom/skew_deviation', t('Desviación oblicua (skew)', 'Skew deviation')),
        f('/cranial_nerves/eom/diplopia', t('Diplopía', 'Diplopia'), 'select', ['absent', 'binocular_horizontal', 'binocular_vertical', 'monocular'],
          { normal: 'absent', optLabels: { absent: t('No', 'None'), binocular_horizontal: t('Binocular horizontal', 'Binocular horizontal'), binocular_vertical: t('Binocular vertical', 'Binocular vertical'), monocular: t('Monocular', 'Monocular') } }),
        presence('/cranial_nerves/eom/nystagmus/present', t('Nistagmo', 'Nystagmus'), { terms: ['vértigo', 'mareo', 'vertigo', 'dizziness'] }),
        f('/cranial_nerves/eom/nystagmus/type', t('Tipo de nistagmo', 'Nystagmus type'), 'select', ['horizontal', 'horizontal_torsional', 'vertical_upbeat', 'vertical_downbeat', 'torsional', 'gaze_evoked'],
          {
            requires: 'present', visibleIf: (g) => g('/cranial_nerves/eom/nystagmus/present') === 'present', optLabels: {
              horizontal: t('Horizontal', 'Horizontal'), horizontal_torsional: t('Horizontal-rotatorio', 'Horizontal-torsional'), vertical_upbeat: t('Vertical hacia arriba', 'Upbeat'),
              vertical_downbeat: t('Vertical hacia abajo', 'Downbeat'), torsional: t('Rotatorio', 'Torsional'), gaze_evoked: t('Evocado por la mirada', 'Gaze-evoked'),
            },
          }),
        f('/cranial_nerves/eom/nystagmus/fast_phase', t('Fase rápida', 'Fast phase'), 'select', ['L', 'R', 'direction_changing', 'up', 'down'],
          {
            requires: 'present', visibleIf: (g) => g('/cranial_nerves/eom/nystagmus/present') === 'present', optLabels: {
              L: t('Hacia I', 'Leftward'), R: t('Hacia D', 'Rightward'), direction_changing: t('Cambia de dirección', 'Direction-changing'), up: t('Hacia arriba', 'Up'), down: t('Hacia abajo', 'Down'),
            },
          }),
      ],
    },
    {
      id: 'cn.V', title: t('V · Trigémino', 'V · Trigeminal'), fields: [
        ...(['V1', 'V2', 'V3'] as const).flatMap((b) => [
          sensF(`/cranial_nerves/V/sensation/light_touch/${b}/{S}`, t(`Sensibilidad táctil ${b}`, `Light touch ${b}`)),
          sensF(`/cranial_nerves/V/sensation/pain_temp/${b}/{S}`, t(`Sensibilidad termoalgésica ${b}`, `Pain/temperature ${b}`)),
        ]),
        f('/cranial_nerves/V/corneal_reflex/{S}', t('Reflejo corneal', 'Corneal reflex'), 'seg', GRADE3, { normal: 'normal', severe: ['absent'] }),
        f('/cranial_nerves/V/jaw_motor/{S}', t('Masticación', 'Jaw strength'), 'seg', NWEAK, { normal: 'normal' }),
      ],
    },
    {
      id: 'cn.VII', title: t('VII · Paresia facial', 'VII · Facial palsy'),
      presets: SYNDROMES.filter((x) => x.group === 'cn.VII'),
      fields: [
        f('/cranial_nerves/VII/forehead/{S}', t('Frente', 'Forehead'), 'seg', NWEAK, { normal: 'normal' }),
        f('/cranial_nerves/VII/eye_closure/{S}', t('Cierre ocular', 'Eye closure'), 'seg', NWEAK, { normal: 'normal', terms: ['lagoftalmos', 'lagophthalmos'] }),
        f('/cranial_nerves/VII/lower_face/{S}', t('Tercio inferior', 'Lower face'), 'seg', NWEAK, { normal: 'normal' }),
      ],
    },
    {
      id: 'cn.VIII', title: t('VIII · Audición', 'VIII · Hearing'), fields: [
        f('/cranial_nerves/VIII/hearing/{S}', t('Audición', 'Hearing'), 'seg', GRADE3, { normal: 'normal', severe: ['absent'] }),
        f('/cranial_nerves/VIII/weber', t('Weber', 'Weber'), 'seg', ['midline', 'lateralizes_L', 'lateralizes_R'],
          { normal: 'midline', optLabels: { midline: t('Centrado', 'Midline'), lateralizes_L: t('Lateraliza a I', 'Lateralizes left'), lateralizes_R: t('Lateraliza a D', 'Lateralizes right') } }),
        f('/cranial_nerves/VIII/rinne/{S}', t('Rinne', 'Rinne'), 'seg', ['positive', 'negative'], { normal: 'positive' }),
      ],
    },
    {
      id: 'cn.IX', title: t('IX–XII · Pares bajos', 'IX–XII · Lower cranial nerves'), fields: [
        f('/cranial_nerves/IX_X/palate_elevation/{S}', t('Elevación del velo del paladar', 'Palate elevation'), 'seg', NWEAK, { normal: 'normal' }),
        f('/cranial_nerves/IX_X/uvula_deviation', t('Desviación de la úvula', 'Uvula deviation'), 'seg', DIRS, { normal: 'none', dir: true }),
        f('/cranial_nerves/IX_X/gag/{S}', t('Reflejo nauseoso', 'Gag reflex'), 'seg', GRADE3, { normal: 'normal' }),
        presence('/cranial_nerves/IX_X/dysphagia', t('Disfagia', 'Dysphagia')),
        presence('/cranial_nerves/IX_X/dysphonia', t('Disfonía', 'Dysphonia')),
        mrcF('/cranial_nerves/XI/scm/{S}', t('XI · Esternocleidomastoideo', 'XI · Sternocleidomastoid')),
        mrcF('/cranial_nerves/XI/trapezius/{S}', t('XI · Trapecio', 'XI · Trapezius')),
        f('/cranial_nerves/XII/deviation', t('XII · Desviación de la lengua', 'XII · Tongue deviation'), 'seg', DIRS, { normal: 'none', dir: true }),
        presence('/cranial_nerves/XII/atrophy/{S}', t('XII · Atrofia lingual', 'XII · Tongue atrophy')),
        presence('/cranial_nerves/XII/fasciculations', t('XII · Fasciculaciones linguales', 'XII · Tongue fasciculations')),
      ],
    },
    {
      id: 'cn.more', title: t('Otros hallazgos de pares craneales', 'Other cranial nerve findings'), more: true, fields: [
        f('/cranial_nerves/pupils/size_mm/{S}', t('Diámetro pupilar', 'Pupil diameter'), 'number', undefined, { min: 1, max: 9, step: 0.5, unit: t('mm', 'mm'), neutral: [] }),
        f('/cranial_nerves/pupils/anisocoria_mm', t('Anisocoria', 'Anisocoria'), 'number', undefined, { min: 0, max: 8, step: 0.5, unit: t('mm', 'mm'), normal: 0 }),
        f('/cranial_nerves/pupils/anisocoria_greater_in', t('Anisocoria mayor con', 'Anisocoria greater in'), 'seg', ['none', 'light', 'dark'],
          { normal: 'none', optLabels: { none: t('Igual', 'Equal'), light: t('Luz', 'Light'), dark: t('Oscuridad', 'Dark') } }),
        f('/cranial_nerves/pupils/accommodation/{S}', t('Reflejo de acomodación', 'Accommodation (near) reaction'), 'seg', ['brisk', 'sluggish', 'nonreactive'], { normal: 'brisk', severe: ['nonreactive'] }),
        f('/cranial_nerves/II/acuity_measured/{S}', t('Agudeza visual medida (Snellen o decimal)', 'Measured visual acuity (Snellen or decimal)'), 'measure', undefined, { neutral: [] }),
        f('/cranial_nerves/pupils/light_reaction_consensual/{S}', t('Reflejo consensual', 'Consensual light reflex'), 'seg', ['brisk', 'sluggish', 'nonreactive'], { normal: 'brisk', severe: ['nonreactive'] }),
        presence('/cranial_nerves/II/visual_extinction', t('Extinción visual', 'Visual extinction')),
        f('/cranial_nerves/V/jaw_deviation', t('Desviación mandibular', 'Jaw deviation'), 'seg', DIRS, { normal: 'none', dir: true }),
        presence('/cranial_nerves/VII/automatic_voluntary_dissociation/{S}', t('Disociación automático-voluntaria (VII)', 'Automatic-voluntary dissociation (VII)')),
        f('/cranial_nerves/VII/taste_anterior/{S}', t('Gusto (2/3 anteriores)', 'Taste (anterior 2/3)'), 'seg', GRADE3, { normal: 'normal' }),
        presence('/cranial_nerves/VII/hyperacusis/{S}', t('Hiperacusia', 'Hyperacusis')),
        f('/cranial_nerves/VIII/head_impulse/{S}', t('Impulso cefálico', 'Head impulse test'), 'seg', ['normal', 'abnormal'], { normal: 'normal', optLabels: { abnormal: t('Patológico', 'Abnormal') }, terms: ['vértigo', 'mareo', 'vertigo', 'dizziness'] }),
      ],
    },
  ],
}
