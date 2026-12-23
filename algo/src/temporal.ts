// Findings whose MEANING changes with time (docs/backlog/README.md, «Signos que cambian con el tiempo», class a). An acute upper
// motor neuron lesion can be flaccid and areflexic for days to weeks (spinal shock, acute stroke; Blumenfeld 3e pp. 239, 286) and
// looks like a lower motor neuron lesion until spasticity appears. Evidence: evidence/temporal/.
import type { Ctx } from "./predicates.ts";
import { PREDICATES } from "./predicates.ts";
import { get, opp, SIDES, type Side } from "./normalize.ts";
import { ARM_DTR, LEG_DTR } from "./data/muscles.ts";

export type LimbKey = `${"arm" | "leg"}/${Side}`;
export interface Timing { /** days since a stated onset */ sinceOnset?: number;
  /** For each limb that is flaccid now: how long it is known to have been so, and whether that is counted from the onset (it was already flaccid on
   *  the first exam) or from the exam where it was first seen flaccid. */ flaccid?: Partial<Record<LimbKey, { days: number; fromOnset: boolean }>> }
/** Confidence cap while only a later exam can settle the reading (⚑ review criterion, no figure in the source). */
export const TIME_CAP = 0.8;
/** Re-examine after 1–2 weeks: hyperreflexia starts in weeks 1–4 (Ditunno 2004, phase 3). */
export const REASSESS_DAYS = [7, 14] as const;
/** Beyond 12 weeks flaccidity is no longer put down to shock (Ditunno 2004: phase 4, 1–12 months, is spastic; ⚑ review criterion). */
export const SHOCK_WINDOW_DAYS = 84;

const BRAIN = new Set(["cortex", "hemisphere", "subcortical", "brainstem"]);
export const isCord = (t: { level: string; sublevel?: string }) => t.level === "spinal_cord" && t.sublevel !== "conus";
export const isCentral = (t: { level: string; sublevel?: string }) => BRAIN.has(t.level) || isCord(t);

/** Weak limb with reduced tone or an absent reflex, and no solid pyramidal sign on that side. */
export const flaccidLimb = (ctx: Ctx, s: Side, limb: "arm" | "leg"): string[] => {
  const f = PREDICATES.flaccid(ctx, { side: s, limb });
  if (!f.ok) return [];
  return pyramidalAt(ctx, s, limb) ? [] : f.cites;
};
/** Solid pyramidal signs on that side (and, when given, in that limb). */
export const pyramidalAt = (ctx: Ctx, s: Side, limb?: "arm" | "leg"): boolean =>
  PREDICATES.pyramidalSolid(ctx, {}).cites.some((p) => p.endsWith(`/${s}`) && (!limb || limbOf(p) === limb));
/** Body sides a central lesion can make flaccid: the opposite one for the brain, the same one for a hemicord, both when it has no side. */
export const affectedSides = (t: { level: string; sublevel?: string }, lesion: string): Side[] =>
  lesion !== "L" && lesion !== "R" ? [...SIDES] : isCord(t) ? [lesion] : [opp(lesion)];
/** A brain sign that does not rest on the flaccidity (language, neglect, visual field, eye movements, central facial palsy). In the cord there is no
 *  equivalent: during shock neither the extent nor the completeness of the lesion can be settled, even with a level. */
const INDEPENDENT = /^\/(mental_status\/(language|neglect)|cranial_nerves\/(II\/visual_fields|eom\/(cn3_palsy|cn4_palsy|cn6_palsy|ino|horizontal_gaze_palsy|gaze_deviation|vertical_gaze_palsy)))/;
const independentSign = (ctx: Ctx, explains: string[]): boolean => explains.some((p) => INDEPENDENT.test(p))
  || SIDES.some((s) => explains.includes(`/cranial_nerves/VII/lower_face/${s}`) && get(ctx.exam, `/cranial_nerves/VII/forehead/${s}`) === "normal");
const ARM_REFLEX = new Set<string>([...ARM_DTR, "finger_flexor", "hoffmann", "upper_limb"]);
/** Limb a tone / reflex pointer belongs to (plantar, clonus and the other pyramidal signs are leg signs). */
export const limbOf = (p: string): "arm" | "leg" => (p.split("/").some((k) => ARM_REFLEX.has(k)) ? "arm" : "leg");

export interface Acute { lead: "cns" | "pns"; findings: string[]; reexamine: string[]; /** the confidence is capped too: the reading rests on the flaccidity itself */ cap: boolean; limbs: LimbKey[] }
export interface Lead { rule: { id: string }; tpl: { level: string; sublevel?: string }; lesion: string; explains: string[] }
/** Does the leading result depend on when the patient was examined? null = no. */
export const acuteReading = (ctx: Ctx, lead: Lead): Acute | null => {
  const central = isCentral(lead.tpl), cord = isCord(lead.tpl), sides = central ? affectedSides(lead.tpl, lead.lesion) : SIDES;
  const limbs: [Side, "arm" | "leg"][] = [];
  const findings: string[] = [];
  // In a cord lesion the arms may be flaccid because of the anterior horns at that level (not time-dependent): legs only.
  // A flaccid limb on a side the leading lesion does not affect says nothing about that lesion.
  const reach = (s: Side, limb: "arm" | "leg") => sides.includes(s) && (limb === "leg" || (central && !cord));
  for (const limb of ["arm", "leg"] as const) for (const s of SIDES) {
    const c = reach(s, limb) ? flaccidLimb(ctx, s, limb) : [];
    if (c.length) { limbs.push([s, limb]); findings.push(...c); }
  }
  // Cauda equina in the lead: only a flaccid paraparesis of BOTH legs can be a cord in shock.
  if (!central && !(lead.rule.id === "LOC-CE-001" && limbs.length === 2)) return null;
  if (!limbs.length) return null;
  const reexamine = limbs.flatMap(([s, limb]) => limb === "arm"
    ? [`/motor/tone/upper_limb/${s}`, ...ARM_DTR.slice(0, 1).map((r) => `/reflexes/deep_tendon/${r}/${s}`)]
    : [`/motor/tone/lower_limb/${s}`, ...LEG_DTR.filter((r) => r === "patellar" || r === "achilles").map((r) => `/reflexes/deep_tendon/${r}/${s}`), `/reflexes/plantar/${s}`]);
  if (limbs.filter(([, l]) => l === "leg").length === 2) reexamine.push("/sphincters/anal_tone");
  // Saddle anaesthesia is root evidence of its own: with it the cauda does not rest on the flaccidity (notice, no cap).
  return { limbs: limbs.map(([s, l]): LimbKey => `${l}/${s}`), cap: central ? cord || !independentSign(ctx, lead.explains) : !PREDICATES.saddle(ctx, {}).ok, lead: central ? "cns" : "pns", findings: [...new Set(findings)].filter((p) => get(ctx.exam, p) !== undefined), reexamine: [...new Set(reexamine)] };
};
