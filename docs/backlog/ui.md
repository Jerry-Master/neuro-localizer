# Backlog · ui (formulario, dictado, resultados, e2e)

Ver [README](README.md) para el formato y el flujo. El visor 3D va en [3d.md](3d.md).

## Bug
- [ ] UI-B-02 · El buscador no encuentra «debilidad» (`ui/src/model/search.ts`). Hay que poder llegar a la fuerza por ese nombre.
- [ ] UI-B-03 · Filas con lado: «Normal» solo confirma D — la fila arranca en «D». Pulsar Normal confirma el lado derecho, y el izquierdo sigue prerrellenado (`src: default`) aunque se ve igual («I: Normal», sin «sin confirmar»). El motor lo quita (`stripDefaults`) y «Explora esto» lo sigue pidiendo. Reproducir: Pares craneales → «XII · Atrofia lingual» → Normal (con D) → Localizar. Pasa igual con el tono («Espástico» solo en D si no se elige Bilateral). `FieldRow.tsx` ~170/233. Además, al pulsar una sugerencia, abrir la fila con su lado ya elegido.
- [ ] UI-B-04 · Buscador y espasticidad — «espasticidad» lleva a Ashworth («Espasticidad y otros»), no a «Tono MMII → Espástico», que es lo que usa DRV-UMN-001. «hipertonía» no encuentra nada. «espástico» sí lo encuentra. Relacionado con UI-B-02.
- [ ] UI-B-05 · Hipótesis con el mismo título — médula anterior y médula transversa salen las dos como «Afectación medular bilateral» en «En duda», «¿Por qué no afectación medular bilateral?» y la matriz (94 / 6), y no se distinguen. `hypothesisTitle` (`present.ts:149`) usa solo nivel y lado: añadir el patrón (anterior, transversa…). Caso: ejemplo «anterior_cord_t10».
- [ ] UI-B-06 · La escalera muestra «Sistema nervioso central, lado izquierdo 0 %» en una lesión bilateral (ejemplo «anterior_cord_t10»). Ocultar el peldaño de lado cuando el lado es bilateral.
- [ ] UI-B-07 · El buscador no encuentra búsquedas con lado: «codo derecho» no da nada, solo «codo». Debería entender lado (derecho/izquierdo/bilateral) y llevar al campo de ese lado (`ui/src/model/search.ts`). Visto al probar ALG-B-01.
- [ ] UI-B-08 · El buscador no encuentra «anestesia» ni «vértigo», y «hipoestesia» solo da síndromes, no la sección de sensibilidad. Se pueden añadir como `terms` de la sección (`ui/src/catalog/catalog.ts`, mecanismo de UI-B-02).

- [ ] UI-B-04 · Tras resolver la última pregunta, la revisión dice «119 hallazgos añadidos»: cuenta también los normales por defecto (`ui/src/components/Review.tsx`, `review.added`). Debería contar solo lo añadido/confirmado en esta revisión.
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
- [ ] UI-F-13 · Vías lesionadas y respetadas en la tarjeta del resultado — el motor ya las da en `highlight.regions` (médula anterior: corticoespinal lateral I/D, espinotalámico lateral I/D y astas anteriores, lesionados; grácil I/D, respetados), pero la tarjeta solo dice «Médula anterior T8–T9». Mostrar dos listas, «Afectado» y «Respetado», en palabras clínicas, con el segmento. Hoy solo se ve en el visor 3D.
- [ ] UI-F-14 · «¿Por qué no otra localización?» con razones clínicas — hoy lista reglas casi disparadas por número de condiciones que fallan: mesencéfalo (falta III), bulbo medial (falta XII), cerebelo (falta ataxia), sin relación con el caso. Mostrar por nivel lo que lo descarta (ALG-F-11), p. ej. «Corteza: no, la termoalgésica está alterada con la mecanosensibilidad normal y hay nivel sensitivo». Depende de ALG-F-10 y ALG-F-11.
- [ ] UI-F-15 · Diseño con Claude Design: varias exploraciones y avisos de reevaluación (decisión en README; antes de implementar) — no está claro qué diseño reduce más los clics y las teclas hasta el resultado, ni cuál se entiende mejor a la primera. Explorar y comparar variantes de: (1) cómo anotar en un solo formulario lo visto en varias exploraciones (candidatos: una línea de ayuda «tono, ROT, plantar y esfínteres con el valor más reciente; el resto, lo más alterado», una marca por hallazgo, nada); (2) cómo presentar el aviso `TIME_DEPENDENT` de ALG-F-09, la confianza más baja y el «reevaluar en 1–2 semanas: estos campos» (bloque propio, dentro de «Explora esto» o `NextExams`, en la escalera…). Medir los clics y las teclas con un caso tipo (arteria espinal anterior, días 0 y 7), en escritorio y en móvil. Resultado: canvas con la variante elegida y una entrada de implementación nueva. Depende de ALG-F-09 para el formato del aviso; relacionado con UI-F-10.
- [ ] UI-F-16 · Síndromes como entrada en el buscador (p. ej. «debilidad», «hemiparesia»): elegir uno debe abrir una ventana que pida concretar (lado, segmentos, grado) y rellene los campos correspondientes. Hay que diseñar qué ventana va después. Hoy «debilidad» solo lleva al apartado de fuerza (UI-B-02).

## Refactor

## Bloqueado: validación clínica
- [ ] UI-C-01 · Preajuste VII «Periférica» frente a «Completa»: ¿«Periférica» debe marcar el cierre ocular débil? Hoy no lo toca (`ui/src/catalog/catalog.ts`, preajustes VII).
