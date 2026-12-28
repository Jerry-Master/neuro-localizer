# NeuroLoc — instrucciones para agentes

- **Backlog:** todo el trabajo pendiente vive en `docs/backlog/` (léelo al empezar; lo que esté fuera del alcance de tu tarea se apunta ahí). Flujo en `docs/backlog/README.md`. Capturas de comprobación: nunca al repo.

- **Versionado:** sigue `docs/versioning.md` (alfa, siempre 0.x; una subida por PR; versión solo en `algo/src/engine.ts`; `since`/`changed` en `algo/src/rule-history.ts`; changelog en `docs/CHANGELOG-ruleset.md`).
- **Evidencia clínica:** toda regla, caso dorado y entrada de léxico cita fuentes en `evidence/` (formato en `evidence/README.md`). Fuentes locales primero: Blumenfeld 3e y ten Donkelaar (PDF del usuario, no se copian al repo).
- **Tests:** en local, solo lo rápido y lo que tocas: `npm test` en `algo/` (~10 s; se salta los barridos de la batería), `npm test` y `npm run typecheck` en `ui/` (~5 s) y, si cambias specs e2e, `npm run e2e:changed`. La suite completa (`npm run test:full` en `algo/` y e2e en los 3 dispositivos) la corre CI en cada PR y bloquea el merge: se empuja la rama y se vigila CI. Diff solo de docs: sin tests.
- **Dorados:** `algo/fixtures/golden.json` guarda el resumen clínico de cada caso (estado, titular, top-3 con lado, nivel, estructura y confianza, avisos). Si un cambio de reglas lo mueve a propósito: `npm run regen-expected` en `algo/` y revisar el diff caso a caso.
- **Generados (no en git):** `algo/RULES.md`, `algo/REVIEW-FOR-AI.md` y `docs/evidence/index.md` salen de las reglas y de `evidence/` con `npm run docs` en `algo/`; CI los adjunta como artefacto `generated-docs`.
- **PRs pequeños:** un tema por PR (motor, reglas, UI por separado), apilados si dependen.
- No hacer merge (ni push a `main`) sin que Jose lo haya probado en local. Empujar una rama de PR sí, para que la pruebe CI.
