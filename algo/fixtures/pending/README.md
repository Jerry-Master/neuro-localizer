# Casos pendientes (el motor aún falla)

Exploraciones reales o de libro que el motor resuelve mal hoy. **No son casos dorados:** no tienen `expected.json`, ningún test los ejecuta y aún no citan fuentes en `evidence/`. Llevan la extensión `.exam.json` (y no `.input.json`) para que ningún test ni generador (`helpers.ts`, `gen-review-doc.ts`, `atlas-coverage.test.ts`) los recoja.

Cuando la entrada del backlog que los arregla esté hecha, el caso pasa a `fixtures/` como dorado: con `expected.json` revisado, su ficha en `evidence/cases/` y la extensión `.input.json`. Ese paso es ALG-F-16.

Para ejecutarlos: `node src/cli.ts localize fixtures/pending/<caso>.exam.json` (desde `algo/`).

Los textos originales los aportó Jose el 2026-12-08. Su origen está por confirmar y no se copian: abajo va solo el resumen de los hallazgos.

## mca_superior_division_left_day0 / _day6

**Hallazgos.** Mujer de 45 años con inicio agudo y factores de riesgo vascular.
- Día 0: alerta y muda (solo gruñidos). Solo obedece órdenes axiales (cerrar los ojos, abrir la boca), pero imita gestos de los miembros. Pupilas, parpadeo a la amenaza y motilidad ocular normales.
- Paresia facial central derecha: cara inferior débil, frente respetada.
- Brazo derecho plégico (solo retirada en flexión al dolor). Pierna derecha 4/5. Lado izquierdo normal.
- Tacto y propiocepción disminuidos en la hemicara y el brazo derechos, con la pierna respetada. No localiza el pinchazo en la cara ni en el brazo derechos, aunque lo siente.
- Día 6: afasia no fluente con repetición alterada y comprensión de órdenes simples conservada (Broca).

**Esperado.** Una sola lesión: corteza frontoparietal izquierda (opérculo/Broca, precentral y poscentral), territorio de la división superior de la ACM izquierda. Cita pendiente (Blumenfeld 3e).

**Hoy (motor 0.6.3 / reglas 0.12.0).** Día 0: «Región perisilviana frontotemporal izquierda + Raíz C7 derecha». Día 6: «Corteza frontal perisilviana izquierda + Raíz C7 derecha».

**Por qué falla.**
1. El formulario no tiene forma de anotar «cara y brazo, pierna respetada». El brazo se anota con dermatomas C5–T1, que implican raíz; de ahí sale «Raíz C7».
2. LOC-CTX-001 no explica `/cranial_nerves/V/sensation/**` ni `/sensory/overall/*` (ALG-B-08).
3. Sin campo para la topognosia, la comprensión parcial ni la retirada al dolor (UI-F-19).

La codificación guardada es la que fuerza la UI actual: V1–V3 y dermatomas. Con ALG-F-14 hay que recodificarla con zonas corporales.
