// Stage 5: the reasoning chain (normalize → derived signs → one localize step per kept hypothesis → rank), every step
// citing its findings and rule IDs.
import type { Normalized } from "../normalize.ts";
import type { Sign, Params } from "../predicates.ts";
import { DERIVE, RANK_RULE, NRM_RULE } from "../rules.ts";
import { T, render, type Locale } from "../i18n.ts";
import { uniq } from "./eval.ts";
import type { Kept } from "./rank.ts";
import type { TextFns } from "./text.ts";

export const reasoningChain = (norm: Normalized, signs: Sign[], kept: Kept[], locale: Locale, tx: TextFns) => {
  const { renderParams, sideParams, tplParams, discText } = tx;
  const chain: any[] = [];
  const step = (stage: string, template_id: string, text: string, supporting_findings: string[], rule_ids: string[], extra: any = {}, params: Params = {}) => {
    const id = `S${chain.length + 1}`;
    chain.push({ id, stage, template_id, params, text, supporting_findings: uniq(supporting_findings), rule_ids, ...extra });
    return id;
  };
  const count = (k: string) => norm.abnormal.filter((f) => (k === "head" ? f.region === "head" : k === "global" ? f.region === "global" : f.region === "body" && f.side === k)).length;
  const nParams = { n_abnormal: norm.abnormal.length, n_head: count("head"), n_L: count("L"), n_R: count("R"), n_global: count("global") };
  const s1 = step("normalize", "nrm.side.001", render(T["nrm.side.001"][locale], nParams), norm.abnormal.map((f) => f.pointer), [NRM_RULE.id], {}, nParams);
  const signStep = new Map<string, string>();
  for (const sg of signs) {
    const rule = DERIVE.find((r) => r.id === sg.ruleId)!;
    const params = { ...sideParams(sg.bound), ...sg.params };
    signStep.set(sg.id, step("derive", rule.id.toLowerCase().replaceAll("-", "."), render(rule.text[locale], renderParams(params)), sg.cites, [rule.id], { derived_sign_ids: [sg.id] }, params));
  }
  const locSteps = kept.map(({ h }) => {
    const { label } = tplParams(h);
    const stored: Params = { ...sideParams(h.S), ...h.params, lesion_side: h.lesion, ...(h.root ? { root: h.root } : {}),
      ...(h.span ? { from: h.span.from, to: h.span.to } : {}), ...(h.discs.length ? { discriminators: h.discs.map((d) => `${d.id}:${d.weight}`).join(",") } : {}) };
    const deps = h.signIds.map((d) => signStep.get(d)!).filter(Boolean);
    return step("localize", h.rule.id.toLowerCase().replaceAll("-", "."), render((h.tpl.text ?? h.rule.text)[locale], { ...renderParams(stored), ...label }) + discText(h),
      uniq([...h.cites, ...h.discs.flatMap((d) => d.findings)]), [h.rule.id], { supporting_steps: deps }, stored);
  });
  const ranking = kept.map(({ h, c }) => `${h.rule.id}:${h.fit}:${h.prior}:${c}`).join(",");
  const rankStep = kept.length ? step("rank", "rnk.pars.001", render(T["rnk.pars.001"][locale], {}), uniq(kept.flatMap(({ h }) => h.contradicting)),
    [RANK_RULE.id, ...(kept.some(({ h }) => h.discs.length) ? [RANK_RULE.discId] : [])], { supporting_steps: locSteps }, { ranking }) : undefined;
  return { chain, s1, signStep, locSteps, rankStep };
};
export type Chain = ReturnType<typeof reasoningChain>;
