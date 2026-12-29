// Copy of the guided tutorial, alongside the animated demonstrations.
import type { Locale } from '../catalog/types'
const e = (es: string, en: string) => ({ es, en })
const TUT = {
  'open': e('Tutorial', 'Tutorial'), 'resume': e('Seguir', 'Resume'), 'dismiss': e('No mostrar el tutorial', 'Do not show the tutorial'),
  'dismissed': e('Puedes volver a abrir el tutorial desde el menú ···', 'The tutorial stays in the ··· menu'), 'undo': e('Deshacer', 'Undo'),
  'done': e('Tu exploración sigue tal como la dejaste. Si quieres seguir practicando, encontrarás más casos en «Casos de ejemplo».', 'Your examination is as you left it. «Example cases» has others to try.'),
  'where': e('{ch} · {i}/{n}', '{ch} · {i}/{n}'), 'try': e('Ahora puedes probarlo tú.', 'Now try it yourself.'), 'loading': e('Cargando el modelo 3D…', 'Loading the 3D model…'), 'preparing': e('Preparando el paso…', 'Getting the step ready…'), 'chapters': e('Capítulos', 'Chapters'),
  'next': e('Siguiente', 'Next'), 'finish': e('Terminar', 'Finish'), 'back': e('Paso anterior', 'Previous step'), 'replay': e('Repetir la animación', 'Replay the animation'), 'exit': e('Salir del tutorial', 'Leave the tutorial'),
  'step': e('Tutorial, paso {i} de {n}', 'Tutorial, step {i} of {n}'),
  'ch.write': e('Anotar', 'Record'), 'ch.dictate': e('Dictar', 'Dictate'), 'ch.localize': e('Localizar', 'Localize'), 'ch.viewer': e('Explorar en 3D', 'Explore in 3D'), 'ch.course': e('Evolución', 'Course'),

  'sections': e('Abre un apartado o busca un hallazgo o síndrome. Las casillas violetas indican valores normales que aún no has confirmado; no se tendrán en cuenta hasta que los confirmes.', 'Open a section or search a finding or syndrome. Violet is normal, not confirmed, and does not count until you confirm it.'),
  'mark': e('Marca los hallazgos alterados y selecciona su grado.', 'Mark ✗ only on what is abnormal and choose the grade.'),
  'scales': e('Al anotar la fuerza, los reflejos, el tono muscular o la función facial, puedes elegir entre todos los grados de sus escalas.', 'Strength, reflexes, Ashworth and House-Brackmann use the full scale.'),
  'short': e('En cognición y sensibilidad encontrarás escalas resumidas para elegir el grado.', 'Cognition and sensation are shortened: choose the grade.'),
  'dictate': e('Dicta los signos indicando el lado y el grado.', 'Dictate the signs in a row, with side and grade.'),
  'confirm': e('Revisa los signos reconocidos antes de confirmarlos y descarta los que sean incorrectos. Solo se tendrán en cuenta los que confirmes.', 'Nothing counts until you confirm it. Discard what is wrong.'),
  'localize': e('Revisa los hallazgos que has anotado y obtén la localización.', 'Check what you recorded and get the result.'),
  'result': e('El porcentaje sirve para comparar las localizaciones propuestas, no para calcular la probabilidad de un diagnóstico. En la escalera puedes ver hasta qué nivel permite llegar la información disponible.', 'The percentage compares localizations; it is not the probability of a diagnosis. The ladder shows how far it can be trusted.'),
  'matrix': e('Consulta qué hallazgos apoyan o contradicen cada localización y revisa otras posibilidades en «En duda». En «Explicaciones» también encontrarás los hallazgos que la localización propuesta no explica.', 'What supports each localization and what goes against it; «In doubt», the other possible ones. Anything unjustified, in «Not explained», under «Explanations».'),
  'graph': e('Puedes seguir la relación entre cada hallazgo y el resultado. En la corteza, algunos hallazgos permiten señalar un giro concreto.', 'Follow a finding to the result: in the cortex, some findings point to a specific gyrus.'),
  'rotate.touch': e('Gira el modelo con un dedo y acércalo o aléjalo con dos. Si abres el visor desde el resultado, puedes ampliarlo con ⤢ y volver pulsando «Cerrar».', 'One finger rotates, two zoom. From the result, ⤢ enlarges the viewer; «Close» goes back.'), 'rotate.mouse': e('Arrastra para girar el modelo y usa la rueda para acercarlo o alejarlo. Si abres el visor desde el resultado, puedes ampliarlo con ⤢ y volver pulsando «Cerrar».', 'Drag to rotate; the wheel zooms. From the result, ⤢ enlarges the viewer; «Close» goes back.'),
  'layers': e('Quita capas para ver las estructuras que hay debajo y consulta el significado de los colores en la leyenda.', 'Remove layers to see what lies beneath. The legend explains the colours.'),
  'explode': e('Arrastra para separar las piezas. También puedes hacer cortes sagitales, coronales o axiales desde la barra superior.', 'Drag to pull the pieces apart. Above, cut sagittal, coronal or axial.'),
  'find': e('Busca una estructura por su nombre o tócala para centrar la vista en ella.', 'Type a name, or tap a piece, and the viewer takes you there.'),
  'pathway': e('Muestra el recorrido completo de una vía y explora cada una de sus estaciones.', 'Draw the whole pathway and follow it station by station.'),
  'isolate': e('Aísla esta pieza para verla por separado. Cuando quieras volver a la vista inicial, pulsa «Recentrar».', 'Keep only this piece. «Recentre» goes back to the first view.'),
  'date': e('Al añadir una fecha, se copian los datos de la exploración anterior para que solo tengas que anotar los cambios.', 'Each date copies the previous one: record only what changes.'),
  'changes': e('Los cambios en azul indican una mejoría y los cambios en naranja, un empeoramiento. La etiqueta «Nuevo» señala un hallazgo que no se había explorado antes.', 'Blue, better. Orange, worse. «New»: not examined before.'),
} satisfies Record<string, { es: string; en: string }>
export type TutKey = keyof typeof TUT
export function tut(k: TutKey, l: Locale, p?: Record<string, string | number>): string {
  let s: string = TUT[k][l]
  if (p) for (const [a, b] of Object.entries(p)) s = s.split(`{${a}}`).join(String(b))
  return s
}
