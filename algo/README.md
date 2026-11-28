# @neuroloc/engine — deterministic lesion localization (Phase 1)

A pure TypeScript library with no UI dependencies and no Node imports in `src/` (except `src/cli.ts`). It runs in the browser.
Input: `schema/exam.schema.json`. Output: `schema/localization.schema.json` (0.2.0). Contract: `../docs/01-data-contract.md`.

```bash
npm install                 # typescript, ajv, @types/node (dev only)
npm run typecheck           # tsc --noEmit (strict)
npm test                    # node:test on Node ≥ 22.6 (native type stripping): fixtures + ajv + registry IDs
npm run build               # dist/ (ES modules + .d.ts) for the UI bundle
npm run localize -- fixtures/left_mca.input.json            # CLI; registry defaults to ../docs/atlas-registry-draft.json
npm run regen-expected      # regenerate fixtures/*.expected.json (review the diff clinically first!)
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
| `src/rules.ts` | **Declarative rules**: ID, conditions, conclusion/hypothesis template, explains/contradicts, highlight, es/en text, `validation`, `review` |
| `src/engine.ts` | Interpreter: derive signs → localize → rank (RNK-PARS-001) → output, reasoning chain, warnings, highlight |
| `src/data/muscles.ts`, `src/data/roots.ts` | Myotome and reflex tables (MedBot P1) and per-root rule data |
| `src/i18n.ts` | es/en templates. Every step keeps `template_id` + `params` |
| `fixtures/` | 5 cases: `*.input.json` and golden `*.expected.json` |
| `test/` | `fixtures.test.ts` (schema, golden, determinism, pointers, registry IDs, closed chain), `engine.test.ts` |

## Conditions DSL (rules.ts)
`{all:[…]}` · `{any:[…]}` · `{atLeast:n, of:[…]}` · `{not:c}` · `{val:"/pointer/{S}", in:[…]}` · `{sign:"SIGN.X", side:"S"|"O"|"any"}` · `{fn:"predicate", args}`.
`{S}` is the bound body side and `{O}` the opposite one. In templates, `{s}`/`{o}` are the lesion side (`l`/`r`/`m`), `{from}`/`{to}` are lowercase segments, and `{range}`/`{root}` are labels.
Explains globs: `*` matches one pointer segment and `**` any number. `{ROOT_MUSCLES}` expands to every muscle whose roots include the rule's root.

## Scoring (RNK-PARS-001)
`fit = explained − unexplained − 3·hard − incompatible − 0.5·soft`.
- **Unexamined (omitted) findings count 0.**
- `soft` means an expected finding was examined and found normal.
- `incompatible` counts the abnormal findings the hypothesis cannot produce. They go into `contradicting`, not `unexplained`.
- Hypotheses are sorted by fit, then by the frequency prior (labelled as a prior), then by rule order and side.
- `confidence = softmax(fit + 0.1·prior)`. Fit moves in steps of 0.5, so confidence stays monotonic with rank.
- Output keeps the top 4 hypotheses with confidence ≥ 0.01.
- If the leading hypothesis leaves ≥ 3 findings unexplained, the engine emits `MULTIFOCAL_OR_UNEXPLAINED` and sets status `inconsistent_findings`.
