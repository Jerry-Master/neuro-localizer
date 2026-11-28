// Primitive predicates used by the declarative rules (rules.ts). Each returns
// whether it holds, the input pointers it cites and optional template params.
// Thresholds follow docs/medical-review.md "01-data-contract v0 — revisión MedBot".
import { get, mrc, isWeak, dtrRank, opp, type Side, type Normalized, type Mrc } from "./normalize.ts";
import { MUSCLES, MUSCLE, ARM, LEG, ARM_DISTAL, LEG_DISTAL, DTR, ARM_DTR, LEG_DTR } from "./data/muscles.ts";
import { segIndex, segShift } from "./segments.ts";

export interface Sign { id: string; code: string; ruleId: string; bound?: Side; bodySide?: Side | "bilateral"; cites: string[]; params: Params; }
export type Params = Record<string, string | number>;
export interface Ctx { exam: any; norm: Normalized; signs: Sign[]; S?: Side; root?: string; }
export interface Res { ok: boolean; cites: string[]; params?: Params; }
const NO: Res = { ok: false, cites: [] };
const yes = (cites: string[], params?: Params): Res => ({ ok: true, cites: [...new Set(cites)], ...(params ? { params } : {}) });

const side = (ctx: Ctx, s: unknown): Side => (s === "O" ? opp(ctx.S!) : s === "L" || s === "R" ? s : ctx.S!);
const mrcAt = (ctx: Ctx, g: string, s: Side): Mrc | null => mrc(get(ctx.exam, `/motor/groups/${g}/${s}`));
const P = (g: string, s: Side) => `/motor/groups/${g}/${s}`;
const examined = (ctx: Ctx, groups: readonly string[], s: Side) => groups.filter((g) => mrcAt(ctx, g, s));
const weakList = (ctx: Ctx, groups: readonly string[], s: Side, definite = false, maxBase = 5) =>
  groups.filter((g) => { const m = mrcAt(ctx, g, s); return !!m && isWeak(m) && (!definite || m.definite) && m.base <= maxBase; });
const hasSign = (ctx: Ctx, code: string, s?: Side) => ctx.signs.some((x) => x.code === code && (!s || x.bound === s));
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const plantar = (ctx: Ctx, s: Side): string | undefined => (get(ctx.exam, `/reflexes/plantar/${s}`) as any)?.response;

/** DRV-UMN-001 (corrected): strong = extensor plantar | spasticity | sustained clonus;
 * support = DTR ≥3+ unilateral/asymmetric ≥1 grade | unilateral Hoffmann. Hyperreflexia and
 * clonus form ONE evidence group (no double counting; 4+ never implies clonus).
 * Needs pyramidal-type weakness on that side + (≥1 strong or ≥2 support). */
const umn = (ctx: Ctx, a: any): Res => {
  const s = side(ctx, a?.side), o = opp(s);
  const weak = weakList(ctx, [...ARM, ...LEG], s);
  if (!weak.length) return NO;
  const strong: string[][] = [], support: string[][] = [];
  if (plantar(ctx, s) === "extensor") strong.push([`/reflexes/plantar/${s}`]);
  const spastic = ["upper_limb", "lower_limb"].filter((l) => get(ctx.exam, `/motor/tone/${l}/${s}`) === "spastic");
  if (spastic.length) strong.push(spastic.map((l) => `/motor/tone/${l}/${s}`));
  const clonus = ["ankle", "patellar"].filter((c) => (get(ctx.exam, `/reflexes/clonus/${c}/${s}`) as any)?.state === "sustained");
  const brisk = Object.keys(DTR).filter((r) => {
    const v = dtrRank(get(ctx.exam, `/reflexes/deep_tendon/${r}/${s}`));
    const w = dtrRank(get(ctx.exam, `/reflexes/deep_tendon/${r}/${o}`));
    return v >= 3 && (w < 0 || v - w >= 1);
  });
  const hyperGroup = [...clonus.map((c) => `/reflexes/clonus/${c}/${s}`), ...brisk.map((r) => `/reflexes/deep_tendon/${r}/${s}`)];
  if (clonus.length) strong.push(hyperGroup); else if (brisk.length) support.push(hyperGroup);
  const hoff = get(ctx.exam, `/reflexes/pyramidal_signs/hoffmann/${s}`) === "present" && get(ctx.exam, `/reflexes/pyramidal_signs/hoffmann/${o}`) !== "present";
  if (hoff) support.push([`/reflexes/pyramidal_signs/hoffmann/${s}`]);
  for (const alt of ["chaddock", "oppenheim", "gordon"]) if (get(ctx.exam, `/reflexes/pyramidal_signs/${alt}/${s}`) === "present") support.push([`/reflexes/pyramidal_signs/${alt}/${s}`]);
  if (strong.length >= 1 || support.length >= 2) return yes([...strong.flat(), ...support.flat()], { n_strong: strong.length, n_support: support.length });
  return NO;
};

/** SIGN.NO_UMN_SIGNS: weakness on side, plantar examined and not extensor, no UMN pattern. */
const noUmn = (ctx: Ctx, a: any): Res => {
  const s = side(ctx, a?.side);
  const weak = weakList(ctx, [...ARM, ...LEG], s);
  const pl = plantar(ctx, s);
  if (!weak.length || !pl || pl === "extensor" || hasSign(ctx, "SIGN.UMN_PATTERN", s)) return NO;
  return yes([`/reflexes/plantar/${s}`, ...weak.map((g) => P(g, s))]);
};

/** DRV-LMN-001 (corrected): weakness + (reduced reliable DTR | atrophy | fasciculations | hypotonia). */
const lmn = (ctx: Ctx, a: any): Res => {
  const s = side(ctx, a?.side);
  if (!weakList(ctx, [...ARM, ...LEG], s).length || hasSign(ctx, "SIGN.UMN_PATTERN", s)) return NO;
  const c: string[] = [];
  for (const r of Object.keys(DTR)) if (!DTR[r].lowReliability && dtrRank(get(ctx.exam, `/reflexes/deep_tendon/${r}/${s}`)) >= 0 && dtrRank(get(ctx.exam, `/reflexes/deep_tendon/${r}/${s}`)) <= 1) c.push(`/reflexes/deep_tendon/${r}/${s}`);
  for (const k of ["atrophy", "fasciculations"]) for (const g of Object.keys(ctx.exam?.motor?.[k] ?? {})) if (ctx.exam.motor[k][g]?.[s] === "present") c.push(`/motor/${k}/${g}/${s}`);
  for (const l of ["upper_limb", "lower_limb"]) if (get(ctx.exam, `/motor/tone/${l}/${s}`) === "reduced") c.push(`/motor/tone/${l}/${s}`);
  return c.length ? yes(c) : NO;
};

/** SIGN.NO_PYRAMIDAL_SIGNS (was MOT-000): ≥1 group per limb all 5, plantar both non-extensor, no strong/support UMN. */
const noPyramidal = (ctx: Ctx): Res => {
  const c: string[] = [];
  for (const s of ["L", "R"] as Side[]) {
    for (const limb of [ARM, LEG]) {
      const ex = examined(ctx, limb, s);
      if (!ex.length || weakList(ctx, ex, s).length) return NO;
      c.push(P(ex[0], s));
    }
    const pl = plantar(ctx, s);
    if (!pl || pl === "extensor") return NO;
    if (["upper_limb", "lower_limb"].some((l) => get(ctx.exam, `/motor/tone/${l}/${s}`) === "spastic")) return NO;
    if (["ankle", "patellar"].some((k) => (get(ctx.exam, `/reflexes/clonus/${k}/${s}`) as any)?.state === "sustained")) return NO;
    c.push(`/reflexes/plantar/${s}`);
  }
  return yes(c);
};

/** DRV-MOT-002/003/005: compare mean MRC base of DISTAL arm vs DISTAL leg groups (≥1 grade). */
const hemiparesis = (ctx: Ctx, a: any): Res => {
  const s = side(ctx, a?.side);
  const ea = examined(ctx, ARM_DISTAL, s), el = examined(ctx, LEG_DISTAL, s);
  if (!ea.length || !el.length) return NO;
  const ma = mean(ea.map((g) => mrcAt(ctx, g, s)!.base)), ml = mean(el.map((g) => mrcAt(ctx, g, s)!.base));
  const wa = weakList(ctx, [...ARM], s, true), wl = weakList(ctx, [...LEG], s, true);
  let ok = false;
  if (a.mode === "arm_gt_leg") ok = wa.length > 0 && ma <= ml - 1;
  if (a.mode === "leg_gt_arm") ok = wl.length > 0 && ml <= ma - 1;
  if (a.mode === "equal") ok = wa.length > 0 && wl.length > 0 && Math.abs(ma - ml) < 1;
  if (!ok) return NO;
  const face = get(ctx.exam, `/cranial_nerves/VII/lower_face/${s}`) === "weak" && get(ctx.exam, `/cranial_nerves/VII/forehead/${s}`) !== "weak";
  const cites = [...ea.map((g) => P(g, s)), ...el.map((g) => P(g, s)), ...(face ? [`/cranial_nerves/VII/lower_face/${s}`, `/cranial_nerves/VII/forehead/${s}`].filter((p) => get(ctx.exam, p) !== undefined) : [])];
  return yes(cites, { face: face ? 1 : 0, arm_mean: Math.round(ma * 10) / 10, leg_mean: Math.round(ml * 10) / 10 });
};

/** DRV-MOT-004: weakness of one leg; both arms and the other leg examined and normal. */
const monoLeg = (ctx: Ctx, a: any): Res => {
  const s = side(ctx, a?.side), o = opp(s);
  const wl = weakList(ctx, LEG, s, true);
  const checks = [examined(ctx, ARM, s), examined(ctx, ARM, o), examined(ctx, LEG, o)];
  if (!wl.length || checks.some((x) => !x.length) || weakList(ctx, ARM, s).length || weakList(ctx, ARM, o).length || weakList(ctx, LEG, o).length) return NO;
  return yes([...wl.map((g) => P(g, s)), P(checks[0][0], s), P(checks[1][0], o), P(checks[2][0], o)]);
};

const aphasia = (ctx: Ctx): Res => {
  const t = get(ctx.exam, "/mental_status/language/aphasia_type");
  if (typeof t !== "string" || t === "none") return NO;
  const c = ["aphasia_type", "fluency", "comprehension", "repetition"].map((k) => `/mental_status/language/${k}`).filter((p) => get(ctx.exam, p) !== undefined);
  return yes(c, { type: t });
};

/** DRV-CTX-002 (corrected): deviation X (+ gaze palsy to the other side if examined). Attribution in LOC. */
const gaze = (ctx: Ctx): Res => {
  const x = get(ctx.exam, "/cranial_nerves/eom/gaze_deviation");
  if (x !== "L" && x !== "R") return NO;
  const palsy = get(ctx.exam, "/cranial_nerves/eom/horizontal_gaze_palsy");
  if (palsy !== undefined && palsy !== opp(x) && palsy !== "none") return NO;
  return yes(["/cranial_nerves/eom/gaze_deviation", ...(palsy === opp(x) ? ["/cranial_nerves/eom/horizontal_gaze_palsy"] : [])], { toward: x });
};
/** Deviation relative to the body side S: "away" from S hemiparesis or "toward" it. */
const gazeRel = (ctx: Ctx, a: any): Res => {
  const s = side(ctx, a?.side);
  const x = get(ctx.exam, "/cranial_nerves/eom/gaze_deviation");
  if (x !== "L" && x !== "R") return NO;
  return (a.rel === "toward" ? x === s : x === opp(s)) ? yes(["/cranial_nerves/eom/gaze_deviation"]) : NO;
};

const neglect = (ctx: Ctx, a: any): Res => {
  const s = side(ctx, a?.side);
  const c: string[] = [];
  if (get(ctx.exam, "/mental_status/neglect/side") === s) c.push("/mental_status/neglect");
  if (get(ctx.exam, `/sensory/extinction/${s}`) === "present") c.push(`/sensory/extinction/${s}`);
  return c.length ? yes(c) : NO;
};

/** DRV-AUT-001: partial ptosis + miosis same side; excludes complete ptosis / mydriasis / CN III palsy. */
const horner = (ctx: Ctx, a: any): Res => {
  const s = side(ctx, a?.side);
  const pt = get(ctx.exam, `/cranial_nerves/eyelids/ptosis/${s}`), sz = get(ctx.exam, `/cranial_nerves/pupils/size/${s}`);
  const cn3 = get(ctx.exam, `/cranial_nerves/eom/cn3_palsy/${s}`);
  if (pt !== "partial" || sz !== "miotic" || (cn3 && cn3 !== "none")) return NO;
  return yes([`/cranial_nerves/eyelids/ptosis/${s}`, `/cranial_nerves/pupils/size/${s}`]);
};

/** DRV-CN-010 (corrected): palate asymmetry (weak S and/or uvula toward healthy side) + ≥1 of {gag ↓ S, dysphagia, dysphonia}. */
const bulbar = (ctx: Ctx, a: any): Res => {
  const s = side(ctx, a?.side), o = opp(s);
  const pal = get(ctx.exam, `/cranial_nerves/IX_X/palate_elevation/${s}`) === "weak";
  const uv = get(ctx.exam, "/cranial_nerves/IX_X/uvula_deviation") === o;
  if (!pal && !uv) return NO;
  const extra = [`/cranial_nerves/IX_X/gag/${s}`, "/cranial_nerves/IX_X/dysphagia", "/cranial_nerves/IX_X/dysphonia"].filter((p) => {
    const v = get(ctx.exam, p); return v === "reduced" || v === "absent" && p.includes("gag") || v === "present";
  });
  if (!extra.length) return NO;
  return yes([...(pal ? [`/cranial_nerves/IX_X/palate_elevation/${s}`] : []), ...(uv ? ["/cranial_nerves/IX_X/uvula_deviation"] : []), ...extra]);
};

/** DRV-CRB-001 (corrected): ≥2 appendicular tests abnormal, strength base ≥4, proprioception not impaired. */
const ataxia = (ctx: Ctx, a: any): Res => {
  const s = side(ctx, a?.side);
  const tests: [string, string[]][] = [["finger_nose", ["dysmetria", "intention_tremor"]], ["heel_shin", ["ataxic"]], ["rapid_alternating", ["dysdiadochokinesia"]], ["rebound", ["impaired"]]];
  const hit = tests.filter(([t, v]) => v.includes(String(get(ctx.exam, `/coordination/${t}/${s}`)))).map(([t]) => `/coordination/${t}/${s}`);
  if (hit.length < 2) return NO;
  const ex = examined(ctx, [...ARM, ...LEG], s);
  if (!ex.length || ex.some((g) => mrcAt(ctx, g, s)!.base < 4)) return NO;
  const sens = ["vibration", "proprioception"].map((m) => `/sensory/overall/${m}`);
  if (sens.some((p) => get(ctx.exam, p) === "abnormal")) return NO;
  const checked = sens.filter((p) => get(ctx.exam, p) === "normal");
  return yes([...hit, P(ex[0], s), ...checked], { sensory_checked: checked.length ? 1 : 0 });
};
const midlineAtaxia = (ctx: Ctx): Res => {
  if (get(ctx.exam, "/coordination/truncal_ataxia") !== "present") return NO;
  if (ctx.signs.some((x) => x.code === "SIGN.APPENDICULAR_ATAXIA")) return NO;
  return yes(["/coordination/truncal_ataxia"]);
};

const levelOf = (ctx: Ctx, mods: string[], s: Side) => mods.map((m) => ctx.norm.levels[m]?.[s]).filter(Boolean) as { segment: string; pointers: string[] }[];
const DC = ["vibration", "proprioception"];
/** DRV-SEN-001: any sensory level (by modality and side). */
const level = (ctx: Ctx, a: any): Res => {
  const mods = a?.modalities ?? ["pain_temp", "light_touch", "vibration", "proprioception"];
  const sides: Side[] = a?.side === "any" || !a?.side ? ["L", "R"] : [side(ctx, a.side)];
  const lv = sides.flatMap((s) => levelOf(ctx, mods, s));
  if (!lv.length) return NO;
  const top = lv.map((x) => x.segment).sort((x, y) => segIndex(x) - segIndex(y))[0];
  return yes(lv.flatMap((x) => x.pointers), { level: top });
};

/** DRV-SEN-004: pain/temperature affected with vibration and proprioception normal. */
const dissocStt = (ctx: Ctx): Res => {
  const pt = get(ctx.exam, "/sensory/overall/pain_temp") === "abnormal";
  if (!pt || DC.some((m) => get(ctx.exam, `/sensory/overall/${m}`) !== "normal")) return NO;
  const extra = ["/sensory/overall/light_touch"].filter((p) => get(ctx.exam, p) !== undefined);
  return yes(["/sensory/overall/pain_temp", ...DC.map((m) => `/sensory/overall/${m}`), ...extra]);
};
/** SIGN.DISSOCIATED_POSTERIOR_COLUMN: vibration/proprioception affected with pain/temperature normal. */
const dissocDc = (ctx: Ctx): Res => {
  const dc = DC.filter((m) => get(ctx.exam, `/sensory/overall/${m}`) === "abnormal");
  if (!dc.length || get(ctx.exam, "/sensory/overall/pain_temp") !== "normal") return NO;
  return yes([...dc.map((m) => `/sensory/overall/${m}`), "/sensory/overall/pain_temp"]);
};

const facePain = (ctx: Ctx, s: Side): string[] => {
  const v = ctx.exam?.cranial_nerves?.V?.sensation?.pain_temp ?? {};
  return Object.keys(v).filter((d) => ["hypo", "anesthesia"].includes(v[d]?.[s])).map((d) => `/cranial_nerves/V/sensation/pain_temp/${d}/${s}`);
};
const bodyPain = (ctx: Ctx, s: Side): string[] => {
  const pats = ctx.exam?.sensory?.patterns ?? {};
  const out: string[] = [];
  for (const k of ["hemibody", "crossed"]) {
    const p = pats[k];
    if (p && p.side === s && p.modalities.includes("pain_temp") && !(k === "hemibody" && p.includes_face)) out.push(`/sensory/patterns/${k}`);
  }
  return out;
};
/** DRV-SEN-005 (corrected): face IPSILATERAL to lesion (side S) + body contralateral (O). */
const crossed = (ctx: Ctx, a: any): Res => {
  const s = side(ctx, a?.side);
  const f = facePain(ctx, s), b = bodyPain(ctx, opp(s));
  return f.length && b.length ? yes([...f, ...b]) : NO;
};
/** SIGN.HEMISENSORY_FACE_BODY_SAME_SIDE: face and body on the same side (above trigeminothalamic crossing). */
const sameSideHemi = (ctx: Ctx, a: any): Res => {
  const s = side(ctx, a?.side);
  const h = ctx.exam?.sensory?.patterns?.hemibody;
  if (h && h.side === s && h.includes_face) return yes(["/sensory/patterns/hemibody"]);
  const f = facePain(ctx, s), b = bodyPain(ctx, s);
  return f.length && b.length ? yes([...f, ...b]) : NO;
};
/** DRV-SEN-006: posterior-column level S + pain/temperature level O, pain level ≥1 segment below. */
const hemicord = (ctx: Ctx, a: any): Res => {
  const s = side(ctx, a?.side);
  const dc = levelOf(ctx, DC, s), st = levelOf(ctx, ["pain_temp"], opp(s));
  if (!dc.length || !st.length) return NO;
  const d = dc.map((x) => x.segment).sort((x, y) => segIndex(x) - segIndex(y))[0], t = st[0].segment;
  if (segIndex(t) < segIndex(d) + 1) return NO;
  return yes([...dc.flatMap((x) => x.pointers), ...st[0].pointers], { dc_level: d, stt_level: t });
};

/** DRV-RAD-005 (corrected): ≥2 muscles of DIFFERENT nerves with main root X, base ≤4 (≥1 definite),
 * and a neighbouring-root muscle ≥1 grade better; no UMN pattern on that side. */
const myotome = (ctx: Ctx): Res => {
  const s = ctx.S!, x = ctx.root!;
  if (hasSign(ctx, "SIGN.UMN_PATTERN", s)) return NO;
  const own = MUSCLES.filter((mm) => mm.main === x).map((mm) => mm.id);
  const weak = weakList(ctx, own, s, false, 4);
  const nerves = new Set(weak.map((g) => MUSCLE.get(g)!.nerve));
  if (weak.length < 2 || nerves.size < 2 || !weak.some((g) => mrcAt(ctx, g, s)!.definite)) return NO;
  const minWeak = Math.min(...weak.map((g) => mrcAt(ctx, g, s)!.base));
  const neigh = MUSCLES.filter((mm) => mm.main === segShift(x, -1) || mm.main === segShift(x, 1)).map((mm) => mm.id)
    .filter((g) => { const m = mrcAt(ctx, g, s); return !!m && m.base >= minWeak + 1 && !isWeak(m); });
  if (!neigh.length) return NO;
  return yes([...weak.map((g) => P(g, s)), ...neigh.map((g) => P(g, s))], { root: x, affected: weak.length, controls: neigh.length });
};
/** DRV-RAD-006: the only abnormal dermatome on side S is X (any modality; hypo/anesthesia/hyper). */
const dermatome = (ctx: Ctx): Res => {
  const s = ctx.S!, x = ctx.root!;
  const regs = ctx.exam?.sensory?.regions ?? {};
  const abn: string[] = [], ab = new Set<string>();
  for (const mod of Object.keys(regs)) for (const r of Object.keys(regs[mod])) {
    const v = regs[mod][r]?.[s];
    if (v && v !== "normal") { abn.push(`/sensory/regions/${mod}/${r}/${s}`); ab.add(r); }
  }
  if (ab.size !== 1 || !ab.has(x)) return NO;
  const ctrl: string[] = [];
  for (const mod of Object.keys(regs)) for (const r of [segShift(x, -1), segShift(x, 1)]) if (regs[mod][r]?.[s] === "normal") ctrl.push(`/sensory/regions/${mod}/${r}/${s}`);
  return yes([...abn, ...ctrl], { root: x });
};
/** DRV-RAD-007: weak muscles (base ≤4) of ≥2 named nerves sharing a common root. */
const multiNerve = (ctx: Ctx, a: any): Res => {
  const s = side(ctx, a?.side);
  if (hasSign(ctx, "SIGN.UMN_PATTERN", s)) return NO;
  const weak = weakList(ctx, [...ARM, ...LEG], s, false, 4);
  const nerves = new Set(weak.map((g) => MUSCLE.get(g)!.nerve));
  if (nerves.size < 2) return NO;
  let common = MUSCLE.get(weak[0])!.roots;
  for (const g of weak) common = common.filter((r) => MUSCLE.get(g)!.roots.includes(r));
  if (!common.length) return NO;
  return yes(weak.map((g) => P(g, s)), { roots: common.join(","), nerves: nerves.size });
};
/** Muscles with main root X: ≥1 definite weak and ≥ half of the examined ones weak (differential trigger). */
const mainRootWeak = (ctx: Ctx): Res => {
  const s = ctx.S!, x = ctx.root!;
  const own = MUSCLES.filter((mm) => mm.main === x).map((mm) => mm.id);
  const ex = examined(ctx, own, s), w = weakList(ctx, own, s), wd = weakList(ctx, own, s, true);
  return wd.length && w.length * 2 >= ex.length ? yes(w.map((g) => P(g, s))) : NO;
};
/** Muscles with main root X examined and normal (expected finding absent → soft contradiction). */
const mainRootSpared = (ctx: Ctx): Res => {
  const s = ctx.S!, x = ctx.root!;
  const sp = examined(ctx, MUSCLES.filter((mm) => mm.main === x).map((mm) => mm.id), s).filter((g) => !isWeak(mrcAt(ctx, g, s)));
  return sp.length ? yes(sp.map((g) => P(g, s))) : NO;
};
/** Reflex of root X examined and normal (soft contradiction when the root table allows it). */
const rootReflexNormal = (ctx: Ctx, a: any): Res => {
  const s = ctx.S!;
  const c = (a.reflexes as string[]).map((r) => `/reflexes/deep_tendon/${r}/${s}`).filter((p) => get(ctx.exam, p) === "2+");
  return c.length ? yes(c) : NO;
};

/** DRV-PN-010 (corrected): dorsiflexion + EHL + eversion ≤4; inversion ≥4 and ≥1 grade better than
 * dorsiflexion; plantarflexion examined normal. */
const peroneal = (ctx: Ctx, a: any): Res => {
  const s = side(ctx, a?.side);
  const [df, eh, ev, inv, pf] = ["ankle_dorsiflexion", "hallux_extension", "ankle_eversion", "ankle_inversion", "ankle_plantarflexion"].map((g) => mrcAt(ctx, g, s));
  if (!df || !eh || !ev || !inv || !pf) return NO;
  if (df.base > 4 || eh.base > 4 || ev.base > 4 || inv.base < 4 || inv.base < df.base + 1 || isWeak(pf)) return NO;
  const extra = ["hip_abduction"].filter((g) => { const m = mrcAt(ctx, g, s); return m && !isWeak(m); });
  return yes([...["ankle_dorsiflexion", "hallux_extension", "ankle_eversion", "ankle_inversion", "ankle_plantarflexion", ...extra].map((g) => P(g, s))]);
};
/** SIGN.DEEP_PERONEAL_PATTERN: dorsiflexion + EHL weak, eversion examined normal. */
const deepPeroneal = (ctx: Ctx, a: any): Res => {
  const s = side(ctx, a?.side);
  const [df, eh, ev] = ["ankle_dorsiflexion", "hallux_extension", "ankle_eversion"].map((g) => mrcAt(ctx, g, s));
  if (!df || !eh || !ev || df.base > 4 || eh.base > 4 || isWeak(ev)) return NO;
  return yes(["ankle_dorsiflexion", "hallux_extension", "ankle_eversion"].map((g) => P(g, s)));
};
/** DRV-PN-011: abnormal sensory regions on side S are all peripheral-nerve territories. */
const territoryLoss = (ctx: Ctx, a: any): Res => {
  const s = side(ctx, a?.side);
  const regs = ctx.exam?.sensory?.regions ?? {};
  const abn: string[] = [], ctrl: string[] = [];
  let derm = false;
  for (const mod of Object.keys(regs)) for (const r of Object.keys(regs[mod])) {
    const v = regs[mod][r]?.[s];
    if (!v) continue;
    if (v !== "normal") { if (r.startsWith("n.")) abn.push(`/sensory/regions/${mod}/${r}/${s}`); else derm = true; }
    else if (r.startsWith("n.")) ctrl.push(`/sensory/regions/${mod}/${r}/${s}`);
  }
  return abn.length && !derm ? yes([...abn, ...ctrl], { nerves: [...new Set(abn.map((p) => p.split("/")[4]))].map((n) => n.replace(/^n\./, "n. ").replaceAll("_", " ")).join(", ") }) : NO;
};

/** Leg examined and normal (strength all 5, plantar not extensor). */
const legNormal = (ctx: Ctx, a: any): Res => {
  const s = side(ctx, a?.side);
  const ex = examined(ctx, LEG, s);
  if (!ex.length || weakList(ctx, ex, s).length || plantar(ctx, s) === "extensor") return NO;
  return yes([...ex.map((g) => P(g, s)), ...(plantar(ctx, s) ? [`/reflexes/plantar/${s}`] : [])]);
};
/** Definite weakness in groups (≥min) on side. */
const weakIn = (ctx: Ctx, a: any): Res => {
  const s = side(ctx, a?.side);
  const groups: string[] = a.groups ?? (a.limb === "arm" ? ARM : a.limb === "leg" ? LEG : [...ARM, ...LEG]);
  const w = weakList(ctx, groups, s, a.definite ?? true);
  return w.length >= (a.min ?? 1) ? yes(w.map((g) => P(g, s))) : NO;
};
/** Flaccid limb pattern (hypotonia or areflexia) with weakness: spinal/cerebral shock. */
const flaccid = (ctx: Ctx, a: any): Res => {
  const s = side(ctx, a?.side);
  const limb = a?.limb === "arm" ? "upper_limb" : "lower_limb";
  const groups = a?.limb === "arm" ? ARM : LEG, dtrs = a?.limb === "arm" ? ARM_DTR : LEG_DTR;
  if (!weakList(ctx, groups, s, true).length) return NO;
  const c: string[] = [];
  if (get(ctx.exam, `/motor/tone/${limb}/${s}`) === "reduced") c.push(`/motor/tone/${limb}/${s}`);
  for (const r of dtrs) if (get(ctx.exam, `/reflexes/deep_tendon/${r}/${s}`) === "0") c.push(`/reflexes/deep_tendon/${r}/${s}`);
  return c.length ? yes(c) : NO;
};

export const PREDICATES: Record<string, (ctx: Ctx, args: any) => Res> = {
  umn, noUmn, lmn, noPyramidal, hemiparesis, monoLeg, aphasia, gaze, gazeRel, neglect, horner, bulbar,
  ataxia, midlineAtaxia, level, dissocStt, dissocDc, crossed, sameSideHemi, hemicord, myotome, dermatome,
  multiNerve, mainRootWeak, mainRootSpared, rootReflexNormal, peroneal, deepPeroneal, territoryLoss,
  legNormal, weakIn, flaccid,
};
