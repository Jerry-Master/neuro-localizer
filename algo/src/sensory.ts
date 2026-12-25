// Sensory findings by BODY TERRITORY (ALG-F-14, ALG-R-04). The same deficit can be written in several places of the exam: a neutral body
// area (/sensory/areas), a dermatome or nerve map (/sensory/regions), the face (/cranial_nerves/V/sensation) or a hemibody pattern.
// This module is the only one that knows the equivalence, so a rule asks «hand, right» and not «which form box».
import type { Side } from "./normalize.ts";

/** Neutral body areas of the exam schema: they say WHERE, never which root or nerve. */
export const AREAS = ["face", "perioral", "shoulder", "arm", "forearm", "hand", "fingers", "chest", "abdomen", "thigh", "leg", "foot", "perineum"] as const;
export type Area = (typeof AREAS)[number];
/** Coarse territories used by the central rules (homunculus zones + trunk + sacral). */
export type Zone = "face" | "arm" | "hand" | "trunk" | "leg" | "sacral";
const AREA_ZONE: Record<Area, Zone> = { face: "face", perioral: "face", shoulder: "arm", arm: "arm", forearm: "arm", hand: "hand", fingers: "hand", chest: "trunk", abdomen: "trunk", thigh: "leg", leg: "leg", foot: "leg", perineum: "sacral" };
const NERVE_ZONE: [RegExp, Zone][] = [[/^n\.(median|ulnar|radial_superficial|ulnar_dorsal|median_palmar)/, "hand"], [/^n\.(axillary|musculocutaneous|radial|medial_(ante)?brachial|intercosto)/, "arm"], [/^n\./, "leg"]];
const zoneOfRegion = (r: string): Zone | null => {
  if (r.startsWith("n.")) return NERVE_ZONE.find(([re]) => re.test(r))![1];
  const n = Number(r.slice(1));
  if (r[0] === "C") return n <= 3 ? null : n <= 5 ? "arm" : "hand";
  if (r === "T1") return "arm";
  if (r[0] === "T") return "trunk";
  if (r[0] === "L" || (r[0] === "S" && n <= 2)) return "leg";
  return "sacral";
};
/** Body areas a root / nerve lesion can cover: a deficit recorded by area is explained by them too. Overlap is real, so lists are generous. */
export const ROOT_AREAS: Record<string, Area[]> = { C5: ["shoulder", "arm"], C6: ["forearm", "hand", "fingers"], C7: ["hand", "fingers"], C8: ["forearm", "hand", "fingers"], T1: ["arm", "forearm"], L3: ["thigh"],
  L4: ["thigh", "leg"], L5: ["leg", "foot"], S1: ["leg", "foot"] };
export const NERVE_AREAS: Record<string, Area[]> = { "n.median": ["hand", "fingers"], "n.ulnar": ["hand", "fingers"], "n.radial_superficial": ["hand", "forearm"], "n.axillary": ["shoulder"],
  "n.superficial_peroneal": ["leg", "foot"], "n.deep_peroneal": ["foot"], "n.tibial_plantar": ["foot"], "n.sural": ["leg", "foot"], "n.femoral_saphenous": ["thigh", "leg"], "n.lateral_femoral_cutaneous": ["thigh"] };
export const areaGlobs = (areas: readonly Area[] | undefined): string[] => (areas ?? []).map((a) => `/sensory/areas/*/${a}/{S}`);

export interface ZoneState { abn: string[]; nor: string[]; mods: Set<string> }
const ALL_MODS = ["pain_temp", "light_touch", "vibration", "proprioception"];
/** Abnormal and normal facts of every zone on one side. `mods` = modalities impaired there. */
export const zonesOf = (exam: any, s: Side): Record<Zone, ZoneState> => {
  const out = {} as Record<Zone, ZoneState>;
  for (const z of ["face", "arm", "hand", "trunk", "leg", "sacral"] as Zone[]) out[z] = { abn: [], nor: [], mods: new Set() };
  const put = (z: Zone | null, mod: string, v: unknown, ptr: string) => {
    if (!z || v === undefined) return;
    if (v === "normal") out[z].nor.push(ptr); else { out[z].abn.push(ptr); out[z].mods.add(mod); }
  };
  const S = exam?.sensory ?? {};
  for (const [mod, xs] of Object.entries<any>(S.areas ?? {})) for (const a of Object.keys(xs)) put(AREA_ZONE[a as Area] ?? null, mod, xs[a]?.[s], `/sensory/areas/${mod}/${a}/${s}`);
  for (const [mod, xs] of Object.entries<any>(S.regions ?? {})) for (const r of Object.keys(xs)) put(zoneOfRegion(r), mod, xs[r]?.[s], `/sensory/regions/${mod}/${r}/${s}`);
  for (const [mod, xs] of Object.entries<any>(exam?.cranial_nerves?.V?.sensation ?? {})) for (const d of Object.keys(xs)) put("face", mod, xs[d]?.[s], `/cranial_nerves/V/sensation/${mod}/${d}/${s}`);
  // «crossed»: `side` is the body side; the face is affected on the other one.
  const cr = S.patterns?.crossed;
  if (cr && cr.side !== s && (cr.side === "L" || cr.side === "R")) { out.face.abn.push("/sensory/patterns/crossed"); for (const m of cr.modalities ?? ALL_MODS) out.face.mods.add(m); }
  for (const k of ["hemibody", "crossed"]) {
    const p = S.patterns?.[k];
    if (!p || p.side !== s) continue;
    for (const z of ["arm", "hand", "trunk", "leg", ...(k === "hemibody" && p.includes_face ? ["face"] : [])] as Zone[]) { out[z].abn.push(`/sensory/patterns/${k}`); for (const m of p.modalities ?? ALL_MODS) out[z].mods.add(m); }
  }
  return out;
};
/** Suggestions ask for the dermatome or the nerve, which tell more than the body area. */
export const isArea = (p: string) => p.startsWith("/sensory/areas/");
