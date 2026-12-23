// One or two sentences on the course: «Déficit motor derecho que progresa durante 6 meses, con aparición de Babinski y afasia.»
// It describes findings and repeats the engine's own headline; it never names a cause.
import type { Evolution, Moment } from "./series.ts";
import { daysBetween, precisionOf } from "./series.ts";
import type { Locale } from "./i18n.ts";
import { dtrRank, get } from "./normalize.ts";

type Exam = { exam: any; abnormal: Set<string> };
const list = (xs: string[], l: Locale) => xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ${l === "es" ? (/^h?i/i.test(xs[xs.length - 1]) ? "e" : "y") : "and"} ${xs[xs.length - 1]}`;

/** Whole units between two dates, in the largest unit that fits (calendar months, so dic → jun = 6). */
export const elapsed = (a: Moment, b: Moment): { n: number; unit: "hour" | "day" | "week" | "month" | "year" } => {
  const days = daysBetween(a, b);
  const months = (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7))
    - (precisionOf(a) !== "month" && precisionOf(b) !== "month" && +b.slice(8, 10) < +a.slice(8, 10) ? 1 : 0);
  const coarse = precisionOf(a) === "month" || precisionOf(b) === "month";
  if (months >= 24) return { n: Math.floor(months / 12), unit: "year" };
  if (months >= 1 && (coarse || days >= 28)) return { n: months, unit: "month" };
  if (days >= 14) return { n: Math.floor(days / 7), unit: "week" };
  if (days >= 1) return { n: Math.floor(days), unit: "day" };
  return { n: Math.round(days * 24), unit: "hour" };
};
const UNIT: Record<Locale, Record<string, [string, string]>> = {
  es: { hour: ["hora", "horas"], day: ["día", "días"], week: ["semana", "semanas"], month: ["mes", "meses"], year: ["año", "años"] },
  en: { hour: ["hour", "hours"], day: ["day", "days"], week: ["week", "weeks"], month: ["month", "months"], year: ["year", "years"] },
};
const span = (a: Moment, b: Moment, l: Locale) => { const e = elapsed(a, b); return e.n ? `${e.n} ${UNIT[l][e.unit][e.n === 1 ? 0 : 1]}` : ""; };

const SIGNS: [RegExp, (to: any) => [string, string] | null][] = [
  [/^\/reflexes\/deep_tendon\//, (to) => (dtrRank(to) > 2 ? ["hiperreflexia", "hyperreflexia"] : ["hiporreflexia", "hyporeflexia"])],
  [/^\/reflexes\/(plantar|pyramidal_signs|clonus)\//, () => ["signos piramidales", "pyramidal signs"]],
  [/^\/motor\/tone\//, (to) => (to === "spastic" ? ["espasticidad", "spasticity"] : to === "reduced" ? ["hipotonía", "hypotonia"] : ["rigidez", "rigidity"])],
  [/^\/motor\/groups\//, () => ["debilidad", "weakness"]],
  [/^\/motor\/atrophy\//, () => ["atrofia", "atrophy"]],
  [/^\/motor\/fasciculations\//, () => ["fasciculaciones", "fasciculations"]],
  [/^\/mental_status\/language\//, () => ["afasia", "aphasia"]],
  [/^\/mental_status\/neglect/, () => ["negligencia", "neglect"]],
  [/^\/mental_status\//, () => ["alteración cognitiva", "cognitive changes"]],
  [/^\/speech\//, () => ["disartria", "dysarthria"]],
  [/^\/cranial_nerves\/II\/visual_fields/, () => ["defecto campimétrico", "a visual field defect"]],
  [/^\/cranial_nerves\//, () => ["signos de pares craneales", "cranial nerve signs"]],
  [/^\/sensory\//, () => ["déficit sensitivo", "sensory loss"]],
  [/^\/coordination\//, () => ["ataxia", "ataxia"]],
  [/^\/gait\//, () => ["alteración de la marcha", "gait impairment"]],
  [/^\/sphincters\//, () => ["alteración de esfínteres", "sphincter dysfunction"]],
];
const signName = (p: string, to: unknown, l: Locale): string | null => {
  if (/^\/reflexes\/plantar\//.test(p)) return l === "es" ? "signo de Babinski" : "a Babinski sign";
  const hit = SIGNS.find(([re]) => re.test(p))?.[1](to);
  return hit ? hit[l === "es" ? 0 : 1] : null;
};

export const evolutionText = (ev: Evolution, exams: Exam[], out: any, l: Locale): string => {
  if (ev.course === "single") return "";
  const es = l === "es", from = ev.onset ?? ev.dates[0], last = ev.dates[ev.dates.length - 1];
  const time = span(from, last, l);
  const weak = new Set(exams.flatMap((e) => [...e.abnormal]).filter((p) => p.startsWith("/motor/groups/")).map((p) => p.slice(-1)));
  const subject = weak.size === 2 ? (es ? "Déficit motor bilateral" : "Bilateral motor deficit") : weak.has("R") ? (es ? "Déficit motor derecho" : "Right motor deficit")
    : weak.has("L") ? (es ? "Déficit motor izquierdo" : "Left motor deficit") : es ? "Cuadro" : "Picture";
  const verb = { progressive: ["que progresa", "that progresses"], improving: ["que mejora", "that improves"], stable: ["sin cambios en lo ya explorado", "without changes in what was already examined"],
    expected: ["con la evolución esperable", "with the expected course"], mixed: ["que cambia", "that changes"], single: ["", ""] }[ev.course][es ? 0 : 1];
  const during = time ? (es ? ` durante ${time}` : ` over ${time}`) : "";
  // «new» = explored and normal before. «first» findings (not explored before) are never called new.
  const fresh = [...new Set(ev.changes.filter((c) => c.direction === "worse" && !exams.slice(0, c.index).some((e) => e.abnormal.has(c.pointer)))
    .map((c) => signName(c.pointer, c.to, l)).filter((x): x is string => !!x))].filter((x) => x !== (es ? "debilidad" : "weakness") || !weak.size).slice(0, 4);
  let text = `${subject} ${verb}${during}${fresh.length ? (es ? `, con aparición de ${list(fresh, l)}` : `, with new ${list(fresh, l).replace(/\ba /g, "")}`) : ""}.`;
  const has = (code: string) => ev.changes.some((c) => c.code === code);
  if (has("SPINAL_SHOCK_END")) text += es ? " El paso de flácido a espástico es el fin esperable del shock medular, no una lesión nueva." : " The change from flaccid to spastic is the expected end of spinal shock, not a new lesion.";
  if (has("FLACCID_PHASE_END")) text += es ? " El paso de flácido a espástico es lo esperable tras la fase aguda, no una lesión nueva." : " The change from flaccid to spastic is expected after the acute phase, not a new lesion.";
  const late = (kind: string) => ev.changes.some((c) => c.code === "LATE_LMN_SIGN" && c.pointer.startsWith(`/motor/${kind}/`));
  if (late("atrophy")) text += es ? " La atrofia tarda en aparecer: es esperable en un territorio ya afectado." : " Atrophy takes time to appear: it is expected in a territory already affected.";
  if (late("fasciculations")) text += es ? " Las fasciculaciones pueden aparecer después de la debilidad: son esperables en un territorio ya afectado." : " Fasciculations may follow the weakness: they are expected in a territory already affected.";
  if (has("LATE_OPTIC_ATROPHY")) text += es ? " La palidez papilar aparece semanas después de la lesión del nervio óptico: es esperable en un ojo ya afectado." : " Disc pallor appears weeks after an optic nerve lesion: it is expected in an eye already affected.";
  if (has("LATE_AREFLEXIA")) text += es ? " Los reflejos pueden tardar en perderse en una polirradiculoneuropatía." : " Reflexes may take days to disappear in a polyradiculoneuropathy.";
  const past = ev.carried.filter((c) => !c.pointer.startsWith("/sensory/overall/"));
  if (past.length) { const xs = [...new Set(past.map((c) => signName(c.pointer, get(exams[c.index].exam, c.pointer), l)).filter((x): x is string => !!x))].slice(0, 3);
    if (xs.length) text += es ? ` También cuenta lo visto en exploraciones anteriores: ${list(xs, l)}.` : ` Findings from earlier exams also count: ${list(xs, l)}.`; }
  const label = out.headline?.label;
  if (ev.course === "progressive" && label && out.status !== "multifocal") text += es ? ` Compatible con una lesión que avanza: ${label}.` : ` Compatible with an advancing lesion: ${label}.`;
  return text;
};
