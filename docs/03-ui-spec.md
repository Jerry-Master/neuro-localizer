# 03 — UI Spec (NeuroUI) · v0.2 · Fase 0

Estado: mapeo de formulario alineado al contrato de input `exam` **v0.1.0** (`docs/01-data-contract.md`, `$id`: `https://neuroloc.app/schemas/exam/0.1.0`). Incorpora la revisión MedBot de `docs/medical-review.md` (abreviaturas v0.2 y comentarios a §5–§7).
Abreviaturas: `docs/abbreviations-draft.json` v0.2 (MedBot); solo se han actualizado los campos `target` al contrato 0.1.0.
Pendiente: validación clínica final; ampliación de algunos enums (discrepancias §9–§10); IDs `TBD:` de Neuro3D.

## 1. Principios
- Solo examen neurológico (historial ignorado). Salida = JSON `exam` 0.1.0 → NeuroAlgo.
- **El formulario determinista (Vía 3) es la única fuente de verdad enviada.** Voz y foto solo *pre-rellenan* el formulario.
- **Regla obligatoria:** vías 1 y 2 SIEMPRE terminan en el formulario con lo interpretado resaltado para confirmar/corregir. No existe envío directo desde voz/foto.
- **Omitido ≠ normal.** Campo ausente en el JSON = no explorado. No se envían `null` ni `not_tested`. "Normal" es siempre un valor explícito (`"5"`, `"2+"`, `"normal"`, `"absent"`, `"intact"`, `"flexor"`, `"none"`…).
- Nunca inferir en silencio. Lo ambiguo = "a revisar". Lo no mencionado se deja omitido.
- Responsive: móvil primero (una columna, acordeones por sistema), tablet/desktop en dos paneles.
- Lateralidad en UI: D/I. En JSON: `L`/`R` = lado corporal del hallazgo. Campos de dirección (`gaze_deviation`, `uvula_deviation`, `XII.deviation`, `lateropulsion`) = hacia dónde se desvía (`none|L|R`).

## 2. Flujo global
```
[Inicio] ─┬─ Voz ───► Grabar ► Transcripción editable ► Extracción ─┐
          ├─ Foto ──► Captura ► OCR + diccionario ► Revisión texto ─┤
          └─ Manual ────────────────────────────────────────────────┤
                                                                    ▼
                        [FORMULARIO DETERMINISTA] (pre-rellenado, resaltado)
                                                                    ▼
                        [CONFIRMACIÓN] resumen + pendientes ► Enviar
                                                                    ▼
                  NeuroAlgo ► resultado ► [Resultado + visor Neuro3D]
```
Se pueden combinar vías (p. ej. foto + voz): los hallazgos se fusionan; si hay conflicto en un mismo ítem se muestra ambos valores y se exige elegir.

## 3. Vía 1 — Voz → hallazgos estructurados
1. Permiso de micrófono; selector de idioma ES/EN (auto-detección opcional). STT: Web Speech API detrás de interfaz intercambiable (decisión VP).
2. Grabar/pausar. Transcripción en vivo editable.
3. Extracción determinista (diccionario + reglas, sin LLM): frases → ítems del formulario. Cada hallazgo guarda origen `voice`, fragmento de texto y `confidence`. Tras confirmar, se serializa en `meta.provenance` con puntero JSON (`"/motor/groups/elbow_flexion/R": "voice"`).
4. Pasar a **Formulario pre-rellenado** (§5): ítems de origen voz con chip 🎤; confianza baja/ambiguo = ámbar y vacío hasta decidir.
Ej.: "fuerza 4 sobre 5 en bíceps derecho, ROT exaltados a la izquierda, Babinski izquierdo extensor" → `motor.groups.elbow_flexion.R="4"`; ROT I = **a revisar** (¿qué reflejo? ¿3+ o 4+? "exaltados" no se auto-resuelve); `reflexes.plantar.L="extensor"`.

Wireframe (móvil):
```
┌───────────────────────┐
│ ← Voz        ES ▾     │
│ ● 00:42  [⏸] [■]      │
│ ┌───────────────────┐ │
│ │ "fuerza 4/5 en    │ │
│ │ bíceps derecho…"  │ │  ← editable
│ └───────────────────┘ │
│ Detectado (3):        │
│  ✓ Flex.codo D MRC 4  │
│  ? ROT exaltados I    │  ← elegir 3+ u 4+ y cuáles
│  ✓ Plantar I extensor │
│ [Revisar en formulario]│
└───────────────────────┘
```

## 4. Vía 2 — Foto → OCR + diccionario
1. Capturar (cámara) o subir imagen/PDF; recorte y rotación. (Privacidad: de momento no es prioridad de producto; se mantiene un aviso breve.)
2. OCR: Tesseract.js en el navegador (interfaz intercambiable). Manuscrito → baja confianza.
3. Normalización: ver `docs/medical-review.md` §B (minúsculas, sin acentos, sin puntos internos, x3/×3 iguales, D→T en niveles). Expandir abreviaturas (§7), escalas (`4/5`, `++`, `2+`), símbolos (`↑ ↓ ↔`, `+/-`, `D/I`, `R/L`).
4. **Pantalla de revisión de texto**: imagen a la izquierda/arriba, texto OCR editable, abreviaturas expandidas subrayadas (tap = expansión y alternativas). Ambiguas y desconocidas listadas aparte (sin preselección).
5. Pasar a **Formulario pre-rellenado** con chip 📷 y recorte de la imagen origen junto al ítem. Provenance: `"ocr"`.

Wireframe:
```
┌───────────────────────┐
│ ← Foto informe        │
│ [imagen + zonas OCR]  │
│ ─────────────────────│
│ Texto interpretado:   │
│ "O&A x3 → alerta,     │
│  orientado x3"        │
│ "PICNR" → pupilas     │
│  isocóricas, RFM vivo │
│ ⚠ "RCP" (nivel B):    │
│    alternativas, sin  │
│    preselección       │
│ ⚠ "MSD 4-/5" MRC 4-   │
│    (grupo a elegir)   │
│ [Revisar en formulario]│
└───────────────────────┘
```

## 5. Vía 3 — Formulario determinista
Secciones en acordeón (móvil) o pestañas laterales (desktop). Cada ítem: valor | **Omitido** (por defecto, no se serializa) | origen (🎤📷✍ → `voice`/`ocr`/`form`) | estado (sin confirmar / confirmado).
Atajos: "Normal en todo el sistema" **expande valores explícitos** por ítem visible (p. ej. MRC `"5"`, ROT `"2+"`, plantar `"flexor"`, tono `"normal"`) y los deja **sin confirmar**. **"Todo 5"** solo sobre los grupos visibles, también sin confirmar. **No hay "Copiar D→I"** (la asimetría es el dato de localización).

### 5.1 Estado mental
- Consciencia: `alert|drowsy|stupor|coma`. Glasgow opcional (entero 3–15; si se dictan E/V/M, validar y sumar; no hay campo de componentes en 0.1.0).
- Orientación: persona / lugar / tiempo, cada una `oriented|disoriented` (no hay esfera "situación"/x4 en el contrato).
- Atención: `intact|impaired`.
- Lenguaje (separado de la disartria): fluencia `fluent|nonfluent|mute`; comprensión, repetición, denominación, lectura, escritura (`intact|impaired`); tipo de afasia `none|broca|wernicke|global|conduction|transcortical_motor|transcortical_sensory|mixed_transcortical|anomic|unclassified`.
- Disartria: `absent|present` (habla, no lenguaje).
- Neglect: `side=none|L|R` (hemiespacio ignorado) + modalidades `visual|tactile|motor|auditory`.
- Signos corticales opcionales: anosognosia, apraxia, Gerstmann; estereognosia y agrafestesia por lado (`absent|present`).

### 5.2 Pares craneales (hallazgos específicos, no "normal/alterado" genérico)
- **I**: olfato por lado `normal|reduced|absent`.
- **II**: agudeza `normal|reduced|light_perception|no_light_perception`; **campos** = patrón (`full`, `homonymous_hemianopia`, cuadrantanopsia homónima sup/inf, `bitemporal_hemianopia`, `monocular_loss`, `central_scotoma`, `altitudinal`, `constricted`) + **lado = hemicampo** `L|R|bilateral` (HH derecha = hemicampo derecho de ambos ojos, no "ojo derecho") + respeto macular sí/no; **RAPD** `none|L|R` (en UI: "defecto pupilar aferente relativo"; si aparece "DPAR/DAPR" sin confirmar por MedBot → literal en "a revisar"); fondo de ojo `normal|papilledema|optic_atrophy|other`.
- **Pupilas** (subgrupo propio; aferencia II + eferencia III): tamaño `normal|miotic|mydriatic` y RFM `brisk|sluggish|nonreactive`, por lado. El contrato no tiene mm, forma, anisocoria, consensual ni acomodación (discrepancia §10).
- **Párpados**: ptosis `none|partial|complete` por lado.
- **III/IV/VI (`eom`)**: paresia III y VI `none|partial|complete`; IV `absent|present`; INO por ojo (lado = ojo con déficit de aducción); parálisis de mirada horizontal `none|L|R|bilateral`; desviación de mirada `none|L|R` (dirección); mirada vertical `none|upgaze|downgaze|both`; skew y diplopía `absent|present`; nistagmo (`present` + tipo + fase rápida).
- **V**: sensibilidad **por lado** en `pain_temp` y `light_touch` (`normal|hypo|anesthesia|hyper`). El contrato **no desglosa V1–V3** (MedBot lo pide; la UI puede anotar la rama en el texto de revisión, pero no hay campo 0.1.0). Reflejo corneal `normal|reduced|absent`; masticación `normal|weak`. Reflejo mandibular: ver Reflejos (`jaw_jerk`).
- **VII**: debilidad por lado `none|lower_face|whole_face` (patrón central vs periférico). MedBot prefiere frente / cierre ocular / comisura como hallazgos; 0.1.0 no los tiene.
- **VIII**: audición `normal|reduced|absent`; Weber `midline|lateralizes_L|lateralizes_R`; Rinne `positive|negative`.
- **IX–X**: paladar `normal|weak`; **desviación de úvula (dirección observada)** `none|L|R`; nauseoso `normal|reduced|absent`; disfagia, disfonía.
- **XI**: ECM y trapecio en MRC 0.1.0 (mismo enum que motor), por lado.
- **XII**: desviación de lengua (dirección) `none|L|R`; atrofia por lado; fasciculaciones.

### 5.3 Motor
Selector MRC segmentado. En el formulario se admiten, según MedBot, `0,1,2,2+,3-,3,3+,4-,4,4+,5-,5` (se guarda `raw`/`base`/`sub` en la UI). **El contrato 0.1.0 solo acepta** `"0"|"1"|"2"|"3"|"4-"|"4"|"4+"|"5"`. `4-`/`4`/`4+` se envían tal cual; **`5-` y `3+` (y `3-`,`2+`) no se coercean** — quedan pendientes de ampliación del enum (discrepancia §10).
23 grupos cerrados (IDs del contrato; etiqueta ES en la UI):

| ID | Etiqueta UI |
|---|---|
| `neck_flexion` / `neck_extension` | Flexión / extensión cervical |
| `shoulder_abduction` | Abducción de hombro (deltoides) |
| `shoulder_external_rotation` | Rotación externa (infraespinoso) |
| `elbow_flexion` / `elbow_extension` | Flexión codo (bíceps) / extensión (tríceps) |
| `wrist_extension` / `wrist_flexion` | Extensión / flexión de muñeca |
| `finger_extension` / `finger_flexion` / `finger_abduction` | Extensión / flexión / abducción de dedos |
| `thumb_abduction` | Abducción palmar del pulgar (APB) |
| `hip_flexion` / `hip_extension` / `hip_abduction` / `hip_adduction` | Flexión, extensión, abducción, aducción de cadera |
| `knee_extension` / `knee_flexion` | Extensión (cuádriceps) / flexión (isquiotibiales) |
| `ankle_dorsiflexion` / `ankle_plantarflexion` / `ankle_inversion` / `ankle_eversion` | Dorsiflexión, plantiflexión, inversión, eversión |
| `hallux_extension` | Extensión del hallux (EHL) |

Faltan respecto a MedBot (no están en 0.1.0; no se inventan IDs): aducción de hombro, serrato anterior, pronación/supinación, extensión del pulgar (EPL), desglose de flexión de dedos mediano vs cubital (FDP 4–5), FPL, supraespinoso como grupo propio. Se anotan a NeuroAlgo.
- Tono por hemicuerpo proximal: `upper_limb` / `lower_limb` × lado, `normal|reduced|spastic|rigid`. Sin Ashworth en 0.1.0 (opcional MedBot: no enviar).
- Atrofia y fasciculaciones: mismos 23 IDs, `absent|present` por lado.
- Maniobras de mantenimiento (Barré/Mingazzini; no usar "claudicación"): `pronator_drift` `absent|present` por lado.

Wireframe motor (móvil):
```
┌───────────────────────┐
│ 3 Motor     ▸ 12/46   │
│ Flex.codo      D   I  │
│ MRC         [4]  [5]  │  0 1 2 3 4- 4 4+ 5
│ 🎤                    │  (5- / 3+ en UI,
│ Ext.codo       D   I  │   no enviables aún)
│ MRC         [–]  [–]  │  – = omitido
│ [Todo 5 visibles*]    │  *sin confirmar
└───────────────────────┘
```

### 5.4 Reflejos
ROT (**separados del plantar y del clonus**), strings `"0"|"1+"|"2+"|"3+"|"4+"` (no enteros). 4+ no activa solo el clonus: se pregunta el ítem `ankle_clonus`.
Parseo de cruces (MedBot §C.2): `+` → preguntar (no auto); `++` → proponer `2+` a confirmar; `+++` → `3+`; `++++` → `4+` y preguntar clonus; "vivos" → `3+`; **"exaltados"/hiperreflexia → el médico elige 3+ o 4+** (4+ solo con clonus). Rangos (`++/+++`, `↑`) → pedir.

| ID | Ruta | Etiqueta |
|---|---|---|
| `biceps` | `reflexes.deep_tendon.biceps.{L,R}` | Bicipital |
| `brachioradialis` | idem | Estilorradial |
| `triceps` | idem | Tricipital |
| `finger_flexor` | idem | Flexores de dedos |
| `patellar` | idem | Rotuliano |
| `medial_hamstring` | idem | Isquiotibial medial |
| `achilles` | idem | Aquíleo |
| `jaw_jerk` | `reflexes.jaw_jerk` (línea media) | Mandibular |
| — | `reflexes.plantar.{L,R}` | Cutáneo-plantar: `flexor\|extensor\|mute\|equivocal` |
| — | `reflexes.hoffmann.{L,R}` | Hoffmann: `absent\|present` |
| — | `reflexes.ankle_clonus.{L,R}` | Clonus: `absent\|unsustained\|sustained` |
| `abdominal_upper` / `abdominal_lower` | `reflexes.superficial.<id>.{L,R}` | Cutáneo-abdominales: `present\|reduced\|absent` |
| `cremasteric` / `anal` | idem | Cremastérico / anal |

Plantar: flexor = normal; extensor = Babinski +; `mute` = sin respuesta; `equivocal` = dudoso/±. "No obtenible" → omitir el campo. "Babinski −" = no extensor (flexor o mute, inferido) → pedir confirmación.
No están en 0.1.0 (no se envían): Chaddock/Oppenheim/Gordon/Schaeffer/Rossolimo, reflejos de liberación frontal, aductor/tibial posterior, nº de sacudidas del clonus, flag `reinforced`.

### 5.5 Sensibilidad
Selector **modalidad × región × lado**. Modalidades: `pain_temp`, `light_touch`, `vibration`, `proprioception`. Valor de región: `normal|hypo|anesthesia|hyper`.
- Mapa clicable + lista de **dermatomas C2–S5** (hay C8; **no hay C1**) y **12 territorios nerviosos** (conmutables con el mapa de dermatomas): `n.axillary`, `n.musculocutaneous`, `n.radial_superficial`, `n.median`, `n.ulnar`, `n.lateral_femoral_cutaneous`, `n.femoral_saphenous`, `n.obturator`, `n.superficial_peroneal`, `n.deep_peroneal`, `n.sural`, `n.tibial_plantar`. Cara = `cranial_nerves.V.sensation`, no `sensory.regions`.
- Resumen `sensory.overall.<mod> = normal|abnormal`. "Sensibilidad normal en todo el cuerpo" → `overall.<mod>="normal"` (válido como explorada y normal).
- Patrones: `hemibody`, `stocking`, `stocking_glove`, `saddle`, `suspended` (`side`, `modalities[]`, `value`, `includes_face?`, `upper_bound?`, `from?`, `to?`). No hay patrón "cruzado" (cara ipsi + cuerpo contra) en 0.1.0.
- **Nivel sensitivo**: la UI lo **muestra** (propuesta de solo lectura, si se deriva en cliente) y **permite anotarlo** si el médico lo dicta (`sensory.level.<mod>.{L,R}` = segmento `C1–C8|T1–T12|L1–L5|S1–S5`). **Lo calcula/recalcula NeuroAlgo.** No se fija en la UI la convención "último normal" vs "primer alterado" (variable; no hay campo `convention`).

### 5.6 Coordinación
Por lado: `finger_nose` (`normal|dysmetria|intention_tremor|limited_by_weakness`); `heel_shin` (`normal|ataxic|limited_by_weakness`); `rapid_alternating` (`normal|dysdiadochokinesia|limited_by_weakness`); `truncal_ataxia` (`absent|present`).
**Romberg no se muestra en esta sección** (no es prueba cerebelosa ni lateralizable por miembro; MedBot). El control vive en Marcha/equilibrio y se serializa a `coordination.romberg` (único campo 0.1.0; enum `negative|positive|unable_to_stand`). El contrato no tiene "cae hacia D/I" ni "con ojos abiertos".

### 5.7 Marcha y equilibrio
Patrón: `normal|hemiparetic|spastic_paraparetic|cerebellar_ataxic|sensory_ataxic|parkinsonian|steppage|waddling|antalgic|unable|other`. (Vestibular y apráxica/frontal no están: usar `other` y no inventar enum.)
Tándem `normal|impaired|unable`; talones y puntillas por lado (`normal|impaired|unable`); lateropulsión `none|L|R`.
Romberg: ver §5.6 (control aquí, campo `coordination.romberg`).

### 5.8 Fatigabilidad
`fatigability.{ptosis.{L,R}, diplopia, bulbar, limb}` = `absent|present`. Sección ausente en el spec v0; el contrato sí la tiene.

### 5.9 Meníngeos
`nuchal_rigidity`, `kernig`, `brudzinski`: `absent|present` (no booleanos). "Cuello rígido" subjetivo ≠ rigidez nucal objetiva (no hay campo aparte).

Wireframe desktop:
```
┌────────┬───────────────────────────┬──────────────┐
│Secciones│ Formulario (sección act.) │ Resumen vivo │
│ ✓Mental │ …                         │ omitidos /   │
│ ●P.Cran │                           │ pendientes:3 │
│ …       │                           │ origen 🎤📷✍ │
│         │                           │ [Confirmar]  │
└────────┴───────────────────────────┴──────────────┘
```

## 6. Confirmación obligatoria y envío
Única vía de salida hacia NeuroAlgo. El payload cumple `exam` 0.1.0:
1. Lista de **hallazgos agrupada por sistema**, con origen, valor interpretado, texto original y puntero. Ítems de vías 1/2 **sin confirmar** (y los expandidos por "Todo 5" / "Normal en todo el sistema") bloquean Enviar hasta confirmar/corregir, o "confirmar todos" tras recorrer la lista completa.
2. Pendientes que bloquean: abreviaturas sin resolver, valores fuera del enum enviable (p. ej. MRC `5-`/`3+` hasta que exista en el contrato), conflictos de fusión, "exaltados" sin elegir 3+/4+, `+` simple de ROT, Babinski sin lado.
3. Avisos **no bloqueantes**: p. ej. MRC 0 con reflejo vivo (plausible en MNS, no es contradicción). Sí avisar (sin bloquear salvo contradicción dura): clonus sostenido con ROT 0–1+ en el mismo sitio.
4. Resumen de lo **omitido** (no explorado).
5. [Enviar a NeuroAlgo] solo si `meta.confirmed_by_user` puede ser `true`. El JSON no incluye imagen ni audio ni claves vacías/`null`. Se generan `schema_version: "0.1.0"`, `meta.exam_id`, `meta.created_at`, `meta.locale` (`es`|`en` de la UI), `meta.ui_version`, `meta.input_methods` (`voice`|`ocr`|`form`) y `meta.provenance` (puntero → método) en los ítems que lo tengan.

Wireframe:
```
┌───────────────────────┐
│ Confirmar examen      │
│ Motor                 │
│  Flex.codo D MRC 4 📷✓│
│  "4/5 bíc. D"   [✎]   │
│ Reflejos              │
│  ROT I exaltados 🎤   │
│   [3+] [4+]           │  ← bloquea
│ Omitido: marcha…      │
│ ⚠ 1 pendiente         │
│ [Enviar] (deshabil.)  │
└───────────────────────┘
```

## 7. Diccionario de abreviaturas
Ver `docs/abbreviations-draft.json` v0.2 (MedBot) y reglas en `docs/medical-review.md` §A–§C. Destinos (`target`) alineados a exam 0.1.0.
- **Nivel A** (cambia localización o lateralidad: p. ej. MII, HH, RC, NL, NAD, SFN, HMP): **nunca auto-resolver**; chip ámbar con alternativas, **sin destacar ni preseleccionar ninguna**.
- **Nivel B** (p. ej. RCP, PC, PPCC, RN, CVC, GCS/ECG, MOI/MOE, BM, FM): la regla de contexto **solo ordena** las alternativas; **tampoco preselecciona**. La confirmación de §6 aplica igual.
- Si no hay cues: conservar el texto literal en "a revisar".
- **`NOE`**: no estaba en nuestro v0.1 ni en este spec (no salió de NeuroUI). MedBot no la reconoce como sigla neurológica estándar y no la incluyó. Si aparece en una nota, se deja **literal en "a revisar"** (sin entrada en el diccionario). Igual `DPAR/DAPR` y `OIN` (uso no confirmado por MedBot).

## 8. Resultado e integración Neuro3D
Tras el envío: (a) localizaciones, tipo, razonamiento (`reasoning_chain[].text` en `meta.locale`); (b) visor Neuro3D.
Integración (según `docs/02-atlas-ids.md` y output `localization` 0.1.0): la UI pasa el objeto `highlight` **tal cual** a `setHighlights(payload)` (`schema: "neuroloc.highlight/0.1"`). También `clearHighlights()`, `setLayers`, `focus(atlas_id)`. Eventos: `ready{registry_version}`, `regionSelected{atlas_id}` → resaltar el paso de razonamiento / hipótesis; `regionFallback{requested,used}`; `error`. Móvil: visor arriba, razonamiento en bottom-sheet; desktop: visor a la izquierda.
```
┌──────────┬────────────┐
│ Visor 3D │ Lesión h1  │
│ (atlas)  │ … atlas_id │
│          │ Razonam.:  │
│          │ S1…        │
└──────────┴────────────┘
```

## 9. Mapeo formulario → exam v0.1.0 (definitivo)
Contrato: `docs/01-data-contract.md`, `schema_version: "0.1.0"`. Dueño: NeuroAlgo. Rutas = JSON Pointer sobre el input (p. ej. `/motor/groups/elbow_flexion/R`).
Reglas de serialización:
- Solo se envían claves con valor. Omitido = no explorado.
- Lados: objetos `{ "L": …, "R": … }` (min. 1 clave). UI muestra D/I.
- `additionalProperties: false` en todos los bloques: no se envían campos inventados (Ashworth, NIHSS, V1–V3, consensual, signos piramidales extra, `convention` del nivel, etc.).
- Exámenes parciales válidos (`schema_version` + `meta` obligatorios).

### 9.1 `meta` (obligatorio)
| Campo | Tipo / enum | Notas de UI |
|---|---|---|
| `exam_id` | string ≥1 (requerido) | Lo genera la UI |
| `confirmed_by_user` | const `true` (requerido) | Nunca se envía un examen sin confirmar |
| `created_at` | date-time | Opcional |
| `locale` | `es`\|`en` | Idioma de la UI; el motor redacta el razonamiento en este locale |
| `ui_version` | string | Opcional |
| `input_methods` | array único de `voice`\|`ocr`\|`form` | ✍ = `form` (no `manual`) |
| `provenance` | objeto puntero → `voice`\|`ocr`\|`form` | Opcional; una entrada por hallazgo con origen |

### 9.2 Estado mental — `mental_status`
| UI | Ruta | Enum |
|---|---|---|
| Consciencia | `/mental_status/consciousness` | `alert\|drowsy\|stupor\|coma` |
| Glasgow | `/mental_status/gcs` | entero 3–15 |
| Orientación | `/mental_status/orientation/{person,place,time}` | `oriented\|disoriented` |
| Atención | `/mental_status/attention` | `intact\|impaired` |
| Lenguaje | `/mental_status/language/{fluency,comprehension,repetition,naming,reading,writing,aphasia_type}` | ver §5.1 |
| Disartria | `/mental_status/dysarthria` | `absent\|present` |
| Neglect | `/mental_status/neglect` | `side` requerido si el objeto existe; `modalities[]` |
| Corticales | `/mental_status/cortical_signs/*` | `absent\|present`; astereognosis/agraphesthesia son `{L,R}` |

### 9.3 Pares craneales — `cranial_nerves`
| UI | Ruta | Enum / notas |
|---|---|---|
| I olfato | `/cranial_nerves/I/smell/{L,R}` | `normal\|reduced\|absent` |
| II agudeza | `/cranial_nerves/II/acuity/{L,R}` | `normal\|reduced\|light_perception\|no_light_perception` |
| II campos | `/cranial_nerves/II/visual_fields` | `pattern` requerido; `side` = hemicampo `L\|R\|bilateral`; `macular_sparing` bool |
| RAPD | `/cranial_nerves/II/rapd` | `none\|L\|R` (no es objeto L/R) |
| Fondo | `/cranial_nerves/II/fundus/{L,R}` | `normal\|papilledema\|optic_atrophy\|other` |
| Pupilas | `/cranial_nerves/pupils/{size,light_reaction}/{L,R}` | size `normal\|miotic\|mydriatic`; RFM `brisk\|sluggish\|nonreactive` |
| Ptosis | `/cranial_nerves/eyelids/ptosis/{L,R}` | `none\|partial\|complete` |
| III/IV/VI | `/cranial_nerves/eom/*` | `cn3_palsy`/`cn6_palsy` `none\|partial\|complete`; `cn4_palsy`/`ino`/`diplopia`/`skew_deviation` presencia; miradas y nistagmo ver esquema |
| V sens. | `/cranial_nerves/V/sensation/{pain_temp,light_touch}/{L,R}` | `normal\|hypo\|anesthesia\|hyper` (sin V1–V3) |
| V corneal / motor | `/cranial_nerves/V/{corneal_reflex,jaw_motor}/{L,R}` | `normal\|reduced\|absent` / `normal\|weak` |
| VII | `/cranial_nerves/VII/weakness/{L,R}` | `none\|lower_face\|whole_face` |
| VIII | `/cranial_nerves/VIII/{hearing,weber,rinne}` | hearing `grade3`; weber/rinne ver §5.2 |
| IX–X | `/cranial_nerves/IX_X/{palate_elevation,uvula_deviation,gag,dysphagia,dysphonia}` | desviación = dirección |
| XI | `/cranial_nerves/XI/{scm,trapezius}/{L,R}` | MRC string 0.1.0 |
| XII | `/cranial_nerves/XII/{deviation,atrophy,fasciculations}` | deviation = dirección |

### 9.4 Motor — `motor`
| UI | Ruta | Enum |
|---|---|---|
| Fuerza | `/motor/groups/<muscleGroupId>/{L,R}` | `"0"\|"1"\|"2"\|"3"\|"4-"\|"4"\|"4+"\|"5"` (23 IDs, §5.3) |
| Tono | `/motor/tone/{upper_limb,lower_limb}/{L,R}` | `normal\|reduced\|spastic\|rigid` |
| Atrofia | `/motor/atrophy/<muscleGroupId>/{L,R}` | `absent\|present` |
| Fasciculaciones | `/motor/fasciculations/<muscleGroupId>/{L,R}` | `absent\|present` |
| Drift pronador | `/motor/pronator_drift/{L,R}` | `absent\|present` |

### 9.5 Reflejos — `reflexes`
IDs ROT: `biceps`, `brachioradialis`, `triceps`, `finger_flexor`, `patellar`, `medial_hamstring`, `achilles`.
| UI | Ruta | Enum |
|---|---|---|
| ROT | `/reflexes/deep_tendon/<dtrId>/{L,R}` | `"0"\|"1+"\|"2+"\|"3+"\|"4+"` |
| Mandibular | `/reflexes/jaw_jerk` | idem (sin lado) |
| Plantar | `/reflexes/plantar/{L,R}` | `flexor\|extensor\|mute\|equivocal` |
| Hoffmann | `/reflexes/hoffmann/{L,R}` | `absent\|present` |
| Clonus tobillo | `/reflexes/ankle_clonus/{L,R}` | `absent\|unsustained\|sustained` |
| Superficiales | `/reflexes/superficial/<superficialId>/{L,R}` | `present\|reduced\|absent` |

### 9.6 Sensibilidad — `sensory`
| UI | Ruta | Enum / notas |
|---|---|---|
| Resumen | `/sensory/overall/<modality>` | `normal\|abnormal` |
| Región | `/sensory/regions/<modality>/<regionId>/{L,R}` | `normal\|hypo\|anesthesia\|hyper`; `regionId` = dermatoma `C2–C8\|T1–T12\|L1–L5\|S1–S5` o `n.*` §5.5 |
| Patrón | `/sensory/patterns/<pattern>` | `hemibody\|stocking\|stocking_glove\|saddle\|suspended`; requiere `side`, `modalities`, `value` |
| Nivel (anotación clínica) | `/sensory/level/<modality>/{L,R}` | segmento; el motor lo recalcula. Se envía solo si el médico lo anota o confirma una propuesta |

### 9.7 Coordinación, marcha, fatigabilidad, meníngeos
| UI | Ruta | Enum |
|---|---|---|
| Dedo-nariz | `/coordination/finger_nose/{L,R}` | `normal\|dysmetria\|intention_tremor\|limited_by_weakness` |
| Talón-espinilla | `/coordination/heel_shin/{L,R}` | `normal\|ataxic\|limited_by_weakness` |
| Alternancia rápida | `/coordination/rapid_alternating/{L,R}` | `normal\|dysdiadochokinesia\|limited_by_weakness` |
| Ataxia de tronco | `/coordination/truncal_ataxia` | `absent\|present` |
| Romberg (control en Marcha) | `/coordination/romberg` | `negative\|positive\|unable_to_stand` |
| Patrón de marcha | `/gait/pattern` | ver §5.7 |
| Tándem / talones / puntillas / lateropulsión | `/gait/{tandem,heel_walk,toe_walk,lateropulsion}` | heel/toe son `{L,R}` |
| Fatigabilidad | `/fatigability/{ptosis,diplopia,bulbar,limb}` | `absent\|present`; ptosis es `{L,R}` |
| Meníngeos | `/meningeal/{nuchal_rigidity,kernig,brudzinski}` | `absent\|present` |

## 10. Blockers, discrepancias y pendientes
1. **NeuroAlgo (contrato 0.1.0 vs MedBot / UI)** — ver también la respuesta a Preguntas 8–9:
   - MRC: faltan `5-`, `3+`, `3-`, `2+`. La UI los captura (`raw`/`base`/`sub`) y **no los envía ni los redondea**.
   - Grupos musculares aún no cubiertos (MedBot, y en línea con la P1 del 01): aducción de hombro, serrato anterior, EPL, FDP desglosado mediano/cubital, FPL, supraespinoso, (opc.) pronosupinación.
   - V1–V3, reflejo consensual, mm/anisocoria pupilar, componentes de VII, dirección de caída del Romberg / ojos abiertos, patrón sensitivo cruzado, `convention` del nivel, Ashworth, NIHSS, signos piramidales extra, nº de sacudidas del clonus, `reinforced` en ROT, marcha vestibular/apráxica, esfera de orientación x4.
   - Romberg está solo en `coordination.romberg`; la UI lo muestra en Marcha/equilibrio y lo mapea ahí.
2. **MedBot:** validación clínica final de tablas de raíces/nervios del 01; uso real de DPAR/DAPR, NOE, OIN (NOE no era nuestra).
3. **Neuro3D:** IDs `TBD:` del 01 §6; rol `territory` y `fallback_atlas_id` (el visor debe ignorar lo desconocido).
4. **VP:** sin código hasta luz verde de Fase 1 (stack ya decidido: React + TS + Three.js, web responsive).

## Decisiones de VP (2026-11-28)
- Stack: React + TypeScript + Three.js, web responsive usable en el navegador del móvil (voz y cámara desde el navegador). PWA opcional, no prioritaria.
- Idiomas: ES y EN.
- STT: Web Speech API detrás de una interfaz intercambiable (futuro: Whisper local o en la nube).
- OCR: Tesseract.js en el navegador (local, privado) detrás de una interfaz intercambiable.
- Parseo abreviaturas → hallazgos: determinista (diccionario + reglas), sin LLM.
- §9 queda alineado a `01-data-contract.md` v0.1.0. §8 usa la API de `02-atlas-ids.md` (`setHighlights` con el `highlight` del output, sin transformar).
- Sin código hasta que VP dé luz verde a la Fase 1.
