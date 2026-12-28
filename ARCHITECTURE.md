# Arquitectura de NeuroLoc (mapa para agentes)

Léelo antes de abrir archivos grandes: dice dónde vive cada cosa y qué hay que tocar para cada tipo de cambio. Las reglas de trabajo (backlog, versionado, evidencia, tests, PRs) están en `CLAUDE.md`. Si un PR cambia la estructura, actualiza este archivo en el mismo PR.

## Paquetes

| Carpeta | Qué es | Comandos |
|---|---|---|
| `algo/` | Motor de localización: TypeScript puro, sin dependencias de UI, corre en el navegador. Entrada `algo/schema/exam.schema.json`, salida `algo/schema/localization.schema.json`. | `npm test` (rápido), `npm run test:full`, `npm run typecheck`, `npm run regen-expected`, `npm run docs` |
| `ui/` | App web (React + Vite): formulario, dictado, resultado, Evolución, tutorial, página de revisión (`revision.html`). Importa `algo/src` y `viewer3d/src` directamente (sin build intermedio). | `npm run dev`, `npm test`, `npm run typecheck`, `npm run e2e`, `npm run e2e:changed` |
| `viewer3d/` | Visor 3D (react-three-fiber) y la canalización que fabrica las mallas y el registro del atlas. La UI lo usa; también tiene una demo propia. | `viewer3d/pipeline/README.md` |
| `evidence/` | Fuentes clínicas de cada regla, discriminador, tabla, caso dorado, término de léxico y signo temporal (`evidence/README.md`). | lo valida `algo/test/evidence.test.ts` |
| `docs/` | Contrato de datos, diseño, decisiones, backlog (`docs/backlog/`), changelog de reglas, revisiones médicas (historial). | |

## Flujo de datos

```
dictado ─► ui/src/parse (split → lexicon → parser.ts reglas a mano → catalogRules.ts) ─┐
formulario ─► ui/src/catalog (catalog.ts: campos, opciones, preajustes) ───────────────┤
                                                                                         ▼
                ui/src/model (store.ts estado; defaults.ts «normal sin confirmar»; series.ts fechas; exam.ts → exam JSON)
                                                                                         ▼
                ui/src/engine/run.ts ─► algo/src/index.ts  localize() / localizeSeries()
                                                                                         ▼
 algo: normalize.ts (hechos, anormales, MRC, niveles) → engine.ts deriveSigns (DERIVE, signs.ts)
       → reglas LOCALIZE (rules*.ts, families/, data/roots.ts) evaluadas con predicates.ts
       → puntuación (explains/contradicts/discriminators.ts) → ranking (softmax, empates, topes, calibration.ts)
       → multifocal.ts · temporal.ts · summary.ts (escalera de certeza) · discriminate.ts / next.ts (qué explorar)
       → salida: status, headline, hypotheses, reasoning_chain, highlight, suggested_exams, warnings
                                                                                         ▼
                ui/src/result (present.ts textos; evidence.ts; affected.ts; explain.ts grafo; highlight.ts → visor)
                ui/src/components (ResultCota.tsx, DecisionGraph.tsx, Viewer.tsx → viewer3d/src/viewer/Neuro3DViewer.tsx)
```

## Motor (`algo/src`)

| Archivo | Papel |
|---|---|
| `index.ts` | API pública (`localize`, `localizeSeries`, tablas). Lo que importan la UI y los tests. |
| `engine.ts` | `localize()`: encadena las etapas de `engine/` y monta la salida. **Único sitio de las versiones** (`RULESET_VERSION`, `ENGINE_VERSION`, `SCHEMA_VERSION`). |
| `engine/` | Una etapa por archivo, en orden: `derive.ts` (quita valores por defecto, normaliza, signos derivados), `score.ts` (puntúa cada regla × lado: explica, contradice, discriminadores, giros), `rank.ts` (clave, softmax contra lo no modelado, topes, gruesas, multifocal, tope temporal), `reasoning.ts` (cadena), `hypotheses.ts` (hipótesis y resaltado 3D), `status.ts` (avisos y estado: empate, disputada, «no lo sé»), `suggest.ts` (qué explorar, DISCRIMINATE), `ladder.ts` (escalera de certeza), `headline.ts` (titular). Comunes: `eval.ts` (`evalCond`, globs, tramo medular), `text.ts` (parámetros y etiquetas). |
| `dsl.ts` | Tipos de regla (`Cond`, `LocRule`, `HypTemplate`, `DeriveRule`) y ayudas `fn`, `sign`. |
| `rules.ts` | Reúne todas las reglas: `DERIVE`, `LOCALIZE`, `RANK_RULE`… Las reglas viven en `rules.ts`, `rules-pns.ts`, `rules-syndromes.ts`, `rules-central.ts`, `rules-cognition.ts`, `rules-b03.ts`, `rules-coarse.ts` (red de seguridad gruesa), `signs.ts` (signos con nombre) y las familias generadas de tablas: `families/pn.ts`, `families/cn.ts`, `data/roots.ts`. |
| `predicates.ts` | Predicados con nombre que usan las reglas (`PREDICATES`, al final del archivo). |
| `discriminators.ts` | Hallazgos discriminantes `DSC-*` (el peso lo pone cada hipótesis). |
| `normalize.ts` | Exam → hechos (`/puntero` → valor), qué es anormal (`leafAbnormal`), MRC, niveles sensitivos. `pointer.ts`: punteros y globs con caché. |
| `data/` | `muscles.ts` (miotomas, reflejos), `roots.ts` (raíces), `leaves.ts` (**generado** del esquema con `node test/gen-leaves.ts`). |
| `gyri.ts`, `sensory.ts`, `segments.ts` | Giros corticales, territorios sensitivos, segmentos medulares. |
| `temporal.ts`, `series.ts`, `series-text.ts` | Signos que cambian con el tiempo y varias exploraciones fechadas. |
| `trace.ts`, `why-not.ts` | Traza de reglas y «¿por qué no el nivel X?» para la UI. |
| `rule-history.ts` | `since`/`changed` de cada regla (lo exige `test/rule-history.test.ts`). |
| `i18n.ts` | Plantillas es/en; los parámetros guardan códigos y el texto se pinta al final. |

## UI (`ui/src`)

| Carpeta | Papel |
|---|---|
| `App.tsx` | Estado de pantallas (qué hoja, qué sección, resultado o formulario) y composición: formulario, resultado, evolución y hojas. |
| `app/` | Piezas de `App.tsx`: `tutorial.ts` (tutorial guiado: escenas, historial, visor retenido), `localize-run.ts` (validar y ejecutar el motor), `notices.ts` (toast y alerta), `layout.ts` (escritorio/móvil, altura de la barra), `Header.tsx` (cabecera y menú ⋯), `Evolution.tsx` (pantalla y barra de evolución), `ExamplesSheet.tsx`, `ConfirmAsk.tsx`; además el contexto compartido (`ctx.tsx`) y los ejemplos. |
| `catalog/` | Catálogo de campos, contrastado con el esquema por `test/catalog.test.ts`: una sección clínica por archivo en `sections/` (`mental`, `cognition`, `cranial`, `motor`, `reflexes`, `sensory`, `gait`, `other`), piezas comunes en `fields.ts` (enums, constructores, músculos, reflejos), patrones de una palabra en `syndromes.ts`; `catalog.ts` las reúne en orden y construye los índices. También tipos, ayudas, notas y léxico de MedBot (**generado**). |
| `parse/` | Dictado: `split.ts` (cláusulas), `lexicon.ts` (frases y síndromes), `parser.ts` (orden de las reglas a mano, **el orden importa**, y `parseText`) con las reglas en `rules/<sección>.ts` (`mental`, `cranial`, `motor`, `reflexes`, `sensory`, `coordination`, `other`; comunes en `rules/shared.ts`), `catalogRules.ts` (todo campo dictable por su etiqueta), `when.ts` (fechas), `hearing.ts`, `negation.ts`. |
| `model/` | Estado del formulario (`store.ts`), «normal sin confirmar» (`defaults.ts`), exam JSON (`exam.ts`), varias fechas (`series.ts`), preajustes, búsqueda, archivo. |
| `result/` | Salida del motor → texto clínico (`present.ts`), evidencia (`evidence.ts`), afectado/respetado (`affected.ts`), grafo (`explain.ts`), resaltado del visor (`highlight.ts`). |
| `components/` | Piezas de React; `Viewer.tsx` envuelve el visor 3D. |
| `i18n/` | Textos (`strings.ts`, `ux.ts`, `evo.ts`, `tutorial.ts`). |
| `tutorial/`, `review/`, `router/`, `providers/` | Tutorial guiado, página de revisión clínica de reglas, rutas por hash, voz. |

Tests: `ui/test/*.test.ts` (vitest) y `ui/e2e/*.spec.ts` (Playwright: iPhone 15 WebKit, Pixel 7 y escritorio; `ui/e2e/README.md`).

## Recetas: para cambiar X, toca Y

**Regla de localización nueva o cambiada**
1. La regla en su archivo `algo/src/rules-*.ts`, o una fila en `families/pn.ts`, `families/cn.ts` o `data/roots.ts` si es de esa familia.
2. `evidence/rules/<ID>.json` con fuente de nivel 1 (`evidence/README.md`).
3. `algo/src/rule-history.ts` (`since`/`changed`), subida de `RULESET_VERSION` en `engine.ts` y sección en `docs/CHANGELOG-ruleset.md` (`docs/versioning.md`).
4. `npm test` en `algo/`. Si un dorado cambia a propósito: `npm run regen-expected` y revisar el diff de `algo/fixtures/golden.json` caso a caso.
5. Al añadir o quitar reglas o discriminadores, busca con `git grep` conteos fijados en los tests de `ui/` (ya rompió `ui/test/review-model.test.ts`).

**Discriminador nuevo:** `algo/src/discriminators.ts` + `evidence/discriminators/<ID>.json`; el peso, en cada hipótesis que lo usa.

**Predicado nuevo:** función en `algo/src/predicates.ts` y su entrada en `PREDICATES`.

**Campo nuevo de la exploración**
1. `algo/schema/exam.schema.json`; luego `node test/gen-leaves.ts` en `algo/` (regenera `src/data/leaves.ts`).
2. Si es anormal con otra lógica que «distinto de normal»: `leafAbnormal` en `algo/src/normalize.ts` (o `signs-data.ts` para `/signs/…`).
3. UI: `ui/src/catalog/sections/<sección>.ts` (etiqueta, control, opciones). El dictado lo entiende solo por `catalogRules.ts`; para abreviaturas, una regla en `ui/src/parse/rules/<sección>.ts` o una entrada de `lexicon-data.json`.
4. Si el formulario debe empezar «normal sin confirmar»: `ui/src/model/defaults.ts`.

**Término del dictado:** sinónimos en `ui/src/parse/lexicon-data.json` o `catalogRules.ts`, con su fuente en `evidence/lexicon/`. `parser.ts` prueba sus reglas a mano y luego el catálogo; el catálogo gana solo si las reglas a mano no leyeron ese campo (`parseRest`).

**Texto del resultado:** plantillas del motor en `algo/src/i18n.ts` (o el `text` de la regla). Textos de la UI en `ui/src/i18n/` y `ui/src/result/present.ts`.

**Estructura del visor:** id de atlas en `docs/atlas-registry-draft.json` y `viewer3d/public/registry.json` (los dos los contrasta `algo/test/atlas-coverage.test.ts`), malla con `viewer3d/pipeline/` (`renderable-ids.json`), grupos y textos del visor en `viewer3d/src/viewer/anatomy.ts`, nombre clínico en `ui/src/result/affected.ts`.

## Fuente y generado

| Generado (no editar a mano) | Fuente | Cómo |
|---|---|---|
| `algo/RULES.md`, `algo/REVIEW-FOR-AI.md`, `docs/evidence/index.md` (**no en git**) | reglas + `evidence/` | `cd algo && npm run docs`; CI: artefacto `generated-docs` |
| `algo/fixtures/golden.json` | salida del motor en cada caso dorado | `npm run regen-expected` |
| `algo/src/data/leaves.ts` | `algo/schema/exam.schema.json` | `node test/gen-leaves.ts` |
| `ui/src/catalog/medbot-lexicon.ts` | `docs/medbot-batch-03.md` §3 | `ui/scripts/gen-medbot-lexicon.mjs` |
| `viewer3d/public/*.glb`, `registry.json`, `pipeline/renderable-ids.json` | atlas externos | `viewer3d/pipeline/` |
| `docs/medbot-batch-01.md` | tablas de reglas | `algo/test/gen-medbot-batch.ts` |

## Trampas conocidas

- El motor solo localiza: nunca infiere la causa, ni siquiera de la evolución (`docs/decisions.md`).
- `provenance: "default"` (valor que puso el formulario) no puntúa ni contradice: no es «explorado».
- Lados: en las reglas `{S}` es el lado del cuerpo enlazado y `{O}` el contrario; en ids de atlas `{s}`/`{o}` son `l`/`r`/`m`.
- Los dorados pinan lo clínico, no las frases: reformular un texto no los mueve; cambiar un top-1, un lado, un nivel o una confianza (a 0,05) sí.
- Nada con copyright ni datos de terceros en el repo (X-B-01, `docs/CHANGELOG-ruleset.md`): las fuentes se citan con página y sin texto literal.
