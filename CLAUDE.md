# NeuroLoc — instrucciones para agentes

- **Backlog:** todo el trabajo pendiente vive en `docs/backlog/` (léelo al empezar; lo que esté fuera del alcance de tu tarea se apunta ahí). Flujo en `docs/backlog/README.md`. Capturas de comprobación: nunca al repo.

- **Versionado:** sigue `docs/versioning.md` (alfa, siempre 0.x; una subida por PR; versión solo en `algo/src/engine.ts`; `since`/`changed` en `algo/src/rule-history.ts`; changelog en `docs/CHANGELOG-ruleset.md`).
- **Evidencia clínica:** toda regla, caso dorado y entrada de léxico cita fuentes en `evidence/` (formato en `evidence/README.md`). Fuentes locales primero: Blumenfeld 3e y ten Donkelaar (PDF del usuario, no se copian al repo).
- **Tests:** antes de cualquier push, `npm test` en `algo/` **y** `ui/`, más e2e de Playwright.
- **PRs pequeños:** un tema por PR (motor, reglas, UI por separado), apilados si dependen.
- No hacer push ni merge sin que Jose lo haya probado en local.
