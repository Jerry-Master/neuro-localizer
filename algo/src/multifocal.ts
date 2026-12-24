// Multifocal search (ruleset 0.3.0, PENDING clinical review): can 2–3 lesions at distinct sites explain the exam
// clearly better than the best single lesion?
//
// Score of a combination C = {h1..hk} (same weights as RNK-PARS-001):
//   explained(∪ explains) − unexplained(rest) − Σ(3·hard + 0.5·soft) − Σ incompatible clauses not explained by a partner
//   + Σ positive discriminators + Σ negative discriminators whose findings no partner explains
//   + prior(C) − PARSIMONY·(k − 1)
// prior(C) = max prior + Σ min(0, other priors): a second lesion never adds frequency weight (Occam).
// Accepted only if every member explains ≥ 1 finding no other member explains, the combination beats the best single
// hypothesis by ≥ MARGIN and (ALG-B-09) it explains abnormal findings of weight ≥ MF_MIN_GAIN that the best single
// hypothesis does NOT explain. A single lesion that explains everything never loses to two: the pair could only win on
// the sum of its members' discriminators and priors, which is not evidence for a second lesion. With the defaults a
// second lesion needs ≈ 2 findings of its own.

export const MF_PARSIMONY = 2;
export const MF_MARGIN = 0.5;
export const MF_MAX_LESIONS = 3;
/** Minimum weight of abnormal findings the combination explains and the best single hypothesis does not (ALG-B-09). */
export const MF_MIN_GAIN = 1;
/** A lone gained finding counts only if it is ≥ 1/STRAY_SHARE of what one member explains (ALG-B-13). */
export const STRAY_SHARE = 4;
/** Candidate pool size (by single score and by coverage) — keeps the search O(N²) small and deterministic. */
const POOL = 14;

export interface MfHyp {
  /** stable index into the engine's hypothesis list */
  idx: number;
  key: number;
  prior: number;
  explains: string[];
  hard: number;
  soft: number;
  /** abnormal findings cited by each "incompatible" clause (empty = clause always penalizes 1) */
  incClauses: string[][];
  discs: { weight: number; findings: string[] }[];
  /** same site = same rule + same bound side */
  site: string;
}
export interface MfResult {
  members: number[];
  key: number;
  fit: number;
  prior: number;
  explains: string[];
  unexplained: string[];
  /** findings explained only by each member (same order as members) */
  unique: string[][];
}

const r2 = (x: number) => Math.round(x * 100) / 100;

export function scoreCombo(hs: MfHyp[], abnormal: string[], wt: (p: string) => number, w: { explained: number; unexplained: number; hard: number; incompatible: number; soft: number }) {
  const union = new Set(hs.flatMap((h) => h.explains));
  const explains = abnormal.filter((p) => union.has(p));
  const unexplained = abnormal.filter((p) => !union.has(p));
  let pen = 0, disc = 0;
  hs.forEach((h, i) => {
    const others = new Set(hs.filter((_, j) => j !== i).flatMap((x) => x.explains));
    pen += h.hard * w.hard + h.soft * w.soft;
    for (const c of h.incClauses) {
      const rest = c.filter((p) => !others.has(p));
      if (c.length && !rest.length) continue;            // the partner explains what this lesion cannot
      pen += Math.max(1, rest.length) * w.incompatible;
    }
    for (const d of h.discs) {
      if (d.weight < 0 && d.findings.length && d.findings.every((p) => others.has(p))) continue;
      // ALG-B-13: symmetric for positive ones. A finding that a partner already explains is not extra evidence for THIS lesion.
      if (d.weight > 0 && d.findings.length && d.findings.every((p) => others.has(p))) continue;
      disc += d.weight;
    }
  });
  const sum = (xs: string[]) => xs.reduce((a, p) => a + wt(p), 0);
  const fit = r2(sum(explains) * w.explained - sum(unexplained) * w.unexplained - pen + disc);
  const priors = hs.map((h) => h.prior).sort((a, b) => b - a);
  const prior = r2(priors[0] + priors.slice(1).reduce((a, p) => a + Math.min(0, p), 0));
  const key = r2(fit + prior - MF_PARSIMONY * (hs.length - 1));
  const unique = hs.map((h, i) => {
    const others = new Set(hs.filter((_, j) => j !== i).flatMap((x) => x.explains));
    return h.explains.filter((p) => !others.has(p));
  });
  return { key, fit, prior, explains, unexplained, unique };
}

type MfW = { explained: number; unexplained: number; hard: number; incompatible: number; soft: number };

/** Greedy pair + extension search over the candidate pool. `accept` filters combinations (ALG-B-09 gate: findings of its own AND gain over the best single). */
function search(cands: MfHyp[], abnormal: string[], wt: (p: string) => number, w: MfW, accept: (s: ReturnType<typeof scoreCombo>, hs: MfHyp[]) => boolean) {
  const byKey = [...cands].sort((a, b) => b.key - a.key || a.idx - b.idx);
  const byCov = [...cands].sort((a, b) => b.explains.length - a.explains.length || b.key - a.key || a.idx - b.idx);
  const pool: MfHyp[] = [];
  for (const h of [...byKey.slice(0, POOL), ...byCov.slice(0, POOL)]) if (!pool.includes(h) && h.explains.length) pool.push(h);
  // The gate is part of validity (PR #27 review B1): a combination without gain can never be «the best» and hide a gainful one.
  const valid = (hs: MfHyp[], s: ReturnType<typeof scoreCombo>) =>
    new Set(hs.map((h) => h.site)).size === hs.length && s.unique.every((u) => u.length > 0) && accept(s, hs);
  let best: { hs: MfHyp[]; s: ReturnType<typeof scoreCombo> } | null = null;
  const better = (s: ReturnType<typeof scoreCombo>) => !best || s.key > best.s.key + 1e-9;
  for (let i = 0; i < pool.length; i++) for (let j = i + 1; j < pool.length; j++) {
    const hs = [pool[i], pool[j]]; const s = scoreCombo(hs, abnormal, wt, w);
    if (valid(hs, s) && better(s)) best = { hs, s };
  }
  if (best && MF_MAX_LESIONS >= 3 && best.s.unexplained.length) {
    let ext: typeof best | null = null;
    for (const h of pool) {
      if (best.hs.includes(h)) continue;
      const hs = [...best.hs, h]; const s = scoreCombo(hs, abnormal, wt, w);
      if (valid(hs, s) && s.key >= best.s.key + MF_MARGIN && (!ext || s.key > ext.s.key + 1e-9)) ext = { hs, s };
    }
    if (ext) best = ext;
  }
  return best;
}
const toResult = (best: NonNullable<ReturnType<typeof search>>): MfResult => {
  // members ordered by how much each explains on its own (then by single score)
  const order = best.hs.map((h, i) => ({ h, u: best.s.unique[i] })).sort((a, b) => b.u.length - a.u.length || b.h.key - a.h.key || a.h.idx - b.h.idx);
  return { members: order.map((x) => x.h.idx), key: best.s.key, fit: best.s.fit, prior: best.s.prior, explains: best.s.explains,
    unexplained: best.s.unexplained, unique: order.map((x) => x.u) };
};
const openOf = (abnormal: string[], bestSingleExplains?: string[]) => (bestSingleExplains ? abnormal.filter((p) => !bestSingleExplains.includes(p)) : abnormal);

/** Best multifocal explanation, or null when a single lesion is as good (deterministic: ties → pool order).
 *  `bestSingleAll` = everything it explains, broad globs included (stray-finding test only).
 *  `bestSingleExplains` = findings the best single lesion explains SPECIFICALLY (engine passes `explainsSpecific`, not whole-system globs). */
export function findMultifocal(cands: MfHyp[], abnormal: string[], bestSingleKey: number, wt: (p: string) => number,
  w: MfW, bestSingleExplains?: string[], bestSingleAll?: string[]): MfResult | null {
  if (abnormal.length < 2 || cands.length < 2) return null;
  // ALG-B-09: what the best single lesion leaves open; a combination must explain some of it.
  const open = openOf(abnormal, bestSingleExplains);
  const gain = (s: { explains: string[] }) => s.explains.filter((p) => open.includes(p)).reduce((a, p) => a + wt(p), 0);
  if (open.reduce((a, p) => a + wt(p), 0) < MF_MIN_GAIN) return null;
  // ALG-B-13: when all the gain is ONE stray finding, some member must be mostly about it. A diffuse disease that covers twenty other
  // findings (already explained by the single lesion) does not become a second lesion for one fasciculation: the finding stays «unexplained».
  const left = openOf(abnormal, bestSingleAll);
  const stray = left.length === 1 && wt(left[0]) <= 1 ? left[0] : null;
  const about = (h: MfHyp) => h.explains.includes(stray!) && h.explains.length <= STRAY_SHARE;
  const best = search(cands, abnormal, wt, w, (s, hs) => gain(s) >= MF_MIN_GAIN && (!stray || hs.some(about)));
  if (!best || best.s.key < bestSingleKey + MF_MARGIN) return null;
  return toResult(best);
}

/** The combination the ALG-B-09 gate vetoed: it scores ≥ MARGIN above the best single lesion but explains nothing the single does not already cover
 *  (typically through a broad `explains`). The single may still be right, but «one lesion, 0.95» is not warranted: the engine reports it as CONTESTED. */
export function findVetoed(cands: MfHyp[], abnormal: string[], bestSingleKey: number, wt: (p: string) => number,
  w: MfW, bestSingleExplains: string[]): MfResult | null {
  if (abnormal.length < 2 || cands.length < 2) return null;
  const best = search(cands, abnormal, wt, w, () => true);
  return best && best.s.key >= bestSingleKey + MF_MARGIN ? toResult(best) : null;
}
