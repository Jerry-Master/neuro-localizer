// Combinatorial battery generator (0.2.2): every 1-sign exam from the exam schema's closed lists and a broad set of
// 2-sign combos. A "sign" = one abnormal leaf (or compound) value; normal values are filtered with the engine's normalizer.
import { normalize } from "../src/normalize.ts";
import { load } from "./helpers.ts";

const S = load("schema/exam.schema.json");
const D = S.$defs;
const res = (n: any): any => { while (n?.$ref) n = D[n.$ref.split("/").pop()]; return n; };
const keysOf = (pn: any): string[] => {
  const n = res(pn);
  if (n?.enum?.includes("perioral")) return ["face", "hand", "foot", "perineum"]; // body areas: one per zone keeps the pair battery small
  if (n?.enum) return n.enum;
  if (n?.anyOf) return n.anyOf.flatMap(keysOf);
  if (n?.pattern?.includes("C[2-8]")) return ["C2", "C5", "C6", "C7", "C8", "T1", "T6", "T10", "L1", "L3", "L4", "L5", "S1", "S3", "S5"];
  return [];
};
export interface Sign { ptr: string; value: unknown; family: string }
const COMPOUND: Record<string, unknown[]> = {
  "/cranial_nerves/II/visual_fields": [
    ...["homonymous_hemianopia", "homonymous_superior_quadrantanopia", "homonymous_inferior_quadrantanopia"].flatMap((p) => ["L", "R"].map((h) => ({ pattern: p, hemifield: h }))),
    { pattern: "homonymous_hemianopia", hemifield: "R", macular_sparing: true },
    { pattern: "bitemporal_hemianopia" }, { pattern: "binasal_hemianopia" }, { pattern: "constricted" },
    ...["monocular_loss", "central_scotoma", "altitudinal_superior", "altitudinal_inferior"].flatMap((p) => ["L", "R", "bilateral"].map((e) => ({ pattern: p, eye: e })))],
  "/cranial_nerves/eom/nystagmus": ["horizontal", "horizontal_torsional", "vertical_upbeat", "vertical_downbeat", "torsional", "gaze_evoked"].map((t) => ({ present: "present", type: t })),
  "/mental_status/neglect": [{ side: "L" }, { side: "R" }],
  "/gait/romberg": [{ result: "positive" }, { result: "unable_to_stand" }],
};
for (const s of ["L", "R"]) {
  COMPOUND[`/reflexes/plantar/${s}`] = [{ response: "extensor" }];
  for (const c of ["ankle", "patellar"]) COMPOUND[`/reflexes/clonus/${c}/${s}`] = [{ state: "sustained" }];
}
for (const p of ["hemibody", "stocking", "stocking_glove", "saddle", "suspended", "crossed"])
  COMPOUND[`/sensory/patterns/${p}`] = ["L", "R", "bilateral"].map((side) => ({ side, modalities: ["pain_temp"], value: "hypo" }));
const NUMERIC: Record<string, unknown[]> = { "/mental_status/gcs": [3, 8, 14], "/mental_status/orientation/count": [0, 2, 3], "/signs/cognition/mmse": [12], "/signs/cognition/moca": [15] };

/** All leaf pointers with candidate values, from the schema. */
export const leaves = (): { ptr: string; values: unknown[] }[] => {
  const out: { ptr: string; values: unknown[] }[] = [];
  const walk = (node: any, p: string, depth: number) => {
    const n = res(node);
    if (!n || depth > 10 || p.startsWith("/meta") || p === "/schema_version") return;
    if (COMPOUND[p]) { out.push({ ptr: p, values: COMPOUND[p] }); return; }
    if (n.enum) { out.push({ ptr: p, values: n.enum }); return; }
    if (NUMERIC[p]) { out.push({ ptr: p, values: NUMERIC[p] }); return; }
    if (p.includes("/acuity_measured/")) { out.push({ ptr: p, values: ["20/200", 0.1] }); return; }
    if (n.properties) for (const [k, v] of Object.entries(n.properties)) walk(v, `${p}/${k}`, depth + 1);
    if (n.propertyNames && n.additionalProperties && typeof n.additionalProperties === "object")
      for (const k of keysOf(n.propertyNames)) walk(n.additionalProperties, `${p}/${k}`, depth + 1);
  };
  walk(S, "", 0);
  return out;
};
const set = (o: any, ptr: string, v: unknown) => {
  const ks = ptr.split("/").slice(1); let c = o;
  for (const k of ks.slice(0, -1)) c = c[k] ??= {};
  c[ks[ks.length - 1]] = v;
};
export const meta = (id: string) => ({ exam_id: id, locale: "es", input_methods: ["form"], confirmed_by_user: true, provenance: { "/motor": "form" } });
export const exam = (id: string, signs: Sign[]) => {
  const e: any = { schema_version: S.properties.schema_version.const, meta: meta(id) };
  for (const s of signs) set(e, s.ptr, s.value);
  if (signs.some((s) => s.ptr.startsWith("/sensory/level/"))) e.sensory.level_convention = "last_normal";
  return e;
};
/** Every single abnormal sign (normal values dropped by the engine's own classifier). */
export const oneSigns = (): Sign[] => {
  const out: Sign[] = [];
  for (const { ptr, values } of leaves()) for (const v of values) {
    const e = exam("x", [{ ptr, value: v, family: "" }]);
    if (normalize(e).abnormal.length) out.push({ ptr, value: v, family: ptr.split("/")[1] });
  }
  return out;
};
/** Local speed-up: NEUROLOC_SHARD="i/n" (1-based) keeps every n-th exam, so n processes cover the whole battery. Unset (npm test, CI) = everything. */
const [SHARD, SHARDS] = ((globalThis as any).process?.env?.NEUROLOC_SHARD ?? "1/1").split("/").map(Number);
export const sharded = <T>(xs: T[]): T[] => (SHARDS > 1 ? xs.filter((_, i) => i % SHARDS === SHARD - 1) : xs);
export const shardCount = SHARDS;
/** Deterministic PRNG (mulberry32). */
export const rng = (seed: number) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** 2-sign combos: all cross-family pairs of a representative subset (first abnormal value per leaf, one per family-leaf)
 * + a seeded sample of random pairs over all signs. Pairs on the same pointer are skipped. */
export const twoSigns = (signs: Sign[], sample = 4000, seed = 22): Sign[][] => {
  const rep = new Map<string, Sign>();
  for (const s of signs) if (!rep.has(s.ptr)) rep.set(s.ptr, s);
  const reps = [...rep.values()].filter((_, i) => i % 3 === 0);
  const out: Sign[][] = [];
  for (let i = 0; i < reps.length; i++) for (let j = i + 1; j < reps.length; j++) if (reps[i].family !== reps[j].family) out.push([reps[i], reps[j]]);
  const r = rng(seed);
  for (let k = 0; k < sample; k++) {
    const a = signs[Math.floor(r() * signs.length)], b = signs[Math.floor(r() * signs.length)];
    if (a.ptr !== b.ptr && !a.ptr.startsWith(b.ptr + "/") && !b.ptr.startsWith(a.ptr + "/")) out.push([a, b]);
  }
  return out;
};
