// NeuroLoc engine: normalize → derive signs → localize → discriminators → rank → output.
// Deterministic: rule order, side order (L, R) and stable sorting fix every tie.
// localize() runs the stages in src/engine/ in order (ARCHITECTURE.md, «Motor»); this file only wires them and holds the
// versions (docs/versioning.md: the only place they live).
import { SIDES, type Side } from "./normalize.ts";
import { dominantHemisphere, type Params } from "./predicates.ts";
import { LOCALIZE } from "./rules.ts";
import { W, render, type Locale } from "./i18n.ts";
import type { Timing } from "./temporal.ts";
import { deriveSigns } from "./engine/derive.ts";
import { scorer, evidenceWeight, type Hyp, type ScoreEnv } from "./engine/score.ts";
import { rank } from "./engine/rank.ts";
import { textFor } from "./engine/text.ts";
import { reasoningChain } from "./engine/reasoning.ts";
import { buildHypotheses } from "./engine/hypotheses.ts";
import { resultStatus, type Warning } from "./engine/status.ts";
import { suggestExams } from "./engine/suggest.ts";
import { certaintyLadder } from "./engine/ladder.ts";
import { buildHeadline } from "./engine/headline.ts";

export { evalCond } from "./engine/eval.ts";
export { deriveSigns, stripDefaults } from "./engine/derive.ts";
export { evidenceWeight, type SideCode } from "./engine/score.ts";
export { COARSE_CAP, COARSE_APPENDED } from "./engine/rank.ts";
export { toAtlasLat } from "./engine/text.ts";

export const SCHEMA_VERSION = "0.5.0";
export const ENGINE_VERSION = "0.17.2";
export const RULESET_VERSION = "0.27.0";
/** Fallback when no registry is passed (= pinned version). */
export const DEFAULT_REGISTRY_VERSION = "0.4.5-draft";
/** Registry version the test suite is pinned to. Bump only with an explicit change and green tests (VP P3). */
export const TESTED_REGISTRY_VERSION = "0.4.5-draft";
export interface Options { registry?: { registry_version: string; regions: any[] };
  /** Days since onset when known (localizeSeries). Without it the exam is read without presuming any time. */ timing?: Timing; }

export const localize = (examIn: any, options: Options = {}): any => {
  const d = deriveSigns(examIn);
  const { exam, norm, signs, base } = d;
  const locale: Locale = exam?.meta?.locale === "en" ? "en" : "es";
  const warnings: Warning[] = [];
  const warn = (code: string, params: Params = {}, pointers?: string[]) => {
    if (!warnings.some((w) => w.code === code && JSON.stringify(w.pointers ?? []) === JSON.stringify(pointers ?? [])))
      warnings.push({ code, text: render(W[code][locale], params), ...(pointers?.length ? { pointers } : {}) });
  };
  for (const w of norm.warnings) warn(w.code, { detail: w.text }, w.pointers);
  const tx = textFor(locale);

  // ---- score every (rule, side) binding
  const dom = dominantHemisphere(exam);
  const env: ScoreEnv = { dom, locale, warn };
  const scoreOne = scorer(env, base, norm, exam, false);
  const hyps: Hyp[] = [];
  LOCALIZE.forEach((rule, order) => {
    const binds: (Side | undefined)[] = rule.forEach === "side" ? [...SIDES] : [undefined];
    for (const S of binds) { const h = scoreOne(rule, order, S); if (h) hyps.push(h); }
  });

  // ---- rank, multifocal, time cap → reasoning chain → hypotheses + highlight → warnings + status → suggestions → ladder → headline
  const rk = rank(hyps, norm, base, options.timing, (ptr) => evidenceWeight(exam, ptr));
  const { kept, unknown, mf, mfConf, nLesions } = rk;
  const ch = reasoningChain(norm, signs, kept, locale, tx);
  const built = buildHypotheses(rk, ch, locale, tx);
  const st = resultStatus({ d, dom, hyps, rk, built, locale, tx, warn, warnings, registry: options.registry, timing: options.timing });
  const suggested = suggestExams(d, rk, st, env, tx);
  const summary = certaintyLadder(rk, st, locale, tx, warn);
  const headline = buildHeadline(st.status, summary, st.tieIdx, built, nLesions, locale);
  const { status } = st;
  const { hypotheses, regions, spans } = built;
  const chain = ch.chain;
  const { tplParams } = tx;

  // ---- output
  const registry_version = options.registry?.registry_version ?? DEFAULT_REGISTRY_VERSION;
  const h1 = kept[0];
  const camera = h1 && h1.h.tpl.camera.focus ? { focus: render(h1.h.tpl.camera.focus, tplParams(h1.h).atlas), view: render(h1.h.tpl.camera.view, tplParams(h1.h).atlas) } : undefined;
  return {
    schema_version: SCHEMA_VERSION, registry_version, exam_id: examIn?.meta?.exam_id ?? "unknown",
    engine: { version: ENGINE_VERSION, ruleset_version: RULESET_VERSION }, status, headline,
    derived_signs: signs.map((x) => ({ id: x.id, code: x.code, ...(x.bodySide ? { body_side: x.bodySide } : {}), supporting_findings: x.cites, rule_id: x.ruleId })),
    hypotheses, reasoning_chain: chain,
    highlight: { schema: "neuroloc.highlight/0.1", registry_version, case_id: exam?.meta?.exam_id ?? "unknown", regions,
      ...(spans.length ? { spans } : {}), ...(camera ? { camera_hint: camera } : {}), ...(h1 ? { layers_hint: h1.h.tpl.layers } : {}) },
    suggested_exams: suggested, warnings, ...(kept.length ? { unknown_mass: unknown } : {}),
    ...(mf ? { multifocal: { lesions: mf.members.map((_, i) => `h${i + 1}`), confidence: mfConf, score: mf.fit, prior: mf.prior,
      explains: mf.explains, unexplained: mf.unexplained, unique: mf.unique } } : {}),
    ...(summary ? { summary } : {}),
  };
};

