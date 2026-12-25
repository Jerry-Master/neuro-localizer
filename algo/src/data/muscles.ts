// Closed list of muscle groups (exam schema 0.2.1 motor.groups keys).
// roots = usual range, main = main clinical root ("-" = no single main root: support only, MedBot recheck LOC-RAD-041), nerve = named trunk nerve (for
// root-vs-nerve logic), branch = terminal branch when relevant.
// Source: docs/medical-review.md "01-data-contract v0 — revisión MedBot" P1 and
// "03-ui-spec §5 fila 3". Ranges vary ±1 segment between sources (⚑).
import { segRange } from "../segments.ts";

export type Limb = "neck" | "arm" | "leg";
export interface MuscleDef {
  id: string; muscle: string; roots: string[]; main: string; nerve: string; branch?: string;
  limb: Limb; distal: boolean;
}
const m = (id: string, muscle: string, from: string, to: string, main: string, nerve: string,
  limb: Limb, distal: boolean, branch?: string): MuscleDef =>
  ({ id, muscle, roots: segRange(from, to), main, nerve, limb, distal, ...(branch ? { branch } : {}) });

export const MUSCLES: readonly MuscleDef[] = [
  m("neck_flexion", "deep neck flexors (longus colli/capitis)", "C1", "C4", "C3", "cervical_rami", "neck", false),
  m("neck_extension", "paraspinal (cervical)", "C1", "T1", "C4", "cervical_rami", "neck", false),
  m("shoulder_initial_abduction", "supraspinatus", "C5", "C6", "C5", "suprascapular", "arm", false),
  m("shoulder_abduction", "deltoid", "C5", "C6", "C5", "axillary", "arm", false),
  m("shoulder_adduction", "pectoralis major / latissimus dorsi", "C5", "T1", "C7", "pectoral_thoracodorsal", "arm", false),
  m("shoulder_external_rotation", "infraspinatus", "C5", "C6", "C5", "suprascapular", "arm", false),
  m("scapular_protraction", "serratus anterior", "C5", "C7", "C6", "long_thoracic", "arm", false),
  m("elbow_flexion", "biceps / brachialis", "C5", "C6", "C5", "musculocutaneous", "arm", false),
  m("elbow_flexion_brachioradialis", "brachioradialis (mid-prone)", "C5", "C6", "C6", "radial", "arm", false),
  m("elbow_extension", "triceps", "C6", "C8", "C7", "radial", "arm", false),
  m("forearm_pronation", "pronator teres", "C6", "C7", "C6", "median", "arm", false),
  m("forearm_supination", "supinator / biceps", "C5", "C7", "C6", "radial", "arm", false, "posterior_interosseous"),
  m("wrist_extension", "extensor carpi radialis", "C5", "C7", "C6", "radial", "arm", true),
  m("wrist_flexion", "flexor carpi radialis", "C6", "C7", "C7", "median", "arm", true),
  m("wrist_flexion_ulnar", "flexor carpi ulnaris", "C7", "T1", "C8", "ulnar", "arm", true),
  m("finger_extension", "extensor digitorum", "C7", "C8", "C7", "radial", "arm", true, "posterior_interosseous"),
  m("finger_flexion", "FDP/FDS (grip, generic)", "C7", "T1", "C8", "median", "arm", true),
  m("finger_flexion_median", "FDP II–III", "C7", "C8", "C8", "median", "arm", true, "anterior_interosseous"),
  m("finger_flexion_ulnar", "FDP IV–V", "C7", "C8", "C8", "ulnar", "arm", true),
  m("finger_abduction", "dorsal interossei / ADM", "C8", "T1", "T1", "ulnar", "arm", true),
  m("thumb_abduction", "abductor pollicis brevis", "C8", "T1", "T1", "median", "arm", true),
  m("thumb_extension", "extensor pollicis longus", "C7", "C8", "C7", "radial", "arm", true, "posterior_interosseous"),
  m("thumb_flexion", "flexor pollicis longus", "C7", "C8", "C8", "median", "arm", true, "anterior_interosseous"),
  m("hip_flexion", "iliopsoas", "L1", "L4", "L2", "femoral", "leg", false),
  m("hip_extension", "gluteus maximus", "L5", "S2", "S1", "inferior_gluteal", "leg", false),
  m("hip_abduction", "gluteus medius", "L4", "S1", "L5", "superior_gluteal", "leg", false),
  m("hip_adduction", "adductors", "L2", "L4", "L3", "obturator", "leg", false),
  m("knee_extension", "quadriceps", "L2", "L4", "L3", "femoral", "leg", false),
  m("knee_flexion", "hamstrings", "L5", "S2", "S1", "sciatic", "leg", false),
    // roots L4–L5; no single main root (MedBot ronda 3 LOC-RAD-041)
  m("ankle_dorsiflexion", "tibialis anterior", "L4", "L5", "-", "common_peroneal", "leg", true, "deep_peroneal"),
  m("ankle_plantarflexion", "gastrocnemius-soleus", "S1", "S2", "S1", "tibial", "leg", true),
  m("ankle_inversion", "tibialis posterior (foot plantarflexed)", "L4", "L5", "L5", "tibial", "leg", true),
  m("ankle_eversion", "peronei", "L5", "S1", "L5", "common_peroneal", "leg", true, "superficial_peroneal"),
  m("hallux_extension", "extensor hallucis longus", "L5", "S1", "L5", "common_peroneal", "leg", true, "deep_peroneal"),
];
export const MUSCLE = new Map(MUSCLES.map((x) => [x.id, x]));
export const ARM_DISTAL = MUSCLES.filter((x) => x.limb === "arm" && x.distal).map((x) => x.id);
export const LEG_DISTAL = MUSCLES.filter((x) => x.limb === "leg" && x.distal).map((x) => x.id);
export const ARM = MUSCLES.filter((x) => x.limb === "arm").map((x) => x.id);
export const LEG = MUSCLES.filter((x) => x.limb === "leg").map((x) => x.id);

/** Deep tendon reflexes: usual roots (MedBot P1). lowReliability = support only. */
export const DTR: Record<string, { roots: string[]; lowReliability?: boolean }> = {
  biceps: { roots: ["C5", "C6"] },
  brachioradialis: { roots: ["C5", "C6"] },
  triceps: { roots: ["C6", "C7", "C8"] },
  finger_flexor: { roots: ["C7", "C8", "T1"] },
  patellar: { roots: ["L2", "L3", "L4"] },
  adductor: { roots: ["L2", "L3", "L4"] },
  medial_hamstring: { roots: ["L5", "S1"], lowReliability: true },
  tibialis_posterior: { roots: ["L4", "L5"], lowReliability: true },
  achilles: { roots: ["S1", "S2"] },
};
export const ARM_DTR = ["biceps", "brachioradialis", "triceps", "finger_flexor"];
export const LEG_DTR = ["patellar", "adductor", "medial_hamstring", "tibialis_posterior", "achilles"];
