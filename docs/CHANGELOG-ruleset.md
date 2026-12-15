# Changelog del ruleset

Una entrada por PR que cambia `RULESET_VERSION` (ver `versioning.md`). Lote 03 = OK/incierto/incorrecto sobre 81 casos (variante conf).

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
