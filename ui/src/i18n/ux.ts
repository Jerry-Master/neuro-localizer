// Copy for the "normal by default" form, examples list and action bar. Kept apart from strings.ts
// (Neuro3D edits the viewer keys there in parallel). Same rules: no literals in JSX, {param} interpolation.
import type { Locale } from '../catalog/types'

type Entry = { es: string; en: string }
const e = (es: string, en: string): Entry => ({ es, en })

export const UX = {
  'sec.normal': e('Normal', 'Normal'),
  'result.lowConfidence': e('Resultado con baja confianza: faltan datos o hay hallazgos poco específicos.', 'Low-confidence result: data are missing or the findings are not very specific.'),
  'result.zero': e('No has marcado hallazgos alterados: no hay datos para localizar una lesión.', 'You have not marked any abnormal findings: there are no data to localize a lesion.'),
  'result.pending.title': e('Pendiente de explorar', 'Still to examine'),
  'result.pending.help': e('Toca un elemento para abrir su sección en la exploración.', 'Tap an item to open its section in the examination.'),
  'result.pending.none': e('No queda nada sin explorar.', 'Nothing is left unexamined.'),
  'result.coarse': e('Localización aproximada', 'Approximate localization'),
  'result.unexplained': e('Sin explicar', 'Not explained'),
  'result.examine.title': e('Explora estas secciones', 'Examine these sections'),
  'result.examine.help': e('Toca una sección para abrirla en la exploración.', 'Tap a section to open it in the examination.'),
  'replaced.default': e('Sustituye el normal por defecto', 'Replaces the default normal'),
  'sum.confirmed.one': e('1 confirmado', '1 confirmed'),
  'sum.confirmed.other': e('{count} confirmados', '{count} confirmed'),
  'sum.byDefault': e('{count} por defecto', '{count} by default'),
  'final.confirmDefaults': e('Confirmo como normales las secciones no tocadas', 'I confirm the untouched sections as normal'),
  'final.confirmDefaultsHelp': e('Opcional. Si no lo marcas, se envían igualmente, indicando que son valores por defecto.', 'Optional. If unticked they are still sent, flagged as default values.'),
  'sec.unexplored': e('No explorado · no se envía', 'Not examined · not sent'),
  'sec.partial': e('{n} sin explorar · no se envían', '{n} not examined · not sent'),
  'sec.more.one': e('y 1 más', 'and 1 more'),
  'sec.more.other': e('y {count} más', 'and {count} more'),
  'sec.action.unexplored': e('No explorado', 'Not examined'),
  'sec.action.unexploredHelp': e('Nada de este apartado se enviará', 'Nothing from this section will be sent'),
  'sec.action.normal': e('Todo normal', 'All normal'),
  'sec.action.normalHelp': e('Se enviará como normal; toca solo lo alterado', 'Sent as normal; tap only what is abnormal'),
  'sec.confirmUnexplored': e('Se quitarán los hallazgos alterados de este apartado. ¿Continuar?', 'Abnormal findings in this section will be removed. Continue?'),
  'sec.defaultNote': e('Empieza como normal. Toca solo lo alterado.', 'Starts as normal. Tap only what is abnormal.'),

  'side.label': e('Lado', 'Side'),
  'side.R': e('D', 'R'),
  'side.L': e('I', 'L'),
  'side.both': e('Bilateral', 'Bilateral'),
  'side.other.R': e('D: {value}', 'R: {value}'),
  'side.other.L': e('I: {value}', 'L: {value}'),
  'side.rightWord': e('derecho', 'right'),

  'mrc.subgrades': e('Subgrados', 'Subgrades'),
  'mrc.subgradesShow': e('Mostrar subgrados', 'Show subgrades'),

  'level.title': e('Nivel sensitivo', 'Sensory level'),
  'level.help': e('Toca el último segmento normal. Lo sombreado queda por debajo.', 'Tap the last normal segment. The shaded area lies below it.'),
  'level.helpFirst': e('Toca el primer segmento alterado. Lo sombreado queda por debajo.', 'Tap the first abnormal segment. The shaded area lies below it.'),
  'level.modalities': e('Modalidades', 'Modalities'),
  'level.none': e('Sin nivel sensitivo', 'No sensory level'),
  'level.clear': e('Quitar nivel', 'Remove level'),
  'level.region.C': e('Cervical', 'Cervical'),
  'level.region.T': e('Torácico', 'Thoracic'),
  'level.region.L': e('Lumbar', 'Lumbar'),
  'level.region.S': e('Sacro', 'Sacral'),
  'level.figure': e('Esquema del nivel sensitivo', 'Sensory level diagram'),
  'level.summary': e('Nivel sensitivo {level} ({where})', 'Sensory level {level} ({where})'),

  'bar.abnormal.zero': e('Sin hallazgos alterados', 'No abnormal findings'),
  'bar.abnormal.one': e('1 hallazgo alterado', '1 abnormal finding'),
  'bar.abnormal.other': e('{count} hallazgos alterados', '{count} abnormal findings'),
  'bar.badgeAria': e('{count} hallazgos alterados marcados', '{count} abnormal findings marked'),

  'examples.button': e('Casos de ejemplo', 'Example cases'),
  'examples.title': e('Casos de ejemplo', 'Example cases'),
  'examples.subtitle': e('Carga una exploración ya hecha para ver cómo funciona.', 'Load a completed examination to see how it works.'),
  'examples.replace': e('Se sustituirá la exploración actual. ¿Continuar?', 'The current examination will be replaced. Continue?'),

  'final.sentNormal': e('Se envía como normal', 'Sent as normal'),
  'final.sentAbnormal': e('Con hallazgos alterados', 'With abnormal findings'),

  'mrc.phrase': e('Fuerza {v}/5 en {muscle} {side}', 'Strength {v}/5 in {side} {muscle}'),
  'finding.phrase': e('{label}: {value}{side}', '{label}: {value}{side}'),
  'side.word.R.m': e('derecho', 'right'),
  'side.word.R.f': e('derecha', 'right'),
  'side.word.R.mp': e('derechos', 'right'),
  'side.word.L.m': e('izquierdo', 'left'),
  'side.word.L.f': e('izquierda', 'left'),
  'side.word.L.mp': e('izquierdos', 'left'),
  'side.word.both': e('bilateral', 'bilateral'),
  'side.suffix.R': e(', lado derecho', ', right side'),
  'side.suffix.L': e(', lado izquierdo', ', left side'),
  'side.suffix.both': e(', ambos lados', ', both sides'),
} satisfies Record<string, Entry>

export type UxKey = keyof typeof UX

export function ux(k: UxKey, l: Locale, p?: Record<string, string | number>): string {
  let s = UX[k][l]
  if (p) for (const [a, b] of Object.entries(p)) s = s.split(`{${a}}`).join(String(b))
  return s
}
export function uxn(base: string, n: number, l: Locale, p?: Record<string, string | number>): string {
  const k = (n === 0 && `${base}.zero` in UX ? `${base}.zero` : n === 1 ? `${base}.one` : `${base}.other`) as UxKey
  return ux(k, l, { count: n, ...p })
}
