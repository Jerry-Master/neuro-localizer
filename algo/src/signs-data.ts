// 0.19.0 (ALG-F-07) — which values of /signs/… are findings, how much they weigh and which notices they open. Rules: signs.ts.
/** Scores below these cut-offs count as impaired cognition (usual screening cut-offs, not adjusted for age or schooling). */
export const SCORE_CUT: Record<string, number> = { mmse: 24, moca: 26 };
/** Context: read by the notices, never a finding to localize. */
const CONTEXT = /^\/signs\/(pain\/(headache|neck|back)$|cognition\/mood$|response\/comprehension$)/;
export const signAbnormal = (p: string, v: unknown): boolean => {
  if (p === "/signs/cognition/mood") return v === "apathetic";
  if (CONTEXT.test(p)) return false;
  const score = /^\/signs\/cognition\/(mmse|moca)$/.exec(p);
  if (score) return Number(v) < SCORE_CUT[score[1]];
  if (p.startsWith("/signs/response/pain/")) return ["decorticate", "decerebrate", "none"].includes(String(v));
  if (p.startsWith("/signs/response/threat_blink/")) return v === "absent";
  if (p.startsWith("/signs/face/house_brackmann/")) return v !== "I";
  return !["absent", "normal", "none", "negative"].includes(String(v));
};
/** Provoked by the examiner, told by the patient or a screening score: half the weight of an observed sign. */
export const signWeight = (p: string): number => (/^\/signs\/(maneuvers|pain|autonomic|cognition)\//.test(p) ? 0.5 : 1);

/** Notices opened by context and by findings that change what to do. */
export const signNotices = (exam: any, abnormal: string[]): { code: string; pointers: string[] }[] => {
  const s = exam?.signs ?? {}, out: { code: string; pointers: string[] }[] = [];
  const push = (code: string, ...pointers: string[]) => out.push({ code, pointers });
  if (s.pain?.headache === "thunderclap") push("THUNDERCLAP_HEADACHE", "/signs/pain/headache");
  if (s.pain?.headache === "progressive") push("PROGRESSIVE_HEADACHE", "/signs/pain/headache");
  if (s.pain?.headache === "episodic") push(abnormal.length ? "EPISODIC_HEADACHE_DEFICIT" : "PAIN_WITHOUT_DEFICIT", "/signs/pain/headache");
  if (s.response?.comprehension && s.response.comprehension !== "full") push("LIMITED_COOPERATION", "/signs/response/comprehension");
  if (["low", "anxious", "elevated"].includes(s.cognition?.mood)) push("MOOD_AND_COGNITION", "/signs/cognition/mood");
  if (s.cognition?.delirium === "present") push("DELIRIUM_GENERAL_CAUSE", "/signs/cognition/delirium");
  const legs = abnormal.filter((p) => /^\/(motor\/groups\/(hip|knee|ankle|toe)|reflexes\/(plantar|clonus)|sphincters|sensory\/(level|patterns\/saddle))/.test(p));
  if (s.pain?.back === "present") push(legs.length ? "SPINE_PAIN_DEFICIT" : "PAIN_WITHOUT_DEFICIT", "/signs/pain/back");
  if (s.pain?.neck === "present") push(abnormal.some((p) => /^\/(motor|reflexes|sensory|sphincters)\//.test(p)) ? "NECK_PAIN_DEFICIT" : "PAIN_WITHOUT_DEFICIT", "/signs/pain/neck");
  return out;
};
