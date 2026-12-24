# Backlog · ui (formulario, dictado, resultados, e2e)

Ver [README](README.md) para el formato y el flujo. El visor 3D va en [3d.md](3d.md).

## Bug
- [ ] UI-B-13 · Diplejía facial: un lado sale en campos crudos — con parálisis facial bilateral la evidencia nombra la izquierda y deja la derecha sin traducir (`ui/src/result/evidence.ts:80`) (revisión de #34–#40, ronda 2).
- [ ] UI-B-14 · Aviso al guardar con preguntas abiertas — `file.savedOpen` es un aviso de 2 s; debe quedarse hasta «Cerrar», como los de error (`ui/src/App.tsx`). Además: al guardar no se avisa de que `unparsed` no se guarda, `fromFile` no aplica `reconcile` ni guarda `replacedDefault`, y acepta `entries: []` (`ui/src/model/file.ts`) (revisión de #34–#40, ronda 2).
- [ ] UI-B-15 · Respetado: cono medular — en `cauda_equina` el 3D pinta el cono como respetado y la lista sale vacía: `provenSpared()` no contempla `sc.conus` (`ui/src/result/affected.ts:76`). En el mismo archivo, `Math.min`/`Math.max` une niveles medulares no contiguos (:64) (revisión de #34–#40, ronda 2).
- [ ] UI-B-16 · Texto perdido en silencio — el dictado descarta fragmentos antes de llegar a `unparsed` («Rinne negativo, derecho positivo» pierde el primer valor; «sin debilidad») y nadie avisa; con varias fechas, la comprobación final solo mira la activa (`ui/src/parse/hearing.ts`, `ask-where.ts`, `ui/src/components/FinalCheck.tsx`) (revisión de #34–#40, ronda 2).
- [ ] UI-B-17 · Textos — «del octubre 2026» → «de octubre», «1 campos no se reconocen», botón «Editar la exploración» cuando se vuelve a Evolución, y `isDenial` solo en español (`ui/src/i18n/ux.ts:26`, `ui/src/App.tsx:198`, `ui/src/parse/ask-where.ts:14`) (revisión de #34–#40, ronda 2).
- [ ] UI-B-18 · Detalles visuales — a 360 px cinco títulos de apartado sobresalen 1–6 px de su baldosa (`cota.css`); en escritorio alguna baldosa dice «Resto normal» sin «Sin confirmar» (`SectionGrid.tsx:42`); el chip de patrón sensitivo no marca que su panel está abierto (revisión de #34–#40, ronda 2).

## Feature
- [ ] UI-F-23 · Recuento distinto del mismo caso — el formulario dice «22 hallazgos alterados» (cuenta campos) y Evolución «11 alterados» (agrupa los músculos y reflejos de un miembro). Usar una sola cuenta, la de signos agrupados (`ui/src/App.tsx`, `evolutionRows`). Visto en UI-F-10.
- [ ] UI-F-24 · Fuerza y reflejos por formulario, demasiado largos en móvil — la sección de fuerza mide 2500 px y cada músculo muestra un solo lado: marcar 3/5 en tibial anterior izquierdo cuesta 5 toques (con el buscador, 4 para todo el pie). Probar una rejilla D / I por músculo. Visto en UI-F-10.
- [ ] UI-F-13 · «¿Por qué no otra localización?» con razones clínicas — hoy lista reglas casi disparadas por número de condiciones que fallan: mesencéfalo (falta III), bulbo medial (falta XII), cerebelo (falta ataxia), sin relación con el caso. Mostrar por nivel lo que lo descarta (ALG-F-11), p. ej. «Corteza: no, la termoalgésica está alterada con la mecanosensibilidad normal y hay nivel sensitivo». Depende de ALG-F-11 (ALG-F-10 hecha en el ruleset 0.14.0: LOC-CTX-012).
- [ ] UI-F-18 · Zonas corporales en Sensibilidad — chips o silueta (cara, brazo, mano, tronco, pierna, pie) sin abrir «Más»; se une con UI-F-09. El dictado debe pasar «hipoestesia en cara y brazo derechos» a zonas: hoy exige un dermatomo o manda al formulario (`ui/src/parse/parser.ts`, sensibilidad por dermatomas). Depende de ALG-F-14.

## Refactor
- [ ] UI-R-03 · Limpieza — código sin uso (`terr`/`sug`/`ScaleTag` en `Result.tsx`, `EVENT` en `when.ts:20`, `openMore` en `MiniMap`, regla anulada en `viewer.css:55`), `<p class="nl-result-loc">` vacío y `.nl-let` sin `aria-hidden` (`ResultCota.tsx`), `.rv-blockh` enfocable en escritorio (`ReviewApp.tsx`) (revisión de #34–#40, ronda 2).
- [ ] UI-R-04 · Cobertura e2e — el primer dibujado a pantalla completa tiene un margen de 30 s que podría tapar una regresión: medir y fijar un presupuesto (`ui/e2e/fullscreen.spec.ts:7`); Rinne/Weber hasta localizar; `smallTapTargets` en dictado de Evolución, menú de archivo y `[data-where]`; `notes.spec.ts` sin «Maniobras, dolor y autonómico». Un fallo único sin explicar en `review-proposal.spec.ts:4` (Pixel 7, 15 s al tocar «Dictar») (revisión de #34–#40, ronda 2).

## Bloqueado: validación clínica
- [ ] UI-C-01 · Preajuste VII «Periférica» frente a «Completa»: ¿«Periférica» debe marcar el cierre ocular débil? Hoy no lo toca (`ui/src/catalog/catalog.ts`, preajustes VII).
- [ ] UI-C-02 · «Respetado» del VPL — puede salir con tacto y dolor normales sin haber explorado vibración ni posición (`ui/src/result/affected.ts`). ¿Basta (revisión de #34–#40, ronda 2).
