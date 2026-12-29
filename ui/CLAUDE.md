# ui/ — app web

Mapa y recetas: `../ARCHITECTURE.md` (sección «UI»). Reglas generales: `../CLAUDE.md`.

- Comandos: `npm run dev`, `npm test` (vitest, ~5 s), `npm run typecheck`, `npm run typecheck:e2e`, `npm run e2e:changed` (specs cambiadas, escritorio). La e2e completa (3 dispositivos) la corre CI; `ui/e2e/README.md`.
- Importa el motor de `../algo/src/index.ts` y el visor de `../viewer3d/src/viewer/` sin build intermedio: un cambio allí afecta aquí.
- Dictado (`src/parse/parser.ts`, `parseRest`; reglas en `src/parse/rules/<sección>.ts`): por cláusula, primero las reglas especiales, luego **todas** las de `RULES` en orden (si dos escriben el mismo campo, el orden decide) y después `catalogRules.ts`, que solo gana si las reglas a mano no leyeron ese campo. No reordenes `RULES` sin pasar los tests del parser.
- Todo texto visible pasa por `src/i18n/` o `src/result/present.ts`; nunca se enseñan IDs de reglas ni punteros al médico.
- Capturas de comprobación: al scratchpad o a `e2e/build/` (ignorado), nunca al repo.
