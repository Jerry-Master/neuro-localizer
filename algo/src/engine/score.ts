// Stage 3: score one (rule, side) binding against an exam state → a hypothesis with fit, explains, contradictions and
// discriminators (RNK-PARS-001, RNK-DISC-001). The same scorer re-scores hypothetical exams for DISCRIMINATE.
import { gyriOf, type GyrusPart } from "../gyri.ts";
import { opp, get, mrc, type Side, type Fact, type Normalized } from "../normalize.ts";
import { signWeight } from "../signs-data.ts";
import { dominantHemisphere, type Ctx, type Params } from "../predicates.ts";
import { RANK_RULE, type LocRule, type HypTemplate } from "../rules.ts";
import { DISCRIMINATORS } from "../discriminators.ts";
import { MUSCLES } from "../data/muscles.ts";
import type { Locale } from "../i18n.ts";
import { evalCond, subSide, uniq, r2, matches, neverBy, briskFor, explainedBy, BROAD_GLOB, cordSpan, openCordSpan } from "./eval.ts";


/** Weight of one abnormal finding as evidence: weak evidence counts half. MedBot ronda 3 (RNK-PARS-001): MRC 4+/5−; 0.3.0: "mild" cognitive severity. */
export const evidenceWeight = (exam: any, ptr: string): number => {
  if (ptr.startsWith("/signs/")) return signWeight(ptr);
  if (ptr.startsWith("/motor/groups/") || ptr.startsWith("/cranial_nerves/XI/")) { const m = mrc(get(exam, ptr)); return m && !m.definite ? 0.5 : 1; }
  return ptr.startsWith("/mental_status/") && get(exam, ptr) === "mild" ? 0.5 : 1;
};

/** Normalized side code shared across the contract (01 §2). */
export type SideCode = "L" | "R" | "bilateral" | "midline";
const INCOMPATIBLE_CAP = 0.6;

export interface DiscHit { id: string; weight: number; label: string; findings: string[]; }
export interface Hyp {
  rule: LocRule; order: number; S?: Side; root?: string; tpl: HypTemplate; lesion: SideCode; span?: { from: string; to: string; sens?: string };
  explains: string[]; /** subset of explains matched by a non-broad glob (PR #27 gate) */ explainsSpecific: string[]; unexplained: string[]; contradicting: string[]; signIds: string[]; cites: string[]; discs: DiscHit[];
  /** cortical findings by gyrus */ parts: GyrusPart[];
  /** only findings of the other side are left unexplained */ otherSide: boolean;
  breakdown: { explained: number; unexplained: number; hard: number; incompatible: number; soft: number; discriminators: number };
  fit: number; prior: number; params: Params; ctx: Ctx;
  /** abnormal findings cited by each "incompatible" clause (multifocal: a partner lesion may explain them) */
  incClauses: string[][]; disc: { weight: number; findings: string[] }[];
}

export type Warn = (code: string, params?: Params, pointers?: string[]) => void;
/** What the scorer needs from the exam being localized: language dominance (aphasia side), locale (labels), warn (CROSSED_APHASIA). */
export interface ScoreEnv { dom: ReturnType<typeof dominantHemisphere>; locale: Locale; warn: Warn }

/** Scorer for one exam state. quiet = no warnings (hypothetical exams of DISCRIMINATE). */
export const scorer = (env: ScoreEnv, base: Ctx, norm: Normalized, exam: any, quiet: boolean) => {
  const { dom, locale, warn } = env;
  const abnormalSet = new Set(norm.abnormal.map((f) => f.pointer));
  const wt = (ptr: string) => evidenceWeight(exam, ptr);
    return (rule: LocRule, order: number, S: Side | undefined): Hyp | null => {
      const ctx: Ctx = { ...base, S, root: rule.root };
      const r = evalCond(rule.when, ctx);
      if (!r.ok) return null;
      let tpl: HypTemplate = rule.hyp;
      for (const v of rule.variants ?? []) if (evalCond(v.when, ctx).ok) tpl = { ...tpl, ...v.set }; // ALL matching variants apply, in order (later ones override)
      const lesion: SideCode = tpl.lesionSide === "ipsi" ? S! : tpl.lesionSide === "contra" ? opp(S!) : tpl.lesionSide === "bilateral" ? "bilateral"
        : tpl.lesionSide === "midline" ? "midline" : tpl.lesionSide === "nondominant" ? opp(dom.side) : dom.side;
      if (tpl.lesionSide === "dominant" && S && lesion !== opp(S)) { if (!quiet) warn("CROSSED_APHASIA", {}, r.cites.filter((p) => p.startsWith("/mental_status"))); return null; }
      let span: Hyp["span"];
      if (typeof tpl.span === "object") span = { ...tpl.span };
      if (tpl.span === "root") span = { from: rule.root!, to: rule.root! };
      if (tpl.span === "hemicord") span = cordSpan(ctx, [S!], [opp(S!)]) ?? openCordSpan(ctx) ?? undefined;
      // ALG-B-03: no sensory level → open thoracic height (T1–T12) when both arms are spared, as for the hemicord.
      if (tpl.span === "transverse") span = cordSpan(ctx, ["L", "R"], ["L", "R"]) ?? openCordSpan(ctx) ?? undefined;
      if (tpl.span === "params" && typeof r.params.span_from === "string" && typeof r.params.span_to === "string") span = { from: r.params.span_from, to: r.params.span_to };
      if (tpl.span && !span) return null;
      const rootMuscles = rule.root ? MUSCLES.filter((m) => m.roots.includes(rule.root!)).map((m) => m.id) : [];
      const globs = tpl.explains.flatMap((g) => g.includes("{ROOT_MUSCLES}") ? rootMuscles.map((m) => g.replace("{ROOT_MUSCLES}", m)) : [g]).map((g) => subSide(g, S));
      const bd = { explained: 0, unexplained: 0, hard: 0, incompatible: 0, soft: 0, discriminators: 0 };
      const contra: string[] = [];
      const incClauses: string[][] = [];
      for (const c of tpl.contradicts) {
        const e = evalCond(c.when, ctx);
        if (!e.ok) continue;
        // incompatible = abnormal findings the hypothesis cannot produce; soft/hard = expected finding examined and normal.
        const cites = uniq(e.cites).filter((p) => norm.facts.has(p) && (c.kind === "incompatible" ? abnormalSet.has(p) : !abnormalSet.has(p)));
        contra.push(...cites);
        if (c.kind === "incompatible") { bd.incompatible += Math.max(1, cites.length); incClauses.push(cites); }
        else bd[c.kind] += c.perFinding ? Math.max(1, cites.length) : 1;
      }
      // RNK-DISC-001: weighted discriminators (+ supports, − against). Abnormal findings cited by a negative
      // discriminator are accounted for by its weight, not again as "unexplained".
      const discs: DiscHit[] = [];
      for (const d of tpl.discriminators ?? []) {
        const def = DISCRIMINATORS[d.id];
        if (!def) throw new Error(`Unknown discriminator ${d.id}`);
        const e = evalCond(def.when, ctx);
        if (!e.ok) continue;
        const findings = uniq(e.cites).filter((p) => norm.facts.has(p)).sort(); // sorted: independent of key order in the exam
        discs.push({ id: d.id, weight: d.weight, label: def[locale], findings });
        bd.discriminators += d.weight;
        // never strips findings the hypothesis itself explains (they stay explained).
        if (d.weight < 0) contra.push(...findings.filter((p) => !matches(globs, p)));
      }
      bd.discriminators = r2(bd.discriminators);
      const never = (tpl.never ?? []).map((g) => subSide(g, S));
      const clonic = norm.abnormal.filter((f: Fact) => f.value === "4+" && briskFor(tpl, f) && !contra.includes(f.pointer) && explainedBy(globs, f)).map((f) => f.pointer);
      if (clonic.length) { contra.push(...clonic); bd.incompatible += clonic.length; incClauses.push(clonic); }
      // also when the 4+ is another reflex, or one the rule already counts against itself: there is an upper motor neuron lesion somewhere.
      if (norm.abnormal.some((f: Fact) => f.value === "4+" && briskFor(tpl, f))) {
        tpl = { ...tpl, cap: Math.min(tpl.cap ?? 1, 0.5), approximate: true };
      }
      // One lesion with an examined finding it cannot produce is never a sure answer (a second lesion may explain it: `mf` has its own confidence).
      if (incClauses.some((c) => c.length)) tpl = { ...tpl, cap: Math.min(tpl.cap ?? 1, INCOMPATIBLE_CAP), approximate: true };
      const contraSet = new Set(contra);
      const explains = norm.abnormal.filter((f: Fact) => !contraSet.has(f.pointer) && explainedBy(globs, f) && !neverBy(never, f) && !briskFor(tpl, f)).map((f) => f.pointer);
      const specGlobs = globs.filter((g) => !BROAD_GLOB.test(g));
      const explainsSpecific = norm.abnormal.filter((f: Fact) => explains.includes(f.pointer) && explainedBy(specGlobs, f)).map((f) => f.pointer);
      const unexplained = norm.abnormal.filter((f) => !contraSet.has(f.pointer) && !explains.includes(f.pointer)).map((f) => f.pointer);
      let parts: GyrusPart[] = [];
      if (tpl.gyri && (lesion === "L" || lesion === "R")) {
        const g = gyriOf(norm.abnormal.filter((f: Fact) => explains.includes(f.pointer)), S ?? opp(lesion), lesion, locale, tpl.gyri.medial ?? false);
        parts = g.parts;
        const sparingZones = (have: { atlas_id: string }[]) => (g.sparing?.atlas ?? []).map((a) => `ctx.${lesion.toLowerCase()}.${a}`)
          .filter((id) => !have.some((h) => subSide(h.atlas_id, S).replace("{s}", lesion.toLowerCase()) === id)).map((atlas_id) => ({ atlas_id, role: "candidate" as const }));
        // only specific findings name and draw a lesion; with none of them the rule keeps its own name and lesion.
        if (!g.named) {
          // QA3-65-04: a gyrus with only supporting signs is a candidate in 3D too, even when the rule draws it as its own lesion.
          const sup = new Set(g.atlas.map((a) => a.atlas_id)), at = (id: string) => subSide(id, S).replace("{s}", lesion.toLowerCase());
          // I-65-R2-01: and with no weakness of face or arm (lateral rule), the precentral gyrus is only possible too; the white matter is shown as possible.
          const noM1 = !g.faceArm && !(tpl.gyri.medial ?? false), m1 = (id: string) => /^ctx\.[lr]\.precentral/.test(id);
          // I-65-R3-01: an aphasia that spares Broca and Wernicke draws them as possible, never as the lesion.
          const lang = (id: string) => /grp_broca|grp_wernicke|parsopercularis|parstriangularis|superiortemporal|bankssts|insula/.test(id);
          // M-65-R4-01: the frontal eye field and the middle frontal gyrus are supporting zones: with only supporting signs they are
          // possible, never the only lesion under a name that points elsewhere (gaze deviation with a transcortical sensory aphasia).
          const support = (id: string) => /\.(grp_fef|caudalmiddlefrontal|rostralmiddlefrontal)$/.test(id);
          const own = tpl.highlight.map((h) => ((sup.has(at(h.atlas_id)) || support(at(h.atlas_id)) || (noM1 && m1(at(h.atlas_id))) || (g.sparing && lang(at(h.atlas_id)))) && h.role === "lesion" ? { ...h, role: "candidate" as const } : h));
          // R5-7: one short name; the white matter stays in `parts` and in 3D as possible.
          if (g.sparing && !(tpl.gyri.medial ?? false)) tpl = { ...tpl, structure: { ...tpl.structure, es: g.sparing.es, en: g.sparing.en } };
          const extra = g.atlas.filter((a) => !tpl.highlight.some((h) => at(h.atlas_id) === a.atlas_id));
          const wm = parts.filter((p) => p.atlas_id.startsWith("wm.") && !tpl.highlight.some((h) => at(h.atlas_id) === p.atlas_id)).map((p) => ({ atlas_id: p.atlas_id, role: "candidate" as const }));
          // M-65-R5-01: the typical zones of the aphasia come first; Broca and Wernicke, which it spares, last.
          const spared = (h: { atlas_id: string }) => !!g.sparing && lang(at(h.atlas_id));
          tpl = { ...tpl, highlight: [...sparingZones(own), ...own.filter((h) => !spared(h)), ...extra, ...wm, ...own.filter(spared)] };
          // R5-3: nothing left as the lesion in the cortex (lateral rule) → the findings may come from more than one lesion or a border zone.
          if (!(tpl.gyri?.medial ?? false) && !tpl.highlight.some((h: any) => h.role === "lesion" && h.atlas_id.startsWith("ctx.") && !h.when)) {
            const t = tpl.text ?? rule.text;
            tpl = { ...tpl, cap: Math.min(tpl.cap ?? 1, 0.6), approximate: true,
              text: { es: `${t.es} Ninguna zona cortical es segura: los hallazgos pueden deberse a más de una lesión o a una zona frontera.`, en: `${t.en} No cortical zone is certain: the findings may come from more than one lesion or a border zone.` } };
          }
        } else if (parts.length) {
          const base = tpl.gyri, known = new Set(g.atlas.map((a) => a.atlas_id));
          const has = (x: string) => g.atlas.some((a) => a.atlas_id.includes(x));
          if (has(".precentral.")) known.add(`ctx.${lesion.toLowerCase()}.precentral`);
          if (has(".parsopercularis")) known.add(`ctx.${lesion.toLowerCase()}.grp_broca`);
          const area = (id: string) => subSide(id, S).replace("{s}", lesion.toLowerCase());
          // 3D: the gyri with a finding are the lesion; the rest of the rule's cortex stays as a candidate
          // an aphasia without its own gyrus keeps the rule's language cortex as the lesion.
          // R5-10: an unclassified aphasia keeps Broca and Wernicke as the lesion; the insula, less typical, is only possible.
          const lang = (id: string) => /grp_broca|grp_wernicke|parsopercularis|parstriangularis|superiortemporal/.test(id);
          const rest = tpl.highlight.filter((h) => !known.has(area(h.atlas_id))).map((h) => (h.role === "lesion" && h.atlas_id.startsWith("ctx.") && !(g.aphasiaUnplaced && lang(h.atlas_id)) ? { ...h, role: "candidate" as const } : h));
          // M-65-01 / I-65-01: the rule's base is used only when it says more than a region (alternatives, extensive lesion).
          const pure = { es: /^Corteza( [a-zé ]+)? \{s_f\}$/.test(base.es), en: /^\{s\}( [a-z ]+)? cortex$/.test(base.en) };
          // I-65-R2-02: the aphasia that spares Broca and Wernicke is said in the name too.
          const also = g.sparing && !(base.medial ?? false) ? g.sparing.also : null;
          const es0 = pure.es && g.titled.es ? g.titled.es : `${base.es}: ${g.name.es}`, en0 = pure.en && g.titled.en ? g.titled.en : `${base.en}: ${g.name.en}`;
          const es = also ? `${es0}, y ${also.es}` : es0, en = also ? `${en0}, and ${also.en}` : en0;
          rest.push(...sparingZones([...g.atlas, ...rest]));

          tpl = { ...tpl, structure: { ...tpl.structure, es, en, region: { es: pure.es && g.region.es ? g.region.es : base.es, en: pure.en && g.region.en ? g.region.en : base.en } } as any, highlight: [...g.atlas, ...rest] };
        }
      }
      // a sign that localizes on its own stays valid with something of the other side left over, but is not sure any more
      const otherSide = !!tpl.clearSign && unexplained.length > 0 && norm.abnormal.filter((f) => unexplained.includes(f.pointer)).every((f) => neverBy(never, f));
      if (otherSide) tpl = { ...tpl, cap: Math.min(tpl.cap ?? 1, INCOMPATIBLE_CAP), approximate: true };
      // MedBot ronda 3 (RNK-PARS-001): findings that are only weak evidence (MRC 4+/5−) weigh 0.5.
      bd.explained = r2(explains.reduce((a, x) => a + wt(x), 0)); const same = unexplained.filter((p) => matches(tpl.once ?? [], p));
      bd.unexplained = r2(unexplained.filter((p) => !same.includes(p)).reduce((a, x) => a + wt(x), 0) + (same.length ? Math.max(...same.map(wt)) : 0));
      const w = RANK_RULE.weights;
      const fit = r2(bd.explained * w.explained - bd.unexplained * w.unexplained - bd.hard * w.hard - bd.incompatible * w.incompatible - bd.soft * w.soft + bd.discriminators
        + Math.max(0, same.length - 1) * w.explained); // `once`: the other fields of the same sign do not favour a rival that explains it either
      return { rule, order, S, root: rule.root, otherSide, parts, tpl, lesion, span, explains, explainsSpecific, unexplained, contradicting: uniq(contra), signIds: uniq(r.signIds),
        cites: uniq(r.cites), discs, breakdown: bd, fit, prior: tpl.prior, params: { ...r.params }, ctx,
        incClauses, disc: discs.map((d) => ({ weight: d.weight, findings: d.findings })) };
    };
};
