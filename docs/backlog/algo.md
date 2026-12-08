# Backlog · algo (motor, reglas, evidencia)

Ver [README](README.md) para el formato y el flujo.

## Bug
- [ ] ALG-B-01 · Reflejo mandibular 0/1+ sin regla — `algo/src/normalize.ts:79` trata cualquier valor distinto de 2+ como anormal, pero CRS-066 solo acepta 3+/4+. Un 0/1+ cuenta como anormal y ninguna regla lo explica.
- [ ] ALG-B-02 · Midriasis simple dispara CRS-024 y CRS-038 a la vez — 024 se dispara con `mydriatic` y 038 solo se excluye con ptosis, parálisis del III o reflejo fotomotor alterado (`rules-coarse.ts` ~72-83). El test solo cubre la pupila perezosa y la miosis.
- [ ] ALG-B-03 · LOC-CTX-001 no explica la sensibilidad facial ni la que no tiene lado — `explains` solo cubre `/sensory/**/{S}`; quedan fuera `/cranial_nerves/V/sensation/**`, `/sensory/overall/*` y `/sensory/patterns/hemibody`. Un ictus con déficit sensitivo facio-braquial sale «multifocal» o `inconsistent_findings` (caso `algo/fixtures/pending/mca_superior_division_left_day*.exam.json`; `algo/src/rules.ts:121`).
- [ ] ALG-B-04 · Brown-Séquard incompleto con esfínteres sale «hemimédula + cola de caballo» — LOC-SC-002 no explica los esfínteres ni la paresia leve contralateral, y LOC-SC-001 penaliza un nivel unilateral. Debería ganar una sola lesión medular (caso `algo/fixtures/pending/brown_sequard_incomplete_left_sphincters.exam.json`; `rules.ts:301`, `:325`).
- [ ] ALG-B-05 · Titular y resumen se contradicen — el titular dice «multifocal» y `summary.confident` dice «médula transversa 0,99» en el mismo caso (`algo/fixtures/pending/brown_sequard_incomplete_left_sphincters.exam.json`).

## Feature
- [ ] ALG-F-01 · Hipótesis separadas en la parálisis facial central — hoy LOC-CN-009 es un solo cajón. Separar corteza facial (`ctx.{o}.precentral.face` / opérculo), corona radiada y cápsula, y tronco alto en filas distintas (P3 de MedBot).
- [ ] ALG-F-02 · Contradictores en el resto de reglas gruesas (P1 de MedBot). Sin tocar: exclusiones de CRS-001/002 y CRS-010/012/021/026/029/032/033.
- [ ] ALG-F-03 · Sugerencias de batch-02 sin aplicar: papiledema bilateral, Rinne hacia oído (CRS-032), reflejo nauseoso −0,6, exclusión de debilidad en CRS-050, CRS-044 −0,3, liberación frontal −1 (fuente: revisión de batch-02, antes en la carpeta local `neurospot-pulir/`).
- [ ] ALG-F-04 · Caso de Bálint del lote 03 sigue «incierto» — es el único de los 7 inciertos que la bibliografía no justifica (`docs/medbot-batch-03.md`).
- [ ] ALG-F-05 · BS-040 frente a PNP-002 — con parálisis horizontal conjugada bilateral, la incompatibilidad por arreflexia o cierre ocular débil debería ser *soft* y PNP-002 quedarse en ≤ 0,6. Revisión 0.9.0, §3 punto 3 (`docs/medical-review.md`).
- [ ] ALG-F-06 · Referencias en el documento de validación — `algo/REVIEW-FOR-AI.md`, generado por `algo/test/gen-review-doc.ts`, debe citar por regla las fuentes de `evidence/rules/` (índice en `docs/evidence/index.md`).
- [ ] ALG-F-07 · Reglas para los campos nuevos del formulario (UI-F-02 a UI-F-08), cuando existan.
- [ ] ALG-F-08 · Topografía corporal neutra en la sensibilidad — hoy el «dónde» solo se puede anotar con mapas periféricos (dermatoma, nervio) o con una lista cerrada de patrones. Un déficit central por zonas del cuerpo obliga a elegir una etiqueta falsa (dermatoma, que implica raíz) o a perder el dato en `overall`. Añadir `/sensory/areas/{modalidad}/{zona}/{lado}` al esquema (cara —con V1–V3 o perioral opcionales—, hombro, brazo, antebrazo, mano, dedos, tórax, abdomen, muslo, pierna, pie, periné) y normalizar áreas, V, patrones y `overall` a territorio × modalidad × lado. Los dermatomas y nervios quedan para cuando el explorador mapee así. Bloquea ALG-F-09, ALG-R-03 y UI-F-13 (caso `algo/fixtures/pending/mca_superior_division_left_day*.exam.json`).
- [ ] ALG-F-09 · Signos y reglas de distribución sensitiva central — facio-braquial (corteza, ACM superior), queiro-oral (tálamo VPM/VPL, corteza, protuberancia), crural aislada (ACA), mano cortical pseudorradicular (imita C8/cubital), ambas manos (médula cervical central), perioral (tronco). Hipótesis de corteza por zona del homúnculo (cara/mano/pierna) que incluyan la poscentral. Con citas en `evidence/`. Depende de ALG-F-08.
- [ ] ALG-F-10 · Pasar los casos de `algo/fixtures/pending/` a dorados — con `expected.json` revisado, ficha en `evidence/cases/` y extensión `.input.json`. Añadir además mano cortical pseudorradicular, ACA sensitiva crural y queiro-oral talámico. Los de la ACM hay que recodificarlos con zonas (ALG-F-08).

## Refactor
- [ ] ALG-R-01 · Probabilidad del marco sin término nulo — `ladder(lh, locale, 0)` en `engine.ts` (~445) quita el nulo y lo compensa con un tope (`RANK_RULE.maxConfidence`). Revisar si debe competir con el nulo.
- [ ] ALG-R-02 · `nullKey 2` con reglas patognomónicas de un solo hallazgo — comprobar que el nulo no las aplana (`algo/src/calibration.ts`).
- [ ] ALG-R-03 · `explains` por territorio y no por ruta de formulario — el mismo hallazgo se puede anotar en `/cranial_nerves/V/sensation`, `/sensory/regions`, `/sensory/patterns/*` o `/sensory/overall`, y cada regla cubre solo algunas rutas: el resultado depende de dónde se escribió. Depende de ALG-F-08.

## Bloqueado: validación clínica
- [ ] ALG-C-01 · Empate entre CRS-067 y CRS-068 (desviación lingual sin atrofia): las dos con prior −0,5 y el mismo disparador.
- [ ] ALG-C-02 · Empate entre CRS-060 y CRS-061 (mirada): las dos con prior −0,3.
- [ ] ALG-C-03 · Prior de los signos meníngeos (CRS-053): ¿−0,8?
- [ ] ALG-C-04 · Prior olfatorio: ¿−0,3 o −0,5?
- [ ] ALG-C-05 · Preguntas 1-4 de `docs/medbot-batch-01.md`: prior del peroneo (+2 → +1,3), magnitudes de los discriminadores, cono como segunda hipótesis, epicono (hoy solo texto en `i18n.ts:67` / `rules-pns.ts:113`, sin regla). Además, 17 reglas corregidas por recomprobar y 113 sin revisar.
- [ ] ALG-C-06 · Caso P05_L4_L usa la inversión del tobillo como dato de L4; Blumenfeld la sitúa en L5. El motor acierta igualmente con los demás datos.
- [ ] ALG-C-07 · Revisión clínica de las citas de `evidence/`: hay 12 reglas, 9 casos y 5 términos marcados como «parciales» (`docs/evidence/index.md`). José revisa a mano.
- [ ] ALG-C-08 · Distribuciones sensitivas centrales: cuáles merecen regla propia y con qué prior. ¿El déficit facio-braquial basta para distinguir corteza de cápsula, o necesita signos corticales (afasia, topognosia, grafestesia)?
