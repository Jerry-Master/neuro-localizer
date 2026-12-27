// Copy of the guided tutorial. One short sentence per step: the animation explains, the text only names it.
import type { Locale } from '../catalog/types'
const e = (es: string, en: string) => ({ es, en })
const TUT = {
  'open': e('Tutorial', 'Tutorial'), 'resume': e('Seguir', 'Resume'), 'dismiss': e('No mostrar el tutorial', 'Do not show the tutorial'),
  'dismissed': e('El tutorial queda en el menú ···', 'The tutorial stays in the ··· menu'), 'undo': e('Deshacer', 'Undo'),
  'done': e('Tu exploración sigue como la dejaste', 'Your examination is as you left it'),
  'next': e('Siguiente', 'Next'), 'finish': e('Terminar', 'Finish'), 'back': e('Paso anterior', 'Previous step'), 'replay': e('Repetir la animación', 'Replay the animation'), 'exit': e('Salir del tutorial', 'Leave the tutorial'),
  'step': e('Tutorial, paso {i} de {n}', 'Tutorial, step {i} of {n}'),
  'ch.write': e('Anotar', 'Record'), 'ch.dictate': e('Dictar', 'Dictate'), 'ch.localize': e('Localizar', 'Localize'), 'ch.viewer': e('Explorar en 3D', 'Explore in 3D'), 'ch.course': e('Evolución', 'Course'),

  'sections': e('Toca un apartado para abrirlo. En violeta, lo normal sin confirmar.', 'Tap a section to open it. Violet means normal, not confirmed.'),
  'mark': e('Marca ✗ solo en lo alterado y elige el grado.', 'Mark ✗ only on what is abnormal and choose the grade.'),
  'scales': e('Fuerza, reflejos, Ashworth y House-Brackmann llevan la escala completa.', 'Strength, reflexes, Ashworth and House-Brackmann use the full scale.'),
  'short': e('Cognición y sensibilidad van resumidas. De MoCA, MMSE, Glasgow y NIHSS, solo el total.', 'Cognition and sensation are shortened. For MoCA, MMSE, Glasgow and NIHSS, only the total.'),
  'dictate': e('Dicta los signos seguidos, con su lado y su grado.', 'Dictate the signs in a row, with side and grade.'),
  'confirm': e('Nada cuenta hasta que lo confirmas.', 'Nothing counts until you confirm it.'),
  'localize': e('Repasa lo anotado y localiza.', 'Check what you recorded and localize.'),
  'result': e('El porcentaje compara localizaciones. No es la probabilidad de un diagnóstico.', 'The percentage compares localizations. It is not the probability of a diagnosis.'),
  'matrix': e('Qué apoya cada localización y qué va en contra.', 'What supports each localization and what goes against it.'),
  'graph': e('Toca un hallazgo y sigue su línea hasta el resultado.', 'Tap a finding and follow its line to the result.'),
  'rotate.touch': e('Un dedo gira. Dos acercan.', 'One finger rotates. Two zoom.'), 'rotate.mouse': e('Arrastra para girar. La rueda acerca.', 'Drag to rotate. The wheel zooms.'),
  'layers': e('Quita capas para ver lo que hay debajo.', 'Remove layers to see what lies beneath.'),
  'explode': e('Arrastra para separar las piezas.', 'Drag to pull the pieces apart.'),
  'find': e('Escribe un nombre y el visor te lleva.', 'Type a name and the viewer takes you there.'),
  'pathway': e('Dibuja la vía entera y recórrela por estaciones.', 'Draw the whole pathway and follow it station by station.'),
  'isolate': e('Deja solo esta pieza.', 'Keep only this piece.'),
  'date': e('Cada fecha copia la anterior: anota solo lo que cambia.', 'Each date copies the previous one: record only what changes.'),
  'changes': e('Azul, mejora. Naranja, empeora. Negro, esperable.', 'Blue, better. Orange, worse. Black, expected.'),
} satisfies Record<string, { es: string; en: string }>
export type TutKey = keyof typeof TUT
export function tut(k: TutKey, l: Locale, p?: Record<string, string | number>): string {
  let s: string = TUT[k][l]
  if (p) for (const [a, b] of Object.entries(p)) s = s.split(`{${a}}`).join(String(b))
  return s
}
