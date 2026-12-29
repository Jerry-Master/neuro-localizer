// Stage 6: the output hypotheses and the 3D highlight (regions with roles by rank, cord spans).
import { RANK_RULE } from "../rules.ts";
import { segToken } from "../segments.ts";
import { render, type Locale } from "../i18n.ts";
import { shortLabel } from "../discriminate.ts";
import { evalCond, uniq } from "./eval.ts";
import type { Ranked } from "./rank.ts";
import type { Chain } from "./reasoning.ts";
import type { TextFns } from "./text.ts";

export const buildHypotheses = (rk: Ranked, ch: Chain, locale: Locale, tx: TextFns) => {
  const { kept, nLesions, mf, bucket } = rk;
  const { s1, signStep, locSteps, rankStep } = ch;
  const { tplParams } = tx;
  const regions: any[] = [], spans: any[] = [];
  const regionOf = new Map<number, string>(); // the rule's own region of a hypothesis named by its gyri (for ties)
  const hypotheses = kept.map(({ h, c, coarse }, i) => {
    const id = `h${i + 1}`;
    const { atlas, label } = tplParams(h);
    const A = (t: string) => render(t, atlas), L = (t: string) => render(t, label);
    const structureLabel = L(h.tpl.structure[locale]);
    const region = (h.tpl.structure as any).region?.[locale]; if (region) regionOf.set(i, shortLabel(L(region)));
    for (const hl of h.tpl.highlight) {
      if (!hl.atlas_id || (hl.when && !evalCond(hl.when, h.ctx).ok)) continue;
      const role = i === 0 ? hl.role : i < nLesions && hl.role === "lesion" ? "lesion" : hl.role === "lesion" || hl.role === "candidate" ? "candidate" : hl.role === "territory" ? "territory" : null;
      if (!role) continue;
      const isLes = role === "lesion" || role === "candidate";
      regions.push({ atlas_id: A(hl.atlas_id), role, ...(isLes ? { lesion_type: "unspecified", confidence: c } : {}), hypothesis: id,
        ...(isLes ? { label: structureLabel } : {}), ...(hl.order !== undefined && role === "pathway" ? { order: hl.order } : {}) });
    }
    for (const spn of h.tpl.spans ?? []) {
      const role = i === 0 ? spn.role : spn.role === "lesion" ? (i < nLesions ? "lesion" : "candidate") : null;
      if (!role) continue;
      const lat = spn.side === "l" || spn.side === "r" ? spn.side : spn.side === "s" ? atlas.s : atlas.o;
      spans.push({ atlas_id: `sc.${lat}.${spn.tract}`, from: spn.whole ? "c1" : atlas.from, to: spn.whole ? "s5" : atlas.to, role,
        ...(role !== "pathway" ? { lesion_type: "unspecified" } : {}), hypothesis: id });
    }
    return {
      id, rank: i + 1, level: h.tpl.level, ...(h.tpl.sublevel ? { sublevel: h.tpl.sublevel } : {}),
      ...(h.span ? { span: { from: segToken(h.span.from), to: segToken(h.span.to) } } : {}),
      side: h.lesion, structure: { ...(h.tpl.structure.atlas_id ? { atlas_id: A(h.tpl.structure.atlas_id) } : {}), label: structureLabel, short_label: shortLabel(structureLabel), ...(regionOf.has(i) ? { region: regionOf.get(i) } : {}) },
      compatibility: bucket(kept[i], i), specificity: coarse ? "coarse" : "specific",
      syndrome: h.tpl.syndrome ? { code: h.tpl.syndrome.code, label: h.tpl.syndrome[locale] } : null,
      vascular_territory: h.tpl.territory ? { atlas_id: A(h.tpl.territory.atlas_id), label: L(h.tpl.territory[locale]) } : null,
      lesion_pattern: h.tpl.lesion_pattern, lesion_type: "unspecified",
      score: h.fit, prior: h.prior, score_breakdown: { ...h.breakdown }, discriminators: h.discs,
      confidence: c, explains: h.explains, ...(h.parts.length ? { parts: h.parts } : {}), unexplained: mf && i < nLesions ? mf.unexplained : h.unexplained,
      contradicting: mf && i < nLesions ? h.contradicting.filter((p) => !mf!.explains.includes(p)) : h.contradicting,
      reasoning_step_ids: uniq([s1, ...h.signIds.map((d) => signStep.get(d)!), locSteps[i], ...(rankStep ? [rankStep] : [])]),
      rule_ids: [h.rule.id, RANK_RULE.id, ...(h.discs.length ? [RANK_RULE.discId] : [])],
    };
  });
  return { hypotheses, regions, spans, regionOf };
};
export type Built = ReturnType<typeof buildHypotheses>;
