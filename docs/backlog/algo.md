# Backlog · algo (motor, reglas, evidencia)

Ver [README](README.md) para el formato y el flujo.

## Bug

## Feature
- [ ] ALG-F-01 · Hipótesis separadas en la parálisis facial central — hoy LOC-CN-009 es un solo cajón. Separar corteza facial (`ctx.{o}.precentral.face` / opérculo), corona radiada y cápsula, y tronco alto en filas distintas (P3 de MedBot).
- [ ] ALG-F-02 · Contradictores en el resto de reglas gruesas (P1 de MedBot). Sin tocar: exclusiones de CRS-001/002 y CRS-010/012/021/026/029/032/033.
- [ ] ALG-F-08 · «Liberación frontal −1» de la revisión batch-02 sin aplicar (ALG-F-03): la redacción original se perdió (carpeta local `neurospot-pulir/`) y no está claro si es bajar el prior de LOC-CRS-042 de −0,8 a −1 o una regla aparte solo para los reflejos de liberación. Blumenfeld p. 68 los asocia a lesión frontal y p. 921 dice que otros trastornos imitan la patología frontal; falta decidir el alcance antes de cambiar nada.
- [ ] ALG-F-09 · Decisión clínica: un solo signo focal aislado (INO, parálisis del III/IV/VI sin diplopía anotada) queda «undetermined» ≈ 0,34 con nullKey 2 (fuente: ALG-R-02, `algo/test/nullkey-single-finding.test.ts`). Bajar nullKey a 1,25 lo localiza (≈ 0,58) pero rompe 36 tests (PR21, facial central, b03) y sube ECE 0,076→0,096; alternativa: prior/flag por regla con cita de Blumenfeld.
- [ ] ALG-F-07 · Reglas para los campos nuevos del formulario (UI-F-02 a UI-F-08), cuando existan.

## Refactor

## Bloqueado: validación clínica
- [ ] ALG-R-01 · Tope del marco (`RANK_RULE.maxConfidence` 0.95) — decidido mantener el marco sin término nulo (con nulo desaparece: banco 2→0 marcos, parálisis facial central pierde el suyo; ECE 0.076 y precisión 0.849 sin cambio). Queda por validar clínicamente si 0.95 es un tope razonable para «sistema + lado» o debe ser menor.
- [ ] ALG-C-01 · Empate entre CRS-067 y CRS-068 (desviación lingual sin atrofia): las dos con prior −0,5 y el mismo disparador.
- [ ] ALG-C-02 · Empate entre CRS-060 y CRS-061 (mirada): las dos con prior −0,3.
- [ ] ALG-C-03 · Prior de los signos meníngeos (CRS-053): ¿−0,8?
- [ ] ALG-C-04 · Prior olfatorio: ¿−0,3 o −0,5?
- [ ] ALG-C-05 · Preguntas 1-4 de `docs/medbot-batch-01.md`: prior del peroneo (+2 → +1,3), magnitudes de los discriminadores, cono como segunda hipótesis, epicono (hoy solo texto en `i18n.ts:67` / `rules-pns.ts:113`, sin regla). Además, 17 reglas corregidas por recomprobar y 113 sin revisar.
- [ ] ALG-C-06 · Caso P05_L4_L usa la inversión del tobillo como dato de L4; Blumenfeld la sitúa en L5. El motor acierta igualmente con los demás datos.
- [ ] ALG-C-07 · Revisión clínica de las citas de `evidence/`: hay 12 reglas, 9 casos y 5 términos marcados como «parciales» (`docs/evidence/index.md`). José revisa a mano.
