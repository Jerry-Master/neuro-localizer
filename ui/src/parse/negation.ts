/** True when the first match of `term` is negated by what precedes it («sin», «no hay», «no se observa»…). */
const NEGATOR = /(?:^|\s)(?:no|sin|niega|ausencia de|ni|without|no evidence of|negativ[oa] para)(?:\s+(?:hay|se|presenta|presentan|tiene|observa|observan|aprecia|aprecian|evidencia|objetiva|signos?|de|del|el|la|los|las|un|una|claro|clara|evidente|reflejo|respuesta|datos|sign of))*\s*$/
export function negatedBefore(low: string, term: RegExp): boolean {
  const m = low.match(term)
  return !!m && NEGATOR.test(low.slice(0, m.index))
}

/** The whole clause is a denial: «no hay…», «sin…», «no se observa…», «ausencia de…». */
export const deniesClause = (low: string) => /^\W*(?:(?:y|e|ni|pero|tampoco|el paciente|paciente|exploracion)\s+)*(?:no (?:hay|presenta|presentan|tiene|muestra|se (?:observa|observan|aprecia|aprecian|objetiva|evidencia))|sin|ausencia de|niega|no evidence of|no|without)\b/.test(low)
  // These start with «no» but state a finding of their own.
  && !/^\W*(?:(?:y|e|pero|el paciente|paciente)\s+)*no\s+(?:deambula|camina|puede|se (?:mantiene|tiene)|percibe|comprende|repite|denomina|nomina|lee|escribe|orientad|reactiv|fluente|esta|responde)/.test(low)
