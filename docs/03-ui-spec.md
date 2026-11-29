# 03 — UI Spec (NeuroUI) · v0.3 · Fase 0

Estado: mapeo de formulario alineado al contrato de input `exam` **v0.2.0** (`algo/schema/exam.schema.json`, `$id`: `https://neuroloc.app/schemas/exam/0.2.0`; convenciones en `docs/01-data-contract.md`). Motor: `algo/src/index.ts`.
Abreviaturas: `docs/abbreviations-draft.json` v0.2 (MedBot); solo se han actualizado los campos `target` a 0.2.0.
Pendiente: validación clínica final (MedBot); sin código de app hasta luz verde de Fase 1.

## 1. Principios
- Solo examen neurológico (historial ignorado). Salida = JSON `exam` 0.2.0 → NeuroAlgo.
- **El formulario determinista (Vía 3) es la única fuente de verdad enviada.** Voz y foto solo *pre-rellenan* el formulario.
- **Regla obligatoria:** vías 1 y 2 SIEMPRE terminan en el formulario con lo interpretado resaltado para confirmar/corregir. No existe envío directo desde voz/foto.
- **Omitido ≠ normal.** Campo ausente en el JSON = no explorado. No se envían `null` ni `not_tested`. "Normal" es siempre un valor explícito. Excepción: plantar `not_obtainable` **sí se envía** (es un valor explícito, no una omisión).
- Nunca inferir en silencio. Lo ambiguo = "a revisar". Lo no mencionado se deja omitido.
- **MRC:** se envía el string tal cual (`0,1,2,2+,3-,3,3+,4-,4,4+,5-,5`). La UI **no redondea**. El motor normaliza a `{base, sub}`.
- Responsive: móvil primero (acordeones por sistema), tablet/desktop en dos paneles. Los controles poco frecuentes van en **"Más"** (plegados), no en la vista por defecto.
- Lateralidad en UI: D/I. En JSON: `L`/`R` = lado corporal del hallazgo. Campos de dirección (`gaze_deviation`, `uvula_deviation`, `jaw_deviation`, `XII.deviation`, `lateropulsion`, `gait.romberg.fall_direction`) = hacia dónde.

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
                  NeuroAlgo (`algo/src/index.ts`) ► [Resultado + visor Neuro3D]
```
Se pueden combinar vías: los hallazgos se fusionan; si hay conflicto en un mismo ítem se muestran ambos valores y se exige elegir.

## 3. Vía 1 — Voz → hallazgos estructurados
1. Permiso de micrófono; selector ES/EN. STT: Web Speech API (interfaz intercambiable).
2. Grabar/pausar. Transcripción en vivo editable.
3. Extracción determinista (diccionario + reglas, sin LLM). Origen `voice` + fragmento + `confidence`. Tras confirmar: `meta.provenance` con puntero JSON (`"/motor/groups/elbow_flexion/R": "voice"`).
4. Formulario pre-rellenado (§5): chip 🎤; confianza baja/ambiguo = ámbar y vacío hasta decidir.
Ej.: "fuerza 4 sobre 5 en bíceps derecho, ROT exaltados a la izquierda, Babinski izquierdo extensor" → `motor.groups.elbow_flexion.R="4"`; ROT I = **a revisar** (¿qué reflejo? ¿3+ o 4+?); `reflexes.plantar.L.response="extensor"`.

Wireframe (móvil):
```
┌───────────────────────┐
│ ← Voz        ES ▾     │
│ ● 00:42  [⏸] [■]      │
│ ┌───────────────────┐ │
│ │ "fuerza 4/5 en    │ │  ← editable
│ │ bíceps derecho…"  │ │
│ └───────────────────┘ │
│ Detectado (3):        │
│  ✓ Flex.codo D MRC 4  │
│  ? ROT exaltados I    │  ← elegir 3+ u 4+ y cuáles
│  ✓ Plantar I extensor │
│ [Revisar en formulario]│
└───────────────────────┘
```

## 4. Vía 2 — Foto → OCR + diccionario
1. Capturar o subir imagen/PDF; recorte y rotación.
2. OCR: Tesseract.js (interfaz intercambiable). Manuscrito → baja confianza.
3. Normalización: `docs/medical-review.md` §B. Expandir abreviaturas (§7) y escalas.
4. Revisión de texto: imagen + OCR editable; ambiguas por nivel A/B **sin preselección**.
5. Formulario pre-rellenado, chip 📷. Provenance: `"ocr"`.

## 5. Vía 3 — Formulario determinista
Cada ítem: valor | **Omitido** (por defecto, no se serializa) | origen (🎤📷✍ → `voice`/`ocr`/`form`) | estado (sin confirmar / confirmado).
Atajos: "Normal en todo el sistema" **expande valores explícitos** solo en los ítems **visibles** (MRC `"5"`, ROT `"2+"`, plantar `{response:"flexor"}`, tono `"normal"`) y los deja **sin confirmar**. **"Todo 5"** igual. **No hay "Copiar D→I"**.

### 5.1 Estado mental y habla
Por defecto: consciencia `alert|drowsy|stupor|coma`; orientación persona/lugar/tiempo (`oriented|disoriented`); lenguaje (fluencia, comprensión, repetición, denominación, `aphasia_type`); disartria `absent|present` (`speech.dysarthria`, ya no bajo `mental_status`).
**Más:** GCS 3–15; orientación `situation` y `count` 0–4 (x4); lectura/escritura; `dominant_hemisphere` `L|R|bilateral|unknown`; `meta.handedness`; neglect (`side` requerido si se abre el bloque) + modalidades; signos corticales (anosognosia, Gerstmann); `speech.dysarthria_type`, `apraxia_of_speech`; `meta.nihss` 0–42 (resumen, no localiza).

**Sección «Cognición»** (aparte de estado mental, «No explorado» por defecto, con atajo «Todo normal en este apartado» que rellena solo el padre). Escala `severity` `intact|mild|moderate|severe` (Intacta / Leve / Moderada / Grave): ✓ Normal, ✗ Alterado y después las tres gravedades. Patrón por dominio: **padre binario `overall` (`intact|impaired`; la gravedad solo se gradúa en las hijas) + desglose opcional**; las hijas van sangradas y solo se ven si el padre está alterado o alguna hija ya tiene valor (`visibleIf`, `child: true`).
- Atención (niveles de Sohlberg-Mateer): `attention/{overall,alertness,focused,sustained,selective,alternating,divided}`.
- Memoria: `memory/{overall,immediate,working,short_term,long_term,semantic,procedural}` y descriptores `recognition` (`improves|no_improvement`) y `material` (`verbal|visual|both`), neutrales.
- Funciones ejecutivas: `executive/{overall,planning,abstraction,judgment,phonemic_fluency,inhibition,flexibility}` y `abulia` (`absent|present`).
- Praxias: `praxis/{overall,ideomotor,ideational,constructional,dressing,buccofacial}` (`absent|present`) y `ideomotor_limbs` (`both|left_only|right_only`, visible si `ideomotor` = present).
- Visuoespacial: `visuospatial/{overall,perception,topographic}` (gravedad) y `object_agnosia`, `prosopagnosia`, `simultanagnosia`, `optic_ataxia`, `ocular_apraxia` (`absent|present`).
Ayuda por ítem en `FIELD_HELP` (`ui/src/catalog/help.ts`). `cortical_signs/apraxia` ya no existe; «apraxia» a secas no se dicta. Resultado: `lesion_pattern: "network"` se muestra como «red distribuida»; los nodos `candidate` y el `lesion` se pintan juntos. Ejemplos en el grupo «Cognición» (`algo/fixtures/cognition/`).

### 5.2 Pares craneales
Por defecto, hallazgos específicos (no "normal/alterado" genérico):
- **I**: olfato `normal|reduced|absent` por lado.
- **II**: agudeza `normal|reduced|light_perception|no_light_perception`; **campos** = `pattern` (añadidos `binasal_hemianopia`, `altitudinal_superior|inferior`; ya no hay `altitudinal` genérico) + **`hemifield` `L|R`** (obligatorio si el patrón es homónimo; es hemicampo, no ojo; no hay `bilateral` en este campo) + **`eye`** `L|R|bilateral` (obligatorio si monocular, escotoma o altitudinal) + respeto macular; RAPD `none|L|R`; fondo.
- **Pupilas**: tamaño `normal|miotic|mydriatic` y RFM directo `brisk|sluggish|nonreactive` por lado.
- **Párpados**: ptosis `none|partial|complete`.
- **III/IV/VI (`eom`)**: paresias, INO, miradas, skew; diplopía `absent|binocular_horizontal|binocular_vertical|monocular` (ya no es `present`); nistagmo (`present` requerido si se abre el bloque).
- **V**: sensibilidad **V1/V2/V3** × `pain_temp|light_touch` × lado (`normal|hypo|anesthesia|hyper`); corneal; masticación.
- **VII** (componentes, no "central/periférico"): frente, cierre ocular y tercio inferior, cada uno `normal|weak` por lado.
- **VIII**: audición, Weber, Rinne.
- **IX–X**: paladar, desviación de úvula (dirección), nauseoso, disfagia, disfonía.
- **XI**: ECM y trapecio en MRC 0.2.0.
- **XII**: desviación (dirección), atrofia, fasciculaciones.

**Más:** `pupils.size_mm` (1–9), `anisocoria_mm` (0–8), `anisocoria_greater_in` `none|light|dark`, RFM consensual `light_reaction_consensual`; extinción visual; `V.jaw_deviation`; VII disociación automático-voluntaria, gusto anterior, hiperacusia; VIII `head_impulse`.

### 5.3 Motor
Selector MRC: `0,1,2,2+,3-,3,3+,4-,4,4+,5-,5` (strings; sin redondeo). 32 IDs cerrados.
**Por defecto** (exploración habitual): `shoulder_abduction`, `elbow_flexion`, `elbow_extension`, `wrist_extension`, `finger_flexion`, `finger_abduction`, `hip_flexion`, `knee_extension`, `knee_flexion`, `ankle_dorsiflexion`, `ankle_plantarflexion`, `hallux_extension`.
**Más**, agrupados:
- Cuello: `neck_flexion`, `neck_extension`
- Hombro/escápula: `shoulder_initial_abduction`, `shoulder_adduction`, `shoulder_external_rotation`, `scapular_protraction` + `scapular_winging` (`absent|present`)
- Antebrazo/mano: `forearm_pronation`, `forearm_supination`, `wrist_flexion`, `finger_extension`, `finger_flexion_median`, `finger_flexion_ulnar`, `thumb_abduction`, `thumb_extension`, `thumb_flexion`
- Cadera/pie: `hip_extension`, `hip_abduction`, `hip_adduction`, `ankle_inversion`, `ankle_eversion`

Tono por defecto: `upper_limb`/`lower_limb` × lado, `normal|reduced|spastic|rigid_leadpipe|rigid_cogwheel`.
Maniobras de mantenimiento (Barré/Mingazzini): `motor.maintenance.arm` `none|pronator_drift|downward_drift|upward_lateral_drift`; `.leg` `none|downward_drift`.
**Más:** atrofia y fasciculaciones (mismos 32 IDs); Ashworth modificada `0|1|1+|2|3|4` en `motor.ashworth.{upper_limb,lower_limb}.{L,R}` (campo aparte; no confundir `1+` con el de ROT).

Wireframe motor (móvil):
```
┌───────────────────────┐
│ 3 Motor     ▸ 12 vis. │
│ Flex.codo      D   I  │
│ MRC         [4]  [5]  │  0 1 2 2+ 3- 3 3+
│ 🎤                    │  4- 4 4+ 5- 5
│ Ext.codo       D   I  │
│ MRC         [–]  [–]  │  – = omitido
│ ▸ Más grupos          │
│ [Todo 5 visibles*]    │  *sin confirmar
└───────────────────────┘
```

### 5.4 Reflejos
ROT strings `"0"|"1+"|"2+"|"3+"|"4+"`. Plantar y clonus van **aparte**. 4+ no activa el clonus solo: se pregunta.
Parseo (MedBot §C.2): `+` → preguntar; `++` → proponer `2+`; `+++` → `3+`; `++++` → `4+` y preguntar clonus; **"exaltados" → elegir 3+ o 4+**.

**Por defecto:** `biceps`, `brachioradialis`, `triceps`, `patellar`, `achilles` + plantar.
**Plantar** (objeto, `response` obligatorio si se rellena el lado): selector **Flexor | Extensor | Mudo | Equívoco | No obtenible**. `not_obtainable` se envía (no se omite). "Babinski −" = no extensor → proponer flexor con `inferred: true` y pedir confirmación (flexor vs mute).

**Más:**
- ROT: `finger_flexor`, `adductor`, `medial_hamstring`, `tibialis_posterior`, `jaw_jerk` (línea media)
- Clonus `reflexes.clonus.{ankle,patellar}.{L,R}` = `{state: absent|unsustained|sustained, beats? ≥0}`
- Signos piramidales `reflexes.pyramidal_signs.{hoffmann,chaddock,oppenheim,gordon,rossolimo}.{L,R}` = `absent|present` (Schaeffer no está en 0.2.0)
- Superficiales: `abdominal_upper|abdominal_lower|cremasteric|anal` = `present|reduced|absent`
- `reinforced.<dtrId>.{L,R}` bool (ROT obtenido con Jendrassik)
- Liberación frontal: grasp, palmomental, snout, sucking, glabellar (dato; el motor aún no los usa en reglas)

### 5.5 Sensibilidad
Selector **modalidad × región × lado**. Modalidades: `pain_temp`, `light_touch`, `vibration`, `proprioception`. Valor: `normal|hypo|anesthesia|hyper`.
**Por defecto:** mapa + lista de dermatomas **C2–S5** (hay C8, no C1) y `sensory.overall`.
**Más:** 13 territorios nerviosos (`n.axillary`, `n.musculocutaneous`, `n.radial_superficial`, `n.medial_antebrachial_cutaneous`, `n.median`, `n.ulnar`, `n.lateral_femoral_cutaneous`, `n.femoral_saphenous`, `n.obturator`, `n.superficial_peroneal`, `n.deep_peroneal`, `n.sural`, `n.tibial_plantar`); patrones `hemibody|stocking|stocking_glove|saddle|suspended|crossed` (cara = `cranial_nerves.V.sensation`, no `sensory.regions`); cortical `graphesthesia|stereognosis|two_point_discrimination` (`intact|impaired`); extinción; síntomas positivos `paresthesia|dysesthesia|allodynia`.
**Nivel:** la UI lo muestra (propuesta) y permite anotarlo en `sensory.level.<mod>.{L,R}`. El motor lo recalcula. Selector `level_convention`: `last_normal` (ASIA, por defecto del schema) | `first_abnormal`. Enviarlo siempre que haya anotación de nivel (y, si el médico no elige, `last_normal`).

### 5.6 Coordinación
Por lado: `finger_nose` (`normal|dysmetria|intention_tremor|limited_by_weakness`); `heel_shin` (`normal|ataxic|limited_by_weakness`); `rapid_alternating` (`normal|dysdiadochokinesia|limited_by_weakness`); `truncal_ataxia`. **Más:** `rebound` `normal|impaired`.
**Romberg no está aquí** (va en Marcha, `gait.romberg`).

### 5.7 Marcha y equilibrio
Patrón (por defecto): `normal|hemiparetic|spastic_paraparetic|cerebellar_ataxic|sensory_ataxic|parkinsonian|steppage|waddling|antalgic|unable`. **Más:** `spastic_scissoring`, `vestibular`, `apraxic_frontal`, `other`.
Tándem; talones/puntillas por lado; lateropulsión.
**Romberg** (control aquí): `gait.romberg.result` `negative|positive|unable_to_stand` (obligatorio si se abre el bloque); **Más:** `fall_direction` `L|R|forward|backward`; `unsteady_eyes_open` bool.

### 5.8 Fatigabilidad
`fatigability.{ptosis.{L,R}, diplopia, bulbar, limb}` = `absent|present`. En **Más** o sección plegada (no es parte de la exploración por defecto).

### 5.9 Meníngeos
`nuchal_rigidity`, `kernig`, `brudzinski`: `absent|present`. Plegado por defecto.

## 6. Confirmación obligatoria y envío
Única vía de salida hacia NeuroAlgo. El payload cumple `exam` 0.2.0:
1. Lista de hallazgos por sistema, con origen, valor, texto original y puntero. Ítems de vías 1/2 y los expandidos por atajos **sin confirmar** bloquean Enviar.
2. Bloquean también: abreviaturas sin resolver, "exaltados" sin 3+/4+, `+` simple de ROT, Babinski sin lado, patrones homónimos sin `hemifield`, monocular/escotoma/altitudinal sin `eye`.
3. Avisos no bloqueantes: MRC 0 con reflejo vivo (plausible en MNS). Sí avisar: clonus sostenido con ROT 0–1+ en el mismo sitio.
4. Resumen de lo omitido.
5. [Enviar] solo si `meta.confirmed_by_user === true`. Sin imagen ni audio ni claves vacías/`null`. Campos generados: `schema_version: "0.2.0"`, `meta.exam_id`, `meta.created_at`, `meta.locale` (`es`|`en`), `meta.ui_version`, `meta.input_methods` (`voice`|`ocr`|`form`), `meta.provenance` (puntero → método). El contrato (§2) declara provenance requerido; el schema y los fixtures no lo exigen — la UI lo enviará siempre que haya orígenes conocidos.

Wireframe:
```
┌───────────────────────┐
│ Confirmar examen      │
│ Motor                 │
│  Flex.codo D MRC 4 🎤✓│
│ Reflejos              │
│  Plantar I extensor   │
│  Plantar D no obten.  │
│  ROT I: [3+] [4+]     │  ← bloquea si vacío
│ Omitido: marcha…      │
│ [Enviar] (deshabil.)  │
└───────────────────────┘
```

Payload de ejemplo (examen confirmado; validado contra `algo/schema/exam.schema.json`):
```json
{
  "schema_version": "0.2.0",
  "meta": {
    "exam_id": "ex-ui-spec-003",
    "created_at": "2026-11-28T17:00:00+01:00",
    "locale": "es",
    "ui_version": "0.3.0",
    "input_methods": ["voice", "form"],
    "confirmed_by_user": true,
    "provenance": {
      "/motor/groups/elbow_flexion/R": "voice",
      "/reflexes/deep_tendon/biceps/L": "voice",
      "/reflexes/plantar/L": "voice"
    }
  },
  "mental_status": {
    "consciousness": "alert",
    "orientation": {
      "person": "oriented",
      "place": "oriented",
      "time": "oriented",
      "count": 3
    }
  },
  "motor": {
    "groups": {
      "elbow_flexion": { "R": "4", "L": "5" },
      "hallux_extension": { "L": "5-" }
    }
  },
  "reflexes": {
    "deep_tendon": {
      "biceps": { "L": "3+", "R": "2+" }
    },
    "plantar": {
      "L": { "response": "extensor" },
      "R": { "response": "not_obtainable" }
    },
    "clonus": {
      "ankle": { "L": { "state": "unsustained", "beats": 3 } }
    }
  },
  "sensory": {
    "level_convention": "last_normal"
  },
  "gait": {
    "romberg": {
      "result": "positive",
      "fall_direction": "R",
      "unsteady_eyes_open": false
    }
  }
}
```

## 7. Diccionario de abreviaturas
Ver `docs/abbreviations-draft.json` v0.2 y `docs/medical-review.md` §A–§C. Destinos (`target`) alineados a exam 0.2.0.
- **Nivel A:** nunca auto-resolver; alternativas sin destacar ni preseleccionar.
- **Nivel B:** la regla de contexto solo **ordena**; tampoco preselecciona.
- Sin cues: texto literal en "a revisar".
- **`NOE`**, `DPAR/DAPR`, `OIN`: sin entrada (no confirmadas por MedBot). Si aparecen, literal en "a revisar".

## 8. Resultado e integración Neuro3D
Tras el envío: hipótesis + razonamiento + visor.
- El motor genera `reasoning_chain[].text` y `label` en `meta.locale` a partir de `template_id` + `params`. La UI **puede re-renderizar** con las plantillas es/en. Pendiente (01 §11.4): incluir códigos de lado crudos en `params` (`L`/`R` de input y `l`/`r`/`m` de output) para no parsear el texto.
- `highlight` se pasa **tal cual** a `setHighlights()`. Eventos: `ready`, `regionSelected`, `regionFallback`, `error`.

## 9. Mapeo formulario → exam v0.2.0 (definitivo)
Fuente de verdad: `algo/schema/exam.schema.json`. Rutas = JSON Pointer sobre el input. `additionalProperties: false`: no enviar campos inventados. Exámenes parciales válidos (`schema_version` + `meta` obligatorios). Obligatorio en `meta`: `exam_id`, `confirmed_by_user` (const `true`). Condicionales: `visual_fields.hemifield` / `.eye` (§5.2); `neglect.side`; `plantar.*.response`; `clonus.*.*.state`; `gait.romberg.result`; `nystagmus.present`; patrones sensitivos `side`+`modalities`+`value`.

### 9.1 `meta`
| Campo | Enum / tipo | Notas |
|---|---|---|
| `exam_id` | string ≥1 | Lo genera la UI |
| `confirmed_by_user` | const `true` | Nunca se envía sin confirmar |
| `created_at` | date-time | Opcional |
| `locale` | `es`\|`en` | Idioma de la UI |
| `ui_version` | string | |
| `input_methods` | `voice`\|`ocr`\|`form` | ✍ = `form` |
| `provenance` | puntero → método | La UI lo envía siempre que haya origen |
| `handedness` | `right`\|`left`\|`ambidextrous`\|`unknown` | Opcional (Más) |
| `nihss` | entero 0–42 | Opcional (Más) |

### 9.2 Estado mental y habla
| UI | Ruta | Enum |
|---|---|---|
| Consciencia | `/mental_status/consciousness` | `alert\|drowsy\|stupor\|coma` |
| Glasgow | `/mental_status/gcs` | 3–15 |
| Orientación | `/mental_status/orientation/{person,place,time,situation,count}` | `oriented\|disoriented`; `count` 0–4 |
| Atención | `/mental_status/attention/*` | objeto; cada hoja `intact\|mild\|moderate\|severe` (resto de cognición: §5.1) |
| Lenguaje | `/mental_status/language/*` | incluye `dominant_hemisphere` y `aphasia_type` (§5.1) |
| Neglect | `/mental_status/neglect` | `side` requerido si existe el objeto |
| Corticales | `/mental_status/cortical_signs/{anosognosia,gerstmann}` | `absent\|present` (estereognosia/grafestesia van en `sensory.cortical`) |
| Disartria | `/speech/dysarthria` | `absent\|present` |
| Tipo / apraxia del habla | `/speech/{dysarthria_type,apraxia_of_speech}` | ver schema |

### 9.3 Pares craneales
| UI | Ruta | Enum / notas |
|---|---|---|
| I | `/cranial_nerves/I/smell/{L,R}` | `normal\|reduced\|absent` |
| II agudeza / fondo / RAPD | `/cranial_nerves/II/{acuity,fundus,rapd}` | rapd = `none\|L\|R` (no objeto L/R) |
| II campos | `/cranial_nerves/II/visual_fields` | `pattern` requerido; `hemifield` `L\|R` si homónimo; `eye` si monocular/escotoma/altitudinal |
| Pupilas | `/cranial_nerves/pupils/{size,light_reaction,light_reaction_consensual,size_mm,anisocoria_mm,anisocoria_greater_in}` | size_mm 1–9; anisocoria_mm 0–8 |
| Ptosis | `/cranial_nerves/eyelids/ptosis/{L,R}` | `none\|partial\|complete` |
| III/IV/VI | `/cranial_nerves/eom/*` | diplopía ya no es presencia; nistagmo exige `present` |
| V sens. | `/cranial_nerves/V/sensation/{pain_temp,light_touch}/{V1,V2,V3}/{L,R}` | `sensValue` |
| V corneal / motor / desviación | `/cranial_nerves/V/{corneal_reflex,jaw_motor,jaw_deviation}` | |
| VII | `/cranial_nerves/VII/{forehead,eye_closure,lower_face}/{L,R}` | `normal\|weak`; más: dissociation, taste_anterior, hyperacusis |
| VIII | `/cranial_nerves/VIII/{hearing,weber,rinne,head_impulse}` | |
| IX–X / XI / XII | `/cranial_nerves/{IX_X,XI,XII}/*` | XI usa MRC; desviaciones = dirección |

### 9.4 Motor
32 `muscleGroupId` (§5.3). MRC: `"0"|"1"|"2"|"2+"|"3-"|"3"|"3+"|"4-"|"4"|"4+"|"5-"|"5"`.
| UI | Ruta | Enum |
|---|---|---|
| Fuerza | `/motor/groups/<id>/{L,R}` | MRC 0.2.0 |
| Tono | `/motor/tone/{upper_limb,lower_limb}/{L,R}` | `normal\|reduced\|spastic\|rigid_leadpipe\|rigid_cogwheel` |
| Ashworth | `/motor/ashworth/{upper_limb,lower_limb}/{L,R}` | `"0"\|"1"\|"1+"\|"2"\|"3"\|"4"` |
| Atrofia / fascic. | `/motor/{atrophy,fasciculations}/<id>/{L,R}` | `absent\|present` |
| Mantenimiento | `/motor/maintenance/{arm,leg}/{L,R}` | ver §5.3 |
| Escápula alada | `/motor/scapular_winging/{L,R}` | `absent\|present` |

### 9.5 Reflejos
`dtrId`: `biceps`, `brachioradialis`, `triceps`, `finger_flexor`, `patellar`, `adductor`, `medial_hamstring`, `tibialis_posterior`, `achilles`.
| UI | Ruta | Enum |
|---|---|---|
| ROT | `/reflexes/deep_tendon/<dtrId>/{L,R}` | `"0"\|"1+"\|"2+"\|"3+"\|"4+"` |
| Mandibular | `/reflexes/jaw_jerk` | idem, sin lado |
| Plantar | `/reflexes/plantar/{L,R}` | `{response, inferred?}`; response = `flexor\|extensor\|mute\|equivocal\|not_obtainable` |
| Clonus | `/reflexes/clonus/{ankle,patellar}/{L,R}` | `{state, beats?}` |
| Piramidales | `/reflexes/pyramidal_signs/{hoffmann,chaddock,oppenheim,gordon,rossolimo}/{L,R}` | `absent\|present` |
| Superficiales | `/reflexes/superficial/<id>/{L,R}` | `present\|reduced\|absent` |
| Refuerzo | `/reflexes/reinforced/<dtrId>/{L,R}` | boolean |
| Liberación frontal | `/reflexes/frontal_release/*` | ver schema |

### 9.6 Sensibilidad
| UI | Ruta | Enum / notas |
|---|---|---|
| Resumen | `/sensory/overall/<modality>` | `normal\|abnormal` |
| Región | `/sensory/regions/<modality>/<regionId>/{L,R}` | dermatoma C2–S5 o `n.*` §5.5 |
| Patrón | `/sensory/patterns/<pattern>` | incluye `crossed`; requiere `side`, `modalities`, `value` |
| Nivel | `/sensory/level/<modality>/{L,R}` | segmento; el motor recalcula |
| Convención | `/sensory/level_convention` | `last_normal\|first_abnormal` (default schema: `last_normal`) |
| Cortical | `/sensory/cortical/{graphesthesia,stereognosis,two_point_discrimination}/{L,R}` | `intact\|impaired` |
| Extinción / positivos | `/sensory/extinction/{L,R}`, `/sensory/positive/<regionId>/{L,R}` | `absent\|present` / `paresthesia\|dysesthesia\|allodynia` |

### 9.7 Coordinación, marcha, fatigabilidad, meníngeos
| UI | Ruta | Enum |
|---|---|---|
| Dedo-nariz / talón-espinilla / alternancia / tronco / rebote | `/coordination/{finger_nose,heel_shin,rapid_alternating,truncal_ataxia,rebound}` | ver schema; laterales son `{L,R}` |
| Patrón de marcha | `/gait/pattern` | incluye `vestibular`, `apraxic_frontal`, `spastic_scissoring` |
| Tándem / talones / puntillas / lateropulsión | `/gait/{tandem,heel_walk,toe_walk,lateropulsion}` | |
| Romberg | `/gait/romberg` | `result` requerido; `fall_direction`, `unsteady_eyes_open` |
| Fatigabilidad | `/fatigability/*` | `absent\|present` |
| Meníngeos | `/meningeal/{nuchal_rigidity,kernig,brudzinski}` | `absent\|present` |

## 10. Pendientes y discrepancias
1. **`meta.provenance`:** el 01 §2 dice que es requerido; el schema 0.2.0 no lo incluye en `meta.required` y **ningún fixture lo envía** (aunque varios declaran `input_methods` con `voice`/`ocr`). La UI lo enviará siempre que conozca el origen. Conviene alinear schema o documentación.
2. **Schaeffer** (y variantes de Babinski en el diccionario) no está en `pyramidal_signs` 0.2.0. La UI no lo envía.
3. **Acomodación** (PERRLA "A") sigue sin campo.
4. **Agudeza Snellen/decimal:** el enum de `acuity` no los cabe; se guarda `raw` en UI y se envía el enum más cercano (`reduced`, etc.), a confirmar.
5. **01 §11.4:** sí preferimos lados crudos en `params` del razonamiento (ver §8).
6. MedBot: relectura clínica de reglas 0.2.0 (no es bloqueo de UI). Neuro3D: el registry ha pasado a `0.3.0-draft` (pregunta 3 del 01).
7. Sin código de app hasta luz verde de Fase 1.

## Decisiones de VP (2026-11-28)
- Stack: React + TypeScript + Three.js, web responsive en el navegador del móvil. PWA opcional, no prioritaria.
- Idiomas: ES y EN.
- STT: Web Speech API (interfaz intercambiable). OCR: Tesseract.js (interfaz intercambiable). Parseo determinista, sin LLM.
- §9 alineado a exam **0.2.0**. §8: `highlight` tal cual a `setHighlights()`; razonamiento re-renderizable vía `template_id`+`params` y `meta.locale`.
- Sin código hasta que VP dé luz verde a la Fase 1.
