// The 23 phrases of NeuroQA's persona report (neuroloc-qa/persona-f3/INFORME.md) with the interpretation a doctor expects.
// «F» = proposed as a finding (sin confirmar); «has» = proposed either as a finding or as an option of a question.
// Never invented: only the signs the phrase (or the eponym) defines. Unknown side → a question, never a guess.
import type { ParseOutput } from '../src/parse/parser'

type Out = Pick<ParseOutput, 'findings' | 'pending'>
const opts = (o: Out) => o.pending.flatMap((q) => q.options.flatMap((x) => x.patch))
const all = (o: Out) => [...o.findings.map((f) => ({ ptr: f.ptr, v: f.v })), ...opts(o)]
const F = (ptr: string, v?: unknown) => (o: Out) => o.findings.some((f) => f.ptr === ptr && (v === undefined || String(f.v) === String(v)))
const has = (ptr: string | RegExp, v?: unknown) => (o: Out) => all(o).some((p) => (typeof ptr === 'string' ? p.ptr === ptr : ptr.test(p.ptr)) && (v === undefined || String(p.v) === String(v)))
const not = (c: (o: Out) => boolean) => (o: Out) => !c(o)
/** A question whose every option is a central facial palsy (lower face weak, forehead normal), none peripheral. */
const askCentral = (o: Out) => {
  const qs = o.pending.filter((q) => q.options.some((x) => x.patch.some((p) => p.ptr.includes('/VII/'))))
  return qs.length > 0 && qs.every((q) => q.options.every((x) => x.patch.some((p) => p.ptr.includes('/forehead/') && p.v === 'normal') && x.patch.some((p) => p.ptr.includes('/lower_face/') && p.v === 'weak')))
}
const askAbout = (re: RegExp, n = 1) => (o: Out) => o.pending.filter((q) => re.test(q.question.es)).length >= n
const MOTOR_L = has(/^\/motor\/groups\/.+\/L$/)
const MOTOR_R = has(/^\/motor\/groups\/.+\/R$/)
const HEMIBODY_L = has('/sensory/patterns/hemibody/side', 'L')

export interface NqCase { id: string; text: string; checks: ((o: Out) => boolean)[] }
export const NQ: NqCase[] = [
  { id: 'c1-1', text: 'no hace caso al lado izquierdo', checks: [F('/mental_status/neglect/side', 'L')] },
  { id: 'c1-2', text: 'ignora todo lo de la izquierda, solo se afeita media cara y no come lo del lado izquierdo del plato', checks: [F('/mental_status/neglect/side', 'L')] },
  { id: 'c1-3', text: 'no se da cuenta de que le pasa algo, dice que está bien y no reconoce que su brazo izquierdo es suyo', checks: [F('/mental_status/cortical_signs/anosognosia', 'present')] },
  { id: 'c1-4', text: 'le cuesta ver las cosas de la izquierda y no atiende a ese lado', checks: [F('/mental_status/neglect/side', 'L')] },
  { id: 'c1-5', text: 'negligencia izquierda', checks: [F('/mental_status/neglect/side', 'L')] },
  { id: 'c2-1', text: 'boca torcida pero la frente bien', checks: [askCentral] },
  { id: 'c2-2', text: 'parálisis facial central izquierda con frente respetada y debilidad del brazo y la pierna izquierda', checks: [has('/cranial_nerves/VII/lower_face/L', 'weak'), has('/cranial_nerves/VII/forehead/L', 'normal'), MOTOR_L] },
  { id: 'c2-3', text: 'la cara caída del lado izquierdo, puede arrugar la frente, y el brazo y la pierna izquierdos flojos', checks: [F('/cranial_nerves/VII/lower_face/L', 'weak'), F('/cranial_nerves/VII/forehead/L', 'normal'), MOTOR_L] },
  { id: 'c2-4', text: 'hemiparesia izquierda y facial central', checks: [has('/motor/groups/elbow_flexion/L'), askCentral] },
  { id: 'c3-1', text: 'le cuesta tragar, ptosis y pupila pequeña a la derecha, descoordinación en el brazo derecho, y no siente el dolor ni el frío en el lado izquierdo del cuerpo',
    checks: [F('/cranial_nerves/IX_X/dysphagia', 'present'), has('/cranial_nerves/eyelids/ptosis/R'), not(has('/cranial_nerves/eyelids/ptosis/L')), F('/cranial_nerves/pupils/size/R', 'miotic'), has('/coordination/finger_nose/R'), HEMIBODY_L] },
  { id: 'c3-2', text: 'disfagia, síndrome de Horner derecho, ataxia derecha, pérdida de temperatura y dolor en el cuerpo izquierdo',
    checks: [F('/cranial_nerves/IX_X/dysphagia', 'present'), has('/cranial_nerves/eyelids/ptosis/R'), F('/cranial_nerves/pupils/size/R', 'miotic'), has('/coordination/finger_nose/R'), HEMIBODY_L] },
  { id: 'c3-3', text: 'se le duerme la cara de un lado y el cuerpo del otro', checks: [has(/^\/sensory\/patterns\/crossed\//)] },
  { id: 'c3-4', text: 'se atraganta, el párpado caído de un lado, se tambalea hacia la derecha y no nota lo caliente ni lo frío en la mitad izquierda del cuerpo',
    checks: [F('/cranial_nerves/IX_X/dysphagia', 'present'), has(/^\/cranial_nerves\/eyelids\/ptosis\//), F('/gait/lateropulsion', 'R'), HEMIBODY_L] },
  { id: 'c3-5', text: 'Wallenberg', checks: [has('/cranial_nerves/IX_X/dysphagia', 'present'), has(/^\/cranial_nerves\/pupils\/size\//)] },
  { id: 'c4-1', text: 'no siente el dolor en una pierna y la otra no la mueve', checks: [askAbout(/dolor y temperatura|sensibilidad/i), has(/^\/motor\/groups\/(hip|knee|ankle|hallux)/)] },
  { id: 'c4-2', text: 'pierna derecha sin fuerza, Babinski derecho, no siente la vibración en la pierna derecha y pierde dolor y temperatura en la pierna izquierda',
    checks: [MOTOR_R, F('/reflexes/plantar/R/response', 'extensor'), has(/^\/sensory\/regions\/vibration\/.+\/R$/), has(/^\/sensory\/regions\/pain_temp\/.+\/L$/)] },
  { id: 'c4-3', text: 'mitad del cuerpo flojo y la otra mitad no siente el pinchazo, desde el ombligo hacia abajo', checks: [has(/^\/motor\/groups\//), has(/^\/sensory\/level\/pain_temp/)] },
  { id: 'c4-4', text: 'Brown-Séquard', checks: [has(/^\/motor\/groups\/(hip|knee|ankle|hallux)/), has(/^\/reflexes\/plantar\//)] },
  { id: 'c5-1', text: 'hormigueo en los dedos de la mano por la noche', checks: [askAbout(/hormigueo/i)] },
  { id: 'c5-2', text: 'mano caída', checks: [has(/^\/motor\/groups\/wrist_extension\//)] },
  { id: 'c5-3', text: 'hormigueo en pulgar, índice y medio de la mano derecha por las noches, se le caen las cosas', checks: [has('/sensory/positive/n.median/R', 'paresthesia')] },
  { id: 'c5-4', text: 'no puede levantar la muñeca ni estirar los dedos de la mano derecha, no siente el dorso de la mano',
    checks: [has('/motor/groups/wrist_extension/R'), has('/motor/groups/finger_extension/R'), has(/n\.radial_superficial\/R/)] },
  { id: 'c5-5', text: 'túnel carpiano derecho', checks: [has('/sensory/positive/n.median/R', 'paresthesia')] },
]
