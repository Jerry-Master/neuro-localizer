# algo/ — motor de localización

Mapa y recetas: `../ARCHITECTURE.md` (sección «Motor»). Reglas generales: `../CLAUDE.md`.

- Comandos: `npm test` (nivel rápido, ~10 s), `npm run test:full` (con los barridos de la batería; lo corre CI), `npm run typecheck`, `npm run regen-expected` (dorados), `npm run docs` (vistas generadas, no en git), `npm run localize -- fixtures/left_mca.input.json`.
- Un test suelto: `node --test test/<nombre>.test.ts`. Con barridos: `NEUROLOC_FULL=1 node --test test/battery.test.ts`.
- `src/` no importa nada de Node (corre en el navegador); solo `src/cli.ts` y `scripts/` pueden.
- Versiones solo en `src/engine.ts`. Regla nueva o cambiada: regla + `evidence/rules/<ID>.json` + `src/rule-history.ts` + changelog (`../docs/versioning.md`).
- `localize()` está partido en etapas (`src/engine/`, una por archivo; ver `../ARCHITECTURE.md`). El orden de los avisos es parte de la salida: no cambies el orden de las etapas ni de los `warn(...)`. `predicates.ts` es largo: busca el predicado por su nombre.
- Generados: `src/data/leaves.ts` (`node test/gen-leaves.ts`), `fixtures/golden.json` (`npm run regen-expected`). No se editan a mano.
