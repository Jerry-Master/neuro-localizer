// Copy of the guided tutorial. One short sentence per step: the animation explains, the text only names it.
import type { Locale } from '../catalog/types'
const e = (es: string, en: string) => ({ es, en })
const TUT = {
  'open': e('Tutorial', 'Tutorial'), 'resume': e('Seguir', 'Resume'), 'dismiss': e('No mostrar el tutorial', 'Do not show the tutorial'),
  'dismissed': e('El tutorial queda en el menú ···', 'The tutorial stays in the ··· menu'), 'undo': e('Deshacer', 'Undo'),
  'done': e('Tu exploración sigue como la dejaste. En «Casos de ejemplo» puedes probar con otras.', 'Your examination is as you left it. «Example cases» has others to try.'),
  'where': e('{ch} · {i}/{n}', '{ch} · {i}/{n}'), 'try': e('Ahora pruébalo tú.', 'Now try it yourself.'), 'loading': e('Cargando el modelo 3D…', 'Loading the 3D model…'), 'preparing': e('Preparando el paso…', 'Getting the step ready…'), 'chapters': e('Capítulos', 'Chapters'),
  'next': e('Siguiente', 'Next'), 'finish': e('Terminar', 'Finish'), 'back': e('Paso anterior', 'Previous step'), 'replay': e('Repetir la animación', 'Replay the animation'), 'exit': e('Salir del tutorial', 'Leave the tutorial'),
  'step': e('Tutorial, paso {i} de {n}', 'Tutorial, step {i} of {n}'),
  'ch.write': e('Anotar', 'Record'), 'ch.dictate': e('Dictar', 'Dictate'), 'ch.localize': e('Localizar', 'Localize'), 'ch.viewer': e('Explorar en 3D', 'Explore in 3D'), 'ch.course': e('Evolución', 'Course'),

  'sections': e('Abre un apartado o busca un hallazgo o síndrome. Lo violeta es normal sin confirmar y no cuenta hasta que lo confirmes.', 'Open a section or search a finding or syndrome. Violet is normal, not confirmed, and does not count until you confirm it.'),
  'mark': e('Marca ✗ solo en lo alterado y elige el grado.', 'Mark ✗ only on what is abnormal and choose the grade.'),
  'scales': e('Fuerza, reflejos, Ashworth y House-Brackmann llevan la escala completa.', 'Strength, reflexes, Ashworth and House-Brackmann use the full scale.'),
  'short': e('Cognición y sensibilidad van resumidas: elige el grado.', 'Cognition and sensation are shortened: choose the grade.'),
  'dictate': e('Dicta los signos seguidos, con su lado y su grado.', 'Dictate the signs in a row, with side and grade.'),
  'confirm': e('Nada cuenta hasta que lo confirmas. Lo que no sirva, descártalo.', 'Nothing counts until you confirm it. Discard what is wrong.'),
  'localize': e('Repasa lo anotado y obtén el resultado.', 'Check what you recorded and get the result.'),
  'result': e('El porcentaje compara localizaciones; no es la probabilidad de un diagnóstico. La escalera dice hasta qué nivel se puede estar seguro.', 'The percentage compares localizations; it is not the probability of a diagnosis. The ladder shows how far it can be trusted.'),
  'matrix': e('Qué apoya cada localización y qué va en contra; «En duda», las otras posibles. Lo no justificado, en «Sin explicar», dentro de «Explicaciones».', 'What supports each localization and what goes against it; «In doubt», the other possible ones. Anything unjustified, in «Not explained», under «Explanations».'),
  'graph': e('Sigue un hallazgo hasta el resultado: en la corteza, algunos hallazgos señalan un giro concreto.', 'Follow a finding to the result: in the cortex, some findings point to a specific gyrus.'),
  'rotate.touch': e('Un dedo gira, dos acercan. Desde el resultado, ⤢ amplía el visor; «Cerrar» vuelve.', 'One finger rotates, two zoom. From the result, ⤢ enlarges the viewer; «Close» goes back.'), 'rotate.mouse': e('Arrastra para girar; la rueda acerca. Desde el resultado, ⤢ amplía el visor; «Cerrar» vuelve.', 'Drag to rotate; the wheel zooms. From the result, ⤢ enlarges the viewer; «Close» goes back.'),
  'layers': e('Quita capas para ver lo que hay debajo. La leyenda explica los colores.', 'Remove layers to see what lies beneath. The legend explains the colours.'),
  'explode': e('Arrastra para separar las piezas. Arriba, corta en sagital, coronal o axial.', 'Drag to pull the pieces apart. Above, cut sagittal, coronal or axial.'),
  'find': e('Escribe un nombre, o toca una pieza, y el visor te lleva.', 'Type a name, or tap a piece, and the viewer takes you there.'),
  'pathway': e('Dibuja la vía entera y recórrela por estaciones.', 'Draw the whole pathway and follow it station by station.'),
  'isolate': e('Deja solo esta pieza. «Recentrar» vuelve a la vista inicial.', 'Keep only this piece. «Recentre» goes back to the first view.'),
  'date': e('Cada fecha copia la anterior: anota solo lo que cambia.', 'Each date copies the previous one: record only what changes.'),
  'changes': e('Azul, mejora. Naranja, empeora. «Nuevo»: antes sin explorar.', 'Blue, better. Orange, worse. «New»: not examined before.'),
} satisfies Record<string, { es: string; en: string }>
export type TutKey = keyof typeof TUT
export function tut(k: TutKey, l: Locale, p?: Record<string, string | number>): string {
  let s: string = TUT[k][l]
  if (p) for (const [a, b] of Object.entries(p)) s = s.split(`{${a}}`).join(String(b))
  return s
}
