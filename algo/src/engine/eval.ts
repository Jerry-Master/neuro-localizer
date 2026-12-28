// Condition evaluation and pointer/glob matching shared by every stage of the engine.
import { opp, get, type Side, type Fact } from "../normalize.ts";
import { globMatch, globSegs, segs } from "../pointer.ts";
import { PREDICATES, type Ctx, type Params } from "../predicates.ts";
import type { Cond } from "../rules.ts";
import { segIndex, segShift } from "../segments.ts";

export interface Ev { ok: boolean; cites: string[]; signIds: string[]; params: Params; }
const FAIL: Ev = { ok: false, cites: [], signIds: [], params: {} };
export const subSide = (t: string, S?: Side): string => (S ? t.replaceAll("{S}", S).replaceAll("{O}", opp(S)) : t);
const merge = (a: Ev, b: Ev) => { a.cites.push(...b.cites); a.signIds.push(...b.signIds); Object.assign(a.params, b.params); };
export const uniq = <X>(xs: X[]): X[] => [...new Set(xs)];
export const r2 = (x: number) => Math.round(x * 100) / 100;

export const evalCond = (c: Cond, ctx: Ctx): Ev => {
  if ("all" in c) {
    const acc: Ev = { ok: true, cites: [], signIds: [], params: {} };
    for (const x of c.all) { const r = evalCond(x, ctx); if (!r.ok) return FAIL; merge(acc, r); }
    return acc;
  }
  if ("any" in c) { for (const x of c.any) { const r = evalCond(x, ctx); if (r.ok) return r; } return FAIL; }
  if ("atLeast" in c) {
    const acc: Ev = { ok: false, cites: [], signIds: [], params: {} };
    let n = 0;
    for (const x of c.of) { const r = evalCond(x, ctx); if (r.ok) { n++; merge(acc, r); } }
    return n >= c.atLeast ? { ...acc, ok: true } : FAIL;
  }
  if ("not" in c) return evalCond(c.not, ctx).ok ? FAIL : { ok: true, cites: [], signIds: [], params: {} };
  if ("val" in c) {
    const p = subSide(c.val, ctx.S);
    const v = get(ctx.exam, p);
    const allowed = c.in.map((x) => (typeof x === "string" ? subSide(x, ctx.S) : x));
    if (v === undefined || !allowed.includes(v)) return FAIL;
    const cite = ctx.norm.facts.has(p) ? p : p.split("/").slice(0, -1).join("/");
    return { ok: true, cites: [cite], signIds: [], params: {} };
  }
  if ("sign" in c) {
    const want = c.side ?? "S";
    const s = ctx.signs.find((x) => x.code === c.sign && (want === "any" || x.bound === (want === "O" ? opp(ctx.S!) : ctx.S)));
    return s ? { ok: true, cites: [...s.cites], signIds: [s.id], params: { ...s.params } } : FAIL;
  }
  const f = PREDICATES[c.fn];
  if (!f) throw new Error(`Unknown predicate ${c.fn}`);
  const r = f(ctx, c.args ?? {});
  return r.ok ? { ok: true, cites: r.cites, signIds: [], params: r.params ?? {} } : FAIL;
};

/** A whole-system glob (`/motor/**`, `/sensory/**`, `/**`): it says «this lesion can coexist with any such finding», not «it produces it». The multifocal gate
 *  (PR #27, ALG-B-09) only counts what a rule explains through a narrower glob as covered by the best single lesion. */
export const BROAD_GLOB = /^(\/(motor|reflexes|sensory|coordination|gait))?\/\*\*$/;
export const matches = (globs: string[], p: string) => { const seg = segs(p); return globs.some((g) => globMatch(globSegs(g), seg)); };
/** ALG-B-08: «/pointer#R» explains a compound finding (e.g. the hemibody pattern) only when its own `side` is that one. */
const sideAgrees = (g: string, value: unknown) => {
  const s = g.split("#")[1]; if (!s) return true;
  // the value itself is a side (rapd), or carries it: a pattern (`side`), a visual field (`eye`, or `hemifield` when homonymous)
  if (typeof value === "string") return value === s || value === "both" || value === "bilateral";
  const v = value as any, k = v?.side ?? v?.eye ?? v?.hemifield;
  return k === undefined || k === s || k === "both" || k === "bilateral";
};
/** `never` globs: «#R» needs that side and no other («bilateral» is not excluded: half of it is this lesion's). */
export const neverBy = (globs: string[], f: Fact) => globs.some((g) => {
  const s = g.split("#")[1], v = f.value as any;
  const only = g.split("=")[1]; // «…=a|b»: only when the value (or its `pattern`) is one of these
  if (only) return matches([g.split("=")[0]], f.pointer) && only.split("|").includes(typeof v === "string" ? v : v?.pattern);
  return matches([g], f.pointer) && (!s || (typeof v === "string" ? v : v?.side ?? v?.eye ?? v?.hemifield) === s);
});
/** Lesions beyond the anterior horn (and the conus) lower a tendon reflex, they never leave it at 4+. A 3+ is only left unexplained: it can be normal. */
const LMN_LEVELS = new Set(["root", "plexus", "peripheral_nerve", "nmj", "muscle"]);
export const briskFor = (tpl: { level: string; sublevel?: string }, f: Fact) => (LMN_LEVELS.has(tpl.level) || tpl.sublevel === "conus")
  && f.pointer.startsWith("/reflexes/deep_tendon/") && (f.value === "3+" || f.value === "4+");
export const explainedBy = (globs: string[], f: Fact) => globs.some((g) => sideAgrees(g, f.value) && matches([g], f.pointer));

/** Cord span from sensory levels (first-abnormal segments). STT level → lesion 1–2 segments
 * rostral; posterior-column level → lesion at or rostral; intersection when both (±1). */
export const cordSpan = (ctx: Ctx, dcSides: Side[], sttSides: Side[]): { from: string; to: string; sens: string } | null => {
  const pick = (mods: string[], sides: Side[]) => sides.flatMap((s) => mods.map((m) => ctx.norm.levels[m]?.[s]?.segment)).filter(Boolean)
    .sort((a, b) => segIndex(a!) - segIndex(b!))[0];
  const dc = pick(["vibration", "proprioception"], dcSides), stt = pick(["pain_temp"], sttSides);
  if (stt && dc) {
    const lo = segShift(stt, -2), hi = segIndex(segShift(stt, -1)) < segIndex(dc) ? segShift(stt, -1) : dc;
    return segIndex(lo) <= segIndex(hi) ? { from: lo, to: hi, sens: stt } : { from: dc, to: dc, sens: dc };
  }
  // `sens` (MedBot PR #8 S01b): the sensory level itself — the lesion is at that segment or rostral to it.
  if (stt) return { from: segShift(stt, -2), to: segShift(stt, -1), sens: stt };
  if (dc) return { from: dc, to: dc, sens: dc };
  const lt = pick(["light_touch"], ["L", "R"]);
  return lt ? { from: segShift(lt, -1), to: lt, sens: lt } : null;
};

/** Height-open cord span (NeuroQA Brown-Séquard): no sensory level, but legs affected and BOTH arms examined normal and
 *  free of sensory change → somewhere T1–T12 (above the conus, below the cervical enlargement). Never claims a segment. */
const F = (n: string, args: any): Cond => ({ fn: n, args } as Cond);
export const openCordSpan = (ctx: Ctx): { from: string; to: string; sens: string } | null => {
  const armsOk = evalCond({ all: [{ not: F("weakIn", { side: "L", limb: "arm", definite: false }) }, { not: F("weakIn", { side: "R", limb: "arm", definite: false }) },
    { not: F("sensIs", { side: "L", regions: ["C5", "C6", "C7", "C8", "T1"], is: "abnormal" }) }, { not: F("sensIs", { side: "R", regions: ["C5", "C6", "C7", "C8", "T1"], is: "abnormal" }) }] }, ctx).ok;
  const legs = evalCond({ any: [F("weakIn", { side: "L", limb: "leg", definite: false }), F("weakIn", { side: "R", limb: "leg", definite: false }), F("sensIs", { side: "L", regions: ["L2", "L3", "L4", "L5", "S1"], is: "abnormal" }), F("sensIs", { side: "R", regions: ["L2", "L3", "L4", "L5", "S1"], is: "abnormal" })] }, ctx).ok;
  return armsOk && legs ? { from: "T1", to: "T12", sens: "T12" } : null;
};
