# Backlog · ui (formulario, dictado, resultados, e2e)

Ver [README](README.md) para el formato y el flujo. El visor 3D va en [3d.md](3d.md).

## Bug
- [ ] UI-B-01 · En la ventana de revisión del dictado, pulsar el propio término (no «Confirmar») lo marca como confirmado sin aplicar nada. Reproducir: dictar «Trömner positivo izquierdo» y pulsar el chip del término.
- [ ] UI-B-02 · El buscador no encuentra «debilidad» (`ui/src/model/search.ts`). Hay que poder llegar a la fuerza por ese nombre.
- [ ] UI-B-03 · El atajo «nivel en el ombligo» pone T10 en los dos lados (`ui/src/catalog/catalog.ts:263`) — en un Brown-Séquard el nivel termoalgésico es unilateral. Debe preguntar el lado.

## Feature
- [ ] UI-F-01 · Página de revisión de reglas con referencias — `ui/revision.html` (`ui/src/review/ReviewApp.tsx`) ya tiene el rediseño Cota: 3 pestañas (Localización / Signos derivados / Discriminadores), mapa por niveles, familias, «Se activa si…» con caso, veredicto C/O/D, «Siguiente pendiente», «La usan» y export. Falta mostrar en el detalle de cada regla sus citas de `evidence/rules/<id>` (estado confirmada/parcial/corregida, fuente, página). Depende de ALG-F-06 para el formato.
- [ ] UI-F-12 · Revisar la página de revisión en móvil contra el diseño original (una tarea por pantalla: mapa compacto + lista, detalle con veredicto fijo abajo, familias). Diseño: canvas «★ Revisión final» https://claude.ai/artifact/1mNG5bsa39LiBezW768r4y (la carpeta `design-exploration/` con las capturas se borró en 2026-12; están en el historial de git).
- [ ] UI-F-02 · Movimientos anormales y parkinsonismo: temblor de reposo y postural, bradicinesia, corea, distonía, mioclonías, asterixis, pull test. Hoy solo existen como notas del léxico (`ui/src/catalog/medbot-lexicon.ts`).
- [ ] UI-F-03 · Dix-Hallpike y nistagmo posicional. Sacadas, persecución, convergencia y limitación por músculo.
- [ ] UI-F-04 · Maniobras radiculares como campos: Lasègue, Spurling, Tinel, Phalen, Froment, Lhermitte. Hoy son solo notas del dictado. Añadir también dolor y cefalea.
- [ ] UI-F-05 · Cognición: puntuación MMSE/MoCA, delirium y ánimo. La sección de cognición ya existe, pero sin puntuaciones.
- [ ] UI-F-06 · VII con nombre clínico: signo de Bell, lagoftalmos, sincinesias, House-Brackmann, VII bilateral e hipomimia.
- [ ] UI-F-07 · Pupilas y pares craneales: pupila tónica, Argyll-Robertson, parosmia, desaturación de color, fuerza lingual, palilalia.
- [ ] UI-F-08 · Marcha y sistema autonómico: Trendelenburg, congelación de la marcha (freezing) y una sección autonómica.
- [ ] UI-F-09 · Sensibilidad: patrones sensitivos visibles sin abrir «Más», hemicara y Sölder.
- [ ] UI-F-10 · Revisión de la navegación desde el punto de vista del usuario: recorrer la app con 6 tareas clínicas, en escritorio y móvil, contando clics (antiguo «PR G»).
- [ ] UI-F-11 · Comprobar que el texto del chequeo final («secciones no tocadas») dice lo que hace, que es confirmar todos los valores por defecto (`FinalCheck.tsx`).
- [ ] UI-F-13 · Zonas corporales en Sensibilidad — chips o silueta (cara, brazo, mano, tronco, pierna, pie) sin abrir «Más»; se une con UI-F-09. El dictado debe pasar «hipoestesia en cara y brazo derechos» a zonas: hoy exige un dermatomo o manda al formulario (`ui/src/parse/parser.ts:723`). Depende de ALG-F-08.
- [ ] UI-F-14 · Hallazgos graduados que hoy son binarios — comprensión parcial (solo órdenes axiales, imita gestos), respuesta al dolor (retirada, decorticación, descerebración), topognosia (localizar el pinchazo) y parpadeo a la amenaza como campo visual grueso en el paciente que no colabora. Requiere reglas (ALG-F-07). Caso: `algo/fixtures/pending/mca_superior_division_left_day0.exam.json`.

## Refactor

## Bloqueado: validación clínica
- [ ] UI-C-01 · Preajuste VII «Periférica» frente a «Completa»: ¿«Periférica» debe marcar el cierre ocular débil? Hoy no lo toca (`ui/src/catalog/catalog.ts`, preajustes VII).
