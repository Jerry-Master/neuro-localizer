// VP terminology decisions (NeuroDesign + MedBot, medical-review.md "04-design-system.md — terminología MedBot" §4–5):
// user-visible text never carries internal IDs, hypothesis ids, scores or flags; Spanish uses full clinical terms;
// params carry only enums, codes and numbers.
import { test } from "node:test";
import assert from "node:assert/strict";
import { localize, RULES } from "../src/index.ts";
import { RANK_RULE, NRM_RULE } from "../src/rules.ts";
import { DISCRIMINATORS } from "../src/discriminators.ts";
import { T, W } from "../src/i18n.ts";
import { CASES, REGISTRY, load } from "./helpers.ts";

const TECH = [/\b(NRM|DRV|LOC|RNK|DSC)-[A-Z0-9]/, /\b[a-z]{3}\.[a-z]{2,4}\.\d{3}\b/, /\bh\d+\b/, /\bfit\b/i, /\bprior\b/i, /log-odds/i, /⚑/, /SIGN\.[A-Z]/];
const ES_ONLY = [/\bUMN\b/, /\bLMN\b/, /\bclono\b/i, /\bizq\.|\bder\./, /\bfuertes?\b|fuerte\(s\)/i, /(radiculo|neuro)patía/i, /\binfarto\b|\bictus\b/i];
const bad = (txt: string, locale: "es" | "en") => [...TECH, ...(locale === "es" ? ES_ONLY : [])].filter((re) => re.test(txt)).map(String);

/** Every es/en string reachable from the rule/warning/template/discriminator tables. */
const templates = (): { where: string; locale: "es" | "en"; txt: string }[] => {
  const out: { where: string; locale: "es" | "en"; txt: string }[] = [];
  const walk = (o: any, where: string) => {
    if (!o || typeof o !== "object") return;
    for (const [k, v] of Object.entries(o)) {
      if ((k === "es" || k === "en") && typeof v === "string") out.push({ where, locale: k, txt: v });
      else walk(v, where);
    }
  };
  for (const r of RULES as any[]) walk(r, r.id);
  walk(T, "T"); walk(W, "W"); walk(DISCRIMINATORS, "DSC"); walk(RANK_RULE, "RNK"); walk(NRM_RULE, "NRM");
  return out;
};

test("templates (es/en): no rule IDs, hX ids, 'fit', priors or ⚑; es: primera/segunda motoneurona, clonus, full side words", () => {
  const hits = templates().map((t) => ({ ...t, bad: bad(t.txt, t.locale) })).filter((t) => t.bad.length);
  assert.deepEqual(hits.map((h) => `${h.where} [${h.locale}] ${h.bad.join(",")}: ${h.txt}`), []);
});

/** User-visible strings of an output (everything except ids, codes, params and score_breakdown). */
const visible = (o: any): string[] => [
  ...o.reasoning_chain.map((s: any) => s.text),
  ...o.derived_signs.map((d: any) => d.label).filter(Boolean),
  ...o.hypotheses.flatMap((h: any) => [h.structure?.label, h.syndrome?.label, h.vascular_territory?.label, ...(h.discriminators ?? []).map((d: any) => d.label)]).filter(Boolean),
  ...(o.warnings ?? []).map((w: any) => w.text).filter(Boolean),
  ...(o.suggested_exams ?? []).map((x: any) => x.reason),
  ...(o.highlight?.regions ?? []).map((r: any) => r.label).filter(Boolean),
];

for (const locale of ["es", "en"] as const) {
  test(`rendered ${locale} texts of all goldens: no internal IDs / hX / fit / unresolved placeholders`, () => {
    for (const n of CASES) {
      const ex = load(`fixtures/${n}.input.json`); ex.meta.locale = locale;
      const o = localize(ex, { registry: REGISTRY });
      for (const txt of visible(o)) {
        assert.deepEqual(bad(txt, locale), [], `${n}: ${txt}`);
        assert.doesNotMatch(txt, /\{[A-Za-z_]+\}/, `${n}: unresolved placeholder in: ${txt}`);
      }
    }
  });
}

test("params are only enums, codes, IDs and numbers (never free text)", () => {
  const CODE = /^[A-Za-z0-9_.:,+\-]*$/;
  for (const n of CASES) for (const s of localize(load(`fixtures/${n}.input.json`), { registry: REGISTRY }).reasoning_chain)
    for (const [k, v] of Object.entries(s.params ?? {})) {
      assert.ok(typeof v === "number" || typeof v === "boolean" || (typeof v === "string" && CODE.test(v)), `${n} ${s.template_id}.${k} = ${v}`);
      if (["side", "opposite_side", "lesion_side", "toward"].includes(k)) assert.ok(["L", "R", "bilateral", "midline"].includes(v as string), `${k}=${v}`);
    }
});
