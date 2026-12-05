# 06 · Diseño de escalado del motor (borrador, sin código) — NeuroAlgo, fase 3
Estado: propuesta para VP/MedBot. Base: ruleset 0.6.0, motor 0.5.0, contrato exam 0.4.0 / localization 0.4.0.

## 1. Problema y decisión
Hoy hay 71 reglas `LOC-*` específicas escritas a mano (+35 `DRV-*`, 50 `LOC-CRS-*` gruesas). Cada cuadro nuevo = regla nueva; las combinaciones no se enumeran (las resuelve `multifocal.ts`). Hay familias ya generadas desde tablas (`data/roots.ts` → 1 regla por raíz; `data/muscles.ts`), pero el resto es artesanal.
**Decisión: familias paramétricas generadas desde tablas anatómicas** (plantilla × fila de tabla), con el mismo intérprete abductivo (`fit` + discriminadores + priors). **No** compilar un árbol de decisión.
Por qué: (1) el árbol pierde trazabilidad (la rama no cita los hallazgos ni «por qué no X», que hoy da `trace.ts`) y no es revisable por MedBot; (2) con hallazgos omitidos («no explorado» = 0) un árbol necesita ramas «desconocido» en cada nodo y explota con las combinaciones; (3) el puntaje abductivo ya degrada con gracia (coarse, undetermined, abstención calibrada); (4) las tablas son datos: MedBot revisa filas anatómicas, no código.

## 2. Familias (plantilla + tabla; cada fila = 1 unidad de revisión)
| Familia | Eje de la tabla | Estado actual |
|---|---|---|
| RAD raíz | raíz × (miotomas, ROT, dermatoma, solape nervio) | ya generada (`roots.ts`) |
| PN nervio | nervio × (músculos, territorio cutáneo, punto de salida de ramas) | manual (11 `LOC-PN`) → tabla |
| PLX plexo | tronco/cordón/rama terminal × músculos × territorios | 2 reglas → tabla |
| SC médula | nivel × haz (CST, columna posterior, ESpT, asta) × lado → síndromes (Brown-Séquard, central, anterior, cono/cola) | 7 → tabla nivel×haz |
| BS tronco | nivel (mesenc/pontino/bulbar) × corte (medial/lateral) × núcleo/haz con cruce | 6 → tabla |
| CN/Vis | par × (núcleo, trayecto, signos, lado) | 5 + 50 CRS |
| CTX/SUB/CRB | lóbulo/red/cápsula/tálamo/cerebelo × signos × lado de dominancia | 5 + 5 + cognición |
| VASC | territorio (ACA/ACM/ACP/AICA/PICA/penetrantes…) → estructuras → signos | atributo `territory` de cada hipótesis → tabla propia |
| MN/NMJ/MUS | patrones difusos (distal/proximal, ROT, fatiga, bulbar) | pocas, a mano |
Fila de tabla = `{id, nivel, structure.atlas_id, relación de lado (ipsi/contra/cruzada), signos:[{g, rol: núcleo|apoyo|discriminador, peso}], prior, territorio, fuente, validation}`. El generador emite `LOC-<FAM>-<fila>` con la misma forma `LocRule` actual (sin cambiar `engine.ts`); `RULES.md` y `medbot-batch-NN.md` se siguen generando de las tablas (`test/gen-*`). Los CRS gruesos pasan a derivarse de las mismas filas (nivel ancestro común).

## 3. Combinaciones y multifocalidad
Sin productos cartesianos: se evalúa cada fila por separado y `multifocal.ts` (≤3 lesiones, penaliza parsimonia, cada miembro explica ≥1 hallazgo propio) cubre las combinaciones por *set-cover* sobre las hipótesis disparadas. Escala lineal en filas, no exponencial. Añadir: (a) patrones compuestos conocidos como filas propias (p. ej. Brown-Séquard = SC×haz ipsi+contra) antes del multifocal; (b) límite de candidatos por familia (top-k) para acotar el coste.

## 4. Trazabilidad y revisión MedBot
Cada conclusión sigue citando regla + punteros JSON. Revisión por **lotes de filas** (tabla Markdown generada, como `medbot-batch-02.md`); estado `validation` por fila; cambio de fila → bump `ruleset_version`. Un cambio de plantilla (poco frecuente) exige re-revisar una fila muestra por familia, no todas.

## 5. Tests
- Dorados (42 fixtures + cognición): top-1 y margen (≥0,5 y ≥2×) por cuadro; **uno por fila nueva** (generado de la tabla: exam mínimo = signos núcleo; esperado = esa fila en top-1).
- Combinatorio 1 y 2 signos (`battery.ts`): ninguno vacío; coarse nunca > 0,5. Añadir pares **fila×fila** (2 lesiones sintéticas) → esperar `multifocal` o ambas en top-4.
- Propiedades: simetría L/R (espejo), `default` no puntúa, monotonía (añadir signo núcleo no baja la fila), IDs de atlas ∈ registro, cobertura de `scripts/coverage-audit.ts`.
- Calibración (`test/calibrate.ts`) se re-ajusta al crecer las familias.

## 6. «Evidencia adicional»: qué existe y qué falta
Existe: `nextExams()` (`next.ts`, exportado, **no está en el contrato ni en `localize()`**): simula cada hallazgo no explorado re-ejecutando el motor y ordena por ganancia de especificidad (~200 ms, ≤3 sugerencias; devuelve punteros y resultado esperado). `suggested_exams` (output) solo lleva `suggest` por plantilla (campo fijo, texto libre) y `EXAMINE_SECTION` (cero anormales).
Propuesta: `localize()` añade `suggested_exams[]` con `code:"DISCRIMINATE"` cuando (a) margen top1/top2 < 2× (criterio de los dorados), o (b) solo hay reglas gruesas, o (c) `undetermined`. Cálculo **analítico** desde las propias reglas (no re-simulación, que escala mal con más reglas): para el par (hᵢ,hⱼ) de las top-3 y cada hoja `g` no explorada, `gain(g)=|pᵢ(g)−pⱼ(g)|` con pesos de discriminadores `RNK-DISC-001`, `explains`/`contradicts` y filas de `suggest`; se ordena por ganancia esperada y se desempata por esfuerzo clínico (campo `effort` por hoja en `data/leaves.ts`). `nextExams` queda como verificación del top-k (mismo resultado esperado «si normal / si anormal»).
Cada sugerencia: `template_id` (plantilla de exploración i18n, p. ej. `EXAM.REFLEX`, `EXAM.MUSCLE`, `EXAM.SENSORY_AREA`), `params` (`{reflex:"achilles", side:"L"}`), `pointer` (JSON Pointer de campo/sección a añadir), `discriminates:[hypId,hypId]`, `expected_gain`, `if_normal`/`if_abnormal` (hipótesis que pasaría a top-1). La UI mapea pointer→sección con su catálogo (`sectionForPointer`); el texto sale de `template_id`+`params` (sin texto libre).

## 7. Impacto en el contrato (solo aditivo → localization 0.4.1)
`suggested_exams[].code` += `DISCRIMINATE`; nuevos campos opcionales `template_id`, `params`, `discriminates`, `expected_gain`, `if_normal`, `if_abnormal`; `structure.short_label` (ver NeuroUI-b). Exam schema sin cambios (la evidencia nueva entra por los campos existentes; el médico la añade y se relocaliza).

## 8. Hitos (propuesta)
1) Extraer tablas PN/SC/BS a datos + generador, mismo output (tests dorados idénticos). 2) `DISCRIMINATE` analítico + contrato 0.4.1 + tests. 3) Nuevas filas por familia en lotes MedBot. Riesgo: pesos de discriminadores aún `pending` ⚑ → la ganancia es orientativa, no probabilística.
