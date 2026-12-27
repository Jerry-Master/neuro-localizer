# Changelog del ruleset

Una entrada por PR que cambia `RULESET_VERSION` (ver `versioning.md`). Lote 03 = OK/incierto/incorrecto sobre 81 casos (variante conf).

## 0.27.0 — 2026-12-27
Precisión de la localización tras el cambio a giros (informe de 108 casos, y revisión de MedBot y NeuroQA-3 sobre la PR #65). Motor 0.17.0. Contrato: campo opcional nuevo `parts[].role`, sin subir `SCHEMA_VERSION` (está fijada en el esquema y en los atajos de UI). Pendiente de validación por un neurólogo.
- **Signos específicos y de apoyo** (`algo/src/gyri.ts`): la desviación o paresia de la mirada, el reflejo de prensión, la abulia, la desinhibición, el juicio y las funciones ejecutivas son signos de apoyo. No se nombran en la estructura y su giro sale como candidato, también cuando la propia regla lo dibujaba como lesión (CTX-010 con solo la mirada, QA3-65-04). La afasia transcortical motora sigue apuntando al área motora suplementaria (TAB-GYR-sfg_medial); la prensión pasa a TAB-GYR-sfg_grasp.
- **Un solo nombre** (M-65-01, I-65-01, QA3-65-01): un único giro se nombra solo, con su lado («Giro frontal inferior izquierdo (…)»). Con varios, el prefijo regional se calcula con los lóbulos de los giros nombrados: frontal, frontoparietal, perisilviana frontotemporal, temporoparietal… Nunca «frontal» para un giro temporal o parietal. Las reglas cuyo nombre dice más que una región (alternativas, lesión extensa o dos lesiones) conservan su texto.
- **Afasias** (I-65-02, I-65-03, QA3-65-02, QA3-65-03): solo la afasia sin clasificar conserva la corteza del lenguaje como lesión, y entonces la nombra («corteza perisilviana del lenguaje») y la incluye en `parts`. Las transcorticales y la anómica respetan Broca y Wernicke: esas zonas quedan como candidatas.
- **Sustancia blanca** (QA3-65-04): la parte de la sustancia blanca de la otra extremidad se conserva aunque solo haya signos de apoyo.
- **Ronda 2** (I-65-R2-01): con solo signos de apoyo y sin debilidad de cara ni brazo (CTX-010 con mirada y pierna), el precentral también es candidato y la sustancia blanca se dibuja como posible; ninguna corteza queda como lesión. **Empates** (resto de I-65-01): `structure.region` y el titular del empate usan la región de los giros nombrados, no la de la regla. Concordancia en plural («giro supramarginal y fascículo arcuato izquierdos», M-65-R2-01).
- **Ronda 3** (I-65-R3-01): las afasias transcortical motora, transcortical sensorial, transcortical mixta y anómica dejan Broca y Wernicke como posibles en las dos ramas, también cuando la regla los tiene como lesión propia. Se añaden como posibles sus zonas típicas (por delante o por encima de Broca y área motora suplementaria; alrededor de Wernicke; zonas frontera) y, si no hay giro específico, el nombre lo dice («Corteza frontal izquierda: por delante o por encima del área de Broca, o área motora suplementaria, o sustancia blanca subyacente»).
- **Ronda 4** (M-65-R4-01): el campo ocular frontal y el giro frontal medio quedan como posibles cuando solo hay signos de apoyo, también cuando la regla los dibuja como lesión propia. Con desviación de la mirada y afasia transcortical sensorial, el campo ocular frontal ya no es la única lesión bajo un titular temporoparietal. En la afasia transcortical motora (CTX-003), el frontal medio caudal y rostral son posibles, como el frontal superior.
- **Ronda 5** (detalles para pulir): con dos o tres estructuras el nombre son los giros con su lado, sin prefijo ni bandas («Giro frontal inferior y giro precentral izquierdos»; las bandas siguen en `parts`). Con una afasia transcortical o anómica y giros específicos, el nombre añade la zona posible («…, y posible zona frontal por delante o por encima del área de Broca», I-65-R2-02). Sin ninguna zona cortical segura (regla lateral), la hipótesis es aproximada (máx. 0,6) y el texto avisa de que puede tratarse de más de una lesión o de una zona frontera. Las zonas típicas de la afasia van antes que Broca y Wernicke (M-65-R5-01). La transcortical motora nombra «área motora suplementaria (cara medial)». En la afasia sin clasificar, la ínsula pasa a posible. Nombre de la rama sin giros específicos, sin «o sustancia blanca subyacente» (sigue en 3D y en `parts`).
- **Interfaz** (M-65-02): el grafo de decisión marca como «posible» las partes con `role: "candidate"`.
- Dorados: `left_mca` «Corteza izquierda: giro frontal inferior, giro precentral y giro frontal medio posterior» → «Corteza frontal izquierda: giro frontal inferior y giro precentral»; `mca_global_aphasia` → «Corteza perisilviana frontotemporal izquierda: …»; `mca_superior_sensorimotor_left` → «Corteza frontoparietal izquierda: …»; `broca_isolated` → «Giro frontal inferior izquierdo (…)»; `aca_left_crural` → «Lóbulo paracentral izquierdo (pierna)»; `right_mca_neglect` deja de pintar el frontal medio como lesión. No cambia ningún top-1 ni ninguna confianza.

## 0.26.0 — 2026-12-25
Revisión externa de 0.24.0 y 0.25.0. Motor 0.16.0. Cada punto se reprodujo antes de cambiarlo.
- **Un giro nunca contradice el territorio** (`algo/src/gyri.ts`): cada giro es de la cara medial (ACA) o de la lateral (ACM), y una regla solo nombra los de su territorio. El hallazgo que apunta a la otra cara sigue explicado, sin giro.
- **Afasia en la ACA** (CTX-005): explica la transcortical motora y la anómica, que no localiza. Las perisilvianas (Broca, Wernicke, global, conducción) quedan para la ACM.
- **Afasia perisilviana con paresia de predominio crural** (CTX-001): lesión extensa o dos lesiones (ACM y ACA), con tope 0,6 y la ACA en el diferencial.
- **Afasia transcortical motora aislada** (CTX-003): por delante o por encima del área de Broca, o área motora suplementaria; territorio ACA o frontera ACA–ACM.
- **Broca con defecto campimétrico** (CTX-003): lesión extensa o dos lesiones, con tope 0,6.
- **Afasia fluente con brazo débil o paresia de la mirada** (CTX-001): territorio de la ACM completa, no solo la división inferior.
- **Heminegligencia aislada** (CTX-006): vuelve a decir que también puede ser frontal, de ganglios basales o tálamo.
- **Disociación automático-voluntaria facial**: ya no apunta al giro precentral, porque el dato no dice cuál de los dos movimientos falla.
- **Síndrome vestibular central** (BS-024): no explica una ataxia de los miembros en los dos lados.
- **Reflejo 4+**: tope 0,5 en toda lesión periférica, cono y cola de caballo, sea cual sea el reflejo. Un 3+ en el reflejo de la raíz deja el tope en 0,6.
- **Tipo de afasia no válido**: se trata como «sin clasificar».
- **3D**: la sensibilidad cortical pinta la banda de la mano. El área motora suplementaria sale como candidata, porque el atlas solo tiene el giro entero.

## 0.25.0 — 2026-12-25
La corteza se nombra por giros. Motor 0.15.0. No cambia qué hipótesis salen, ni su orden, ni su confianza.
- **Hallazgo y giro** (`algo/src/gyri.ts`, fuentes en `evidence/tables/TAB-GYR-*.json`): afasia, cara, brazo, pierna, mirada, prensión, abulia, funciones ejecutivas, sensibilidad cortical y negligencia apuntan cada una a su giro.
- **Nombre de la estructura** (CTX-001, 002, 003, 005, 006 y 010): se compone con los giros que tienen un hallazgo. «Corteza frontal perisilviana izquierda» pasa a ser, por ejemplo, «Corteza izquierda: giro frontal inferior (…) y giro precentral (cara, mano y brazo)». Si ningún hallazgo separa giros, sigue el nombre general.
- **Salida**: cada hipótesis cortical lleva `parts`, con el giro y los hallazgos que apuntan a él.
- **3D**: los giros con hallazgo son la lesión; el resto de la corteza de la regla queda como candidata.

## 0.24.0 — 2026-12-25
Quinta ronda de pruebas: una lesión ya no da por explicado lo que está en el otro lado. Motor 0.14.0. Cada fallo se reprodujo antes de cambiarlo.
- **Lado de lo explicado** (campo nuevo `never`): cerebelo (CB-001), AICA (BS-021), Wallenberg (BS-031), mesencéfalo (BS-011), III par (CN-003), VIII par (CN-008), pares bajos (CN-012), seno cavernoso (CN-013), corteza no dominante y parietal (CTX-002, CTX-006), frontal medial (CTX-005, CTX-014) y hemimédula (SC-002) dejan sin explicar los hallazgos del lado contrario.
- **Reflejo 4+**: va en contra de raíz, plexo, nervio, unión neuromuscular, músculo y cono, con tope 0,5. Un 3+ queda sin explicar, porque puede ser normal.
- **Hallazgo incompatible**: una sola lesión con un hallazgo que no puede producir no pasa de 0,6 y sale como aproximada (polineuropatía con nivel sensitivo, miastenia con pérdida sensitiva).
- **Corteza no dominante con afasia** (CTX-002, SUB-006): negligencia y afasia ya no dan «hemiparesia motora pura»; sale la corteza del lado de la negligencia, con la afasia sin explicar.
- **Nervio óptico** (CN-013, VIS-001): una hemianopsia bitemporal u homónima no cuenta como pérdida de un ojo.
- **III par con las dos pupilas dilatadas** (CN-003): se mantiene el III par, con tope 0,6.
- **Textos**: Wallenberg, Brown-Séquard y miastenia no afirman hallazgos que no constan (campo nuevo `text` en las variantes).

## 0.23.0 — 2026-12-25
Correcciones de la cuarta ronda de pruebas, cada una reproducida antes de cambiarla. Motor 0.13.1.
- **Pie caído** (PN-014, nueva): con la hipoestesia registrada por zona y un solo músculo peroneo débil daba «no localizable» en los dos lados. Ahora propone nervio peroneo común o raíz L5, y pide la inversión y la abducción de la cadera.
- **Raíces T1 y L3** (RAD-019 y RAD-031, nuevas): exigen su dermatoma, o dos músculos de nervios distintos.
- **Vértice de la órbita** (CN-013): la desaturación al rojo cuenta como nervio óptico.
- **Lambert-Eaton** (NMJ-002): la miotonía va en contra, aunque haya facilitación.
- **Polineuropatía** (PNP-001): con pérdida solo de vibración y posición y aquíleos sin disminuir, nombra también los cordones posteriores, con tope 0,5.
- **Bulbo medial o médula cervical alta** (BS-037): también con la pérdida de posición o vibración anotada por zonas, en brazo o mano y en la pierna.
- **Orden**: una hipótesis posterior nunca lleva más confianza que la primera.
- **Lados**: con hallazgos simétricos se muestran los dos lados, no solo el izquierdo.
- **Entradas no válidas**: `null`, una lista o un texto dan «datos insuficientes», no una localización.
- **Textos**: Lasègue cruzado con su lado, «ojo derecho», miopatía sin afirmar reflejos no explorados, un solo aviso de fase aguda y sugerencias que nunca comparan una opción consigo misma.

## 0.22.0 — 2026-12-25
Correcciones de la tercera ronda de pruebas, cada una reproducida antes de cambiarla. Motor 0.13.0. El examen gana el campo opcional `signs.maneuvers.facilitation`.
- **Nervio óptico** (CN-013, VIS-001, CRS-021): el defecto pupilar aferente y el defecto de campo cuentan solo en su lado. Uno contralateral ya no convierte el seno cavernoso en vértice de la órbita, y el escotoma del mismo ojo ya no se lee como segunda lesión.
- **Bulbo medial o médula cervical alta** (BS-037): también con la pérdida de posición y vibración registrada como hemicuerpo, si está en el lado débil. En el lado contrario va en contra de la vía corticoespinal (SUB-001).
- **Cola de caballo** (CE-001): el resultado es el mismo con el aquíleo abolido a la derecha o a la izquierda.
- **Afasia** (CTX-001 a 003, SUB-005): solo explican la hemianopsia del lado contrario, y el 3D no pinta la radiación óptica si no corresponde.
- **Wallenberg** (BS-031): explica también la hipoalgesia registrada por zonas del cuerpo.
- **Polineuropatía** (PNP-001): L5 de un lado y S1 del otro son dos raíces. Con la misma raíz en los dos lados y nada más, tope 0,5 y la etiqueta nombra las dos posibilidades.
- **Raíces**: un reflejo vivo de la misma raíz va en contra, con tope 0,5.
- **Miopatía** (MUS-001): la miotonía apoya en vez de restar.
- **Lambert-Eaton** (NMJ-002): la facilitación tras el esfuerzo lo apoya y levanta el tope 0,5.
- **Sugerencias**: si el resultado de la prueba no cambia la primera opción, se dice así; entre los dos lados de una prueba, primero el alterado.
- **«Por qué no otro nivel»**: nunca descarta un nivel que ofrece la primera hipótesis.
- **Textos**: concordancia de género, etiquetas cortas sin paréntesis a medias y temblor de reposo sin afirmar rigidez.

## 0.21.0 — 2026-12-24
Correcciones de una revisión externa, cada una reproducida antes de cambiarla. Motor 0.12.1.
- **Epicono** (SC-013): con aquíleos vivos ya no se propone, porque sus segmentos están dentro de la lesión. Sin signos de primera motoneurona y con aquíleos disminuidos aparece con tope 0,4 junto a raíces y neuropatía motora. La extensión del primer dedo no contaba por un nombre de músculo equivocado.
- **Seno cavernoso** (CN-013): con la mejilla hipoestésica (V2) es seno cavernoso, no fisura orbitaria; con pérdida visual, vértice de la órbita.
- **Vejiga y protuberancia** (BS-038): un VI aislado ya no basta.
- **Bulbo medial** (BS-037): la pérdida de posición o vibración tiene que estar en el lado débil.
- **Miopatía** (MUS-001): los reflejos vivos son incompatibles; antes salía con 0,95.
- **Agujero yugular** (CN-012): si se suma el XII, síndrome de Collet-Sicard.
- **Cuadrantanopsia** (CTX-004): el 3D se centra en la corteza occipital, como el texto.
- **Alexia sin agrafia** (CTX-016): una hemianopsia del lado del hemisferio dominante va en contra.
- **Sensibilidad por zonas**: el patrón cruzado cuenta la cara del otro lado, y las formas «cara y brazo» y «alrededor de la boca» excluyen la zona sacra.
- **Varias exploraciones**: un signo de primera motoneurona solo afecta a la lectura de los reflejos de su mismo lado.
- **«Por qué no otro nivel»**: VIII, IX y X también descartan la médula; se matizan botulismo, Lambert-Eaton y la lesión pequeña de la protuberancia.
- **Wallenberg** (BS-031): el texto en inglés decía «sin debilidad» también en la variante de Opalski.
- **Evidencia**: citas, páginas, conceptos y autores corregidos, una fuente duplicada fusionada y las tablas de músculos iguales al código, ahora con test.

## 0.20.0 — 2026-12-24
Segunda fuente para reglas que tenían una sola o un respaldo parcial. Tres cambian porque la fuente nueva no las apoyaba:
- **Memoria visual** (COG-MEM-MTL-VISUAL): ya no afirma el hemisferio no dominante; señala los dos lóbulos temporales mediales.
- **Lasègue**: un metaanálisis de 2026 le da baja precisión, simple o cruzado. Los pesos bajan a 0,3 y 0,6 y el texto (CRS-093) dice que solo orienta.
- **Parpadeo a la amenaza** (CRS-089): su ausencia también puede venir de la corteza parietal o frontal, no solo de la vía visual.

El resto son citas nuevas en `evidence/`, sin cambio en las reglas.

## 0.19.0 — 2026-12-24
Los campos que solo se anotaban cuentan para localizar (ALG-F-07). Motor 0.12.0. El esquema del examen gana el objeto opcional `signs` y `topognosis` en la sensibilidad cortical; los exámenes anteriores siguen siendo válidos.
- **Reglas propias**: hemibalismo (SUB-010), corea, atetosis o distonía de un lado (SUB-011), asterixis de un lado (SUB-012), vértigo posicional (CN-014), pupila tónica (CN-015) e hipoestesia facial en capas (BS-039).
- **Reglas gruesas** (CRS-080 a 098 y 100 a 103): dan una localización aproximada cuando el signo va solo.
- **Reglas que ya existían**: recogen el signo que les corresponde. El temblor de reposo de un lado basta para el circuito nigroestriatal, con tope 0,6 si va solo (SUB-004) y el nistagmo de convergencia-retracción, para el mesencéfalo dorsal (BS-034).
- **Discriminadores nuevos**: Lasègue y Bragard, Lasègue cruzado, Spurling, Tinel en la muñeca y Phalen, Tinel en el codo, Lhermitte, miotonía y temblor de reposo.
- **Peso**: las maniobras, los síntomas y las puntuaciones pesan la mitad que un signo observado. MMSE < 24 y MoCA < 26 cuentan como cognición alterada.
- **Contexto que solo abre avisos**: cefalea, dolor cervical o lumbar, ánimo y comprensión parcial.
- El prior de los signos meníngeos (CRS-053) se queda en −0,8: son poco sensibles y no focales (ALG-C-03).
- El comodín LOC-CRS-099 se mantiene como último recurso del motor, pero ya no aparece en la página de revisión (ALG-R-03).

Ninguna localización de los casos existentes cambia.

## 0.18.0 — 2026-12-24
Reglas nuevas para patrones que el motor no reconocía (ALG-F-01, F-02, F-13, F-15, F-16, F-17, F-19, F-20, F-21, C-04, C-08 y el epicono de C-05). Motor 0.11.0. Los contratos no cambian.
- **Sensibilidad central por zonas** (signo `sensShape`): cara y brazo sin pierna (CTX-013), boca y mano (SUB-008), pierna con signo cortical (CTX-014), mano cortical que imita un nervio (CTX-015), las dos manos sin posición ni vibración (SC-012) y alrededor de la boca en los dos lados (BS-036). Un déficit anotado solo por dermatomas o nervios nunca las activa.
- **Parálisis facial central**: aislada sigue sin fijar la altura (CN-009); el signo acompañante la fija: con lengua, rodilla capsular (SUB-009); con disartria y mano torpe, protuberancia o cápsula (BS-035); con afasia o negligencia, corteza (CTX-001 y 002 ya no exigen debilidad del brazo).
- **Síndromes sin regla propia**: alexia sin agrafia (CTX-016), agujero yugular (CN-012), seno cavernoso o fisura orbitaria (CN-013, incluye VI con Horner), bulbo medial con lengua normal (BS-037) y epicono (SC-013).
- **Vejiga**: sola, sin signo sacro ni de segunda motoneurona, ya no afirma cola de caballo (tope 0,5). Los reflejos vivos van en contra de la cola. Con mirada horizontal, oftalmoplejía internuclear o VI, protuberancia (BS-038); con piernas débiles y reflejos vivos, médula por encima del cono (SC-014).
- **Un solo signo claro**: oftalmoplejía internuclear, III, IV, VI y hemianopsia homónima localizan solos si nada queda sin explicar (`clearSign`, término nulo 1,25). El resto de reglas no cambia.
- **Horner**: se resalta toda la vía simpática como posible, sin marcar lesión.
- **Varias exploraciones**: un reflejo que vuelve a ser normal no borra la arreflexia previa; si hay signos de primera motoneurona se considera un paso intermedio y no cuenta.
- **Reglas gruesas**: la atrofia y las fasciculaciones van en contra de la vía motora central, y los signos piramidales en contra del sistema periférico. Olfato: prior −0,5.
- **Casos nuevos propios**: `sensory_leg_paracentral_left`, `cortical_hand_left` y `cheiro_oral_thalamus_right`.

Efecto en los casos existentes: `pca_hemianopia_right` pasa a alexia sin agrafia (tenía lectura alterada y escritura conservada). Ninguna otra localización principal cambia.

## 0.17.0 — 2026-12-24
Correcciones al contrastar cada regla con sus fuentes (ALG-F-12, ALG-C-01, C-02 y C-06). Cada cambio está en `evidence/`, con la fuente en contra y qué se hizo.
- **Visión**: una cuadrantanopsia sola apunta primero a la corteza occipital, y después a la radiación (CTX-004). El defecto de campo ya no cuenta como signo cortical en los síndromes profundos; con hemiparesia y hemihipoestesia orienta a la coroidea anterior (SUB-005).
- **Pares craneales**: el VI aislado es nervio o fascículo, no núcleo (CN-006, CRS-026). Con la lengua desviada sin atrofia va primero la vía del hemisferio opuesto (CRS-067 sube a −0,2 y CRS-068 baja a −0,8). Una pupila normal solo tranquiliza si el III es completo (CN-003). Vértigo con sordera brusca: aviso de isquemia de la AICA (CN-008).
- **Tronco**: Wallenberg con debilidad del mismo lado es una sola lesión (variante de Opalski, BS-031). La parálisis de la mirada hacia arriba sugiere mesencéfalo dorsal sin exigir disociación luz-cerca, con tope 0,45 si va sola (BS-034).
- **Médula**: el nivel sensitivo es un límite inferior; la lesión puede ser cervical aunque el nivel sea torácico (SC-001, SC-011). Los esfínteres ya no favorecen al cono frente a la cola de caballo (SC-003).
- **Músculo y unión neuromuscular**: los reflejos algo disminuidos ya no restan; solo la abolición generalizada (`DSC-REFLEXES_ABSENT` sustituye a `DSC-AREFLEXIA`; NMJ-001, MUS-001, MUS-002). La oftalmoparesia va en contra de Lambert-Eaton (NMJ-002).
- **Estado mental**: un reflejo de liberación frontal aislado no localiza (regla nueva CRS-072). CRS-042 ya no recoge praxias, negligencia ni signos corticales y no descarta una lesión focal.
- **Afasia con repetición conservada**: apoya el origen subcortical (`DSC-REPETITION_SPARED`, SUB-002).
- **Tablas**: extensión de muñeca C5–C7, supinación C5–C7, flexor profundo IV–V C7–C8, extensor del primer dedo L5–S1, psoas L1–L4, reflejo flexor de los dedos C7–T1.
- **Casos propios**: `brown_sequard_incomplete_left_sphincters` y los dos casos pendientes de la ACM reproducían casos clínicos de un libro. Se rehace el primero con otros datos, se borran los pendientes y se añade `mca_superior_sensorimotor_left` (parte de ALG-F-16).
- **Más localizaciones posibles en el texto**: CTX-005, 006, 007 y 008; SUB-006 y 007; PN-022 y 061; AUT-001; CRS-003, 012, 020, 024, 041, 045, 062 y 065; COG-MEM-PROC.

Sin cambio, con motivo en `evidence/`: CN-004 y CRS-046 (probables erratas de un libro) y CRS-060/061 (la parálisis de la mirada se ofrece a la vez en protuberancia y hemisferio: empate correcto).

## 0.16.1 — 2026-12-24
Fuentes para todo y sin texto ajeno (X-B-01, parte de ALG-F-20). Ninguna regla cambia de comportamiento.
- **Formato nuevo de `evidence/`**: las citas literales se sustituyen por lo que dice la fuente con palabras propias, y la referencia completa (autores, edición, año, página, DOI o PMID) vive una sola vez en `evidence/sources.json`. También se quitan las citas literales de `docs/medbot-batch-03.md`.
- **Cobertura**: las 192 reglas y signos, los 79 discriminadores, las 17 exclusiones por nivel y las tablas de músculos, reflejos y raíces tienen fuente. La mayoría tiene dos o más obras distintas (cifra exacta en `docs/evidence/index.md`).
- **Fuentes en contra**: quedan anotadas con `stance: contradicts`. Las correcciones van en el PR siguiente.
- **Páginas corregidas** de Blumenfeld: nervio mediano (363), cubital (364), polineuropatía (326) y Parkinson (765).
- **Página de revisión**: muestra si cada fuente apoya, apoya en parte o va en contra, con el apartado.
- **Control**: `algo/scripts/book-overlap.py` busca frases copiadas de los libros locales.

## 0.16.0 — 2026-12-24
Hallazgos bien explicados, bien contados y con su «por qué no» (ALG-B-06, B-08, B-12, B-13, F-11, F-14, F-22, R-04; UI-F-13, UI-F-18). Motor 0.10.0. El contrato `localization` no cambia; el esquema de exploración añade un campo opcional.
- **Zonas del cuerpo** (`/sensory/areas/{modalidad}/{zona}/{lado}`): cara, perioral, hombro, brazo, antebrazo, mano, dedos, tórax, abdomen, muslo, pierna, pie y periné. Anotar «cara y brazo» ya no obliga a elegir un dermatoma o un nervio. Las reglas de raíz, nervio, polineuropatía, silla de montar y hemisferio las leen (`algo/src/sensory.ts`). El formulario tiene el grupo «Zonas del cuerpo» y el dictado las entiende.
- **Hemisferio** (`LOC-CTX-001`, `LOC-CTX-002`, `LOC-SUB-002`, `LOC-SUB-003`, `LOC-SUB-005`): explican la sensibilidad de la cara, el patrón hemicorporal de su lado y el resumen por modalidad. Un ictus facio-braquial ya no sale como «corteza + raíz C7».
- **`LOC-CTX-001`, `LOC-CTX-002`** disparan también con debilidad solo del brazo, y `LOC-CTX-002` con hemiplejia proporcionada sin signos piramidales. Antes, afasia de Broca con paresia de cara y brazo derechos daba «raíz C7 + raíz C5».
- **Raíces**: el lenguaje, la negligencia, la paresia facial inferior y el defecto campimétrico son incompatibles.
- **`LOC-CE-001`** explica la atrofia y las fasciculaciones de las piernas.
- **`LOC-SC-004`**: aquíleos abolidos con hipoestesia distal en ambos pies son incompatibles; con reflejos rotulianos vivos sale «mielopatía cervical + polineuropatía».
- **Multifocal**: un solo hallazgo suelto no crea una segunda enfermedad si el miembro que lo explica trata sobre todo de otra cosa; queda «sin explicar». Los discriminadores positivos cuyos hallazgos ya explica la otra lesión no suman. Se probó a contar `/mental_status/**` y `/cranial_nerves/**` como cobertura amplia y se descartó: partía en dos una lesión perisilviana con hemianopsia, que la corteza sí explica.
- **Siguiente exploración**: un resultado simulado que la primera hipótesis no explica ya no suma ganancia.
- **«¿Por qué no otro nivel?»** (`algo/src/why-not.ts`): 17 exclusiones clínicas por nivel, con los hallazgos del paciente. Las reglas casi cumplidas quedan plegadas debajo.
- **Matriz de evidencia**: muestra siempre los hallazgos que ninguna hipótesis explica.
- **Dorados**: ninguno cambia. La referencia de familias se regeneró: las reglas de nervio y raíz tienen globs de zona nuevos.
- **Pruebas**: `algo/test/explica.test.ts`, `ui/test/areas.test.ts`.

## 0.15.0 — 2026-12-23
Signos que cambian con el tiempo (ALG-F-09 d, UI-F-14). Subida menor porque hay un tope global nuevo. Motor 0.9.0, contrato `localization` 0.5.0. Una regla cambiada, ninguna añadida ni eliminada. Decisión: `decisions.md` D-0.15.0.
- **Cambiada** (1): `LOC-CTX-001` dispara también con afasia y hemiparesia contralateral **proporcionada**, aunque aún no haya signos piramidales. Antes un ictus agudo flácido con afasia solo daba la región estriatocapsular. Fuente: Blumenfeld 3e Tabla 10.1, p. 398 (`evidence/rules/LOC-CTX-001.json`).
- **Aviso `TIME_DEPENDENT`** (sustituye a `SPINAL_SHOCK_POSSIBLE`): sale con una lesión central en cabeza y un miembro débil con hipotonía o arreflexia y sin signos piramidales **en el lado que esa lesión afecta**, o con la cola de caballo en cabeza y paraparesia flácida de ambas piernas. Lleva la lectura hecha, qué cambiaría, qué reexplorar y el plazo (7–14 días). En una lesión medular solo cuentan las piernas: los brazos flácidos pueden deberse al asta anterior del nivel. Evidencia: `evidence/temporal/TIME_DEPENDENT.json`.
- **Tope 0,8** mientras la flacidez pueda ser fase aguda. No se aplica a la cola con anestesia en silla de montar: tiene un signo de raíz propio y no depende de la flacidez (se conserva el 0,95 revisado en los PR #28 y N15). Tampoco a una lesión encefálica con un signo que no depende de la flacidez (lenguaje, negligencia, campo visual, oculomotor, parálisis facial central): un Weber agudo flácido conserva 0,95 y sale el aviso. Mientras hay tope, ningún peldaño de la escalera lo supera, tampoco el de sistema.
- **Varias exploraciones fechadas** (`localizeSeries`, `algo/src/series.ts`): una sola localización con el último valor de tono, reflejos y esfínteres; en el resto, el último valor alterado aunque ya se haya recuperado; nivel sensitivo, el más alto. Cada cambio sale como peor, mejor, esperable o nuevo. Esperables: `SPINAL_SHOCK_END`, `FLACCID_PHASE_END`, `LATE_LMN_SIGN` (atrofia ≥ 21 días, fasciculaciones ≥ 7), `LATE_OPTIC_ATROPHY` (≥ 28 días), `LATE_AREFLEXIA`. El paso por un valor normal entre la fase flácida y la espástica no rompe lo esperable. Un inicio posterior a la primera exploración se rechaza.
- **Inicio conocido**: pasadas 12 semanas la flacidez no se atribuye a shock (`FLACCID_PERSISTS`) y la cola deja de tener tope. Se cuenta por miembro, desde la primera exploración en que está flácido; desde el inicio solo si ya lo estaba en la primera.
- **Dorados** previos: ningún top-1 ni confianza cambia. En `asa_infarct_day0_flaccid` y `cauda_equina_symmetric_central_disc` cambia o se añade el aviso. Nuevo `stroke_acute_flaccid_right` (LOC-CTX-001 0,79, LOC-SUB-002 0,21; con 0.14.1: LOC-SUB-002 0,95). Series nuevas: `cord_shock_to_spastic` (0,80 el primer día → 0,95 a los 14 días), `left_frontal_progressive`, `stroke_aphasia_recovered`.
- **Banco**, sobre los mismos 863 casos: ECE 0,083 → 0,079, Brier 0,109 → 0,108, precisión al responder 0,842 sin cambios. Con el dorado nuevo (879): 0,082 / 0,110 / 0,839.
- **Pendiente de validación clínica**: el tope y qué signos lo levantan, las 12 semanas, los umbrales de atrofia y fasciculaciones, y el reparto corteza/estriatocapsular en el ictus flácido (ALG-C-09).
- **Pruebas**: `algo/test/temporal.test.ts` y `algo/test/pr33-review.test.ts` (los 14 tests de la revisión fallaban antes de corregir).

## 0.14.1 — 2026-12-15
Correcciones de la revisión del PR #29 (NeuroAlgo `pr-29-neuroalgo.md` B1, I1–I3; MedBot `pr-29-medbot.md` B-1, I-2, I-5, I-8). Motor 0.8.0 sin cambios. Sin cambios de contrato.
- **Cambiadas** (6):
  - `LOC-CTX-012`: tope 0,6 y aproximada; sube a 0,95 solo con ≥ 2 signos frontales independientes (liberación frontal y un hallazgo ejecutivo/mental, p. ej. abulia). Antes un reflejo de prensión aislado daba «corteza frontal medial bilateral» 0,95 y la médula 0,03. Explica también la sensibilidad (`/sensory/regions/**`, `/sensory/overall/**`): una sola lesión parasagital con hipoestesia de piernas ya no se parte en «médula + corteza».
  - `LOC-SC-011`: exige signos de primera motoneurona en ambas piernas (un signo esfinteriano solo ya no basta: una cola de caballo flácida con S3–S5 normales salía «médula torácica 0,70»). Los hallazgos supraespinales (habla, nervios craneales, estado mental, dismetría de brazos) son incompatibles y la limitan a 0,3 aproximada.
  - `LOC-CTX-005`: «la otra pierna claramente débil» pasa de ≤ 4/5 a ≤ 3/5 (`weakIn maxBase: 3`); un 4/5 contralateral ya no descarta la corteza ACA.
  - `LOC-CE-001`: respeto sacro −2 → −0,5 (la forma incompleta conserva S3–S5).
  - `LOC-SC-003` y `LOC-SC-006`: sin cambio de peso; cambia lo que cuenta como respeto sacro (predicado).
- **Predicado `sacralSparing`**: exige S3–S5 normales en ambos lados (≥ 2 segmentos de una misma modalidad); una sola casilla S3 no cuenta. No cuenta si el tono anal o la contracción anal voluntaria están reducidos/abolidos, ni si el reflejo anal o bulbocavernoso lo están (la definición ASIA no es solo sensitiva).
- **Dorados**: ningún top-1 cambia. `spastic_paraparesis_no_level` solo cambia el texto de SC-011; `parasagittal_meningioma` conserva LOC-CTX-012 0,95 (prensión + abulia) y SC-011 pasa a 0 por incompatibilidad con la abulia; en `cauda_equina_symmetric_central_disc` SC-011 deja de aparecer.
- **Pruebas**: `algo/test/pr29-blockers.test.ts` (9 tests; 7 fallaban en 0.14.0, ver `/workspace/reviews/fix-blockers-pr29.md`).
- **Lote 03**: 75 OK / 6 inciertos / 0 incorrectos, sin cambios.
- **Documentación alineada con el motor actual** (la entrada 0.14.0 de abajo describe el estado de entonces): `brown_sequard_incomplete_left_sphincters` da hoy LOC-SC-002 «Hemimédula izquierda T8–T9» 0,79, con la transversa SC-001 0,21 como segunda (cambio de 0.12.1, incorporado al rebasar sobre #27), no LOC-SC-001; `asa_infarct_day7_spastic` da hoy LOC-SC-005 0,70, igual que el ASA del día 0 (N15, 0.13.1), no 0,80.
- **Pendiente de MedBot**: todos los topes y pesos (CTX-012 0,6; SC-011 0,3; CE-001 −0,5) son criterio de revisión. No aplicado: MedBot I-1 (SC-011/CTX-012 no se disparan con `SIGN.DISSOCIATED_POSTERIOR_COLUMN`), I-3 (contracción voluntaria y esfínter fecal blandos en CTX-012), I-9 (prior de CTX-012).

## 0.14.0 — 2026-12-12
Médula frente a cola de caballo, segunda parte: médula sin nivel, paraparesia parasagital y respeto sacro (ALG-B-07, ALG-F-08, ALG-F-10, ALG-B-06 en parte, ALG-F-16 en parte). Motor 0.8.0.
- **Nuevas** (2):
  - `LOC-SC-011`: paraparesia con signos de primera motoneurona en ambas piernas (o disfunción de esfínteres), brazos explorados normales y sin nivel → médula torácica, altura abierta T1–T12, tope 0,7; pide el nivel sensitivo. Si hay pérdida termoalgésica con tacto conservado no dispara: eso lo cubre LOC-SC-005. Fuente: Blumenfeld 3e pp. 245–246 (`evidence/rules/LOC-SC-011.json`).
  - `LOC-CTX-012`: corteza frontal medial bilateral (ambos lóbulos paracentrales), prior −1. La liberación frontal apoya (+1,5); un nivel sensitivo, la pérdida termoalgésica con tacto conservado, la silla de montar o el tono anal reducido son incompatibles. Fuente: Blumenfeld pp. 245–246, 294, 68 (`evidence/rules/LOC-CTX-012.json`).
- **Cambiadas** (4):
  - `LOC-CTX-005`: la otra pierna claramente débil es contradicción fuerte; ya no se empareja consigo misma del otro lado como «multifocal».
  - `LOC-CE-001` y `LOC-SC-003`: respeto sacro −2.
  - `LOC-SC-006`: respeto sacro +0,5. Fuente: Blumenfeld p. 292.
- **Discriminadores nuevos**:
  - `DSC-SACRAL_SPARING`: S3–S5 explorados normales con déficit en las piernas o por debajo de un nivel.
  - `DSC-BILAT_UMN_LEGS`.
- **Motor 0.8.0** (ALG-B-06, primera mitad): con una hipótesis bilateral o de línea media, `nextExams` propone también el plantar y el tono de ambas piernas.
- **Dorados nuevos** (5):
  - `spastic_paraparesis_no_level`: LOC-SC-011, 0,70. Antes: ninguna regla medular.
  - `parasagittal_meningioma`: LOC-CTX-012, 0,95. Antes: «corteza frontal medial» de un lado emparejada con la del otro.
  - `asa_infarct_day7_spastic`: LOC-SC-005, 0,80. Es la pareja del dorado del día 0 y da la misma localización.
  - `central_cord_sacral_sparing`: LOC-SC-006, 0,77. Sin el respeto sacro daba 0,63.
  - `brown_sequard_incomplete_left_sphincters`: pasa de pendientes a dorado. LOC-SC-001, una sola lesión transversa.
- **Dorados existentes**: ningún top-1 cambia. En `guillain_barre` y `guillain_barre_early_reflexes_kept` la segunda opción, LOC-CTX-005, pasa a tener contradicción fuerte. En `cauda_equina_symmetric_central_disc` la segunda opción pasa a ser LOC-SC-011, con confianza 0.
- **Banco**: sobre los mismos 46 casos, ECE 0,077 → 0,072, Brier 0,100 → 0,098 y precisión al responder 0,877 sin cambios. Sobre las perturbaciones de los 5 dorados nuevos, el ruleset 0.13.0 daba ECE 0,278 y precisión 0,54; el 0.14.0 da 0,089 y 0,67. De los fallos que quedan:
  - Si la perturbación quita la sensibilidad, el ASA del día 7 sale como «médula torácica»: sin la disociación no se puede saber que es anterior.
  - Una hipoestesia C8 añadida como ruido lleva la paraparesia a la médula cervical.
  - Si se borra casi todo el Brown-Séquard, gana la cola.
- **Lote 03**: 75 OK / 6 inciertos / 0 incorrectos, sin cambios.

## 0.13.1 — 2026-12-15
- **N15 (verificación MedBot de 0.13.1):** una pérdida solo termoalgésica con tacto normal (vibración/posición pueden no estar exploradas) y sin silla de montar ya no libera a la cola de caballo: nuevo `dissocPT`, y `LOC-CE-001` queda aproximada con tope 0,6 (N15 y calcetín solo termoalgésico + retención: CE 0,94 → 0,60 `low_confidence`; la cola con silla de montar solo pinchazo sigue 0,95). `LOC-SC-005` sin nivel y **sin regiones sensitivas** baja de 0,80 a 0,70 (dorado ASA día 0: 0,80 → 0,70); con regiones compatibles sigue 0,80. Ruleset sigue en 0.13.1.
- **N15, ronda 2 (MedBot tras el arreglo N15):** la rama sin nivel de `LOC-SC-005` admite también `dissocPT` con distribución compatible con la médula, debilidad proximal bilateral y vibración/posición no alteradas (pueden no estar exploradas); si vibración/posición no se exploraron: tope 0,6, aproximada y prior −1,5, de modo que N15 queda en empate `low_confidence` «Cola de caballo o médula anterior torácica, altura no determinable» (0,48/0,48). N24 (calcetín solo termoalgésico) sigue cola aproximada 0,60: el patrón en calcetín no es medular. Escalera: el peldaño de estructura (y los de nivel/lado/región) de un líder aproximado con tope ya no supera su confianza (N24: 0,94 → 0,60); el fallo venía de `!approxTop` en `engine.ts` (0.9.2) y existe igual en main y en #27.
Correcciones de la revisión de la PR #28 (NeuroAlgo + MedBot; `docs/decisions.md` D-0.13.1). Subida de parche: ningún top-1 de los dorados cambia (los disparadores se estrechan, no se amplían).
- **`sttOnly`** (pérdida termoalgésica con tacto, vibración y posición conservados): ahora exige las tres modalidades **exploradas y normales** (antes «sin explorar» pasaba como «conservada») y una distribución compatible con la médula (`cordDistribution`): no silla de montar, no patrón en calcetín, no territorios nerviosos, no solo dermatomas L5–S5 (patrón de raíces), no un solo lado. Sin regiones (solo `overall`) la distribución es desconocida y se acepta, como antes.
- **`LOC-SC-005` sin nivel** (altura abierta): además de `sttOnly`, exige debilidad proximal (cadera/rodilla) en ambas piernas (`legWeakProx`). Una cola de caballo incompleta con pinchazo alterado y tacto normal en silla de montar ya no sale como «médula anterior torácica 0,80» (antes: cola 0,95 → 0,03). El título pasa a «Médula anterior torácica, altura no determinable» (el titular ya no pierde la salvedad).
- **`pyramidalSolid`** (≥1 signo fuerte —plantar extensor, espasticidad, clono sostenido— o ≥2 de apoyo por lado) sustituye a `anyPyramidal` en `centralMarker` y en el `incompatible` de `LOC-CE-001`: un reflejo bicipital 3+ aislado o un Hoffmann aislado ya no baja la cola de caballo de 0,95 a 0,50. `anyPyramidal` se conserva para el resto de reglas.
- **`LOC-PNP-002` con reflejos conservados**: exige debilidad proximal **y** distal en ambas piernas (`legWeakProx` con `distal`) y prior −1,5 (antes −0,5; MedBot I-2, juicio de revisión). `M04_miopatia_proximal`: **0,66 → 0,95** (el 0,66 de 0.13.0 era un efecto no declarado; el CHANGELOG decía «sin cambios»); un pie caído bilateral con reflejos normales deja de recibir la hipótesis de polirradiculoneuropatía.
- **Aviso `SPINAL_SHOCK_POSSIBLE`**: el texto ya no dice «con nivel sensitivo» (se dispara también sin nivel). Mismo código; cambia el texto en `i18n.ts` y `ui/src/result/present.ts`.
- **Lote 03**: 75 OK / 6 inciertos / 0 incorrectos, sin cambios. Dorados: solo cambian el título/aviso de `asa_infarct_day0_flaccid` y el prior interno de `guillain_barre_early_reflexes_kept` (top-1 y confianza iguales).
- **Límite conocido**: con solo `overall` (sin regiones) y piernas débiles proximales, pinchazo alterado y el resto conservado, la distribución es desconocida y `LOC-SC-005` sigue dando 0,80; pedir regiones/nivel es la sugerencia ya existente.

## 0.13.0 — 2026-12-12
Médula frente a cola de caballo, primera parte: los marcadores centrales mandan sobre la flacidez (ALG-B-03, B-04, B-05, B-07, ALG-F-09 a–c). Subida menor porque cambian disparadores (LOC-SC-005, LOC-PNP-002, DRV-RAD-008) y el significado clínico de LOC-CE-001.
- **Nuevo predicado** `centralMarker`: nivel sensitivo por encima de L2, pérdida termoalgésica con tacto, vibración y posición no alteradas (`sttOnly`), cualquier signo piramidal, parálisis facial central o afasia. Con él, la hipotonía y la hipo/arreflexia pueden ser shock medular o cerebral (Blumenfeld 3e pp. 239, 286) y no cuentan como segunda motoneurona: `DSC-PATELLAR_REDUCED`, `DSC-LEG_AREFLEXIA` y `DSC-LMN_BILATERAL_NO_UMN` no se disparan, y tampoco el signo polirradicular.
- **Cambiadas** (4):
  - `LOC-CE-001` explica la hipotonía de las piernas (B-04). Cada signo piramidal es un hallazgo incompatible (antes solo el plantar extensor, −3) (B-07; p. 246). La pérdida termoalgésica con tacto conservado pesa −3 (B-03; p. 292). El texto ya no dice «asimétrica» siempre (`evidence/rules/LOC-CE-001.json`).
  - `LOC-SC-005` dispara también sin nivel si el tacto, la vibración y la posición no están alterados y ambos brazos se exploraron sin debilidad: «Médula anterior torácica (altura no determinable)», tope 0,8, pide el nivel (B-03; pp. 245, 286, 292; `evidence/rules/LOC-SC-005.json`). Motor 0.7.1: el tramo «transverse» sin nivel usa la altura abierta T1–T12, como la hemimédula.
  - `LOC-PNP-002` dispara también con debilidad simétrica de las piernas, reflejos normales y sin marcador central ni signo piramidal: aproximada, prior −0,5, tope 0,5; los reflejos conservados son contradicción blanda (F-09 c; Leonhard 2019). La pérdida termoalgésica con tacto conservado pesa −2 (`evidence/rules/LOC-PNP-002.json`).
  - `DRV-RAD-008` (signo polirradicular): una pierna solo cuenta sin signos de primera motoneurona y, si se exploraron sus reflejos, con alguno disminuido; nunca con marcador central (B-07).
- **Discriminadores**: `DSC-THORACIC_LEVEL` pasa de «por encima de L1» a «L1 o por encima» (primer segmento alterado; B-05, p. 332).
- **F-09 b** comprobado sin cambios: ninguna regla cuenta la atrofia, las fasciculaciones o la palidez papilar *ausentes* en contra (test en `algo/test/spinal.test.ts`).
- **Dorados nuevos** (3): `asa_infarct_day0_flaccid` (LOC-SC-005 0,80; antes multifocal «cola + nervios periféricos»), `cauda_equina_symmetric_central_disc` (LOC-CE-001 0,95: la cola sigue ganando con debilidad simétrica), `guillain_barre_early_reflexes_kept` (LOC-PNP-002 0,50 aproximada; antes multifocal «corteza frontal medial bilateral» 0,95).
- **Dorados existentes**: ningún top-1 cambia. `brown_sequard_right_t8`: LOC-SC-001 0,02 → 0,06 (ya no le resta la «arreflexia» de un rotuliano 2+ frente a 4+). Cambian textos y citas en `cauda_equina`, `conus_medullaris`, `guillain_barre`, `transverse_myelitis_t6`.
- **Lote 03**: 75 OK / 6 inciertos / 0 incorrectos, sin cambios.
- **Banco**: la semilla de las perturbaciones es ahora por caso (`algo/test/bench.ts`), así que añadir un dorado ya no cambia las perturbaciones de los demás. `test/frame-null.test.ts` guarda su examen en `test/data/frame-left-mca-partial.json`. Con el banco nuevo y los mismos 43 casos de antes: ECE 0,082 → 0,080, Brier 0,099 → 0,096, precisión al responder 0,874 → 0,876. Con los 46 casos: el ruleset 0.12.0 daría ECE 0,112 (suspende el umbral de 0,10); el 0.13.0 da 0,077, con precisión 0,877.
- **LOC-CE-001** con marcador central queda aproximada con tope 0,5: sin una regla medular que dispare, la cola llegaba a 0,95 por falta de rival. **LOC-PNP-002**: la silla de montar pesa −1,5. Es un patrón de raíces sacras o cono (hipoestesia S2–S5, Blumenfeld p. 332). El Box 1 de Leonhard 2019 no la menciona: lo que cita como motivo de duda es la disfunción vesical o intestinal al inicio y un nivel sensitivo neto. El peso es criterio de revisión.

## 0.12.1 — 2026-12-15
Revisión del PR #27 (ALG-B-09/10/11, motor 0.7.0): la guarda «una lesión que lo explica todo gana a dos» ocultaba segundas lesiones reales. Subida de parche (`docs/versioning.md`): se añade una cláusula incompatible y se ajusta qué explica una regla y su tope, sin cambiar el top-1 de ningún caso dorado. Todo ⚑ pendiente de MedBot.
- **Cambiadas** (5):
  - `LOC-CTX-001`, `LOC-CTX-002`, `LOC-CTX-003`: un defecto campimétrico **no homónimo** (bitemporal, binasal, monocular, escotoma central, altitudinal, constricción) es hallazgo **incompatible** con la corteza: ya no lo «explica» (el quiasma y el nervio óptico no son corteza; la hemianopsia y la cuadrantanopsia homónimas sí). Fuente: `evidence/rules/LOC-VIS-002.json` (Blumenfeld, quiasma → bitemporal), con nota en las tres fichas.
  - `LOC-SC-002`: con afectación esfinteriana (hemisección **incompleta**) también explica los esfínteres y la paresia leve contralateral de las piernas, y tope 0,80. Antes SC-001 (transversa) «explicaba más» y salía «médula transversa 0,95» sin lado. Sin cita específica ⚑.
  - `LOC-BS-021` (AICA): sin otro hallazgo pontino lateral (hipoacusia VIII o marcha vestibular, V sensitivo ipsilateral, Horner, pérdida termoalgésica contralateral) la regla queda con tope **0,60** y «aproximada» (`low_confidence`). VII periférico + ataxia ipsilateral es compatible con AICA pero no basta para 0,95 (VP, ALG-B-14; antes: Bell + ataxia con exploración mínima → AICA 0,95). Con uno o más de esos hallazgos, sin cambios (el dorado `aica_right` sigue 0,95). ⚑ pendiente de MedBot.
- **Motor** (sin versión de reglas): los `explains` de cobertura amplia (`/motor/**`, `/reflexes/**`, `/sensory/**`, `/coordination/**`, `/gait/**`) ya no cuentan como «explicado» para la guarda multifocal; la guarda se evalúa durante la búsqueda (un par sin hallazgos propios no oculta a uno que los tiene); una lesión única que solo gana por la guarda queda **en disputa** (`SINGLE_LESION_CONTESTED`, tope 0,60, `low_confidence`).
- **Dorados**: top-1 sin cambios. `anterior_cord_t10` (SC-005 0,94 → 0,93; unknown_mass 0 → 0,01) y `transverse_myelitis_t6` (la segunda hipótesis, con confianza 0, pasa de CE-001 a SC-002 izquierda).
- **Lote 03**: 75/6/0 sin cambios (las dos variantes).

## 0.12.0 — 2026-12-08
ALG-F-04: el caso de Bálint del lote 03 (C19) deja de ser «incierto». Subida menor porque se añade una regla (`docs/versioning.md`).
- **Añadida** (1):
  - `LOC-CTX-011` tríada de Bálint completa (simultanagnosia + ataxia óptica + apraxia ocular) → corteza parieto-occipital dorsolateral bilateral, regla específica (Blumenfeld 3e KCC 19.12 p. 925; `evidence/rules/LOC-CTX-011.json`). Los rasgos sueltos siguen en la regla aproximada `COG-VIS-BALINT` (Blumenfeld: pueden aparecer aislados sin el síndrome completo).
- **Dorados**: única salida esperada distinta, `cognition/balint_bilateral_parietooccipital`: antes `low_confidence`, COG-VIS-BALINT 0,50 (CRS-042 difusa 0,24); ahora `localized`, LOC-CTX-011 0,94, con ambos hemisferios resaltados. Resto de top-1 sin cambios.
- **Lote 03**: C19 incierto → OK.

## 0.11.0 — 2026-12-08
ALG-F-03: sugerencias de la revisión batch-02 sobre las reglas de reserva (`LOC-CRS-*`). Subida menor porque se añaden tres reglas (`docs/versioning.md`). Sin cambios en el top-1 de los casos dorados; única salida esperada distinta: `cognition/abulia_medial_frontal` (CRS-045 sigue primera, 0,41 → 0,42, porque CRS-044 baja). Lote 03 sin cambios.
- **Añadidas** (3):
  - `LOC-CRS-069` papiledema bilateral → hipertensión intracraneal (difusa, prior −0,3). Antes: CRS-021 izquierda y derecha (nervio óptico de cada lado); ahora: solo CRS-069 (Blumenfeld cap. 3 p. 76, KCC 5.3 p. 144; `evidence/rules/LOC-CRS-069.json`).
  - `LOC-CRS-070` Rinne negativo → oído externo o medio ipsilateral (hipoacusia de conducción). Antes: CRS-032 (nervio VIII); ahora: CRS-070 (Blumenfeld KCC 12.5 p. 528; `evidence/rules/LOC-CRS-070.json`).
  - `LOC-CRS-071` reflejo nauseoso disminuido aislado → IX–X ipsilateral con prior −0,6 (antes CRS-033 con −0,3) (Blumenfeld pp. 62, 539; `evidence/rules/LOC-CRS-071.json`).
- **Cambiadas** (5):
  - `LOC-CRS-021` no dispara por papiledema si es bilateral (sí por agudeza, DPAR o campo monocular) (`evidence/rules/LOC-CRS-021.json`).
  - `LOC-CRS-032` la hipoacusia con Rinne negativo del mismo lado ya no la dispara; un signo vestibular sí (`evidence/rules/LOC-CRS-032.json`).
  - `LOC-CRS-033` exige paladar débil; el reflejo nauseoso solo pasa a CRS-071 (`evidence/rules/LOC-CRS-033.json`).
  - `LOC-CRS-050` excluida si hay debilidad < 4/5 en el mismo lado (como DRV-CRB-001) (Blumenfeld cap. 3 p. 70; `evidence/rules/LOC-CRS-050.json`).
  - `LOC-CRS-044` prior 0 → −0,3 (la disfunción ejecutiva la imitan lesiones alejadas del lóbulo frontal; Blumenfeld KCC 19.11, Tabla 19.12, p. 921; `evidence/rules/LOC-CRS-044.json`).
- **Sin aplicar**: «liberación frontal −1» (redacción original perdida; no está claro si es el prior de CRS-042 o una regla aparte) → ALG-F-12 en el backlog.
- Tests: `algo/test/coarse.test.ts` (5 tests ALG-F-03).

## 0.10.1 — 2026-12-08
ALG-B-02: la midriasis aislada ya no dispara a la vez CRS-024 y CRS-038. Sin cambios en el top-1 de los casos dorados (salidas esperadas idénticas).
- **Cambiadas** (1): `LOC-CRS-024` (III par grosero) exige reflejo fotomotor/acomodación alterados, paresia del III, ptosis completa o midriasis + ptosis; la midriasis con reflejo normal queda solo en `LOC-CRS-038` (anisocoria aislada) (Blumenfeld KCC 13.5, Tabla 13.3; `evidence/rules/LOC-CRS-024.json`).
- Tests: `algo/test/coarse.test.ts` (midriasis sola, midriasis arreactiva, midriasis + ptosis parcial).

## 0.10.0 — 2026-12-07
Evidencia para las 81 reglas específicas (`docs/evidence/index.md`). Lote 03: 69/12/0 → **74/7/0**.
- **Añadidas** (1): `LOC-CTX-010` mirada hacia el lado hemiparético + hemiparesia → corteza frontal contralateral (Blumenfeld KCC 13.10; `evidence/rules/LOC-CTX-010.json`).
- **Añadidas**: `LOC-VIS-001` nervio óptico (pérdida monocular / DPAR), `LOC-VIS-002` quiasma (bitemporal) (Blumenfeld KCC 11.2).
- **Cambiadas**: `LOC-CTX-004` respeto macular y cuadrantanopsias como discriminadores (antes se abstenía a 0,34; ahora 0,95). `LOC-SUB-002` texto (afectación cortical probable). `LOC-PNP-002` con sensibilidad normal → aproximada, tope 0,5 (GBS motor vs Lambert-Eaton). `LOC-BS-023` acepta la paresia de la mirada horizontal hacia el lado de la lesión (Foville; antes solo en el texto). Antes: cápsula 0,95 con la mirada sin explicar; ahora: protuberancia 0,93 (`evidence/rules/LOC-BS-023.json`).
- Discriminadores nuevos: `DSC-VF_MACULAR_SPARING`, `DSC-VF_QUADRANTANOPIA`, `DSC-VF_BITEMPORAL`, `DSC-VF_MONOCULAR`, `DSC-RAPD_SAME`.
- Tests: `algo/test/gaze-hemiparesis.test.ts`; totales del lote 03 actualizados.

## 0.9.2 — 2026-12-05 (5bab0e8)
Sobreconfianza: brazo aislado, brazo+piramidal, empates (D-0.9.2). Lote 03: 69/12/0.

- **Añadidas** (3): `DRV-MOT-006`, `LOC-CTX-009`, `LOC-SC-010`
- **Cambiadas** (15): `LOC-AUT-001`, `LOC-AUT-002`, `LOC-BS-040`, `LOC-CTX-005`, `LOC-NMJ-003`, `LOC-PLX-010`, `LOC-PNP-002`, `LOC-RAD-015`, `LOC-RAD-016`, `LOC-RAD-017`, `LOC-RAD-018`, `LOC-SC-002`, `LOC-SC-008`, `LOC-SC-009`, `LOC-SUB-001`

## 0.9.1 — 2026-12-05 (6a50e07)
NeuroQA Brown-Séquard/Wallenberg + revisión MedBot 0.9.0 (D-0.9.1). Lote 03: 69/12/0.

- **Añadidas** (2): `LOC-SC-008`, `LOC-SC-009`
- **Cambiadas** (10): `LOC-AUT-001`, `LOC-AUT-002`, `LOC-BS-031`, `LOC-BS-040`, `LOC-CN-011`, `LOC-CTX-005`, `LOC-NMJ-002`, `LOC-NMJ-003`, `LOC-PNP-002`, `LOC-SC-002`

## 0.9.0 — 2026-12-05 (d4ed380)
Revisión MedBot de PR #8 (D-0.9.0). Lote 03: → 69/12/0.

- **Añadidas** (3): `LOC-AUT-002`, `LOC-CN-011`, `LOC-NMJ-003`
- **Cambiadas** (31): `DRV-CRB-001`, `DRV-PN-030`, `LOC-AUT-001`, `LOC-BS-032`, `LOC-BS-033`, `LOC-BS-034`, `LOC-BS-040`, `LOC-BS-041`, `LOC-CN-004`, `LOC-CTX-006`, `LOC-CTX-007`, `LOC-CTX-008`, `LOC-MUS-002`, `LOC-NMJ-002`, `LOC-PLX-010`, `LOC-PN-023`, `LOC-PN-060`, `LOC-PN-061`, `LOC-PN-070`, `LOC-PNP-002`, `LOC-RAD-015`, `LOC-RAD-016`, `LOC-RAD-017`, `LOC-RAD-018`, `LOC-RAD-041`, `LOC-RAD-051`, `LOC-RAD-061`, `LOC-SC-001`, `LOC-SUB-001`, `LOC-SUB-006`, `LOC-SUB-007`

## 0.8.0 — 2026-12-05 (1ca96d7)
Casos del lote 03 aún incorrectos (D-0.8.0). Lote 03: → 70/9/2.

- **Añadidas** (10): `LOC-AUT-001`, `LOC-BS-034`, `LOC-CN-004`, `LOC-CTX-007`, `LOC-CTX-008`, `LOC-PLX-010`, `LOC-PN-023`, `LOC-PN-060`, `LOC-PN-061`, `LOC-PN-070`

## 0.7.0 — 2026-12-05 (6ea36e1)
MedBot lote 03: DISCRIMINATE, familias PN/CN, reglas nuevas (D-0.7.0). Lote 03: 51/11/19 → 60/10/11.

- **Añadidas** (9): `LOC-BS-032`, `LOC-BS-033`, `LOC-BS-040`, `LOC-BS-041`, `LOC-CTX-006`, `LOC-MUS-002`, `LOC-NMJ-002`, `LOC-SUB-006`, `LOC-SUB-007`
- **Cambiadas** (18): `DRV-PN-030`, `LOC-CE-001`, `LOC-PN-020`, `LOC-PN-021`, `LOC-PN-022`, `LOC-PN-030`, `LOC-PN-031`, `LOC-PN-040`, `LOC-PN-041`, `LOC-PNP-002`, `LOC-RAD-015`, `LOC-RAD-016`, `LOC-RAD-017`, `LOC-RAD-018`, `LOC-RAD-041`, `LOC-RAD-051`, `LOC-RAD-061`, `LOC-SUB-001`

## ≤0.6.0 — base (d24e2d3)
Reglas anteriores al historial; `since: "≤0.6.0"`.
