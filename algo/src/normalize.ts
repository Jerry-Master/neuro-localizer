// Stage 1: normalize the exam into addressable facts (JSON Pointer -> value),
// classify abnormal findings, normalize MRC grades and compute sensory levels.
import { signAbnormal } from "./signs-data.ts";
import { segIndex, segShift, isSegment } from "./segments.ts";
import { segs } from "./pointer.ts";

export type Side = "L" | "R";
export const SIDES: readonly Side[] = ["L", "R"];
export const opp = (s: Side): Side => (s === "L" ? "R" : "L");

export interface Fact { pointer: string; value: unknown; side: Side | null; region: "head" | "body" | "global"; }
export interface Mrc { raw: string; base: number; sub: -1 | 0 | 1; definite: boolean; }
export interface Warning { code: string; text: string; pointers?: string[]; }
export interface LevelInfo { segment: string; pointers: string[]; source: "input" | "computed"; }

export const get = (doc: unknown, pointer: string): unknown => {
  let cur: any = doc;
  for (const k of segs(pointer)) {
    if (cur === null || typeof cur !== "object" || !(k in cur)) return undefined;
    cur = cur[k];
  }
  return cur;
};

/** MRC normalization (MedBot P2 + VP): input keeps raw subgrade, engine uses base. */
export const MRC_TABLE: Record<string, { base: number; sub: -1 | 0 | 1 }> = {
  "0": { base: 0, sub: 0 }, "1": { base: 1, sub: 0 }, "2": { base: 2, sub: 0 }, "2+": { base: 2, sub: 1 },
  "3-": { base: 3, sub: -1 }, "3": { base: 3, sub: 0 }, "3+": { base: 3, sub: 1 },
  "4-": { base: 4, sub: -1 }, "4": { base: 4, sub: 0 }, "4+": { base: 4, sub: 1 },
  "5-": { base: 5, sub: -1 }, "5": { base: 5, sub: 0 },
};
/** Informal subgrades (low inter-rater agreement): normalized with a warning. */
export const INFORMAL_SUBGRADES = new Set(["2+", "3-", "3+", "5-"]);
export const mrc = (raw: unknown): Mrc | null => {
  if (typeof raw !== "string" || !(raw in MRC_TABLE)) return null;
  const { base, sub } = MRC_TABLE[raw];
  // 4+ and 5- are weak evidence of weakness only (MedBot P2).
  const definite = base <= 3 || (base === 4 && sub <= 0);
  return { raw, base, sub, definite };
};
export const isWeak = (m: Mrc | null): boolean => !!m && (m.base < 5 || m.sub === -1);
export const DTR_ORDER = ["0", "1+", "2+", "3+", "4+"];
export const dtrRank = (v: unknown): number => DTR_ORDER.indexOf(String(v));

// Leaf keys that are descriptors (never a finding by themselves).
const DESCRIPTOR_KEYS = new Set(["dysarthria_type", "dominant_hemisphere", "level_convention", "size_mm", "anisocoria_mm", "modalities"]);
const DESCRIPTOR_PREFIXES = ["/meta", "/schema_version", "/reflexes/reinforced", "/sensory/level_convention",
  "/mental_status/memory/recognition", "/mental_status/memory/material", "/mental_status/praxis/ideomotor_limbs"];
// Objects evaluated as one finding.
const COMPOUNDS: RegExp[] = [
  /^\/cranial_nerves\/II\/visual_fields$/, /^\/cranial_nerves\/eom\/nystagmus$/, /^\/mental_status\/neglect$/,
  /^\/sensory\/patterns\/[a-z_]+$/, /^\/reflexes\/plantar\/[LR]$/, /^\/reflexes\/clonus\/[a-z]+\/[LR]$/, /^\/gait\/romberg$/,
];
// Keys where "absent"/"reduced" means abnormal (graded responses).
const GRADED_KEYS = new Set(["corneal_reflex", "gag", "smell", "hearing", "taste_anterior"]);
const NORMAL_WORDS = new Set(["normal", "none", "absent", "full", "brisk", "intact", "oriented", "alert", "midline", "negative", "fluent", "limited_by_weakness"]);

const compoundAbnormal = (p: string, v: any): boolean => {
  if (p.endsWith("/visual_fields")) return v.pattern !== "full";
  if (p.endsWith("/nystagmus")) return v.present === "present";
  if (p.endsWith("/neglect")) return v.side !== "none";
  if (p.startsWith("/sensory/patterns/")) return true;
  if (p.startsWith("/reflexes/plantar/")) return v.response === "extensor";
  if (p.startsWith("/reflexes/clonus/")) return v.state === "sustained";
  if (p === "/gait/romberg") return v.result !== "negative";
  return false;
};

/** Snellen "20/40" or decimal → decimal acuity (NaN-safe: unknown → 1). */
export const acuityDecimal = (v: unknown): number => {
  if (typeof v === "number") return v;
  const m = /^(\d+)\/(\d+)$/.exec(String(v));
  return m ? Number(m[1]) / Number(m[2]) : 1;
};

const leafAbnormal = (p: string, v: unknown): boolean => {
  if (p.startsWith("/signs/")) return signAbnormal(p, v);
  const keys = p.split("/");
  const last = keys[keys.length - 1];
  const field = last === "L" || last === "R" ? keys[keys.length - 2] : last;
  if (p.startsWith("/motor/groups/") || p.startsWith("/cranial_nerves/XI/")) return isWeak(mrc(v));
  if (p.startsWith("/reflexes/deep_tendon/")) return v !== "2+";
  // Jaw jerk: minimal or absent in normal people (Blumenfeld 3e KCC 12.4, p. 520), so only brisk (3+/4+) is abnormal.
  if (p === "/reflexes/jaw_jerk") return v === "3+" || v === "4+";
  if (p.startsWith("/reflexes/superficial/")) return v !== "present";
  if (p.startsWith("/motor/ashworth/")) return v !== "0";
  if (p === "/mental_status/gcs") return Number(v) < 15;
  if (p === "/mental_status/orientation/count") return Number(v) < 4;
  if (p.startsWith("/sensory/level/") || p.startsWith("/sensory/positive/")) return true;
  if (p.startsWith("/sensory/overall/")) return v === "abnormal";
  if (p.startsWith("/cranial_nerves/VIII/rinne/")) return v === "negative";
  if (p.startsWith("/sphincters/")) return v !== "normal" && v !== "present";
  if (p.startsWith("/cranial_nerves/II/acuity_measured/")) return acuityDecimal(v) < 0.8;
  if (p.startsWith("/cranial_nerves/II/pupils/accommodation/")) return v !== "brisk";
  if (GRADED_KEYS.has(field)) return v !== "normal";
  if (typeof v === "boolean") return false;
  return !NORMAL_WORDS.has(String(v));
};

export interface Normalized {
  facts: Map<string, Fact>;
  abnormal: Fact[];
  warnings: Warning[];
  levels: Record<string, Partial<Record<Side, LevelInfo>>>;
}

export const normalize = (exam: any): Normalized => {
  const facts = new Map<string, Fact>();
  const abnormal: Fact[] = [];
  const warnings: Warning[] = [];
  const visit = (node: any, p: string): void => {
    if (DESCRIPTOR_PREFIXES.some((x) => p === x || p.startsWith(x + "/"))) return;
    const isCompound = COMPOUNDS.some((r) => r.test(p));
    if (!isCompound && node !== null && typeof node === "object" && !Array.isArray(node)) {
      for (const k of Object.keys(node)) visit(node[k], `${p}/${k}`);
      return;
    }
    const keys = p.split("/");
    if (DESCRIPTOR_KEYS.has(keys[keys.length - 1])) return;
    const last = keys[keys.length - 1];
    const side: Side | null = last === "L" || last === "R" ? last : null;
    const region = /^\/(cranial_nerves|signs\/(eye|face|cn))/.test(p) ? "head" : side ? "body" : "global";
    const fact: Fact = { pointer: p, value: node, side, region };
    facts.set(p, fact);
    const ab = isCompound ? compoundAbnormal(p, node) : leafAbnormal(p, node);
    if (ab) abnormal.push(fact);
    if ((p.startsWith("/motor/groups/") || p.startsWith("/cranial_nerves/XI/")) && INFORMAL_SUBGRADES.has(String(node))) {
      const n = mrc(node)!;
      warnings.push({ code: "MRC_SUBGRADE_NORMALIZED", text: `${node} → base ${n.base}, sub ${n.sub}`, pointers: [p] });
    }
  };
  visit(exam, "");
  return { facts, abnormal, warnings, levels: computeLevels(exam) };
};

// Sensory levels by modality and side, expressed as FIRST ABNORMAL segment.
// Input levels follow sensory.level_convention (default last_normal = ASIA): +1 segment.
// Without input level, computed from dermatome regions: rostral-most abnormal dermatome
// with every examined caudal dermatome abnormal, ≥2 abnormal and ≥1 normal rostral
// (single bands are dermatomal, not a level — MedBot DRV-SEN-001 / P5).
const MODALITIES = ["pain_temp", "light_touch", "vibration", "proprioception"];
const computeLevels = (exam: any): Normalized["levels"] => {
  const out: Normalized["levels"] = {};
  const conv = exam?.sensory?.level_convention ?? "last_normal";
  for (const mod of MODALITIES) {
    out[mod] = {};
    for (const s of SIDES) {
      const given = exam?.sensory?.level?.[mod]?.[s];
      if (typeof given === "string" && isSegment(given)) {
        out[mod][s] = { segment: conv === "last_normal" ? segShift(given, 1) : given, pointers: [`/sensory/level/${mod}/${s}`], source: "input" };
        continue;
      }
      const regions = exam?.sensory?.regions?.[mod] ?? {};
      const derm = Object.keys(regions).filter((k) => isSegment(k) && regions[k]?.[s] !== undefined)
        .sort((a, b) => segIndex(a) - segIndex(b));
      const abn = (k: string) => regions[k][s] !== "normal";
      for (let i = 0; i < derm.length; i++) {
        if (!abn(derm[i])) continue;
        const caudal = derm.slice(i);
        if (caudal.length >= 2 && caudal.every(abn) && derm.slice(0, i).some((k) => !abn(k))) {
          out[mod][s] = { segment: derm[i], pointers: caudal.map((k) => `/sensory/regions/${mod}/${k}/${s}`), source: "computed" };
        }
        break;
      }
    }
  }
  return out;
};
