# Backlog · ui (formulario, dictado, resultados, e2e)

Ver [README](README.md) para el formato y el flujo. El visor 3D va en [3d.md](3d.md).

## Bug
- [ ] UI-B-04 · Buscador y espasticidad — «espasticidad» lleva a Ashworth («Espasticidad y otros»), no a «Tono MMII → Espástico», que es lo que usa DRV-UMN-001. «hipertonía» no encuentra nada. «espástico» sí lo encuentra. Relacionado con UI-B-02.
- [ ] UI-B-07 · El buscador no encuentra búsquedas con lado: «codo derecho» no da nada, solo «codo». Debería entender lado (derecho/izquierdo/bilateral) y llevar al campo de ese lado (`ui/src/model/search.ts`). Visto al probar ALG-B-01.
- [ ] UI-B-08 · El buscador no encuentra «anestesia» ni «vértigo», y «hipoestesia» solo da síndromes, no la sección de sensibilidad. Se pueden añadir como `terms` de la sección (`ui/src/catalog/catalog.ts`, mecanismo de UI-B-02).
- [ ] UI-B-09 · Tras resolver la última pregunta, la revisión dice «119 hallazgos añadidos»: cuenta también los normales por defecto (`ui/src/components/Review.tsx`, `review.added`). Debería contar solo lo añadido/confirmado en esta revisión.
- [ ] UI-B-11 · En la revisión del dictado, pulsar el chip ya seleccionado de una tarjeta con varias opciones lo deselecciona y resuelve la tarjeta sin añadir nada. Reproducir: dictar «midriasis derecha», en «Tamaño pupilar D» pulsar «Midriasis» (ya marcado): la tarjeta desaparece y no queda el hallazgo. Debería mantener la selección (o pedir otra) y aplicar solo con «Confirmar», como UI-B-01 hace con las de una opción (`ui/src/components/Review.tsx`).
- [ ] UI-B-12 · El atajo «nivel en el ombligo» pone T10 en los dos lados (`ui/src/catalog/catalog.ts`, `q_level_navel`) — en un Brown-Séquard el nivel termoalgésico es unilateral. Debe preguntar el lado.

## Feature
- [ ] UI-F-12 · Revisar la página de revisión en móvil contra el diseño original (una tarea por pantalla: mapa compacto + lista, detalle con veredicto fijo abajo, familias). Diseño: canvas «★ Revisión final» https://claude.ai/artifact/1mNG5bsa39LiBezW768r4y (la carpeta `design-exploration/` con las capturas se borró en 2026-12; están en el historial de git).
- [ ] UI-F-02 · Movimientos anormales y parkinsonismo: temblor de reposo y postural, bradicinesia, corea, distonía, mioclonías, asterixis, pull test. Hoy solo existen como notas del léxico (`ui/src/catalog/medbot-lexicon.ts`).
- [ ] UI-F-03 · Dix-Hallpike y nistagmo posicional. Sacadas, persecución, convergencia y limitación por músculo.
- [ ] UI-F-04 · Maniobras radiculares como campos: Lasègue, Spurling, Tinel, Phalen, Froment, Lhermitte. Hoy son solo notas del dictado. Añadir también dolor y cefalea.
- [ ] UI-F-05 · Cognición: puntuación MMSE/MoCA, delirium y ánimo. La sección de cognición ya existe, pero sin puntuaciones.
- [ ] UI-F-06 · VII con nombre clínico: signo de Bell, lagoftalmos, sincinesias, House-Brackmann, VII bilateral e hipomimia.
- [ ] UI-F-07 · Pupilas y pares craneales: pupila tónica, Argyll-Robertson, parosmia, desaturación de color, fuerza lingual, palilalia.
- [ ] UI-F-08 · Marcha y sistema autonómico: Trendelenburg, congelación de la marcha (freezing) y una sección autonómica.
- [ ] UI-F-16 · El dictado no reconoce el Rinne: «hipoacusia derecha, Rinne negativo derecho» solo rellena la audición (y como `absent`). Hace falta para que la regla LOC-CRS-070 (hipoacusia de conducción) se pueda alcanzar dictando; hoy solo desde el formulario (VIII · Rinne).
- [ ] UI-F-09 · Sensibilidad: patrones sensitivos visibles sin abrir «Más», hemicara y Sölder.
- [ ] UI-F-10 · Revisión de la navegación desde el punto de vista del usuario: recorrer la app con 6 tareas clínicas, en escritorio y móvil, contando clics (antiguo «PR G»).
- [ ] UI-F-17 · Vías lesionadas y respetadas en la tarjeta del resultado — el motor ya las da en `highlight.regions` (médula anterior: corticoespinal lateral I/D, espinotalámico lateral I/D y astas anteriores, lesionados; grácil I/D, respetados), pero la tarjeta solo dice «Médula anterior T8–T9». Mostrar dos listas, «Afectado» y «Respetado», en palabras clínicas, con el segmento. Hoy solo se ve en el visor 3D.
- [ ] UI-F-13 · «¿Por qué no otra localización?» con razones clínicas — hoy lista reglas casi disparadas por número de condiciones que fallan: mesencéfalo (falta III), bulbo medial (falta XII), cerebelo (falta ataxia), sin relación con el caso. Mostrar por nivel lo que lo descarta (ALG-F-11), p. ej. «Corteza: no, la termoalgésica está alterada con la mecanosensibilidad normal y hay nivel sensitivo». Depende de ALG-F-10 y ALG-F-11.
- [ ] UI-F-14 · Diseño con Claude Design: varias exploraciones y avisos de reevaluación (decisión en README; antes de implementar) — no está claro qué diseño reduce más los clics y las teclas hasta el resultado, ni cuál se entiende mejor a la primera. Explorar y comparar variantes de: (1) cómo anotar en un solo formulario lo visto en varias exploraciones (candidatos: una línea de ayuda «tono, ROT, plantar y esfínteres con el valor más reciente; el resto, lo más alterado», una marca por hallazgo, nada); (2) cómo presentar el aviso `TIME_DEPENDENT` de ALG-F-09, la confianza más baja y el «reevaluar en 1–2 semanas: estos campos» (bloque propio, dentro de «Explora esto» o `NextExams`, en la escalera…). Medir los clics y las teclas con un caso tipo (arteria espinal anterior, días 0 y 7), en escritorio y en móvil. Resultado: canvas con la variante elegida y una entrada de implementación nueva. Depende de ALG-F-09 para el formato del aviso; relacionado con UI-F-10.
- [ ] UI-F-15 · Síndromes como entrada en el buscador (p. ej. «debilidad», «hemiparesia»): elegir uno debe abrir una ventana que pida concretar (lado, segmentos, grado) y rellene los campos correspondientes. Hay que diseñar qué ventana va después. Hoy «debilidad» solo lleva al apartado de fuerza (UI-B-02).
- [ ] UI-F-18 · Zonas corporales en Sensibilidad — chips o silueta (cara, brazo, mano, tronco, pierna, pie) sin abrir «Más»; se une con UI-F-09. El dictado debe pasar «hipoestesia en cara y brazo derechos» a zonas: hoy exige un dermatomo o manda al formulario (`ui/src/parse/parser.ts`, sensibilidad por dermatomas). Depende de ALG-F-14.
- [ ] UI-F-19 · Hallazgos graduados que hoy son binarios — comprensión parcial (solo órdenes axiales, imita gestos), respuesta al dolor (retirada, decorticación, descerebración), topognosia (localizar el pinchazo) y parpadeo a la amenaza como campo visual grueso en el paciente que no colabora. Requiere reglas (ALG-F-07). Caso: `algo/fixtures/pending/mca_superior_division_left_day0.exam.json`.

## Refactor

## Bloqueado: validación clínica
- [ ] UI-C-01 · Preajuste VII «Periférica» frente a «Completa»: ¿«Periférica» debe marcar el cierre ocular débil? Hoy no lo toca (`ui/src/catalog/catalog.ts`, preajustes VII).
