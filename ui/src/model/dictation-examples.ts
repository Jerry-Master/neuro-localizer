import type { Locale } from '../catalog/types'

/** Phrases the dictation really understands (test/dictation-examples.test.ts parses every one). Shown while the text box is empty. */
export const DICTATION_EXAMPLES: Record<Locale, string[]> = {
  es: [
    'Fuerza 4 de 5 en flexión de codo derecho. Babinski derecho.',
    'Parálisis facial derecha que respeta la frente',
    'Heminegligencia izquierda',
    'Le cuesta tragar, ptosis y pupila pequeña a la derecha',
    'Túnel carpiano derecho',
    'Hemihipoestesia izquierda que incluye la cara',
  ],
  en: [
    'Strength 4 out of 5 right elbow flexion. Right Babinski.',
    'Right central facial palsy',
    'Left neglect',
    'Right cerebellar syndrome',
    'Right Horner syndrome',
  ],
}
