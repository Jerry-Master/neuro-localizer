// Radiculopathy root table (prior = log-odds frequency weight, MedBot recheck RNK-PARS-001: root +1.5 ⚑) (one LOC rule per root is generated from this data).
export interface RootDef {
  root: string; locRule: string; plexus: "brachial" | "lumbosacral";
  reflexes: string[]; reflexContradicts: boolean; overlapTerritories: string[];
  gait: string[]; prior: number;
}
export const RADIC_ROOTS: readonly RootDef[] = [
  { root: "C5", locRule: "LOC-RAD-015", plexus: "brachial", reflexes: ["biceps"], reflexContradicts: true, overlapTerritories: ["n.axillary"], gait: [], prior: 1.5 },
  { root: "C6", locRule: "LOC-RAD-016", plexus: "brachial", reflexes: ["brachioradialis", "biceps"], reflexContradicts: true, overlapTerritories: ["n.radial_superficial", "n.musculocutaneous", "n.median"], gait: [], prior: 1.5 },
  { root: "C7", locRule: "LOC-RAD-017", plexus: "brachial", reflexes: ["triceps"], reflexContradicts: true, overlapTerritories: ["n.median"], gait: [], prior: 1.5 },
  { root: "C8", locRule: "LOC-RAD-018", plexus: "brachial", reflexes: ["finger_flexor"], reflexContradicts: true, overlapTerritories: ["n.ulnar", "n.medial_antebrachial_cutaneous"], gait: [], prior: 1.5 },
  { root: "L4", locRule: "LOC-RAD-041", plexus: "lumbosacral", reflexes: ["patellar"], reflexContradicts: true, overlapTerritories: ["n.femoral_saphenous"], gait: ["heel_walk", "pattern"], prior: 1.5 },
  // MedBot (LOC-RAD-051): medial hamstring is low-reliability support only, never a contradiction.
  { root: "L5", locRule: "LOC-RAD-051", plexus: "lumbosacral", reflexes: ["medial_hamstring"], reflexContradicts: false, overlapTerritories: ["n.superficial_peroneal", "n.deep_peroneal"], gait: ["heel_walk", "pattern"], prior: 1.5 },
  { root: "S1", locRule: "LOC-RAD-061", plexus: "lumbosacral", reflexes: ["achilles"], reflexContradicts: true, overlapTerritories: ["n.sural", "n.tibial_plantar"], gait: ["toe_walk"], prior: 1.5 },
];
