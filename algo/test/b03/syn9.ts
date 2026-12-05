// MedBot batch-03 §1 (syn9): one-word syndromes expanded to findings (req / req+opt, on «min» = nothing else examined or
// «conf» = full normal exam). Builders copied from /workspace/medbot-notes/batch-03/syn9/syn9.mjs (subset used by tests).
// @ts-ignore plain JS module from MedBot
import { BASE } from "./cases.mjs";
type Side = "L" | "R";
const O = (s: Side): Side => (s === "R" ? "L" : "R");
const ARM = ["shoulder_abduction", "elbow_flexion", "elbow_extension", "wrist_extension", "finger_flexion", "finger_abduction"];
const LEG = ["hip_flexion", "knee_extension", "knee_flexion", "ankle_dorsiflexion", "ankle_plantarflexion"];
type Items = [string, unknown][];
export const SX: Record<string, { req: (S: Side) => Items; opt: (S: Side) => Items }> = {
  heminegligencia: { req: (S) => [["/mental_status/neglect/side", S]],
    opt: (S) => [["/mental_status/neglect/modalities", ["visual", "tactile"]], ["/cranial_nerves/II/visual_extinction", "present"], [`/sensory/extinction/${S}`, "present"], ["/cranial_nerves/eom/gaze_deviation", O(S)]] },
  hemiparesia: { req: (S) => [...ARM, ...LEG].flatMap((g) => [[`/motor/groups/${g}/${S}`, "4"], [`/motor/groups/${g}/${O(S)}`, "5"]] as Items),
    opt: (S) => [[`/motor/maintenance/arm/${S}`, "pronator_drift"], [`/motor/maintenance/leg/${S}`, "downward_drift"], ["/gait/pattern", "hemiparetic"]] },
  cerebeloso: { req: (S) => [[`/coordination/finger_nose/${S}`, "dysmetria"], [`/coordination/heel_shin/${S}`, "ataxic"], [`/coordination/rapid_alternating/${S}`, "dysdiadochokinesia"],
      [`/coordination/finger_nose/${O(S)}`, "normal"], [`/coordination/heel_shin/${O(S)}`, "normal"], [`/coordination/rapid_alternating/${O(S)}`, "normal"]],
    opt: (S) => [[`/coordination/rebound/${S}`, "impaired"], ["/gait/pattern", "cerebellar_ataxic"], ["/gait/lateropulsion", S], ["/speech/dysarthria", "present"], ["/speech/dysarthria_type", "ataxic_scanning"]] },
  hemihipoestesia: { req: (S) => [["/sensory/patterns/hemibody/side", S], ["/sensory/patterns/hemibody/value", "hypo"]],
    opt: () => [["/sensory/patterns/hemibody/modalities", ["pain_temp", "light_touch"]], ["/sensory/patterns/hemibody/includes_face", true]] },
};
const setPtr = (o: any, ptr: string, v: unknown) => { const ks = ptr.split("/").slice(1); let c = o; ks.slice(0, -1).forEach((k) => { c[k] ??= {}; c = c[k]; }); c[ks[ks.length - 1]] = structuredClone(v); };
export function syn9Exam(k: string, S: Side, variant: "req·min" | "req+opt·min" | "req+opt·conf", items?: Items) {
  const sx = SX[k];
  const exam: any = structuredClone(variant === "req+opt·conf" ? BASE : { schema_version: "0.3.0" });
  for (const [p, v] of items ?? (variant === "req·min" ? sx.req(S) : [...sx.req(S), ...sx.opt(S)])) setPtr(exam, p, v);
  exam.meta = { exam_id: `b03-syn9-${k}-${S}`, locale: "es", input_methods: ["form"], confirmed_by_user: true, handedness: "right",
    provenance: Object.fromEntries(Object.keys(exam).filter((x) => x !== "schema_version" && x !== "meta").map((x) => ["/" + x, "form"])) };
  return exam;
}
