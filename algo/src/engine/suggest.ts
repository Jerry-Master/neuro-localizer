// Stage 8: suggested exams — the leader's own suggestions, DISCRIMINATE («evidencia adicional», discriminate.ts) when the
// result is uncertain, and the sections to examine when nothing is abnormal.
import { get, type Side } from "../normalize.ts";
import { T, render } from "../i18n.ts";
import { discriminate, setPtr, shortLabel } from "../discriminate.ts";
import { subSide, matches } from "./eval.ts";
import { deriveSigns, type Derived } from "./derive.ts";
import { scorer, type Hyp, type ScoreEnv } from "./score.ts";
import type { Ranked } from "./rank.ts";
import type { Status } from "./status.ts";
import type { TextFns } from "./text.ts";

/** Top-level exam sections suggested when nothing abnormal was found (not examined or only form defaults). */
const SECTIONS = ["mental_status", "speech", "cranial_nerves", "motor", "reflexes", "sensory", "coordination", "gait"];

export const suggestExams = (d: Derived, rk: Ranked, st: Status, env: ScoreEnv, tx: TextFns) => {
  const { exam, norm } = d;
  const { kept, specific, mf, key, TEMP } = rk;
  const { top, status, approxTop } = st;
  const { locale } = env;
  const { sw, tplParams } = tx;
  const topS = top?.rule.forEach === "side" ? top.S : undefined;
  const suggested: any[] = (top?.tpl.suggest ?? []).map((x) => ({ ...x, pointer: subSide(x.pointer, topS) }))
    .filter((x) => (x.always || get(exam, x.pointer) === undefined) && (!x.with || kept.slice(1).some((k) => x.with!.includes(k.h.rule.id) && k.c >= 0.25)))
    .map((x) => ({ pointer: x.pointer, reason: x[locale] }));
  // DISCRIMINATE («evidencia adicional», discriminate.ts): uncertain result → unexamined findings that separate the
  // differential. Candidates are ONLY findings that the competing rules themselves reference (trigger, contradictions,
  // discriminators, suggest, root muscles/reflexes; never the mere «explains» list, never the catch-all), so a suggestion is
  // always traceable to rule_ids of the differential.
  //  · specific mode (≥ 2 specific hypotheses, top-1 < 2× top-2 or «no lo sé»): each candidate is re-scored with the same
  //    scorer on the exam plus that finding (normal / abnormal); expected_gain = entropy reduction (bits), ½ / ½.
  //  · coarse mode (only coarse rules fired): the differential = the specific rules that would explain the current abnormal
  //    findings but did not fire (near-misses); candidates are ranked by how many of them reference the finding.
  const scoreOn = (e2: any) => { // re-derive signs: a hypothetical finding can create one (e.g. Babinski → UMN)
    const d2 = deriveSigns(e2); const sc = scorer(env, d2.base, d2.norm, d2.exam, true);
    return (h: { rule: any; order: number; S?: Side }) => { const h2 = sc(h.rule, h.order, h.S); return h2 ? key(h2) : -Infinity; };
  };
  suggested.push(...discriminate({
    kept, nSpecific: specific.length, status, multifocal: !!mf, approxTop, abnormal: norm.abnormal.map((f) => f.pointer), exam,
    already: new Set(suggested.map((x) => x.pointer)), locale, sw, key, temp: TEMP, subSide, matches,
    hypLabel: (h) => shortLabel(render(h.tpl.structure[locale], tplParams(h as Hyp).label)),
    rescore: (p, v) => { const e2 = structuredClone(exam); setPtr(e2, p, v); return scoreOn(e2); },
    scoreOnly: (set) => { const e2 = {}; for (const [p, v] of set) setPtr(e2, p, v); return scoreOn(e2); },
  }));
  // zero abnormal findings → what to examine next (sections not examined, or only form defaults).
  if (!norm.abnormal.length) for (const sec of SECTIONS) if (exam?.[sec] === undefined)
    suggested.push({ pointer: `/${sec}`, reason: T[`sec.${sec}`][locale], code: "EXAMINE_SECTION" });
  return suggested;
};
