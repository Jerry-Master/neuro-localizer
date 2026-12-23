// Several dated exams of the SAME patient → one localization (localize() on a combined exam) plus how the findings evolved.
// Deterministic; dates are plain local strings and nothing depends on the current time.
import { localize, stripDefaults, deriveSigns, type Options } from "./engine.ts";
import { normalize, get, mrc, dtrRank, type Fact, type Normalized, type Side } from "./normalize.ts";
import { PREDICATES } from "./predicates.ts";
import { setPtr } from "./discriminate.ts";
import { segIndex, isSegment, segShift } from "./segments.ts";
import { flaccidLimb, isCentral, isCord, limbOf, SHOCK_WINDOW_DAYS } from "./temporal.ts";
import { evolutionText } from "./series-text.ts";

/** Local date whose length is its precision: "2026-01" (month), "2026-04-15" (day), "2026-03-14T08:00" (hour). */
export type Moment = string;
export const MOMENT_RE = /^\d{4}-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01])(T([01]\d|2[0-3]):[0-5]\d)?)?$/;
export type Precision = "month" | "day" | "hour";
export const precisionOf = (m: Moment): Precision => (m.length === 7 ? "month" : m.length === 10 ? "day" : "hour");
/** Start of the moment in UTC ms (UTC only so that day arithmetic never meets a daylight-saving change). */
export const startOf = (m: Moment): number => {
  const [y, mo, d = "1", h = "0", mi = "0"] = m.split(/[-T:]/);
  return Date.UTC(+y, +mo - 1, +d, +h, +mi);
};
export const isMoment = (m: unknown): m is Moment => {
  if (typeof m !== "string" || !MOMENT_RE.test(m)) return false;
  return m.length === 7 || new Date(startOf(m)).getUTCDate() === +m.slice(8, 10); // rejects 31 Feb
};
const DAY = 86_400_000;
/** Days from a to b. A month-precision end counts as mid-month; two values of the same coarse precision never go negative. */
export const daysBetween = (a: Moment, b: Moment): number => {
  const mid = (m: Moment) => startOf(m) + (precisionOf(m) === "month" ? 14 * DAY : 0);
  const hours = precisionOf(a) === "hour" && precisionOf(b) === "hour";
  const day = (m: Moment) => (hours ? mid(m) : Math.floor(mid(m) / DAY) * DAY);
  return Math.max(0, (day(b) - day(a)) / DAY);
};

export interface DatedExam { at: Moment; exam: any }
export interface Series { onset?: Moment; exams: DatedExam[] }
export type Direction = "worse" | "better" | "expected" | "changed" | "first";
export type ExpectedCode = "SPINAL_SHOCK_END" | "FLACCID_PHASE_END" | "LATE_LMN_SIGN" | "LATE_AREFLEXIA";
/** `index` = exam (in date order) where the new value was seen; `from` = value in the last earlier exam that explored it. */
export interface Change { index: number; pointer: string; from: unknown; to: unknown; direction: Direction; code?: ExpectedCode }
export type FlagCode = "STRENGTH_LE_3" | "NEW_BABINSKI" | "NEW_APHASIA" | "NEW_SPHINCTER";
export interface Flag { index: number; code: FlagCode; pointers: string[] }
export type Course = "single" | "stable" | "progressive" | "improving" | "mixed" | "expected";
export interface Evolution { course: Course; onset?: Moment; days_since_onset?: number; dates: Moment[]; text: string; changes: Change[]; flags: Flag[]; carried: { index: number; pointer: string }[] }

// ---------- how bad is a value?
const GRADE: Record<string, number> = {
  mild: 1, moderate: 2, severe: 3, reduced: 1, hypo: 1, hyper: 1, absent: 2, anesthesia: 2, partial: 1, complete: 2, sluggish: 1, nonreactive: 2,
  drowsy: 1, stupor: 2, coma: 3, light_perception: 2, no_light_perception: 3, impaired: 1, unable: 2, pronator_drift: 1, downward_drift: 2,
  retention: 2, overflow_incontinence: 2, urgency_incontinence: 1, constipation: 1, incontinence: 2,
};
/** 0 = normal. Only compares two values of the same finding. */
export const severity = (p: string, v: unknown, abnormal: boolean): number => {
  if (!abnormal) return 0;
  const m = p.startsWith("/motor/groups/") || p.startsWith("/cranial_nerves/XI/") ? mrc(v) : null;
  if (m) return 5 - m.base - m.sub / 3;
  if (p.startsWith("/reflexes/deep_tendon/") || p === "/reflexes/jaw_jerk") return Math.abs(dtrRank(v) - 2);
  if (p.startsWith("/motor/ashworth/")) return v === "1+" ? 1.5 : Number(v) || 1;
  if (p === "/mental_status/gcs") return 15 - Number(v);
  if (p.startsWith("/sensory/level/") && isSegment(String(v))) return 100 - segIndex(String(v)); // more rostral = worse
  return GRADE[String(v)] ?? 1;
};
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

// ---------- one combined exam
/** Tone, reflexes and sphincters: the most recent explored value counts (backlog decision, UI-F-14). The rest: the most recent
 *  value while it is still abnormal; if it has gone back to normal, the last abnormal one (a sign that was compensated or
 *  recovered still says where the lesion is). Sensory level: the most rostral one. */
const LATEST = /^\/(motor\/(tone|ashworth)|reflexes(?!\/frontal_release)|sphincters)\//;
const LEVEL = /^\/sensory\/level\//;

export interface Seen { exam: any; norm: Normalized; abnormal: Set<string> }
export const prepare = (exam: any): Seen => { const e = stripDefaults(exam); const norm = normalize(e); return { exam: e, norm, abnormal: new Set(norm.abnormal.map((f) => f.pointer)) }; };
const conv = (e: any): string => e?.sensory?.level_convention ?? "last_normal";

export const combine = (seen: Seen[]): { exam: any; carried: { index: number; pointer: string }[] } => {
  const lastI = seen.length - 1, last = seen[lastI];
  const exam = structuredClone(last.exam);
  const carried: { index: number; pointer: string }[] = [];
  const pointers = new Set(seen.flatMap((s) => [...s.norm.facts.keys()]));
  // Descriptors (type of dysarthria, handedness, dominance…) are not findings: keep the latest known one.
  if (!exam.sensory?.level_convention && seen.some((s) => s.exam.sensory?.level)) setPtr(exam, "/sensory/level_convention", conv(last.exam));
  for (const s of [...seen].reverse()) for (const p of ["/meta/handedness", "/mental_status/language/dominant_hemisphere", "/speech/dysarthria_type"])
    if (get(exam, p) === undefined && get(s.exam, p) !== undefined && (p !== "/speech/dysarthria_type" || s.abnormal.has("/speech/dysarthria"))) setPtr(exam, p, get(s.exam, p));
  for (const p of pointers) {
    const at = seen.map((s, i) => ({ i, f: s.norm.facts.get(p) as Fact | undefined, ab: s.abnormal.has(p) })).filter((x) => x.f);
    let pick = at[at.length - 1];
    if (LEVEL.test(p)) {
      const seg = (x: (typeof at)[number]) => { const v = String(x.f!.value); return conv(seen[x.i].exam) === conv(exam) ? v : segShift(v, conv(exam) === "last_normal" ? -1 : 1); };
      pick = at.reduce((a, b) => (segIndex(seg(b)) <= segIndex(seg(a)) ? b : a));
      if (pick.i !== lastI) { setPtr(exam, p, seg(pick)); carried.push({ index: pick.i, pointer: p }); }
      continue;
    }
    if (!LATEST.test(p) && !pick.ab) pick = [...at].reverse().find((x) => x.ab) ?? pick;
    if (pick.i !== lastI) { setPtr(exam, p, structuredClone(pick.f!.value)); if (pick.ab) carried.push({ index: pick.i, pointer: p }); }
  }
  return { exam, carried };
};

// ---------- changes between consecutive exams
const umnSign = (p: string) => /^\/(motor\/(tone|ashworth)|reflexes\/(deep_tendon|plantar|clonus|pyramidal_signs))\//.test(p);
/** Value moving from «flaccid» towards the upper motor neuron picture. */
const towardsUmn = (p: string, from: unknown, to: unknown): boolean => {
  if (p.startsWith("/motor/tone/")) return from === "reduced" && (to === "normal" || to === "spastic");
  if (p.startsWith("/motor/ashworth/")) return Number.parseFloat(String(to)) > Number.parseFloat(String(from));
  if (p.startsWith("/reflexes/deep_tendon/")) return dtrRank(from) < 2 && dtrRank(to) > dtrRank(from);
  if (p.startsWith("/reflexes/plantar/")) return (from as any)?.response !== "extensor" && (to as any)?.response === "extensor";
  if (p.startsWith("/reflexes/clonus/")) return (from as any)?.state === "absent" && (to as any)?.state !== "absent";
  return from === "absent" && to === "present";
};
const sideOf = (p: string): Side | null => { const m = /\/([LR])(\/|$)/.exec(p); return m ? (m[1] as Side) : null; };

export const diffSeries = (seen: Seen[], dates: Moment[], onset: Moment | undefined, top: { level: string; sublevel?: string; rule: string } | null): Change[] => {
  const out: Change[] = [];
  const ctxs = seen.map((s) => deriveSigns(s.exam).base);
  const central = !!top && isCentral(top);
  for (let i = 1; i < seen.length; i++) for (const [p, f] of seen[i].norm.facts) {
    let j = i - 1;
    while (j >= 0 && !seen[j].norm.facts.has(p)) j--;
    const abnormal = seen[i].abnormal.has(p);
    if (j < 0) { if (abnormal) out.push({ index: i, pointer: p, from: null, to: f.value, direction: "first" }); continue; }
    const from = seen[j].norm.facts.get(p)!.value, wasAb = seen[j].abnormal.has(p);
    if (same(from, f.value) || (!abnormal && !wasAb)) continue;
    const a = severity(p, from, wasAb), b = severity(p, f.value, abnormal);
    const s = sideOf(p), started = onset ?? dates[0];
    let direction: Direction = b > a ? "worse" : b < a ? "better" : "changed", code: ExpectedCode | undefined;
    // Below 2+ → above 2+ is a new pyramidal sign unless a flaccid phase explains it, whatever the distance to 2+.
    if (p.startsWith("/reflexes/deep_tendon/") && dtrRank(from) < 2 && dtrRank(f.value) > 2) direction = "worse";
    if (p.startsWith("/motor/tone/") && wasAb && abnormal) direction = "changed";
    // (a1) the acute flaccid phase of a central lesion ends: expected, not a new lesion
    if (central && s && umnSign(p) && towardsUmn(p, from, f.value) && flaccidLimb(ctxs[j], s, limbOf(p)).length
      && PREDICATES.pyramidalSolid(ctxs[i], {}).ok && daysBetween(started, dates[j]) <= SHOCK_WINDOW_DAYS) {
      direction = "expected"; code = isCord(top!) ? "SPINAL_SHOCK_END" : "FLACCID_PHASE_END";
    }
    // (a2) lower motor neuron signs that take days to weeks to show: expected once the limb (or the eye) was already affected
    const earlier = seen.slice(0, i).filter((_, k) => daysBetween(dates[k], dates[i]) >= 7);
    if (s && abnormal && !wasAb && earlier.length) {
      const group = /^\/motor\/(atrophy|fasciculations)\/([^/]+)\//.exec(p)?.[2];
      if ((group && earlier.some((e) => e.abnormal.has(`/motor/groups/${group}/${s}`)) && !PREDICATES.pyramidalSolid(ctxs[i], {}).ok)
        || (p === `/cranial_nerves/II/fundus/${s}` && f.value === "optic_atrophy" && earlier.some((e) => e.abnormal.has(`/cranial_nerves/II/acuity/${s}`)))) { direction = "expected"; code = "LATE_LMN_SIGN"; }
    }
    if (s && top?.rule === "LOC-PNP-002" && p.startsWith("/reflexes/deep_tendon/") && dtrRank(from) === 2 && dtrRank(f.value) < 2
      && PREDICATES.weakIn(ctxs[j], { side: s, limb: limbOf(p) }).ok) { direction = "expected"; code = "LATE_AREFLEXIA"; }
    out.push({ index: i, pointer: p, from, to: f.value, direction, ...(code ? { code } : {}) });
  }
  return out;
};

const LANGUAGE = /^\/mental_status\/language\//;
const flagsOf = (changes: Change[], seen: Seen[]): Flag[] => {
  const out: Flag[] = [];
  const add = (index: number, code: FlagCode, pointers: string[]) => { if (pointers.length) out.push({ index, code, pointers }); };
  for (let i = 1; i < seen.length; i++) {
    const cs = changes.filter((c) => c.index === i && c.from !== null);
    const ps = (f: (c: Change) => boolean) => cs.filter(f).map((c) => c.pointer);
    add(i, "STRENGTH_LE_3", ps((c) => c.pointer.startsWith("/motor/groups/") && (mrc(c.from)?.base ?? 0) > 3 && (mrc(c.to)?.base ?? 9) <= 3));
    add(i, "NEW_BABINSKI", ps((c) => c.pointer.startsWith("/reflexes/plantar/") && c.direction === "worse"));
    const hadLanguage = seen.slice(0, i).some((s) => [...s.abnormal].some((p) => LANGUAGE.test(p)));
    if (!hadLanguage) add(i, "NEW_APHASIA", ps((c) => LANGUAGE.test(c.pointer) && c.direction === "worse"));
    const hadSphincter = seen.slice(0, i).some((s) => [...s.abnormal].some((p) => p.startsWith("/sphincters/")));
    if (!hadSphincter) add(i, "NEW_SPHINCTER", ps((c) => c.pointer.startsWith("/sphincters/") && c.direction === "worse"));
  }
  return out;
};
const courseOf = (n: number, cs: Change[]): Course => {
  if (n < 2) return "single";
  const has = (d: Direction) => cs.some((c) => c.direction === d);
  if (has("worse")) return has("better") ? "mixed" : "progressive";
  return has("better") ? "improving" : has("expected") ? "expected" : has("changed") ? "mixed" : "stable";
};

/** Exams in date order (stable for equal dates). Throws on an invalid or missing date: a silent guess would change the reading. */
export const sortSeries = (s: Series): Series => {
  if (!s.exams?.length) throw new Error("series without exams");
  for (const m of [...s.exams.map((e) => e.at), ...(s.onset !== undefined ? [s.onset] : [])]) if (!isMoment(m)) throw new Error(`invalid date ${JSON.stringify(m)}`);
  return { ...s, exams: s.exams.map((e, i) => ({ e, i })).sort((a, b) => startOf(a.e.at) - startOf(b.e.at) || a.i - b.i).map((x) => x.e) };
};

export interface SeriesResult { /** the exam that was localized (values the form pre-filled are left out) */ exam: any; out: any }
/** Localizes the patient as of the last exam. */
export const localizeSeries = (input: Series, options: Options = {}): SeriesResult => {
  const s = sortSeries(input);
  const dates = s.exams.map((e) => e.at), last = dates[dates.length - 1];
  const seen = s.exams.map((e) => prepare(e.exam));
  const { exam, carried } = combine(seen);
  // Every value left is an explored one: no «default» survives, and values taken from another date are form input.
  exam.meta = { ...exam.meta, provenance: Object.fromEntries(Object.entries(exam.meta?.provenance ?? {}).filter(([, v]) => v !== "default")) };
  for (const c of carried) exam.meta.provenance[c.pointer] ??= "form";
  const sinceOnset = s.onset ? daysBetween(s.onset, last) : undefined;
  // Time the CURRENT flaccid state is known to have lasted: since onset, or at least since the first exam.
  const days = sinceOnset ?? daysBetween(dates[0], last);
  const out = localize(exam, { ...options, timing: { days, ...(sinceOnset !== undefined ? { sinceOnset } : {}) } });
  const h = out.hypotheses[0];
  const top = h ? { level: h.level, sublevel: h.sublevel, rule: h.rule_ids[0] } : null;
  const changes = diffSeries(seen, dates, s.onset, top);
  const course = courseOf(seen.length, changes);
  const evolution: Evolution = {
    course, ...(s.onset ? { onset: s.onset, days_since_onset: sinceOnset } : {}), dates, text: "", changes, flags: flagsOf(changes, seen), carried,
  };
  evolution.text = evolutionText(evolution, seen.map((x) => ({ exam: x.exam, abnormal: x.abnormal })), out, exam?.meta?.locale === "en" ? "en" : "es");
  return { exam, out: { ...out, evolution } };
};
