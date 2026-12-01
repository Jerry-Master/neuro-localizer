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
  'final.confirmDefaults': e('Confirmo como normales todos los valores por defecto (también los de secciones que he tocado)', 'I confirm all default values as normal (also within sections I touched)'),
  'final.confirmDefaultsHelp': e('Opcional. Si no lo marcas, se envían igualmente, indicando que son valores por defecto.', 'Optional. If unticked they are still sent, flagged as default values.'),
  'undetermined.height.title': e('Lado y sistema claros; altura sin determinar', 'Side and system clear; height undetermined'),
  'undetermined.height.lead': e('Con esta exploración no se puede decir en qué punto de la vía está la lesión; mira abajo las posibilidades y qué explorar.', 'This exam cannot say where along the pathway the lesion lies; see the possibilities and what to examine below.'),
  'finding.prefilled': e('Normal sin confirmar', 'Normal, not confirmed'),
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
  // ---- v3: decision graph («Cómo se ha llegado»)
  'graph.open': e('Cómo se ha llegado a este resultado', 'How this result was reached'),
  'graph.title': e('Cómo se ha llegado', 'How the result was reached'),
  'graph.help': e('Hallazgos alterados → signos que el motor deriva de ellos → localizaciones que los explican → resultado. Toca un elemento para ver sus conexiones.', 'Abnormal findings → signs the engine derives → localizations that explain them → result. Tap an item to see its links.'),
  'graph.col.findings': e('Hallazgos', 'Findings'), 'graph.col.signs': e('Signos derivados', 'Derived signs'),
  'graph.col.hyps': e('Localizaciones', 'Localizations'), 'graph.col.result': e('Resultado', 'Result'),
  'graph.res.main': e('Localización principal', 'Main localization'), 'graph.res.low': e('Localización aproximada', 'Approximate localization'),
  'graph.res.multi': e('{n} lesiones en sitios distintos', '{n} lesions at distinct sites'),
  'graph.noSigns': e('Ningún signo compuesto: se razona directamente con los hallazgos.', 'No compound sign: reasoning uses the findings directly.'),
  'graph.explains': e('Explica {n} hallazgo(s)', 'Explains {n} finding(s)'), 'graph.unexplained': e('Deja {n} sin explicar', 'Leaves {n} unexplained'),
  'graph.against': e('{n} hallazgo(s) en contra', '{n} finding(s) against'), 'graph.hard': e('Un hallazgo normal que debería estar alterado la penaliza mucho.', 'A normal finding that should be abnormal weighs heavily against it.'),
  'graph.disc.pro': e('A favor', 'For'), 'graph.disc.con': e('En contra', 'Against'),
  'graph.prior': e('Frecuencia relativa de esta localización', 'Relative frequency of this localization'),
  'graph.prior.high': e('alta', 'high'), 'graph.prior.mid': e('media', 'medium'), 'graph.prior.low': e('baja', 'low'),
  'graph.formula': e('Orden: más hallazgos explicados, menos sin explicar y menos en contra; la frecuencia solo desempata. El porcentaje es peso relativo entre las opciones, no una probabilidad diagnóstica.', 'Order: more findings explained, fewer unexplained and fewer against; frequency only breaks ties. The percentage is relative weight, not a diagnostic probability.'),
  'graph.legend.support': e('apoya', 'supports'), 'graph.legend.explains': e('explica el hallazgo', 'explains the finding'), 'graph.legend.against': e('en contra', 'against'),
  'graph.whynot': e('¿Por qué no otra localización?', 'Why not another localization?'),
  'graph.whynot.help': e('Reglas de localización que casi se cumplen y la condición que ha fallado.', 'Localization rules that almost applied and the condition that failed.'),
  'graph.whynot.none': e('Ninguna otra regla específica estaba cerca de cumplirse.', 'No other specific rule was close to applying.'),
  'graph.symptomSide': e('síntomas del lado', 'symptoms on the'),
  // ---- v3: certainty ladder, multifocal, next best exam
  'undetermined.title': e('No puedo localizar con seguridad', 'I cannot localize this with confidence'),
  'undetermined.lead': e('Los hallazgos no encajan con suficiente claridad en ningún patrón que conozco. Lo más parecido aparece abajo, pero no es una conclusión.', 'The findings do not fit any pattern I know clearly enough. The closest candidates are listed below, but they are not a conclusion.'),
  'undetermined.known': e('Lo que sí puedo decir', 'What I can say'),
  'undetermined.closest': e('Lo más parecido', 'Closest candidates'),
  'undetermined.next': e('Explora esto para salir de dudas', 'Examine this to decide'),
  'unknown.label': e('Otra localización / no modelada', 'Another location / not modelled'),
  'unknown.help': e('Parte de la probabilidad que el sistema reserva a algo que sus reglas no contemplan.', 'Share of probability the system keeps for something its rules do not cover.'),
  'ladder.title': e('Qué es seguro y qué no', 'What is certain and what is not'),
  'ladder.confident': e('Seguro (≥ 70 %)', 'Certain (≥ 70 %)'), 'ladder.likely': e('Más probable', 'Most likely'),
  'ladder.help': e('Peso relativo acumulado de las localizaciones compatibles, de lo general a lo concreto.', 'Accumulated relative weight of the compatible localizations, from general to specific.'),
  'ladder.none': e('Los hallazgos no permiten aún decidir ni el sistema afectado: mira la siguiente exploración sugerida.', 'The findings do not yet decide even the system involved: see the suggested next examination.'),
  'mf.title': e('Varias lesiones explican mejor los hallazgos', 'Several lesions explain the findings better'),
  'mf.help': e('Ninguna localización única explica todo; estas {n} juntas sí, con menos hallazgos en contra. Pendiente de validación clínica.', 'No single localization explains everything; these {n} together do, with fewer findings against. Pending clinical validation.'),
  'mf.lesion': e('Lesión {n}', 'Lesion {n}'), 'mf.own': e('Explica', 'Explains'),
  'next.title': e('Siguiente exploración más útil', 'Most useful next examination'),
  'next.help': e('Hallazgos aún no explorados que más cambiarían la localización. Toca uno para abrirlo en la exploración.', 'Unexamined findings that would change the localization most. Tap one to open it in the examination.'),
  'next.loading': e('Calculando qué exploración ayudaría más…', 'Working out which examination would help most…'),
  'next.ifNormal': e('Si es normal', 'If normal'), 'next.ifAbnormal': e('Si está alterado', 'If abnormal'),
  'next.same': e('sin cambios', 'no change'),
  // ---- v3: viewer
  'v3.explode': e('Separar estructuras', 'Separate structures'), 'v3.slice': e('Corte', 'Slice'),
  'v3.slice.none': e('Sin corte', 'None'), 'v3.slice.sagittal': e('Sagital', 'Sagittal'), 'v3.slice.coronal': e('Coronal', 'Coronal'), 'v3.slice.axial': e('Axial', 'Axial'),
  'v3.slice.pos': e('Posición del corte', 'Slice position'), 'v3.views': e('Vistas', 'Views'),
  'v3.view.left': e('Izq.', 'Left'), 'v3.view.right': e('Der.', 'Right'), 'v3.view.anterior': e('Frontal', 'Front'), 'v3.view.posterior': e('Posterior', 'Back'),
  'v3.view.superior': e('Superior', 'Top'), 'v3.view.inferior': e('Inferior', 'Bottom'), 'v3.view.all': e('Todo', 'All'),
  'v3.sw.deep': e('Núcleos, cerebelo y vía óptica', 'Deep nuclei, cerebellum, visual pathway'), 'v3.sw.nerves': e('Raíces y nervios (esquema)', 'Roots and nerves (schematic)'),
  'v3.find': e('Buscar estructura', 'Find a structure'), 'v3.find.ph': e('p. ej., cápsula, mediano, C6…', 'e.g. capsule, median, C6…'),
  'v3.find.none': e('Sin resultados', 'No results'),
  'v3.insp.role.lesion': e('Localización más compatible', 'Most compatible localization'), 'v3.insp.role.candidate': e('Posible afectación', 'Possible involvement'),
  'v3.insp.role.pathway': e('Vía implicada', 'Pathway involved'), 'v3.insp.role.spared': e('Sin signos de afectación', 'No signs of involvement'),
  'v3.insp.role.territory': e('Territorio vascular compatible', 'Compatible vascular territory'), 'v3.insp.role.none': e('No implicada en este resultado', 'Not involved in this result'),
  'v3.insp.explains': e('Explica en este paciente', 'Explains in this patient'), 'v3.insp.schematic': e('Esquema, no anatomía real', 'Schematic, not real anatomy'),
  'v3.tour.title': e('Recorrido de la vía', 'Pathway tour'), 'v3.tour.prev': e('Estación anterior', 'Previous station'), 'v3.tour.next': e('Estación siguiente', 'Next station'),
  'v3.tour.station': e('Estación {i} de {n}', 'Station {i} of {n}'),
  'v3.insp.center': e('Centrar', 'Centre'), 'v3.insp.pathway': e('Vía completa', 'Whole pathway'), 'v3.insp.isolate': e('Aislar', 'Isolate'),
  'v3.insp.lesion': e('Lesión aquí', 'Lesion here'),
  'v3.zone': e('Zona compatible (localización aproximada)', 'Compatible zone (approximate localization)'),
  // ---- v3: review page
  'review.link': e('Revisión clínica de las reglas', 'Clinical review of the rules'),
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
