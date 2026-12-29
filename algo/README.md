# @neuroloc/engine — deterministic lesion localization

A pure TypeScript library with no UI dependencies and no Node imports in `src/` (except `src/cli.ts`); it runs in the browser.
Input: `schema/exam.schema.json`. Output: `schema/localization.schema.json` (contract version: `SCHEMA_VERSION` in `src/engine.ts`).
Contract: `../docs/01-data-contract.md`. **Where things live and what to touch for each kind of change: `../ARCHITECTURE.md`.**

```bash
npm install                 # typescript, ajv, @types/node (dev only)
npm test                    # fast tier (~10 s): goldens, schema, rules, evidence… sweeps over the synthetic battery are skipped
npm run test:full           # everything, battery sweeps included (CI runs it in 3 shards)
npm run typecheck           # tsc --noEmit (strict)
npm run regen-expected      # regenerate fixtures/golden.json, the clinical summary of each golden case (review the diff clinically!)
npm run docs                # RULES.md, REVIEW-FOR-AI.md, ../docs/evidence/index.md (git-ignored; CI artifact "generated-docs")
npm run localize -- fixtures/left_mca.input.json            # CLI; registry defaults to ../docs/atlas-registry-draft.json
node test/margins.ts        # top1/top2 weight table for every golden
```

```ts
import { localize, localizeSeries } from "./src/index.ts";
const out = localize(exam, { registry });             // registry is optional: enables SEGMENT_NOT_VERTEBRAL and registry_version
```

## Tests
- `fixtures/*.input.json` (56 golden cases) plus `fixtures/cognition/`, `fixtures/series/` and `test/ui-shortcuts/`: the expected answer of each is one line of `fixtures/golden.json` (status, headline, confident rung, top-3 with side, level, structure and confidence to 0.05, warnings, course of a series); `EXPECTED_TOP` in `test/helpers.ts` pins the reviewed top-1. `fixtures/multifocal/` and `fixtures/undetermined/` are checked by their own property tests (multifocal, calibration).
- `test/battery.ts` builds the synthetic battery (every single finding and a sample of pairs); the sweep tests over it are marked `SWEEP` (`test/tier.ts`) and run only with `npm run test:full`.
- File layout: `../ARCHITECTURE.md`, section «Motor».

## Conditions DSL (rules.ts)
`{all:[…]}` · `{any:[…]}` · `{atLeast:n, of:[…]}` · `{not:c}` · `{val:"/pointer/{S}", in:[…]}` · `{sign:"SIGN.X", side:"S"|"O"|"any"}` · `{fn:"predicate", args}`.
`{S}` is the bound body side and `{O}` the opposite one. In atlas IDs, `{s}`/`{o}` are `l`/`r`/`m`; in text, `{S}`/`{O}`/`{s}` render the side (es masculine), `{S_f}`/`{s_f}` feminine and `{S_lado}`/`{O_lado}` «del lado …». `{from}`/`{to}` are lowercase segments; `{range}`/`{root}` labels. Contradicts may set `perFinding`; templates may fix a `span`.
Explains globs: `*` matches one pointer segment and `**` any number. `{ROOT_MUSCLES}` expands to every muscle whose roots include the rule's root.

## Scoring (RNK-PARS-001 + RNK-DISC-001)
`fit = explained − unexplained − 3·hard − incompatible − 0.5·soft (×n if perFinding) + Σ discriminator weights`.
- **Unexamined (omitted) findings count 0.** `soft` = expected finding examined and normal. `incompatible` = abnormal findings the hypothesis cannot produce (→ `contradicting`).
- Discriminators: each hypothesis lists `{id: DSC-*, weight}`; when the finding holds, the weight adds to fit. Negative-discriminator findings go to `contradicting` unless the hypothesis explains them.
- Key = fit + 1·prior (log-odds frequency prior, MedBot ⚑). Ties → rule order → side. The catch-all `LOC-CRS-099` ranks by its prior only (explaining everything is no evidence).
- **0.4.0 open world («no lo sé»):** `c_i = exp(key_i/T) / (Σ_j exp(key_j/T) + exp(nullKey/T))`, capped at 0.95. The null term is «a location the rules do not model»; its share (plus what the cap leaves) is `unknown_mass`. `status = "undetermined"` (warning `UNDETERMINED`) when the top confidence is below `abstainBelow` or not above `unknown_mass` (never for a multifocal result). Constants in `src/calibration.ts`.
- **Calibration (synthetic, not clinical):** `node test/calibrate.ts` grid-searches `T` and `nullKey` on `test/bench.ts` — 710 positives (each golden case, plus seeded copies with 25/50/75 % of the findings dropped, one unrelated abnormal finding added, and the mirror image) and 111 negatives (`fixtures/undetermined/` and single non-localizing findings). Current fit (T 0.75, nullKey 2): Brier 0.078, ECE 0.056, answers 72 % of positives with 87 % accuracy, abstains on 100 % of negatives and on no complete golden case. `test/calibration.test.ts` guards ECE < 0.10. Re-run the fit after changing rules, weights or priors. Prospective validation on adjudicated real cases is still pending.
- Keep ≥ 2 hypotheses (if ≥ 2 fired), up to 4 with weight ≥ 0.01. Golden margin: top1 ≥ 0.5 and ≥ 2× top2.
- ≥ 3 unexplained in h1 → `MULTIFOCAL_OR_UNEXPLAINED`, status `inconsistent_findings`.

## Registry and highlight
- Pinned registry: `TESTED_REGISTRY_VERSION = DEFAULT_REGISTRY_VERSION` (`src/engine.ts`); bump only with green tests. Ancestor walks follow `parent`, never `fallback_to` (`display_approx`). IDs are checked against `docs/atlas-registry-draft.json` and `viewer3d/public/registry.json`.
- Contract sides `L|R|bilateral|midline` map to highlight `l|r|m` via `toAtlasLat` (bilateral → both sides).
- Highlight by rank: h1 lesion/pathway/spared/territory; lower ranks lesion → `candidate`, keep territory, drop pathway/spared. Cord tracts as `spans {atlas_id: sc.<lat>.<tract>, from, to}`. Accepted 02 §3 extensions: role `territory`, `fallback_atlas_id`, `lesion_pattern`, prerelease `registry_version`.
