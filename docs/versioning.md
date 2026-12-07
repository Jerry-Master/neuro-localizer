# Versionado

Fase alfa: **todas las versiones son `0.x.y`**. El paso a 1.0 lo decide Jose.

## Qué versión cambia

| Constante (`algo/src/engine.ts`) | Sube **0.MINOR** cuando… | Sube **0.x.PATCH** cuando… |
|---|---|---|
| `RULESET_VERSION` | cambia la puntuación (pesos globales, fórmula de ranking, empates, topes), se añade o elimina una regla, o una regla cambia de significado clínico (disparador, lado, nivel, estructura) | se ajusta un prior, peso o tope de una regla, un texto, o se añade una fuente, **sin cambiar el top-1 de ningún caso dorado** |
| `ENGINE_VERSION` | cambia el código del motor y su salida (sin tocar reglas) | arreglo o refactor sin cambio de salida en los dorados |
| `SCHEMA_VERSION` (contrato `localization`) | cambio incompatible | campo nuevo opcional (aditivo) |

## Reglas

1. **Un único sitio.** La versión vive solo en las constantes de `engine.ts`. Los dorados enmascaran las versiones (`test/helpers.ts` `mask`), así que subir versión **nunca** toca fixtures. En comentarios nuevos no escribas números de versión para decir «lo actual»; cita el ID de decisión (`D-0.9.2`) si hace falta procedencia.
2. **Una subida por PR**, no por commit. Si un PR toca reglas y motor, sube las dos constantes una vez cada una.
3. **Historial por regla.** `algo/src/rule-history.ts`: `since` (versión que la añadió) y `changed` (última versión que la cambió). Edita **solo** las entradas de las reglas que toca tu PR. `test/rule-history.test.ts` exige una entrada por regla.
4. **Changelog.** Cada PR que sube `RULESET_VERSION` añade una sección en `docs/CHANGELOG-ruleset.md`: reglas añadidas/cambiadas/eliminadas, la evidencia de cada cambio (`evidence/…`) y el antes/después en los casos dorados.
5. **Evidencia.** Una regla nueva o cambiada lleva su fichero en `evidence/rules/<ID>.yaml` con fuente de nivel 1 (ver `evidence/README.md`).
6. El léxico no tiene versión: sus fuentes van en `evidence/lexicon/` con el mismo formato.
