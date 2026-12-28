// Catalog section: Mental status (consciousness, orientation, language, neglect…).
import type { Section } from '../types'
import { t } from '../values'
import { INTACT, ORIENTED, f, presence } from '../fields'

export const mental: Section = {
  id: 'mental', title: t('Estado mental, lenguaje y habla', 'Mental status, language and speech'),
  shortcut: t('Todo normal en este apartado', 'All normal in this section'),
  groups: [
    {
      id: 'mental.main', title: t('Consciencia, orientación y lenguaje', 'Consciousness, orientation and language'), fields: [
        f('/mental_status/consciousness', t('Nivel de consciencia', 'Level of consciousness'), 'seg', ['alert', 'drowsy', 'stupor', 'coma'], { normal: 'alert', severe: ['stupor', 'coma'] }),
        f('/mental_status/orientation/person', t('Orientación en persona', 'Oriented to person'), 'seg', ORIENTED, { normal: 'oriented' }),
        f('/mental_status/orientation/place', t('Orientación en lugar', 'Oriented to place'), 'seg', ORIENTED, { normal: 'oriented' }),
        f('/mental_status/orientation/time', t('Orientación en tiempo', 'Oriented to time'), 'seg', ORIENTED, { normal: 'oriented' }),
        f('/mental_status/language/fluency', t('Fluencia del lenguaje', 'Speech fluency'), 'seg', ['fluent', 'nonfluent', 'mute'], { normal: 'fluent' }),
        f('/mental_status/language/comprehension', t('Comprensión', 'Comprehension'), 'seg', INTACT, { normal: 'intact' }),
        f('/mental_status/language/repetition', t('Repetición', 'Repetition'), 'seg', INTACT, { normal: 'intact' }),
        f('/mental_status/language/naming', t('Denominación', 'Naming'), 'seg', INTACT, { normal: 'intact' }),
        f('/mental_status/language/aphasia_type', t('Tipo de afasia', 'Aphasia type'), 'select',
          ['none', 'broca', 'wernicke', 'global', 'conduction', 'transcortical_motor', 'transcortical_sensory', 'mixed_transcortical', 'anomic', 'unclassified'],
          {
            normal: 'none', optLabels: {
              none: t('Sin afasia', 'No aphasia'), broca: t('Broca', 'Broca'), wernicke: t('Wernicke', 'Wernicke'), global: t('Global', 'Global'),
              conduction: t('De conducción', 'Conduction'), transcortical_motor: t('Transcortical motora', 'Transcortical motor'),
              transcortical_sensory: t('Transcortical sensitiva', 'Transcortical sensory'), mixed_transcortical: t('Transcortical mixta', 'Mixed transcortical'),
              anomic: t('Anómica', 'Anomic'), unclassified: t('No clasificable', 'Unclassified'),
            },
          }),
        presence('/speech/dysarthria', t('Disartria', 'Dysarthria')),
      ],
    },
    {
      id: 'mental.more', title: t('Glasgow, negligencia y signos corticales', 'Glasgow, neglect and cortical signs'), more: true, fields: [
        f('/mental_status/gcs', t('Glasgow', 'Glasgow Coma Scale'), 'number', undefined, { min: 3, max: 15, normal: 15 }),
        f('/mental_status/orientation/situation', t('Orientación en situación', 'Oriented to situation'), 'seg', ORIENTED, { normal: 'oriented' }),
        f('/mental_status/orientation/count', t('Esferas orientadas (0–4)', 'Orientation count (0–4)'), 'number', undefined, { min: 0, max: 4, neutral: [0, 1, 2, 3, 4] }),
        f('/mental_status/language/reading', t('Lectura', 'Reading'), 'seg', INTACT, { normal: 'intact' }),
        f('/mental_status/language/writing', t('Escritura', 'Writing'), 'seg', INTACT, { normal: 'intact' }),
        f('/mental_status/language/dominant_hemisphere', t('Hemisferio dominante (lenguaje)', 'Language-dominant hemisphere'), 'seg', ['L', 'R', 'bilateral', 'unknown'],
          { neutral: ['L', 'R', 'bilateral', 'unknown'], optLabels: { L: t('Izquierdo', 'Left'), R: t('Derecho', 'Right') } }),
        f('/meta/handedness', t('Lateralidad manual', 'Handedness'), 'seg', ['right', 'left', 'ambidextrous', 'unknown'],
          { neutral: ['right', 'left', 'ambidextrous', 'unknown'], optLabels: { right: t('Diestro', 'Right'), left: t('Zurdo', 'Left'), ambidextrous: t('Ambidiestro', 'Ambidextrous') } }),
        f('/mental_status/neglect/side', t('Lado ignorado', 'Ignored side'), 'seg', ['none', 'L', 'R'],
          { normal: 'none', optLabels: { none: t('No', 'None'), L: t('Izquierdo', 'Left'), R: t('Derecho', 'Right') } }),
        f('/mental_status/neglect/modalities', t('Negligencia: modalidades', 'Neglect: modalities'), 'multi', ['visual', 'tactile', 'motor', 'auditory'],
          { requires: 'side', neutral: [], optLabels: { visual: t('Visual', 'Visual'), tactile: t('Táctil', 'Tactile'), motor: t('Motora', 'Motor'), auditory: t('Auditiva', 'Auditory') } }),
        presence('/mental_status/cortical_signs/anosognosia', t('Anosognosia', 'Anosognosia')),
        presence('/mental_status/cortical_signs/gerstmann', t('Síndrome de Gerstmann', 'Gerstmann syndrome')),
        f('/speech/dysarthria_type', t('Tipo de disartria', 'Dysarthria type'), 'select', ['spastic', 'flaccid', 'ataxic_scanning', 'hypokinetic', 'hyperkinetic', 'mixed'],
          {
            optLabels: {
              spastic: t('Espástica', 'Spastic'), flaccid: t('Flácida', 'Flaccid'), ataxic_scanning: t('Atáxica (escándida)', 'Ataxic (scanning)'),
              hypokinetic: t('Hipocinética', 'Hypokinetic'), hyperkinetic: t('Hipercinética', 'Hyperkinetic'), mixed: t('Mixta', 'Mixed'),
            },
          }),
        presence('/speech/apraxia_of_speech', t('Apraxia del habla', 'Apraxia of speech')),
        f('/meta/nihss', t('NIHSS (0–42)', 'NIHSS (0–42)'), 'number', undefined, { min: 0, max: 42, normal: 0 }),
      ],
    },
  ],
}

/** Domain = binary parent (overall) + optional breakdown. Children are indented and only shown once the parent is altered or a child has a value. */
