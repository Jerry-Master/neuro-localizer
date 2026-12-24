// Several dated exams of the SAME patient → one localization (localize() on a combined exam) plus how the findings evolved.
// Deterministic; dates are plain local strings and nothing depends on the current time.
import { localize, stripDefaults, deriveSigns, type Options } from "./engine.ts";
import { normalize, get, mrc, dtrRank, acuityDecimal, SIDES, type Fact, type Normalized, type Side } from "./normalize.ts";
import { PREDICATES } from "./predicates.ts";
import { setPtr } from "./discriminate.ts";
import { segIndex, isSegment, segShift } from "./segments.ts";
import { affectedSides, flaccidLimb, isCentral, isCord, limbOf, pyramidalAt, SHOCK_WINDOW_DAYS, type Timing } from "./temporal.ts";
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
/** One order for any mix of precisions: by start, then the coarser first (a month comes before its days). 0 only for the same moment. */
export const compareMoments = (a: Moment, b: Moment): number => startOf(a) - startOf(b) || a.length - b.length;
/** a is before b, judged at the coarser precision of the two (15 dic is not before «diciembre»). */
export const isBefore = (a: Moment, b: Moment): boolean => { const n = Math.min(a.length, b.length); return a.slice(0, n) < b.slice(0, n); };
const DAY = 86_400_000;
/** Clinical atrophy shows weeks after the denervation, after the fasciculations (Purves 7e, 16.6); disc pallor after 4–6 weeks (StatPearls). ⚑ */
const LATE_DAYS = { atrophy: 21, fasciculations: 7, optic: 28 };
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
export type ExpectedCode = "SPINAL_SHOCK_END" | "FLACCID_PHASE_END" | "LATE_LMN_SIGN" | "LATE_OPTIC_ATROPHY" | "LATE_AREFLEXIA";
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
const ashworth = (v: unknown) => (v === "1+" ? 1.5 : Number(v) || 0);
const CLONUS = ["absent", "unsustained", "sustained"];
/** 0 = normal. Only compares two values of the same finding. */
export const severity = (p: string, v: unknown, abnormal: boolean): number => {
  if (!abnormal) return 0;
  const m = p.startsWith("/motor/groups/") || p.startsWith("/cranial_nerves/XI/") ? mrc(v) : null;
  if (m) return 5 - m.base - m.sub / 3;
  if (p.startsWith("/reflexes/deep_tendon/") || p === "/reflexes/jaw_jerk") return Math.abs(dtrRank(v) - 2);
  if (p.startsWith("/motor/ashworth/")) return ashworth(v);
  if (p.startsWith("/reflexes/clonus/")) return CLONUS.indexOf((v as any)?.state);
  if (p.startsWith("/cranial_nerves/II/acuity_measured/")) return 10 * (1 - acuityDecimal(v));
  if (p === "/mental_status/orientation/count") return 4 - Number(v);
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
/** First abnormal segment, whatever the convention of that exam. */
const firstAbnormal = (e: any, v: unknown): string => (conv(e) === "first_abnormal" ? String(v) : segShift(String(v), 1));

/** Removes a value and the objects it leaves empty. */
const dropPtr = (o: any, ptr: string): void => {
  const path = ptr.split("/").slice(1), chain = path.slice(0, -1).reduce<any[]>((acc, k) => [...acc, acc.at(-1)?.[k]], [o]);
  for (let i = path.length - 1; i >= 0; i--) { if (chain[i]) delete chain[i][path[i]]; if (!chain[i] || Object.keys(chain[i]).length) return; }
};
export const combine = (seen: Seen[]): { exam: any; carried: { index: number; pointer: string }[] } => {
  const lastI = seen.length - 1, last = seen[lastI];
  const exam = structuredClone(last.exam);
  const carried: { index: number; pointer: string }[] = [];
  const pointers = new Set(seen.flatMap((s) => [...s.norm.facts.keys()]));
  // Descriptors (type of dysarthria, handedness, dominance…) are not findings: keep the latest known one.
  // Mixed conventions are written as «first abnormal»: a level at C1 has no «last normal» segment to be written with.
  const withLevel = seen.filter((s) => s.exam.sensory?.level), mixed = new Set(withLevel.map((s) => conv(s.exam))).size > 1;
  if (withLevel.length) setPtr(exam, "/sensory/level_convention", mixed ? "first_abnormal" : conv(withLevel[0].exam));
  for (const s of [...seen].reverse()) for (const p of ["/meta/handedness", "/mental_status/language/dominant_hemisphere", "/speech/dysarthria_type"])
    if (get(exam, p) === undefined && get(s.exam, p) !== undefined && (p !== "/speech/dysarthria_type" || s.abnormal.has("/speech/dysarthria"))) setPtr(exam, p, get(s.exam, p));
  for (const p of pointers) {
    const at = seen.map((s, i) => ({ i, f: s.norm.facts.get(p) as Fact | undefined, ab: s.abnormal.has(p) })).filter((x) => x.f);
    let pick = at[at.length - 1];
    if (LEVEL.test(p)) {
      const seg = (x: (typeof at)[number]) => (mixed ? firstAbnormal(seen[x.i].exam, x.f!.value) : String(x.f!.value));
      pick = at.reduce((a, b) => (segIndex(seg(b)) <= segIndex(seg(a)) ? b : a));
      setPtr(exam, p, seg(pick));
      if (pick.i !== lastI) carried.push({ index: pick.i, pointer: p });
      continue;
    }
    if (!LATEST.test(p) && !pick.ab) pick = [...at].reverse().find((x) => x.ab) ?? pick;
    if (pick.i !== lastI) { setPtr(exam, p, structuredClone(pick.f!.value)); if (pick.ab) carried.push({ index: pick.i, pointer: p }); }
  }
  // ALG-F-21: a reflex that was absent or reduced and is normal today. With an upper motor neuron sign in any exam it is on its way from shock to
  // hyperreflexia: it says nothing (dropped). Without one, the nerve or root is recovering: the earlier reduced reflex still counts.
  // Same body side only: a left Babinski says nothing about a right root.
  const umnOn = (side: string) => seen.some((s) => [...s.abnormal].some((p) => p.split("/").includes(side) && (/^\/reflexes\/(plantar|clonus|pyramidal_signs)\//.test(p)
    || (p.startsWith("/reflexes/deep_tendon/") && dtrRank(s.norm.facts.get(p)?.value) > 2) || (p.startsWith("/motor/tone/") && s.norm.facts.get(p)?.value === "spastic"))));
  for (const p of pointers) {
    if (!p.startsWith("/reflexes/deep_tendon/") || dtrRank(last.norm.facts.get(p)?.value) !== 2) continue;
    const low = seen.map((s, index) => ({ index, v: s.norm.facts.get(p)?.value })).filter((x) => { const r = dtrRank(x.v); return r >= 0 && r <= 1; }).at(-1);
    if (!low) continue;
    if (umnOn(p.split("/").at(-1)!)) dropPtr(exam, p);
    else { setPtr(exam, p, structuredClone(low.v)); carried.push({ index: low.index, pointer: p }); }
  }
  return { exam, carried };
};

// ---------- changes between consecutive exams
const umnSign = (p: string) => /^\/(motor\/(tone|ashworth)|reflexes\/(deep_tendon|plantar|clonus|pyramidal_signs))\//.test(p);
/** Value moving from «flaccid» (or from normal, on the way through) towards the upper motor neuron picture. */
const towardsUmn = (p: string, from: unknown, to: unknown): boolean => {
  if (p.startsWith("/motor/tone/")) return to === "spastic" || (from === "reduced" && to === "normal");
  if (p.startsWith("/motor/ashworth/")) return ashworth(to) > ashworth(from);
  if (p.startsWith("/reflexes/deep_tendon/")) return dtrRank(from) <= 2 && dtrRank(to) > dtrRank(from);
  if (p.startsWith("/reflexes/plantar/")) return (from as any)?.response !== "extensor" && (to as any)?.response === "extensor";
  if (p.startsWith("/reflexes/clonus/")) return CLONUS.indexOf((to as any)?.state) > CLONUS.indexOf((from as any)?.state);
  return from === "absent" && to === "present";
};
const sideOf = (p: string): Side | null => { const m = /\/([LR])(\/|$)/.exec(p); return m ? (m[1] as Side) : null; };

export const diffSeries = (seen: Seen[], dates: Moment[], onset: Moment | undefined, top: { level: string; sublevel?: string; rule: string; side: string } | null): Change[] => {
  const out: Change[] = [];
  const ctxs = seen.map((s) => deriveSigns(s.exam).base);
  const reached = top && isCentral(top) ? affectedSides(top, top.side) : [];
  /** Days a finding is known to have lasted at exam i: from the onset if it was there on the first exam, else from the exam that first showed it. */
  const lastedAt = (i: number, has: (e: Seen) => boolean): number => {
    const k = seen.findIndex(has);
    return k < 0 || k >= i ? -1 : daysBetween(k === 0 ? onset ?? dates[0] : dates[k], dates[i]);
  };
  for (let i = 1; i < seen.length; i++) for (const [p, f] of seen[i].norm.facts) {
    let j = i - 1;
    while (j >= 0 && !seen[j].norm.facts.has(p)) j--;
    const abnormal = seen[i].abnormal.has(p);
    if (j < 0) { if (abnormal) out.push({ index: i, pointer: p, from: null, to: f.value, direction: "first" }); continue; }
    const from = seen[j].norm.facts.get(p)!.value, wasAb = seen[j].abnormal.has(p);
    if (same(from, f.value) || (!abnormal && !wasAb)) continue;
    const lv = LEVEL.test(p), va = lv ? firstAbnormal(seen[j].exam, from) : from, vb = lv ? firstAbnormal(seen[i].exam, f.value) : f.value;
    if (lv && va === vb) continue; // the same level written with the other convention
    const a = severity(p, va, wasAb), b = severity(p, vb, abnormal);
    const s = sideOf(p);
    let direction: Direction = b > a ? "worse" : b < a ? "better" : "changed", code: ExpectedCode | undefined;
    // Below 2+ → above 2+ is a new pyramidal sign unless a flaccid phase explains it, whatever the distance to 2+.
    if (p.startsWith("/reflexes/deep_tendon/") && dtrRank(from) < 2 && dtrRank(f.value) > 2) direction = "worse";
    if (p.startsWith("/motor/tone/") && wasAb && abnormal) direction = "changed";
    // (a1) the acute flaccid phase of a central lesion ends: expected, not a new lesion
    // The flaccid phase may be some exams back (flaccid → normal in passing → spastic; Ditunno 2004, phases 1–3). It must be the same side (and the same
    // limb in the cord), start within the window, and this sign must not have been there already: a sign that comes back is not the end of the shock.
    if (s && reached.includes(s) && umnSign(p) && towardsUmn(p, from, f.value)) {
      const limb = limbOf(p), cord = isCord(top!);
      const k = ctxs.findIndex((c, n) => n < i && flaccidLimb(c, s, limb).length > 0);
      const inTime = k >= 0 && (k === 0 ? daysBetween(onset ?? dates[0], dates[0]) <= SHOCK_WINDOW_DAYS : true);
      const already = seen.slice(k + 1, i).some((e) => { const v = e.norm.facts.get(p)?.value; return v !== undefined && e.abnormal.has(p) && towardsUmn(p, from, v); });
      if (inTime && !already && pyramidalAt(ctxs[i], s, cord ? limb : undefined)) { direction = "expected"; code = cord ? "SPINAL_SHOCK_END" : "FLACCID_PHASE_END"; }
    }
    // (a2) lower motor neuron signs that take days to weeks to show: expected once the limb (or the eye) was already affected
    if (s && abnormal && !wasAb) {
      const [, kind, group] = /^\/motor\/(atrophy|fasciculations)\/([^/]+)\//.exec(p) ?? [];
      if (group && !pyramidalAt(ctxs[i], s) && lastedAt(i, (e) => e.abnormal.has(`/motor/groups/${group}/${s}`)) >= LATE_DAYS[kind as "atrophy" | "fasciculations"]) { direction = "expected"; code = "LATE_LMN_SIGN"; }
      // Optic atrophy is central nervous system tissue and slower: its own code and window. Earlier than that it speaks of an older lesion.
      if (p === `/cranial_nerves/II/fundus/${s}` && f.value === "optic_atrophy"
        && lastedAt(i, (e) => e.abnormal.has(`/cranial_nerves/II/acuity/${s}`) || e.abnormal.has(`/cranial_nerves/II/acuity_measured/${s}`)) >= LATE_DAYS.optic) { direction = "expected"; code = "LATE_OPTIC_ATROPHY"; }
    }
    if (s && top?.rule === "LOC-PNP-002" && p.startsWith("/reflexes/deep_tendon/") && dtrRank(from) <= 2 && dtrRank(f.value) < dtrRank(from)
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
    add(i, "NEW_BABINSKI", ps((c) => c.pointer.startsWith("/reflexes/plantar/") && c.direction === "worse" && !seen.slice(0, i).some((s) => s.abnormal.has(c.pointer))));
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

/** Exams in date order (compareMoments; input order only for the same date). Throws on an invalid date or an onset after the first exam: a silent
 *  guess would change the reading. */
export const sortSeries = (s: Series): Series => {
  if (!s.exams?.length) throw new Error("series without exams");
  for (const m of [...s.exams.map((e) => e.at), ...(s.onset !== undefined ? [s.onset] : [])]) if (!isMoment(m)) throw new Error(`invalid date ${JSON.stringify(m)}`);
  const exams = s.exams.map((e, i) => ({ e, i })).sort((a, b) => compareMoments(a.e.at, b.e.at) || a.i - b.i).map((x) => x.e);
  if (s.onset !== undefined && isBefore(exams[0].at, s.onset)) throw new Error(`onset ${s.onset} is after the exam of ${exams[0].at}`);
  return { ...s, exams };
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
  // How long each limb has been flaccid without a break. Only a limb that was flaccid on the first exam can be counted from the onset.
  const flaccid: Timing["flaccid"] = {};
  const ctxs = seen.map((x) => deriveSigns(x.exam).base);
  for (const limb of ["arm", "leg"] as const) for (const side of SIDES) {
    let k = seen.length;
    while (k > 0 && flaccidLimb(ctxs[k - 1], side, limb).length) k--;
    const first = Math.min(k, seen.length - 1), fromOnset = first === 0 && s.onset !== undefined;
    flaccid[`${limb}/${side}`] = { days: daysBetween(fromOnset ? s.onset! : dates[first], last), fromOnset };
  }
  const out = localize(exam, { ...options, timing: { flaccid, ...(sinceOnset !== undefined ? { sinceOnset } : {}) } });
  const h = out.hypotheses[0];
  const top = h ? { level: h.level, sublevel: h.sublevel, rule: h.rule_ids[0], side: h.side } : null;
  const changes = diffSeries(seen, dates, s.onset, top);
  const course = courseOf(seen.length, changes);
  const evolution: Evolution = {
    course, ...(s.onset ? { onset: s.onset, days_since_onset: sinceOnset } : {}), dates, text: "", changes, flags: flagsOf(changes, seen), carried,
  };
  evolution.text = evolutionText(evolution, seen.map((x) => ({ exam: x.exam, abnormal: x.abnormal })), out, exam?.meta?.locale === "en" ? "en" : "es");
  return { exam, out: { ...out, evolution } };
};
