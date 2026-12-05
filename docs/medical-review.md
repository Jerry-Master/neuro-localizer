
## 02-atlas-ids.md §1.2 y apéndice A + atlas-registry-draft.json — revisión MedBot (anatomía) · 2026-11-28
**Revisor:** MedBot (asesor médico no técnico) · **Solicitante:** Neuro3D · **Estado:** propuesta; prototipo no clínico. Toda cifra/cita marcada ⚑ debe verificarla un humano antes de publicarse. Lo que no es anatomía de consenso va señalado como "criterio MedBot".

### R1. Núcleos (18) y tractos (14) del tronco — ¿correctos y suficientes?
**Correctos:** no veo errores anatómicos en los 18 núcleos ni en los 14 tractos/pedúnculos (nivel y estructura). Matices de nombre/nivel: (a) *núcleos vestibulares* (1 entrada) están en la unión bulbo-protuberancia y son 4 (superior, medial, lateral/Deiters, inferior): v1 puede quedarse con 1 grupo; (b) *núcleo espinal del trigémino* se extiende desde la protuberancia hasta C2–C4 (el padre `medulla` es aceptable; añadir su tracto, ver abajo); (c) *núcleo ambiguo* da también fibras del XI craneal (no hace falta separarlo); (d) "núcleo cuneiforme" (cuneatus, bulbo) no debe confundirse con el *núcleo cuneiforme* mesencefálico: el ID `nucleus_cuneatus` está bien, mantener alias "núcleo cuneiforme (Burdach)".
**Suficientes: NO para localizar por examen.** Faltan estructuras que explican hallazgos del examen:

| Prioridad | Falta | Por qué (hallazgo → localización) |
|---|---|---|
| **v1** | **Tracto corticobulbar** (por nivel, como el corticoespinal) | cara central, disartria, disfagia, desviación lingual supranuclear |
| **v1** | **Tracto espinal del trigémino** (+ núcleo ya existente) | pérdida dolor/temperatura facial ipsilateral (Wallenberg) |
| **v1** | **Fibras simpáticas descendentes** (hipotalamoespinales, tegmento lateral; ipsilaterales, sin decusar) | Horner ipsilateral con lesión en cualquier punto (bulbo lateral, tronco, médula cervical) |
| **v1** | **Edinger-Westphal** (III parasimpático) | pupila midriática/arrefléxica con III; pupilas en lesión mesencefálica dorsal |
| **v1** | **PPRF** (formación reticular pontina paramediana) y **riMLF** (mirada vertical, mesencéfalo rostral) + **colículo superior/pretectal** (grupo "tectum") | parálisis de mirada horizontal ipsilateral; Parinaud (vertical) |
| **v1** | **Fascículos intraaxiales** de III, VI, VII, XII (trayecto dentro del tronco hasta salir) como `bs.<nivel>.<lat>.cnN_fascicle` | síndromes cruzados: Weber/Benedikt (III), Millard-Gubler/Foville (VI/VII), Dejerine medial bulbar (XII). Si solo existe núcleo + nervio extraaxial, el motor no distingue nuclear vs fascicular vs periférico |
| **v1** | **Núcleos cocleares** (dorsal/ventral, unión bulbo-protuberancia) | hipoacusia/AICA |
| **v1** | **Formación reticular (SARA/ARAS)** como grupo grueso mesencéfalo-puente | coma/alteración de conciencia (tronco rostral, tálamo medial) |
| v2 | Tracto trigeminotalámico ventral (lemnisco trigeminal), lemnisco lateral, tracto tegmental central, rubroespinal/tectoespinal/reticuloespinal/vestibuloespinal *en tronco* (ya existen en `sc`), colículo inferior, oliva superior, núcleo motor dorsal del vago, salivares sup./inf., trigeminal mesencefálico, locus coeruleus, rafe, pedunculopontino, área postrema, subnúcleos del espinal V (oralis/interpolaris/caudalis), neurona-integrador (n. prepositus/vestibular medial) | bajo rendimiento con el examen básico o difíciles de discriminar |
| decusaciones | Ver R1b: objetos `m` propios | |

**Observación sobre lateralidad:** el ID lleva el lado *anatómico de la estructura* (correcto, ya decidido). El motor debe traducirlo a lado corporal con una regla por segmento (R1b); eso NO se puede deducir del ID.

### R1b. Decusaciones y representación de datos (propuesta, no editada en el JSON)
Representar cada vía como **lista ordenada de segmentos**; cada segmento enlaza a un ID de atlas y lleva `body_side` = relación entre el lado de la lesión y el lado corporal afectado: `contra` | `ipsi` | `bilat`. Cada decusación es un **objeto propio `m`** (línea media) con nivel, tipo y fracción. Ejemplo (corticoespinal):
```json
{"tract":"corticospinal","path":[
 {"seg":"ctx.{s}.precentral","body_side":"contra"},
 {"seg":"wm.{s}.corona_radiata","body_side":"contra"},
 {"seg":"wm.{s}.internal_capsule_posterior_limb","body_side":"contra"},
 {"seg":"bs.midbrain.{s}.corticospinal_tract","body_side":"contra"},
 {"seg":"bs.pons.{s}.corticospinal_tract","body_side":"contra"},
 {"seg":"bs.medulla.{s}.corticospinal_tract","body_side":"contra"},
 {"decussation":"bs.medulla.m.pyramidal_decussation","kind":"partial","fraction_note":"~75-90% cruza (variable) ⚑"},
 {"seg":"sc.{level}.{s}.lateral_corticospinal","body_side":"ipsi"},
 {"seg":"sc.{level}.{s}.anterior_corticospinal","body_side":"ipsi","note":"cruza a nivel segmentario; llega a cervical/torácico alto"}]}
```
Para vías sensitivas añadir `offset_segments` (espinotalámico: 1–2). Reglas por vía (consenso de texto estándar; ⚑ cifras):

| Vía | Dónde cruza | Regla `body_side` (lado corporal afectado respecto a la lesión) |
|---|---|---|
| Corticoespinal | Decusación piramidal (unión cérvico-bulbar). | Por encima (corteza → pirámide): **contra**. Por debajo (médula): **ipsi**. Lesión *en* la decusación: déficit braquial bilateral > crural ("parálisis cruzada/cruciforme", ⚑ debatido) → tratar como patrón especial, no regla fina |
| Lemnisco medial (cordones posteriores) | Fibras arqueadas internas, bulbo inferior. Grácil/cuneiforme y fascículos: ipsilaterales. | Médula y fascículos grácil/cuneiforme: **ipsi** (propiocepción/vibración). Núcleos grácil/cuneiforme: ipsi. Bulbo inferior en adelante (lemnisco medial): **contra** |
| Espinotalámico | Comisura blanca anterior, 1–2 segmentos *por encima* de la entrada (asciende por Lissauer antes de cruzar) | Médula y tronco: **contra**. En médula la lesión explica un nivel sensitivo que empieza **1–2 dermatomas por debajo** del segmento lesionado (nivel sensitivo D ⇒ lesión ≈ D−1…D−2 segmentos más rostral) |
| Trigémino (dolor/temperatura) | 2.ª neurona (tracto trigeminotalámico ventral) cruza en tronco | Núcleo/tracto espinal V: **ipsi cara**; vía ascendente tras cruzar: **contra cara/cuerpo**. Wallenberg = cara ipsi + cuerpo contra |
| III | Subnúcleo del recto superior inerva el recto superior **contralateral**; núcleo del elevador del párpado es único central (**ptosis bilateral** en lesión nuclear) | Núcleo: ptosis bilateral + paresia recto superior contralateral (+ resto ipsi). Fascículo/nervio: **ipsi** (todo el III ipsilateral; pupila ipsi) |
| IV | Fascículo cruza en el velo medular anterior (sale dorsal) | Lesión **nuclear/fascicular intramesencefálica**: oblicuo superior **contralateral**. Lesión del nervio (extraaxial): **ipsi**. Núcleo troclear = excepción: distinto de todo el resto |
| VI / mirada horizontal | Interneuronas del núcleo VI cruzan y suben por el FLM contralateral | Núcleo VI o PPRF: parálisis de mirada conjugada **ipsi**. Fascículo/nervio VI: abducción **ipsi** solo. FLM: oftalmoplejía internuclear con déficit de aducción **ipsi a la lesión** |
| VII | Motor facial: fascículo rodea el núcleo del VI (genu). Corticobulbar: frente bilateral, cara inferior sobre todo contra | Supranuclear (corteza/cápsula): cara inferior **contra**, frente respetada. Núcleo/fascículo/nervio: hemicara completa **ipsi** |
| XII | Genioglosso empuja la lengua al lado contrario | Nuclear/periférico: lengua desvía **ipsi**. Supranuclear: desvía **contra** a la lesión cortical (hacia el lado de la hemiparesia) |
| IX/X (ambiguo) | Corticobulbar mayormente bilateral | Núcleo/nervio: paladar ipsi débil, úvula desviada **hacia el lado sano**. Supranuclear unilateral: disfagia leve/transitoria |
| XI | Espinal accesorio sale de C1–C5 (médula) | Trapecio/ECM: lesión periférica ipsi; evitar regla cortical fina (⚑ controvertida) |
| Descendente simpática | No cruza | **ipsi** (Horner en cualquier nivel) |
| Pedúnculo cerebeloso superior | **Decusación del PCS** en mesencéfalo caudal (nivel colículo inferior); eferentes del dentado → núcleo rojo / tálamo VL contralaterales | Hemisferio cerebeloso → ataxia apendicular **ipsi** (doble cruce: dentado-rubro-tálamo + corticoespinal). Lesión en la decusación: ataxia bilateral/temblor |
| Espinocerebelosos | Dorsal: no cruza (PCI, ipsi). Ventral: cruza en médula y vuelve a cruzar por PCS | Ambos **ipsi** (efecto neto) |
| Olivocerebeloso | Fibras trepadoras cruzan en el bulbo: oliva inferior → hemisferio cerebeloso **contralateral** (entran por el PCI) | Tras cruzar, una lesión del PCI/bulbo lateral da ataxia **ipsi**; la oliva afecta al hemisferio contralateral a ella. Hipertrofia olivar tras lesión del triángulo de Guillain-Mollaret (v2) |
| Rubroespinal / tectoespinal | Decusación tegmental ventral (Forel) / dorsal (Meynert), mesencéfalo | v2; no necesarias para localizar por examen |

**Decusaciones como objetos v1 (`m`, fidelidad `schematic`):** `bs.medulla.m.pyramidal_decussation`, `bs.medulla.m.medial_lemniscus_decussation` (fibras arqueadas internas), `bs.midbrain.m.scp_decussation`, `bs.midbrain.m.trochlear_decussation` (opcional, velo medular), `sc.{level}.m.anterior_white_commissure` (espinotalámico). Para la UI del resultado basta resaltar la decusación como flecha cuando la hipótesis cruza. El motor (NeuroAlgo) es dueño de las reglas; el atlas solo necesita los objetos y `body_side` por segmento.

### R2. Grupos funcionales para v1 — ranking (criterio MedBot: frecuencia en el examen × poder discriminante × viabilidad determinista)
**Nivel A (v1):**
1. **Vía motora**: M1 somatotópico (cara / mano / pierna), corona radiada, cápsula interna (rodilla = corticobulbar; brazo posterior = corticoespinal), pedúnculo cerebral, base pontina, pirámide. Regla: pierna = cara medial/paracentral (ACA), mano = zona media (hand knob), cara = tercio inferior (ACM). Como DK no subdivide la precentral, definir `ctx.{l,r}.precentral.{face,hand,leg}` por bandas de vértices (y de la poscentral con S1) — esquemático, orden pierna-medial → cara-lateral.
2. **Vía sensitiva**: S1 somatotópico (mismo reparto), **tálamo VPL (cuerpo) / VPM (cara)**, brazo posterior de la cápsula interna, lemnisco medial / espinotalámico.
3. **Vía visual**: nervio, quiasma, tracto, **CGL**, radiación óptica (**asa de Meyer** = temporal, campo superior → "pie en el cielo"; **radiación parietal/dorsal** = campo inferior), **V1**: banco superior (cúneo) ↔ campo inferior; banco inferior (lingual) ↔ campo superior; la mácula se proyecta al polo occipital (respeto macular en PCA). DK `pericalcarine` ≈ V1 (aproximación).
4. **Tronco**: oculomotores (III, IV, VI, PPRF, FLM), núcleos de pares, síndromes cruzados (R1).
5. **Médula**: síndromes (Brown-Séquard, medial/anterior/posterior/central), cono vs cola de caballo (R5).
6. **Lenguaje**: Broca (DK pars opercularis + triangularis del hemisferio dominante), Wernicke (parte posterior del giro temporal superior; no es parcela DK → grupo curado), fascículo arqueado (esquemático, `wm`), supramarginal/angular (conducción/Gerstmann), dominancia (izquierda ≈95% diestros, ≈70% zurdos ⚑: el motor debe recibir la dominancia o dejar hemisferio sin asumir).
**Nivel B (v1.5):** 7. cerebelo: hemisferio (apendicular ipsi) vs vermis (tronco/marcha) vs flóculo-nódulo (vestibular); dentado; 8. ganglios basales y tálamo: añadir **núcleo subtalámico** (hemibalismo contralateral), VA/VL, pulvinar; 9. campo ocular frontal (FEF: mirada hacia la lesión en lesión destructiva), prefrontal, parietal derecho (negligencia), hipotálamo.
**Nivel C (v2):** memoria/límbico, corteza auditiva (transverso de Heschl ya está), olfato/gusto, esplenio del cuerpo calloso (alexia sin agrafia).
Faltan además en `cn`: ramas del trigémino V1/V2/V3 y el ganglio (sensibilidad facial, reflejo corneal), VIII coclear/vestibular, **nervio óptico: tracto óptico no es par craneal** → no meter en `cn` (usar `wm.{l,r}.optic_tract`, `sub.{l,r}.lateral_geniculate`, `wm.{l,r}.optic_radiation_meyer|parietal`).

### R3. Territorios ACM superior/inferior y ACA medial frontoparietal
- **Referencias aceptables (verificadas en PubMed/DOI en esta revisión; el resumen no equivale a leer el texto, ⚑ revisión humana):** Tatu L, Moulin T, Bogousslavsky J, Duvernoy H. *Arterial territories of human brain: brainstem and cerebellum.* Neurology 1996;47(5):1125-35, doi:10.1212/WNL.47.5.1125. · Tatu L, Moulin T, Bogousslavsky J, Duvernoy H. *Arterial territories of the human brain: cerebral hemispheres.* Neurology 1998;50(6):1699-708, doi:10.1212/WNL.50.6.1699 (12 secciones axiales, territorios dominantes ACA/ACM/ACP, áreas de Brodmann y zona de variación cortical). · Liu C-F et al., Sci Data 2023;10:74 (ya citado; atlas poblacional MRI, no anatomía individual).
- **Importante (honestidad):** por el resumen, Tatu 1998 dibuja territorios *dominantes* ACA/ACM/ACP y su variación; **no puedo confirmar** que subdivida la ACM en división superior/inferior. Esa subdivisión es de la literatura clínica (p. ej. Caplan, *Caplan's Stroke*, y Brazis/Masdeu/Biller, *Localization in Clinical Neurology* ⚑ edición y capítulo por verificar). Recomiendo: **marcar `schematic` (ya hecho en JSON) y mostrar "límite aproximado, variable"**.
- **ACM división superior** (esquemático): convexidad frontal lateral por encima de la cisura de Silvio (prefrontal/prerrolándica/rolándica), parietal anterior; clínica: hemiparesia/hipoestesia contra de cara-brazo > pierna, afasia de Broca (hemisferio dominante), desviación oculocefálica. **División inferior:** temporal lateral, parietal inferior/angular, occipital lateral; clínica: afasia de Wernicke (dominante), heminegligencia (no dominante), hemianopsia o cuadrantanopsia superior contra. **Lenticuloestriadas:** brazo posterior de la cápsula interna, putamen, globo pálido lateral, cabeza/cuerpo del caudado.
- **ACA medial frontoparietal** (esquemático): cara medial frontal y parietal hasta el surco parieto-occipital, lóbulo paracentral (pierna/vejiga), giro cingulado, cuerpo calloso (rodilla y cuerpo) y banda de ~1–2 cm de convexidad superior; clínica: paresia crural contra > brazo, abulia, incontinencia. Rama de Heubner → cabeza del caudado y brazo anterior de la cápsula.

### R4. Arteria de Adamkiewicz (radicular magna)
- **Defecto: lado izquierdo, origen ≈T10** (modo T9–T11), con **nota de variabilidad**. Datos (metaanálisis Taterra et al., *Neuroradiology* 2019;61(8):869-880, 60 estudios/5437 sujetos ⚑ verificar): presente 84,6%; izquierda 76,6%; origen T8–L1 en 89%; T9 22%, T10 22%, T11 19%; descrito T3–L4. El "nivel" es el **vertebral/foraminal de origen** de la arteria segmentaria, no un segmento medular.
- Mostrarla como **esquemática**, **nunca** como diagnóstico: no se puede localizar por examen; solo da contexto en un infarto medular anterior toracolumbar. Zona crítica adicional: *watershed* de la espinal anterior en T4–T8 (⚑ Lazorthes 1971, J Neurosurg 35:253-262, verificada en el resumen: describe tres áreas arteriales y una zona crítica estrecha en la región torácica media). El JSON: nota actualizada; sugerencia futura `level_default:"t10"`, `level_range:["t8","l2"]`, `side_default:"l"`.

### R5. Segmento medular vs nivel vertebral
- El registro usa **segmento medular** (correcto). El **cono medular termina ≈L1–L2** (rango T12–L3 ⚑); por debajo están las raíces (cola de equina), que **no son médula** → falta en el registro `sc.conus` (segmentos S1–Co1; ≈T12–L1 vertebral) y `pns.cauda_equina.{l,r}.group` (+ raíces L2–S5): imprescindible para "cono vs cola de caballo" (arreflexia/anestesia en silla de montar, vejiga: cono = esfínter precoz y simétrico; cola = asimétrico, radicular, arreflexia).
- **Regla práctica (aprox., ±1 nivel, ⚑ validar):** segmento = nivel vertebral (cuerpo) +1 en cervical; +2 en torácico alto (T1–T6); +3 en torácico bajo (T7–T12). Resultado: C1–C8 ≈ C1–C7; T1–T6 ≈ C7–T4; T7–T12 ≈ T4–T9; **L1–L5 ≈ T10–T12**; **S1–Co1 ≈ T12–L1**. Las raíces salen por el agujero **bajo** la vértebra del mismo número desde T1 (C1–C7 sobre la vértebra del mismo número; C8 entre C7 y T1).
- **Visor:** mostrar **dos escalas** (segmento y vértebra) con el mapeo anterior; la lesión se localiza por **segmento** y el nivel vertebral se muestra como **rango aproximado** ("≈T10–T11"), con rótulo "variable entre individuos". La lesión de la médula se explica en dermatomas (nivel sensitivo) y con el desplazamiento 1–2 del espinotalámico (R1b).
- Corrección ya hecha en el patrón: `fasciculus_cuneatus` solo existe de C1 a T6 (`levels_valid`), el grácil recorre todos los niveles; la columna intermediolateral T1–L2 ya estaba limitada. Pendiente (no editado): sumar `sacral_parasympathetic` (S2–S4, vejiga/recto) y `onuf` (S2–S4) al patrón; el corticoespinal anterior se extingue en torácico medio (≈T6–T8, variable).

### R6. Plexos braquial y lumbosacro — conjunto mínimo vs borrador
**Braquial (borrador: raíces C5–T1, 3 troncos, 3 fascículos, musculocutáneo, axilar, radial, mediano, cubital, torácico largo, supraescapular).** Cubre lo grueso. **Faltan para v1:**
- **Dorsal de la escápula** (romboides, C5: distingue raíz C5/tronco superior).
- **Interóseo posterior** (rama del radial: caída de dedos sin caída de muñeca) y **interóseo anterior** (rama del mediano: signo "OK").
- Opcionales v1 (según espacio): radial superficial (sensitivo), **pectorales** y **toracodorsal/subescapulares** (v2), cutáneo antebraquial medial (tronco inferior/fascículo medial), divisiones anterior/posterior (v2). **Frénico (C3–C5)** es plexo cervical: `pns.cervical.{l,r}.phrenic` (diafragma) si se quiere incluir cervical alto.
- Sitios típicos de atrapamiento (túnel del carpo = mediano en muñeca; cubital en codo/canal de Guyon; radial en espiral/arcada de Frohse): usar sufijo opcional `...median.at_wrist` (v2).

**Lumbosacro (borrador: femoral, obturador, cutáneo femoral lateral, ciático, tibial, peroneo común, glúteo superior, pudendo).** Faltan **para v1:** **raíces L2–S2** (el braquial sí las tiene; incoherente), **glúteo inferior** (glúteo mayor, S1–S2), **peroneo profundo** (dorsiflexión) y **peroneo superficial** (eversión/sensibilidad dorso del pie): caída del pie vs radiculopatía L5, **sural** (sensitivo; polineuropatía). Opcionales v2: safeno, cutáneo femoral posterior, genitofemoral/ilioinguinal/iliohipogástrico, tronco lumbosacro, nervios del obturador interno/cuadrado femoral. Jerarquía: tibial y peroneo común deberían colgar de `ciático`, y peroneos profundo/superficial de `peroneo común` (el borrador cuelga todo del plexo). Mapa miotomas/dermatomas (Fase 2 `myo/derm`): recomiendo que NeuroAlgo lo lleve como **tabla del motor**, no como atlas.
**Mínimo total recomendado v1:** braquial = raíces, troncos, fascículos, musculocutáneo, axilar, radial (+interóseo posterior), mediano (+interóseo anterior), cubital, torácico largo, supraescapular, dorsal escapular; lumbosacro = raíces L2–S2, femoral, obturador, cutáneo femoral lateral, glúteo sup./inf., ciático, tibial, peroneo común (profundo/superficial), sural, pudendo.

### Cambios aplicados a `atlas-registry-draft.json` (válido con `python -m json.tool`; copia previa en /workspace/medbot-notes)
1. **Fidelidad `atlas→schematic`** donde §1.2 dice que Liu 2023/BP3D no tienen la fuente: `terr.{l,r}.mca.superior_division|inferior_division`, `terr.{l,r}.aca.medial_frontoparietal` (la nota ya lo decía), `terr.{l,r}.achoroidal.territory|main` (sources → `inhouse_schematic`, nota anatómica), `vasc.{l,r}.achoroidal|pica|aica|sca.main`.
2. `name_es` de `vasc`/`terr`: 79 etiquetas con sufijo en inglés traducidas (petrosa, cavernosa, división superior, lenticuloestriadas, principal…); `name_en`, IDs y `sources` sin tocar.
3. `fasciculus_cuneatus`: añadido `levels_valid:["c1","t6"]` (mismo campo que la columna intermediolateral).
4. `vasc.radicularis_magna.{l,r}.main`: nota con defecto izq./≈T10 y variabilidad.
No tocado (propuestas arriba): nuevas regiones (corticobulbar, espinal V, simpática, Edinger-Westphal, PPRF/riMLF, fascículos intraaxiales, decusaciones, núcleos cocleares, vía visual, somatotopía M1/S1, cono/cola de caballo, raíces lumbosacras y nervios faltantes), `body_side` por segmento.

## abbreviations-draft.json

Revisor: MedBot (asesor médico NO técnico). Fecha: 2026-11-28. Solicitud: NeuroUI.
Alcance: `abbreviations-draft.json` (v0.1 → v0.2; copia original en `docs/_backup/abbreviations-draft.v0.1.json`) y `03-ui-spec.md` (§5, §6, §9).
Convención de este documento: lo que afirmo son convenciones clínicas habituales, sin cita bibliográfica concreta; donde las fuentes difieren lo marco como **[VARIABLE]**. Todo debe pasar por un neurólogo clínico antes de uso asistencial.

### 0. Cambios hechos en el JSON (v0.2, válido con `python -m json.tool`)
- Esquema intacto (mismos campos). Solo se añadieron variantes/`alt_expansion` y **30 entradas nuevas** (41 → 71). No se añadieron campos nuevos: las reglas están en este documento, por `abbr`.
- **Corregido**
  - `PC`: quitado `PPCC` (en notas en español suele ser *pruebas complementarias*) → entrada propia `PPCC` ambigua. `pares cran.` pasa a la entrada nueva "Pares craneales (con numeral)".
  - `MOE`: quitado `MOI` (MOI = movimientos oculares **intrínsecos** = pupila) → entrada propia `MOI`.
  - `MMSS`: quitado `MS` (= multiple sclerosis / sulfato de morfina en inglés). `MMII`: quitado `MII` (colisión con la entrada singular `MII`).
  - `NL`: quitado `N` (letra suelta, inutilizable).
  - `Sd. meníngeo`: sacado `RN`/`RN +` a entrada propia `RN` (un síndrome ≠ un signo).
  - `Babinski`: expansión aclarada ('-' = no extensor).
  - `RCP`, `RC`, `CVC`, `HH`, `NAD`, `MII`, `PC`: ampliadas las `alt_expansion` con significados reales (ver §A).
- **Añadidas** variantes (acentos, con/sin punto, plurales, EESS/EEII, BUE/BLE, RUE/LUE/RLE/LLE, ESD/ESI/EID/EII, Babinski positivo/negativo/presente/ausente/Babinsky, Hoffman, Romberg ±/sensibilizado, PINR/PIRL/PIRLA, PEARL, A&Ox3/COC, etc.) y entradas nuevas: PPCC, Pares craneales (con numeral), RMP, BM, FM, MOI, RN, Kernig/Brudzinski, Reflejo corneal, Reflejo consensual, Campos visuales por confrontación, Hemianopsia homónima, ROT cualitativos, ROT exaltados, Dedo-nariz, Talón-rodilla, Dismetría, Disdiadococinesia, Paresia/plejía, FO, AV, RAPD, Chaddock/Oppenheim/Gordon/Schaeffer/Rossolimo, INO, Nistagmo, NIHSS, Ashworth, SFN, PFP/PFC, Sd. cerebeloso.
- **No añadidas / no confirmadas**: `NOE` (no lo reconozco como abreviatura neurológica estándar; no lo incluyo — si aparece en una nota real, conservar literal en "a revisar" y pasarme el contexto), `DPAR/DAPR` (siglas españolas de RAPD: uso no confirmado), `OIN` (no confirmado), `RMT` (la expresión "reflejos miotáticos" es correcta; la sigla no la puedo confirmar → se queda ambigua, baja prioridad), `HMP` (no la reconozco como sigla estándar; lo habitual es escribir "hemiparesia"; se deja, ambigua).

### A. Ambiguas — significados y regla determinista
Niveles: **A = nunca auto-resolver** (la lectura cambia localización o lateralidad): chip ámbar con alternativas, sin destacar ninguna. **B = la regla solo ORDENA/destaca la alternativa más probable**; sigue sin preseleccionar y la confirmación obligatoria (§1/§6 del UI spec) aplica igual. Si no se cumple ninguna regla → mantener texto literal en "a revisar".

| abbr | Significados realistas | Regla (cues) | Nivel |
|---|---|---|---|
| **RCP** | Reflejo cutáneo-plantar (neuro); Reanimación cardiopulmonar (mucho más frecuente en general); Reacción en cadena de la polimerasa; Royal College of Physicians (en) | Destacar *plantar* si hay ≥1 de: token siguiente ∈ {flexor, extensor, indiferente, D, I, bilateral, ↑, ↓, +, −} o vecino ∈ {ROT, Babinski, Hoffmann, clonus, reflejos, cutáneo} o sección = exploración neurológica/reflejos. Destacar *reanimación* si vecino ∈ {maniobras, avanzada, básica, iniciar, parada, PCR, DEA, masaje, compresiones}. "RCP +/−" sin flexor/extensor: no mapear a enum, pedir (+ ≠ siempre extensor). Valores: flexor=normal, extensor=Babinski+, indiferente=sin respuesta/equívoco. | B |
| **PC** | Pares craneales; Pérdida de conocimiento/conciencia (muy frecuente en neurología); Perímetro cefálico; Parálisis cerebral | *Pares craneales* si hay numeral romano I–XII (o 1–12 con "par") adyacente ("III PC", "PC II-XII"), o texto siguiente ∈ {normales, conservados, sin alteraciones, "I no explorado"}, o sección "Exploración neurológica/Pares craneales". *Pérdida de conocimiento* si vecino ∈ {transitoria, brusca, síncope, caída, crisis}. Perímetro cefálico/parálisis cerebral: contexto pediátrico (fuera de alcance → ignorar). | B |
| **PPCC** | **Pruebas complementarias** (encabezado de sección, muy frecuente) vs Pares craneales | Con numeral o rango romano adyacente → pares craneales. Si sección/vecinos ∈ {analítica, TC, RM, EEG, ECG, Rx, LCR, ecografía, punción} → pruebas complementarias (ignorar). Sin cues → A. | B |
| **RN** | Rigidez nucal; Recién nacido; Registered nurse (en) | *Rigidez nucal* si vecino ∈ {Kernig, Brudzinski, meníngeos, cefalea, fiebre, "+/−"} o sección meníngeos. Fuera de eso, "a revisar". Error aquí no cambia localización (signo meníngeo). | B |
| **MII** | Miembro inferior **izquierdo** (convención con MSD/MSI/MID); "miembros inferiores" mal escrito (MMII) o mal leído por OCR (se cae una M) | **A.** Solo como ayuda: si en la misma nota aparecen MSD/MSI/MID (esquema singular) → ordenar "izquierdo" primero. En OCR tratar MII y MMII como el mismo grupo ambiguo. Un error de lateralidad invierte hemisferio/lado de la lesión. | A |
| **EII** (variante de MII) | Extremidad inferior izquierda; **Enfermedad inflamatoria intestinal** | Extremidad solo con vecino neuro (fuerza, ROT, hipoestesia…). | A |
| **HH** | Hemianopsia homónima; Hemihipoestesia; Hernia de hiato; (hemocromatosis hereditaria) | **A.** Cues solo para ordenar: campo/visual/occipital/II/"respeto macular" → hemianopsia; sensibilidad/tacto/dolor → hemihipoestesia. Con "HH derecha/izquierda" ojo: el lado de la hemianopsia = **hemicampo** (HH derecha = pérdida del hemicampo derecho de ambos ojos, lesión retroquiasmática izquierda), no "ojo derecho". Recomendado: la UI pida "hemicampo D/I". Vías distintas (radiaciones ópticas vs vía sensitiva) → no resolver sola. | A |
| **RC** | Reflejo consensual (aferencia II → eferencia III); Reflejo corneal (aferencia V1 → eferencia VII); Remisión completa; Rehabilitación cardíaca | **A.** Cues solo para ordenar: pupila/luz/fotomotor/directo → consensual; algodón/parpadeo/córnea/V/VII → corneal. Cambian los pares implicados. Preferir las frases completas ("reflejo corneal/corneano", "consensual"), que son entradas aparte e inequívocas. | A |
| **CVC** | Campimetría/campos visuales por confrontación (II); **Catéter venoso central** (muy frecuente) | Campos si sigue ∈ {normal, conservados, amputación, hemianopsia, cuadrantanopsia, D, I, ↓} o sección II; catéter si vecino ∈ {yugular, subclavia, vía, infección, colocación, retirada}. Uso real de la sigla CVC para campos: poco frecuente; preferir "campos visuales por confrontación". | B |
| **GCS / ECG** | Escala de Glasgow; ECG = **electrocardiograma** (en español) | "GCS"/"Glasgow" → siempre Glasgow. "ECG" solo = Glasgow si va seguido de valor 3–15 o "/15" **y** no hay {ritmo, sinusal, lpm, ST, derivaciones, 12}. Si no, ignorar (electro). Validar: total 3–15; E 1–4, V 1–5, M 1–6 (si "E4V5M6" guardar componentes; V "no valorable" si intubado). | B |
| **MMII/MMSS/EESS/EEII** | Miembros/extremidades inferiores/superiores | No ambiguas. Plural (dos M) = ambos lados salvo lateralidad explícita. | — |
| **D / I** | Derecha / Izquierda; **I** = par craneal I (romano); **D** = dorsal (D10 = T10) o dedo (D1–D5) | Lateralidad solo si el token se pega a un hallazgo/miembro ("Babinski I", "fuerza 4/5 MSD", "ROT ++ D"). "I" tras PC/par/nervio o dentro de "I–XII" = romano. "D"+número 1–12 = nivel torácico solo si hay cue de nivel/dermatoma/médula; si hay {mano, pie, dedo, cubital, mediano} → dedo. **D1–D5 sin cue = A**. "L"+dígito = lumbar; "L" suelta = left; "R" = right. | B/A |
| **MOI / MOE** | MOE = motilidad ocular extrínseca (III/IV/VI); MOI = intrínseca (pupila); MOI también = mechanism of injury (en) | MOE ≠ MOI; nunca fusionar. "MOE conservados/normales/completos" = motilidad normal en las direcciones exploradas (no excluye nistagmo ni diplopía). | B |
| **BM** | Balance muscular (fuerza 0–5, rehabilitación); Bowel movement; Bone marrow | Fuerza si va seguido de n/5 o de grupo muscular; no si "BM x2", "last BM", "soft". | B |
| **FM** | Fuerza muscular; Fibromialgia; Foramen magno | Fuerza si sigue n/5 o grupo muscular o lado. Resto → "a revisar". | B |
| **RMP** | Reflejos musculares profundos (uso regional, sinónimo de ROT); Rifampicina | Reflejos si vecino ∈ {bicipital, tricipital, rotuliano, aquíleo, ++, vivos, abolidos}. Si no → "a revisar". | B |
| **FO** | Fondo de ojo; Foramen oval | Fondo de ojo si vecino ∈ {papila, papiledema, ojo, edema, atrofia}. | B |
| **AV** | Agudeza visual; Auriculoventricular; Arteriovenoso | Agudeza si valor ∈ {20/n, n/10, decimal 0.1–2.0, cuenta dedos, movimiento de manos, percepción de luz}. | B |
| **NL / WNL / "normal"** | Normal / within normal limits; "N" suelta inutilizable | Un "normal" solo marca el ítem si el ámbito es explícito en la frase ("reflejos normales", "fuerza normal MMSS"). Un "normal" global ("exploración neurológica normal") **no marca el sistema entero**: genera propuesta "sistema normal" a confirmar (acorde al atajo de §5). "Conservado/a(s)" = normal en fuerza, sensibilidad, reflejos, motilidad. | A |
| **NAD** | En inglés casi siempre **No acute distress** (apariencia general); a veces Nothing abnormal detected | Nunca mapear a neuro normal. Ignorar si está en general/aspecto. | A |
| **SFN / "sin focalidad"** | Sin focalidad neurológica (impresión global); Small fiber neuropathy (en) | No equivale a examen completo normal ni a "explorado" de cada ítem. Solo nota global a confirmar; los ítems siguen "no explorado". | A |
| **HMP / hemiparesia** | Hemiparesia | No expandir a todos los grupos. Fijar lado; pedir grupos y grado. "Faciobraquiocrural" = cara+brazo+pierna del mismo lado (pregunta si hay paresia facial). | A |
| **Paresia / plejía** | Paresia = debilidad parcial; plejía = ausencia de movimiento | Paresia → grado MRC sin asignar (pedir). Plejía → proponer MRC 0 con confirmación. Prefijos: mono/hemi/para/tetra(cuadri). | A |
| **Sens / hipoestesia** | Alteración de sensibilidad, sin modalidad ni nivel | Sin modalidad (tacto, dolor, temperatura, vibración, propiocepción) o sin distribución → pedirlas. "Superficial" = tacto/dolor/temperatura; "profunda" = propiocepción/vibración. | A |
| **Sd. piramidal, MNS/MNI, UMN/LMN, Sd. cerebeloso/extrapiramidal, INO, PFP/PFC, Sd. meníngeo** | Interpretaciones, no hallazgos | No mapear. Mostrar como interpretación y proponer descomponer en ítems (ver §E). | A |
| **DN, TR, RMT, HMP** | Siglas de uso poco fiable | Aceptar DN/TR solo si van juntas (DN y TR, DN/TR) o cerca de {dismetría, cerebelosa, ataxia, coordinación}. Preferir frases completas. | A |
| **C5-C6 etc. / nivel D10** | Dermatoma vs nivel sensitivo | Ver §C.4. | A |

### B. Normalización previa (para NeuroUI)
- Casefold; quitar acentos para comparar (conservar para mostrar); quitar puntos internos (M.M.S.S.); unificar guiones/rayas (-, –, −) y "/"; plural opcional (-s); ×3/x3/X3/por 3; "4 sobre 5"/"4 de 5"/"4/5"; "n+" ↔ cruces.
- Reglas de contexto > diccionario global. Ámbito: tomar sección de la nota (encabezados: Exploración neurológica, Pares craneales, Motor, Reflejos, Sensibilidad, Coordinación, Marcha, Meníngeos, Pruebas complementarias).
- **Falsos amigos de OCR**: se pierde una letra (MMII→MII, PPCC→PCC), "+" vs "t", "I" vs "1" vs "l". Todo OCR ambiguo → "a revisar".

### C. Escalas

#### C.1 Fuerza (MRC)
- **Subgrados**: en la práctica se usan **4-, 4, 4+** muy a menudo y **5-** con frecuencia; 3+ y 3- menos; 2+/2- raros. La escala MRC original es 0–5 entera; los subgrados son una extensión de uso habitual (no uniforme: 4-/4/4+ suelen significar resistencia ligera/moderada/fuerte pero la definición varía **[VARIABLE]**). Aceptar en el formulario: 0,1,2,2+, 3-,3,3+, 4-,4,4+, 5-,5. Rechazar 0±, 5+, 1± → "a revisar".
- **Guardar**: `raw` (texto original), `base` (entero 0–5, ignora ±), `sub` (−1/0/+1) y `ordinal_fino` = 3·base + sub (5-=14, 4+=13, 4=12, 4-=11, 3+=10, 0=0; 5=15). El motor debe usar `base` para umbrales y la comparación D/I; usar `ordinal_fino` solo para desempate/asimetría. Por defecto 5- = ligera paresia, no normal.
- **Parseo**: "4/5", "4 de 5", "4 sobre 5", "4-/5", "4+/5", "M4" válidos. "4-5" (sin /5) o "4/5-5/5" = **rango** → pedir. "4/5" sin grupo muscular/lado → a revisar; "4/5 en MSD" (regional) → guardar como regional, no repartir en grupos; "proximal/distal" no son grupos → pedir. "5/5 global/conservada" → propuesta con confirmación.
- ASIA añade `5*` (normal si no fuera por dolor/inhibición) y `NT` (no explorable): mapear NT → "no explorado".
- MRC también existe como **mMRC** (disnea) y como suma MRC 0–60 (UCI); fuera de alcance.

#### C.2 Reflejos osteotendinosos 0–4+ (NINDS)
Escala usada: 0 ausente; 1+ hipoactivo; 2+ normal; 3+ vivo (hiperactivo sin clonus); 4+ hiperactivo con clonus.
| Entrada | Mapeo | Notas |
|---|---|---|
| `0`, abolidos, ausentes, arreflexia | 0 | Si "solo con reforzamiento (Jendrassik)" → no decidir 0 vs 1+ (varía **[VARIABLE]**); campo `reinforced` |
| `n+` numérico (1+, 2+, 3+, 4+), `n/4` (2/4), `++/++++`, `+++/++++` | n+ | Fracción con denominador 4 o "++++" = valor/4 |
| `+` | **NO auto** (¿1+ o "presente"?) | Pedir |
| `++` | 2+ (normal) | Convención más extendida, destacar para confirmar |
| `+++` | 3+ (vivo) | |
| `++++` | 4+ | Preguntar clonus; no activar clonus solo por 4+ |
| `++/+++` (2º término con <4 cruces) | **rango** 2+–3+ | Pedir |
| hipoactivos, disminuidos, hiporreflexia | 1+ | |
| normales, normorreflexia | 2+ | solo con ámbito (ver NL) |
| vivos | 3+ | Si es simétrico y sin otros signos piramidales, puede ser variante normal: no pesar como lesión en el motor |
| exaltados, hiperreflexia, hiperactivos, aumentados | **3+ o 4+ a elegir** | 4+ solo si hay clonus |
| polocinéticos | ≥3+, "área reflexógena ampliada" | |
| ↑ / ↓ | rango alto / bajo | Pedir grado |
| "D > I" sin grado | no decidir qué lado es el patológico | Pedir |
- Alcance: "ROT normales/simétricos" sin lista = propuesta global (5 reflejos × 2 lados) **a confirmar**, nunca silencioso. "ROT exaltados a la izquierda" → lado dado, reflejo/grado pendientes. "ROT en MMSS" = bicipital, tricipital, estilorradial; "en MMII" = rotuliano, aquíleo.
- **El `1+` de Ashworth (espasticidad) y el `1+` de reflejos no son lo mismo**; mantener campos separados.
- **Clonus**: no existe la escala numérica; tipo = ausente / agotable (nº de sacudidas) / inagotable (sostenido). Sostenido = patológico; agotable de 1–2 sacudidas suele ser fisiológico; el umbral (3, 5 sacudidas) varía **[VARIABLE]** → guardar el nº y no fijar umbral en la UI.

#### C.3 Respuesta plantar (RCP/Babinski) — separada de los ROT
- Es **reflejo cutáneo-plantar**: flexor (normal), extensor (Babinski +), indiferente/equívoco. No usa la escala 0–4+ ni entra en `reflexes.<nombre>` de ROT.
- "Babinski +/positivo/presente" = extensor. "Babinski −/negativo/ausente" = **no extensor** (flexor o indiferente; el texto no distingue): proponer `flexor` marcado como "inferido", conservar `raw`; NeuroAlgo debe tratar flexor e indiferente igual (ninguno es signo piramidal). "±/dudoso" → indiferente/equívoco, pedir. Sin lado ("Babinski +") → pedir lateralidad, no asumir bilateral.
- Chaddock, Oppenheim, Gordon, Schaeffer = maniobras alternativas (respuesta extensora); Rossolimo = flexión de dedos. No sustituyen al Babinski; campo aparte.
- Hoffmann: signo piramidal cervical; puede aparecer simétrico en personas sanas con hiperreflexia: no usar solo.

#### C.4 Dermatomas y niveles
- Rango correcto en UI: C2–C8 (sin C1; existe C8), T1–T12, L1–L5, S1–S5 (S4–S5 perianal). "D" (dorsal) → T. `Th10` = T10.
- **Nivel sensitivo "D10"**: [VARIABLE] según fuente = último nivel normal (convención ASIA) o primer nivel alterado (uso coloquial). No expandir a dermatomas; guardar como `sensory_level` con `convention=unknown` hasta confirmar. ASIA define el nivel como el segmento más caudal con función normal.
- Puntos de referencia habituales (ASIA key sensory points): C2 protuberancia occipital, C3 fosa supraclavicular, C4 acromioclavicular, C5 cara lateral del codo, C6 pulgar, C7 dedo medio, C8 meñique, T1 cara medial del codo, T4 línea mamilar, T6 xifoides, T10 ombligo, T12 punto medio del ligamento inguinal, L3 cóndilo femoral medial, L4 maléolo medial, L5 dorso del pie (3.ª MTF), S1 talón lateral, S2 hueco poplíteo, S3 isquion, S4–S5 perianal. Los mapas de dermatomas **difieren entre autores** y se solapan: mostrar "aprox.".

#### C.5 Estado de alerta y orientación
- `A&O x3` = persona, lugar, tiempo (orden habitual de pérdida: tiempo → lugar → persona). `x4` suele añadir *situación* (a veces *motivo/evento*) **[VARIABLE]**; `x1/x2` sin especificar → pedir qué esferas, no deducir. "COC" (consciente, orientado y colaborador) incluye colaboración; "consciente" no equivale exactamente a "alerta" → mapear con confirmación.

---

## 03-ui-spec.md §5 (fila 2, Pares craneales)
Estructura general correcta; faltan hallazgos que cambian la localización. Propuesta por par (cada ítem con lado D/I; varios hallazgos por par):
- **I**: no explorado por defecto; si se explora: anosmia/hiposmia (uni/bilateral).
- **II**: agudeza (AV: decimal/Snellen, cuenta dedos, movimiento de manos, percepción de luz), **campos** (hemianopsia homónima D/I **por hemicampo**, cuadrantanopsia sup/inf, hemianopsia bitemporal, binasal, escotoma, amputación altitudinal, constricción), **respeto macular** (sí/no), **defecto pupilar aferente relativo**, fondo de ojo (normal / edema de papila / atrofia óptica), discromatopsia (opcional), extinción visual.
- **Pupilas** como subgrupo propio (mezcla aferencia II + eferencia III parasimpática + vía simpática): tamaño (mm), forma, simetría (anisocoria: ¿mayor con luz o con oscuridad? — distingue patología parasimpática vs simpática/Horner), reflejo fotomotor directo/consensual, acomodación/convergencia, DPAR. Horner = miosis + ptosis ± anhidrosis (interpretación).
- **III / IV / VI**: separar por nervio. III: ptosis, limitación de aducción/elevación/depresión, midriasis, **con/sin afectación pupilar**. IV: limitación de infraducción en aducción, diplopía vertical, inclinación cefálica. VI: limitación de abducción, diplopía horizontal. Añadir *trastornos supranucleares/centrales*: parálisis de la mirada horizontal/vertical, **oftalmoplejía internuclear** (déficit de aducción del ojo ipsilateral + nistagmo del ojo que abduce), desviación conjugada de la mirada (hacia dónde), desviación en skew, seguimiento/sacadas, nistagmo (tipo/dirección, espontáneo/evocado), reflejo oculocefálico/oculovestibular (coma). Diplopía (horizontal/vertical, monocular/binocular).
- **V**: **separar sensibilidad V1/V2/V3 por lado** (tacto y dolor/temperatura), debilidad de masticación (desviación mandibular **hacia el lado débil** al abrir), reflejo corneal (aferencia V1), reflejo mandibular.
- **VII**: "central/periférica" es **interpretación**, no hallazgo (coherente con la política de Sd. piramidal). Registrar: frente (arruga: conservada/débil), cierre ocular/lagoftalmos, surco nasolabial/comisura, **disociación automático-voluntaria**, hiperacusia, gusto 2/3 anteriores; derivar central vs periférica. Grado House-Brackmann: opcional.
- **VIII**: hipoacusia D/I, Weber (lateraliza a), Rinne (conductiva vs neurosensorial), nistagmo, impulso cefálico (HIT), test of skew.
- **IX–X**: elevación del paladar, **desviación de úvula (hacia el lado sano)**, reflejo nauseoso (aferencia IX, eferencia X), signo de la cortina, disfonía/voz nasal, disfagia, tos. IX y X no se separan clínicamente: aceptable agrupar. Registrar **dirección observada**, no "lado afecto".
- **XI**: esternocleidomastoideo (fuerza al girar la cabeza al lado **contrario** del músculo) y trapecio (elevación de hombros, escápula alada), por lado.
- **XII**: desviación de la lengua (**dirección**), atrofia, fasciculaciones, movilidad. Misma regla: guardar dirección observada.
- Aclarar la terminología: "V sensibilidad facial/masticación" → "V: sensitivo (V1–V3) / motor (masticación)". "II fondo" = "fondo de ojo".

## 03-ui-spec.md §5 (fila 3, Motor)
Grupos actuales vs claves MRC/ASIA y raíz/nervio habituales **[las atribuciones de raíz varían entre fuentes; indico lo más usado]**:
| Grupo (spec) | Músculo clave | Raíz (clínica habitual) | Nervio | Comentario |
|---|---|---|---|---|
| Hombro abd. | Deltoides (± supraespinoso) | C5 (C5–C6) | Axilar (supraescapular) | Deltoides **no** es músculo clave ASIA (ASIA usa C5 = flexores del codo); es clave clínica habitual |
| Codo flex. | Bíceps/braquial | C5–C6 | Musculocutáneo | ASIA C5. Braquiorradial: C5–C6, radial |
| Codo ext. | Tríceps | C7 (C6–C8) | Radial | ASIA C7 |
| Muñeca ext. | Extensores radiales del carpo | C6 (C6–C7) | Radial | ASIA C6 |
| Mano/dedos flex. | Flexor profundo dedos (dedo medio) | C8 (C8–T1) | Mediano (2.º–3.º) / cubital (4.º–5.º) | ASIA C8; desdoblar por nervio |
| Mano/dedos abd. | Abductor del 5.º dedo (ADM) / interóseos | T1 (C8–T1) | Cubital | ASIA T1 |
| Cadera flex. | Iliopsoas | L2 (L1–L3) | Femoral/ramos lumbares | ASIA L2 |
| Rodilla ext. | Cuádriceps | L3 (L2–L4) | Femoral | ASIA L3 |
| Rodilla flex. | Isquiotibiales | S1 (L5–S2) | Ciático | **[VARIABLE]** L5–S1 según fuente |
| Tobillo dorsiflex. | Tibial anterior | L4 (L4–L5) | Peroneo profundo | ASIA L4 |
| Hallux ext. | Extensor largo del dedo gordo | L5 (L4–S1) | Peroneo profundo | ASIA L5 |
| Tobillo plantiflex. | Gastrocnemio-sóleo | S1 (S1–S2) | Tibial | ASIA S1 |

**Faltan** (necesarios para distinguir raíz vs nervio vs tronco):
- Hombro: aducción (pectoral mayor C5–T1 / dorsal ancho C6–C8), rotación externa (infraespinoso C5–C6), serrato anterior (C5–C7, torácico largo; escápula alada).
- Codo: pronación/supinación (opcional).
- Muñeca: **flexión** (FCR C6–C7 mediano / FCU C7–T1 cubital); **extensión de dedos** (extensor común C7–C8, interóseo posterior/radial: imprescindible para mano caída); pulgar: abducción palmar (APB C8–T1, mediano), extensión (EPL C7–C8).
- Cadera: **extensión** (glúteo mayor L5–S2), **abducción** (glúteo medio L4–S1; **respetada en neuropatía peronea**, afectada en radiculopatía L5), aducción (aductores L2–L4, obturador).
- Tobillo: **eversión** (peroneos L5–S1, peroneo superficial) e **inversión** (tibial posterior L4–L5, tibial; **afectada en radiculopatía L5, respetada en neuropatía peronea**).
- Cuello: flexión/extensión (opcional; útil en miopatías, ELA).
- Marcha en talones (dorsiflexión L4–L5) y en puntillas (plantiflexión S1) aparecen en Marcha: correcto.

Otros puntos del Motor:
- **Subgrados**: selector 0–5 con modificadores −/+ visibles en 3, 4 y 5 (4-, 4+, 5-); ver §C.1.
- "claudicación/drift pronador": **renombrar** "maniobras de mantenimiento (Barré/Mingazzini)": "claudicación" también significa claudicación intermitente/neurógena (vascular/lumbar). Campos: descenso, **pronación** (drift pronador: signo piramidal leve), deriva ascendente/lateral (cerebelosa/propioceptiva). La nomenclatura Barré/Mingazzini difiere entre textos **[VARIABLE]**: describir la posición (brazos extendidos supinados; piernas en decúbito prono/supino con rodillas flexionadas).
- **Tono**: añadir escala de Ashworth modificada (0,1,1+,2,3,4) opcional; rueda dentada/tubo de plomo (rigidez) vs navaja (espasticidad).
- **Fasciculaciones/atrofia** por segmento/grupo (signos de motoneurona inferior).
- "Todo 5" y "Copiar D→I": **riesgo clínico**: la asimetría D/I es el dato central de localización. Quitar "Copiar D→I" en Motor/Reflejos/Sensibilidad o exigir confirmación ítem a ítem; "Todo 5" debe actuar solo sobre ítems visibles y dejar sin confirmar.

## 03-ui-spec.md §5 (fila 4, Reflejos)
- Escala 0–4+ correcta; ver §C.2. Aclarar: 4+ = con clonus (enlazar con el ítem clonus; no duplicar entradas contradictorias).
- Lista: bicipital (C5–C6), estilorradial (C5–C6; "C6" habitual), tricipital (C7; C6–C8), rotuliano (L3–L4; L2–L4), aquíleo (S1; S1–S2), mandibular/maseterino (V, protuberancia): correcto. Opcionales útiles: aductor medial/cruzado (L2–L4), tibial posterior (L4–L5), flexores de los dedos (C8).
- Cutáneo-plantar: "indiferente" = sin respuesta/equívoco; añadir "no obtenible".
- Cutáneo-abdominales: [VARIABLE] niveles (superior ≈ T8–T10, inferior ≈ T10–T12); cremastérico L1–L2; bulbocavernoso/anal S2–S4: correcto como opcionales.
- **Faltan** reflejos de liberación frontal (prensión/grasp, palmomentoniano, hociqueo, succión, glabelar): orientan a lóbulo frontal/difuso.
- Hoffmann: pasarlo a "signos piramidales" junto a Chaddock/Oppenheim/Gordon/Rossolimo (opcional).
- Aviso §6 "MRC 0 con reflejo vivo": **no es contradicción**; es plausible en lesión de motoneurona superior establecida. Mejor aviso informativo, no "pendiente". Contradicciones reales: clonus sostenido con reflejo 0–1+ en el mismo sitio; "plejía" con MRC>0.

## 03-ui-spec.md §5 (fila 5, Sensibilidad)
- Dermatomas C2–S5: ver §C.4 (sin C1, con C8). Añadir **territorios de nervio periférico** (cubital, mediano, radial, peroneo común/superficial, fémoro-cutáneo lateral, sural…), **ramas del trigémino V1–V3**, y **patrones**: hemicorporal, en guante/calcetín (distal simétrica), nivel medular, "en silla de montar" (S3–S5), suspendida, cruzada (cara ipsilateral + cuerpo contralateral). Sin eso el mapa solo por dermatomas fuerza falsas radiculopatías.
- Modalidades: añadir corticales (grafestesia, estereognosia, discriminación de dos puntos) y extinción sensitiva (opcional); parestesias/disestesias/alodinia aparte de hipo/hiper.
- "Nivel sensitivo (derivado, solo lectura)": cuidado con la convención del nivel [VARIABLE] (§C.4).

## 03-ui-spec.md §5 (filas 1, 6, 7, 8)
- **Estado mental**: "disartria" es **habla**, no lenguaje: separarla (y apraxia del habla). Lenguaje: fluencia, comprensión, repetición, denominación; tipos de afasia (Broca/no fluente, Wernicke/fluente, de conducción, global, anómica, transcorticales). Añadir (opcional): apraxia, agnosia, memoria, heminegligencia (ya está neglect).
- **Coordinación**: "dismetría" es el **resultado** de dedo-nariz/talón-rodilla, no una prueba. Añadir rebote, ataxia apendicular vs de tronco (sentado sin apoyo), disartria escándida, nistagmo, hipotonía. **Romberg no es una prueba de coordinación cerebelosa ni lateralizable por miembro**: quitar de §6 coordinación (queda en Marcha/equilibrio) y registrar "cae hacia D/I". Romberg + = pierde equilibrio con ojos cerrados (propioceptivo/vestibular); inestabilidad también con ojos abiertos orienta a cerebelo; algunos autores lo anotan igual como "+" **[VARIABLE]** → campo "con ojos abiertos: sí/no".
- **Marcha**: añadir espástica en tijera (parapléjica), atáxica **cerebelosa** vs **sensitiva/talonante**, vestibular, apráxica/frontal (magnética, pasos cortos), antiálgica. Hemiparética = guadaña/circunducción; anserina = debilidad de cintura pélvica.
- **Meníngeos**: añadir "cuello rígido" subjetivo ≠ rigidez nucal objetiva; "meningismo". Kernig/Brudzinski conservar cuál.
- Extra opcional: **NIHSS** (0–42) como resumen en meta, no localiza por sí solo.

## 03-ui-spec.md §9 (mapeo provisional)
- Motor `int 0–5 (¿4-/4+?)` → propuesta: `{raw, base:int 0–5, sub:-1|0|+1, ordinal_fino}` (§C.1), `null` = no explorado.
- Reflejos OT `int 0–4` → `{raw, value:0..4, range?:[min,max], reinforced?:bool}`; más `clonus: {state: absent|unsustained|sustained, beats?:int, site}`.
- Plantar: enum `flexor|extensor|indifferent|not_obtainable` + `inferred:bool`; mantener `reflexes.pyramidal_signs.*` aparte.
- Campo visual: `hemifield: R|L` (no ojo). Pares craneales: permitir lista de hallazgos por par/lado y "dirección" para úvula/lengua/mandíbula.
- Sensibilidad: añadir `pattern` y `territory` además de `dermatome`.

## Puntos con variabilidad real entre fuentes (resumen)
Subgrados MRC (definiciones 4-/4+); raíz de isquiotibiales (L5–S1 vs S1–S2), atribuciones de raíz de deltoides/bíceps/hallux (rango ±1 segmento); nivel sensitivo (último normal vs primer alterado); umbral de clonus patológico (nº de sacudidas); 0 vs 1+ con reforzamiento; niveles de reflejos cutáneo-abdominales; nomenclatura Barré/Mingazzini; "x4" en orientación; Romberg con ojos abiertos.

## 01-data-contract.md v0 — revisión MedBot · 2026-11-28
**Revisor:** MedBot (asesor médico no técnico) · **Solicitante:** NeuroAlgo · **Alcance:** §3a (tablas), §7 (31 reglas), §8 (5 casos), §9 (preguntas MedBot 1–5). **Estado:** propuesta médica; prototipo no clínico; no se ha editado `01-data-contract.md`. ⚑ = cifra/umbral con variabilidad entre fuentes, debe verificarlo un humano antes de fijarlo. Sin citas bibliográficas: lo que sigue es anatomía/semiología de consenso o "criterio MedBot" (señalado).
**Leyenda:** **OK** · **OK+nota** (válida, con matiz para el texto/plantilla) · **CORREGIR** (lógica o redacción cambia).
**Principio transversal (criterio MedBot):** el motor *localiza*; no infiere etiología. Los nombres de síndrome/territorio vascular son "patrón compatible", nunca diagnóstico. Un hallazgo "no explorado" jamás cuenta como contradicción.

### A. Reglas (§7) — veredicto por regla
| id | Veredicto | Motivo / corrección |
|---|---|---|
| NRM-SIDE-001 | OK+nota | Agrupar por lado del cuerpo, pero **cara y cuerpo se agrupan por separado** (síndromes cruzados: cara ipsi + cuerpo contra). No fusionar `cranial_nerves.*` con `motor/sensory` en un mismo "lado". |
| DRV-UMN-001 | **CORREGIR** | La hiperreflexia sola (3+) no es específica (fisiológica, ansiedad, hipertiroidismo). Propuesta: **UMN fuerte** = plantar extensor, espasticidad (tono `spastic`) o clono sostenido; **UMN apoyo** = ROT ≥3+ con asimetría ≥1 grado o ≥3+ unilateral, Hoffmann unilateral. `SIGN.UMN_PATTERN` si hay debilidad piramidal **+** ≥1 signo fuerte, o ≥2 de apoyo. Plantar `mute`/`equivocal` no cuenta. Hoffmann simétrico bilateral puede ser normal. **Fase aguda**: una lesión de 1ª motoneurona (ictus, médula) puede cursar con hipotonía/arreflexia (shock cerebral/medular) → su ausencia no excluye; añadir warning `ACUTE_PHASE_UMN_MAY_BE_FLACCID` cuando hay paresia sin signos UMN ni LMN claros. El lado del signo = lado corporal. |
| DRV-LMN-001 | **CORREGIR** | "Paresia + ROT normal + plantar flexor + tono normal" **no es un patrón de 2ª motoneurona**: es solo *ausencia de signos UMN*. Separar: `SIGN.LMN_PATTERN` exige ROT ↓/0 en el segmento correspondiente **o** atrofia/fasciculaciones/hipotonía focal; si no, emitir `SIGN.NO_UMN_SIGNS` (no localizador). Afecta a casos 4 y 5 (ver C). |
| DRV-MOT-000 | **CORREGIR** | Renombrar a `SIGN.NO_PYRAMIDAL_SIGNS` (el motor no puede afirmar que la vía "está indemne", solo que no hay signos). Exigir mínimo explorado: fuerza en ≥1 grupo por miembro + plantar bilateral; tono/ROT opcionales (si están y son anormales, no se emite). Cara inferior y lengua normales refuerzan la ausencia de afectación supranuclear craneal. Rol 3D `spared` → "sin signos de afectación" (puede haber lesión leve/incipiente). |
| DRV-MOT-002 | OK+nota | Anatómicamente correcta (cara+brazo > pierna = convexidad cortical/ACM; pierna > brazo = ACA parasagital; cara=brazo=pierna = cápsula/tronco). Definir "más débil" de forma determinista: media del MRC base de grupos **distales de brazo** vs. **distales de pierna** (no comparar proximal con distal), diferencia ≥1 grado; ignorar 4-/4/4+ entre sí. Añadir regla gemela `SIGN.HEMIPARESIS_LEG_GT_ARM` (ACA) y `SIGN.HEMIPARESIS_EQUAL` (para LOC-SUB-001). La cara (`lower_face`) es opcional: sin cara → "brazo>pierna" sigue siendo cortical probable pero con menor peso. |
| DRV-MOT-004 | OK+nota | Correcto como signo descriptivo. No debe implicar localización: monoparesia crural = ACA parasagital, hemimédula, plexo/raíz/nervio. Debe heredar la clase UMN/LMN (caso 3: UMN → médula/cortical; LMN → raíz/plexo/nervio). |
| DRV-CTX-001 | **CORREGIR** | La afasia **no es exclusivamente cortical**: también por lesiones subcorticales dominantes (estriatocapsular, tálamo, sustancia blanca periventricular). Texto: "hemisferio dominante para el lenguaje (cortical o perisilviano/subcortical)". Excluir disartria/mutismo/anartria y estados confusionales (el campo `aphasia_type` debe venir del médico). Correspondencias estándar: no fluente+comprensión intacta+repetición alterada = Broca (frontal inferior); fluente+comprensión alterada = Wernicke (temporal posterior); repetición alterada con comprensión conservada y fluente = conducción (arcuato/supramarginal); global = perisilviano extenso; transcorticales = repetición conservada (zonas frontera). `unclassified` → localiza solo "hemisferio dominante". Ver P4 para el warning de dominancia. |
| DRV-CTX-002 | **CORREGIR** | La dirección de la desviación **no localiza por sí sola el hemisferio**: lesión destructiva hemisférica (campo ocular frontal) → ojos hacia **el lado de la lesión** (se alejan de la hemiparesia), vencible con maniobra oculocefálica; lesión protuberancial (PPRF/VI) o talámica → ojos "al lado equivocado" (hacia la hemiparesia) o parálisis de mirada ipsilesional, no vencible; actividad epiléptica → hacia el lado contrario al foco. Regla: desviación X + parálisis de mirada hacia el lado opuesto ⇒ `SIGN.CONJUGATE_GAZE_DEVIATION` con `toward = X`; la atribución cortical vs. tronco se hace en LOC con la hemiparesia: desviación **alejándose** de la hemiparesia ⇒ hemisférico (lado de la lesión = lado de la desviación); desviación **hacia** la hemiparesia ⇒ protuberancia/tálamo (⚑). Sin hemiparesia ni otros datos: emitir ambos diferenciales. |
| DRV-AUT-001 | OK+nota | Ptosis parcial + miosis ipsilaterales = Horner (anhidrosis opcional). El Horner **no localiza por sí solo** (central/preganglionar/postganglionar: tronco, médula cervical, ápex pulmonar, carótida): solo refuerza hipótesis con otros signos de tronco/médula; no emitirlo como localizador único. Excluir ptosis completa/midriasis (III). |
| DRV-CN-010 | **CORREGIR** | Exigir todo el conjunto es demasiado estricto. `SIGN.BULBAR_LMN_IX_X`: ≥2 de {paladar débil ipsilateral con úvula desviada **hacia el lado sano**, náusea ↓ ipsilateral, disfonía/disfagia}. La náusea es poco específica (puede faltar en personas sanas ⚑) → solo apoyo. Disfagia/disfonía **sin asimetría de paladar** = inespecífica (no lateraliza; vagal periférico, bilateral, pseudobulbar...). Distinguir "paladar/úvula asimétricos" (nuclear/fascicular/nervio unilateral) de "disfagia+disartria bilateral" (supranuclear bilateral). La lesión unilateral supranuclear da afectación leve/transitoria (no emitir como LMN). |
| DRV-CRB-001 | **CORREGIR** | Falta excluir la ataxia **sensitiva**: exigir propiocepción/vibración normales en ese miembro (o no explorados con aviso). Exigir ≥2 de {dismetría, disdiadococinesia, talón-rodilla} del mismo lado; fuerza base ≥4 (4-/4/4+ aceptables); `limited_by_weakness` no cuenta. Ataxia del tronco/marcha sin apendicular → vermis/línea media (señal aparte). El lado (cuerpo) es ipsilateral a la lesión cerebelosa/pedúnculo inferior; **contralateral** si la lesión está por encima de la decusación del PCS (núcleo rojo/tálamo). |
| DRV-SEN-001 | OK+nota | Un nivel sensitivo se define por modalidad y lado. Espinotalámico (dolor/temperatura): el nivel suele estar **1–2 segmentos por debajo** de la lesión, a veces más ⚑. Columnas posteriores: sin desplazamiento fijo, nivel menos fiable (la vibración se gradúa mal). Nivel ≠ nivel vertebral (ver caso 3). Excluir patrón suspendido/en capa y bandas únicas (dermatoma → DRV-RAD-006). |
| DRV-SEN-004 | OK+nota | Disociación termoalgésica con tacto/vibración/posición normales es correcta para siringomielia, Wallenberg, síndrome medular anterior (bilateral bajo el nivel) y neuropatía de fibra fina. El tacto fino viaja por ambas vías, así que su conservación **no descarta** lesión espinotalámica. Añadir el signo recíproco `SIGN.DISSOCIATED_POSTERIOR_COLUMN` (vibración/posición ↓ con dolor/temperatura normal: cordones posteriores, B12, tabes, polineuropatía de fibra gruesa). Incluir en el signo el `body_side` y la cara si procede (caso 2: cuerpo L + cara R). |
| DRV-SEN-005 | **CORREGIR** | La redacción "cara de un lado + hemicuerpo del otro" debe fijar el sentido: **cara ipsilateral a la lesión + cuerpo contralateral** (núcleo/tracto espinal V + espinotalámico: bulbo lateral o protuberancia lateral caudal). Cara contralateral + cuerpo contralateral (mismo lado) ≠ cruzado: hemisensitivo por encima del cruce del trigeminotalámico (protuberancia alta, mesencéfalo, tálamo, cápsula, corteza). Cara izquierda + cuerpo derecho (invertido respecto al esquema) → no emitir cruzado; sugerir otra lesión o patrón bilateral. Añadir `SIGN.HEMISENSORY_FACE_BODY_SAME_SIDE`. |
| DRV-SEN-006 | OK+nota | Anatómicamente correcta (columnas posteriores ipsi + espinotalámico contra). Exigir que el nivel termoalgésico esté ≥1 segmento por debajo del de columnas posteriores/motor; si no, dar más peso a lesión de tronco o patrón no espinal. Para ambos lados con niveles, usar la intersección (ver caso 3). |
| DRV-RAD-005 | **CORREGIR** | Cada músculo tiene doble raíz: "miotomo" no puede exigir "vecinos normales" de forma estricta (en radiculopatía puede haber afectación leve de raíces vecinas). Redefinir: ≥2 músculos de **nervios distintos** cuya raíz principal sea X (ver DRV-RAD-007) con debilidad base ≤4, y el músculo/grupo de la raíz vecina más caudal o rostral **mejor ≥1 grado**. Un 4+ aislado cuenta como evidencia débil (ver P2). La existencia de debilidad solo en músculos de un único nervio → patrón de nervio, no de raíz. |
| DRV-RAD-006 | OK+nota | Los dermatomas se solapan y varían entre mapas: usar **zonas autónomas** para la lógica (C6 pulgar, C7 dedo medio, C8 meñique, L4 maléolo/cara medial pierna, L5 dorso del pie/1.er espacio, S1 borde lateral del pie) y marcar el resto como apoyo; la hipoestesia (no anestesia) es lo esperable en una raíz. Si coexiste un territorio nervioso afectado en la misma zona, emitir ambos signos y dejar que LOC desempate por la distribución. Sensibilidad `hyper` (disestesia/alodinia) cuenta como alteración. |
| DRV-RAD-007 | OK+nota | Es el discriminador clave raíz vs. nervio. Matiz: ≥2 nervios con una raíz común es compatible con **raíz o plexo/tronco** (LOC-PLX-002), no solo raíz. Si los músculos comparten además un cordón/tronco braquial (p. ej. axilar+radial = cordón posterior), tratarlo como alternativa plexual. |
| DRV-PN-010 | **CORREGIR** | Anatómicamente correcto (dorsiflexión L4–L5 + EHL L5 [peroneo profundo] + eversión L5–S1 [peroneo superficial] con inversión [tibial posterior] y abducción de cadera [glúteo superior] respetadas = peroneo común). Matiz: el tibial anterior también invierte con el pie en dorsiflexión → pedir la **inversión con el pie en flexión plantar** (tibial posterior) o aceptar "inversión ≥4 base y ≥1 grado mejor que la dorsiflexión". Exigir además flexión plantar normal. Si falta eversión (solo dorsiflexión+EHL) → `SIGN.DEEP_PERONEAL_PATTERN` (peroneo profundo/tibial anterior/L4–L5). Eversión+sensibilidad dorsal pierna sin dorsiflexión → superficial. |
| DRV-PN-011 | OK | Correcta. Nota: peroneo profundo sensitivo = solo 1.er espacio interdigital (zona pequeña); peroneo superficial = cara lateral de la pierna distal y dorso del pie salvo 1.er espacio; sural = borde lateral del pie. Solapamiento con L5 (ver caso 4/5). |
| LOC-CTX-001 | **CORREGIR** | (a) Reformular salida: "corteza/sustancia blanca perisilviana del hemisferio **contralateral a la hemiparesia** y **dominante** (por la afasia); **territorio vascular compatible**: ACM (división superior si no fluente/frontal; inferior si fluente/Wernicke)"; no "ACM" como diagnóstico. (b) Incluir diferencial estriatocapsular (afasia + hemiparesia sin signos corticales puros). (c) Añadir regla gemela hemisferio no dominante (**LOC-CTX-002**): hemiparesia cara+brazo>pierna con heminegligencia/anosognosia/extinción/déficit visuoespacial sin afasia → corteza del hemisferio **no dominante** contralateral, ACM compatible. (d) Dirección de la mirada según DRV-CTX-002. |
| LOC-SUB-001 | **CORREGIR** | "Lacunar" es un término etiológico. Hemiparesia pura (cara=brazo=pierna, sin signos corticales ni sensitivos) localiza el **tracto corticoespinal en cualquier punto entre corona radiata y pirámide**: brazo posterior de la cápsula interna, corona radiata, **base protuberancial ventral**, pedúnculo cerebral o pirámide bulbar. Salida: `SYN.PURE_MOTOR_HEMIPARESIS` (sin "lacunar"); territorio "pequeño vaso/perforantes" solo como patrón compatible. Si la **cara está respetada** con hemiparesia braquicrural → pensar en bulbo caudal/pirámide o médula cervical alta (C1–C5), no en cápsula. Otros signos de tronco (par craneal, mirada) → tronco, no cápsula. |
| LOC-BS-021 | **CORREGIR** | Anatomía del síndrome pontino lateral inferior (AICA) correcta: ipsilateral parálisis facial **periférica** (`whole_face`, incluye frente), hipoacusia/acúfeno, ataxia, Horner, dolor/temperatura facial ↓; contralateral dolor/temperatura corporal ↓. No exigir todos: **núcleo mínimo** = `whole_face` ipsilateral **o** hipoacusia ipsilateral + (ataxia ipsilateral o cruzado cara-cuerpo). Distingue de Wallenberg por IX–X normales y VII/VIII afectados. Marcar vértigo+hipoacusia aislados como **no** localizador de tronco (laberinto periférico). `vascular_territory` AICA = patrón compatible. |
| LOC-BS-031 | **CORREGIR** | Wallenberg completo es poco frecuente; las formas parciales son la norma. No exigir todo. Propuesta: **núcleo** = (dolor/temperatura facial ipsilateral ↓ **o** dolor/temperatura corporal contralateral ↓) **+** ≥2 de {Horner ipsilateral, IX–X ipsilateral (paladar/úvula), ataxia ipsilateral, nistagmo/lateropulsión (a ipsilateral)} **+** sin paresia/Babinski (el bulbo lateral respeta la pirámide). Hemiparesia contralateral o XII afectado ⇒ componente medial (bulbar lateral+medial) → bajar la confianza y listar `bs.medulla.*.corticospinal_tract`/XII como candidatos. Pérdida cuerpo contra sin cara es compatible (a veces la cara se respeta). Lateropulsión = lado de la lesión (ipsilateral). Territorio: arteria vertebral (V4) o PICA, ambas compatibles (⚑ la vertebral es más frecuente), patrón no etiología. |
| LOC-SC-001 | **CORREGIR** | (a) Nivel sensitivo + UMN bilateral en piernas es compatible con médula transversa, pero la lesión está **1–2 segmentos por encima** del nivel termoalgésico (⚑ puede ser más), no "en el nivel". (b) En **shock medular agudo** puede haber paraplejía flácida arrefléxica sin UMN: aceptar "paresia bilateral de piernas + nivel sensitivo + (UMN **o** hipotonía/arreflexia)" y marcar warning. (c) Otras causas de UMN bilateral crural sin nivel: parasagital bilateral (ACA/seno sagital), pero no dan nivel sensitivo. (d) El nivel de UMN/LMN de brazos define el rango: brazos normales ⇒ T2–L1/L2; brazos con LMN en el nivel/UMN abajo ⇒ cervical. (e) Cono/cauda (LMN, silla de montar, arreflexia, sin nivel) → regla distinta (Fase 1: LOC-SC-003). Segmento ≠ vértebra: la médula termina en L1–L2 (ver caso 3). |
| LOC-SC-002 | OK+nota | Brown-Séquard correcto: UMN + columnas posteriores **ipsilaterales** a la lesión, espinotalámico **contralateral**; lado de la lesión = lado de la paresia. Pedir **≥2 de 3** (formas incompletas, "Brown-Séquard plus", son frecuentes). Añadir al razonamiento: banda ipsilateral segmentaria de pérdida de todas las modalidades y signos LMN a nivel de la lesión (si exploradas); sirven de referencia del nivel. Ver correcciones del caso 3. |
| LOC-RAD-051 | **CORREGIR** | Dermatoma L5 y reflejo isquiotibial interno deben ser **opcionales**; la radiculopatía L5 motora pura es frecuente y el reflejo isquiotibial medial es poco fiable (raíz atribuida L5 vs. S1 varía ⚑): usarlo solo como apoyo y **no** para separar L5 de S1. Exigir DRV-RAD-007 con ≥2 nervios (p. ej. peroneo profundo + tibial posterior o glúteo superior). Sin lumbalgia/Lasègue/paraespinales el motor **no puede distinguir raíz L5 de tronco lumbosacro**; mantenerlo como diferencial. |
| LOC-PLX-002 | **CORREGIR** | Precisar: plexo **lumbar** (L1–L4: femoral, obturador, cutáneo femoral lateral) vs. **sacro/lumbosacral** (L4–S4: ciático, glúteos; el tronco lumbosacro = L4 parcial + L5). "Déficit L4–S1" que mezcla ≥3 raíces o dos nervios de plexos distintos y respeta la musculatura paraespinal favorece plexopatía; una sola raíz → radicular. Con ≥2 nervios de una misma raíz y nada más, plexo es **alternativa legítima de baja certeza**. Ciático (L4–S3) entero → todo por debajo de la rodilla + isquiotibiales. |
| LOC-PN-010 | OK+nota | Correcta. "Cabeza del peroné" es lo más frecuente para el peroneo común (⚑ frecuencia), pero el examen no distingue nivel a lo largo del nervio: presentar como "región más frecuente", no como hallazgo. Debe seguir apareciendo ciático-división peronea y tronco lumbosacral/L5 como diferenciales. |
| LOC-PN-012 | OK+nota | Válido como diferencial. La **porción corta del bíceps femoral** es difícil de explorar a la cabecera (todos los demás isquiotibiales son tibiales): no la añadiría como ítem de exploración v1; tratar el ciático (división peronea) como diferencial **siempre presente** salvo hallazgo contradictorio (p. ej. flexión plantar/sensibilidad plantar alteradas ⇒ ciático completo/tibial). |
| RNK-PARS-001 | **CORREGIR** | (a) La parsimonia (1 lesión) es **desempate**, no obligación: permitir `multifocal` cuando hay hallazgos que ninguna lesión única explica (p. ej. UMN + LMN con niveles dispares → ELA/multifocal fuera de alcance; solo señalar `status: inconsistent_findings` o hipótesis múltiple). (b) Pesos: contradicción dura (lateralidad/cruce incompatible, p. ej. cara y cuerpo del mismo lado en síndrome cruzado) > hallazgo sin explicar > ausencia de hallazgo esperado (no explorado = 0). (c) Los priors de frecuencia (peroneo vs. ciático) deben salir etiquetados como "prior", no como "explicados". (d) No ordenar por etiología. |

**Resumen reglas (31):** **OK / OK+nota (13):** NRM-SIDE-001, DRV-MOT-002, DRV-MOT-004, DRV-AUT-001, DRV-SEN-001, DRV-SEN-004, DRV-SEN-006, DRV-RAD-006, DRV-RAD-007, DRV-PN-011, LOC-SC-002, LOC-PN-010, LOC-PN-012. **CORREGIR (18):** DRV-UMN-001, DRV-LMN-001, DRV-MOT-000, DRV-CTX-001, DRV-CTX-002, DRV-CN-010, DRV-CRB-001, DRV-SEN-005, DRV-RAD-005, DRV-PN-010, LOC-CTX-001, LOC-SUB-001, LOC-BS-021, LOC-BS-031, LOC-SC-001, LOC-RAD-051, LOC-PLX-002, RNK-PARS-001. Ninguna pasa a `medical_validation: approved` hasta aplicar las correcciones; las 13 OK+nota pueden pasar a `approved` aplicando solo la nota de texto.

### B. Casos (§8) — veredicto
| Caso | Veredicto | Detalle |
|---|---|---|
| 1 ACM izq. (división superior) | **OK+nota** | Lateralidad y anatomía correctas: hemiparesia faciobraquial dcha. + Broca + desviación de mirada **a la izquierda** (hacia la lesión) con parálisis de mirada a la derecha + lengua desviada a la derecha (supranuclear: hacia el lado de la hemiparesia) + Babinski dcho.; tracto/decusación bien (`bs.*.l` hasta bulbo, `sc.r.lateral_corticospinal`). Ajustes: (1) hipotonía del brazo derecho en fase aguda es esperable (añadir nota/warning de DRV-UMN-001). (2) h2: renombrar `SYN.LACUNAR_PURE_MOTOR` → `SYN.PURE_MOTOR_HEMIPARESIS`; territorio lenticuloestriado como "compatible". (3) h1: `SYN.MCA_SUPERIOR_DIVISION` → nombre anatómico (p. ej. `SYN.LEFT_FRONTAL_PERISYLVIAN`) con `vascular_territory` aparte, "patrón compatible". (4) Pathway: añadir pedúnculo cerebral/`bs.midbrain.l.corticospinal_tract` y la decusación `bs.medulla.m.pyramidal_decussation` en el orden. (5) El warning de dominancia izquierda **no es necesario aquí**: hemiparesia derecha y afasia ya coinciden (ver P4). (6) S4: "desviación oculocefálica ipsilesional" → "desviación de la mirada hacia la lesión". |
| 2 Wallenberg dcho. | **OK+nota** | Lateralidad correcta: Horner dcho., cara dcha. + cuerpo izq. (dolor/temperatura), ataxia dcha., paladar débil dcho. con úvula a la **izquierda** (lado sano), náusea ↓ dcha., lateropulsión **a la derecha**, sin paresia ni Babinski. h2 (AICA) bien descartada por VII/VIII normales e IX–X sin explicar. Ajustes: (1) LOC-BS-031 menos estricta (ver tabla). (2) DRV-CRB-001 debe constatar propiocepción normal (aquí lo es). (3) S3: "termoanestesia" → "hipoestesia al dolor/temperatura" (el input dice `hypo`). (4) D3: indicar cuerpo L **y** cara R. (5) Añadir `bs.medulla.r.medial_lemniscus` como `spared` y `camera_hint` lateral/anterolateral (la vista posterior oculta el bulbo lateral). (6) `vascular_territory`: "PICA/vertebral der., patrón compatible". (7) suggested_exams: añadir "reacción de inclinación ocular (skew) / tilt" y "debilidad contralateral (componente medial)". |
| 3 Brown-Séquard dcho. T8 | **CORREGIR** | Anatomía motora/sensitiva correcta (UMN + columnas posteriores dchas.; espinotalámico izq. por fibras ya cruzadas). Correcciones: (1) **Reflejos abdominales**: con lesión T8 derecha, "abdominal superior derecho presente / inferior derecho ausente" no encaja (el superior T8–T10 también perdería el control piramidal); arco ⚑ poco fiable. O se pone **ambos ausentes a la derecha**, o se **quita** del input y de `explains`; el motor no debe usarlos para refinar el nivel (solo apoyo). (2) **S4 (Lissauer)**: el texto es impreciso; las fibras termoalgésicas **ascienden 1–2 segmentos por el tracto de Lissauer y cruzan por la comisura blanca anterior**; por eso el nivel de dolor/temperatura queda 1–2 niveles por debajo de la lesión (⚑ a veces más). (3) **Intersección de niveles** (el motor debe calcularla): vibración/posición dcha. T8 ⇒ lesión en T8 o rostral; dolor/temperatura izq. T10 ⇒ lesión ≈ T8–T9; intersección = **T8** (±1). El span `t8–t9` es aceptable pero hay que explicar la intersección. (4) Añadir en el razonamiento **segmento medular ≠ nivel vertebral** (segmento T8 ≈ cuerpo vertebral T6–T7 ⚑; la médula acaba en L1–L2) para imagen. (5) Banda ipsilateral de pérdida de todas las modalidades en T8 y signos LMN segmentarios = hallazgo sugerido (ya en suggested_exams, mantener). (6) Warning de **shock medular** cuando la paresia es flácida. |
| 4 Radiculopatía L5 izq. | **CORREGIR (menor)** | Anatomía correcta (glúteo medio [glúteo sup.] + tibial anterior/EHL [peroneo profundo] + tibial posterior [tibial] con L3–L4 y S1 respetados + dermatoma L5). Correcciones: (1) **D1 `SIGN.LMN_PATTERN`** se apoya en reflejo isquiotibial medial ↓ (poco fiable); mejor `SIGN.NO_UMN_SIGNS` y LMN solo con ROT ↓/atrofia (ver DRV-LMN-001). (2) **h3 (peroneo común)**: `/sensory/regions/pain_temp/L5/L` **no** es "unexplained": el peroneo superficial/profundo cubre dorso del pie y cara lateral de pierna y se solapa con L5 → parcialmente explicada/no discriminante. Lo que lo contradice son inversión, abducción de cadera y flexión de rodilla. (3) S4: "tibial posterior" es un músculo; el nervio es el **tibial** ("glúteo superior, peroneo profundo, tibial"). (4) D2: `knee_extension` y `ankle_plantarflexion` están como evidencia de miotomo L5 pero son los controles normales (L3–L4, S1): separar `supporting_findings` en "afectados" y "controles normales". (5) Añadir suggested_exams: maniobras de irritación radicular (Lasègue/elevación de pierna recta ⚑ sensibilidad variable), dolor lumbar/radicular distribución, y `hip_extension`/`toe_walk` para L5 vs S1. Ya existe la sugerencia de glúteo mayor: correcta. |
| 5 Peroneo común izq. | **OK+nota** | Correcto: debilidad de dorsiflexión+EHL+eversión con inversión (tibial posterior) y abducción de cadera conservadas, pérdida sensitiva peroneo profundo+superficial, sural normal, ROT normales, marcha en steppage. Ajustes: (1) **D1 LMN**: reflejos normales + plantar flexor no demuestran 2ª motoneurona; usar `SIGN.NO_UMN_SIGNS` o apoyarse en atrofia/hipotonía si existieran (la marcha steppage describe pie caído, no LMN). (2) **S6**: "Lesión más distal que explica todo (parsimonia + frecuencia)" **no es un principio válido** ("más distal" no es criterio): sustituir por "una sola lesión que explica todos los hallazgos; entre peroneo común y ciático (división peronea) se prefiere el peroneo común por **frecuencia (prior)**". (3) suggested_exams: la porción corta del bíceps femoral no es evaluable de forma fiable; sustituir/ampliar por: palpar tendón del bíceps femoral lateral con la rodilla flexionada, reevaluar inversión con el pie en flexión plantar, flexión plantar/sensibilidad plantar (ciático/tibial), y el dolor/percusión sobre la cabeza del peroné ⚑. (4) Nota: la rama sural lateral puede salir del peroneo común: sural normal es esperable pero no exige descartar nada. |

### C. Respuestas a «Preguntas abiertas» (MedBot 1–5)
**P1. Tablas §3a y reflejos.** Raíces y nervios son **correctos en lo esencial**; afinar así (⚑ rangos ±1 segmento entre fuentes):
- `wrist_flexion`: C6–C8 (FCR mediano C6–C7; FCU cubital C8). `hip_flexion`: **L1–L3** (psoas, ramas directas del plexo lumbar; ilíaco femoral). `hip_extension`: L5–S2 (glúteo mayor, mayormente S1). `knee_extension`: L2–L4. `knee_flexion`: L5–S2 (ciático; semitendinoso/semimembranoso/bíceps largo = división tibial; porción corta del bíceps = división peronea). `ankle_plantarflexion`: S1–S2 (la fuerza plantar 5/5 manual es poco sensible: confirmar con `toe_walk`/elevaciones). `ankle_inversion`: L4–L5 **explorada con el pie en flexión plantar** (tibial posterior, nervio tibial). `finger_abduction` y `thumb_abduction`: C8–T1. `neck_extension`: rango amplio (C1–T1 ⚑), valor orientativo.
- **Faltan, por prioridad** (v1 = necesarios para separar nervios/raíces con el examen básico):
  - **v1:** `finger_flexion` dividir en `finger_flexion_index_middle` (FDP II–III, interóseo anterior/mediano, C7–C8) y `finger_flexion_ring_little` (FDP IV–V, **cubital**, C8). Ese par separa mediano/interóseo anterior de cubital y C8 de lesiones nerviosas. `thumb_ip_flexion` (FPL, interóseo anterior, C8). `elbow_flexion_brachioradialis` o equivalente (braquiorradial, C5–C6, **radial**; separa raíz C6 de nervio musculocutáneo). `thumb_extension` (EPL, interóseo posterior, C7–C8) para radial vs. C7 solo si hay espacio de UI.
  - **v2:** supraespinoso (`shoulder_abduction_initiation`, C5, supraescapular; tronco superior vs. C5 vs. axilar), serrato anterior (escápula alada, torácico largo C5–C7: indica raíces proximales), pronador redondo (C6–C7, mediano), aductor del meñique, aductor del pulgar (Froment), flexión plantar de dedos/intrínsecos del pie.
  - **No añadir a v1:** porción corta del bíceps femoral (inexplorable de forma fiable a pie de cama; lo cubre el diferencial "ciático/peroneo" y el EMG).
- **Reflejos:** `biceps` C5–C6 OK; `brachioradialis` C5–C6; `triceps` C6–C8 (principal C7); `finger_flexor` C7–C8; `patellar` L2–L4 (principal L3–L4); `achilles` S1–S2; `medial_hamstring`: raíz variable (L5 vs. S1 ⚑), **baja fiabilidad**, solo apoyo; `jaw_jerk` OK (aferente y eferente V3, arco protuberancial; vivo = UMN bilateral supratrigeminal). `hoffmann`: unilateral/asimétrico es significativo; bilateral simétrico puede ser normal. `ankle_clonus`: `sustained` = ≥5 sacudidas ⚑ (umbral 3–5 según fuentes). Abdominales/cremastérico/anal: rangos de raíz (T7–T10 / T10–L1 variable ⚑) y baja fiabilidad (ausentes en obesidad, cirugía abdominal, mayores) → apoyo, no localizador de nivel.

**P2. Escalas.**
- **MRC 3+/2+:** el **estándar reproducible** es subdividir solo el grado 4 (4-/4/4+); el resto de "+/-" (5-, 3+, 2+) son de uso informal con baja concordancia entre examinadores. **No añadir 3+/2+ al enum de entrada v0.** Coherente con `abbreviations-draft.json` (raw/base/sub): el **parser acepta y guarda el valor crudo** (5-, 3+, 2+) y lo normaliza al enum del contrato con aviso `MRC_SUBGRADE_NORMALIZED`: `3+`→`3`, `2+`→`2`, `1+`→`1`, y `5-`→`4+` (se interpreta como "ligeramente menor que normal", no como `5`; criterio MedBot). El motor usa el **grado base**; recomendación: un `4+` o `5-` **aislado** solo cuenta como evidencia débil de debilidad (no basta para emitir miotomo/UMN).
- **Reflejo 4+ y clono:** **no, 4+ no implica clono** en el contrato (decisión ya tomada: clono = ítem aparte). Aviso médico: en la escala NINDS de reflejos la descripción de 4+ incluye clono (⚑ verificar la definición exacta), pero en la práctica 4+ se usa de forma laxa sin clono. Mantener `ankle_clonus` independiente; el motor **no deduce clono de 4+ ni 4+ de clono**, y al contar evidencia UMN los trata como un único grupo "hiperreflexia/clono" para no sumar dos veces el mismo fenómeno cuando ambos aparecen. Añadir `knee_clonus` (rotuliano) en v2.

**P3. `lesion_type`/«asumir isquémico por patrón vascular».** **No.** La exploración sola no da etiología: ictus isquémico/hemorrágico, tumor, desmielinización, absceso o traumatismo pueden dar el mismo patrón; lo que sugiere vascular es el **tiempo de evolución** (inicio súbito), que es historia. Decisión propuesta: `lesion_type: unspecified` siempre; `vascular_territory` se mantiene pero etiquetado en UI y texto como **"territorio vascular compatible con el patrón (no implica etiología)"**; para lesiones periféricas/radiculares `vascular_territory: null` (como ya está). Quitar de los **nombres de síndrome** lo que presuponga etiología (`SYN.LACUNAR_*` → `SYN.PURE_MOTOR_HEMIPARESIS`; `SYN.MCA_SUPERIOR_DIVISION` → nombre anatómico; Wallenberg/Brown-Séquard/AICA como síndromes anatómico-clínicos son aceptables). Cuando se permita historia: campo opcional `history.onset` (`sudden|subacute|chronic`) podría subir la confianza de "vascular", **nunca** fijar `ischemic` vs. `hemorrhagic` (eso es imagen).

**P4. Dominancia/lateralidad manual.** **Sí: añadir `meta.handedness` (`right|left|ambidextrous|unknown`, opcional) y `mental_status.language.dominant_hemisphere` (`L|R|bilateral|unknown`, opcional, lo fija el médico).** Aunque sea historia, es dato de cabecera del examen neurológico y cambia la lateralización de afasia/negligencia. Reglas: (1) `dominant_hemisphere` si viene; si no, `handedness`; si no, **asumir izquierdo** (lo habitual en diestros y en la mayoría de los zurdos; ⚑ proporciones aproximadas ~95 % diestros / ~70 % zurdos). (2) El warning `ASSUMPTION_LEFT_LANGUAGE_DOMINANCE` solo cuando **la afasia es el único signo lateralizador**; si hay hemiparesia/campo visual que lateraliza (caso 1) no se emite (hemiparesia derecha + afasia ⇒ coherente con izquierda; **afasia + hemiparesia izquierda** = "afasia cruzada" rara o lesión bilateral/otra → warning específico). (3) Heminegligencia/anosognosia/aprosodia → hemisferio **no** dominante (derecho en la mayoría).

**P5. Dolor y temperatura / nivel sensitivo.** **Mantener `pain_temp` unido en v0** (ambas modalidades viajan por el espinotalámico y casi nunca se disocian de forma localizadora). Sí exige: (a) `sensory.overall`+regiones por **modalidad y lado**; (b) **nivel por modalidad y lado** (sí, es suficiente y necesario: espinotalámico +1–2 segmentos, columnas posteriores sin desplazamiento fijo, ver DRV-SEN-001); (c) permitir en v1 `pinprick`/`temperature` opcionales con `pain_temp` derivado del peor; (d) el motor **recalcula** el nivel (la UI solo lo sugiere); (e) contemplar `sacral_sparing` (preservación sacra: sugiere lesión intramedular/central) y no tratar una banda segmentaria aislada como nivel sensitivo.

## atlas-registry 0.2.0-draft — revisión MedBot (ronda 2)
**Revisor:** MedBot · **Solicitante:** Neuro3D (`docs/registry-changelog.md`, dudas 1–11) · **Alcance:** registro 0.2.0-draft (524 regiones). No he editado el JSON (lo posee Neuro3D). Las correcciones van como propuestas. Prototipo no clínico; ⚑ = variabilidad o cifra a verificar por un humano.

La ingestión coincide con el changelog: `body_side` según R1b, `priority`, `vertebral_range`, `sc.conus`, cola de caballo, nervios de plexo, tibial y peroneo común como hijos del ciático, altas de tronco/decusaciones/bandas/Broca-Wernicke. Sin errores graves de anatomía en lo añadido. Respuestas:

**1) `body_side` en riMLF/tectum, núcleos cocleares, ARAS, vermis.** No usar `bilat` como cajón de «es complicado». `body_side` es lado *corporal* (ipsi/contra/bilat) respecto al lado del ID; no sirve para mirada vertical ni para el alerta.
- **Núcleos cocleares: asignar `ipsi`.** Hipoacusia nuclear o del VIII es ipsilateral. Las vías se hacen bilaterales *después* (cuerpo trapezoide / oliva superior); una lesión central por encima casi nunca ensordece un solo oído.
- **Vermis: dejar vacío.** Ya es `laterality: m`. El efecto es axial/tronco/marcha, no un hemicuerpo ni ataxia apendicular bilateral (eso serían ambos hemisferios). `bilat` confundiría.
- **riMLF y tectum/pretectum: dejar vacío**, con nota. La mirada vertical no es un lado corporal. Una lesión estrictamente unilateral del riMLF puede dar un déficit vertical más leve o transitorio; la parálisis vertical franca (Parinaud, infarto de Percheron) suele ser bilateral o de la comisura posterior (línea media). El pretectum interviene en el reflejo fotomotor consensual (cruzado). No hay una sola regla ipsi/contra/bilat fiable.
- **ARAS / formación reticular: dejar vacío.** El coma o el descenso de alerta exigen por lo general disfunción bilateral o paramediana extensa; no es un «lado del cuerpo».

El `ipsi` del PPRF (mirada horizontal hacia el lado de la lesión) se puede mantener como convención útil, sabiendo que afecta a *ambos* ojos en esa dirección. El núcleo del III y la decusación piramidal, vacíos, están bien.

**2) Núcleos vestibulares en puente y bulbo.** **Dos IDs, no uno.** El complejo (4 núcleos) cruza la unión: el superior es sobre todo pontino, el inferior sobre todo bulbar, el medial y el lateral (Deiters) ocupan ambos. No deprecar ni convertir en alias el de puente. Tratarlos como el tramo rostral y caudal del *mismo* complejo (como el corticoespinal por nivel), con una nota cruzada o un grupo opcional `vestibular_complex`. En Wallenberg usar el ID bulbar. v1 sigue sin subdividir los 4 núcleos (correcto).

**3) Miembros de `bs.medulla.*.lateral_group`.** **La lista propuesta es el núcleo correcto del Wallenberg clásico:** núcleo y tracto espinal del V, simpática descendente, ambiguo, PCI, espinotalámico, núcleos vestibulares bulbares. Excluir la pirámide (y el lemnisco medial y el XII) es correcto.
- **No incluir** núcleos cocleares (más AICA / unión, no el bulbo lateral típico) ni el núcleo motor dorsal del X (más dorsomedial, trigono vagal; no define el síndrome).
- **Núcleo del tracto solitario:** no como miembro del grupo núcleo. Puede afectarse (ageusia ipsilateral) de forma inconstante; basta una nota de hallazgo ocasional.
- Nota clínica: el ambiguo es muy localizador cuando está, pero no siempre se afecta (infartos más dorsales / PICA pura). Vestibular, PCI, espinal V, espinotalámico y simpática son el bloque más constante. ⚑ extensión variable según la arteria (vertebral vs PICA).

**4) Wernicke y Broca.**
- **Broca: sí, acepto el grupo** `grp_broca` = `parsopercularis` + `parstriangularis` (BA 44/45), `fidelity: atlas`. No incluir `parsorbitalis` (BA 47) en v1; algunos lo meten en un IFG amplio, no en el Broca clásico.
- **Wernicke: no hay límite de consenso** (variabilidad real). Para v1, un grupo *esquemático* cuyo núcleo es el **tercio posterior del giro temporal superior / planum temporale** (subconjunto de vértices de `superiortemporal`, no la parcela entera: incluye también el STG anterior, que no es Wernicke). **Cascarón opcional:** `bankssts` (surco temporal superior posterior; comprensión). **No meted `supramarginal` ni el parietal inferior** dentro de Wernicke: son más afasia de conducción / territorio de Geschwind; dejadlos como parcelas de lenguaje aparte. El grupo actual no tiene `members`: no asignar el STG completo; documentar el recorte de vértices. La dominancia no se asume en el atlas (ya anotado).

**5) Banda tronco en M1/S1; pierna y paracentral.**
- **Sí a la banda tronco:** tira estrecha entre pierna y mano, cerca del borde superior de la convexidad. Útil en lesiones parasagitales / frontera ACA–ACM. Es pequeña y variable: no sobreinterpretar un hallazgo aislado de tronco. Orden medial→lateral: pierna, tronco, mano/brazo, cara (ya está en la nota).
- **Sí, la pierna debe colgar también (y sobre todo) del lóbulo paracentral.** El pie y la pierna distal están en la cara medial (territorio ACA); `precentral`/`postcentral` de DK son sobre todo la convexidad. Propuesta: hijos `ctx.{l,r}.paracentral.m1_leg` y `ctx.{l,r}.paracentral.s1_leg` (la parcela DK `paracentral` es *mixta* motor-sensitiva; ahora tiene solo `priority: motor` y ningún `members`). Conservar `precentral.leg` / `postcentral.leg` como borde dorsomedial (cadera/muslo proximal) con la nota que ya tenéis. ⚑ el homúnculo varía entre sujetos.

**6) Edinger-Westphal: `l`/`r`, no `m`.** Son núcleos *pareados* paramedianos, no una estructura impar (el impar es el subnúcleo caudal central del elevador, en el III somático). `body_side: ipsi` para la pupila es correcto (el III lleva las fibras preganglionares ipsilaterales). Nota: están muy cerca de la línea media, muchas lesiones mesencefálicas los afectan a ambos, y el reflejo es consensual, así que la lateralidad aislada es difícil de demostrar. (La correspondencia exacta entre el «EW» clásico y las neuronas preganglionares tiene matices en la literatura moderna; para localizar por examen en v1 basta el núcleo parasimpático pupilar emparejado.)

**7) Sural: dejad `parent` = tibial.** El ramo cutáneo sural medial (tibial) es la raíz más constante; el comunicante sural / cutáneo sural lateral viene del peroneo común. ⚑ la unión es variable (a veces casi solo tibial, a veces el comunicante es dominante o falta). No colgarlo del plexo ni del peroneo común. Mantener la nota del aporte peroneo. Si el esquema lo permite, un campo `also_from: common_peroneal` (opcional); si no, con la nota basta.

**8) Cola de caballo.**
- **Members L2–S5: correcto** para localizar por examen. L1 queda en el borde (epicono / cono alto); dejarlo solo en el plexo es pragmático, con nota de que una lesión muy alta de la cola puede rozarlo.
- **Raíces coccígeas:** anatómicamente hay un par Co1 (a veces rudimentario) en la cola, pero **no hacen falta para el examen** (sin miotoma ni dermatoma útil). Opcional como `root_co1` de baja prioridad; no es obligatorio.
- **`parent` de L2–S5 = plexo, no la cola.** La cola es un *grupo espacial* (raíces en el saco, por debajo del cono), no un segundo padre anatómico. Una raíz L5 es el mismo objeto en la cola y en el agujero. Igual que las raíces braquiales. Si más adelante se distingue tramo intradural vs foraminal, que sean segmentos del mismo ID (v2). El diseño actual (members de la cola, parent = plexo) es el adecuado.

**9) Corticoespinal anterior y `levels_valid`.** La extinción en torácico medio (≈T6–T8) es una aproximación de texto aceptable, **con variabilidad real**: la mayoría de las fibras terminan en cervical y torácico alto (axial/cintura); algunas descripciones admiten fibras más caudales. **No poner `levels_valid: ["t6","t8"]`** (eso significaría que el tracto *solo* existe ahí). Propuesta: `levels_valid: ["c1","t8"]`, con nota de extinción ≈T6–T8, variable, y de que no es un corte rígido. El tracto sirve poco para localizar (pesa el corticoespinal lateral).

**10) Tabla `vertebral_range`.** Es una interpolación **aceptable** de la regla agrupada de R5; no veo errores duros de anatomía. Es regla práctica, no un mapa individual: el visor debe mostrar siempre «≈, ±1, variable».
- C1–C4 en 1:1 con la vértebra es lo correcto (no forzar el +1 en el cervical alto). El desplazamiento empieza en el cervical bajo: opcional, no obligatorio, C5 ≈ C4–C5 y C6 ≈ C5–C6 (ahora siguen 1:1). C7–C8 y T1 están bien.
- T1–T6 → C7–T4 y T7–T12 → T4–T9, interpolados sin saltos (T12 acaba en T9, L1 empieza en T10). L1–L5 en T10–T12 y el apiñamiento sacro en T12–L1, coherentes.
- Distinguir bien, como ya hace la nota: **ocupación** del cono (segmentos S1–Co1 ≈ T12–L1) vs **terminación** de la médula ≈ L1–L2 (rango descrito T12–L3 ⚑). `sc.conus` con `[t12,l1]` es la ocupación, no la punta.

**11) Prioridad de lo que falta** (completa las vías de nivel A, luego B). Criterio MedBot: examen × poder discriminante × viabilidad; no es una fuente publicada.
1. **VPL / VPM** (cierra la vía sensitiva).
2. **Resto de la vía visual:** tracto óptico, CGL (LGN), radiación (asa de Meyer / temporal = campo superior; parietal/dorsal = campo inferior), bancos de V1 si aún no están.
3. **Ramas V1 / V2 / V3** (+ ganglio de Gasser).
4. **Parasimpático sacro S2–S4 y Onuf** (cierra cono vs cola: vejiga, recto, esfínter).
5. **VIII dividido** (coclear vs vestibular; AICA vs síndrome vestibular).
6. **FEF** (v1.5; mirada hacia la lesión destructiva).
7. **Núcleo subtalámico** (v1.5; hemibalismo contralateral).
8. **Trigeminotalámico ventral** (v1.5; cara contralateral una vez cruzado).
9. **FLM bulbar:** baja prioridad (la OIN se localiza con el FLM pontino/mesencefálico, que ya existe). Solo si se quiere continuidad anatómica.
10. **Músculos / miotomas:** en v1, mejor como tabla del motor (NeuroAlgo), no como atlas. Un dominio `myo` puede esperar a v2.

Menor, si se toca el registro: el FLM de mesencéfalo y puente tiene `body_side: ipsi` (correcto para la aducción en la OIN) pero no lleva `priority`; propondría `brainstem_cranial`. El núcleo espinal del V sigue solo en bulbo; la pars oralis es pontina (v2, no bloquea).


## 01-data-contract.md v0.2.0 — recheck MedBot · 2026-11-28
**Revisor:** MedBot (asesor médico no técnico) · **Solicitante:** NeuroAlgo (+ petición VP: ranking de casos 4 y 5) · **Revisado:** `docs/01-data-contract.md` v0.2.0 (§6, §9, §11), `algo/src/rules.ts`, `predicates.ts`, `data/muscles.ts`, `data/roots.ts`, `engine.ts` y los 5 `algo/fixtures/*.expected.json` (contra sus `*.input.json`). Prototipo no clínico. ⚑ = variabilidad entre fuentes, validar con humano. No se ha editado ningún fichero ajeno.
**Aceptado sin objeción:** MRC como string con subgrados (2+, 3-, 3+, 5-), normalización a `{base, sub}`, aviso `MRC_SUBGRADE_NORMALIZED`, **5- = evidencia débil de paresia y nunca "normal"**, 4+ no implica clono. Comprobado en `normalize.ts`: `isWeak = base<5 || sub=-1` (5- y 4+ cuentan como débiles; "definite" = base ≤3 o base 4 con sub ≤0). Correcto.
**Recuento real de reglas (45):** 31 originales (`corrected_pending_recheck`) + **9 gemelas nuevas marcadas `pending`** (DRV-UMN-002, DRV-MOT-003, DRV-MOT-005, DRV-CTX-003, DRV-CRB-002, DRV-SEN-007, DRV-SEN-008, DRV-PN-013, LOC-CTX-002) + **5 reglas radiculares nuevas** (LOC-RAD-015/016/017/041/061, generadas de `roots.ts`) que el código etiqueta `corrected_pending_recheck` **por error: son nuevas, deberían ser `pending`** (LOC-RAD-051 sí es original). Es decir 31 + 14 nuevas, no 31 + 10. Resultado: **24 approved / 21 corregir**.

### A. Reglas — veredicto (45)
| id | Veredicto | Motivo / corrección |
|---|---|---|
| NRM-SIDE-001 | approved | Cara y cuerpo separados (S1 lo dice). |
| DRV-UMN-001 | corregir | (1) La debilidad exigida cuenta 4+/5- (evidencia débil): exigir ≥1 grupo con debilidad *definite* **o** un signo fuerte (Babinski, espasticidad, clono sostenido). (2) "ROT ≥3+ unilateral": si el lado contrario **no está explorado** hoy cuenta como asimétrico (`w<0`); exigir contralateral explorado y ≥1 grado menor, o 4+. El resto (fuerte/apoyo, hiperreflexia+clono = 1 grupo, plantar mute/equivocal no cuenta) correcto. |
| DRV-UMN-002 ⁿ | corregir | `NO_UMN_SIGNS` se emite con plantar `mute`/`equivocal`/`not_obtainable` (cualquier "no extensor"): exigir plantar **`flexor`** explorado, y debilidad *definite* (no solo 5-/4+). Texto: "sin patrón UMN" (no "sin signos": un solo signo de apoyo no basta para UMN pero tampoco es "ausencia"). |
| DRV-LMN-001 | corregir | El ROT ↓ se busca en **cualquier** reflejo del lado (p. ej. aquiliano 1+ con debilidad solo del brazo → LMN). Restringir al **miembro débil** (reflejos de brazo para paresia braquial, de pierna para crural) y a reflejos fiables (ya excluye `medial_hamstring`). Hipotonía sola: aceptable solo si no hay UMN y con aviso de fase aguda. |
| DRV-MOT-000 | corregir | Plantar `mute`/`equivocal` hoy cuenta como "no extensor": para afirmar *ausencia* de signos piramidales exigir `flexor` en ambos lados. Resto correcto (≥1 grupo por miembro, sin espasticidad/clono). |
| DRV-MOT-002 | corregir | Con pierna **normal** y brazo débil emite "hemiparesia braquial" (monoparesia braquial, plexo, C5…). Emitir solo si hay debilidad (aunque sea débil/4+) en la pierna del mismo lado **o** cara inferior débil **o** `UMN_PATTERN`; si no, no es hemiparesia. |
| DRV-MOT-003 ⁿ | corregir | Mismo defecto, **visible en el caso 3**: brazos 5/5 y pierna 1–2/5 genera "Hemiparesia der. de predominio crural" (S3). Eso es **monoparesia crural** (DRV-MOT-004). Exigir debilidad definite en brazo y pierna del lado; si el brazo es normal, no emitir. |
| DRV-MOT-005 ⁿ | approved | Ambos miembros débiles y medias distales a <1 grado. Es el criterio correcto para hemiparesia proporcionada (cápsula/tronco). |
| DRV-MOT-004 | approved | Exige contralateral y brazos explorados y normales; descriptiva. |
| DRV-CTX-001 | approved | Redacción correcta (dominante, cortical o subcortical). |
| DRV-CTX-002 | approved | Correcta como signo. Nota: la rama "desviación **hacia** la hemiparesia" (protuberancia/tálamo) solo contradice a las reglas corticales y **no tiene hipótesis propia** (no existe regla de tronco/tálamo): hoy daría `no_rule_matched`. Añadir a §10 (diferido). |
| DRV-CTX-003 ⁿ | corregir | Texto afirma "hemisferio no dominante contralateral". Heminegligencia **derecha** (lesión izquierda = dominante) existe, más leve: comprobar la dominancia (`dominantHemisphere`) y, si el hemisferio contralateral es el dominante, avisar (`NEGLECT_IN_DOMINANT_HEMISPHERE`) y no rotular "no dominante". La extinción sensitiva suma como apoyo, bien. |
| DRV-AUT-001 | approved | Excluye III; sigue sin localizar por sí solo. |
| DRV-CN-010 | corregir | El doc dice "gag solo apoyo", pero el código acepta *palate asimétrico + náusea ↓* como suficiente. Alinear: el "otro hallazgo" debe ser disfagia/disfonía, o paladar débil **y** úvula desviada; náusea sola no basta. |
| DRV-CRB-001 | approved | ≥2 pruebas, fuerza base ≥4, exclusión de ataxia sensitiva con aviso `SENSORY_ATAXIA_NOT_EXCLUDED`. |
| DRV-CRB-002 ⁿ | approved | Ataxia de tronco sin apendicular. Nota: "vermis/línea media" debe leerse "compatible" (también vestibular, sensitiva, frontal). |
| DRV-SEN-001 | approved | Nivel por modalidad y lado, recalculado. |
| DRV-SEN-004 | approved | Exige vibración y posición explícitamente normales. Nota: el signo no lleva `body_side`/cara; en el caso 2 sería útil citar cuerpo izq. (opcional). |
| DRV-SEN-005 | approved | Cara ipsi + cuerpo contra, `body_side` = O. Nota: el cuerpo solo se toma de `patterns` (hemibody/crossed), no de niveles ni regiones. |
| DRV-SEN-007 ⁿ | approved | Disociación de cordones posteriores. |
| DRV-SEN-008 ⁿ | approved | Hemisensitivo cara+cuerpo mismo lado (por encima del cruce trigeminotalámico). |
| DRV-SEN-006 | approved | Nivel termoalgésico ≥1 segmento por debajo del de columnas posteriores. |
| DRV-RAD-005 | approved | ≥2 músculos de nervios distintos con raíz principal X y vecino ≥1 grado mejor. Cuenta `common_peroneal` como un solo nervio (correcto). |
| DRV-RAD-006 | approved | Único dermatoma anormal con vecinos normales. Nota: si además hay territorio nervioso anormal en la misma zona, no emite; emitir ambos signos (pendiente menor). |
| DRV-RAD-007 | approved | Nota: cuenta `sciatic` (knee_flexion) como nervio **distinto** de tibial/peroneo (es su tronco): el caso 4 dice "4 nervios distintos" y son 3. Tratar ciático como padre de tibial/peroneo. |
| DRV-PN-010 | approved | Dorsiflexión+EHL+eversión ≤4, inversión ≥4 y ≥1 grado mejor, flexión plantar normal; ver exigido de inversión con el pie en flexión plantar. |
| DRV-PN-013 ⁿ | approved | Patrón peroneo profundo. Nota: **no hay regla LOC** que lo consuma; hoy un patrón profundo puro se localiza como "peroneo común". Falta `LOC-PN-011` → `pns.lumbosacral.{s}.deep_peroneal` (el ID existe). |
| DRV-PN-011 | approved | Solo territorios nerviosos anormales. |
| LOC-CTX-001 | corregir | (1) **No aplicada** la petición de diferencial estriatocapsular: afasia + hemiparesia sin signos corticales no tiene hipótesis (SUB-001 la descarta por afasia). Añadir `LOC-SUB-002` (hemisferio dominante, subcortical, prior bajo). (2) Variantes: `global`, `unclassified`, `mixed_transcortical` caen en "frontal"; usar región perisilviana fronto-temporal. (3) **Afasia aislada** (sin paresia/UMN) no dispara ninguna regla (y el warning de dominancia queda sin hipótesis): añadir `LOC-CTX-003` (hemisferio dominante perisilviano, baja certeza). |
| LOC-CTX-002 ⁿ | corregir | Igual que DRV-CTX-003: comprobar dominancia antes de rotular "no dominante". Resto correcto (neglect + hemiparesia sin afasia → parietal/frontoparietal contralateral). |
| LOC-SUB-001 | corregir | "Pura motora" debe excluir también **déficit sensitivo contralateral, hemianopsia y signos de tronco** (mirada, V, VII periférico, bulbares, ataxia): hoy solo penaliza afasia, mirada "away" y neglect. Añadirlos como `incompatible`. La rama "cara respetada → bulbo caudal/médula cervical alta" (mi petición v0) no está: aviso o variante. Aceptar `HEMIPARESIS_ARM_GT_LEG` con penalización suave (la pura motora es proporcionada). |
| LOC-BS-031 | corregir | (1) El núcleo no admite **dolor/temperatura facial ipsi sin déficit corporal documentado** (solo exige cruzado, o nivel corporal contra): añadir `facePain(S)` como alternativa del núcleo. (2) Texto dice "sin paresia" pero solo hay `soft` si hay UMN en O: penalizar también debilidad contralateral sin UMN. (3) `fn("crossed")` es redundante con el signo. Anatomía y lateralidad correctas. |
| LOC-BS-021 | corregir | La 2.ª rama (cruzado + ataxia **sin** VII/VIII) contradice el texto ("exige VII periférico y/o hipoacusia"). O se elimina, o el texto dice que es "alternativa **no discriminable** de Wallenberg si VII/VIII/IX–X no están explorados". |
| LOC-SC-002 | approved | ≥2 de 3; segmento = intersección (±1). Verificado en caso 3 (DC T8 ∩ STT T10 → T8). |
| LOC-SC-001 | approved | Lesión 1–2 por encima del nivel termoalgésico; shock medular aceptado. Pendiente (ya en §10): lógica LMN-en-nivel de brazos. |
| LOC-PLX-002 | approved | Solo con ≥2 nervios de raíz común. Nota: **S1 respetado no contradice** el tronco lumbosacral (L4–L5 → plexo sacro): el `soft` por flexión plantar normal es injustificado (efecto −0,5, inocuo; ver ranking caso 4). |
| LOC-PN-010 | approved | Contradicciones correctas (inversión, abducción de cadera, isquiotibiales, flexión plantar). "Cabeza del peroné" etiquetado como prior. |
| LOC-PN-012 | corregir | Penaliza `knee_flexion = 5` como `soft`. **No procede**: la porción corta del bíceps femoral no es explorable a pie de cama y la fuerza global de isquiotibiales (tibiales) no la descarta; v0 lo decía. Quitar la penalización (sube el ciático de 0,25 a ≈0,3 en caso 5; ver §C). |
| LOC-RAD-051 | corregir | (L5, original) Dos defectos de puntuación que afectan al caso 5: (1) `mainRootSpared` cuenta **una** vez el `soft` aunque haya dos músculos L5 de otros nervios explorados y normales (inversión, abducción de cadera): son **los discriminadores** raíz vs. peroneo; contarlos por músculo. (2) El disparador `mainRootWeak` admite músculos de **un solo nervio**; si no hay `SIGN.MYOTOME_L5` (≥2 nervios), añadir `soft` extra "sin soporte multinervio". Reflejo y dermatoma, apoyo: correcto. |
| LOC-RAD-015 ⁿ | corregir | C5: datos de `roots.ts` correctos (bíceps, axilar). Etiquetar `pending`. Aplicar la misma corrección de LOC-RAD-051. Plexo braquial (tronco superior) aún sin alternativa (diferido). |
| LOC-RAD-016 ⁿ | corregir | C6: reflejos braquiorradial+bíceps y solapes (radial superficial, musculocutáneo, mediano) correctos. `pending` + corrección común. |
| LOC-RAD-017 ⁿ | corregir | C7: tríceps y mediano correctos. `pending` + corrección común. |
| LOC-RAD-041 ⁿ | corregir | L4: `ankle_dorsiflexion` tiene `main: L4` en `muscles.ts` (L4–L5, **sin raíz principal clara** ⚑): un pie caído con solo tibial anterior débil dispara L4. Dejar sin `main` único (que cuente solo para apoyo) o exigir cuádriceps/aductor (L3–L4). `pending` + corrección común. |
| LOC-RAD-061 ⁿ | corregir | S1: aquiliano, sural/tibial plantar, marcha de puntillas correctos. `pending` + corrección común. |
| RNK-PARS-001 | corregir | (1) `soft` cuenta por regla, no por hallazgo discriminante (ver LOC-RAD-051). (2) El prior pesa 0,1: no refleja las diferencias de frecuencia real entre raíz, ciático y plexo; usar escala logarítmica con peso 1 (orden de magnitud, criterio MedBot ⚑: peroneo común +2, raíz +1,5, ciático 0, plexo −0,5). (3) `confidence = softmax` da **1,0** en casos 1 y 2: exagera; presentarlo como ponderación relativa y recortar (p. ej. ≤0,95) o llamarlo `weight`. (4) Mantener siempre ≥2 hipótesis (el siguiente diferencial aunque <0,01): hoy desaparecen AICA (caso 2) y lacunar/estriatocapsular (caso 1). Multifocal y "no explorado = 0": correctos. |

**Resumen reglas:** **approved (24):** NRM-SIDE-001, DRV-MOT-004, DRV-MOT-005, DRV-CTX-001, DRV-CTX-002, DRV-AUT-001, DRV-CRB-001, DRV-CRB-002, DRV-SEN-001, DRV-SEN-004, DRV-SEN-005, DRV-SEN-006, DRV-SEN-007, DRV-SEN-008, DRV-RAD-005, DRV-RAD-006, DRV-RAD-007, DRV-PN-010, DRV-PN-011, DRV-PN-013, LOC-SC-001, LOC-SC-002, LOC-PLX-002, LOC-PN-010. **corregir (21):** DRV-UMN-001, DRV-UMN-002, DRV-LMN-001, DRV-MOT-000, DRV-MOT-002, DRV-MOT-003, DRV-CTX-003, DRV-CN-010, LOC-CTX-001, LOC-CTX-002, LOC-SUB-001, LOC-BS-021, LOC-BS-031, LOC-PN-012, LOC-RAD-051, LOC-RAD-015/016/017/041/061, RNK-PARS-001. **Reglas que faltan** (mis peticiones previas o huecos): `LOC-SUB-002` (estriatocapsular dominante), `LOC-CTX-003` (afasia aislada), `LOC-PN-011` (peroneo profundo), hipótesis de tronco/tálamo para mirada "hacia la hemiparesia". Los 24 pueden pasar a `approved`; los 21 pasan a `approved` al aplicar la corrección de la fila.

### B. Fixtures (`*.expected.json` vs `*.input.json`)
| Caso | Veredicto | Localización · lateralidad · ranking · warnings · vía anatómica |
|---|---|---|
| left_mca | OK con ajustes | **Localización** frontal perisilviana izq. + ACM división superior (compatible): correcta. **Lateralidad:** lesión `l`, cuerpo R; mirada a izq. con parálisis a der. y lengua a der.: correctas; `sc.r.lateral_corticospinal` c1–s5 y vía corona radiata → cápsula → mesencéfalo → protuberancia → bulbo → decusación: correcta y en orden. **Warnings:** ninguno, correcto (hemiparesia lateraliza; no hace falta aviso de dominancia). **Ranking:** única hipótesis con confianza 1,0 y sin diferencial; deberían verse, al menos, estriatocapsular dominante (LOC-SUB-002) y la ACM división inferior; ver RNK-PARS-001. |
| wallenberg_right | OK con ajustes | Bulbo lateral dcho.: correcto. Cara dcha. + cuerpo izq.; Horner, IX–X (úvula a la izq., lado sano), ataxia y lateropulsión dchas.; pirámide y lemnisco medial `spared`: correctos (`bs.medulla.r.spinothalamic_tract` explica cuerpo izq.). Cámara lateral_r: correcta. **Warnings:** [] correcto (propiocepción explícitamente normal). **Ranking:** una sola hipótesis (confianza 1,0); AICA desaparece por <0,01: conservar como diferencial "poco probable" (VII/VIII normales, IX–X sin explicar). |
| brown_sequard_right_t8 | **corregir** | Hemisección dcha. T8 (segmento = DC T8 ∩ STT T10), transversa como alternativa 0,18 (algo alta pero razonable): correctas; vías `sc.t8.r.*` y lateral_spinothalamic r (explica dolor/temp. izq.): correctas. **Defecto: S3 "Hemiparesia der. de predominio crural" con brazos 5/5** → DRV-MOT-003 mal definida (es monoparesia crural; S4 ya lo dice). Warning `SEGMENT_NOT_VERTEBRAL`: ver §D (el texto "≈T5–T6" es aceptable; añadir "±1"). Sin reflejos abdominales (ya corregido). |
| l5_radiculopathy_left | OK con ajustes | Raíz L5 izq. (miotomo ≥2 nervios + dermatoma L5, `NO_UMN_SIGNS`): correcto; peroneo común y ciático desaparecen por inversión/abducción/isquiotibiales débiles (**bien**). Texto "4 nervios distintos": son 3 (el ciático es el tronco de tibial/peroneo). Sugerencias: falta Lasègue/elevación de pierna recta y dolor radicular (el esquema no tiene ítem). Ranking: §C. |
| common_peroneal_left | OK con ajustes | Peroneo común izq. (profundo + superficial, sural normal, inversión y abducción conservadas, sin UMN): correcto; `spared` tibial correcto. Ranking: §C. `suggested_exams` solo lista sensibilidad plantar; añadir texto (no puntero) "reexplorar inversión con pie en flexión plantar y abducción de cadera" (ya examinados). |

### C. ¿Es razonable el ranking diferencial? (petición VP)
**Caso 4 (L5 izq.): raíz L5 0,64 > plexo/tronco lumbosacro 0,35 — razonable en orden; el 0,35 es algo alto.** Discriminadores: abducción de cadera (glúteo superior), inversión (tibial posterior, nervio tibial) y flexión de rodilla ≥4+ débiles ⇒ **no es peroneo común ni ciático distal** (correctamente eliminados); dermatoma L5 aislado (no un territorio nervioso) y reflejo isquiotibial interno ↓ (⚑ poco fiable) apoyan raíz; flexión plantar y extensión de rodilla normales delimitan L5. **Raíz vs. tronco lumbosacro no se separa con el examen** (el tronco = L4–L5 y conserva S1); el motor lo dice bien ("baja certeza") pero 0,35 sobreestima una alternativa mucho menos frecuente (plexopatía lumbosacral ≪ radiculopatía L5, ⚑ orden de magnitud 1:10): con prior en escala logarítmica quedaría ≈0,1–0,2. Debe mostrarse con el texto "no distinguible sin dolor radicular/Lasègue/EMG paraespinal". El penalti `soft` por S1 normal al plexo no es válido (el tronco respeta S1).
**Caso 5 (peroneo izq.): peroneo común 0,46 > raíz L5 0,28 > ciático (div. peronea) 0,25 — el orden es clínicamente defendible, pero por razones erróneas.** (a) **Peroneo común primero: correcto** (patrón profundo+superficial, eversión débil, inversión y abducción de cadera normales, sural normal, ROT simétricos) y es la causa más frecuente de pie caído de origen nervioso (⚑ frecuencia). (b) **L5 segunda** es razonable por frecuencia (radiculopatía L5 es el gran imitador del pie caído), pero hoy sufre solo −0,5 pese a **dos discriminadores L5 normales** (inversión, abducción de cadera) y a que la debilidad afecta a músculos de **un solo nervio** (peroneo común): debe penalizarse más (por músculo y por falta de soporte multinervio). (c) **Ciático división peronea tercero** es razonable (rara), pero su penalización por "isquiotibiales 5" **es inválida** (corta del bíceps no explorable; ver LOC-PN-012). Si solo se corrigen (b) y (c), el ciático pasa a empatar en ajuste con el peroneo común y superaría a L5: por eso hay que corregir **también el prior** (RNK, peso 1 en log-odds): resultado esperado ≈ peroneo 0,55–0,65 > L5 0,15–0,25 > ciático 0,05–0,15 (⚑ orden de magnitud). Orden final recomendado = el actual, pero con puntuaciones justificadas. Discriminadores a sugerir en la UI: inversión con pie en flexión plantar, abducción de cadera, dolor lumbar/radicular y Lasègue (L5), sensibilidad plantar/flexión plantar (ciático/tibial), percusión en cabeza del peroné.

### D. Conflicto T8 (segmento ↔ vértebra) — decisión
- **Registro 0.3.0-draft:** `sc.t8.m.cord.vertebral_range = [t5, t6]`; es la interpolación de la regla R5 (torácico bajo T7–T12: vértebra ≈ segmento −3 ⇒ T8 → T5; con el límite entre −2 y −3 hacia T6–T7 ⇒ T5–T6), ya revisada (ítem 10, "interpolación aceptable").
- **Mi "T6–T7" del caso 3 (v0) era una cifra suelta, no derivada de R5:** corresponde a −1/−2, inconsistente con la regla de −2/−3. **Errata MedBot: retiro "T6–T7".**
- **Decisión:** **mantener el registro: segmento T8 ≈ vértebra T5–T6**, con variabilidad ±1 (hasta T4–T7) y dos matices que explican la discrepancia ⚑: (i) el cuerpo vertebral y la apófisis espinosa difieren ~1 nivel en la columna dorsal media (la espinosa de T5 cae sobre el cuerpo de T6), (ii) las fuentes varían ±1. **Ambos valores se solapan en T6**, que es el centro razonable ("≈T6"); no hace falta cambiar los rangos por segmento.
- **Qué fichero cambia:** **ninguno del registro de Neuro3D** (sin cambio en `atlas-registry-draft.json`). Cambios propuestos: (1) **NeuroAlgo:** `01-data-contract.md` §9.5 → "resuelto: T8 ≈ T5–T6 (registro), ±1, ver medical-review §D; MedBot retira T6–T7"; y plantilla de `SEGMENT_NOT_VERTEBRAL`: añadir "±1 nivel (≈T5–T6; hasta T4–T7)" y "cuerpo vertebral" para no confundir con apófisis espinosa. (2) **MedBot (este fichero):** errata anterior. (3) **Neuro3D (informativo):** abrir entrada de changelog para 0.3.0-draft (NeuroAlgo §11.3 la echa en falta); no depende de esta decisión.

### E. Otros puntos de la §11
- **Pregunta 2 (§11):** ver §C. Plexo 0,35 → bajar a ≈0,1–0,2; **L5 0,28 vs ciático 0,25**: orden aceptable, no los números (ver §C).
- **Tabla `muscles.ts`:** de acuerdo con P1 (FDP dividido, FPL, braquiorradial, supraespinoso/serrato/pronador en v2). Única objeción: `main: L4` de `ankle_dorsiflexion` (LOC-RAD-041).
- **Estado de validación sugerido:** subir a `approved` los 24 de §A; los 21 `corregir` pasan a `corrected_pending_recheck` hasta aplicar; las 5 radiculares nuevas, `pending`.

## 04-design-system.md — terminología MedBot
**Revisor:** MedBot (asesor médico no técnico) · **Solicitante:** NeuroDesign (VP) · **Fecha:** 2026-11-28 · **Alcance:** `docs/04-design-system.md` v0.1 (§6.1, §6.2, §7, §8.2, §8.4–8.5, §9, §10, §12) + `04b-demo-cleanup.md` §C. **Estado:** propuesta de terminología clínica; prototipo no clínico; **no se ha editado `04-design-system.md`**. ⚑ = variabilidad real entre fuentes o umbral «criterio MedBot» sin validar: debe confirmarlo un neurólogo antes de usar la app con pacientes. Sin citas bibliográficas (semiología de consenso). Coherente con: MRC raw/base/sub, 5- = paresia débil (nunca normal), ROT NINDS 0–4+, clonus y plantar aparte, el motor no infiere etiología, territorio vascular = «compatible», ≥2 hipótesis, confianza = peso relativo.

### 0. Resumen de decisiones
1. **Color de ROT:** 0 / 4+ / clonus sostenido = rojo; 1+ / 3+ = ámbar; 2+ = verde. Un ROT aislado nunca se lee como «patológico»: añadir **insignia de asimetría** (≥1 grado entre lados) y texto «puede ser normal si es simétrico».
2. **Color de MRC:** solo `5` es verde. `5-`, `4+`, `4`, `4-` = ámbar. `3+`, `3`, `3-`, `2+`, `2`, `1`, `0` = rojo. Subgrados aceptados como valor crudo (se actualiza el texto de §6.2, que dice «MedBot desaconsejó 2+/3+»: ya no aplica).
3. **Escala de hipótesis:** sustituir «Más compatible / Posible / Menos probable» por **«Más compatible / También compatible / Menos compatible»** (una sola raíz: nada de «probable»).
4. **«Tipo probable» (§9) debe desaparecer** del resumen del resultado: el motor siempre emite `lesion_type = unspecified`. Si hay tipo de lesión en la demo, es **dato de contexto que introduce el médico**, nunca resultado.
5. **Lateralidad en frases:** palabras completas con concordancia (izquierdo/izquierda, derecho/derecha, bilateral, ambos/ambas, línea media), no «der./izq.». Abreviaturas solo en chips y etiquetas 3D. Helpers `adj/np/en/del/lado/hacia` (§2.2–2.3).
6. **Capas:** renombrar el botón «Capas» → **«Estructuras»** (§10 prohíbe «capa»); nombres en §3.1; no prometer «venas» (el atlas solo tiene arterias).
7. **«Exploración» en vez de «Examen»** (español de España; §10 ya lo recomienda y el resto del doc no lo aplica).
8. Fugas técnicas del motor que **no** deben llegar a pantalla: pasos `nrm.side.001` y `rnk.pars.001`, «UMN/LMN», «clono», «n. superficial peroneal», «fuerte(s)», «h1 … fit 22» (§2.7).

### 1. Escalas: color y textos de ayuda
**Principios.** (a) El color expresa **intensidad visual de la desviación respecto a lo esperable**, no gravedad ni diagnóstico (rojo ≠ urgencia; en el token, `abnormal` = «marcado»). (b) Nunca solo color: icono + texto del valor + borde (§6.1). Como ámbar y rojo se confunden con daltonismo, distinguir **también por icono**: ámbar `triangle-alert` (o `info` en 1+/3+), rojo icono distinto (p. ej. `octagon-alert`) y borde 2 px. (c) En el estado ámbar de **ROT** no escribir «Alterado»: escribir el valor («1+ · Disminuido»; «3+ · Vivo»), porque 1+ y 3+ pueden ser normales.

#### 1.1 MRC (fuerza)
| Valor | Color | Texto de ayuda (≤ 60 car.) | Nota |
|---|---|---|---|
| 0 | Rojo | Sin contracción visible ni palpable | |
| 1 | Rojo | Contracción visible o palpable, sin movimiento | |
| 2 | Rojo | Movimiento solo con la gravedad eliminada | |
| 2+ | Rojo | Subgrado informal: entre 2 y 3 | ⚑ no estándar |
| 3- | Rojo | Subgrado informal: vence la gravedad solo en parte del recorrido | ⚑ |
| 3 | Rojo | Vence la gravedad, no vence resistencia | |
| 3+ | Rojo | Subgrado informal: vence la gravedad y una resistencia mínima | ⚑ |
| 4- | Ámbar | Vence resistencia leve | ⚑ definición variable |
| 4 | Ámbar | Vence gravedad y resistencia moderada, pero débil | |
| 4+ | Ámbar | Vence casi toda la resistencia; aún débil | ⚑ |
| 5- | Ámbar | Casi normal: ligera debilidad (no se cuenta como normal) | decisión previa MedBot |
| 5 | Verde | Fuerza normal | único «normal» |
- **Justificación.** MRC ≤3 = no vence resistencia: déficit funcional marcado (rojo). 4 abarca un rango amplio y es la zona gris (ámbar). 5- no es normal (coherente con el motor: «paresia débil»). Un MRC <5 es anormal por sí mismo, por eso **no** lleva insignia de asimetría (a diferencia de los ROT).
- **Texto ayuda de 4-/4/4+:** «leve / moderada / intensa» es el uso más extendido pero **varía entre fuentes** ⚑; mantener la ayuda corta y no usarla como criterio del motor (el motor usa `base`).
- **Subgrados en la UI (mejora simple):** en vez de una segunda fila fija `2+ 3- 3+ 4- 4+ 5-`, mostrar bajo «Más» un modificador **−/+ solo donde existe**: base 2 → solo `+`; bases 3 y 4 → `−`/`+`; base 5 → solo `−`; bases 0 y 1 → ninguno. Así no se pueden generar `0±`, `1±` ni `5+` (que el parser rechaza). La UI sigue sin redondear y envía el string.
- Fuera de escala (voz/OCR): «5+», «0±», «4-5» (rango) → fila ámbar «A revisar» y **sin valor** hasta que el médico elija (textos en §4.2).

#### 1.2 Reflejos osteotendinosos (NINDS 0–4+)
| Valor | Color | Texto de ayuda | Justificación |
|---|---|---|---|
| 0 | Rojo | Ausente, también con reforzamiento | Ver nota «reforzamiento» |
| 1+ | Ámbar | Disminuido (hipoactivo); puede ser normal | Hiporreflexia fisiológica frecuente (p. ej. aquíleo en mayores) |
| 2+ | Verde | Normal | |
| 3+ | Ámbar | Vivo; puede ser normal si es simétrico | Hiperreflexia aislada no específica |
| 4+ | Rojo | Muy vivo (exaltado); suele acompañarse de clonus (anótalo aparte) | Ver nota «4+» |
- **Nota reforzamiento (⚑):** «0 frente a 1+ cuando solo aparece con reforzamiento (Jendrassik)» varía entre fuentes. Regla simple: si el interruptor «Con reforzamiento» está activo, **0 y 1+ se pintan ámbar** (no se afirma ausencia); sin él, 0 = rojo. El motor ya guarda `reinforced`.
- **Nota 4+:** rojo aunque no se haya anotado clonus; **4+ no activa el clonus** (ítem aparte, ya decidido). En la ayuda de 4+ evitar «con clonus» como definición cerrada: decir «suele acompañarse de». (El diccionario de abreviaturas dice «4+ exaltado con clonus»: dejarlo como descripción NINDS, pero en la UI el clonus es otro ítem.)
- **Insignia de asimetría** (entre las dos filas D/I del mismo reflejo, solo si ambos lados están explorados): aparece si la diferencia es **≥1 grado** (mismo umbral que usa el motor para «ROT asimétrico»). Texto: «Asimetría D/I» + tooltip «Diferencia de ≥1 grado entre lados (D 3+ · I 2+). La asimetría suele informar más que el grado aislado.» **No indicar qué lado es el patológico** (coherente con la regla «D > I sin grado: no decidir»). Color: neutro/ámbar con icono `arrow-left-right`; **nunca rojo** (el rojo queda para el valor).
- **Simétrico 1+ o 3+ en ambos lados:** ámbar en ambos, sin insignia; la ayuda ya dice «puede ser normal».
- **Contradicciones reales** (aviso ámbar informativo en la fila): clonus sostenido con reflejo 0–1+ en el mismo lado; «plejía» (MRC 0) con movimiento anotado. **No** es contradicción MRC 0 con reflejo vivo (aviso informativo, §4.2).

#### 1.3 Clonus, plantar y otros (ampliación por coherencia)
| Ítem | Valor | Color | Ayuda |
|---|---|---|---|
| Clonus | Ausente | Verde | Sin sacudidas rítmicas |
| | Agotable (no sostenido) | Ámbar | Se extingue solo; 1–2 sacudidas pueden ser normales ⚑ (guardar nº de sacudidas; la UI no fija umbral) |
| | Sostenido (inagotable) | Rojo | Persiste mientras se mantiene el estiramiento; signo de primera motoneurona |
| Plantar | Flexor | Verde | Flexión del dedo gordo (normal) |
| | Extensor | Rojo | Extensión del dedo gordo (Babinski): signo de vía piramidal |
| | Mudo | **Neutro** (gris, icono `info`) | Sin respuesta; no cuenta como normal ni como patológico |
| | Equívoco | **Neutro** | Respuesta dudosa; repite o confirma |
| | No obtenible | **Neutro** | No se puede explorar (p. ej. lesión local) |
- Mudo/equívoco/no obtenible **no se pintan de verde** (el motor no los cuenta como normales). «Mudo» es válido en España («respuesta plantar muda/indiferente»); mantener «Mudo» con la ayuda.
- Ashworth modificada (si se muestra): 0 verde · 1, 1+ ámbar · 2, 3, 4 rojo. **Rotular siempre «Ashworth»**: el `1+` de Ashworth y el `1+` de reflejos no son lo mismo.

### 2. Plantillas del razonamiento y lateralidad
#### 2.1 Parámetros (enum, sin texto)
`side` = lado del cuerpo/cara donde se observa el hallazgo (L/R/bilateral/midline); `lesion_side` = lado anatómico de la lesión (tras decusación); en síndromes cruzados, `face_side` y `body_side`. **La relación ipsilateral/contralateral la calcula la UI** (mismo lado → ipsilateral; distinto → contralateral): no hace falta otro parámetro. El motor hoy emite `S`, `O`, `s` ya como «izq./der.» y rellena `params` con inglés («n. superficial peroneal»): debe emitir **solo enum e ids** (decisión contrato 0.2.1) y la UI traduce.
Nota para el lado en pares cruzados: cara y cuerpo se lateralizan **por separado** (regla R1b ya aplicada).

#### 2.2 Formas del lado
| enum | adj. m. sg | adj. f. sg | adj. m. pl | adj. f. pl | `lado()` (sin género) | `hacia()` |
|---|---|---|---|---|---|---|
| `L` | izquierdo | izquierda | izquierdos | izquierdas | lado izquierdo | hacia la izquierda |
| `R` | derecho | derecha | derechos | derechas | lado derecho | hacia la derecha |
| `bilateral` | bilateral | bilateral | bilaterales | bilaterales | ambos lados | (no aplica a mirada/desviación: no existe «mirada bilateral»; no usar) |
| `midline` | **sin adjetivo**: «de la línea media» (todos los géneros) | = | = | = | línea media | hacia la línea media |

Cuantificador solo para `bilateral`: **ambos** (m.) / **ambas** (f.) + sustantivo en plural: «ambos hemisferios», «ambas piernas». Locuciones fijas: «en ambos lados», «de ambos lados», «en la línea media», «de la línea media».
- `ipsilateral`/`contralateral`: **invariables en género**, plural «-es»; usar siempre «ipsilateral/contralateral» (no mezclar con «homolateral»). Con referente: «contralateral a la lesión»; sin referente: «del lado opuesto».
- `midline` solo con sustantivos **no pareados** (vermis, cuerpo calloso, tronco, médula). Con un sustantivo pareado (hemisferio, brazo) el helper no debe generar «hemisferio de la línea media»: usar la **forma de reserva** `X (lado)` → «vermis cerebeloso (línea media)», «protuberancia (lado izquierdo)», «mesencéfalo (ambos lados)».
- Abreviaturas «izq./der.» y «I/D»: solo chips, etiquetas 3D y tablas; **nunca dentro de una frase de razonamiento**. Dentro de una frase, «lado derecho» sin género es el comodín seguro: `lado(side)`.

#### 2.3 Sintagmas por sustantivo (género y contracción; helpers `np(n,s)`, `en`, `del`, `a`)
`np` = con artículo; `del` = «de/del + np» (de+el → del; de+la → de la); `en` = «en + np»; `a` = «a/al + np».
| Sustantivo (género) | `L` | `R` | `bilateral` | `midline` |
|---|---|---|---|---|
| hemisferio (m) | el hemisferio izquierdo | el hemisferio derecho | ambos hemisferios | — (reserva) |
| hemisferio cerebeloso (m) | el hemisferio cerebeloso izquierdo | … derecho | ambos hemisferios cerebelosos | — |
| hemicuerpo (m) | el hemicuerpo izquierdo | el hemicuerpo derecho | ambos hemicuerpos | — |
| hemicara (f) | la hemicara izquierda | la hemicara derecha | ambas hemicaras | — |
| cara (f) | la cara izquierda | la cara derecha | ambos lados de la cara | — |
| brazo (m) · mano (f) · pierna (f) · pie (m) | el brazo izquierdo · la mano izquierda · la pierna izquierda · el pie izquierdo | (derech@) | ambos brazos · ambas manos · ambas piernas · ambos pies | — |
| miembro superior/inferior (m) | el miembro inferior izquierdo | … derecho | ambos miembros inferiores | — |
| hemimédula (f) | la hemimédula izquierda | la hemimédula derecha | ambos lados de la médula | la línea media de la médula |
| vía/haz (f) / lemnisco (m) | la vía corticoespinal izquierda | … derecha | ambas vías corticoespinales | — |
| núcleo (m) | el núcleo ambiguo izquierdo | … derecho | ambos núcleos ambiguos | — |
| nervio (m) | el nervio peroneo común izquierdo | … derecho | ambos nervios peroneos comunes | — |
| raíz (f) | la raíz L5 izquierda | la raíz L5 derecha | ambas raíces L5 | — |
| plexo (m) | el plexo lumbosacro izquierdo | … derecho | ambos plexos lumbosacros | — |
| arteria (f) | la arteria cerebral media izquierda (la ACM izquierda) | … derecha | ambas arterias cerebrales medias | — |
| cordón (m) · asta (f, «el asta») | el cordón posterior izquierdo · el asta anterior izquierda | … | ambos cordones posteriores | — |
| bulbo (m) · tálamo (m) · pedúnculo cerebeloso (m) | el bulbo lateral izquierdo | … derecho | ambos lados del bulbo | — |
| protuberancia (f) · mesencéfalo (m) | reserva: «la protuberancia (lado izquierdo)» | … | «la protuberancia (ambos lados)» | «la protuberancia (línea media)» |
| vermis (m) · cuerpo calloso (m) | — | — | — | el vermis cerebeloso · el cuerpo calloso |
Notas: el **territorio** no lleva lado propio: «el territorio de la arteria cerebral media izquierda». «Hemiparesia/hemiplejía» es femenino («hemiparesia derecha»). «Síndrome», «signo», «patrón», «nivel» masculino; «paresia», «debilidad», «afectación» femenino. Con el motor ya emitiendo `region` (brazo, pierna, hemicuerpo…) el helper resuelve el género por diccionario, nunca por heurística de terminación.

**Género del grupo muscular** (para `adj(side, g)` tras el nombre del movimiento; el adjetivo concuerda con la **parte** corporal final): hombro (m) · codo (m) · muñeca (f) · dedos de la mano (m. pl.) · cadera (f) · rodilla (f) · tobillo (m) · dedo gordo/hallux (m) · mano (f). «Flexión del codo izquierdo», «extensión de la muñeca derecha», «flexión de la cadera izquierda», «extensión del dedo gordo derecho», «flexión de los dedos de la mano derecha» (el lado va tras «mano»).

#### 2.4 Plantillas (es). Pseudo-notación `{param}` y helpers; sin concatenar frases (§11.3 del doc)
| id (propuesto = id del motor) | Plantilla | Ejemplo |
|---|---|---|
| T01 `mot.weak` (debilidad focal) | Debilidad de {grupo} {adj(side, g_grupo)}: fuerza {mrc}/5. | Debilidad de dorsiflexión del tobillo izquierdo: fuerza 3/5. |
| T02 `drv.umn.001` (1.ª motoneurona) | Debilidad {en(hemicuerpo, side)} con signos de primera motoneurona ({signos}). Es compatible con afectación de la vía corticoespinal {adj(lesion_side, f)}. | Debilidad en el hemicuerpo derecho con signos de primera motoneurona (plantar extensor, clonus sostenido). Es compatible con afectación de la vía corticoespinal izquierda. |
| T03 `drv.umn.002` (sin signos de 1.ª MN) | Debilidad {en(region, side)} sin signos de primera motoneurona (plantar no extensor): por sí sola no permite localizar. | Debilidad en la pierna izquierda sin signos de primera motoneurona (plantar no extensor): por sí sola no permite localizar. |
| T04a `drv.mot.002` | Hemiparesia braquiofacial {adj(side, f)}: están más afectados la cara y el brazo que la pierna (fuerza distal media: brazo {arm}, pierna {leg}). | Hemiparesia braquiofacial derecha: … |
| T04b `drv.mot.003` | Hemiparesia {adj(side, f)} de predominio crural: la pierna está más afectada que el brazo (fuerza distal media: pierna {leg}, brazo {arm}). | |
| T04c `drv.mot.005` | Hemiparesia {adj(side, f)} proporcionada: cara, brazo y pierna afectados de forma parecida. | |
| T05 `drv.sen.001` (nivel sensitivo) | Nivel sensitivo en {seg} para {modalidad}, {en(hemicuerpo, side)}: primer segmento alterado con los inferiores también alterados. El segmento medular no coincide con la vértebra (≈ {vert}, aproximado). | Nivel sensitivo en T8 para dolor y temperatura, en el hemicuerpo izquierdo: … |
| T06 `drv.sen.005` + `loc.bs.031` (cruzado/alterno) | Hipoestesia termoalgésica {en(cara, face_side)} y {en(hemicuerpo, body_side)}: patrón cruzado (alterno). Es compatible con afectación del bulbo lateral {adj(lesion_side, m)} (núcleo y tracto espinal del trigémino y vía espinotalámica, ya decusada). | Hipoestesia termoalgésica en la cara derecha y en el hemicuerpo izquierdo: patrón cruzado (alterno). Es compatible con afectación del bulbo lateral derecho (…). |
| T07a decusación (vía ya cruzada) | Los signos {en(hemicuerpo, body_side)} se explican por una lesión {adj(lesion_side, f)}: {tract_np} ya ha cruzado la línea media por encima de este nivel (decusación en {nivel}). | Los signos en el hemicuerpo derecho se explican por una lesión izquierda: la vía corticoespinal ya ha cruzado … (decusación piramidal, bulbo). |
| T07b decusación (aún sin cruzar) | Los signos {en(hemicuerpo, body_side)} son ipsilaterales a la lesión: {tract_np} aún no ha cruzado a este nivel (decusación en {nivel}). | |
| T08 `loc.*` territorio | Este patrón es compatible con el territorio de {np(arteria, lesion_side)}{division}. Es un patrón de localización: no indica la causa. | …de la arteria cerebral media izquierda, división superior. |
| T09 `drv.rad.005/007` (raíz vs nervio) | Hay debilidad en {n} músculos de nervios distintos con la raíz {root} en común y músculos de raíces vecinas mejor conservados: es compatible con afectación de {np(raíz {root}, side)}. Un único nervio periférico no lo explicaría. | …de la raíz L5 izquierda. … |
| T10 `loc.plx.002` (alternativa) | Alternativa de menor peso: afectación de {np(plexo, side)}. Con la exploración actual no se distingue de la afectación radicular; faltan datos (p. ej. músculos paraespinales). | …del plexo lumbosacro izquierdo. |
| T11 `drv.pn.010`/`loc.pn.010` | Debilidad de dorsiflexión, extensión del dedo gordo y eversión, con inversión algo mejor y flexión plantar normal: patrón compatible con afectación del nervio peroneo común {adj(side, m)}. La cabeza del peroné es el punto más frecuente (dato de frecuencia, no un hallazgo). | … peroneo común izquierdo. |
| T12a hallazgo no explicado | Hallazgo no explicado por esta localización: {hallazgo} ({lado(side)}). | …: reflejo aquíleo ausente (lado izquierdo). |
| T12b dato en contra | Dato en contra: {hallazgo} es normal ({lado(side)}). | |
| T13 dato no explorado | Para afinar la localización, explora: {lista}. | … explora: propiocepción, reflejo plantar. |
| T14 `drv.ctx.001` (afasia) | Afasia {tipo}: se atribuye al hemisferio dominante para el lenguaje ({np(hemisferio, dom)}).  [Si no se indicó dominancia:] No se indicó la dominancia: se asume el hemisferio izquierdo. | |
| T15a `drv.ctx.002` (mirada, hemisférico) | Desviación conjugada de la mirada {hacia(toward)}, en sentido contrario a la hemiparesia: patrón hemisférico (la mirada se dirige hacia la lesión). | Desviación conjugada de la mirada hacia la izquierda, … |
| T15b | Desviación conjugada de la mirada {hacia(toward)}, hacia el mismo lado que la hemiparesia: orienta a protuberancia o tálamo (la mirada se aparta de la lesión). | |
| T16 midline | Ataxia del tronco y de la marcha con miembros sin ataxia: patrón de línea media; compatible con afectación del {vermis} ({lado(lesion_side)}). | …del vermis cerebeloso (línea media). |
| T17 bilateral | Debilidad en {np(miembros inferiores, bilateral)} con signos de primera motoneurona: compatible con afectación bilateral de las vías corticoespinales (p. ej. médula o región parasagital). | Debilidad en ambos miembros inferiores … |
| T18 `drv.aut.001` | Ptosis parcial y miosis {en(ojo, side)}: síndrome de Horner {adj(side, m)}; por sí solo no localiza (vía simpática ipsilateral). | … síndrome de Horner derecho; … |
Reglas de redacción: (1) «compatible con afectación de…», nunca «lesión de… → diagnóstico» ni «causado por». (2) Evitar «infarto/ictus/neuropatía/radiculopatía» en texto del motor: usar «afectación de la raíz/nervio»; para el bulbo lateral, **«síndrome bulbar lateral»** (el epónimo «Wallenberg» solo entre paréntesis en el detalle, porque implica infarto). (3) Fuerza en frases como «3/5»; en chips «MRC 3»; ROT «3+ (vivo)». (4) Segmento ≠ vértebra siempre que aparezca un nivel. (5) Una frase = un hallazgo → inferencia; las advertencias (fase aguda, shock medular) van como avisos aparte.

#### 2.5 Escala de compatibilidad
- **Veredicto:** «Más compatible / Posible / Menos probable» **mezcla dos ejes**: «compatible» (¿encaja con los hallazgos?) y «probable/posible» (¿cuál es la probabilidad?). «Probable» sugiere probabilidad diagnóstica y el motor solo da un **peso relativo** entre las hipótesis mostradas. Proponemos: **«Más compatible» · «También compatible» · «Menos compatible»**. (La alternativa «Más compatible / Compatible / Poco compatible» es válida, pero «Poco compatible» se lee como casi descartada y aquí siempre se muestran ≥2 hipótesis; los comparativos son honestos: dicen «relativo».)
- **Umbrales (criterio MedBot ⚑, sin validar; sobre el peso relativo `confidence`):** *Más compatible* = hipótesis de rango 1, y cualquier otra a ≤0,10 de ella; *También compatible* = resto con peso ≥0,15; *Menos compatible* = peso <0,15. Contraste con los 5 casos: c1 1,0 → Más; c2 AICA <0,01 → Menos; c3 0,82 / 0,18 → Más / También; c4 0,64 / 0,35 → Más / También; c5 0,46 / 0,28 / 0,25 → Más / También / También. Si el motor cambia la normalización (p. ej. al bajar el plexo a ≈0,1–0,2, decisión previa), los umbrales se recalibran.
- **Texto de ayuda de la escala** (icono `info`): «Peso relativo entre las posibilidades mostradas. No es una probabilidad ni un diagnóstico.»
- Nunca mostrar el número ni «%»; nunca «descartado/excluido» (el motor no excluye; solo puede decir «Dato en contra», T12b).
- Con `status = inconsistent_findings` o pocos hallazgos: aviso ámbar sobre la lista; no cambiar la etiqueta.

### 3. Estructuras, tipos de lesión y etiquetas 3D
#### 3.1 Nombres de las capas (botón y panel «Estructuras»)
| Capa (nombre en el panel) | Contiene | Nota |
|---|---|---|
| **Corteza cerebral** | corteza (lóbulos, bandas M1/S1, Broca, Wernicke) | Dejar la corteza **separada** de la sustancia blanca: fusionarlas («Corteza y sustancia blanca») impide ocultar la corteza para ver cápsula interna o corona radiada |
| **Sustancia blanca** | corona radiada, cápsula interna, cuerpo calloso | |
| **Núcleos profundos** | tálamo, caudado, putamen, globo pálido, hipocampo, amígdala | Subtítulo en «Más»: «Tálamo, ganglios basales y estructuras límbicas profundas» (el tálamo no es un ganglio basal; hipocampo y amígdala no lo son) |
| **Cerebelo** | hemisferios, vermis, núcleo dentado | |
| **Tronco del encéfalo** | mesencéfalo, protuberancia, bulbo, núcleos y tractos | |
| **Pares craneales** | I–XII, quiasma | Mejor separada del tronco: la lesión puede ser del nervio |
| **Médula espinal** | segmentos, tractos, cono medular | |
| **Raíces, plexos y nervios** | plexos braquial y lumbosacro, nervios periféricos, cauda equina | «Nervios periféricos» (nombre actual) se queda corto: hay raíces y plexos |
| **Arterias** | arterias cerebrales, vertebrobasilares, espinales | «Vasos (arterias/venas)» no: el atlas no tiene venas; no prometerlas |
| **Territorios arteriales** | territorios (ACM sup./inf., ACA, ACP, PICA…) | Etiqueta de ayuda: «Patrones de localización; no indican la causa» |
En móvil pueden plegarse en 6 interruptores (Corteza · Estructuras profundas [sustancia blanca + núcleos + cerebelo] · Tronco y pares · Médula · Raíces, plexos y nervios · Arterias y territorios) si la hoja resulta larga; el nombre largo exacto de §3.1 queda para escritorio. **Evitar «Capas»** en el botón (el propio §10 lo prohíbe); sugerencia: «Estructuras». Vistas: añadir «Vista» como etiqueta del grupo; «Sagital medio» y «Corte axial» correctos. Cubo de orientación: rotular los ejes como **«Sup.–Inf.»**, no «S–I», para que la «I» no se confunda con «izquierda» (D–I).

#### 3.2 Tipos de lesión
- **¿Deben existir en la demo?** **Sí solo como dato de contexto opcional del médico; no como resultado del motor.** El motor siempre emite `lesion_type = unspecified` y el principio «no infiere etiología» es del contrato. Consecuencias: (a) quitar «**Tipo probable**» del resumen del resultado (§9, punto 2): sustituirlo por **«Territorio vascular compatible»** y, si el médico lo indicó, **«Naturaleza de la lesión (indicada por ti)»**; (b) la leyenda de tipos (§8.5) no debe aparecer con «No especificada» siempre: sin tipo indicado, un **único color de lesión** (elección de NeuroDesign; no reutilizar el de un tipo concreto para que no se lea como tipo) y sin leyenda de tipos; (c) los títulos de los casos demo del tipo «Ictus isquémico de ACM izquierda» (04b §A) deben rotularse como **caso de ejemplo** (contexto del caso), no como salida del motor.
- **Si el médico puede indicarlo** (campo «Naturaleza de la lesión, opcional»): rótulo siempre «indicada por ti / dato de contexto»; **no altera el ranking ni el razonamiento**; chip con borde discontinuo (misma convención que «sin confirmar» = dato no validado).
- **Lista propuesta** (nombres clínicos; agrupa «Vascular»): **Vascular isquémica · Vascular hemorrágica · Malformación vascular · Tumoral · Desmielinizante · Inflamatoria (no infecciosa) · Infecciosa · Traumática · Compresiva · Degenerativa · Metabólico-tóxica · Hereditaria · No indicada**.
- **«Inflamatoria/infecciosa»:** **separar** (clínica y manejo distintos; «inflamatoria» incluye la autoinmune, que el contrato lista aparte: unificar como «Inflamatoria/autoinmune» o «Inflamatoria (no infecciosa)»). **«Desmielinizante»** es en la práctica un subtipo inflamatorio: mantenerlo aparte por uso clínico, sabiendo que se solapan.
- **«Malformación vascular»:** válido pero **otro eje** (estructura, no mecanismo): una malformación puede sangrar; rotularla dentro del grupo «Vascular» («Vascular: malformación») para no mezclar ejes con «isquémica/hemorrágica».
- **«Compresiva»** es un **mecanismo**, no una etiología (un tumor o una hernia discal comprimen): mantenerla si el médico la usa («Compresiva (extrínseca)»), con esa aclaración en la ayuda.
- «Neoplásica» (actual) → **«Tumoral»** (más habitual en la clínica diaria; ambos son válidos).
- Accesibilidad: el amarillo `#F0E442` (inflamatoria/infecciosa) tiene contraste insuficiente sobre la corteza clara `#d8cdc4`; revisar contraste si se mantienen colores por tipo.

#### 3.3 Roles en la leyenda (§8.5)
| Rol (actual) | Propuesta | Motivo |
|---|---|---|
| Lesión | **Localización más compatible** | «Lesión» es correcto, pero la localización es una hipótesis |
| Candidata / «Posible afectación» | **Posible afectación** (en hipótesis alternativas: «Alternativa») | |
| Vía implicada | **Vía implicada** | |
| Respetada | **Sin signos de afectación** | Decisión previa MedBot: «no hay signos» ≠ «indemne» |
| (territorio) | **Territorio vascular compatible** | |

#### 3.4 Etiquetas flotantes del 3D
Regla: **nombre base ≤ 14 caracteres sin el lado**; lado como sufijo « izq.»/« der.» (≤ 5 más) o chip I/D. `Núcleo` completo si cabe (evita «N.» = nervio/núcleo); `N.` = nervio. El nombre completo va en el detalle (panel de resultado), no en el visor; si no hay nombre corto, **no mostrar etiqueta**.
| Estructura | Etiqueta | | Estructura | Etiqueta |
|---|---|---|---|---|
| Corteza | Corteza | | Arteria cerebral media | ACM |
| Lóbulos | Frontal · Parietal · Temporal · Occipital | | Arteria cerebral anterior / posterior | ACA · ACP |
| Ínsula · cingulado | Ínsula · Cingulado | | Carótida interna | ACI |
| Corteza motora primaria (giro precentral) | C. motora | | A. basilar · A. vertebral | A. basilar · A. vertebral |
| M1 por regiones | Motora, cara · Motora, mano · Motora, pierna | | Cerebelosas | PICA · AICA · SCA ⚑ (siglas inglesas usadas en español; alternativa ACPI/ACAI/ACS) |
| Corteza somatosensitiva primaria | C. sensitiva | | Comunicantes | ACoA · ACoP |
| Broca · Wernicke · Heschl | Broca · Wernicke · Heschl | | A. espinal anterior | A. espinal ant. |
| Tálamo · caudado · putamen | Tálamo · Caudado · Putamen | | A. radicular magna | Adamkiewicz (detalle: «arteria radicular magna») |
| Globo pálido | G. pálido | | Territorio ACM (sup./inf./prof.) | Terr. ACM · ACM sup. · ACM inf. · Lenticuloestr. |
| Hipocampo · amígdala | Hipocampo · Amígdala | | Territorios ACA/ACP | Terr. ACA · Terr. ACP |
| Cápsula interna (brazo ant./rodilla/brazo post.) | C. interna (segmento en el detalle) | | Médula (completa) | Médula |
| Corona radiada · cuerpo calloso | Corona radiada · Cuerpo calloso | | Segmento medular | Seg. T8 |
| Cerebelo (hemisferio) · vermis | Cerebelo · Vermis | | Tractos medulares | Corticoespinal · Espinotalámico · Cordón post. · Asta anterior |
| Núcleo dentado | Núcleo dentado | | Cono medular · cauda equina | Cono medular · Cauda equina |
| Mesencéfalo · protuberancia · bulbo | Mesencéfalo · Protuberancia · Bulbo | | Plexo braquial · lumbosacro | Plexo braquial · P. lumbosacro |
| Bulbo lateral (reg. «grupo Wallenberg») | Bulbo lateral | | Raíz | Raíz L5 |
| Núcleos de pares: III · IV · VI · V motor · VII | Núcleo del III · del IV · del VI · motor V · facial | | Nervios periféricos | N. ciático · Peroneo común · N. mediano · N. cubital · N. radial · N. tibial · N. femoral · N. axilar |
| Núcleo ambiguo · hipogloso · solitario | Núcleo ambiguo · del XII · Solitario | | Pares craneales | N. óptico · N. oculomotor · N. facial · N. trigémino · N. vago · N. hipogloso; largos: **N. VIII**, **N. IX** |
| Oliva inferior · núcleos grácil/cuneiforme | Oliva inferior · Núcleo grácil · Nuc. cuneiforme | | Quiasma | Quiasma óptico |
| Tractos de tronco | Corticoespinal · Lemnisco medial · Espinotalámico · FLM · Ped. cerebeloso | | | |
- **M1 es homógrafo:** «M1» = corteza motora primaria y «M1» = segmento de la ACM. En el visor la segunda lleva siempre «ACM» delante; **no** abreviar la corteza motora como «M1» en etiquetas (usar «C. motora»).
- **Nombres del registro a corregir** (no editado): «Par craneal 5 (Trigémino)» → «Nervio trigémino (V)» (idem resto: «Nervio óptico (II)»); **«Bulbo lateral (grupo Wallenberg)» → «Bulbo lateral»** (epónimo implica infarto); «Precentral/Poscentral» → «Corteza motora primaria (giro precentral)»/«Corteza somatosensitiva primaria (giro poscentral)»; «Médula espinal (completa)» → «Médula espinal»; «Núcleo cuneiforme» válido (también «núcleo cuneado»); «Pars opercular/triangular» → «Porción opercular/triangular»; nombres largos de la médula («Fibras simpáticas descendentes (hipotalamoespinales) T3 der.») → corto «Simpáticas desc. T3 der.» en etiqueta.
- **Anatomía respecto a 04 §8.4:** «Lateral izq./der.» es el lado **del paciente**; mostrar el cubo de orientación (§8.5) para evitar la confusión visor/paciente.

### 4. «Revisar y confirmar» y resto de textos
#### 4.1 Cadenas existentes
| Texto actual | Veredicto | Propuesta | Motivo |
|---|---|---|---|
| «Revisar y confirmar» | OK | — | |
| «N hallazgos extraídos · M por revisar» | Corregir | «N hallazgos detectados · M por revisar» (plural i18n: «1 hallazgo detectado») | «Extraídos» suena a informática |
| «Flexión de codo D» | Corregir | «Flexión del codo D» (en frases: «flexión del codo derecho») | Contracción; ver §2.3 |
| Etiquetas de grupos | Proponer | Abducción del hombro · Flexión/Extensión del codo · Extensión de la muñeca · Flexión de los dedos · Abducción del 5.º dedo · Flexión de la cadera · Extensión de la rodilla · Dorsiflexión del tobillo · Flexión plantar del tobillo · Extensión del dedo gordo | Género/contracción homogéneos |
| «A revisar» (fila ambigua) | OK | + línea: «Elige un valor para poder confirmar.» | Aclara el bloqueo |
| «Confirmar todo» · «Revisa 2 hallazgos» | OK+nota | «Revisa 1 hallazgo / 2 hallazgos» (plural) | Concordancia |
| «Seguir en el formulario» | Corregir | «Seguir en la exploración» | «Formulario» es jerga; coherente con «Exploración» |
| «Ver texto original» · «Descartar» · «Deshacer» | OK | — | |
| «Voz: 4 · Foto: 5» (conflicto) | OK+nota | «Voz: 4 · Foto: 5. Elige el valor correcto.» | Añade la acción |
| «Todo 5» (atajo) | Corregir | «Fuerza 5 en todos los grupos visibles» | Aclara alcance; los ítems quedan «sin confirmar» (decisión previa) |
| «Normal en todo el sistema» | OK+nota | «Marcar el sistema como normal (por confirmar)» | Evita que lo normal se asuma |
| «Elige 3+ o 4+» (ROT exaltados) | OK+nota | «“Exaltados”: indica el grado (3+ vivos o 4+ muy vivos).» | 4+ no implica clonus; añadir ayuda |
| «“Reflejos exaltados”: indica si son 3+ o 4+.» | OK | Unificar con la anterior | |
| «4 · movimiento contra resistencia moderada» | Corregir | Usar tabla §1.1 («Vence gravedad y resistencia moderada, pero débil») | MRC 4 incluye gravedad |
| Chip «Bilateral» · «Hacia D/I» | OK | — | |
| Plantar «Mudo» | OK+nota | Añadir ayuda «Sin respuesta» | §1.3 |
| Alterado (estado ámbar de ROT) | Corregir | Mostrar el valor («1+ · Disminuido»), no «Alterado» | §1 principio (c) |
| «Examen neurológico» (cabecera) · «← Examen» · «Editar examen» · «Completa el examen…» · «datos del examen» | Corregir | «Exploración neurológica» · «← Exploración» · «Editar exploración» · «Completa la exploración y pulsa Localizar.» · «datos de la exploración» | Español de España |
| «Estado mental y habla» | Corregir | «Estado mental, lenguaje y habla» | Habla ≠ lenguaje (disartria vs afasia) |
| «Motor» · «Reflejos» · «Sensibilidad» · «Coordinación · Marcha · Meníngeos» | Ajustar | «Fuerza y tono (motor)» · «Reflejos» · «Sensibilidad» · «Coordinación · Marcha y equilibrio · Signos meníngeos» | Terminología habitual |
| «24 de 58 ítems» | Corregir | «24 de 58 explorados» | «Ítems» es jerga |
| «Se muestra la protuberancia; la estructura exacta no está modelada.» | Corregir | «Se resalta la protuberancia; la estructura exacta no aparece en el atlas 3D.» | «Modelada» es jerga técnica |
| «Los hallazgos actuales no permiten localizar…» / «No se puede localizar con los hallazgos actuales…» | Unificar | «Con los hallazgos actuales no se puede localizar la lesión. Añade o confirma más datos de la exploración.» | Dos redacciones |
| «Pocos hallazgos: la localización es orientativa.» | OK | — | |
| «No tenemos acceso al micrófono…» | OK+nota | «No se puede acceder al micrófono. Actívalo…» | Consistente con «no culpar» y voz impersonal |
| «Título clínico: Lesión cortical frontoparietal izquierda» | OK | — | |
| «Hemiparesia braquiofacial derecha → afectación de la vía corticoespinal izquierda» | Corregir | «… → compatible con afectación de la vía corticoespinal izquierda» | No afirmar causalidad |
| §9 «Tipo probable» | **Quitar** | Ver §3.2 | No hay etiología |
| §9/§1.7 «Más compatible / Posible / Menos probable» | Corregir | §2.5 | |
| «Territorio vascular» (resumen) | Corregir | «Territorio vascular compatible» | Decisión previa |
| «Qué no encaja → No explica: …» | OK | — | |
| «Candidata (atenuado)» → «Posible afectación» | OK | Ver §3.3 | |
| Leyenda «Lesión» | Ajustar | «Localización más compatible» | §3.3 |
| «Capas» | Corregir | «Estructuras» | §3.1 |
| Cubo «D–I, A–P, S–I» | Corregir | «D–I, A–P, Sup.–Inf.» | I = izquierda vs inferior |

#### 4.2 Textos que faltan (propuestos)
| Situación | Texto |
|---|---|
| Valor MRC fuera de escala («5+», «0±») | «“5+” no es un grado MRC. Elige 5 o 5-.» · «“0±” no es un grado MRC válido. Elige 0 o 1.» |
| MRC como rango («4-5», «4/5-5/5») | «“4-5” parece un rango. Indica un solo grado.» |
| MRC sin músculo o sin lado | «Indica el grupo muscular y el lado de este valor.» |
| Fuerza regional («4/5 en MSD») | «Fuerza indicada para todo el miembro. Indica el grupo muscular o guárdala como regional.» |
| Reflejo «+» suelto | «“+” puede ser 1+ o “presente”. Elige el grado.» |
| Reflejo «++» | «“++” se interpreta como 2+ (normal). Confírmalo.» |
| Rango de reflejo («++/+++») | «Indica un solo grado: 2+ o 3+.» |
| «D > I» sin grado | «Indica el grado de cada lado.» |
| «ROT normales» global | «Se proponen 10 reflejos normales (2+). Confirma o edita.» |
| Reflejo sin lado / plantar sin lado | «Indica el lado.» · «Indica el lado del reflejo plantar; no se asume bilateral.» |
| «Babinski negativo» | «“Negativo” = no extensor. Se anota como flexor (inferido). Confírmalo.» |
| Reforzamiento | «Con reforzamiento (Jendrassik)» (interruptor) · «Con reforzamiento no se distingue 0 de 1+.» ⚑ |
| Plejía con reflejos vivos | «Plejía con reflejos vivos: es posible en una lesión de primera motoneurona.» (informativo, no bloquea) |
| Contradicción real | «Clonus sostenido con reflejo 0–1+ en el mismo lado: revisa ambos datos.» · «Plejía (MRC 0) con movimiento anotado: revisa ambos datos.» |
| Abreviatura ambigua (RCP, PC, RN, MII, HH) | «“{abreviatura}” puede significar {opción A} u {opción B}. Elige la correcta.» (siempre elegir; no auto-resolver) |
| Sin lado en hallazgo lateralizable | «Falta el lado (D/I).» |
| Asimetría | «Asimetría D/I» (§1.2) |
| Fase aguda | «En la fase aguda, una lesión de primera motoneurona puede cursar con flacidez y sin reflejos; la ausencia de signos piramidales no la descarta.» |
| Shock medular | «Debilidad flácida y sin reflejos con nivel sensitivo: puede tratarse de shock medular.» |
| Dominancia asumida | «No se indicó la dominancia manual ni del lenguaje: se asume el hemisferio izquierdo.» |
| Afasia cruzada | «Afasia con hemiparesia ipsilateral al hemisferio dominante: infrecuente; valora lesión bilateral u otra.» |
| Multifocal | «La posibilidad principal deja {n} hallazgos sin explicar: valora una afectación multifocal o difusa.» |
| Estado del resultado (ayuda de escala) | «Peso relativo entre las posibilidades mostradas. No es una probabilidad ni un diagnóstico.» |
| Aviso de prototipo | «Prototipo de investigación. No sustituye el juicio clínico.» (OK) |
Nota: los avisos del motor (`W[...]` en `algo/src/i18n.ts`) usan «UMN/LMN», «clono», «Paresia der.» y «lesión de primera motoneurona»: alinear con esta tabla («primera/segunda motoneurona» completo, «clonus» como en el diccionario de abreviaturas, lado con concordancia). T como segmento vertebral: la UI muestra **T** (T8, convención ASIA); en España también se escribe «D8» (dorsal): el parser lo trata como alias solo en contexto de segmento/vértebra (por la confusión con D = derecha).

### 5. Fugas técnicas del motor (para NeuroAlgo/NeuroUI; no mostrar tal cual)
- Pasos **`nrm.side.001`** («Normalización: … Cara y cuerpo se agrupan por separado…») y **`rnk.pars.001`** («h1 LOC-CTX-001 fit 22 (22/22) → 1»): **ocultarlos** como pasos de razonamiento (son técnicos y contienen IDs, `fit`, números). Si se quiere explicar el orden, una frase fija: «Las posibilidades se ordenan según los hallazgos que explican y los que contradicen; lo no explorado no cuenta.»
- Siglas/palabras: «UMN/LMN», «clono», «fuerte(s)», «hiperreflexia y clono cuentan como un solo grupo», «n. superficial peroneal».
- «Paresia der.»/«izq.» en frases (T02/T03).
- `drv.sen.001`: «recalculado por el motor como primer segmento alterado» → ocultar (detalle técnico).

### 6. Variabilidad y pendientes
⚑ **Variabilidad real:** definición de 4-/4/4+ y de 2+/3-/3+; 0 frente a 1+ con reforzamiento; umbral de clonus patológico (nº de sacudidas); siglas PICA/AICA/SCA vs ACPI/ACAI/ACS; «cuneiforme/cuneado»; «Barré/Mingazzini»; umbrales de «Más/También/Menos compatible» (criterio MedBot, sin validar); lista de tipos de lesión (no hay lista universal). **Pendiente de validar por neurólogo** antes de cualquier uso con pacientes; no se han citado fuentes bibliográficas.

## atlas-registry 0.4.0-draft — revisión MedBot (ronda 3)
**Revisor:** MedBot · **Solicitante:** Neuro3D (`docs/registry-changelog.md` 0.4.0-draft, lo que queda 1–5) · **Alcance:** altas nuevas del registro 0.4.0-draft (595 regiones). No he editado el JSON. Prototipo no clínico; ⚑ = variabilidad o criterio a verificar por un humano.

La ingestión de la ronda 2 (body_side, vestibulares, Broca/Wernicke, paracentral, EW, sural, cola, CST anterior, vertebral_range, FLM) se ve aplicada con fidelidad. Respuestas a las altas y dudas de 0.4:

**1) Altas nuevas — nombres, padres, body_side, niveles, priority.** En conjunto están bien planteadas. Errores y matices:

- **VPL / VPM.** Nombres, `parent`/`fallback_to` = tálamo, `body_side: contra`, `priority: sensory`: correctos (VPL = cuerpo, VPM = cara, ambos ya cruzados).
- **Vía visual.** Tracto óptico fuera de `cn`, radiación con Meyer (campo *superior* contra, «pie en el cielo») y parte parietal/dorsal (campo *inferior* contra), CGL con priority visual y padre tálamo (metatálamo: aceptable), bancos de V1: superior/cúneo ↔ campo *inferior*, inferior/lingual ↔ campo *superior*. `body_side: contra` y fallback de los bancos a `pericalcarine`: correctos. El tracto y la radiación no tienen padre: aceptable (no hay un ancestro wm con malla).
- **V1–V3 y Gasser.** Nombres (oftálmico, maxilar, mandibular), `body_side: ipsi`, parent/fallback al nervio V, nota motora de V3 y reflejo corneal en V1: correctos.
- **Error de jerarquía:** a `cn.5.{l,r}.nerve` y `cn.8.{l,r}.nerve` se les ha puesto `parent: bs.pons.m.gross` para heredar geometría. El V y el VIII extraaxiales **no son partes del puente** (Gasser está en el cavum de Meckel; V1–V3 salen por la base del cráneo; el VIII entra en el ángulo pontocerebeloso / unión). Ese `parent` ensucia el árbol (resaltar «hijos del puente» arrastraría todo el V/VIII) y no se ha hecho con los demás pares. Propuesta: quitar ese `parent`; si hace falta un recurso de visualización mientras no haya malla de pares, usar `fallback_to` en el propio nervio, etiquetado como **aproximación solo de visualización**, no como padre anatómico. El VIII, si acaso, caería antes a la unión que al puente «grueso».
- **VIII dividido.** Coclear y vestibular, `body_side: ipsi`, parent/fallback al nervio: correctos (hipoacusia nuclear/periférica ipsilateral; el vestibular periférico se lateraliza al mismo lado, con matices de nistagmo).
- **FEF.** `priority: frontal_eye_field`, `body_side` vacío, lesión destructiva → mirada hacia la lesión: correctos. Ver pregunta 4 para el fallback. Limpieza menor: `priority_note` de la raíz sigue diciendo «aún no hay región FEF».
- **STN.** Nombre, `body_side: contra` (hemibalismo), `priority: basal_ganglia`: correctos. Sin padre ni fallback: no lo cuelgues del tálamo (no es un núcleo talámico). Si hace falta visualización, el mesencéfalo rostral / unión mesencéfalo-diencéfalo es un vecino tosco, siempre como aproximación de visualización.
- **Trigeminotalámico ventral.** Nombre, niveles (mesencéfalo/puente/bulbo), `body_side: contra`, `priority: sensory`: correctos en puente y mesencéfalo (ya cruzado, hacia el VPM). En el bulbo el tracto **aún está cruzando**: `contra` vale para las fibras ya cruzadas, con nota de aproximación. Ver pregunta 2 para el fallback.
- **FLM bulbar.** Nombre, laterality l/r, `body_side: ipsi`, `priority: brainstem_cranial`: aceptables como continuidad del fascículo. La OIN se sigue localizando con el FLM pontino/mesencefálico. Ver pregunta 2.
- **Onuf y parasimpático sacro.** `levels_valid: [s2, s4]`, `body_side: ipsi`, `priority: spinal`, schematic: el rango es el correcto. Ver pregunta 6. Matiz: Onuf es asta ventral (lámina IX); el parasimpático sacro es la columna intermediolateral sacra, no el asta ventral. El fallback «al segmento / asta» no debe mezclarlos (Onuf → asta ventral; parasimpático → IML sacro o, si no hay malla, al segmento grueso, no a Onuf).

**2) Fallbacks que no son ancestro estricto.** Aceptables solo como **aproximación de visualización**, nunca como identidad anatómica, y con etiqueta visible («aproximación, no es la estructura»).
- **Trigeminotalámico → espinotalámico del mismo nivel: no es el mejor, y en el bulbo es engañoso.** El trigeminotalámico ventral, una vez cruzado, asciende junto al **lemnisco medial** (hacia el VPM). El espinotalámico es un vecino más lateral (lemnisco espinal) en puente y mesencéfalo; en el **bulbo** está en el tegmento lateral (Wallenberg) y el trigeminotalámico cruzado es más medial, junto al lemnisco. Resaltar el espinotalámico bulbar por un hallazgo de VTTT sugeriría un Wallenberg, que no es el sitio. **Mejor fallback en los tres niveles: lemnisco medial del mismo lado y nivel.** En puente/mesencéfalo el espinotalámico puede quedar como segundo vecino, no como primero. Si no hay malla del lemnisco, caer al grosor de ese nivel, no al espinotalámico bulbar.
- **FLM bulbar → FLM pontino: no es el preferible.** Es el mismo fascículo un nivel más rostral, pero el visor marcaría **puente** (territorio típico de OIN) cuando la hipótesis es bulbar. **Mejor: `bs.medulla.{l,r o m}.gross`** (nivel correcto, grosero). El FLM pontino solo como último recurso, con aviso explícito de que es el tramo rostral, no el sitio de la lesión.

**3) ¿Grupo `vestibular_complex`?** **Bastan las notas cruzadas en v1.** Un grupo sería útil para resaltar el complejo entero cuando no se puede decidir puente vs bulbo, pero la gramática actual (`bs.<midbrain|pons|medulla>.<lat>.…`) no tiene un nivel «unión». No hace falta inventar un token solo para esto; si más adelante se añade, acordar la gramática con NeuroAlgo y que los miembros sean los dos IDs ya existentes.

**4) FEF: fallback a `caudalmiddlefrontal`, no a `superiorfrontal`.** La ubicación clásica es el **giro frontal medio posterior / unión con el surco precentral**, cerca del encuentro con el surco frontal superior (enseñanza habitual, a menudo BA 8; ⚑ varía entre sujetos y entre estudios de imagen). En Desikan-Killiany, `caudalmiddlefrontal` es la parcela única más cercana. `superiorfrontal` es enorme (incluye cortés medial, AES/pre-AES) y se iluminaría casi todo lo que no es FEF. El FEF puede rozar el borde lateral de `superiorfrontal` y la orilla anterior de `precentral`; el fallback sigue siendo una aproximación de visualización. Lo ideal, cuando haya geometría propia, es una banda de vértices en la unión surco frontal superior–surco precentral, no una parcela entera.

**5) Recorte práctico de Wernicke en una malla Desikan-Killiany.** No hay límite de consenso; lo que sigue es **criterio MedBot / convención operativa, ⚑**, no un recorte publicado sobre DK (no cito atlas de vértices).
1. Universo = vértices de `superiortemporal` (no el lóbulo temporal entero).
2. Plano coronal de corte = **margen posterior del giro transverso de Heschl** (`transversetemporal`). Hito alternativo en la convexidad, aproximadamente al mismo nivel anteroposterior: el pie del giro poscentral (donde el surco central se acerca a la cisura de Silvio).
3. Conservar solo los vértices de `superiortemporal` **por detrás** de ese plano: STG lateral posterior + planum temporale (cara superior del STG detrás de Heschl, que en DK suele ir en `superiortemporal`, no en una parcela propia).
4. **No incluir `transversetemporal`** (corteza auditiva primaria, A1).
5. No incluir `supramarginal` ni `inferiorparietal`, ni el polo, ni los dos tercios anteriores del STG.
6. Cascarón opcional (ya en `optional_shell`): vértices de `bankssts` posteriores al mismo plano.
El «tercio posterior» es una fracción aproximada; el corte en el margen posterior de Heschl es más reproducible en la malla que un tercio por longitud de arco.

**6) Onuf y parasimpático sacro en S3–S4, con PAM50 solo hasta S2.** **Aceptable como aproximación**, si se marca con claridad.
- Onuf: asta ventral (lámina IX), **principalmente S2–S3**, rango habitual S2–S4 (a veces se menciona S1). ⚑
- Parasimpático sacro: columna intermediolateral sacra, **S2–S4** (vejiga, recto).
- Mantener `levels_valid: [s2, s4]` (el rango anatómico no debe recortarse a S2 solo porque falte malla).
- Donde no haya geometría (S3–S4, y el IML sacro en general), mostrar S2 si es lo único disponible, con rótulo del tipo: «Onuf ≈ S2–S3 (rango S2–S4); parasimpático sacro S2–S4; geometría PAM50 hasta S2; S3–S4 esquemáticos — aproximación de visualización». No mapear en silencio S3–S4 sobre S2, ni fundir Onuf con el parasimpático.


## algo v0.2.1 — recheck MedBot (ronda 3) · 2026-11-28

Revisado: `algo/RULES.md` (67 reglas: 24 approved · 16 corrected_pending_recheck · 27 pending), `algo/src/{predicates,rules,rules-pns,discriminators,engine}.ts`, los 10 `fixtures/*.expected.json` y ~25 casos extra que ejecuté en una copia (`/workspace/medbot-notes/tmp-algo/`, motor sin tocar). ⚑ = número o criterio que es juicio mío (orden de magnitud). Casos propuestos como fixtures (solo entradas, sin validar contra el schema): `/workspace/medbot-notes/fixture-proposals-v0.2.2/`.

### 0. Resumen
- **Recuento real**: 67 reglas = 24/16/27 ✓ (coincide con RULES.md). Las 27 pendientes son: **8 derive** (DRV-PN-020/021/030/040/041, DRV-SAC-001/002, DRV-RAD-008) + **18 LOC** (SUB-002, CTX-003, PN-011, PN-020/021/022/030/031/040/041, SC-003, CE-001 y **6** radiculares: RAD-015/016/017/018/041/061, no 5) + **RNK-DISC-001**. El encargo enumeraba 5 radiculares y omitía PN-021/022/031/041 y los 8 derive; los he revisado todos.
- **Veredictos**: (a) 16 corregidas → **13 approved, 3 corregir** (DRV-LMN-001, LOC-RAD-051, RNK-PARS-001). (b) 27 pendientes → **21 approved, 6 corregir** (LOC-PN-021, LOC-PN-022, LOC-SC-003, LOC-RAD-018, LOC-RAD-041, RNK-DISC-001). (c) LOC-PN-010 y LOC-PLX-002 → siguen **approved**.
- **Dos fallos de cobertura de verdad importantes** (no son afinado de pesos): (1) un pie caído "limpio" por L5 (dorsiflexión + EHL débiles, dermatoma L5 hipoestésico, eversión/inversión/abd. cadera normales) **no genera hipótesis L5** (sale peroneo común 0,45 / ciático 0,27 / peroneo profundo 0,27); (2) una radiculopatía L4 típica (cuádriceps + tibial anterior débiles, rotuliano abolido, dermatoma L4) sale como **plexo lumbosacro 0,95** y sin raíz L4 (LOC-RAD-041 es inalcanzable). Detalle en §2.
- Los 10 fixtures: clínicamente coherentes; sin regresiones en los 5 antiguos. Falta fixture de Guyon, AIN, PIN, pie caído sin tibial, L4 y S1 (propuestos).

### 1. (a) Las 16 corregidas
| Regla | Veredicto | Motivo / cambio |
|---|---|---|
| DRV-UMN-001 | approved | Debilidad definida o signo fuerte; contralateral examinado ≥1 grado menor o 4+; 4+ no implica clonus. Verificado en código y en left_mca. |
| DRV-UMN-002 | approved | Plantar flexor + debilidad definida (no 4+/5− solos). |
| DRV-LMN-001 | **corregir (menor)** | (i) cuenta reflejo **1+ simétrico** como hiporreflexia (Aquíleo 1+ bilateral es frecuente en >60 a.): deriva LMN_PATTERN sin base. (ii) acepta debilidad "con cualquier evidencia" (4+/5−) e hipotonía sola. Cambio: LMN = debilidad **definida** + (reflejo 0, o ≥1 grado por debajo del contralateral examinado, o atrofia/fasciculaciones); hipotonía solo apoya. |
| DRV-MOT-000 | approved | Plantar flexor exigido. |
| DRV-MOT-002 / 003 | approved | Requieren otra extremidad, cara inferior o UMN; verificado. |
| DRV-CTX-003 | approved | Negligencia o extinción del lado; el aviso NEGLECT_IN_DOMINANT_HEMISPHERE funciona (probado con negligencia derecha en diestro). |
| DRV-CN-010 | approved | Disfagia/disfonía, o paladar débil + úvula desviada; reflejo nauseoso solo apoyo. Wallenberg correcto. |
| LOC-CTX-001 | approved | Contradicción dura si mirada hacia el lado; ver nota de equilibrio con SUB-002 en §3. |
| LOC-CTX-002 | approved | Variante "hemisferio dominante" + aviso OK. |
| LOC-SUB-001 | approved | Incompatibles correctos (afasia, mirada, negligencia, sensibilidad S, hemianopsia, Horner, IX–X, ataxia, frente, V, parálisis horizontal); ARM_GT_LEG soft. Motora pura sola → 0,95 (única hipótesis; ver RNK-PARS-001). |
| LOC-BS-031 | approved | Núcleo = cara ipsilateral y/o nivel termoalgésico contralateral + ≥2 de Horner/IX–X/ataxia/nistagmo/lateropulsión. |
| LOC-BS-021 | approved | Texto y soft correctos; sin VII/VIII examinados no discrimina de Wallenberg (dicho en el texto). |
| LOC-PN-012 | approved | Ciático división peronea: sin penalización por tibial/isquiotibiales normales (ver Q2). |
| **LOC-RAD-051** | **corregir (moderado)** | Las correcciones previas (coversSpared, isquiotibial medial solo apoyo, soft por músculo) están bien. **Fallo nuevo en el disparador**: L5 solo se genera con `MYOTOME_L5` (≥2 nervios) o `mainRootWeak` (≥½ de los músculos de raíz principal L5 examinados débiles). Pie caído por L5 con solo dorsiflexión+EHL débiles (tibial anterior tiene raíz principal "-" y EHL es 1 de 4 músculos L5 examinados) **no dispara L5**. Cambio: L5 siempre presente como diferencial cuando hay `PERONEAL_MOTOR_PATTERN`, `DEEP_PERONEAL_PATTERN` o `DERMATOME_L5` + debilidad de dorsiflexión (simétrico a LOC-PN-012 "siempre presente"); con soft de "sin miotomo ≥2 nervios" ya existente. Caso: `footdrop_df_ehl_L5derm`. |
| RNK-PARS-001 | **corregir (menor)** | Mecanismo bien (prior log-odds 1, soft 0,5, tope 0,95, ≥2 hipótesis). Dos ajustes: (1) hallazgos **solo 4+/5−** cuentan 1 punto explicado/inexplicado: un solo "inversión 4+" en el caso peroneal **voltea** el orden (L5 0,61 / peroneo 0,22) — doble de lo que pesa el prior. Propuesta ⚑: peso 0,5 para hallazgos de evidencia débil (explicados e inexplicados). (2) Una **única** hipótesis sale 0,95 aunque la regla sea "baja certeza" (afasia aislada, plexo, raíz C5): ver §4. |

### 2. (b) Las 27 pendientes
| Regla | Veredicto | Motivo / cambio |
|---|---|---|
| DRV-PN-020 mediano distal | approved | APB débil con interóseos normales, o sensibilidad mediana con cubital normal. |
| DRV-PN-021 AIN | approved | FPL/FDP II–III definidos + APB normal + sensibilidad mediana no alterada. |
| DRV-PN-030 cubital | approved | Interóseos/ADM débiles con APB normal, o sensibilidad cubital con mediano normal. |
| DRV-PN-040 / 041 caída de muñeca / dedos | approved | Pueden dispararse a la vez (p. ej. PIN con extensión de muñeca 4); LOC-PN-041 acepta ambos, correcto. |
| DRV-SAC-001 | approved | Patrón silla de montar o S3–S5. |
| DRV-SAC-002 | approved | Retención/rebosamiento, incontinencia fecal, tono/contracción anal ↓, reflejos anal/bulbocavernoso ↓. Inespecífico solo, pero LOC exige silla. |
| DRV-RAD-008 polirradicular | approved (nota) | Suma raíces de ambos lados: L3 izquierdo + L5 derecho de dos mononeuropatías distintas dispararían la señal. Mejor: ≥2 raíces no contiguas en un lado, o LMN bilateral. Menor. |
| LOC-SUB-002 estriatocapsular, prior −1 ⚑ | approved | −1 es razonable; **falta un discriminador** de equilibrio (ver §3 Q2e). |
| LOC-CTX-003 afasia aislada | approved | Estructura correcta; confianza 0,95 engañosa (ver §4). Dominancia asumida avisa (ASSUMPTION_LEFT_LANGUAGE_DOMINANCE). |
| LOC-PN-011 peroneo profundo | approved | Prior +1 vs común +2 correcto; −1,5 al común si peroneo superficial indemne. |
| LOC-PN-020 túnel carpiano, prior +2 ⚑ | approved | Pesos clínicamente sólidos (antebrazo −3, cutánea palmar −2, interóseos −3, MABC −3). Fixture correcto. |
| **LOC-PN-021 mediano proximal** | **corregir (menor)** | `DSC-MEDIAN_FOREARM_WEAK` incluye FPL y FDP II–III, que son **músculos del AIN**: no distingue proximal de AIN y suma +1 al proximal en un AIN puro. Cambio: separar `DSC-PROXIMAL_MEDIAN_WEAK` (FCR/`wrist_flexion` y pronador redondo) del resto. |
| **LOC-PN-022 AIN** | **corregir (menor)** | AIN puro (FPL 2, FDP 3, APB y sensibilidad normales, FCR normal) sale **3º con 0,12** (raíz C8 0,55, mediano proximal 0,33). Cambios ⚑: `FCR/pronador débil` −2; `AIN puro` (mediano sensitivo normal examinado + FCR normal) +1 que compense el prior −0,5. Nota: `forearm_pronation` no discrimina bien (el pronador cuadrado es AIN y se explora con codo flexionado); usar FCR y cutánea palmar como señales principales. |
| LOC-PN-030 cubital codo, prior +1,5 ⚑ | approved | Fixture ulnar_elbow_left correcto; con FDP/FCU conservados y dorso hipoestésico sigue 0,95 codo. |
| LOC-PN-031 Guyon | approved ⚑ | Con dorso cubital + FDP IV–V + FCU conservados sale Guyon 0,73 / codo 0,27. Algo optimista (el respeto de FDP/FCU es frecuente en el codo; solo el dorso es realmente discriminante), pero aceptable como "no discriminable"; la etiqueta debe decir EMG/ecografía. Ver Q2c. |
| LOC-PN-040 radial en canal de torsión | approved | PIN limpio sale PIN 0,78 / radial 0,17 ✓; radial con braquiorradial débil + SR hipoestésico 0,95 ✓. Opcional: `SR conservado` −0,5 al radial ⚑. |
| LOC-PN-041 PIN | approved | |
| **LOC-SC-003 cono** | **corregir (menor)** | (i) `EXTENSOR_PLANTAR` +2 es demasiado: el cono S2–Co1 es **2ª motoneurona**; un Babinski indica médula/epicono, no cono puro → +1 ⚑ y texto "UMN posible si hay epicono". (ii) `PATELLAR_KEPT_ACHILLES_LOST` +1 no separa cono de cola: una cola baja (S1–S5) da el mismo patrón → 0–0,5 ⚑ (separa sacro de lumbar, no cono de cola). (iii) con (ii) el fixture conus baja de 0,92 a ≈0,85–0,88 (a tu criterio). |
| LOC-CE-001 cola de caballo, prior +0,5 ⚑ | approved | Fixture correcto; EXTENSOR_PLANTAR −3 bien. |
| LOC-RAD-015 / 016 / 017 (C5/C6/C7) | approved | Probados con casos limpios: raíz 0,95 con miotomo + dermatoma + reflejo; C7 descarta PIN por tríceps (−3). Nota: sin hipótesis de plexo braquial (ver §4). |
| **LOC-RAD-018 (C8)** | **corregir (menor)** | Disparo con **un solo nervio**: FPL + FDP II–III (ambos AIN) → raíz C8 0,55 por encima del AIN y del mediano proximal, solo por el prior 1,5. Añadir discriminadores `APB/interóseos conservados` −1 (APB y ADM son C8–T1) ⚑, o contar AIN y mediano como el mismo nervio en el miotomo. |
| **LOC-RAD-041 (L4)** | **corregir (moderado)** | **Inalcanzable**: cuádriceps tiene raíz principal L3 y tibial anterior "-", así que ni `MYOTOME_L4` ni `mainRootWeak` se cumplen. Caso L4 típico (cuádriceps 4, tibial anterior 4, rotuliano 0, dermatoma L4, `MULTI_NERVE_SAME_ROOT`) → **plexo lumbosacro 0,95** como única hipótesis. Cambio: disparar por `roots` (lista completa de raíces del músculo: cuádriceps L2–L4, aductores L2–L4, tibial anterior L4–L5, tibial posterior L4–L5) o por `MULTI_NERVE_SAME_ROOT` con raíz común L4 + rotuliano ↓; y pedir hipótesis de nervio femoral/plexo lumbar (v2). |
| LOC-RAD-061 (S1) | approved | Caso S1 limpio: raíz 0,88 / plexo 0,12. Nota: no existe tibial/ciático completo para plantarflexión débil + Aquíleo abolido (cobertura, ronda 4). |
| **RNK-DISC-001** (pesos) | **corregir (menor)** | Mecanismo y pesos de orden de magnitud correctos (⚑ ver Q2). Corregir **definiciones**, no pesos: (1) `dtrIs reduced` cuenta 1+ aunque el contralateral sea 1+; con Aquíleo 1+ simétrico `DSC-ACHILLES_REDUCED` baja el peroneo −2 y lo deja en triple empate 0,33/0,33/0,33. Usar: 0, o ≥1 grado por debajo del contralateral examinado; 1+ solo si no hay contralateral. (2) `DSC-MEDIAN_FOREARM_WEAK` (ver PN-021). (3) `DSC-L5_DERMATOME` ±1: el mismo hallazgo de dorso del pie, registrado como "L5" en vez de "n. peroneo superficial", cambia el resultado (L5 0,59 vs peroneo 0,36). L5 y peroneo superficial/profundo se solapan casi del todo → ±0,5 ⚑ y nota en la UI. |

### 3. (c) LOC-PN-010 y LOC-PLX-002 otra vez
- **LOC-PN-010 → approved.** Penalizaciones por discriminadores clínicamente correctas (inversión/abd. cadera/isquiotibiales −3; Aquíleo y plantar/sural −2; L5 −1; peroneo superficial conservado −1,5). Prior +2 ⚑ mantiene el orden correcto. Dependencias: DSC-ACHILLES (arriba) y RNK-PARS (4+).
- **LOC-PLX-002 → approved.** Raíz vs tronco lumbosacro por prior (raíz +1,5, plexo −0,5 ⚑); S1 respetado no contradice el tronco (L4–L5) ✓. Caso L5: raíz 0,88 / plexo 0,12 ✓. Riesgo: si la raíz no se genera (L4), el plexo queda solo con 0,95 → arreglar RAD-041 y tope de confianza (§4).

### 4. Respuestas a las preguntas
**Q1. Peroneo 0,74 (mi rango 0,55–0,65).** **Aceptar 0,74; no bajar el prior a +1,3.** Mi rango era de orden de magnitud y no es un objetivo. Clínicamente el caso es de manual (dorsiflexión 2, EHL 2, eversión 3, inversión 5, abd. cadera 5, plantiflexión 5, hipoestesia peronea superficial+profunda, sural normal, steppage): ese patrón por sí solo favorece al peroneo común sobre L5 y ciático con razón de verosimilitud claramente > prior (inversión y glúteo medio normales + sural normal), así que 0,74 es incluso prudente, con L5 0,16 y ciático 0,10 visibles. Margen dorado cumplido (top1 ≥0,5 y ≥2× top2). **Lo que sí corregiría es la fragilidad**, no el prior: con "inversión 4+" el peroneo cae a 0,22 y L5 sube a 0,61 (RNK-PARS: peso 0,5 para 4+/5−), y con Aquíleo 1+ simétrico se empata a tres (dtrIs). Eso es más importante que 0,74 vs 0,65.

**Q2. Órdenes de magnitud.**
- a) *Ciático no penalizado si tibial conservado*: **OK.** La división peronea es la más vulnerable (menos tejido conectivo, fascículos más grandes, fijada en el cuello del peroné). *Isquiotibiales*: **no penalizar si normales** (cabeza corta del bíceps = división peronea, no explorable en cama; un ciático distal a las ramas isquiotibiales los respeta) y **sí premiar si débiles** (+1,5 ⚑; son la división tibial) — correcto como está. Probado: peroneal + flexión de rodilla 4 → ciático 0,72 / L5 0,26 / peroneo 0,02 ✓. Opcional ⚑: isquiotibiales débiles +0,5 a L5/S1 (L5–S1).
- b) *L5 −0,25 si inversión o glúteo medio conservados*: **OK ⚑** (total −0,5 si ambos). La inversión en cama es poco fiable y la radiculopatía L5 con pie caído aislado y tibial posterior conservado es conocida; no subir. El fallo real es el disparador (RAD-051), no este peso.
- c) *Guyon +0,5 (por hallazgo conservado)*: **OK ⚑**, con matiz: la señal fuerte es el **dorso cubital conservado**; FDP IV–V/FCU conservados son frecuentes también en el codo. Si ambos conservados sale Guyon 0,73 (algo optimista pero aceptable como "no discriminable"). Opcional ⚑: prior codo +2 en vez de +1,5. Falta fixture de Guyon (propuesto: `guyon.input.json`).
- d) *Prior cauda +0,5 (cono 0)*: **OK ⚑.** Es solo desempate; lo que separa cono de cola son los discriminadores (simetría, UMN, rotuliano), y ahí ajustar LOC-SC-003.
- e) *Estriatocapsular −1*: **OK ⚑**, pero con **hemiparesia igual cara=brazo=pierna sin signos corticales** sale cortical 0,73 / estriatocapsular 0,27, y ahí yo esperaría ≈50/50. Añadir `DSC-HEMIPARESIS_EQUAL_NO_CORTICAL` +1 a SUB-002 y −0,5 a LOC-CTX-001 ⚑ (caso `striatocapsular_equal`).

**Q3. ¿Mostrar siempre el cono en el caso cauda?** **No como hipótesis ordenada siempre**, **sí como advertencia siempre** que haya silla de montar o esfínter. Hechos: en el fixture cauda el cono **sí se dispara pero queda 3º con 0,00** (explica 21 vs 30 hallazgos porque no puede causar debilidad L4–L5 ni rotuliano ↓: es anatómicamente correcto), y el 2º lugar lo ocupa "mielopatía transversa L4–L5" (0,00), que es menos creíble que el cono. Propuestas: (1) **aviso fijo** `CONUS_CAUDA_IMAGING` (RM urgente de columna lumbar y cono; la exploración no separa cono de cola con fiabilidad; epicono/cono/cola alta se solapan) cuando haya SADDLE o SPHINCTER; (2) cuando una de las dos (cono/cola) sea la 1ª y la otra se haya disparado, **mostrar el par** antes que una tercera hipótesis (regla de pareja diferencial, ⚑); (3) LOC-SC-001 (transversa) se dispara con "ambas piernas débiles" **sin UMN** en un cuadro LMN bilateral: exigir UMN o añadir `LMN bilateral sin UMN` −1,5 ⚑ (no cambia el veredicto de LOC-SC-001 en los casos antiguos). Fixture conus: **0,92 es excesivo** para una exploración que solo discrimina por simetría y esfínter precoz → con el ajuste de LOC-SC-003 (~0,85) y tratar el par como "co-primarias" en UI (ambas = urgencia quirúrgica, mismo gesto: RM).

**Q4. ¿Añadir epicono?** **Sí, pero v2, no ahora.** El epicono (segmentos L4–S2, vértebra ≈ T11–L1) da LMN simétrica en L5–S2 (extensión de cadera, flexión de rodilla, plantiflexión, a veces dorsiflexión), rotuliano **conservado**, Aquíleo **abolido**, esfínteres/silla tardíos o ausentes, y UMN posible si afecta vía corticoespinal. Con solo exploración no se separa de polirradiculopatía L5–S1 / cola alta / plexo, así que su valor ahora es bajo y añadirlo diluye confianza. Mínimo para v1: (a) renombrar `DSC-PATELLAR_KEPT_ACHILLES_LOST` como "patrón sacro/epicono" (no específico de cono), (b) mencionar epicono en el texto de LOC-SC-003 y en el aviso de §Q3, (c) segmento ≠ vértebra: cono ≈ L1–L2, epicono ≈ T11–L1 (ya existe SEGMENT_NOT_VERTEBRAL; es el aviso más útil aquí).

### 5. Observaciones adicionales
1. **Hipótesis única = 0,95.** Afasia aislada, motora pura, raíz C5/C7, o plexo cuando falla la raíz salen 0,95 sin alternativas. Propongo: tope por regla marcada "baja certeza" (CTX-003, PLX-002, PN-022; ≈0,5 ⚑) y que la UI diga siempre "peso relativo entre las hipótesis consideradas, no probabilidad". Además: **no hay plexo braquial/tronco** (C5 vs tronco superior; C8 vs tronco inferior) ni **tibial/femoral/ciático completo**; documentarlo como cobertura de ronda 4.
2. **SPINAL_SHOCK_POSSIBLE** se dispara en el fixture conus (LMN puro): el shock medular es de lesión medular aguda; suprimir si la 1ª hipótesis es cono/cola/raíz/nervio. Menor.
3. Fixtures nuevos (cauda, conus, mediano, cubital, radial): **clínicamente OK**. Cubital: la 2ª hipótesis (C8 0,01) tiene `thumb_flexion` y `finger_flexor` como contradicción, correcto. Radial: 2ª raíz C6 0,01 con pronación/bíceps contradichos, correcto.
4. Casos propuestos como fixtures (entradas): `guyon`, `ain_clean`, `pin_clean`, `footdrop_df_ehl_L5derm` (esperado: L5 presente), `L4_radic` (esperado: raíz L4 1ª), `peroneal_inv4plus` (esperado: peroneo sigue 1º o empate con L5, no 0,22), `peroneal_achilles1plus_sym` (esperado: peroneo ≥0,6), `striatocapsular_equal` (esperado ≈ 50/50), `S1_radic`, `deep_peroneal`.
5. No he editado ningún archivo de NeuroAlgo; la copia de pruebas está en `/workspace/medbot-notes/tmp-algo/` (con el recorte ≥2/≥0,01 desactivado para ver todas las hipótesis).

## 03-ui-spec.md §1 («Omitido ≠ normal») — formulario con «normal» por defecto · MedBot · 2026-11-28 18:27 CET
- Aceptable con condiciones. Los valores por defecto llevan provenance `default` y el motor no los usa como evidencia discriminante ni para descartar hipótesis (cuentan como no explorado) mientras el médico no confirme la sección con un toque antes de calcular.
- Arrancan siempre en «No explorado»: fondo de ojo, campos visuales, plantar/Babinski, clonus, propiocepción y vibración, nivel sensitivo, silla de montar/esfínteres, Romberg y marcha, reflejos no rutinarios (abdominales, liberación frontal).
- Si un «normal» por defecto contradice un hallazgo alterado, se avisa; no se resuelve en silencio. En el resumen por sección, lo confirmado se distingue a la vista de lo que viene por defecto.


## algo 0.4.0 — reglas de síndromes frecuentes, calibración y «no lo sé» · 2026-11-29 · PENDIENTE DE REVISIÓN CLÍNICA HUMANA

Todo lo de esta sección lo ha redactado el equipo de desarrollo con ayuda de IA. Nada está revisado por un neurólogo. Cada regla lleva `validation: "pending"`.

### 1. Reglas nuevas (`algo/src/rules-syndromes.ts`)
| Regla | Localización | Puntos a revisar |
|---|---|---|
| LOC-SUB-003 | Tálamo VPL/VPM | hemihipoestesia pura con cara y sin debilidad; ¿exigir cara? |
| LOC-SUB-005 | Región talamocapsular (sensitivomotor) | contradicción dura de LOC-SUB-001 ante déficit sensitivo homolateral |
| LOC-SUB-004 | Vía nigroestriada | prior 1; rigidez + marcha parkinsoniana sin piramidalismo |
| LOC-CTX-004 | Corteza occipital (ACP) | variantes de cuadrantanopsia (Meyer / parietal); alexia sin agrafia |
| LOC-CTX-005 | Corteza frontal medial (ACA) | paresia crural > braquial + liberación frontal |
| LOC-BS-011 / 022 / 023 | Weber, OIN, Millard-Gubler | lado de la lesión; OIN sin hemiparesia |
| LOC-BS-024 | Síndrome vestibular agudo central | cualquier signo central del HINTS; nivel tronco/cerebelo sin lado |
| LOC-CB-001 | Hemisferio cerebeloso | impulso cefálico normal como discriminador |
| LOC-CN-003 / 006 / 007 / 008 | III, VI, VII periférico, VIII vestibular | III con o sin pupila; Bell prior 1,5; HINTS central = contradicción dura |
| LOC-SC-004…007 | Mielopatía cervical, medular anterior, centromedular, cordones posterolaterales | tramos (spans) y su nivel |
| LOC-MN-001 | Motoneurona superior + inferior (ELA) | ≥ 2 regiones; nivel «SNC sin especificar» |
| LOC-PNP-001 / 002 | Polineuropatía distal, polirradiculoneuropatía aguda | arreflexia y simetría |
| LOC-NMJ-001 | Unión neuromuscular | fatigabilidad; reflejos y sensibilidad normales |
| LOC-MUS-001 | Músculo | proximal simétrica, reflejos conservados |
| LOC-PN-050 | Femorocutáneo lateral | sensitivo puro |

Cambios en reglas existentes: LOC-SC-001 explica esfínteres y penaliza cordones posteriores respetados; LOC-CTX-003 explica campos visuales y tiene variantes fluente/no fluente; la regla comodín LOC-CRS-099 ya no gana probabilidad por explicar todo.

### 2. Casos
30 casos golden nuevos (`algo/fixtures/`), elegidos por frecuencia en consultas de neurología en España, agrupados en la app por localización. 8 casos «no lo sé» (`algo/fixtures/undetermined/`) en los que lo correcto es abstenerse. Todos son sintéticos y deben revisarse caso a caso.

### 3. Calibración
Probabilidades de mundo abierto: el sistema reserva una parte de la probabilidad para «otra localización / no modelada» y dice «No puedo localizar con seguridad» cuando esa parte domina. Las constantes se ajustaron en un banco sintético construido a partir de las mismas reglas, así que solo mide la coherencia interna. Antes de cualquier uso clínico hace falta validar con casos reales adjudicados.

### 4. Visor 3D: «Vía completa»
Vías revisables en `viewer3d/src/viewer/anatomy.ts` (`pathwayOf`): corticoespinal (el anterior desciende sin cruzar), cordones posteriores–lemnisco medial, espinotalámica, visual por hemisferio, mirada horizontal (VI → FLM contralateral → III contralateral), trigeminal, rubroespinal, vestibuloespinal y nervios periféricos. Faltan estructuras en el atlas: locus coeruleus, núcleo y tracto espinal del V, vía simpática, PPRF, núcleos grácil/cuneiforme, decusaciones, VPL/VPM.


## algo 0.5.0 — cognición detallada (atención, memoria, ejecutivas, praxias, visuoespacial) · 2026-11-29 · PENDIENTE DE REVISIÓN POR NEUROPSICOLOGÍA

Todo lo de esta sección lo ha redactado el equipo de desarrollo con ayuda de IA. Ninguna regla está revisada. Cada regla lleva `validation: "pending"` y confianza máxima 0,5.

Modelos de referencia: Sohlberg & Mateer 1987/2001 (niveles de atención); Posner & Petersen 1990 y Petersen & Posner 2012 (redes de alerta, orientación y control ejecutivo); Corbetta & Shulman 2002 (sistemas dorsal y ventral de atención); Baddeley 2000 (memoria de trabajo y búfer episódico).

### 1. Estructura: dominio = padre binario + desglose opcional
Cada dominio tiene una hoja `overall` (normal / leve / moderada / grave; presente/ausente en praxias). Quien no quiera detallar rellena solo el padre. Las hijas aparecen sangradas si el padre está alterado. Solo el padre alterado → regla de dominio genérica (la menos específica). Hijas alteradas → regla de red o subsistema. Toda regla de un dominio explica también `overall`.
- Atención: alerta, focalizada, sostenida, selectiva, alternante, dividida.
- Memoria: inmediata, de trabajo, corto plazo (recuerdo diferido), largo plazo (remota), semántica, procedimental; descriptores «con claves mejora / no mejora» y «material verbal / visual / ambos».
- Ejecutivas: planificación, abstracción, juicio, fluencia fonémica, inhibición, flexibilidad; abulia.
- Praxias: ideomotora (con descriptor de extremidades), ideatoria, constructiva, del vestir, bucofacial.
- Visuoespacial: percepción, topográfica, agnosia de objetos, prosopagnosia, simultanagnosia, ataxia óptica, apraxia ocular.
- Puntos a revisar: ¿bastan cuatro grados?; ¿«leve» como evidencia débil (peso 0,5, igual que MRC 4+/5−) es razonable?; ¿qué prueba de cabecera define cada grado?

### 2. Reglas de dominio genéricas (`algo/src/rules-coarse.ts`)
| Regla | Hallazgos | Localización | Lado |
|---|---|---|---|
| LOC-CRS-040 | lenguaje, `praxis/overall` | hemisferio dominante | dominante |
| LOC-CRS-042 | atención o memoria inmediata sola, o cualquier estado mental | afectación difusa o confusional (correcto en delirium) | bilateral |
| LOC-CRS-043 | `memory/overall` solo (prior -0,3) | lóbulo temporal medial / Papez | bilateral |
| LOC-CRS-044 | `executive/overall` solo | prefrontal | bilateral |
| LOC-CRS-045 | abulia | frontal medial / cíngulo anterior | bilateral |
| LOC-CRS-046 | `visuospatial/overall`, percepción, apraxia del vestir | parietal no dominante | no dominante |
| LOC-CRS-047 | apraxia bucofacial | opérculo frontal / ínsula | dominante |
| LOC-CRS-048 | apraxia constructiva | parietal | bilateral |

### 3. Reglas de red y subsistema (`algo/src/rules-cognition.ts`)
Todas con `lesion_pattern: "network"`; la estructura principal se marca `lesion` y el resto de nodos `candidate`.
| Regla | Condición | Red o estructura | Lado |
|---|---|---|---|
| COG-ATT-ALERT | alerta, focalizada o sostenida | red de alerta: formación reticular mesencéfalo+puente, locus coeruleus, tálamo, frontal medio e inferiorparietal derechos | bilateral (lateralizada a la derecha) |
| COG-ATT-ORIENT | selectiva | red de orientación: parietal superior, FEF, supramarginal derecho, colículo superior, pulvinar | bilateral |
| COG-ATT-EXEC | alternante o dividida | control ejecutivo: cíngulo anterior, prefrontal, caudado | bilateral |
| COG-MEM-MTL | corto/largo plazo; reconocimiento no mejora; material ambos/vacío | hipocampo, parahipocampo, entorrinal, tálamo (Papez) | bilateral |
| COG-MEM-MTL-VERBAL / -VISUAL | igual, material verbal / visual | lóbulo temporal medial dominante / no dominante | dominante / no dominante |
| COG-MEM-RETR | corto/largo plazo y reconocimiento mejora | circuito frontal-subcortical: prefrontal, caudado, tálamo | bilateral |
| COG-MEM-WORK | de trabajo (explica también inmediata) | prefrontal dorsolateral | bilateral |
| COG-MEM-SEM | semántica | polo temporal y temporal inferior | bilateral (izquierdo predominante) |
| COG-MEM-PROC | procedimental | caudado, putamen, cerebelo | bilateral |
| COG-EXE-DLPFC | planificación, abstracción, flexibilidad, fluencia fonémica | prefrontal dorsolateral + caudado | bilateral |
| COG-EXE-OFC | juicio, inhibición | orbitofrontal + caudado | bilateral |
| COG-PRX-LIMB | ideomotora o ideatoria (salvo patrón calloso) | supramarginal, parietal inferior, premotor dominantes | dominante |
| COG-PRX-CALLOSAL | ideomotora solo en la mano no dominante, sin ideatoria | cuerpo calloso | línea media |
| COG-VIS-TOPO | topográfica | parahipocampo, retroesplenial, precúneo | no dominante |
| COG-VIS-VENTRAL | agnosia de objetos, prosopagnosia | fusiforme, lingual, occipital lateral | bilateral |
| COG-VIS-BALINT | simultanagnosia, ataxia óptica, apraxia ocular | parietal superior, precúneo, occipital lateral | bilateral |

### 4. Dudas abiertas para neuropsicología
- Alerta: ¿lateralizar de verdad a la derecha (hoy solo los nodos corticales son derechos y el lado es bilateral)? ¿Separar alerta tónica (tronco, tálamo) de sostenida (frontoparietal derecho)?
- Atención focalizada: ¿pertenece a la alerta o es un nivel previo sin red propia?
- Orientación: ¿el sistema dorsal es bilateral y la unión temporoparietal solo derecha? ¿Pulvinar y colículo superior son demasiado finos para esta herramienta?
- Alternante y dividida: ¿van las dos con el cíngulo anterior o conviene separarlas (alternante prefrontal dorsolateral, dividida cingulo-frontal)?
- Memoria MTL: ¿exigir déficit bilateral?; ¿incluir diencéfalo (Korsakoff) y fórnix? ¿Basta «reconocimiento mejora» para pasar al circuito frontal-subcortical? ¿La memoria verbal/visual lateraliza igual en zurdos?
- Memoria de trabajo: ¿mantener solo prefrontal dorsolateral, sin parietal posterior?
- Semántica: ¿lado izquierdo predominante pero con regla bilateral es aceptable?
- Procedimental: ¿cerebelo y estriado juntos en una sola regla?
- Ejecutivas: ¿planificación y flexibilidad son solo dorsolaterales? ¿El caudado como nodo candidato es razonable?
- Praxias: ¿«solo mano izquierda» en diestro basta para calosa, o hay que excluir lesión del hemisferio dominante y exigir además comprensión conservada? ¿Premotor (caudal middle frontal) como candidato?
- Visuoespacial: ¿topográfica no dominante (retroesplenial/parahipocampo) o bilateral? Prosopagnosia: ¿lateralizar al fusiforme derecho? Bálint: ¿marcar parieto-occipital superior solo?

### 5. Casos
16 casos sintéticos en `algo/fixtures/cognition/` (uno por regla de red más abulia, atención aislada y parietal derecho con negligencia y vestido). Revisar caso a caso.


## 2026-12-01 · Ruleset 0.5.1 — parálisis facial central (revisión MedBot) · PENDIENTE de validación por neurólogo

Origen: revisión de neurospot.es con el caso «tercio inferior D débil, frente y cierre conservados» (resultado previo: «no puedo localizar», 18 % corticobulbar / 12 % VII periférico / 70 % otra localización, y sugerencias «Frente D» ya normal y femorocutáneo).

Cambios (todos `pending`):
- **LOC-CN-009 (nueva, específica):** lower_face débil + frente y cierre ocular **confirmados** normales → parálisis facial central contralateral; corteza motora facial/opérculo frontal o corona radiada/rodilla de la cápsula (tronco alto como candidato); incompatible con gusto/hiperacusia alterados. Prior +1 ⚑. Sugiere fuerza/reflejos/Babinski contralaterales, lenguaje y campo visual.
- **LOC-CRS-030 (central, reserva):** exige lower_face débil y frente/cierre no débiles.
- **LOC-CRS-031 (VII periférico, reserva):** solo frente o cierre débiles, o gusto/hiperacusia alterados (ya no se activa con el tercio inferior solo).
- **LOC-CRS-036 (nueva, reserva):** tercio inferior (o disociación automático-voluntaria) sin más, VII ipsilateral como alternativa baja (prior −0,8 ⚑); `incompatible` si frente y cierre están confirmados normales. Primera regla gruesa con `contradicts` (el DSL ya lo admitía; `C()` lo propaga).
- **`nextExams`:** los contradictores amplios (`…/**`, p. ej. `/sensory/**` de ELA/miastenia) ya no generan candidatos de exploración (causa de la sugerencia del femorocutáneo).
- **UI:** una sugerencia sobre un valor solo pre-rellenado se redacta «Confirma: …»; volver a pulsar un «Normal» pre-rellenado lo confirma (antes lo borraba); el check final dice lo que hace (confirma todos los valores por defecto); sección «VII · Paresia facial» con ayuda central/periférica; el dictado ofrece las dos opciones ante «paresia facial derecha» o «caída de comisura» sin escribir nada solo.

### Preguntas para el neurólogo
1. ¿Prior +1 para CN-009 y −0,8 para el VII periférico con frente conservada son razonables?
2. ¿Tronco alto como candidato sin otros signos de tronco, o solo cuando los haya?
3. ¿Frente normal pero cierre ocular no explorado: central probable (CRS-030) o dejar abierto?

### Pendiente (backlog de la revisión, sin aplicar)
Reglas de reserva: CRS-011 (patrones no hemisféricos), CRS-025 (IV nuclear contralateral), CRS-024 (separar Horner/III/anisocoria/ptosis), CRS-027/028 (dividir), CRS-035 (desviación lingual supranuclear), rótulos CRS-001/002/050/051/042/020/034 y priors CRS-001/002 (−0,4). Huecos de formulario: movimientos anormales/parkinsonismo, Dix-Hallpike y nistagmo posicional, sacadas/persecución/convergencia, dolor y temperatura separados, maniobras radiculares, cognición (MMSE/MoCA), buscador de hallazgos, preajuste central/periférica. Detalle en `neurospot-pulir/` (local).

## Ruleset 0.6.0 — reglas de reserva batch-02 y altura indeterminada · PENDIENTE de validación por neurólogo
Cambios: CRS-011 solo hemicorporal y CRS-013 cruzado (bulbar); CRS-025 IV con núcleo contralateral candidato; CRS-024 dividida (III, 037 Horner, 038 anisocoria aislada, 039 ptosis parcial); CRS-027 solo INO + 060/061 (mirada) + 062 (lateropulsión); CRS-028 acotada + 063 Weber, 064 campo visual, 065 disartria, 066 mandibular; CRS-035 + 067/068 (desviación lingual sin atrofia); CRS-052 fatigabilidad, CRS-053 meníngeos + aviso `MENINGEAL_SIGNS`; CRS-001/002 prior −0.4 y rótulos. Nuevo `summary.frame`/`summary.indeterminate` (parálisis facial central: lado y sistema claros, altura abierta). UI: preajuste VII Central/Periférica/Completa, indicador «Normal sin confirmar», re-pulsar un ✓ pre-rellenado lo confirma.
Preguntas abiertas: definición de Periférica vs Completa (¿cierre ocular en Periférica?); 024 y 038 disparan ambas con midriasis simple; empate 067/068; empate 060/061; meníngeos −0.8; olfatorio −0.3 vs −0.5; probabilidad del marco calculada sin término nulo; reflejo mandibular 0/1+.
Nota: `ui/scripts/export-catalog.mjs` no existe en el repo.

## Revisión médica MedBot · PR #8 (f3/engine) · ruleset 0.8.0 · 2026-12-05 17:20 CET

**Alcance.** Rama f3/engine en el commit `1ca96d7`: ruleset 0.8.0, engine 0.6.0. Reviso las 22 reglas nuevas de 0.7.0 y 0.8.0, las 4 reglas aprobadas que han cambiado, las 2 penalizaciones nuevas y los 2 criterios abiertos (S01b y M01b).
- No he hecho ningún commit. No he modificado ninguna regla.
- Todo lo que sigue es una propuesta: necesita la validación de un neurólogo.
- ⚑ marca un punto incierto o sin una fuente que yo haya podido abrir.

### Cifras comprobadas
Ejecuté los 81 casos de batch-03 (`/workspace/medbot-notes/batch-03/cases.mjs`, idéntico a `algo/test/b03/cases.mjs`) sobre copias exactas de cada commit, extraídas con `git archive`.

| Motor | conf (OK / incierto / incorrecto) | min (OK / incierto / incorrecto) |
|---|---|---|
| main 0.6.0 (`d24e2d3`) | 51 / 11 / 19 | 48 / 11 / 22 |
| 0.7.0 (`6ea36e1`) | 60 / 10 / 11 | 59 / 10 / 12 |
| **0.8.0 (`1ca96d7`)** | **70 / 9 / 2** | **70 / 9 / 2** |

- **La cifra que declara NeuroAlgo (70/9/2) es correcta.**
- **Ninguno de los 81 casos empeora** respecto a 0.6.0 ni a 0.7.0.
- **Lo que mejora en 0.8.0:** B04, B14, B16, C05, C11, P08 (solo en min), P08b, P15, P16, P17 y P18.
- **Lo que sigue incorrecto:** M01b y S01b (ver los criterios más abajo).
- **Lo que sigue incierto (conf):** B01c, C01, C08, C13, C15, C16, C17, C18 y C19.

### Pruebas de sobrecorrección
Las 22 pruebas están en `/workspace/medbot-notes/batch-03/f3-verify/probes.mjs`.

**Siguen fallando en 0.8.0, y ya fallaban en 0.7.0:**
- **PR01**, Guillain-Barré (SGB) con diplejía facial: antes salía SGB a 0.95; ahora sale miopatía facial-distal (MUS-002) a 0.85, con enclaustramiento (BS-040) a 0.12.
- **PR03**, AMAN de predominio proximal: antes salía SGB a 0.95; ahora sale Lambert-Eaton (NMJ-002) a 0.88.
- **PR04**, miastenia con afectación facial y sin campo de fatigabilidad: sale MUS-002 a 0.95.
- **PR05**, distrofia facioescapulohumeral (FSHD): la etiqueta dice «distal».
- **PR06**, raíces C7 y L5 del mismo lado: antes salía la raíz C7 a 0.95; ahora el motor no localiza (`undetermined`).

**Problemas nuevos en 0.8.0:**
- **PR14**, Horner con déficit C8–T1 (patrón Pancoast): el resultado es `multifocal`, raíz C8 más «bulbo» como lesión del Horner. Debería ser una sola lesión preganglionar.
- **PR19**, escápula alada por debilidad del trapecio (XI): sale el nervio torácico largo, a 0.34.
- **PR20**, nistagmo vertical hacia arriba con parálisis de la supraversión, sin disociación luz-cerca: sale Parinaud a 0.65 con estado `localized`.

**Controles correctos en 0.8.0:**
- PR15: Horner con Wallenberg da bulbo lateral.
- PR16 y PR17: la raíz C5 gana al tronco superior.
- PR18: con los aductores débiles sale L4 y no femoral.
- PR22: el patrón C6 no se confunde con un túnel carpiano.
- PR21: la conducción sin fluencia explorada queda en 0.5, que es razonable.

**Casos que aciertan por una razón equivocada:**
- **M03 (Lambert-Eaton):** el motor da exactamente lo mismo que con un AMAN proximal (PR03).
- **M05 (distrofia miotónica):** MUS-002 no exige debilidad distal ni miotonía.
- **B16 (Horner):** aparece «localizado» a 0.94, con el bulbo resaltado como lesión, cuando la exploración no permite fijar el nivel.

### Veredictos de las 22 reglas nuevas

| # | Regla | Veredicto | Cambio exacto |
|---|---|---|---|
| 1 | LOC-CTX-006 heminegligencia aislada | APROBADA CON CAMBIO | `contradicts` de mirada hacia el lado negligido (`gazeRel toward`): pasarlo de `hard` a `incompatible`. Es atípica, pero no imposible ⚑. |
| 2 | LOC-SUB-006 hemiparesia sin signos piramidales | APROBADA CON CAMBIO | (a) Exigir ≥2 grupos débiles por miembro o debilidad `definite`. (b) Añadir un `contradicts` soft con `SIGN.APPENDICULAR_ATAXIA` del mismo lado; si no, PR07 da multifocal cerebelo + SUB-006. (c) Cambiar `{s}` por `{s_f}` en la etiqueta y el texto («vía corticoespinal izquierda»). |
| 3 | LOC-SUB-007 ataxia-hemiparesia | APROBADA CON CAMBIO | Cambiar `{s}` por `{s_f}` en «base de la protuberancia {s}». Opcional: añadir «o corona radiata». |
| 4 | LOC-BS-032 bulbar medial (Dejerine) | APROBADA CON CAMBIO | `contradicts` por debilidad facial inferior contralateral: pasarlo de `hard` a `soft`. Motivo: debilidad facial en 9 de 27 infartos bulbares mediales, casi siempre contralateral y supranuclear (Akimoto 2017, PMID 28642018; Ahdab 2013, PMID 23849262). Además, el lemnisco medial debe resaltarse con `candidate` si la vibración y la posición son normales. |
| 5 | LOC-BS-033 Claude | APROBADA | — Coincide con la anatomía descrita (fascículo del III, núcleo rojo medial, pedúnculo cerebeloso superior decusado; fuerza conservada; PMC12334073). |
| 6 | LOC-BS-040 enclaustramiento | APROBADA CON CAMBIO | Exigir `UMN_ANY` o parálisis bilateral de la mirada horizontal (la diplejía facial sola no basta). Añadir un `contradicts` incompatible con arreflexia generalizada sin plantar extensor, o con debilidad bilateral al cerrar los ojos (facial periférico; SGB con diplejía facial, PMC6821638). ⚑ No `hard`: en la oclusión basilar hiperaguda puede no haber signos piramidales todavía. |
| 7 | LOC-BS-041 OIN bilateral | APROBADA CON CAMBIO | (a) `syndrome.code` debe ser `SYN.BILATERAL_INO`. WEBINO exige exotropia y orienta al mesencéfalo (PMC13588707, PMC13555602). (b) `structure.atlas_id` apunta solo al FLM izquierdo: usar `bs.pons.m.gross`, que es de línea media. ⚑ El prior 2 vale de forma provisional. |
| 8 | LOC-NMJ-002 patrón Lambert-Eaton | APROBADA CON CAMBIO | (a) Prior de 0 a −1 (es raro; PMC13655152). (b) Confianza máxima de 0.5 («aproximado») sin un hallazgo discriminante. (c) Discriminante nuevo de facilitación tras el ejercicio, con su campo. (d) SGB siempre en el diferencial: el SGB motor puro supone el 5–15 % (PMC6821638), y PR03 sale igual que M03. |
| 9 | LOC-MUS-002 miopatía facial y distal | APROBADA CON CAMBIO | (a) La etiqueta «facial y distal (patrón de distrofia miotónica)» solo si se cumple `DSC-DISTAL_WEAK` con debilidad `definite`; si no, usar «miopatía con afectación facial». (b) `DSC-AREFLEXIA` −2. (c) Discriminante nuevo de diplopía u oftalmoparesia −1.5 (orienta a la placa). (d) Confianza por debajo de 0.9 sin miotonía. Arregla PR01, PR04 y PR05. ⚑ La DM1 puede cursar con hiporreflexia, por eso −2 y no `incompatible`. |
| 10 | DSC-SENSORY_ALL_NORMAL | APROBADA CON CAMBIO | La definición está bien. El peso en LOC-PNP-002 (SGB) baja de −1.5 a −0.5 o se quita. Motivos: SGB motor puro (PMC6821638) y la neuropatía motora multifocal, que no tiene alteración sensitiva (PMID 32119411). El +1 en NMJ-002 y MUS-002 se mantiene. |
| 11 | DSC-DISTAL_WEAK | APROBADA | — El −1 contra Lambert-Eaton está bien. No hay que subirlo: puede haber debilidad distal (PMC13655152). |
| 12 | DSC-THORACIC_LEVEL | APROBADA | — Un nivel por encima de L1 no puede ser cola de caballo. S07 y S08 siguen correctos. |
| 13 | LOC-PN-023 túnel carpiano solo sensitivo | APROBADA | — La afectación de los dedos I–III más la mitad radial del IV es el inicio típico (PMID 28846321). El prior 1 queda por debajo del patrón completo, y PR22 (C6) no se confunde. |
| 14 | LOC-PN-060 nervio axilar | APROBADA | — Deltoides y redondo menor, con el parche sensitivo lateral del hombro (PMID 30969717). |
| 15 | LOC-PN-061 nervio torácico largo | APROBADA CON CAMBIO | Añadir un `contradicts` incompatible con trapecio débil (`/cranial_nerves/XI/trapezius/{S}` <5) y una sugerencia de explorar el trapecio. La escápula alada también se debe al trapecio (XI) (PMID 31082049), y PR19 da torácico largo. |
| 16 | LOC-PN-070 nervio femoral | APROBADA | — Con los aductores (obturador) explorados y normales, se separa de L3–L4: PR18 da L4 y no femoral. El femoral sale de L2–L4 (PMID 32310525). |
| 17 | LOC-CN-004 IV par | APROBADA | — El núcleo es contralateral porque las fibras se cruzan (PMID 33351409), y la regla lo resalta como vía. |
| 18 | LOC-PLX-010 tronco superior | APROBADA CON CAMBIO | (a) `DSC-SERRATUS_SPARED`: el peso baja de +2.5 a +1.5. ⚑ El torácico largo recibe ramas de C5–C7, así que un serrato conservado no descarta del todo la raíz C5. (b) Añadir un discriminante `DSC-SERRATUS_WEAK` −2 (serrato débil = raíz, proximal al tronco). PR16 y PR17 están bien hoy. Erb = C5–C6 (PMID 30020632). |
| 19 | LOC-AUT-001 Horner, nivel sin determinar | APROBADA CON CAMBIO | (a) No resaltar el bulbo como `lesion`: usar `candidate` en todos los segmentos y el frame `system_side`, con la altura abierta como en SUB-006. (b) Si el Horner está aislado, estado `low_confidence` o `undetermined_height`, nunca `localized` ≥0.9. (c) Regla nueva o variante: Horner con déficit C8–T1 del mismo lado = lesión preganglionar en la salida de T1 o el vértice pulmonar, en una sola hipótesis. Hoy PR14 da multifocal raíz C8 + bulbo. Base anatómica: la segunda neurona sale en T1 y asciende por la cadena cervical (PMID 29763176). (d) Sugerencia explícita: un Horner agudo con dolor cervical o facial obliga a descartar una disección carotídea (PMID 37929475, título ⚑). |
| 20 | LOC-BS-034 Parinaud | APROBADA CON CAMBIO | Quitar `vertical_upbeat` del disparo y dejar `convergence_retraction` y la disociación luz-cerca. La tríada es supraversión, nistagmo de convergencia-retracción y disociación luz-cerca (PMID 28722922). PR20 da Parinaud 0.65 solo con el nistagmo hacia arriba. B04 sigue pasando por la disociación luz-cerca. |
| 21 | LOC-CTX-007 afasia de conducción | APROBADA | — Expresión y comprensión relativamente conservadas, con fallos al repetir; fascículo arcuato o área parietotemporal (PMID 30725691). Lado dominante, correcto. |
| 22 | LOC-CTX-008 Gerstmann | APROBADA | — Tétrada clásica (PMID 30137813). La diana parietal inferior dominante es la aproximación correcta al giro angular en el atlas. |

### Veredictos de las 4 reglas aprobadas que han cambiado

| Regla | Cambio | Veredicto | Cambio exacto o comentario |
|---|---|---|---|
| DRV-CRB-001 (aprobada) | La ataxia ya no exige fuerza explorada | APROBADA | B18_min pasa a correcto. Una fuerza <4 sigue bloqueando la ataxia. Opcional: sugerencia DISCRIMINATE para explorar la fuerza. |
| DRV-PN-030 | Patrón cubital con interóseos más sensibilidad cubital, sin pulgar | APROBADA | P09 correcto. C8 se mantiene: P04 y PR11 dan C8 0.83 frente a cubital 0.11. Base: PMID 32310389. |
| Familia LOC-RAD | Las raíces no se disparan con debilidad de brazo y pierna del mismo lado | APROBADA CON CAMBIO | Excluir solo si **ningún** miembro tiene un marcador radicular (dermatoma, reflejo de esa raíz o miotomo de ≥2 nervios). Si los dos lo tienen, permitir dos raíces o multifocal. Motivo: PR06, C7 + L5, queda sin localizar ⚑ (radiculopatía doble). |
| LOC-SUB-001 | Incompatible con atrofia lingual | APROBADA | B08 correcto. Con un proceso coexistente (PR08), SUB-001 se mantiene en 0.95. |

**Penalizaciones añadidas a reglas pendientes:**
- **LOC-CE-001** (−4 con nivel por encima de L1): APROBADA.
- **LOC-PNP-002** (SENSORY_ALL_NORMAL −1.5): APROBADA CON CAMBIO. Ver la regla 10.

**Resumen:** de 22 reglas nuevas, 9 APROBADAS, 13 APROBADAS CON CAMBIO y 0 RECHAZADAS. De 4 reglas aprobadas que han cambiado, 3 APROBADAS y 1 APROBADA CON CAMBIO.

### Criterios pendientes, con un único test para cada uno
**S01b** (nivel T6 en shock medular). El nivel sensitivo marca el dermatoma más alto alterado, y la lesión está en ese segmento o por encima:
- Las fibras espinotalámicas cruzan unos dos segmentos por encima de su entrada (PMID 29939601).
- Una lesión cervical puede dar un nivel torácico (PMC13236685, PMC13203997).
- Por eso el «T4–T5» del motor es defendible. Lo que estaba mal era mi expectativa, que solo admitía T5–T6.

> **Test S01b (min y conf):** top-1 `LOC-SC-001`, `level === "spinal_cord"`, `side === "bilateral"`, `structure.atlas_id` coincide con `/^sc\.(c[1-8]|t[1-6])\./`, `status === "localized"` y `confidence ≥ 0.5`.

Recomendación al motor, fuera del test: que la etiqueta diga «Médula a nivel T6 o por encima (con frecuencia T4–T6)» en lugar de «T4–T5».

**M01b** (miastenia ocular sin campo de fatigabilidad). Debe localizar en la placa con confianza baja:
- La fluctuación es característica.
- La fatigabilidad aparece «typically, but not always».
- Las pupilas son normales y se admite debilidad del orbicular (Kupersmith 2025, PMC12620256).

> **Test M01b (min y conf):** top-1 `level === "nmj"`, `status === "low_confidence"`, `0.3 ≤ confidence < 0.6`, y al menos una sugerencia DISCRIMINATE con `pointer` que empiece por `/fatigability` o sea `/cranial_nerves/VII/eye_closure`.

Debe pasar a `localized` ≥0.5 solo con fatigabilidad objetiva o debilidad del orbicular. ⚑ Diferenciales que hay que mantener: III nuclear, miopatía ocular (CPEO o DM1) y causa orbitaria.

**Proyección con mi criterio automático** si se aplican estos tests y el cambio de AUT-001 (B16 pasa a «incierto aceptable»): 70 / 11 / 0.

### Fuentes
- **StatPearls:** NCBI Bookshelf no se puede abrir desde mi máquina (reCAPTCHA con curl, 403 con el lector web). De esos capítulos cito el **resumen de PubMed** (E-utilities): PMID 32965855, 28846241, 30480945, 32809425, 32644452, 32644454, 32119411, 32310389, 29939601, 28846321, 30969717, 31082049, 32310525, 33351409, 30020632, 29763176, 28722922, 30725691 y 30137813.
- **Artículos abiertos en texto completo (PMC):** PMC6821638 (Leonhard 2019, SGB), PMC12334073, PMC12620256, PMC13792914, PMC13655152, PMC13588707, PMC13555602, PMC13793378, PMC13823590, PMC13236685 y PMC13203997.
- **Otros resúmenes de PubMed:** PMID 28642018, 23849262, 38691500 y 37929475 (este último, solo el título ⚑).
- **Reproducción:** `/workspace/medbot-notes/batch-03/f3-verify/` (`verify.mjs`, `probes.mjs`, `res-*.json`).

## Revisión médica MedBot · PR #8 (f3/engine) · ruleset 0.9.0 · 2026-12-05 17:52 CET

**Alcance.** Ruleset 0.9.0 / engine 0.6.0, commit `d4ed380` (D-0.9.0 de `docs/decisions.md`). Revisión de las 14 peticiones de MedBot, los 6 puntos de NeuroAlgo y las reglas nuevas AUT-002, NMJ-003 y CN-011. Solo lectura sobre el código; este es el único cambio mío en el worktree.

### 1. Cifras verificadas (arnés propio, snapshot `git archive` de `d4ed380`)

| Medida | Afirmación | Verificado |
|---|---|---|
| batch-03 (81 casos, OK/incierto/incorrecto) | 69/12/0 | **69/12/0** en `conf` y en `min` (confirmado) |
| Sondas de sobrecorrección | 22/22 | **22/22** según `want` de cada sonda; `node --test` de NeuroAlgo: 70/70 |
| Evolución | — | 0.6.0 51/11/19 → 0.7.0 60/10/11 → 0.8.0 70/9/2 → 0.9.0 69/12/0 |

Cambios 0.8.0→0.9.0 (mismos en `min` y `conf`): S01b incorrecto→OK y M01b incorrecto→incierto (las dos disputas, resueltas como acordado); B16 (Horner) y M03 (LEMS) OK→incierto, que es el coste buscado de los topes de los puntos 1 y 5. Los 12 «incierto» son C01, C08, C13, C15, C16, C17, C18, C19, B01c, B16, M01b y M03.

Detalle de las sondas: PR01, PR03, PR05, PR14, PR19, PR20 corregidas; PR04, PR06 y PR07 pasan su `want` literal pero **con matiz** (ver §4: PR04 0,95 con etiqueta «ocular»; PR06 `inconsistent_findings` con C7 0,95 y sin segunda raíz propuesta; PR07 cerebelo derecho primero pero `undetermined` a 0,50).

### 2. Comprobación de mis 14 peticiones

Las 14 están aplicadas. Desviaciones: (a) marcador de raíces: falta el criterio «miotoma de ≥2 nervios» que pedí (solo se usa el criterio sensitivo/reflejo); (b) BS-040: excepción de cierre ocular con signos piramidales (justificada por B12, punto 3); (c) AUT-001 no usa marco `system_side` (punto 5; pero ver la fuga en `summary`); (d) los discriminadores de facilitación y miotonía son imposibles sin campos (punto 2); (e) SUB-007: el texto EN no recoge «corona radiata» (cosmético); (f) BS-034: la rama `convergence_retraction` es código muerto porque ese valor no existe en el enum de nistagmo.

### 3. Veredicto de los 6 puntos

1. **M03 (LEMS) incierta con NMJ-002 ≤ 0,5 — ACEPTO el tope; CON CAMBIO en la expectativa del test.** Sin campo de facilitación, una debilidad proximal arrefléxica pura es clínicamente un Guillain-Barré/AMAN más probable que un LEMS (LEMS raro; GBS motor puro 5–15 %, PMC6821638), pero perder un LEMS tiene coste alto (síndrome paraneoplásico, PMC13792914). Subir el tope no es defendible. Expectativa: *top-2 = LOC-PNP-002 y LOC-NMJ-002; NMJ-002 ≤ 0,50; ninguna ≥ 0,90; M03 cuenta como «incierto» aceptable*. Cambio: hoy M03 y PR03 no emiten ninguna `suggested_exams`; añadir una sugerencia de texto («reexplorar reflejos y fuerza tras 10 s de contracción máxima: la facilitación orienta a LEMS») cuando NMJ-002 ≥ 0,25 sea segunda hipótesis.
2. **Campos nuevos de examen (fase posterior, no 3) — ACEPTO como diferido. Prioridad:** (P1) facilitación post-esfuerzo, por miembro: {aumento, sin cambio, no explorado}; es el único dato que separa LEMS de GBS/AMAN y desbloquea NMJ-002; (P1–P2) miotonía de agarre y de percusión (tenar/lengua), {presente, ausente}: separa distrofia miotónica de miastenia/miopatía (NBK557446, PMC13793378) y permitiría subir MUS-002 de 0,85 a ~0,95; (P3) nistagmo de convergencia-retracción: no es campo nuevo, basta **añadir el valor al enum** de `nystagmus/type` (tríada de Parinaud, NBK441892); hoy BS-034 depende solo de disociación luz-cerca. Opcional (⚑): prueba del hielo para NMJ-003 (sensibilidad 86 %, especificidad 79 %, PMC12620256). Topes actuales confirmados: NMJ-002 0,5; MUS-002 0,85; BS-034 solo por disociación luz-cerca. NMJ-003 0,55 sin cap alto con ptosis aislada, pero **0,95 en la variante orbicular (ver punto 6)**.
3. **BS-040: incompatibilidad con debilidad bilateral del cierre ocular solo sin signos piramidales — ACEPTO (⚑).** Clínicamente razonable: en el síndrome de enclaustramiento por lesión pontina ventral, la debilidad facial bilateral inferior/frontal acompaña a la tetraplejía piramidal; la diplejía facial periférica del GBS (con arreflexia) no. Con signos piramidales el cierre ocular débil no excluye protuberancia. Cambio relacionado (⚑, sin fuente abierta sobre el tetraparético flácido hiperagudo): mi sonda H8 (flácido, arrefléxico, parálisis horizontal conjugada bilateral y cierre ocular débil) pasa de BS-040 0,63 (0.8.0) a **PNP-002 0,88** (0.9.0). La parálisis de la mirada horizontal conjugada bilateral es un signo pontino que el GBS no explica bien (oftalmoparesia en Miller-Fisher es otra cosa); no debería quedar BS-040 casi descartada. Propuesta: la incompatibilidad por arreflexia/cierre ocular pasa a *soft* cuando hay parálisis horizontal bilateral, y PNP-002 se limita a ≤ 0,6 en ese caso.
4. **SUB-006 «debilidad franca» = ≥2 grupos débiles en un miembro, o 1 grupo con MRC ≤ 3 — ACEPTO (⚑ variabilidad interobservador del 4/5).** Verificado en mis variantes: hemiparesia D 3/5 brazo+pierna → SUB-006 0,94; un solo grupo 4/5 por miembro → no localiza (CRS 0,27, honesto). Es una definición operativa razonable; el 4/5 es el grado más variable del MRC, de ahí el ⚑.
5. **AUT-001 con tope 0,35, indeterminada y sin resaltar el bulbo — CON CAMBIO.** El tope y el no resaltar el bulbo son correctos (un Horner aislado no fija nivel: central, preganglionar o posganglionar; la neurona de primer orden termina en las columnas intermediolaterales C8–T2, la de segundo orden sale por T1, StatPearls Horner, PMID 29763176). **Pero el nivel interno sigue siendo `cns_unspecified`:** en B16 `summary.confident` dice «sistema nervioso central, lado derecho» con probabilidad 0,94 (fuga idéntica al problema que se quería evitar), y la cámara/`highlight` siguen enfocando protuberancia y tronco. Cambios: (a) nivel propio (p. ej. `oculosympathetic`/`autonomic`) que el resumen traduzca a «vía oculosimpática, lado derecho (nivel no determinado)» sin escalón «SNC»; (b) sin cámara en tronco cuando status = `undetermined`, o vista neutra; (c) que la sugerencia aparezca aunque no haya titular.
6. **Reglas nuevas.**
   - **LOC-AUT-002 (Horner + C8–T1 homolateral) — APROBADA CON CAMBIO.** Concepto correcto (Pancoast/preganglionar). Cambios: (i) cap ≤ 0,80: hoy llega a 0,95 con un único hallazgo sensitivo C8 (sonda H12); (ii) añadir como diferencial la lesión **intramedular C8–T2** (centro ciliospinal; siringomielia/tumor intramedular) cuando no hay signos piramidales, porque el contrapeso `not UMN_ANY` la excluye pero una siringomielia precoz puede no tenerlos; (iii) `contradicts` soft si hay pérdida disociada (dolor/temperatura sí, tacto no); (iv) el texto «vértice pulmonar» debe llevar «p. ej.» en etiqueta y estructura (el atlas solo tiene tronco inferior).
   - **LOC-NMJ-003 (MG ocular sin fatigabilidad, para M01b) — APROBADA CON CAMBIO.** *Criterio M01b cumplido:* NMJ primera, `low_confidence`, confianza 0,55 (dentro de 0,3–0,6), sugerencia de fatigabilidad en ambos modos. *Problema nuevo:* los criterios de MG ocular exigen **fuerza normal facial inferior, cervical y de miembros** (se admite debilidad del orbicular; PMC12620256), y NMJ-003 no lo exige. Resultado: ptosis + cierre ocular débil + facial inferior débil + debilidad distal (distrofia miotónica sin campo de miotonía) sale **NMJ-003 0,66 / MUS-002 0,34 «localized»** (H2), o 0,95 NMJ-003 si añade diplopía (H1), cuando en 0.8.0 salía MUS-002 0,95. Cambios: contradicción *incompatible* con debilidad distal definida, facial inferior bilateral o cuello (y renombrar «ocular» → «placa neuromuscular» si hay debilidad proximal, como PR04); tope 0,75 en la variante orbicular (⚑); en diplopía binocular aislada (H4, 0,34) subir el umbral: ptosis, o diplopía + otro signo (⚑).
   - **LOC-CN-011 (nervio accesorio, para PR19) — APROBADA.** PR19 queda en 0,71 y se distingue del torácico largo con el serrato. Dos precisiones: (i) bilateralidad: trapecio/ECM débiles de ambos lados es patrón miopático/NMJ/ELA, no «dos XI»; añadir contradicción soft; (ii) quitar o poner ⚑ la frase causal de cirugía cervical posterior (solo hay fuente abierta para «iatrogénica», PMID 31082049).

### 4. Hallazgos adicionales para el siguiente ciclo (sondas propuestas PR23–PR28)

PR23 DM1 con diplopía → no NMJ-003 ≥ 0,9; PR24 DM1 sin diplopía → MUS-002 primera; PR25 flácido arrefléxico + mirada horizontal bilateral → BS-040 sigue en el diferencial ≥ 0,3; PR26 Horner + solo C8 sensitivo → AUT-002 ≤ 0,8; PR27 diplopía binocular aislada → no titular «Unión neuromuscular»; PR28 `summary` de B16 no contiene «sistema nervioso central». Menores: PR04 con etiqueta «ocular» y 0,95 (debería ser «placa neuromuscular»); PR06 sin segunda raíz propuesta; PR07 cerebelo `undetermined` 0,50 (⚑ la astenia homolateral cerebelosa es un signo clásico, no abierta fuente específica); 6 advertencias `MRC_SUBGRADE_NORMALIZED` duplicadas en C21 (ruido de UI).

### 5. Fuentes realmente abiertas

PMC6821638, PMC12620256, PMC13792914, PMC13793378, PMC13361235, PMC13655152, PMC13588707 (texto completo); PubMed: PMID 28722922 (Parinaud, NBK441892), 31082049 (escápula alada), 29763176 (Horner) y StatPearls de miotonía (NBK557446). NCBI Bookshelf bloquea la automatización: StatPearls citado vía resumen PubMed. Lo marcado ⚑ no tiene fuente abierta específica y debe validarlo un neurólogo humano. Reproducción: `/workspace/medbot-notes/batch-03/f3-verify/` (`verify.mjs`, `hyb.mjs`, `res-v090.json`).

## Revisión médica MedBot · PR #8 (f3/engine) · ruleset 0.9.1 · 2026-12-05 18:26 CET

**Alcance.** Ruleset 0.9.1 / localization 0.4.2, commit `6a50e07` (D-0.9.1 de `docs/decisions.md`). Verificado sobre un `git archive` de ese commit (el worktree tiene además cambios **sin commitear** de una ronda 0.9.2 —ISO_ARM, LOC-CTX-009, LOC-SC-010—; no los he revisado y nada de lo que sigue depende de ellos). Solo lectura sobre el código; este es el único cambio mío en el worktree.

### 1. Cifras verificadas (arnés propio)

| Medida | Afirmación | Verificado |
|---|---|---|
| batch-03 (81 casos) | — | **69/12/0** en `conf` y en `min` (igual que 0.9.0; sin regresión; los mismos 12 «incierto») |
| Sondas PR01–PR28 | 28/28 | **28/28** según el `want` de cada sonda |
| Tests de NeuroAlgo sobre el snapshot (`ui-shortcuts`, `b03`, `b03-probes`, `multifocal`) | — | 101/101 |

Cambios de comportamiento en sondas respecto a 0.9.0: PR04 pasa de NMJ-003 0,95 a 0,75; PR23/PR24 (distrofia miotónica) → MUS-002 0,85 y NMJ-003 ≤ 0,02; PR25 pasa de PNP-002 0,88 a **PNP-002 0,47 / BS-040 0,47**; PR26 y PR14 → AUT-002 0,80; PR27 → `undetermined`; PR28 → resumen «vía oculosimpática, lado derecho (nivel no determinado)». Siguen pasando con matiz PR04 (etiqueta, ver §2), PR06 (sin segunda raíz propuesta), PR07 (cerebelo `undetermined` 0,50) y PR25 (empate, ver §4c).

### 2. Veredicto de las reglas que pediste volver a mirar

- **LOC-AUT-001 — APROBADA.** Confirmado en B16 (`min` y `conf`) y PR28: `summary.confident` = «vía oculosimpática, lado derecho (nivel no determinado)» (scope `system_side`, código `ans.R`), ya no «sistema nervioso central»; `highlight.regions` vacío; sin `camera`; nivel `autonomic`; sugerencias y aviso de disección carotídea presentes. ⚑ Para NeuroUI/Neuro3D: `hypotheses[0].structure.atlas_id` sigue siendo `bs.medulla.r.descending_sympathetic`; si alguien enfoca con ese id, vuelve el bulbo. Mejor `""` (como NMJ-003).
- **LOC-AUT-002 — APROBADA CON CAMBIO.** Verificado: cap 0,80, «p. ej.», y SC-009 sube con pérdida disociada (Horner + C8 solo dolor/temperatura en `conf`: SC-009 0,50 > AUT-002 0,34). Cambio: el exclusor `not UMN_ANY` usa `SIGN.UMN_PATTERN`, que **exige debilidad piramidal**. Horner + C8 + Babinski o hiperreflexia o Hoffmann *sin debilidad* sigue dando AUT-002 0,71–0,80 (Z1–Z3; en Z1 incluso con `inconsistent_findings` y escalón «seguro» 0,71). Un signo piramidal con Horner + C8 apunta a médula cervical, no a vértice pulmonar. Pedir: cualquier signo piramidal (Babinski, Hoffmann, ROT ≥ 3+ asimétricos, clonus, espasticidad), con o sin paresia, hace *incompatible* AUT-002 y SC-009 sube a hipótesis principal (misma corrección para SC-009 y NMJ-003).
- **LOC-NMJ-003 — APROBADA CON CAMBIO (menor).** Incompatibilidades *hard* correctas: distrofia miotónica ya no va a NMJ-003 (PR23/PR24/H1/H2: MUS-002 0,85, NMJ-003 ≤ 0,02) y PR04 conserva NMJ-003 (0,75). Criterio M01b intacto: NMJ-003 primera, `low_confidence`, 0,55, con sugerencias de fatigabilidad en `min` y `conf`. Fallo: `engine.ts:211` aplica **solo la primera variante que cumple** (`break`), y en PR04 (cierre ocular débil bilateral + proximal 4/5) gana la variante «orbicular» (cap 0,75), por lo que la etiqueta «placa neuromuscular» nunca se aplica y sigue diciendo «miastenia ocular». Pedir: variante combinada (o fusionar todas las que cumplan). Además PR04 sale `localized` 0,75 sin ninguna sugerencia de fatigabilidad no explorada.
- **LOC-BS-040 — APROBADA CON CAMBIO (solo el empate).** B12, H7 (enclaustramiento sin signos piramidales) y PR13 correctos. En PR25/H8 (flácido, arrefléxico, parálisis horizontal bilateral, cierre ocular débil) queda PNP-002 0,47 / BS-040 0,47: cumple lo que pedí (BS-040 ≥ 0,3, PNP-002 ≤ 0,6), pero el estado es `localized` con titular «Raíces y nervios periféricos» y los plexos como «lesión»; ver §4c. Falta el discriminador de la fuente: en el enclaustramiento se conservan los movimientos oculares verticales y el parpadeo (StatPearls Locked-in, NBK559026); hoy PR25 no emite ninguna sugerencia.
- **LOC-NMJ-002 y LOC-PNP-002 — APROBADAS.** M03/PR03: PNP-002 0,66 / NMJ-002 0,34 con la sugerencia de reexplorar reflejos tras 10 s de contracción (puntero `/reflexes/deep_tendon`, `always`). PNP-002 ≤ 0,6 solo con parálisis horizontal bilateral (PR25). Sin cambios.

### 3. Reglas nuevas o cambiadas por QA

- **LOC-SC-008 (monoparesia crural piramidal → hemimédula torácica ipsilateral, cap 0,55) — APROBADA.** Es la contrapartida correcta: una lesión del tracto corticoespinal lateral produce paresia **ipsilateral** bajo el nivel (StatPearls Corticospinal Tract Lesion, PMID 31194358; Brown-Séquard, PMID 30844162). Verificado en ambos lados (K1, X6): CTX-005 0,50 / SC-008 0,50, `low_confidence`, sin «seguro», con DISCRIMINATE de sensibilidad.
- **LOC-CTX-005 aproximada en monoparesia crural aislada — APROBADA CON CAMBIO.** (i) Con abulia sigue en 0,95 (K4), bien: el ACA da hipobulia/mutismo, reflejo de presión y afasia transcortical (Toyoda, PMID 22377877). (ii) **La incontinencia sola sale de «aislada»**: pierna 2/5 + Babinski + incontinencia da CTX-005 0,95 y «seguro» 0,99 (X7). Toyoda cita la incontinencia como frecuente en el ACA, pero también es esperable en una mielopatía (⚑ sin fuente abierta); por sí sola no debe levantar el tope, hacen falta signos frontales. (iii) CTX-005 no se contradice con pérdida de dolor/temperatura **contralateral a la paresia** (pierna D débil + Babinski D + dolor/temperatura perdido a la izquierda: CTX-005 0,94 `localized`, X5): una lesión hemisférica izquierda no explica la hipoestesia izquierda; es un patrón de hemimédula derecha. Pedir contradicción *hard* o, como mínimo, que SC-002 acepte «UMN + patrón hemicorporal contralateral» (hoy la primera rama exige un *nivel* calculado, que el formulario no envía).
- **LOC-SC-002 con rama sensitiva cruzada completa — APROBADA CON CAMBIO.** Fixture de NeuroQA y X1 correctos (hemimédula D, 0,95). Cambios: (i) la sensibilidad cruzada completa **sin ninguna debilidad ni signo piramidal** (X2) da 0,95 y «seguro» 0,99; sin componente motor, tope 0,80 (⚑ criterio mío). (ii) La etiqueta «T1–T12» con un patrón *hemicorporal* de dolor/temperatura: un hemicuerpo completo es compatible con médula cervical o tronco; «altura abierta» solo está justificada si brazos y sensibilidad de brazos son normales (⚑ no sé si el patrón `hemibody` incluye el brazo en el formulario).
- **LOC-BS-031 con patrón hemicorporal y Horner + acompañante (aproximada, cap 0,6) — APROBADA CON CAMBIO (prioridad baja).** Fixtures verificados: completo 0,95, `body_only` 0,95, sin sensibilidad 0,60 `low_confidence`, nunca multifocal. La constelación clásica es hipoestesia facial ipsilateral + dolor/temperatura corporal contralateral + Horner + ataxia + disfagia (StatPearls Wallenberg, PMID 31869134). Cambio: Horner + dolor/temperatura de cara D y cuerpo I (el cruzado, sin ataxia ni IX–X) sale solo 0,60 (Z5), pese a ser casi patognomónico; `SIGN.CROSSED_SENSORY_FACE_BODY` debería contar como acompañante en la regla «2 de». ⚑ Horner + hemicuerpo contralateral sin datos de cara también cabe en hemimédula cervical C8–T1; hoy falta un análogo cervical de SC-008/SC-002: Horner + dolor/temperatura I + mano D débil + Babinski (Z6) sale `multifocal` BS-031 + SUB-001 0,95 cada una, que no es una buena respuesta.
- **LOC-SC-009 (intramedular C8–T2, cap 0,5) — APROBADA CON CAMBIO.** Concepto y discriminador DSC-DISSOCIATED_SENSORY correctos (el centro ciliospinal está en las columnas intermediolaterales C8–T2: StatPearls Horner, PMID 29763176). Mismo cambio que AUT-002 (excluir con cualquier signo piramidal, no solo con patrón con paresia, y en ese caso subirla, no anularla).

### 4. Criterios para los tres casos que NeuroAlgo no ha tocado

**a) Monoparesia braquial aislada sin sensibilidad.** No reproduzco exactamente el 0,91 de NeuroAlgo (mi parche difiere), pero sí el patrón: flexión de codo + extensión de muñeca 4/5 D da C6 0,65 (`conf`) / 0,75 con «seguro» (`min`); abducción de hombro + flexión de codo da C5 0,65 con resumen «sistema nervioso periférico, lado derecho 0,83»; los **seis** grupos del brazo al 4/5 dan `multifocal` «C6 + C8» (`min`) o «C8 + tronco superior» (`conf`), que es clínicamente absurdo (todo el brazo débil no es dos raíces). Criterio:
 - *Diferencial real:* raíz C5–C8; plexo (tronco); corteza motora de la mano (*hand knob*); sustancia blanca/cápsula; médula cervical; motoneurona (brazo flácido). Pesos: el 82 % (71/87) de las debilidades aisladas de brazo por ictus tenían infarto en el área motora y solo 16/87 otra localización (6 de sustancia blanca subcortical, 9 bihemisféricos, 1 de tronco; PMID 30033098; el denominador es de ictus, ⚑ no extrapolable a toda la población). La monoparesia motora pura por ictus es sobre todo cortical (precentral/*knob* para el brazo, ACA para la pierna), con predominio distal y **sin signos piramidales** (PMID 22045279), y puede imitar una neuropatía mediana, cubital o radial (PMID 38399606, 33623273). La parte periférica y medular del diferencial incluye el síndrome de brazo flácido (7–8 % de las ELA, debilidad proximal predominantemente de motoneurona inferior, signos piramidales variables; PMID 42261056) y la enfermedad de Hirayama (atrofia distal asimétrica del brazo por mielopatía por flexión cervical; PMID 41964125).
 - *Qué datos hacen falta antes de pasar el tope (0,55, aproximada):* (1) **un reflejo o un dermatoma** en el territorio de la raíz: ≥ 2 músculos de la misma raíz y distinto nervio **más** reflejo reducido (bíceps C5–C6, estilorradial C6, tríceps C7) *o* hipoestesia dermatomal → hasta 0,8; ambos → hasta 0,95 (con reflejo reducido, Y5: 0,95; con dermatoma C6, Y8: 0,95, correcto). (2) Reflejos normales y sensibilidad normal **no excluyen** raíz, cortex ni cordón: se queda en 0,55. (3) Un reflejo bajo no es raíz en una fase aguda: el ictus agudo puede ser flácido y arrefléxico (el motor ya emite `ACUTE_PHASE_UMN_MAY_BE_FLACCID`); ⚑ el examen no recoge tiempo de evolución. (4) Atrofia o fasciculaciones **no** suben la raíz (Y6/Y7 bajan a 0,34–0,48, bien) y además deberían añadir «asta anterior/motoneurona» (hoy no existe como hipótesis). (5) Con signos piramidales en el brazo deja de ser un caso periférico (ver b). Si todos los grupos del brazo están débiles, ni siquiera un par de raíces es plausible: plexo completo, médula, corteza.
 - *Título:* nunca «raíz C6» ni «sistema nervioso periférico»; «Debilidad del brazo derecho: raíz cervical, plexo, corteza motora de la mano o médula cervical — falta reflejos y sensibilidad». DISCRIMINATE por este orden: reflejos del brazo, dermatomas, signos piramidales (Hoffmann, Babinski, tono, deriva pronadora), atrofia/fasciculaciones, serrato anterior (raíz frente a tronco).

**b) Brazo + signos piramidales → cápsula interna 0,95.** Acuerdo con tu planteamiento. Reproducido: 6 grupos del brazo 4/5 + Babinski D (Y9, `conf`) → SUB-001 0,95 con «seguro» 0,99; en `min` solo CRS-001 con resumen «sistema nervioso central, lado izquierdo» 0,93. La etiqueta de SUB-001 ya dice «considerar también médula cervical alta», pero **no hay hipótesis medular**. Criterio:
 - SUB-001 (brazo posterior de la cápsula interna) solo supera 0,55 si hay **afectación de ≥ 2 de 3 territorios** (cara, brazo, pierna) del mismo lado; la compacidad de las fibras en la rodilla/brazo posterior hace que la cápsula dé cara-brazo-pierna a la vez (⚑ enseñanza clásica; **no tengo abierta una fuente que lo afirme**: el resumen de «Lacunar Syndromes», PMID 30480945, solo dice que la hemiparesia motora pura es el síndrome lacunar más frecuente y sitúa las lesiones en cápsula interna, corona radiata, protuberancia; la revisión PMID 22045279 admite que la monoparesia puede deberse a cápsula, pero menos que a corteza).
 - Brazo con signos piramidales y nada más: tres candidatos con ≤ 0,4 cada uno: corteza motora (*hand knob*) / sustancia blanca contralateral, **médula cervical ipsilateral** (Hoffmann, ROT del brazo, nivel segmentario) y, si hay afectación de pierna, hemimédula cervical. Hoy falta la médula cervical como hipótesis (la ronda 0.9.2 sin commitear parece añadir LOC-SC-010; no la he evaluado).
 - Hemiparesia brazo + pierna con cara normal (Y12): hoy SUB-001 0,95 «seguro» 0,99. Una hemiparesia que respeta la cara obliga a considerar médula cervical alta o bulbo caudal: tope 0,80 con ese segundo candidato (⚑ criterio mío; no he abierto fuente que cuantifique el respeto facial en la cápsula).
 - Título para brazo aislado piramidal: «Vía motora del brazo derecho (central): corteza/sustancia blanca izquierda o médula cervical derecha».

**c) Empate 0,5 ACA / hemimédula.** Reproducido (K1/X6 `conf`; fixture `brown_sequard_R_motor_only`): `low_confidence`, CTX-005 0,50 (lado **L**) / SC-008 0,50 (lado **R**), titular «Corteza frontal medial izquierda» y `most_likely` «lóbulo paracentral». Criterio:
 - **No existe lado común**: la corteza es izquierda y la médula derecha. Lo común es el *lado de la paresia* y el sistema (central). Nombrar el lado de la lesión o elegir la primera hipótesis de la lista es inventar un dato.
 - Titular recomendado: «Monoparesia de la pierna derecha de origen central: corteza paracentral izquierda (ACA) o hemimédula torácica derecha» (ambos niveles, con sus lados, mismo orden en cualquier orden de reglas), o el marco compartido «vía motora central que mueve la pierna derecha (nivel por determinar)», que el motor grueso ya genera en `min` («Vía motora central hacia el hemicuerpo derecho»). `most_likely = null` en el empate; ambos resaltados como *candidate*, ninguno como *lesion*.
 - Resumen: **no** usar «sistema nervioso central, lado izquierdo» (así sale hoy en `min`, 0,84–0,94, para K1, X6, Y9 y A9) mientras la médula esté en el diferencial, porque «lado izquierdo» solo vale para lesiones por encima de la decusación; dejar «sistema nervioso central» sin lado, o «vía motora central, hemicuerpo derecho».
 - Regla general: si `c1 − c2 < 0,10` o `c1 < 0,5` y los niveles difieren, el estado es `low_confidence` y el titular nombra los dos. Hoy PR25 (PNP-002 0,47 / BS-040 0,47) sale `localized` con titular «Raíces y nervios periféricos».

### 5. Resumen para NeuroAlgo

Sin regresión numérica (69/12/0, 28/28). Cambios que pido, por prioridad: (1) tratar cualquier signo piramidal como exclusor de AUT-002/SC-009/NMJ-003 (no solo `UMN_PATTERN`); (2) CTX-005: contradicción con dolor/temperatura contralateral a la paresia, e incontinencia sola no levanta el tope; (3) brazo aislado y brazo + piramidal: tope 0,55 con diferencial explícito (corteza, cápsula, médula cervical, plexo, raíz, motoneurona) y sin «sistema nervioso periférico» ni «cápsula» como titular; (4) empates: titular con ambos niveles, sin lado inventado, `most_likely = null`, estado `low_confidence`; (5) variantes de NMJ-003 combinadas; (6) SC-002 sin componente motor: 0,80; (7) `structure.atlas_id` de AUT-001 vacío; (8) BS-031: cruzado cara-cuerpo cuenta como acompañante.

### 6. Fuentes realmente abiertas

PMC12620256 (criterios de miastenia ocular); PubMed: PMID 31869134 (Wallenberg), 30844162 (Brown-Séquard), 31194358 (tracto corticoespinal), 22377877 (ACA y arteria de Heubner), 22045279 (monoparesia motora pura), 30033098 (debilidad aislada de brazo por ictus), 38399606 y 33623273 (*hand knob*), 42261056 (síndrome de miembro flácido), 41964125 (Hirayama), 30480945 (síndromes lacunares), 29763176 (Horner); StatPearls Locked-in (NBK559026). NCBI Bookshelf bloquea la automatización: StatPearls citado vía resumen de PubMed. Lo marcado ⚑ no tiene fuente abierta específica y debe validarlo un neurólogo humano. Reproducción: `/workspace/medbot-notes/batch-03/f3-verify/` (`verify.mjs`, `hyb2.mjs`, `fx.mjs`, `res-v091.json`).
