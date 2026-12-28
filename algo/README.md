# @neuroloc/engine — deterministic lesion localization (Phase 1)

A pure TypeScript library with no UI dependencies and no Node imports in `src/` (except `src/cli.ts`). It runs in the browser.
Input: `schema/exam.schema.json`. Output: `schema/localization.schema.json` (0.2.1). Rule table: `RULES.md` (generated with `npm run docs`, not in git). Contract: `../docs/01-data-contract.md`.

```bash
npm install                 # typescript, ajv, @types/node (dev only)
npm run typecheck           # tsc --noEmit (strict)
npm test                    # fast tier (~10 s; sweeps over the battery skipped); npm run test:full = everything (CI)
#                           node:test (Node ≥ 23.6, type stripping): fixtures, Ajv strict:true, registry IDs, margins, near-misses, terminology
npm run build               # dist/ (ES modules + .d.ts) for the UI bundle
npm run localize -- fixtures/left_mca.input.json            # CLI; registry defaults to ../docs/atlas-registry-draft.json
npm run regen-expected      # regenerate fixtures/golden.json, the clinical summary of each case (review the diff clinically first!)
node test/margins.ts        # top1/top2 weight table for every golden
npm run docs                # RULES.md, REVIEW-FOR-AI.md, ../docs/evidence/index.md (git-ignored; CI artifact "generated-docs")
```

```ts
import { localize } from "@neuroloc/engine";          // or ./src/index.ts
const out = localize(exam, { registry });             // registry is optional: enables SEGMENT_NOT_VERTEBRAL and registry_version
```

## Layout
| File | Contents |
|---|---|
| `src/normalize.ts` | JSON Pointer `get`, facts, abnormal/normal classification, MRC → `{base, sub}`, recomputed sensory levels |
| `src/predicates.ts` | Named clinical predicates (`umn`, `myotome`, `level`, `peroneal`, …) used by the rules |
| `src/dsl.ts` | Rule types (Cond, DeriveRule, LocRule, HypTemplate, DiscRef) and helpers |
| `src/rules.ts`, `src/rules-pns.ts` | **Declarative rules**: ID, conditions, hypothesis template, explains/contradicts, discriminators, highlight, es/en text, `validation`, `review` |
| `src/discriminators.ts` | Shared discriminating findings (`DSC-*`, es/en labels); weights are set per hypothesis |
| `src/engine.ts` | Interpreter: derive signs → localize → rank (RNK-PARS-001) → output, reasoning chain, warnings, highlight |
| `src/data/muscles.ts`, `src/data/roots.ts` | Myotome and reflex tables (MedBot P1) and per-root rule data |
| `src/i18n.ts` | es/en templates (MedBot terminology), side forms, nerve/aphasia names. Params hold codes; text is rendered |
| `fixtures/` | 10 cases: `*.input.json` and golden `*.expected.json` |
| `test/` | `fixtures.test.ts` (schema, golden, top-1, margin, registry pin + IDs, closed chain), `engine.test.ts` (statuses, near-misses, dominance), `terminology.test.ts` |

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
- Pinned registry: `TESTED_REGISTRY_VERSION = DEFAULT_REGISTRY_VERSION = "0.4.4-draft"` (`src/engine.ts`); bump only with green tests. Ancestor walks follow `parent`, never `fallback_to` (`display_approx`). IDs are checked against `docs/atlas-registry-draft.json` and `viewer3d/public/registry.json`.
- Contract sides `L|R|bilateral|midline` map to highlight `l|r|m` via `toAtlasLat` (bilateral → both sides).
- Highlight by rank: h1 lesion/pathway/spared/territory; lower ranks lesion → `candidate`, keep territory, drop pathway/spared. Cord tracts as `spans {atlas_id: sc.<lat>.<tract>, from, to}`. Accepted 02 §3 extensions: role `territory`, `fallback_atlas_id`, `lesion_pattern`, prerelease `registry_version`.
