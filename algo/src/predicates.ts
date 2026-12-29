// Primitive predicates used by the declarative rules (rules.ts). Each returns
// whether it holds, the input pointers it cites and optional template params.
// Thresholds follow docs/medical-review.md "01-data-contract v0 — revisión MedBot".
import { get, mrc, isWeak, dtrRank, opp, type Side, type Normalized, type Mrc } from "./normalize.ts";
import { globMatch, segs } from "./pointer.ts";
import { MUSCLES, MUSCLE, ARM, LEG, ARM_DISTAL, LEG_DISTAL, DTR, ARM_DTR, LEG_DTR } from "./data/muscles.ts";
import { segIndex, segShift } from "./segments.ts";
import { zonesOf, type Zone } from "./sensory.ts";

export interface Sign { id: string; code: string; ruleId: string; bound?: Side; bodySide?: Side | "bilateral"; cites: string[]; params: Params; }
export type Params = Record<string, string | number | boolean>;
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
/** Distinct named nerves; sciatic is dropped when tibial/common_peroneal (its branches) are present. */
export const nerveSet = (groups: string[]): Set<string> => {
  const n = new Set(groups.map((g) => MUSCLE.get(g)!.nerve));
  if (n.has("sciatic") && (n.has("tibial") || n.has("common_peroneal"))) n.delete("sciatic");
  return n;
};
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
  const definiteWeak = weakList(ctx, [...ARM, ...LEG], s, true).length > 0;
  const strong: string[][] = [], support: string[][] = [];
  if (plantar(ctx, s) === "extensor") strong.push([`/reflexes/plantar/${s}`]);
  const spastic = ["upper_limb", "lower_limb"].filter((l) => get(ctx.exam, `/motor/tone/${l}/${s}`) === "spastic");
  if (spastic.length) strong.push(spastic.map((l) => `/motor/tone/${l}/${s}`));
  const clonus = ["ankle", "patellar"].filter((c) => (get(ctx.exam, `/reflexes/clonus/${c}/${s}`) as any)?.state === "sustained");
  const brisk = Object.keys(DTR).filter((r) => {
    const v = dtrRank(get(ctx.exam, `/reflexes/deep_tendon/${r}/${s}`));
    const w = dtrRank(get(ctx.exam, `/reflexes/deep_tendon/${r}/${o}`));
    // MedBot recheck: contralateral must be examined and ≥1 grade lower, or 4+.
    return v >= 3 && ((w >= 0 && v - w >= 1) || v >= 4);
  });
  const hyperGroup = [...clonus.map((c) => `/reflexes/clonus/${c}/${s}`), ...brisk.map((r) => `/reflexes/deep_tendon/${r}/${s}`)];
  if (clonus.length) strong.push(hyperGroup); else if (brisk.length) support.push(hyperGroup);
  const hoff = get(ctx.exam, `/reflexes/pyramidal_signs/hoffmann/${s}`) === "present" && get(ctx.exam, `/reflexes/pyramidal_signs/hoffmann/${o}`) !== "present";
  if (hoff) support.push([`/reflexes/pyramidal_signs/hoffmann/${s}`]);
  for (const alt of ["chaddock", "oppenheim", "gordon"]) if (get(ctx.exam, `/reflexes/pyramidal_signs/${alt}/${s}`) === "present") support.push([`/reflexes/pyramidal_signs/${alt}/${s}`]);
  if (!definiteWeak && !strong.length) return NO; // 4+/5- alone needs a strong sign (MedBot recheck)
  if (strong.length >= 1 || support.length >= 2) return yes([...strong.flat(), ...support.flat()], { n_strong: strong.length, n_support: support.length });
  return NO;
};

/** 0.9.2 (MedBot 0.9.1): ANY pyramidal sign on either side, with or without paresis: extensor plantar, spasticity, sustained clonus, Hoffmann,
 * Chaddock/Oppenheim/Gordon, or DTR ≥ 3+ asymmetric (≥1 grade above the other side, or 4+). */
const anyPyramidal = (ctx: Ctx): Res => {
  const c: string[] = [];
  for (const s of ["L", "R"] as Side[]) {
    const o = opp(s);
    if (plantar(ctx, s) === "extensor") c.push(`/reflexes/plantar/${s}`);
    for (const l of ["upper_limb", "lower_limb"]) if (get(ctx.exam, `/motor/tone/${l}/${s}`) === "spastic") c.push(`/motor/tone/${l}/${s}`);
    for (const k of ["ankle", "patellar"]) if ((get(ctx.exam, `/reflexes/clonus/${k}/${s}`) as any)?.state === "sustained") c.push(`/reflexes/clonus/${k}/${s}`);
    if (get(ctx.exam, `/reflexes/pyramidal_signs/hoffmann/${s}`) === "present") c.push(`/reflexes/pyramidal_signs/hoffmann/${s}`);
    for (const alt of ["chaddock", "oppenheim", "gordon"]) if (get(ctx.exam, `/reflexes/pyramidal_signs/${alt}/${s}`) === "present") c.push(`/reflexes/pyramidal_signs/${alt}/${s}`);
    for (const r of Object.keys(DTR)) { const v = dtrRank(get(ctx.exam, `/reflexes/deep_tendon/${r}/${s}`)), w = dtrRank(get(ctx.exam, `/reflexes/deep_tendon/${r}/${o}`)); if (v >= 3 && ((w >= 0 && v - w >= 1) || v >= 4)) c.push(`/reflexes/deep_tendon/${r}/${s}`); }
  }
  return c.length ? yes(c) : NO;
};

/** SIGN.NO_UMN_SIGNS: weakness on side, plantar examined and not extensor, no UMN pattern. */
const noUmn = (ctx: Ctx, a: any): Res => {
  const s = side(ctx, a?.side);
  const weak = weakList(ctx, [...ARM, ...LEG], s, true);
  const pl = plantar(ctx, s);
  if (!weak.length || pl !== "flexor" || hasSign(ctx, "SIGN.UMN_PATTERN", s)) return NO;
  return yes([`/reflexes/plantar/${s}`, ...weak.map((g) => P(g, s))]);
};

/** DRV-LMN-001 (MedBot ronda 3): DEFINITE weakness + (reliable DTR 0, or ≥1 grade below the examined contralateral
 * (1+ only without contralateral), or atrophy/fasciculations). Hypotonia only supports (cited, never sufficient). */
const lmn = (ctx: Ctx, a: any): Res => {
  const s = side(ctx, a?.side), o = opp(s);
  if (!weakList(ctx, [...ARM, ...LEG], s, true).length || hasSign(ctx, "SIGN.UMN_PATTERN", s)) return NO;
  const c: string[] = [];
  const limbs = [...(weakList(ctx, ARM, s).length ? ARM_DTR : []), ...(weakList(ctx, LEG, s).length ? LEG_DTR : [])];
  for (const r of limbs) {
    if (DTR[r].lowReliability) continue;
    const v = dtrRank(get(ctx.exam, `/reflexes/deep_tendon/${r}/${s}`)), w = dtrRank(get(ctx.exam, `/reflexes/deep_tendon/${r}/${o}`));
    if (v === 0 || (v >= 0 && (w >= 0 ? w - v >= 1 : v <= 1))) c.push(`/reflexes/deep_tendon/${r}/${s}`);
  }
  for (const k of ["atrophy", "fasciculations"]) for (const g of Object.keys(ctx.exam?.motor?.[k] ?? {})) if (ctx.exam.motor[k][g]?.[s] === "present") c.push(`/motor/${k}/${g}/${s}`);
  if (!c.length) return NO;
  for (const l of ["upper_limb", "lower_limb"]) if (get(ctx.exam, `/motor/tone/${l}/${s}`) === "reduced") c.push(`/motor/tone/${l}/${s}`);
  return yes(c);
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
    if (plantar(ctx, s) !== "flexor") return NO; // MedBot recheck: absence needs flexor plantars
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
  // MedBot recheck: a hemiparesis needs both limbs (or lower face / UMN pattern); otherwise it is a monoparesis.
  const legAny = weakList(ctx, [...LEG], s).length > 0;
  const lowerFace = get(ctx.exam, `/cranial_nerves/VII/lower_face/${s}`) === "weak";
  if (a.mode === "arm_gt_leg") ok = wa.length > 0 && ma <= ml - 1 && (legAny || lowerFace || hasSign(ctx, "SIGN.UMN_PATTERN", s));
  if (a.mode === "leg_gt_arm") ok = wl.length > 0 && wa.length > 0 && ml <= ma - 1;
  if (a.mode === "equal") ok = wa.length > 0 && wl.length > 0 && Math.abs(ma - ml) < 1;
  if (!ok) return NO;
  const face = get(ctx.exam, `/cranial_nerves/VII/lower_face/${s}`) === "weak" && get(ctx.exam, `/cranial_nerves/VII/forehead/${s}`) !== "weak";
  const cites = [...ea.map((g) => P(g, s)), ...el.map((g) => P(g, s)), ...(face ? [`/cranial_nerves/VII/lower_face/${s}`, `/cranial_nerves/VII/forehead/${s}`].filter((p) => get(ctx.exam, p) !== undefined) : [])];
  return yes(cites, { face, arm_mean: Math.round(ma * 10) / 10, leg_mean: Math.round(ml * 10) / 10 });
};

/** DRV-MOT-004: weakness of one leg; both arms and the other leg examined and normal. */
const monoLeg = (ctx: Ctx, a: any): Res => {
  const s = side(ctx, a?.side), o = opp(s);
  const wl = weakList(ctx, LEG, s, true);
  const checks = [examined(ctx, ARM, s), examined(ctx, ARM, o), examined(ctx, LEG, o)];
  if (!wl.length || checks.some((x) => !x.length) || weakList(ctx, ARM, s).length || weakList(ctx, ARM, o).length || weakList(ctx, LEG, o).length) return NO;
  return yes([...wl.map((g) => P(g, s)), P(checks[0][0], s), P(checks[1][0], o), P(checks[2][0], o)]);
};

/** DRV-MOT-006 (0.9.2): weakness of ONE arm and no weakness in the other arm or either leg (limbs not examined are not counted). */
const monoArm = (ctx: Ctx, a: any): Res => {
  const s = side(ctx, a?.side), o = opp(s);
  const wa = weakList(ctx, ARM.filter((g) => g !== "scapular_protraction"), s); // serratus alone (long thoracic) is not an arm monoparesis
  if (!wa.length || weakList(ctx, ARM, o).length || weakList(ctx, LEG, s).length || weakList(ctx, LEG, o).length) return NO;
  return yes(wa.map((g) => P(g, s)));
};

const APHASIA_TYPES = new Set(["broca", "wernicke", "global", "conduction", "transcortical_motor", "transcortical_sensory", "mixed_transcortical", "anomic", "unclassified"]);
const aphasia = (ctx: Ctx): Res => {
  const t = get(ctx.exam, "/mental_status/language/aphasia_type");
  if (typeof t !== "string" || t === "none") return NO;
  const c = ["aphasia_type", "fluency", "comprehension", "repetition"].map((k) => `/mental_status/language/${k}`).filter((p) => get(ctx.exam, p) !== undefined);
  return yes(c, { type: APHASIA_TYPES.has(t) ? t : "unclassified" });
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
  // MedBot recheck: the second finding is dysphagia/dysphonia, or weak palate AND deviated uvula; gag is support only.
  const extra = ["/cranial_nerves/IX_X/dysphagia", "/cranial_nerves/IX_X/dysphonia"].filter((p) => get(ctx.exam, p) === "present");
  if (!extra.length && !(pal && uv)) return NO;
  const gag = [`/cranial_nerves/IX_X/gag/${s}`].filter((p) => ["reduced", "absent"].includes(String(get(ctx.exam, p))));
  return yes([...(pal ? [`/cranial_nerves/IX_X/palate_elevation/${s}`] : []), ...(uv ? ["/cranial_nerves/IX_X/uvula_deviation"] : []), ...extra, ...gag]);
};

/** DRV-CRB-001 (corrected): ≥2 appendicular tests abnormal, strength base ≥4, proprioception not impaired. */
const ataxia = (ctx: Ctx, a: any): Res => {
  const s = side(ctx, a?.side);
  const tests: [string, string[]][] = [["finger_nose", ["dysmetria", "intention_tremor"]], ["heel_shin", ["ataxic"]], ["rapid_alternating", ["dysdiadochokinesia"]], ["rebound", ["impaired"]]];
  const hit = tests.filter(([t, v]) => v.includes(String(get(ctx.exam, `/coordination/${t}/${s}`)))).map(([t]) => `/coordination/${t}/${s}`);
  if (hit.length < 2) return NO;
  const ex = examined(ctx, [...ARM, ...LEG], s);
  // 0.7.0 MedBot batch-03 (B18 «min», pending): strength NOT examined no longer blocks the sign (unexamined ≠ weak); only
  // examined weakness < 4 does (mild 4/5 paresis is allowed: ataxic hemiparesis).
  if (ex.some((g) => mrcAt(ctx, g, s)!.base < 4)) return NO;
  const sens = ["vibration", "proprioception"].map((m) => `/sensory/overall/${m}`);
  if (sens.some((p) => get(ctx.exam, p) === "abnormal")) return NO;
  const checked = sens.filter((p) => get(ctx.exam, p) === "normal");
  return yes([...hit, ...(ex.length ? [P(ex[0], s)] : []), ...checked], { sensory_checked: checked.length ? 1 : 0 });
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
  // 0.7.0: optional `above` (segment) keeps only levels strictly rostral to it (e.g. above L1 = cord, not cauda equina)
  const lv = sides.flatMap((s) => levelOf(ctx, mods, s)).filter((x) => !a?.above || segIndex(x.segment) < segIndex(a.above));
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

/** Hemibody pattern of vibration / position only, face not included, on side S: posterior column or medial lemniscus. */
const hemibodyDc = (ctx: Ctx, a: any): Res => {
  const s = side(ctx, a?.side), p = get(ctx.exam, "/sensory/patterns/hemibody") as any, m = p?.modalities as string[] | undefined;
  if (p?.side === s && !p.includes_face && m?.length && m.every((x) => DC.includes(x as any))) return yes(["/sensory/patterns/hemibody"]);
  // 0.23.0: the same loss written zone by zone, upper limb and leg
  const z = zonesOf(ctx.exam, s), hit = [z.arm, z.hand, z.trunk, z.leg].filter((x) => x.abn.length);
  return (z.arm.abn.length || z.hand.abn.length) && z.leg.abn.length && !z.face.abn.length && hit.every((x) => [...x.mods].every((k) => DC.includes(k as any))) ? yes([...new Set(hit.flatMap((x) => x.abn))]) : NO;
};
const facePain = (ctx: Ctx, s: Side): string[] => {
  const v = ctx.exam?.cranial_nerves?.V?.sensation?.pain_temp ?? {};
  const areas = ctx.exam?.sensory?.areas?.pain_temp ?? {}; // ALG-F-14: the face recorded as a body area counts the same
  return [...Object.keys(v).filter((d) => ["hypo", "anesthesia"].includes(v[d]?.[s])).map((d) => `/cranial_nerves/V/sensation/pain_temp/${d}/${s}`),
    ...["face", "perioral"].filter((a) => ["hypo", "anesthesia"].includes(areas[a]?.[s])).map((a) => `/sensory/areas/pain_temp/${a}/${s}`)];
};
/** Abnormal body-area facts of the upper limb and the leg on side s (one modality, or any). */
const areaZones = (ctx: Ctx, s: Side, mod?: string) => {
  const hit = (as: string[]) => Object.entries<any>(ctx.exam?.sensory?.areas ?? {}).filter(([m]) => !mod || m === mod)
    .flatMap(([m, xs]) => as.filter((a) => xs[a]?.[s] !== undefined && xs[a][s] !== "normal").map((a) => `/sensory/areas/${m}/${a}/${s}`));
  return { face: hit(["face"]), up: hit(["shoulder", "arm", "forearm", "hand", "fingers"]), leg: hit(["thigh", "leg", "foot"]) };
};
const bodyPain = (ctx: Ctx, s: Side): string[] => {
  const pats = ctx.exam?.sensory?.patterns ?? {};
  const out: string[] = [];
  for (const k of ["hemibody", "crossed"]) {
    const p = pats[k];
    if (p && p.side === s && (p.modalities ?? ["pain_temp", "light_touch", "vibration", "proprioception"]).includes("pain_temp") && !(k === "hemibody" && p.includes_face)) out.push(`/sensory/patterns/${k}`);
  }
  // ALG-F-14: arm AND leg recorded by body area = the body half.
  const z = areaZones(ctx, s, "pain_temp");
  if (z.up.length && z.leg.length) out.push(...z.up, ...z.leg);
  return out;
};
/** 0.9.0: contralateral/ipsilateral body pain-temperature pattern (hemibody / crossed, no face) on side S. */
const bodyPainFn = (ctx: Ctx, a: any): Res => { const b = bodyPain(ctx, side(ctx, a?.side)); return b.length ? yes(b) : NO; };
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
  if (f.length && b.length) return yes([...f, ...b]);
  // ALG-F-14: any modality, recorded by body area (face + upper limb + leg, same side).
  const z = areaZones(ctx, s);
  const face = [...z.face, ...zonesOf(ctx.exam, s).face.abn.filter((p) => !z.face.includes(p))];
  return face.length && z.up.length && z.leg.length ? yes([...face, ...z.up, ...z.leg]) : NO;
};
/** 0.18.0 (ALG-F-15): shape of a central sensory deficit, from body areas, the face (V) and hemibody patterns. A deficit recorded only by
 * dermatome or nerve is not a shape. One-sided shapes need the other side free. */
const sensShape = (ctx: Ctx, a: any): Res => {
  const isDist = (p: string) => p.startsWith("/sensory/regions/");
  const of = (s: Side) => {
    const z = zonesOf(ctx.exam, s), all = Object.values(z).flatMap((x) => x.abn);
    const at = (re: RegExp) => all.filter((p) => re.test(p));
    return { z, all, face: z.face.abn, perioral: at(/^\/sensory\/areas\/[^/]+\/perioral\//), hand: at(/^\/sensory\/areas\/[^/]+\/(hand|fingers)\//), arm: at(/^\/sensory\/areas\/[^/]+\/(shoulder|arm|forearm)\//) };
  };
  if (a.shape === "both_hands" || a.shape === "perioral") {
    const L = of("L"), R = of("R");
    if (a.shape === "perioral") return L.perioral.length && R.perioral.length && ![L, R].some((x) => x.arm.length || x.z.leg.abn.length || x.z.trunk.abn.length || x.z.sacral.abn.length) ? yes([...L.perioral, ...R.perioral]) : NO;
    if (!L.hand.length || !R.hand.length || [L, R].some((x) => x.face.length || x.z.leg.abn.length || x.z.trunk.abn.length)) return NO;
    // a central sign is needed: position, vibration or object recognition lost in both hands (touch or pinprick alone = nerves first)
    const obj = ["L", "R"].map((s) => `/sensory/cortical/stereognosis/${s}`).filter((p) => get(ctx.exam, p) === "impaired");
    const dc = (x: typeof L) => x.hand.some((p) => /\/(vibration|proprioception)\//.test(p));
    return obj.length === 2 || (dc(L) && dc(R)) ? yes([...L.hand, ...R.hand, ...obj]) : NO;
  }
  const s = side(ctx, a.side), x = of(s);
  if (!x.all.length || of(opp(s)).all.length || x.all.every(isDist)) return NO;
  const body = !!(x.z.trunk.abn.length || x.z.sacral.abn.length), leg = !!x.z.leg.abn.length, up = [...x.z.arm.abn, ...x.z.hand.abn];
  const cheiro = x.face.length && x.hand.length && !x.z.arm.abn.length && !leg && !body;
  const ok: Record<string, unknown> = {
    cheiro_oral: cheiro && (x.perioral.length || x.z.arm.nor.length),
    face_arm: x.face.length && up.length && !leg && !x.z.sacral.abn.length && !(cheiro && (x.perioral.length || x.z.arm.nor.length)),
    leg: leg && !up.length && !x.face.length && !body,
    hand: x.z.hand.abn.length && !x.face.length && !x.z.arm.abn.length && !leg && !body };
  return ok[a.shape] ? yes(x.all) : NO;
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
  const nerves = nerveSet(weak);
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
  const nerves = nerveSet(weak);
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
/** Weak muscles whose full root list includes X: ≥2 muscles of ≥2 nerves (MedBot ronda 3 LOC-RAD-041). */
const rootListedWeak = (ctx: Ctx): Res => {
  const s = ctx.S!, x = ctx.root!;
  const own = MUSCLES.filter((mm) => mm.roots.includes(x)).map((mm) => mm.id);
  const w = weakList(ctx, own, s, false, 4);
  return w.length >= 2 && nerveSet(w).size >= 2 ? yes(w.map((g) => P(g, s))) : NO;
};
/** MULTI_NERVE_SAME_ROOT whose shared roots include X. */
const multiNerveThisRoot = (ctx: Ctx): Res => {
  const r = multiNerve(ctx, {});
  const roots = String(r.params?.roots ?? "").split(",").filter(Boolean);
  return r.ok && roots.includes(ctx.root!) ? r : NO;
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
  return abn.length && !derm ? yes([...abn, ...ctrl], { nerves: [...new Set(abn.map((p) => p.split("/")[4]))].join(",") } /* codes; rendered by renderParams */) : NO;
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
  const w = weakList(ctx, groups, s, a.definite ?? true, a.maxBase ?? 5);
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


// ---------------------------------------------------------------- generic predicates (discriminators, PNS, sacral)
/** Muscle state on side: weak (any evidence) | definite | normal (examined, not weak). */
const mus = (ctx: Ctx, a: any): Res => {
  const s = side(ctx, a?.side);
  const gs: string[] = a.groups ?? [a.group];
  const hits = gs.filter((g) => {
    const m = mrcAt(ctx, g, s); if (!m) return false;
    return a.is === "normal" ? !isWeak(m) : a.is === "definite" ? m.definite : isWeak(m);
  });
  const need = a.all ? gs.length : (a.min ?? 1);
  return hits.length >= need ? yes(hits.map((g) => P(g, s))) : NO;
};
/** Group examined and ≥`by` grades better than EVERY weak examined reference group (relative sparing). Cites the group only. */
const musBetter = (ctx: Ctx, a: any): Res => {
  const s = side(ctx, a?.side);
  const m = mrcAt(ctx, a.group, s);
  const refs = (a.than as string[]).filter((g) => mrcAt(ctx, g, s) && isWeak(mrcAt(ctx, g, s)));
  if (!m || !refs.length) return NO;
  const best = Math.max(...refs.map((g) => mrcAt(ctx, g, s)!.base));
  return m.base >= best + (a.by ?? 1) ? yes([P(a.group, s)]) : NO;
};
/** DTR state: reduced (0/1+ or ≥1 grade below an examined contralateral) | normal (2+) | brisk (≥3+). */
const dtrIs = (ctx: Ctx, a: any): Res => {
  const s = side(ctx, a?.side), o = opp(s);
  const rs: string[] = a.reflexes ?? [a.reflex];
  const hits = rs.filter((r) => {
    const v = dtrRank(get(ctx.exam, `/reflexes/deep_tendon/${r}/${s}`)), w = dtrRank(get(ctx.exam, `/reflexes/deep_tendon/${r}/${o}`));
    if (v < 0) return false;
    // MedBot ronda 3 (RNK-DISC-001/DRV-LMN-001): 0, or ≥1 grade below the examined contralateral; 1+ only without contralateral.
    if (a.is === "reduced") return v === 0 || (w >= 0 ? w - v >= 1 : v <= 1);
    if (a.is === "brisk") return v >= 3;
    return v === 2;
  });
  return hits.length >= (a.all ? rs.length : 1) ? yes(hits.map((r) => `/reflexes/deep_tendon/${r}/${s}`)) : NO;
};
/** Sensory regions on side: abnormal (any listed region, any modality) | normal (≥1 examined, none abnormal). */
const sensIs = (ctx: Ctx, a: any): Res => {
  const s = side(ctx, a?.side);
  const regs = ctx.exam?.sensory?.regions ?? {};
  const abn: string[] = [], nor: string[] = [];
  for (const mod of Object.keys(regs)) for (const r of a.regions as string[]) {
    const v = regs[mod]?.[r]?.[s];
    if (v === undefined) continue;
    (v === "normal" ? nor : abn).push(`/sensory/regions/${mod}/${r}/${s}`);
  }
  if (a.is === "abnormal") return abn.length ? yes(abn) : NO;
  return nor.length && !abn.length ? yes(nor) : NO;
};
/** Sensory loss by territory (sensory.ts), however it was recorded. any / all = zones impaired; spared = zones examined and normal;
 *  not = zones without any deficit (examined or not); mods = the loss includes one of these modalities. */
const zones = (ctx: Ctx, a: any): Res => {
  const z = zonesOf(ctx.exam, side(ctx, a?.side));
  const bad = (k: Zone) => z[k].abn.length > 0 && (!a.mods || (a.mods as string[]).some((m) => z[k].mods.has(m)));
  const cite: string[] = [];
  if (a.any) { const h = (a.any as Zone[]).filter(bad); if (!h.length) return NO; cite.push(...h.flatMap((k) => z[k].abn)); }
  if (a.all) { if (!(a.all as Zone[]).every(bad)) return NO; cite.push(...(a.all as Zone[]).flatMap((k) => z[k].abn)); }
  if (a.not && (a.not as Zone[]).some((k) => z[k].abn.length)) return NO;
  if (a.spared) { if (!(a.spared as Zone[]).every((k) => z[k].nor.length && !z[k].abn.length)) return NO; cite.push(...(a.spared as Zone[]).flatMap((k) => z[k].nor)); }
  return cite.length ? yes([...new Set(cite)]) : NO;
};
/** Any sensory deficit on body side S (regions, hemibody/crossed pattern, level). */
const sensoryDeficit = (ctx: Ctx, a: any): Res => {
  const s = side(ctx, a?.side);
  const c: string[] = [];
  const regs = ctx.exam?.sensory?.regions ?? {};
  for (const mod of Object.keys(regs)) for (const r of Object.keys(regs[mod])) { const v = regs[mod][r]?.[s]; if (v && v !== "normal") c.push(`/sensory/regions/${mod}/${r}/${s}`); }
  for (const k of ["hemibody", "crossed"]) if ((get(ctx.exam, `/sensory/patterns/${k}`) as any)?.side === s) c.push(`/sensory/patterns/${k}`);
  const areas = ctx.exam?.sensory?.areas ?? {};
  for (const mod of Object.keys(areas)) for (const a of Object.keys(areas[mod])) { const v = areas[mod][a]?.[s]; if (v && v !== "normal") c.push(`/sensory/areas/${mod}/${a}/${s}`); }
  return c.length ? yes(c) : NO;
};
/** Leg weakness symmetry: symmetric (both legs weak, every compared group within 1 grade) | asymmetric. */
const legSymmetry = (ctx: Ctx, a: any): Res => {
  const pairs = LEG.filter((g) => mrcAt(ctx, g, "L") && mrcAt(ctx, g, "R"));
  const weakAny = pairs.filter((g) => isWeak(mrcAt(ctx, g, "L")) || isWeak(mrcAt(ctx, g, "R")));
  if (weakAny.length < 2) return NO;
  const diffs = weakAny.map((g) => Math.abs(mrcAt(ctx, g, "L")!.base - mrcAt(ctx, g, "R")!.base));
  const bothWeak = weakList(ctx, LEG, "L").length > 0 && weakList(ctx, LEG, "R").length > 0;
  // summed MRC deficit per leg: symmetric = both weak, no group differing ≥2 grades and sums within 1 grade (or 25%).
  const sum = (x: Side) => weakAny.reduce((acc, g) => acc + 5 - mrcAt(ctx, g, x)!.base, 0);
  const dL = sum("L"), dR = sum("R"), gap = Math.abs(dL - dR);
  const symmetric = bothWeak && Math.max(...diffs) <= 1 && gap <= Math.max(1, 0.25 * Math.max(dL, dR));
  const asym = !bothWeak || diffs.filter((d) => d >= 2).length >= 2 || gap >= Math.max(3, 0.5 * Math.max(dL, dR));
  const cites = weakAny.flatMap((g) => [P(g, "L"), P(g, "R")]);
  return (a.is === "symmetric" ? symmetric : asym) ? yes(cites) : NO;
};
/** Saddle (S3–S5) sensory loss: pattern or sacral dermatomes, either side. */
const saddle = (ctx: Ctx): Res => {
  const c: string[] = [];
  if (get(ctx.exam, "/sensory/patterns/saddle")) c.push("/sensory/patterns/saddle");
  for (const [mod, xs] of Object.entries<any>(ctx.exam?.sensory?.areas ?? {})) for (const s of ["L", "R"]) { const v = xs.perineum?.[s]; if (v && v !== "normal") c.push(`/sensory/areas/${mod}/perineum/${s}`); }
  const regs = ctx.exam?.sensory?.regions ?? {};
  for (const mod of Object.keys(regs)) for (const r of ["S3", "S4", "S5"]) for (const s of ["L", "R"]) { const v = regs[mod]?.[r]?.[s]; if (v && v !== "normal") c.push(`/sensory/regions/${mod}/${r}/${s}`); }
  return c.length ? yes(c) : NO;
};
/** ALG-F-08 sacral sparing (0.14.1): S3–S5 examined normal on BOTH sides (≥ 2 of the 3 segments, one modality) with the sacral
 * reflex arc intact (anal tone, voluntary anal contraction, anal/bulbocavernosus reflexes: ASIA/ISNCSCI «sacral sparing» is not
 * only sensory; MedBot PR #29 B-1) while sensation below a level or in the legs is impaired. A single normal S3 box, or a normal
 * perineum in a patient with reduced anal tone, is not sparing. The sacral fibres run outermost in the spinothalamic tract, so a
 * lesion growing from the centre spares them (Blumenfeld 3e p. 292); a cauda or conus lesion takes the sacral dermatomes first. */
const sacralSparing = (ctx: Ctx): Res => {
  if (saddle(ctx).ok) return NO;
  for (const p of ["/sphincters/anal_tone", "/sphincters/voluntary_anal_contraction"]) if (["reduced", "absent"].includes(String(get(ctx.exam, p)))) return NO;
  for (const r of ["anal", "bulbocavernosus"]) for (const s of ["L", "R"]) if (["reduced", "absent"].includes(String(get(ctx.exam, "/reflexes/superficial/" + r + "/" + s)))) return NO;
  const regs = ctx.exam?.sensory?.regions ?? {};
  let spared: string[] = [];
  for (const mod of Object.keys(regs)) {
    const segs = ["S3", "S4", "S5"].filter((r) => ["L", "R"].every((s) => regs[mod]?.[r]?.[s] === "normal"));
    if (segs.length >= 2 && segs.length * 2 > spared.length) spared = segs.flatMap((r) => ["L", "R"].map((s) => "/sensory/regions/" + mod + "/" + r + "/" + s));
  }
  if (!spared.length) return NO;
  const below: string[] = [];
  const lv = level(ctx, { above: "S1" }); if (lv.ok) below.push(...lv.cites);
  for (const mod of Object.keys(regs)) for (const r of ["T10", "T11", "T12", "L1", "L2", "L3", "L4", "L5", "S1"]) for (const s of ["L", "R"]) { const v = regs[mod]?.[r]?.[s]; if (v && v !== "normal") below.push("/sensory/regions/" + mod + "/" + r + "/" + s); }
  return below.length ? yes([...spared, ...below]) : NO;
};
/** Sacral autonomic/reflex dysfunction: anal tone, voluntary contraction, bladder, bowel, anal/bulbocavernosus reflexes. */
/** `of: "sacral"` leaves the bladder out: retention alone also comes from the pons, the cord, drugs or the prostate (ALG-F-19). */
const sphincter = (ctx: Ctx, a?: any): Res => {
  const c: string[] = [];
  const chk: [string, string[]][] = [["/sphincters/anal_tone", ["reduced", "absent"]], ["/sphincters/voluntary_anal_contraction", ["reduced", "absent"]],
    ["/sphincters/bladder", ["retention", "overflow_incontinence"]], ["/sphincters/bowel", ["incontinence"]]];
  for (const [p, bad] of chk) if (!(a?.of === "sacral" && p === "/sphincters/bladder") && bad.includes(String(get(ctx.exam, p)))) c.push(p);
  for (const r of ["anal", "bulbocavernosus"]) for (const s of ["L", "R"]) if (["reduced", "absent"].includes(String(get(ctx.exam, `/reflexes/superficial/${r}/${s}`)))) c.push(`/reflexes/superficial/${r}/${s}`);
  return c.length ? yes(c) : NO;
};
/** Where the abnormal sensory findings sit (D-0.13.1). False = a pattern a cord lesion does not give: saddle, stocking / stocking-glove
 * pattern, nerve territories, only root dermatomes at or below L5 (L5–S5), or one side only (this is the bilateral anterior cord).
 * True = cord-compatible or UNKNOWN (only `overall` was recorded: there is no distribution to judge). */
const cordDistribution = (ctx: Ctx): boolean => {
  if (saddle(ctx).ok || get(ctx.exam, "/sensory/patterns/stocking") || get(ctx.exam, "/sensory/patterns/stocking_glove")) return false;
  const regs = ctx.exam?.sensory?.regions ?? {};
  const hit: { id: string; side: string }[] = [];
  for (const mod of Object.keys(regs)) for (const id of Object.keys(regs[mod] ?? {})) for (const s of ["L", "R"]) { const v = regs[mod][id]?.[s]; if (v && v !== "normal") hit.push({ id, side: s }); }
  if (!hit.length) return true;
  if (hit.some((h) => h.id.startsWith("n."))) return false;
  if (hit.every((h) => segIndex(h.id) >= segIndex("L5"))) return false;
  return new Set(hit.map((h) => h.side)).size > 1;
};
/** Pain/temperature loss with touch, vibration AND position EXAMINED and normal (an unexamined modality is not «spared»), and a
 * cord-compatible distribution (`cordDistribution`): the spinothalamic tract alone, an intrinsic cord sign. Roots carry every
 * modality (saddle loss is pinprick + touch) and a large-fibre neuropathy or root lesion may spare vibration, so DRV-SEN-004
 * (touch may be impaired) is not enough here. */
const sttOnly = (ctx: Ctx): Res => {
  const o = (m: string) => get(ctx.exam, `/sensory/overall/${m}`);
  if (o("pain_temp") !== "abnormal" || o("light_touch") !== "normal" || DC.some((m) => o(m) !== "normal")) return NO;
  if (!cordDistribution(ctx)) return NO;
  return yes(["/sensory/overall/pain_temp", "/sensory/overall/light_touch", ...DC.map((m) => `/sensory/overall/${m}`)]);
};
/** No sensory regions recorded (`sensory.regions` absent or empty): the distribution is unknown (D-0.13.1). */
const noSensoryRegions = (ctx: Ctx): Res => {
  const regs = ctx.exam?.sensory?.regions ?? {};
  const any = Object.values(regs).some((byReg: any) => Object.values(byReg ?? {}).some((v: any) => v && Object.keys(v).length));
  return any ? NO : yes([]);
};
/** D-0.13.1 (N15): pain/temperature abnormal with touch normal and no saddle pattern. Unlike `sttOnly` it does not need vibration/position
 * to be examined nor a cord distribution: it is NOT a central marker (so SC-005 does not fire), but a cauda equina that relies on
 * «roots carry every modality» cannot be confident when the loss is dissociated like this (MedBot fix-verify). */
/** ALG-F-11: at least `min` findings under these globs were examined and NONE is abnormal (cites them). */
const examinedNormal = (ctx: Ctx, a: any): Res => {
  const res = (a.globs as string[]).map(plainGlobRe);
  const hit = [...ctx.norm.facts.keys()].filter((p) => res.some((re) => re.test(p)));
  const bad = new Set(ctx.norm.abnormal.map((f) => f.pointer));
  return hit.length >= (a.min ?? 1) && !hit.some((p) => bad.has(p)) ? yes(hit) : NO;
};
const dissocPT = (ctx: Ctx): Res => {
  const o = (m: string) => get(ctx.exam, `/sensory/overall/${m}`);
  if (o("pain_temp") !== "abnormal" || o("light_touch") !== "normal" || saddle(ctx).ok) return NO;
  return yes(["/sensory/overall/pain_temp", "/sensory/overall/light_touch"]);
};
/** ALG-F-09 (a): a finding that only a central lesion produces — sensory level above L2 (a cauda equina «level» is L2 or
 * lower; Blumenfeld 3e p. 332), dissociated sensory loss, any pyramidal sign, central facial palsy or aphasia (pyramidal = solid sign, see pyramidalSolid). With one of
 * these, flaccidity, hyporeflexia and absent sacral reflexes may be the acute phase of a central lesion (spinal or cerebral
 * shock; Blumenfeld 3e pp. 239, 286) and must not be read as lower motor neuron evidence. */
/** A pyramidal finding solid enough to veto a lower motor neuron lesion (D-0.13.1; MedBot PR #28 I-1): per side ≥1 strong sign
 * (extensor plantar, spasticity, sustained clonus) or ≥2 supporting signs (Hoffmann, Chaddock/Oppenheim/Gordon, DTR ≥3+ asymmetric
 * or 4+). Same rule as DRV-UMN-001 without the weakness requirement; a lone brisk reflex or lone Hoffmann (inter-observer
 * variability, Litvan 1996) does not count. `anyPyramidal` stays for the rules that want any sign. */
const pyramidalSolid = (ctx: Ctx): Res => {
  const c: string[] = [];
  for (const s of ["L", "R"] as Side[]) {
    const o = opp(s); const strong: string[] = [], support: string[] = [];
    if (plantar(ctx, s) === "extensor") strong.push(`/reflexes/plantar/${s}`);
    for (const l of ["upper_limb", "lower_limb"]) if (get(ctx.exam, `/motor/tone/${l}/${s}`) === "spastic") strong.push(`/motor/tone/${l}/${s}`);
    for (const k of ["ankle", "patellar"]) if ((get(ctx.exam, `/reflexes/clonus/${k}/${s}`) as any)?.state === "sustained") strong.push(`/reflexes/clonus/${k}/${s}`);
    if (get(ctx.exam, `/reflexes/pyramidal_signs/hoffmann/${s}`) === "present") support.push(`/reflexes/pyramidal_signs/hoffmann/${s}`);
    for (const alt of ["chaddock", "oppenheim", "gordon"]) if (get(ctx.exam, `/reflexes/pyramidal_signs/${alt}/${s}`) === "present") support.push(`/reflexes/pyramidal_signs/${alt}/${s}`);
    for (const r of Object.keys(DTR)) { const v = dtrRank(get(ctx.exam, `/reflexes/deep_tendon/${r}/${s}`)), w = dtrRank(get(ctx.exam, `/reflexes/deep_tendon/${r}/${o}`)); if (v >= 3 && ((w >= 0 && v - w >= 1) || v >= 4)) support.push(`/reflexes/deep_tendon/${r}/${s}`); }
    if (strong.length || support.length >= 2) c.push(...strong, ...support);
  }
  return c.length ? yes(c) : NO;
};
const centralMarker = (ctx: Ctx): Res => {
  // posterior-column-only loss is left out: a large-fibre neuropathy gives it too.
  const c: string[] = [];
  for (const r of [level(ctx, { above: "L2" }), sttOnly(ctx), pyramidalSolid(ctx), aphasia(ctx)]) if (r.ok) c.push(...r.cites);
  for (const s of ["L", "R"] as Side[]) if (get(ctx.exam, `/cranial_nerves/VII/lower_face/${s}`) === "weak" && get(ctx.exam, `/cranial_nerves/VII/forehead/${s}`) === "normal")
    c.push(`/cranial_nerves/VII/lower_face/${s}`, `/cranial_nerves/VII/forehead/${s}`);
  return c.length ? yes(c) : NO;
};
/** LMN weakness in leg muscles of ≥2 non-adjacent main roots (either side). ALG-B-07/B-09: a leg counts only without UMN
 * evidence and, when its reflexes were examined, with a reduced one; never with a central marker (weakness alone is not LMN). */
const polyradicular = (ctx: Ctx): Res => {
  const w: string[] = [], roots = new Set<string>();
  if (centralMarker(ctx).ok) return NO;
  for (const s of ["L", "R"] as Side[]) {
    if (hasSign(ctx, "SIGN.UMN_PATTERN", s) || umnEvidence(ctx, s, "legs").length) continue;
    const examinedDtr = LEG_DTR.filter((r) => dtrRank(get(ctx.exam, `/reflexes/deep_tendon/${r}/${s}`)) >= 0);
    const reduced = dtrIs(ctx, { side: s, reflexes: LEG_DTR, is: "reduced" });
    if (examinedDtr.length && !reduced.ok) continue;
    for (const g of weakList(ctx, LEG, s, true)) { w.push(P(g, s)); roots.add(MUSCLE.get(g)!.main); }
    w.push(...reduced.cites);
  }
  const idx = [...roots].filter((r) => r !== "-").map(segIndex).sort((x, y) => x - y);
  return idx.length >= 2 && idx[idx.length - 1] - idx[0] >= 2 ? yes(w, { roots: [...roots].sort().join(",") }) : NO;
};
/** Language dominance (P4): dominant_hemisphere, else handedness, else assume left. */
export const dominantHemisphere = (exam: any): { side: Side; assumed: boolean } => {
  const d = exam?.mental_status?.language?.dominant_hemisphere;
  if (d === "L" || d === "R") return { side: d, assumed: false };
  return { side: "L", assumed: exam?.meta?.handedness !== "right" };
};
/** Is the hemisphere on `side` (S|O relative to the bound body side) the language-dominant one? */
const dominantIs = (ctx: Ctx, a: any): Res => dominantHemisphere(ctx.exam).side === side(ctx, a?.side) ? yes([]) : NO;
/** COG-PRX-CALLOSAL: ideomotor apraxia confined to the non-dominant hand (left_only if the left hemisphere is dominant, right_only otherwise), no ideational apraxia. */
const callosalApraxia = (ctx: Ctx): Res => {
  const ms = ctx.exam?.mental_status?.praxis;
  if (ms?.ideomotor !== "present" || ms?.ideational === "present") return NO;
  const want = dominantHemisphere(ctx.exam).side === "L" ? "left_only" : "right_only";
  return ms.ideomotor_limbs === want ? yes(["/mental_status/praxis/ideomotor"]) : NO;
};
/** Any of the listed values at pointers ({S}/{O} substituted). */
const anyVal = (ctx: Ctx, a: any): Res => {
  const c = (a.pointers as string[]).map((p) => p.replaceAll("{S}", ctx.S ?? "").replaceAll("{O}", ctx.S ? opp(ctx.S) : "")).filter((p) => (a.in as unknown[]).includes(get(ctx.exam, p)));
  return c.length ? yes(c) : NO;
};

/** Any computed sensory level within sacral segments (S1–S5). */
const sacralLevel = (ctx: Ctx): Res => {
  const hits = Object.values(ctx.norm.levels).flatMap((bySide) => Object.values(bySide)).filter((l: any) => l && segIndex(l.segment) >= segIndex("S1")) as { pointers: string[] }[];
  return hits.length ? yes(hits.flatMap((h) => h.pointers ?? [])) : NO;
};
/** Side S is the more affected leg: summed MRC deficit, then lost reflexes; a full tie → L. */
const moreAffected = (ctx: Ctx, a: any): Res => {
  const s = side(ctx, a?.side), o = opp(s);
  const deficit = (x: Side) => examined(ctx, LEG, x).reduce((acc, g) => acc + (5 - mrcAt(ctx, g, x)!.base), 0);
  const ds = deficit(s), dO = deficit(o);
  const lost = (x: Side) => ["patellar", "achilles"].filter((k) => { const n = dtrRank(get(ctx.exam, `/reflexes/deep_tendon/${k}/${x}`)); return n >= 0 && n < 2; }).length;
  const ls = lost(s), lO = lost(o);
  return ds > dO || (ds === dO && (ls > lO || (ls === lO && s === "L"))) ? yes(weakList(ctx, LEG, s).map((g) => P(g, s))) : NO;
};

// ---------------------------------------------------------------- coarse fallback (rules-coarse.ts)
const gm = globMatch;
/** examinedNormal's globs: segments taken literally into the RegExp (no «#side», no escaping), compiled once per glob. */
const PLAIN_RE = new Map<string, RegExp>();
const plainGlobRe = (g: string): RegExp => {
  let re = PLAIN_RE.get(g);
  if (!re) PLAIN_RE.set(g, (re = new RegExp("^" + segs(g).map((s) => (s === "**" ? "(?:/[^/]+)*" : s === "*" ? "/[^/]+" : "/" + s)).join("") + "$")));
  return re;
};
const subS = (ctx: Ctx, t: string) => (ctx.S ? t.replaceAll("{S}", ctx.S).replaceAll("{O}", opp(ctx.S)) : t);
/** Abnormal findings matching any item: glob g ({S}/{O} substituted), optional allowed values v, optional object field match obj.
 * `exclude` globs are never matched. Cites the matching pointers. */
const abn = (ctx: Ctx, a: any): Res => {
  const items: { g: string; v?: unknown[]; obj?: Record<string, unknown> }[] = a.items;
  const ex: string[] = (a.exclude ?? []).map((g: string) => subS(ctx, g));
  const hits = ctx.norm.abnormal.filter((f) => {
    const seg = segs(f.pointer);
    if (ex.some((g) => gm(segs(g), seg))) return false;
    return items.some((it) => {
      if (!gm(segs(subS(ctx, it.g)), seg)) return false;
      if (it.v && !it.v.map((x) => (typeof x === "string" ? subS(ctx, x) : x)).includes(f.value)) return false;
      if (it.obj) for (const [k, want] of Object.entries(it.obj)) {
        const got = (f.value as any)?.[k];
        const ws = (Array.isArray(want) ? want : [want]).map((x) => (typeof x === "string" ? subS(ctx, x) : x));
        if (!ws.includes(got)) return false;
      }
      return true;
    });
  }).map((f) => f.pointer);
  return hits.length >= (a.min ?? 1) ? yes(hits) : NO;
};
/** Span for a suspended (central cord) pattern: pattern from/to, default C5–T1. */
const patternSpan = (ctx: Ctx): Res => {
  const p = get(ctx.exam, "/sensory/patterns/suspended") as any;
  if (!p) return NO;
  const from = typeof p.from === "string" ? p.from : "C5", to = typeof p.to === "string" ? p.to : "T1";
  const [a, b] = segIndex(from) <= segIndex(to) ? [from, to] : [to, from];
  return yes(["/sensory/patterns/suspended"], { span_from: a, span_to: b });
};

// ---------------------------------------------------------------- 0.4.0 syndromes (rules-syndromes.ts, all pending clinical review)
const PROXIMAL = ["neck_flexion", "shoulder_abduction", "shoulder_initial_abduction", "elbow_flexion", "hip_flexion", "hip_extension", "hip_abduction", "knee_extension"];
const DISTAL = [...ARM_DISTAL, ...LEG_DISTAL];
/** UMN evidence on one side, regardless of weakness: extensor plantar, sustained clonus, spasticity, Hoffmann, DTR ≥3+ (legs) or 4+. */
const umnEvidence = (ctx: Ctx, s: Side, limbs: "legs" | "arms" | "any" = "any"): string[] => {
  const c: string[] = [];
  if (limbs !== "arms" && plantar(ctx, s) === "extensor") c.push(`/reflexes/plantar/${s}`);
  for (const k of ["ankle", "patellar"]) if (limbs !== "arms" && (get(ctx.exam, `/reflexes/clonus/${k}/${s}`) as any)?.state === "sustained") c.push(`/reflexes/clonus/${k}/${s}`);
  for (const l of limbs === "legs" ? ["lower_limb"] : limbs === "arms" ? ["upper_limb"] : ["upper_limb", "lower_limb"]) if (get(ctx.exam, `/motor/tone/${l}/${s}`) === "spastic") c.push(`/motor/tone/${l}/${s}`);
  if (limbs !== "legs" && get(ctx.exam, `/reflexes/pyramidal_signs/hoffmann/${s}`) === "present") c.push(`/reflexes/pyramidal_signs/hoffmann/${s}`);
  const dtrs = limbs === "legs" ? LEG_DTR : limbs === "arms" ? ARM_DTR : [...ARM_DTR, ...LEG_DTR];
  for (const r of dtrs) if (dtrRank(get(ctx.exam, `/reflexes/deep_tendon/${r}/${s}`)) >= 3) c.push(`/reflexes/deep_tendon/${r}/${s}`);
  return c;
};
/** Bilateral UMN evidence (both sides; `limbs` restricts where). Symmetric hyperreflexia ALONE (no plantar/clonus/spasticity/Hoffmann) is not enough. */
const bilatUmn = (ctx: Ctx, a: any): Res => {
  const L = umnEvidence(ctx, "L", a?.limbs), R = umnEvidence(ctx, "R", a?.limbs);
  const strong = (xs: string[]) => xs.some((p) => !p.startsWith("/reflexes/deep_tendon/"));
  if (!L.length || !R.length || !(strong(L) || strong(R))) return NO;
  return yes([...L, ...R]);
};
/** Both arms definitely weak and clearly weaker than the legs (distal means, ≥1 grade): central cord pattern. */
const armsGtLegs = (ctx: Ctx): Res => {
  const c: string[] = [];
  for (const s of ["L", "R"] as Side[]) {
    const ea = examined(ctx, ARM_DISTAL, s), el = examined(ctx, LEG_DISTAL, s);
    if (!ea.length || !el.length || !weakList(ctx, ARM, s, true).length) return NO;
    const ma = mean(ea.map((g) => mrcAt(ctx, g, s)!.base)), ml = mean(el.map((g) => mrcAt(ctx, g, s)!.base));
    if (ma > ml - 1) return NO;
    c.push(...ea.map((g) => P(g, s)), ...el.map((g) => P(g, s)));
  }
  return yes(c);
};
/** Span of a central cord lesion: suspended pattern if given, else C5–T1 (cervical enlargement). Always holds. */
const centralSpan = (ctx: Ctx): Res => {
  const r = patternSpan(ctx);
  return r.ok ? r : yes([], { span_from: "C5", span_to: "T1" });
};
/** Generalized hypo/areflexia: ≥`min` (default 4) reliable reflexes reduced (0 or 1+), on both sides. */
const areflexia = (ctx: Ctx, a: any): Res => {
  const c: string[] = [];
  for (const s of ["L", "R"] as Side[]) for (const r of [...ARM_DTR, ...LEG_DTR]) {
    if (DTR[r].lowReliability) continue;
    const v = dtrRank(get(ctx.exam, `/reflexes/deep_tendon/${r}/${s}`));
    if (v >= 0 && v <= (a?.absent ? 0 : 1)) c.push(`/reflexes/deep_tendon/${r}/${s}`);
  }
  const sides = new Set(c.map((p) => p.slice(-1)));
  return c.length >= (a?.min ?? 4) && sides.size === 2 ? yes(c) : NO;
};
/** Symmetric proximal weakness (both sides) with distal muscles normal or ≥1 grade better: myopathic/proximal pattern. */
const proximalSym = (ctx: Ctx): Res => {
  const c: string[] = [];
  for (const s of ["L", "R"] as Side[]) {
    const wp = weakList(ctx, PROXIMAL, s, true);
    if (!wp.length) return NO;
    const pm = Math.min(...wp.map((g) => mrcAt(ctx, g, s)!.base));
    const dist = examined(ctx, DISTAL, s);
    if (dist.length && mean(dist.map((g) => mrcAt(ctx, g, s)!.base)) < pm + 1) return NO;
    c.push(...wp.map((g) => P(g, s)), ...dist.map((g) => P(g, s)));
  }
  return yes(c);
};
const DISTAL_LEG_SENS = ["n.sural", "n.superficial_peroneal", "n.deep_peroneal", "n.tibial_plantar", "L5", "S1"];
/** Length-dependent sensory loss: stocking/stocking-glove pattern, or distal leg territories abnormal on BOTH sides. */
const distalSensoryBilateral = (ctx: Ctx): Res => {
  const pats = ["stocking", "stocking_glove"].filter((k) => get(ctx.exam, `/sensory/patterns/${k}`)).map((k) => `/sensory/patterns/${k}`);
  if (pats.length) return yes(pats);
  const L = sensIs(ctx, { regions: DISTAL_LEG_SENS, is: "abnormal", side: "L" }), R = sensIs(ctx, { regions: DISTAL_LEG_SENS, is: "abnormal", side: "R" });
  // 0.22.0: L5 on one side and S1 on the other are two roots, not a stocking: with dermatomes alone, the same one must be affected on both sides.
  const where = (c: string[]) => new Set(c.map((p) => p.split("/")[4])), l = where(L.cites), r = where(R.cites);
  const nerve = (x: Set<string>) => [...x].some((k) => k.startsWith("n."));
  if (L.ok && R.ok && (nerve(l) || nerve(r) || [...l].some((k) => r.has(k)))) return yes([...L.cites, ...R.cites]);
  // ALG-F-14: both feet by body area, thighs not affected.
  const at = (s: Side, as: string[]) => Object.entries<any>(ctx.exam?.sensory?.areas ?? {}).flatMap(([m, xs]) => as.filter((a) => xs[a]?.[s] && xs[a][s] !== "normal").map((a) => `/sensory/areas/${m}/${a}/${s}`));
  const fl = at("L", ["foot"]), fr = at("R", ["foot"]);
  return fl.length && fr.length && !at("L", ["thigh"]).length && !at("R", ["thigh"]).length ? yes([...fl, ...fr]) : NO;
};
/** The bilateral distal loss is recorded only as root dermatomes: two equal roots or the cauda look the same as a neuropathy. */
const dermatomesOnly = (ctx: Ctx): Res => {
  const r = distalSensoryBilateral(ctx);
  return r.ok && r.cites.every((p) => /^\/sensory\/regions\/[^/]+\/[LS]\d\//.test(p)) ? yes([]) : NO;
};
/** The bilateral distal loss is only vibration / position, and no ankle jerk is reduced: the posterior columns look the same as the nerves. */
const distalDcOnly = (ctx: Ctx): Res => {
  const r = distalSensoryBilateral(ctx);
  const sens = ctx.norm.abnormal.map((f) => f.pointer).filter((p) => p.startsWith("/sensory/"));
  return r.ok && sens.every((p) => /^\/sensory\/(regions|areas|overall)\/(vibration|proprioception)(\/|$)/.test(p))
    && !(["L", "R"] as const).some((s) => ["0", "1+"].includes(String(get(ctx.exam, `/reflexes/deep_tendon/achilles/${s}`)))) ? yes([]) : NO;
};
const LEG_PROX = ["hip_flexion", "hip_extension", "hip_abduction", "knee_extension", "knee_flexion"];
/** Both legs weak in a PROXIMAL group (hip/knee). `distal`: also in a distal group (ankle/toe): «proximal and distal» (D-0.13.1). */
const legWeakProx = (ctx: Ctx, a: any): Res => {
  const c: string[] = [];
  for (const s of ["L", "R"] as Side[]) {
    const p = weakList(ctx, LEG_PROX, s, a?.definite ?? false), d = a?.distal ? weakList(ctx, LEG_DISTAL, s, a?.definite ?? false) : [];
    if (!p.length || (a?.distal && !d.length)) return NO;
    c.push(...p.map((g) => P(g, s)), ...d.map((g) => P(g, s)));
  }
  return yes(c);
};
/** Rigidity (lead-pipe or cogwheel) on side S. */
const rigidity = (ctx: Ctx, a: any): Res => {
  const s = side(ctx, a?.side);
  const c = ["upper_limb", "lower_limb"].map((l) => `/motor/tone/${l}/${s}`).filter((p) => ["rigid_leadpipe", "rigid_cogwheel"].includes(String(get(ctx.exam, p))));
  return c.length ? yes(c) : NO;
};
/** Motor neuron disease pattern: LMN signs (atrophy/fasciculations) in ≥2 of {bulbar, arms, legs} and UMN evidence somewhere
 * (brisk jaw jerk, spastic dysarthria, UMN signs in a limb). Sensory findings are scored by the rule, not here. */
const alsPattern = (ctx: Ctx): Res => {
  const lmnR = new Map<string, string[]>();
  const add = (k: string, p: string) => lmnR.set(k, [...(lmnR.get(k) ?? []), p]);
  for (const k of ["atrophy", "fasciculations"]) for (const g of Object.keys(ctx.exam?.motor?.[k] ?? {})) for (const s of ["L", "R"])
    if (ctx.exam.motor[k][g]?.[s] === "present") add(MUSCLE.get(g)?.limb === "leg" ? "legs" : MUSCLE.get(g)?.limb === "arm" ? "arms" : "neck", `/motor/${k}/${g}/${s}`);
  for (const p of ["/cranial_nerves/XII/fasciculations", "/cranial_nerves/XII/atrophy/L", "/cranial_nerves/XII/atrophy/R"]) if (get(ctx.exam, p) === "present") add("bulbar", p);
  const regions = [...lmnR.keys()].filter((k) => k !== "neck");
  if (regions.length < 2) return NO;
  const umnC = [...umnEvidence(ctx, "L"), ...umnEvidence(ctx, "R")];
  if (dtrRank(get(ctx.exam, "/reflexes/jaw_jerk")) >= 3) umnC.push("/reflexes/jaw_jerk");
  if (get(ctx.exam, "/speech/dysarthria_type") === "spastic" || get(ctx.exam, "/speech/dysarthria_type") === "mixed") umnC.push("/speech/dysarthria");
  if (!umnC.length) return NO;
  return yes([...[...lmnR.values()].flat(), ...umnC], { regions: regions.join(",") });
};

export const PREDICATES: Record<string, (ctx: Ctx, args: any) => Res> = {
  bilatUmn, armsGtLegs, centralSpan, areflexia, proximalSym, distalSensoryBilateral, rigidity, alsPattern,
  umn, noUmn, lmn, noPyramidal, anyPyramidal, hemiparesis, monoLeg, monoArm, aphasia, gaze, gazeRel, neglect, horner, bulbar,
  ataxia, midlineAtaxia, bodyPain: bodyPainFn, level, dissocStt, dissocDc, crossed, sameSideHemi, hemicord, myotome, dermatome,
  multiNerve, mainRootWeak, rootListedWeak, multiNerveThisRoot, mainRootSpared, rootReflexNormal, peroneal, deepPeroneal, territoryLoss,
  legNormal, weakIn, flaccid, mus, musBetter, dtrIs, sensIs, sensoryDeficit, zones, legSymmetry, saddle, sphincter,
  sensShape, hemibodyDc, dermatomesOnly, distalDcOnly, polyradicular, centralMarker, sttOnly, sacralSparing, dissocPT, examinedNormal, cordDistribution: (ctx: Ctx): Res => cordDistribution(ctx) ? yes([]) : NO, noSensoryRegions, pyramidalSolid, legWeakProx, dominantIs, callosalApraxia, anyVal, sacralLevel, moreAffected, abn, patternSpan,
};
