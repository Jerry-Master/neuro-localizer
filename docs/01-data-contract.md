# 01 — Contrato de datos NeuroAlgo · v0 (schema_version `0.1.0`) · Fase 0 BORRADOR

Dueño: NeuroAlgo. Estado: **borrador pendiente de revisión por MedBot** (todo contenido clínico: `medical_validation: pending`).
Fuente de verdad del input (examen) y output (localización + highlight 3D + razonamiento). Sin código en Fase 0.

**Stack (docs/decisions.md):** web only, React + Three.js. El motor será **TypeScript ejecutándose en el navegador**, determinista, sin ML ni LLM. Los esquemas JSON (draft 2020-12) de este doc se convertirán en tipos TS en Fase 1 (p. ej. `json-schema-to-typescript`) y se validarán en runtime (p. ej. Ajv). Por eso: enums de strings, sin tipos exóticos, claves estables.

## 1. Versionado
- `schema_version` semver, independiente para input y output (hoy ambos `0.1.0`). `0.x` = inestable: puede romper en minor mientras dura la Fase 0/1, siempre con entrada en changelog y aviso a VP + bots afectados.
- Desde `1.0.0`: **major** = cambio incompatible (quitar/renombrar campo o valor de enum, cambiar semántica); **minor** = añadir campo opcional o valor de enum; **patch** = solo docs/descripciones.
- El motor rechaza (`status: insufficient_data` + warning `SCHEMA_VERSION_UNSUPPORTED`) un input con major distinto.
- El output lleva además `engine.version`, `engine.ruleset_version` y `registry_version` (del registro de Neuro3D, ver §6).

## 2. Convenciones generales
- **Rutas de hallazgos** = JSON Pointer (RFC 6901) sobre el input, p. ej. `/motor/groups/ankle_dorsiflexion/L`. Todo razonamiento cita rutas así.
- **Lateralidad en INPUT** = `L`/`R` = **lado del cuerpo donde se observa el hallazgo**. **En OUTPUT** = `l`/`r`/`m`/`bilateral` = **lado anatómico de la estructura lesionada** (convención Neuro3D; el motor resuelve decusaciones). Mayúscula/minúscula distinta a propósito.
- **Segmentos**: input en mayúsculas clínicas (`C5`, `T10`, `L5`, `S1`); output/atlas en minúsculas (`c5`, `t10`, `co1`) = segmento medular.
- **IDs de reglas**: `<ETAPA>-<DOMINIO>-<NNN>`, etapas `NRM` (normalizar), `DRV` (derivar signos), `LOC` (localizar), `RNK` (ordenar). Signos derivados `SIGN.*`, síndromes `SYN.*`.
- Textos de razonamiento (`text`, `label`) se generan con plantillas deterministas en `meta.locale` (`es`|`en`).

## 3. Convenciones para la UI (respuesta a 03-ui-spec.md §9)
**(a) Listas cerradas.** Claves de `motor.groups` / `motor.atrophy` / `motor.fasciculations` y `reflexes.deep_tendon` son enums cerrados (añadir = minor). Raíz/nervio orientativos, **pendiente MedBot**.

| ID grupo muscular | ES | Raíz principal | Nervio |
|---|---|---|---|
| `neck_flexion` | Flexión cervical | C1–C4 | — |
| `neck_extension` | Extensión cervical | C3–C8 | — |
| `shoulder_abduction` | Abducción hombro (deltoides) | C5 | axilar |
| `shoulder_external_rotation` | Rotación externa (infraespinoso) | C5 | supraescapular |
| `elbow_flexion` | Flexión codo (bíceps) | C5–C6 | musculocutáneo |
| `elbow_extension` | Extensión codo (tríceps) | C7 | radial |
| `wrist_extension` | Extensión muñeca | C6–C7 | radial |
| `wrist_flexion` | Flexión muñeca | C7 | mediano/cubital |
| `finger_extension` | Extensión dedos | C7 | radial (interóseo post.) |
| `finger_flexion` | Flexión dedos | C8 | mediano/cubital |
| `finger_abduction` | Abducción dedos (interóseos) | T1 | cubital |
| `thumb_abduction` | Abducción pulgar (APB) | T1 | mediano |
| `hip_flexion` | Flexión cadera (iliopsoas) | L2–L3 | femoral |
| `hip_extension` | Extensión cadera (glúteo mayor) | L5–S1 | glúteo inferior |
| `hip_abduction` | Abducción cadera (glúteo medio) | L5 | glúteo superior |
| `hip_adduction` | Aducción cadera | L2–L3 | obturador |
| `knee_extension` | Extensión rodilla (cuádriceps) | L3–L4 | femoral |
| `knee_flexion` | Flexión rodilla (isquiotibiales) | L5–S1 | ciático |
| `ankle_dorsiflexion` | Dorsiflexión (tibial anterior) | L4–L5 | peroneo profundo |
| `ankle_plantarflexion` | Flexión plantar (gastrocnemio) | S1 | tibial |
| `ankle_inversion` | Inversión (tibial posterior) | L5 | tibial |
| `ankle_eversion` | Eversión (peroneos) | L5–S1 | peroneo superficial |
| `hallux_extension` | Extensión hallux (EHL) | L5 | peroneo profundo |

| ID reflejo | Ruta | Raíz | Valores |
|---|---|---|---|
| `biceps` | `reflexes.deep_tendon.biceps.{L,R}` | C5–C6 | `0,1+,2+,3+,4+` |
| `brachioradialis` | idem | C6 | idem |
| `triceps` | idem | C7 | idem |
| `finger_flexor` | idem | C8 | idem |
| `patellar` | idem | L3–L4 | idem |
| `medial_hamstring` | idem | L5 | idem |
| `achilles` | idem | S1 | idem |
| `jaw_jerk` | `reflexes.jaw_jerk` (único, línea media) | V | idem |
| `plantar` | `reflexes.plantar.{L,R}` | — | `flexor, extensor, mute, equivocal` |
| `hoffmann` | `reflexes.hoffmann.{L,R}` | — | `absent, present` |
| `ankle_clonus` | `reflexes.ankle_clonus.{L,R}` | — | `absent, unsustained, sustained` |
| `abdominal_upper` / `abdominal_lower` | `reflexes.superficial.<id>.{L,R}` | T8–T10 / T10–T12 | `present, reduced, absent` |
| `cremasteric` / `anal` | idem | L1–L2 / S2–S4 | idem |

**(b) No explorado vs normal — regla única: campo omitido = no explorado.** `null` y `not_tested` **no son válidos** (la UI elimina las claves `null` de §9 antes de enviar). Normal = valor explícito (`"5"`, `"2+"`, `"normal"`, `"absent"`, `"intact"`…). El atajo "Normal en todo el sistema" se expande a valores explícitos por ítem. Para sensibilidad, `sensory.overall.<modalidad> = "normal"` vale como "explorada y normal en todo el cuerpo". Se aceptan exámenes parciales (solo `schema_version` y `meta` son obligatorios).
**(c) MRC**: string enum `"0","1","2","3","4-","4","4+","5"`. Reflejos: string enum `"0","1+","2+","3+","4+"` (no enteros; clono se registra aparte en `ankle_clonus`).
**(d) Lateralidad**: input `L`/`R` como claves de objeto `{ "L": …, "R": … }` (la UI localiza D/I); `bilateral` solo donde un único valor describe ambos lados (`visual_fields.side`, patrones sensitivos, `horizontal_gaze_palsy`). Campos de dirección (`gaze_deviation`, `uvula_deviation`, `XII.deviation`, `lateropulsion`) usan `none|L|R` = **hacia dónde** se desvía.
**(e) Sensibilidad** = modalidad × región × lado, más patrones y nivel:
- Modalidades: `pain_temp`, `light_touch`, `vibration`, `proprioception`.
- `sensory.overall.<mod>`: `normal|abnormal` (resumen).
- `sensory.regions.<mod>.<region>.{L,R}`: `normal|hypo|anesthesia|hyper`; región = dermatoma `C2…C8, T1…T12, L1…L5, S1…S5` o territorio nervioso `n.axillary, n.musculocutaneous, n.radial_superficial, n.median, n.ulnar, n.lateral_femoral_cutaneous, n.femoral_saphenous, n.obturator, n.superficial_peroneal, n.deep_peroneal, n.sural, n.tibial_plantar`.
- `sensory.patterns.{hemibody|stocking|stocking_glove|saddle|suspended}`: `{side, modalities[], value, includes_face?, upper_bound?, from?, to?}`.
- `sensory.level.<mod>.{L,R}`: segmento más alto afectado (la UI puede proponerlo derivado; el motor lo recalcula). Cara = `cranial_nerves.V.sensation`.

Otros cambios frente a §9: pares craneales por hallazgo específico (no `{status, finding}`); Romberg solo en `coordination.romberg`; `meta.confirmed_by_user` debe ser `true`; origen por hallazgo opcional en `meta.provenance` (`{"/motor/groups/elbow_flexion/R": "ocr"}`).

## 4. Esquema de INPUT (`exam`, 0.1.0)
Bloques (todos opcionales salvo `schema_version`, `meta`): `mental_status` (consciencia, GCS, orientación, lenguaje con `aphasia_type`, disartria, `neglect.side` = hemiespacio ignorado, signos corticales), `cranial_nerves` (`I`, `II` agudeza/campos/RAPD/fondo, `pupils`, `eyelids`, `eom` III/IV/VI, INO por ojo con déficit de aducción, parálisis/desviación de mirada, nistagmo; `V` sensibilidad/corneal/masticación; `VII` `lower_face` (patrón central) vs `whole_face` (periférico); `VIII`; `IX_X`; `XI` MRC; `XII`), `motor`, `reflexes`, `sensory`, `coordination` (`limited_by_weakness` evita falsos cerebelosos), `gait`, `fatigability` (ptosis/diplopía/bulbar/miembros fatigables), `meningeal`.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://neuroloc.app/schemas/exam/0.1.0",
  "title": "NeuroLoc structured neurological exam v0.1.0",
  "type": "object",
  "required": ["schema_version", "meta"],
  "additionalProperties": false,
  "properties": {
    "schema_version": {"const": "0.1.0"},
    "meta": {
      "type": "object",
      "additionalProperties": false,
      "required": ["exam_id", "confirmed_by_user"],
      "properties": {
        "exam_id": {"type": "string", "minLength": 1},
        "created_at": {"type": "string", "format": "date-time"},
        "locale": {"enum": ["es", "en"]},
        "ui_version": {"type": "string"},
        "input_methods": {"type": "array", "uniqueItems": true, "items": {"$ref": "#/$defs/inputMethod"}},
        "confirmed_by_user": {"const": true},
        "provenance": {"type": "object", "propertyNames": {"$ref": "#/$defs/pointer"}, "additionalProperties": {"$ref": "#/$defs/inputMethod"}}
      }
    },
    "mental_status": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "consciousness": {"enum": ["alert", "drowsy", "stupor", "coma"]},
        "gcs": {"type": "integer", "minimum": 3, "maximum": 15},
        "orientation": {
          "type": "object",
          "additionalProperties": false,
          "properties": {"person": {"$ref": "#/$defs/oriented"}, "place": {"$ref": "#/$defs/oriented"}, "time": {"$ref": "#/$defs/oriented"}}
        },
        "attention": {"$ref": "#/$defs/intact"},
        "language": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "fluency": {"enum": ["fluent", "nonfluent", "mute"]},
            "comprehension": {"$ref": "#/$defs/intact"},
            "repetition": {"$ref": "#/$defs/intact"},
            "naming": {"$ref": "#/$defs/intact"},
            "reading": {"$ref": "#/$defs/intact"},
            "writing": {"$ref": "#/$defs/intact"},
            "aphasia_type": {
              "enum": [
                "none", "broca", "wernicke", "global", "conduction", "transcortical_motor", "transcortical_sensory", "mixed_transcortical", "anomic",
                "unclassified"
              ]
            }
          }
        },
        "dysarthria": {"$ref": "#/$defs/presence"},
        "neglect": {
          "type": "object",
          "additionalProperties": false,
          "required": ["side"],
          "properties": {
            "side": {"enum": ["none", "L", "R"]},
            "modalities": {"type": "array", "uniqueItems": true, "items": {"enum": ["visual", "tactile", "motor", "auditory"]}}
          }
        },
        "cortical_signs": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "anosognosia": {"$ref": "#/$defs/presence"},
            "apraxia": {"$ref": "#/$defs/presence"},
            "gerstmann": {"$ref": "#/$defs/presence"},
            "astereognosis": {"$ref": "#/$defs/lr", "additionalProperties": {"$ref": "#/$defs/presence"}},
            "agraphesthesia": {"$ref": "#/$defs/lr", "additionalProperties": {"$ref": "#/$defs/presence"}}
          }
        }
      }
    },
    "cranial_nerves": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "I": {
          "type": "object",
          "additionalProperties": false,
          "properties": {"smell": {"$ref": "#/$defs/lr", "additionalProperties": {"$ref": "#/$defs/grade3"}}}
        },
        "II": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "acuity": {"$ref": "#/$defs/lr", "additionalProperties": {"enum": ["normal", "reduced", "light_perception", "no_light_perception"]}},
            "visual_fields": {
              "type": "object",
              "additionalProperties": false,
              "required": ["pattern"],
              "properties": {
                "pattern": {
                  "enum": [
                    "full", "homonymous_hemianopia", "homonymous_superior_quadrantanopia", "homonymous_inferior_quadrantanopia", "bitemporal_hemianopia",
                    "monocular_loss", "central_scotoma", "altitudinal", "constricted"
                  ]
                },
                "side": {"$ref": "#/$defs/sideBi"},
                "macular_sparing": {"type": "boolean"}
              }
            },
            "rapd": {"enum": ["none", "L", "R"]},
            "fundus": {"$ref": "#/$defs/lr", "additionalProperties": {"enum": ["normal", "papilledema", "optic_atrophy", "other"]}}
          }
        },
        "pupils": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "size": {"$ref": "#/$defs/lr", "additionalProperties": {"enum": ["normal", "miotic", "mydriatic"]}},
            "light_reaction": {"$ref": "#/$defs/lr", "additionalProperties": {"enum": ["brisk", "sluggish", "nonreactive"]}}
          }
        },
        "eyelids": {
          "type": "object",
          "additionalProperties": false,
          "properties": {"ptosis": {"$ref": "#/$defs/lr", "additionalProperties": {"enum": ["none", "partial", "complete"]}}}
        },
        "eom": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "cn3_palsy": {"$ref": "#/$defs/lr", "additionalProperties": {"enum": ["none", "partial", "complete"]}},
            "cn4_palsy": {"$ref": "#/$defs/lr", "additionalProperties": {"$ref": "#/$defs/presence"}},
            "cn6_palsy": {"$ref": "#/$defs/lr", "additionalProperties": {"enum": ["none", "partial", "complete"]}},
            "ino": {"$ref": "#/$defs/lr", "additionalProperties": {"$ref": "#/$defs/presence"}},
            "horizontal_gaze_palsy": {"enum": ["none", "L", "R", "bilateral"]},
            "gaze_deviation": {"enum": ["none", "L", "R"]},
            "vertical_gaze_palsy": {"enum": ["none", "upgaze", "downgaze", "both"]},
            "skew_deviation": {"$ref": "#/$defs/presence"},
            "diplopia": {"$ref": "#/$defs/presence"},
            "nystagmus": {
              "type": "object",
              "additionalProperties": false,
              "required": ["present"],
              "properties": {
                "present": {"$ref": "#/$defs/presence"},
                "type": {"enum": ["horizontal", "horizontal_torsional", "vertical_upbeat", "vertical_downbeat", "torsional", "gaze_evoked"]},
                "fast_phase": {"enum": ["L", "R", "direction_changing", "up", "down"]}
              }
            }
          }
        },
        "V": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "sensation": {
              "type": "object",
              "additionalProperties": false,
              "properties": {
                "pain_temp": {"$ref": "#/$defs/lr", "additionalProperties": {"$ref": "#/$defs/sensValue"}},
                "light_touch": {"$ref": "#/$defs/lr", "additionalProperties": {"$ref": "#/$defs/sensValue"}}
              }
            },
            "corneal_reflex": {"$ref": "#/$defs/lr", "additionalProperties": {"$ref": "#/$defs/grade3"}},
            "jaw_motor": {"$ref": "#/$defs/lr", "additionalProperties": {"enum": ["normal", "weak"]}}
          }
        },
        "VII": {
          "type": "object",
          "additionalProperties": false,
          "properties": {"weakness": {"$ref": "#/$defs/lr", "additionalProperties": {"enum": ["none", "lower_face", "whole_face"]}}}
        },
        "VIII": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "hearing": {"$ref": "#/$defs/lr", "additionalProperties": {"$ref": "#/$defs/grade3"}},
            "weber": {"enum": ["midline", "lateralizes_L", "lateralizes_R"]},
            "rinne": {"$ref": "#/$defs/lr", "additionalProperties": {"enum": ["positive", "negative"]}}
          }
        },
        "IX_X": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "palate_elevation": {"$ref": "#/$defs/lr", "additionalProperties": {"enum": ["normal", "weak"]}},
            "uvula_deviation": {"enum": ["none", "L", "R"]},
            "gag": {"$ref": "#/$defs/lr", "additionalProperties": {"$ref": "#/$defs/grade3"}},
            "dysphagia": {"$ref": "#/$defs/presence"},
            "dysphonia": {"$ref": "#/$defs/presence"}
          }
        },
        "XI": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "scm": {"$ref": "#/$defs/lr", "additionalProperties": {"$ref": "#/$defs/mrc"}},
            "trapezius": {"$ref": "#/$defs/lr", "additionalProperties": {"$ref": "#/$defs/mrc"}}
          }
        },
        "XII": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "deviation": {"enum": ["none", "L", "R"]},
            "atrophy": {"$ref": "#/$defs/lr", "additionalProperties": {"$ref": "#/$defs/presence"}},
            "fasciculations": {"$ref": "#/$defs/presence"}
          }
        }
      }
    },
    "motor": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "groups": {
          "type": "object",
          "propertyNames": {"$ref": "#/$defs/muscleGroupId"},
          "additionalProperties": {"$ref": "#/$defs/lr", "additionalProperties": {"$ref": "#/$defs/mrc"}}
        },
        "tone": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "upper_limb": {"$ref": "#/$defs/lr", "additionalProperties": {"$ref": "#/$defs/tone"}},
            "lower_limb": {"$ref": "#/$defs/lr", "additionalProperties": {"$ref": "#/$defs/tone"}}
          }
        },
        "atrophy": {
          "type": "object",
          "propertyNames": {"$ref": "#/$defs/muscleGroupId"},
          "additionalProperties": {"$ref": "#/$defs/lr", "additionalProperties": {"$ref": "#/$defs/presence"}}
        },
        "fasciculations": {
          "type": "object",
          "propertyNames": {"$ref": "#/$defs/muscleGroupId"},
          "additionalProperties": {"$ref": "#/$defs/lr", "additionalProperties": {"$ref": "#/$defs/presence"}}
        },
        "pronator_drift": {"$ref": "#/$defs/lr", "additionalProperties": {"$ref": "#/$defs/presence"}}
      }
    },
    "reflexes": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "deep_tendon": {
          "type": "object",
          "propertyNames": {"$ref": "#/$defs/dtrId"},
          "additionalProperties": {"$ref": "#/$defs/lr", "additionalProperties": {"$ref": "#/$defs/dtr"}}
        },
        "jaw_jerk": {"$ref": "#/$defs/dtr"},
        "plantar": {"$ref": "#/$defs/lr", "additionalProperties": {"enum": ["flexor", "extensor", "mute", "equivocal"]}},
        "hoffmann": {"$ref": "#/$defs/lr", "additionalProperties": {"$ref": "#/$defs/presence"}},
        "ankle_clonus": {"$ref": "#/$defs/lr", "additionalProperties": {"enum": ["absent", "unsustained", "sustained"]}},
        "superficial": {
          "type": "object",
          "propertyNames": {"$ref": "#/$defs/superficialId"},
          "additionalProperties": {"$ref": "#/$defs/lr", "additionalProperties": {"$ref": "#/$defs/grade3p"}}
        }
      }
    },
    "sensory": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "overall": {"type": "object", "propertyNames": {"$ref": "#/$defs/modality"}, "additionalProperties": {"enum": ["normal", "abnormal"]}},
        "regions": {
          "type": "object",
          "propertyNames": {"$ref": "#/$defs/modality"},
          "additionalProperties": {
            "type": "object",
            "propertyNames": {"$ref": "#/$defs/regionId"},
            "additionalProperties": {"$ref": "#/$defs/lr", "additionalProperties": {"$ref": "#/$defs/sensValue"}}
          }
        },
        "patterns": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "hemibody": {"$ref": "#/$defs/sensPattern"},
            "stocking": {"$ref": "#/$defs/sensPattern"},
            "stocking_glove": {"$ref": "#/$defs/sensPattern"},
            "saddle": {"$ref": "#/$defs/sensPattern"},
            "suspended": {"$ref": "#/$defs/sensPattern"}
          }
        },
        "level": {
          "type": "object",
          "propertyNames": {"$ref": "#/$defs/modality"},
          "additionalProperties": {"$ref": "#/$defs/lr", "additionalProperties": {"$ref": "#/$defs/segment"}}
        }
      }
    },
    "coordination": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "finger_nose": {"$ref": "#/$defs/lr", "additionalProperties": {"enum": ["normal", "dysmetria", "intention_tremor", "limited_by_weakness"]}},
        "heel_shin": {"$ref": "#/$defs/lr", "additionalProperties": {"enum": ["normal", "ataxic", "limited_by_weakness"]}},
        "rapid_alternating": {"$ref": "#/$defs/lr", "additionalProperties": {"enum": ["normal", "dysdiadochokinesia", "limited_by_weakness"]}},
        "truncal_ataxia": {"$ref": "#/$defs/presence"},
        "romberg": {"enum": ["negative", "positive", "unable_to_stand"]}
      }
    },
    "gait": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "pattern": {
          "enum": [
            "normal", "hemiparetic", "spastic_paraparetic", "cerebellar_ataxic", "sensory_ataxic", "parkinsonian", "steppage", "waddling", "antalgic",
            "unable", "other"
          ]
        },
        "tandem": {"enum": ["normal", "impaired", "unable"]},
        "heel_walk": {"$ref": "#/$defs/lr", "additionalProperties": {"$ref": "#/$defs/walkTest"}},
        "toe_walk": {"$ref": "#/$defs/lr", "additionalProperties": {"$ref": "#/$defs/walkTest"}},
        "lateropulsion": {"enum": ["none", "L", "R"]}
      }
    },
    "fatigability": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "ptosis": {"$ref": "#/$defs/lr", "additionalProperties": {"$ref": "#/$defs/presence"}},
        "diplopia": {"$ref": "#/$defs/presence"},
        "bulbar": {"$ref": "#/$defs/presence"},
        "limb": {"$ref": "#/$defs/presence"}
      }
    },
    "meningeal": {
      "type": "object",
      "additionalProperties": false,
      "properties": {"nuchal_rigidity": {"$ref": "#/$defs/presence"}, "kernig": {"$ref": "#/$defs/presence"}, "brudzinski": {"$ref": "#/$defs/presence"}}
    }
  },
  "$defs": {
    "lr": {"type": "object", "propertyNames": {"enum": ["L", "R"]}, "minProperties": 1},
    "sideBi": {"enum": ["L", "R", "bilateral"]},
    "pointer": {"type": "string", "pattern": "^(/[^/]+)+$"},
    "inputMethod": {"enum": ["voice", "ocr", "form"]},
    "presence": {"enum": ["absent", "present"]},
    "intact": {"enum": ["intact", "impaired"]},
    "oriented": {"enum": ["oriented", "disoriented"]},
    "grade3": {"enum": ["normal", "reduced", "absent"]},
    "grade3p": {"enum": ["present", "reduced", "absent"]},
    "mrc": {"enum": ["0", "1", "2", "3", "4-", "4", "4+", "5"]},
    "dtr": {"enum": ["0", "1+", "2+", "3+", "4+"]},
    "tone": {"enum": ["normal", "reduced", "spastic", "rigid"]},
    "walkTest": {"enum": ["normal", "impaired", "unable"]},
    "modality": {"enum": ["pain_temp", "light_touch", "vibration", "proprioception"]},
    "sensValue": {"enum": ["normal", "hypo", "anesthesia", "hyper"]},
    "segment": {"type": "string", "pattern": "^(C[1-8]|T([1-9]|1[0-2])|L[1-5]|S[1-5])$"},
    "dermatome": {"type": "string", "pattern": "^(C[2-8]|T([1-9]|1[0-2])|L[1-5]|S[1-5])$"},
    "nerveTerritory": {
      "enum": [
        "n.axillary", "n.musculocutaneous", "n.radial_superficial", "n.median", "n.ulnar", "n.lateral_femoral_cutaneous", "n.femoral_saphenous", "n.obturator",
        "n.superficial_peroneal", "n.deep_peroneal", "n.sural", "n.tibial_plantar"
      ]
    },
    "regionId": {"anyOf": [{"$ref": "#/$defs/dermatome"}, {"$ref": "#/$defs/nerveTerritory"}]},
    "sensPattern": {
      "type": "object",
      "additionalProperties": false,
      "required": ["side", "modalities", "value"],
      "properties": {
        "side": {"$ref": "#/$defs/sideBi"},
        "modalities": {"type": "array", "minItems": 1, "uniqueItems": true, "items": {"$ref": "#/$defs/modality"}},
        "value": {"enum": ["hypo", "anesthesia", "hyper"]},
        "includes_face": {"type": "boolean"},
        "upper_bound": {"enum": ["toes", "ankle", "mid_calf", "knee", "thigh", "fingers", "wrist", "forearm"]},
        "from": {"$ref": "#/$defs/segment"},
        "to": {"$ref": "#/$defs/segment"}
      }
    },
    "muscleGroupId": {
      "enum": [
        "neck_flexion", "neck_extension", "shoulder_abduction", "shoulder_external_rotation", "elbow_flexion", "elbow_extension", "wrist_extension",
        "wrist_flexion", "finger_extension", "finger_flexion", "finger_abduction", "thumb_abduction", "hip_flexion", "hip_extension", "hip_abduction",
        "hip_adduction", "knee_extension", "knee_flexion", "ankle_dorsiflexion", "ankle_plantarflexion", "ankle_inversion", "ankle_eversion",
        "hallux_extension"
      ]
    },
    "dtrId": {"enum": ["biceps", "brachioradialis", "triceps", "finger_flexor", "patellar", "medial_hamstring", "achilles"]},
    "superficialId": {"enum": ["abdominal_upper", "abdominal_lower", "cremasteric", "anal"]}
  }
}
```

## 5. Esquema de OUTPUT (`localization`, 0.1.0)
- `status`: `localized | insufficient_data | no_rule_matched | inconsistent_findings`.
- `derived_signs[]`: signos/síndromes intermedios (`SIGN.UMN_PATTERN`, `SIGN.HORNER`, `SIGN.SENSORY_LEVEL`…), cada uno con `supporting_findings` y `rule_id`. `body_side` = lado del cuerpo (L/R).
- `hypotheses[]` ordenadas por `rank` (= hipótesis principal + diferenciales): `level` (`cortex, subcortical, brainstem, cerebellum, spinal_cord, root, plexus, peripheral_nerve, nmj, muscle`), `sublevel` (obligatorio en tronco: `midbrain|pons|medulla`), `span` (obligatorio en médula/raíz, `{from,to}` en minúsculas), `side` anatómico, `structure {atlas_id?, label}`, `syndrome`, `vascular_territory` (`terr.*` o null), `lesion_pattern` (`focal, multifocal, diffuse, length_dependent, hemisection, transverse, anterior_cord, central_cord, posterior_cord`), `lesion_type` (enum de Neuro3D; por defecto `unspecified`), `score` (entero/real determinista), `confidence` 0–1 (Σ ≤ 1 entre hipótesis), `explains` / `unexplained` / `contradicting` (rutas), `reasoning_step_ids`, `rule_ids`.
- `reasoning_chain[]`: pasos `S1…` con `stage`, `text`, `supporting_findings`, `supporting_steps`, `derived_sign_ids`, `rule_ids`. Toda conclusión cita hallazgos y reglas.
- `highlight`: payload **tal cual** para `setHighlights()` de Neuro3D (§6).
- `suggested_exams[]` (`pointer` no explorado + motivo), `warnings[]`.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://neuroloc.app/schemas/localization/0.1.0",
  "title": "NeuroLoc localization result v0.1.0",
  "type": "object",
  "additionalProperties": false,
  "required": ["schema_version", "registry_version", "exam_id", "engine", "status", "derived_signs", "hypotheses", "reasoning_chain", "highlight"],
  "properties": {
    "schema_version": {"const": "0.1.0"},
    "registry_version": {"$ref": "#/$defs/semver"},
    "exam_id": {"type": "string", "minLength": 1},
    "engine": {
      "type": "object",
      "additionalProperties": false,
      "required": ["version", "ruleset_version"],
      "properties": {"version": {"type": "string"}, "ruleset_version": {"type": "string"}}
    },
    "status": {"enum": ["localized", "insufficient_data", "no_rule_matched", "inconsistent_findings"]},
    "derived_signs": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["id", "code", "supporting_findings", "rule_id"],
        "properties": {
          "id": {"type": "string", "pattern": "^D[0-9]+$"},
          "code": {"type": "string", "pattern": "^SIGN\\.[A-Z0-9_]+$"},
          "body_side": {"enum": ["L", "R", "bilateral"]},
          "supporting_findings": {"$ref": "#/$defs/pointers"},
          "rule_id": {"$ref": "#/$defs/ruleId"}
        }
      }
    },
    "hypotheses": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": [
          "id", "rank", "level", "side", "structure", "lesion_pattern", "lesion_type", "score", "confidence", "explains", "reasoning_step_ids", "rule_ids"
        ],
        "properties": {
          "id": {"$ref": "#/$defs/hypId"},
          "rank": {"type": "integer", "minimum": 1},
          "level": {"enum": ["cortex", "subcortical", "brainstem", "cerebellum", "spinal_cord", "root", "plexus", "peripheral_nerve", "nmj", "muscle"]},
          "sublevel": {"enum": ["midbrain", "pons", "medulla"]},
          "span": {"$ref": "#/$defs/span"},
          "side": {"$ref": "#/$defs/lat"},
          "structure": {"$ref": "#/$defs/labelled"},
          "syndrome": {
            "oneOf": [
              {"type": "null"},
              {
                "type": "object",
                "additionalProperties": false,
                "required": ["code", "label"],
                "properties": {"code": {"type": "string", "pattern": "^SYN\\.[A-Z0-9_]+$"}, "label": {"type": "string"}}
              }
            ]
          },
          "vascular_territory": {"oneOf": [{"type": "null"}, {"$ref": "#/$defs/labelled"}]},
          "lesion_pattern": {
            "enum": ["focal", "multifocal", "diffuse", "length_dependent", "hemisection", "transverse", "anterior_cord", "central_cord", "posterior_cord"]
          },
          "lesion_type": {"$ref": "#/$defs/lesionType"},
          "score": {"type": "number"},
          "confidence": {"type": "number", "minimum": 0, "maximum": 1},
          "explains": {"$ref": "#/$defs/pointers"},
          "unexplained": {"$ref": "#/$defs/pointers"},
          "contradicting": {"$ref": "#/$defs/pointers"},
          "reasoning_step_ids": {"type": "array", "items": {"type": "string", "pattern": "^S[0-9]+$"}},
          "rule_ids": {"type": "array", "items": {"$ref": "#/$defs/ruleId"}}
        },
        "allOf": [
          {"if": {"properties": {"level": {"const": "brainstem"}}}, "then": {"required": ["sublevel"]}},
          {"if": {"properties": {"level": {"enum": ["spinal_cord", "root"]}}}, "then": {"required": ["span"]}}
        ]
      }
    },
    "reasoning_chain": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["id", "stage", "text", "supporting_findings", "rule_ids"],
        "properties": {
          "id": {"type": "string", "pattern": "^S[0-9]+$"},
          "stage": {"enum": ["normalize", "derive", "localize", "rank"]},
          "text": {"type": "string"},
          "supporting_findings": {"$ref": "#/$defs/pointers"},
          "supporting_steps": {"type": "array", "items": {"type": "string", "pattern": "^S[0-9]+$"}},
          "derived_sign_ids": {"type": "array", "items": {"type": "string", "pattern": "^D[0-9]+$"}},
          "rule_ids": {"type": "array", "items": {"$ref": "#/$defs/ruleId"}}
        }
      }
    },
    "highlight": {
      "description": "Payload passed verbatim to Neuro3D setHighlights() (02-atlas-ids.md §3).",
      "type": "object",
      "additionalProperties": false,
      "required": ["schema", "registry_version", "case_id", "regions"],
      "properties": {
        "schema": {"const": "neuroloc.highlight/0.1"},
        "registry_version": {"$ref": "#/$defs/semver"},
        "case_id": {"type": "string"},
        "regions": {
          "type": "array",
          "items": {
            "type": "object",
            "additionalProperties": false,
            "required": ["atlas_id", "role", "hypothesis"],
            "properties": {
              "atlas_id": {"$ref": "#/$defs/atlasId"},
              "fallback_atlas_id": {"$ref": "#/$defs/atlasId"},
              "role": {"$ref": "#/$defs/role"},
              "lesion_type": {"$ref": "#/$defs/lesionType"},
              "confidence": {"type": "number", "minimum": 0, "maximum": 1},
              "hypothesis": {"$ref": "#/$defs/hypId"},
              "label": {"type": "string"},
              "order": {"type": ["integer", "null"]}
            }
          }
        },
        "spans": {
          "type": "array",
          "items": {
            "type": "object",
            "additionalProperties": false,
            "required": ["atlas_id", "from", "to", "role", "hypothesis"],
            "properties": {
              "atlas_id": {"type": "string", "pattern": "^sc\\.[lrm]\\.[a-z0-9_]+$"},
              "from": {"$ref": "#/$defs/seg"},
              "to": {"$ref": "#/$defs/seg"},
              "role": {"$ref": "#/$defs/role"},
              "lesion_type": {"$ref": "#/$defs/lesionType"},
              "hypothesis": {"$ref": "#/$defs/hypId"}
            }
          }
        },
        "camera_hint": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "focus": {"$ref": "#/$defs/atlasId"},
            "view": {"enum": ["auto", "lateral_l", "lateral_r", "anterior", "posterior", "superior", "inferior", "medial_l", "medial_r"]}
          }
        },
        "layers_hint": {"type": "array", "items": {"type": "string"}}
      }
    },
    "suggested_exams": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["pointer", "reason"],
        "properties": {"pointer": {"$ref": "#/$defs/pointer"}, "reason": {"type": "string"}}
      }
    },
    "warnings": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["code", "text"],
        "properties": {"code": {"type": "string"}, "text": {"type": "string"}, "pointers": {"$ref": "#/$defs/pointers"}}
      }
    }
  },
  "$defs": {
    "semver": {"type": "string", "pattern": "^[0-9]+\\.[0-9]+\\.[0-9]+(-[0-9A-Za-z.-]+)?$"},
    "lat": {"enum": ["l", "r", "m", "bilateral"]},
    "seg": {"type": "string", "pattern": "^(c[1-8]|t([1-9]|1[0-2])|l[1-5]|s[1-5]|co1)$"},
    "span": {
      "type": "object",
      "additionalProperties": false,
      "required": ["from", "to"],
      "properties": {"from": {"$ref": "#/$defs/seg"}, "to": {"$ref": "#/$defs/seg"}}
    },
    "hypId": {"type": "string", "pattern": "^h[0-9]+$"},
    "atlasId": {"type": "string", "pattern": "^(TBD:)?[a-z0-9_]+(\\.[a-z0-9_]+)+$"},
    "role": {"enum": ["lesion", "candidate", "pathway", "spared", "territory"]},
    "lesionType": {
      "enum": [
        "ischemic", "hemorrhagic", "compressive", "neoplastic", "demyelinating", "inflammatory_infectious", "degenerative", "traumatic",
        "vascular_malformation", "unspecified"
      ]
    },
    "labelled": {
      "type": "object",
      "additionalProperties": false,
      "required": ["label"],
      "properties": {"atlas_id": {"$ref": "#/$defs/atlasId"}, "label": {"type": "string"}}
    },
    "pointer": {"type": "string", "pattern": "^(/[^/]+)+$"},
    "pointers": {"type": "array", "items": {"$ref": "#/$defs/pointer"}},
    "ruleId": {"type": "string", "pattern": "^(NRM|DRV|LOC|RNK)-[A-Z0-9]+-[0-9]{3}$"}
  }
}
```

## 6. Coordinación con Neuro3D (02-atlas-ids.md §2–3)
- **Lateralidad** de IDs y de `hypotheses[].side`: `l/r/m` = lado anatómico de la estructura; el motor resuelve decusaciones (p. ej. hemiparesia derecha → `ctx.l.*`; vía corticoespinal en médula → `sc.r.lateral_corticospinal`). `bilateral` solo en `hypotheses[].side`.
- **`highlight`** sigue su §3: `schema: "neuroloc.highlight/0.1"`, `registry_version`, `case_id` (= `exam_id`), `regions[] {atlas_id, role, lesion_type?, confidence?, hypothesis, label?, order?}`, `spans[] {atlas_id: "sc.<lat>.<tracto>", from, to, role, lesion_type?, hypothesis}`, `camera_hint`, `layers_hint`. `hypothesis` = `hypotheses[].id` (`h1`, `h2`…). Rol `lesion` solo para h1; diferenciales como `candidate`; vías como `pathway` con `order`; estructuras exploradas e indemnes como `spared`.
- **`lesion_type`**: se adopta su enum. Desde la exploración sola el motor emite `unspecified` (ver Preguntas). Su enum no cubre el **patrón** (focal / dependiente de longitud / hemisección…): lo damos en `lesion_pattern` aparte. Faltan además valores para polineuropatía/NMJ (`metabolic_toxic`, `hereditary`, `autoimmune`).
- **Extensiones que pedimos a Neuro3D** (el visor debe ignorar campos desconocidos): rol `territory` (territorios `terr.*` asociados a una hipótesis; si el visor no lo soporta, tratarlo como `candidate`) y `fallback_atlas_id` en IDs `TBD:` (ancestro que el visor debe resaltar hasta que exista el ID).
- **Granularidad** inicial `medium`; se permiten IDs `fine`; si no están cargados el visor cae al ancestro y emite `regionFallback{requested,used}`.
- **`registry_version`**: es de Neuro3D (semver; cambio incompatible = major + aviso a NeuroAlgo y VP + entrada en changelog). El output lo copia en la raíz y en `highlight`. Hoy `0.1.0-draft`.
- **IDs `TBD:` usados en los ejemplos (no existen en el registro 0.1.0-draft):** `TBD:bs.medulla.r.lateral_group` (grupo "bulbo lateral"), `TBD:bs.medulla.r.descending_sympathetic`, `TBD:bs.medulla.r.vestibular_nuclei` (solo hay `bs.pons.*.vestibular_nuclei`), `TBD:pns.lumbosacral.l.root_l5` (faltan todas las raíces `root_l1…s5`; las braquiales sí existen), `TBD:pns.lumbosacral.l.deep_peroneal`, `TBD:pns.lumbosacral.l.superficial_peroneal`. Más adelante también: dominio de **músculos** (no existe), `derm`/`myo` (Fase 2), `bs.midbrain.*` de detalle para Weber/Parinaud, `sc.*` centro gris para síndrome centromedular, NMJ (genérico).

## 7. Reglas referenciadas en los ejemplos (borrador; todas `medical_validation: pending`)
| ID | Hallazgos requeridos (resumen) | Conclusión |
|---|---|---|
| NRM-SIDE-001 | Cualquier hallazgo con lado | Agrupa hallazgos por lado del cuerpo y sistema |
| DRV-UMN-001 | ROT ≥3+ y/o Babinski, Hoffmann, clono, espasticidad en un lado | `SIGN.UMN_PATTERN` |
| DRV-LMN-001 | Paresia con ROT ↓/0 o normal, plantar flexor, tono normal/↓ | `SIGN.LMN_PATTERN` |
| DRV-MOT-000 | Fuerza y reflejos normales en los 4 miembros | `SIGN.MOTOR_TRACTS_SPARED` |
| DRV-MOT-002 | VII `lower_face` + brazo más débil que pierna, mismo lado | `SIGN.HEMIPARESIS_FACE_ARM_GT_LEG` |
| DRV-MOT-004 | Paresia de un solo miembro inferior; brazos y cara normales | `SIGN.MONOPARESIS_LEG` |
| DRV-CTX-001 | `aphasia_type` ≠ none | `SIGN.APHASIA_*` (cortical, hemisferio dominante) |
| DRV-CTX-002 | `gaze_deviation` + parálisis de mirada contralateral | `SIGN.CONJUGATE_GAZE_DEVIATION` |
| DRV-AUT-001 | Ptosis parcial + miosis ipsilateral | `SIGN.HORNER` |
| DRV-CN-010 | Paladar débil, úvula contralateral, náusea ↓, disfagia/disfonía | `SIGN.BULBAR_LMN_IX_X` |
| DRV-CRB-001 | Dismetría/disdiadococinesia/ataxia talón-rodilla con fuerza ≥4 | `SIGN.APPENDICULAR_ATAXIA` |
| DRV-SEN-001 | `sensory.level.*` presente | `SIGN.SENSORY_LEVEL` |
| DRV-SEN-004 | `pain_temp` afectado con tacto/vibración/posición normales | `SIGN.DISSOCIATED_SENSORY_LOSS` |
| DRV-SEN-005 | Cara (V `pain_temp`) de un lado + hemicuerpo del otro | `SIGN.CROSSED_SENSORY_FACE_BODY` |
| DRV-SEN-006 | Vibración/posición de un lado + `pain_temp` contralateral con nivel | `SIGN.HEMICORD_SENSORY_DISSOCIATION` |
| DRV-RAD-005 | Debilidad en músculos de un miotomo, miotomos vecinos normales | `SIGN.MYOTOME_<root>` |
| DRV-RAD-006 | Hipoestesia en un dermatoma, vecinos normales | `SIGN.DERMATOME_LOSS` |
| DRV-RAD-007 | Músculos de ≥2 nervios distintos con la misma raíz | `SIGN.MULTI_NERVE_SAME_ROOT` |
| DRV-PN-010 | Dorsiflexión+EHL+eversión débiles; inversión y abd. cadera normales | `SIGN.PERONEAL_MOTOR_PATTERN` |
| DRV-PN-011 | Hipoestesia limitada a territorio(s) nervioso(s) | `SIGN.NERVE_TERRITORY_SENSORY_LOSS` |
| LOC-CTX-001 | UMN cara+brazo>pierna + afasia (± desviación de mirada) | Corteza contralateral, ACM (división superior si Broca) |
| LOC-SUB-001 | UMN cara+brazo+pierna puro, sin signos corticales ni sensitivos | Cápsula interna / corona radiata (lacunar) |
| LOC-BS-021 | Horner + V + hemicuerpo cruzado + ataxia + VII/VIII periféricos | Protuberancia lateral inferior (AICA) |
| LOC-BS-031 | Horner + V `pain_temp` + IX–X + ataxia ipsilaterales, espinotalámico contralateral, piramidal indemne | Bulbo lateral (Wallenberg), PICA/vertebral |
| LOC-SC-001 | Nivel sensitivo + UMN bilateral en piernas | Médula transversa en el nivel |
| LOC-SC-002 | UMN + columna posterior ipsilaterales, espinotalámico contralateral con nivel | Hemisección medular (Brown-Séquard), lado de la paresia |
| LOC-RAD-051 | `SIGN.MYOTOME_L5` + dermatoma L5 ± isquiotibial interno ↓ | Raíz L5 |
| LOC-PLX-002 | Déficit L4–S1 de un miembro sin confirmar raíz | Plexo lumbosacro / tronco lumbosacro |
| LOC-PN-010 | `SIGN.PERONEAL_MOTOR_PATTERN` + territorio peroneo sup./prof. | N. peroneo común (cabeza del peroné) |
| LOC-PN-012 | Patrón peroneo sin explorar porción corta del bíceps femoral | Ciático, división peronea (diferencial) |
| RNK-PARS-001 | ≥2 hipótesis | Ordena por hallazgos explicados − contradichos; parsimonia (1 lesión) |

Reglas iniciales previstas para Fase 1 (no usadas aún en ejemplos): Weber, Millard-Gubler, síndrome medular anterior, radiculopatías C5–C7/L4/S1, mediano/cubital/radial, NMJ por fatigabilidad, miopatía proximal, polineuropatía dependiente de longitud.

## 8. Casos ejemplo
Valores de `score`/`confidence` ilustrativos (la fórmula se fija en Fase 1). Todas las rutas citadas existen en el input; todos los `atlas_id` sin `TBD:` existen en `atlas-registry-draft.json` 0.1.0-draft.

### Caso 1 — ACM izquierda (división superior)
**Input**
```json
{
  "schema_version": "0.1.0",
  "meta": {"exam_id": "ex-001-lmca", "locale": "es", "input_methods": ["form"], "confirmed_by_user": true},
  "mental_status": {
    "consciousness": "alert",
    "language": {"fluency": "nonfluent", "comprehension": "intact", "repetition": "impaired", "naming": "impaired", "aphasia_type": "broca"},
    "dysarthria": "present",
    "neglect": {"side": "none"}
  },
  "cranial_nerves": {
    "II": {"visual_fields": {"pattern": "full"}},
    "eom": {"gaze_deviation": "L", "horizontal_gaze_palsy": "R"},
    "VII": {"weakness": {"R": "lower_face", "L": "none"}},
    "XII": {"deviation": "R"}
  },
  "motor": {
    "groups": {
      "shoulder_abduction": {"R": "2", "L": "5"},
      "elbow_flexion": {"R": "3", "L": "5"},
      "elbow_extension": {"R": "2", "L": "5"},
      "wrist_extension": {"R": "1", "L": "5"},
      "finger_flexion": {"R": "1", "L": "5"},
      "hip_flexion": {"R": "4", "L": "5"},
      "knee_extension": {"R": "4+", "L": "5"},
      "ankle_dorsiflexion": {"R": "4", "L": "5"}
    },
    "tone": {"upper_limb": {"R": "reduced", "L": "normal"}}
  },
  "reflexes": {
    "deep_tendon": {"biceps": {"R": "3+", "L": "2+"}, "triceps": {"R": "3+", "L": "2+"}, "patellar": {"R": "3+", "L": "2+"}, "achilles": {"R": "2+", "L": "2+"}},
    "plantar": {"R": "extensor", "L": "flexor"}
  },
  "sensory": {"overall": {"pain_temp": "normal", "light_touch": "normal", "vibration": "normal", "proprioception": "normal"}},
  "coordination": {"finger_nose": {"R": "limited_by_weakness", "L": "normal"}}
}
```
**Output esperado**
```json
{
  "schema_version": "0.1.0",
  "registry_version": "0.1.0-draft",
  "exam_id": "ex-001-lmca",
  "engine": {"version": "0.1.0", "ruleset_version": "0.1.0"},
  "status": "localized",
  "derived_signs": [
    {
      "id": "D1",
      "code": "SIGN.UMN_PATTERN",
      "body_side": "R",
      "rule_id": "DRV-UMN-001",
      "supporting_findings": ["/reflexes/deep_tendon/biceps/R", "/reflexes/deep_tendon/triceps/R", "/reflexes/deep_tendon/patellar/R", "/reflexes/plantar/R"]
    },
    {
      "id": "D2",
      "code": "SIGN.HEMIPARESIS_FACE_ARM_GT_LEG",
      "body_side": "R",
      "rule_id": "DRV-MOT-002",
      "supporting_findings": [
        "/cranial_nerves/VII/weakness/R", "/motor/groups/shoulder_abduction/R", "/motor/groups/wrist_extension/R", "/motor/groups/finger_flexion/R",
        "/motor/groups/hip_flexion/R", "/motor/groups/knee_extension/R", "/motor/groups/ankle_dorsiflexion/R"
      ]
    },
    {
      "id": "D3",
      "code": "SIGN.APHASIA_NONFLUENT",
      "rule_id": "DRV-CTX-001",
      "supporting_findings": ["/mental_status/language/aphasia_type", "/mental_status/language/fluency", "/mental_status/language/comprehension"]
    },
    {
      "id": "D4",
      "code": "SIGN.CONJUGATE_GAZE_DEVIATION",
      "rule_id": "DRV-CTX-002",
      "supporting_findings": ["/cranial_nerves/eom/gaze_deviation", "/cranial_nerves/eom/horizontal_gaze_palsy"]
    }
  ],
  "hypotheses": [
    {
      "id": "h1",
      "rank": 1,
      "level": "cortex",
      "side": "l",
      "structure": {"atlas_id": "ctx.l.lobe_frontal", "label": "Corteza frontal lateral izq. (precentral + opérculo frontal/Broca + campo ocular frontal)"},
      "syndrome": {"code": "SYN.MCA_SUPERIOR_DIVISION", "label": "Síndrome de la división superior de la ACM"},
      "vascular_territory": {"atlas_id": "terr.mca.l.superior_division", "label": "ACM izq., división superior"},
      "lesion_pattern": "focal",
      "lesion_type": "unspecified",
      "score": 9,
      "confidence": 0.82,
      "explains": [
        "/mental_status/language/aphasia_type", "/mental_status/dysarthria", "/cranial_nerves/eom/gaze_deviation", "/cranial_nerves/VII/weakness/R",
        "/cranial_nerves/XII/deviation", "/motor/groups/shoulder_abduction/R", "/motor/groups/hip_flexion/R", "/reflexes/plantar/R"
      ],
      "unexplained": [],
      "contradicting": [],
      "reasoning_step_ids": ["S1", "S2", "S3", "S4", "S5", "S7"],
      "rule_ids": ["LOC-CTX-001", "RNK-PARS-001"]
    },
    {
      "id": "h2",
      "rank": 2,
      "level": "subcortical",
      "side": "l",
      "structure": {"atlas_id": "wm.l.internal_capsule_posterior_limb", "label": "Cápsula interna izq., brazo posterior / corona radiata"},
      "syndrome": {"code": "SYN.LACUNAR_PURE_MOTOR", "label": "Lacunar motor puro"},
      "vascular_territory": {"atlas_id": "terr.mca.l.lenticulostriate", "label": "Lenticuloestriadas (ACM izq.)"},
      "lesion_pattern": "focal",
      "lesion_type": "unspecified",
      "score": 4,
      "confidence": 0.12,
      "explains": ["/cranial_nerves/VII/weakness/R", "/motor/groups/shoulder_abduction/R", "/motor/groups/hip_flexion/R", "/reflexes/plantar/R"],
      "unexplained": [],
      "contradicting": ["/mental_status/language/aphasia_type", "/cranial_nerves/eom/gaze_deviation"],
      "reasoning_step_ids": ["S6", "S7"],
      "rule_ids": ["LOC-SUB-001", "RNK-PARS-001"]
    }
  ],
  "reasoning_chain": [
    {
      "id": "S1",
      "stage": "normalize",
      "text": "Déficits motores y reflejos patológicos en hemicuerpo derecho; sensibilidad global normal; campos visuales completos.",
      "rule_ids": ["NRM-SIDE-001"],
      "supporting_findings": ["/sensory/overall/pain_temp", "/cranial_nerves/II/visual_fields/pattern"]
    },
    {
      "id": "S2",
      "stage": "derive",
      "text": "Hiperreflexia derecha + Babinski derecho = patrón de primera motoneurona derecho.",
      "rule_ids": ["DRV-UMN-001"],
      "derived_sign_ids": ["D1"],
      "supporting_findings": ["/reflexes/deep_tendon/biceps/R", "/reflexes/deep_tendon/patellar/R", "/reflexes/plantar/R"]
    },
    {
      "id": "S3",
      "stage": "derive",
      "text": "Debilidad facial inferior derecha y brazo (MRC 1–3) > pierna (MRC 4–4+): hemiparesia faciobraquial predominante.",
      "rule_ids": ["DRV-MOT-002"],
      "derived_sign_ids": ["D2"],
      "supporting_findings": ["/cranial_nerves/VII/weakness/R", "/motor/groups/wrist_extension/R", "/motor/groups/knee_extension/R"]
    },
    {
      "id": "S4",
      "stage": "derive",
      "text": "Afasia no fluente con comprensión conservada (Broca) y desviación de la mirada a la izquierda: signos corticales frontales izquierdos.",
      "rule_ids": ["DRV-CTX-001", "DRV-CTX-002"],
      "derived_sign_ids": ["D3", "D4"],
      "supporting_findings": ["/mental_status/language/aphasia_type", "/mental_status/language/comprehension", "/cranial_nerves/eom/gaze_deviation"]
    },
    {
      "id": "S5",
      "stage": "localize",
      "text": "Primera motoneurona derecha con cara+brazo>pierna, más afasia de Broca y desviación oculocefálica ipsilesional: corteza frontal izquierda, territorio de la división superior de la ACM izquierda.",
      "rule_ids": ["LOC-CTX-001"],
      "supporting_steps": ["S2", "S3", "S4"],
      "supporting_findings": ["/mental_status/language/aphasia_type", "/cranial_nerves/VII/weakness/R", "/motor/groups/shoulder_abduction/R"]
    },
    {
      "id": "S6",
      "stage": "localize",
      "text": "Alternativa: lacunar motor puro en cápsula interna izquierda; explica la hemiparesia pero no la afasia ni la desviación de la mirada.",
      "rule_ids": ["LOC-SUB-001"],
      "supporting_steps": ["S2", "S3"],
      "supporting_findings": ["/motor/groups/shoulder_abduction/R", "/reflexes/plantar/R"]
    },
    {
      "id": "S7",
      "stage": "rank",
      "text": "Parsimonia: h1 explica todos los hallazgos con una sola lesión; h2 queda contradicha por 2 signos corticales.",
      "rule_ids": ["RNK-PARS-001"],
      "supporting_steps": ["S5", "S6"],
      "supporting_findings": ["/mental_status/language/aphasia_type", "/cranial_nerves/eom/gaze_deviation"]
    }
  ],
  "highlight": {
    "schema": "neuroloc.highlight/0.1",
    "registry_version": "0.1.0-draft",
    "case_id": "ex-001-lmca",
    "regions": [
      {"atlas_id": "ctx.l.precentral", "role": "lesion", "lesion_type": "unspecified", "confidence": 0.82, "hypothesis": "h1", "label": "Giro precentral izq."},
      {
        "atlas_id": "ctx.l.parsopercularis",
        "role": "lesion",
        "lesion_type": "unspecified",
        "confidence": 0.82,
        "hypothesis": "h1",
        "label": "Pars opercularis izq. (Broca)"
      },
      {
        "atlas_id": "ctx.l.parstriangularis",
        "role": "lesion",
        "lesion_type": "unspecified",
        "confidence": 0.82,
        "hypothesis": "h1",
        "label": "Pars triangularis izq. (Broca)"
      },
      {
        "atlas_id": "ctx.l.caudalmiddlefrontal",
        "role": "lesion",
        "lesion_type": "unspecified",
        "confidence": 0.82,
        "hypothesis": "h1",
        "label": "Frontal medio caudal izq. (campo ocular frontal)"
      },
      {"atlas_id": "terr.mca.l.superior_division", "role": "territory", "hypothesis": "h1", "label": "ACM izq., división superior"},
      {"atlas_id": "wm.l.corona_radiata", "role": "pathway", "order": 1, "hypothesis": "h1", "label": "Vía corticoespinal"},
      {"atlas_id": "wm.l.internal_capsule_posterior_limb", "role": "pathway", "order": 2, "hypothesis": "h1"},
      {"atlas_id": "bs.pons.l.corticospinal_tract", "role": "pathway", "order": 3, "hypothesis": "h1"},
      {"atlas_id": "bs.medulla.l.corticospinal_tract", "role": "pathway", "order": 4, "hypothesis": "h1"},
      {
        "atlas_id": "wm.l.internal_capsule_posterior_limb",
        "role": "candidate",
        "lesion_type": "unspecified",
        "confidence": 0.12,
        "hypothesis": "h2",
        "label": "Cápsula interna izq. (lacunar)"
      },
      {"atlas_id": "terr.mca.l.lenticulostriate", "role": "territory", "hypothesis": "h2"}
    ],
    "spans": [{"atlas_id": "sc.r.lateral_corticospinal", "from": "c1", "to": "s5", "role": "pathway", "hypothesis": "h1"}],
    "camera_hint": {"focus": "ctx.l.lobe_frontal", "view": "lateral_l"},
    "layers_hint": ["cortex", "vessels"]
  },
  "suggested_exams": [
    {"pointer": "/mental_status/cortical_signs/astereognosis", "reason": "Signos parietales indicarían extensión a división inferior / tronco de ACM."},
    {"pointer": "/sensory/regions/light_touch", "reason": "Confirmar ausencia de déficit sensitivo cortical en mano/cara derechas."}
  ],
  "warnings": [
    {
      "code": "ASSUMPTION_LEFT_LANGUAGE_DOMINANCE",
      "text": "Se asume dominancia hemisférica izquierda para el lenguaje.",
      "pointers": ["/mental_status/language/aphasia_type"]
    }
  ]
}
```

### Caso 2 — Wallenberg derecho (bulbar lateral)
**Input**
```json
{
  "schema_version": "0.1.0",
  "meta": {"exam_id": "ex-002-wallenberg-r", "locale": "es", "input_methods": ["form", "voice"], "confirmed_by_user": true},
  "mental_status": {"consciousness": "alert", "language": {"aphasia_type": "none"}, "dysarthria": "present"},
  "cranial_nerves": {
    "pupils": {"size": {"R": "miotic", "L": "normal"}, "light_reaction": {"R": "brisk", "L": "brisk"}},
    "eyelids": {"ptosis": {"R": "partial", "L": "none"}},
    "eom": {"nystagmus": {"present": "present", "type": "horizontal_torsional"}, "diplopia": "absent"},
    "V": {
      "sensation": {"pain_temp": {"R": "hypo", "L": "normal"}, "light_touch": {"R": "normal", "L": "normal"}},
      "corneal_reflex": {"R": "reduced", "L": "normal"}
    },
    "VII": {"weakness": {"R": "none", "L": "none"}},
    "VIII": {"hearing": {"R": "normal", "L": "normal"}},
    "IX_X": {
      "palate_elevation": {"R": "weak", "L": "normal"},
      "uvula_deviation": "L",
      "gag": {"R": "reduced", "L": "normal"},
      "dysphagia": "present",
      "dysphonia": "present"
    },
    "XII": {"deviation": "none"}
  },
  "motor": {
    "groups": {
      "shoulder_abduction": {"R": "5", "L": "5"},
      "elbow_flexion": {"R": "5", "L": "5"},
      "elbow_extension": {"R": "5", "L": "5"},
      "finger_flexion": {"R": "5", "L": "5"},
      "hip_flexion": {"R": "5", "L": "5"},
      "knee_extension": {"R": "5", "L": "5"},
      "ankle_dorsiflexion": {"R": "5", "L": "5"}
    }
  },
  "reflexes": {
    "deep_tendon": {"biceps": {"R": "2+", "L": "2+"}, "patellar": {"R": "2+", "L": "2+"}, "achilles": {"R": "2+", "L": "2+"}},
    "plantar": {"R": "flexor", "L": "flexor"}
  },
  "sensory": {
    "overall": {"pain_temp": "abnormal", "light_touch": "normal", "vibration": "normal", "proprioception": "normal"},
    "patterns": {"hemibody": {"side": "L", "modalities": ["pain_temp"], "value": "hypo", "includes_face": false}}
  },
  "coordination": {
    "finger_nose": {"R": "dysmetria", "L": "normal"},
    "heel_shin": {"R": "ataxic", "L": "normal"},
    "rapid_alternating": {"R": "dysdiadochokinesia", "L": "normal"},
    "truncal_ataxia": "present"
  },
  "gait": {"pattern": "cerebellar_ataxic", "lateropulsion": "R"}
}
```
**Output esperado**
```json
{
  "schema_version": "0.1.0",
  "registry_version": "0.1.0-draft",
  "exam_id": "ex-002-wallenberg-r",
  "engine": {"version": "0.1.0", "ruleset_version": "0.1.0"},
  "status": "localized",
  "derived_signs": [
    {
      "id": "D1",
      "code": "SIGN.HORNER",
      "body_side": "R",
      "rule_id": "DRV-AUT-001",
      "supporting_findings": ["/cranial_nerves/eyelids/ptosis/R", "/cranial_nerves/pupils/size/R"]
    },
    {
      "id": "D2",
      "code": "SIGN.CROSSED_SENSORY_FACE_BODY",
      "rule_id": "DRV-SEN-005",
      "supporting_findings": ["/cranial_nerves/V/sensation/pain_temp/R", "/sensory/patterns/hemibody"]
    },
    {
      "id": "D3",
      "code": "SIGN.DISSOCIATED_SENSORY_LOSS",
      "body_side": "L",
      "rule_id": "DRV-SEN-004",
      "supporting_findings": ["/sensory/overall/pain_temp", "/sensory/overall/light_touch", "/sensory/overall/vibration", "/sensory/overall/proprioception"]
    },
    {
      "id": "D4",
      "code": "SIGN.APPENDICULAR_ATAXIA",
      "body_side": "R",
      "rule_id": "DRV-CRB-001",
      "supporting_findings": ["/coordination/finger_nose/R", "/coordination/heel_shin/R", "/coordination/rapid_alternating/R", "/motor/groups/elbow_flexion/R"]
    },
    {
      "id": "D5",
      "code": "SIGN.BULBAR_LMN_IX_X",
      "body_side": "R",
      "rule_id": "DRV-CN-010",
      "supporting_findings": [
        "/cranial_nerves/IX_X/palate_elevation/R", "/cranial_nerves/IX_X/uvula_deviation", "/cranial_nerves/IX_X/gag/R", "/cranial_nerves/IX_X/dysphagia",
        "/cranial_nerves/IX_X/dysphonia"
      ]
    },
    {
      "id": "D6",
      "code": "SIGN.MOTOR_TRACTS_SPARED",
      "rule_id": "DRV-MOT-000",
      "supporting_findings": ["/motor/groups/shoulder_abduction/L", "/motor/groups/hip_flexion/L", "/reflexes/plantar/L", "/reflexes/plantar/R"]
    }
  ],
  "hypotheses": [
    {
      "id": "h1",
      "rank": 1,
      "level": "brainstem",
      "sublevel": "medulla",
      "side": "r",
      "structure": {"atlas_id": "TBD:bs.medulla.r.lateral_group", "label": "Bulbo lateral derecho"},
      "syndrome": {"code": "SYN.LATERAL_MEDULLARY", "label": "Síndrome bulbar lateral (Wallenberg)"},
      "vascular_territory": {"atlas_id": "terr.pica.r.main", "label": "PICA der. / arteria vertebral der. (V4)"},
      "lesion_pattern": "focal",
      "lesion_type": "unspecified",
      "score": 11,
      "confidence": 0.86,
      "explains": [
        "/cranial_nerves/eyelids/ptosis/R", "/cranial_nerves/pupils/size/R", "/cranial_nerves/V/sensation/pain_temp/R", "/cranial_nerves/V/corneal_reflex/R",
        "/sensory/patterns/hemibody", "/cranial_nerves/IX_X/palate_elevation/R", "/cranial_nerves/IX_X/dysphagia", "/cranial_nerves/IX_X/dysphonia",
        "/mental_status/dysarthria", "/coordination/finger_nose/R", "/coordination/truncal_ataxia", "/cranial_nerves/eom/nystagmus", "/gait/lateropulsion"
      ],
      "unexplained": [],
      "contradicting": [],
      "reasoning_step_ids": ["S1", "S2", "S3", "S4", "S5", "S7"],
      "rule_ids": ["LOC-BS-031", "RNK-PARS-001"]
    },
    {
      "id": "h2",
      "rank": 2,
      "level": "brainstem",
      "sublevel": "pons",
      "side": "r",
      "structure": {"atlas_id": "bs.pons.r.middle_cerebellar_peduncle", "label": "Protuberancia lateral inferior derecha"},
      "syndrome": {"code": "SYN.LATERAL_INFERIOR_PONTINE", "label": "Síndrome pontino lateral inferior (AICA)"},
      "vascular_territory": {"atlas_id": "terr.aica.r.main", "label": "AICA der."},
      "lesion_pattern": "focal",
      "lesion_type": "unspecified",
      "score": 5,
      "confidence": 0.07,
      "explains": ["/cranial_nerves/eyelids/ptosis/R", "/cranial_nerves/V/sensation/pain_temp/R", "/sensory/patterns/hemibody", "/coordination/finger_nose/R"],
      "unexplained": ["/cranial_nerves/IX_X/palate_elevation/R", "/cranial_nerves/IX_X/dysphagia"],
      "contradicting": ["/cranial_nerves/VII/weakness/R", "/cranial_nerves/VIII/hearing/R"],
      "reasoning_step_ids": ["S6", "S7"],
      "rule_ids": ["LOC-BS-021", "RNK-PARS-001"]
    }
  ],
  "reasoning_chain": [
    {
      "id": "S1",
      "stage": "normalize",
      "text": "Hallazgos de pares craneales en lado derecho; déficit sensitivo corporal en lado izquierdo; fuerza y reflejos normales.",
      "rule_ids": ["NRM-SIDE-001"],
      "supporting_findings": ["/cranial_nerves/V/sensation/pain_temp/R", "/sensory/patterns/hemibody", "/motor/groups/hip_flexion/L"]
    },
    {
      "id": "S2",
      "stage": "derive",
      "text": "Ptosis parcial + miosis derechas = síndrome de Horner derecho (vía simpática descendente).",
      "rule_ids": ["DRV-AUT-001"],
      "derived_sign_ids": ["D1"],
      "supporting_findings": ["/cranial_nerves/eyelids/ptosis/R", "/cranial_nerves/pupils/size/R"]
    },
    {
      "id": "S3",
      "stage": "derive",
      "text": "Hipoalgesia/termoanestesia facial derecha con hemicuerpo izquierdo, tacto/vibración/posición conservados: déficit sensitivo cruzado y disociado (núcleo espinal del trigémino ipsilateral + espinotalámico ya cruzado).",
      "rule_ids": ["DRV-SEN-005", "DRV-SEN-004"],
      "derived_sign_ids": ["D2", "D3"],
      "supporting_findings": ["/cranial_nerves/V/sensation/pain_temp/R", "/sensory/patterns/hemibody", "/sensory/overall/vibration"]
    },
    {
      "id": "S4",
      "stage": "derive",
      "text": "Dismetría, disdiadococinesia y ataxia de talón-rodilla derechas con fuerza 5/5: ataxia apendicular derecha (pedúnculo cerebeloso inferior). Paladar débil derecho, úvula a la izquierda, disfagia y disfonía: IX–X derechos (núcleo ambiguo).",
      "rule_ids": ["DRV-CRB-001", "DRV-CN-010"],
      "derived_sign_ids": ["D4", "D5"],
      "supporting_findings": [
        "/coordination/finger_nose/R", "/coordination/heel_shin/R", "/cranial_nerves/IX_X/palate_elevation/R", "/cranial_nerves/IX_X/uvula_deviation"
      ]
    },
    {
      "id": "S5",
      "stage": "localize",
      "text": "Horner + pares IX–X + trigémino espinal + ataxia, todos derechos, con espinotalámico contralateral y vía piramidal respetada: bulbo lateral derecho (Wallenberg), territorio PICA/vertebral derecha.",
      "rule_ids": ["LOC-BS-031"],
      "supporting_steps": ["S2", "S3", "S4"],
      "derived_sign_ids": ["D6"],
      "supporting_findings": ["/cranial_nerves/IX_X/palate_elevation/R", "/sensory/patterns/hemibody", "/reflexes/plantar/L"]
    },
    {
      "id": "S6",
      "stage": "localize",
      "text": "Alternativa: protuberancia lateral inferior derecha (AICA); se esperaría paresia facial periférica e hipoacusia derechas, que no están, y no explica IX–X.",
      "rule_ids": ["LOC-BS-021"],
      "supporting_steps": ["S2", "S3"],
      "supporting_findings": ["/cranial_nerves/VII/weakness/R", "/cranial_nerves/VIII/hearing/R"]
    },
    {
      "id": "S7",
      "stage": "rank",
      "text": "Parsimonia: h1 explica todos los hallazgos; h2 deja IX–X sin explicar y está contradicha por VII y VIII normales.",
      "rule_ids": ["RNK-PARS-001"],
      "supporting_steps": ["S5", "S6"],
      "supporting_findings": ["/cranial_nerves/VII/weakness/R", "/cranial_nerves/IX_X/dysphagia"]
    }
  ],
  "highlight": {
    "schema": "neuroloc.highlight/0.1",
    "registry_version": "0.1.0-draft",
    "case_id": "ex-002-wallenberg-r",
    "regions": [
      {
        "atlas_id": "bs.medulla.r.spinal_trigeminal_nucleus",
        "role": "lesion",
        "lesion_type": "unspecified",
        "confidence": 0.86,
        "hypothesis": "h1",
        "label": "Núcleo espinal del trigémino der."
      },
      {
        "atlas_id": "bs.medulla.r.spinothalamic_tract",
        "role": "lesion",
        "lesion_type": "unspecified",
        "confidence": 0.86,
        "hypothesis": "h1",
        "label": "Espinotalámico der. (hemicuerpo izq.)"
      },
      {
        "atlas_id": "bs.medulla.r.nucleus_ambiguus",
        "role": "lesion",
        "lesion_type": "unspecified",
        "confidence": 0.86,
        "hypothesis": "h1",
        "label": "Núcleo ambiguo der."
      },
      {
        "atlas_id": "bs.medulla.r.inferior_cerebellar_peduncle",
        "role": "lesion",
        "lesion_type": "unspecified",
        "confidence": 0.86,
        "hypothesis": "h1",
        "label": "Pedúnculo cerebeloso inferior der."
      },
      {
        "atlas_id": "TBD:bs.medulla.r.descending_sympathetic",
        "fallback_atlas_id": "bs.medulla.m.gross",
        "role": "lesion",
        "confidence": 0.86,
        "hypothesis": "h1",
        "label": "Vía simpática descendente der."
      },
      {
        "atlas_id": "TBD:bs.medulla.r.vestibular_nuclei",
        "fallback_atlas_id": "bs.medulla.m.gross",
        "role": "lesion",
        "confidence": 0.86,
        "hypothesis": "h1",
        "label": "Núcleos vestibulares bulbares der."
      },
      {"atlas_id": "terr.pica.r.main", "role": "territory", "hypothesis": "h1", "label": "Territorio PICA der."},
      {"atlas_id": "bs.medulla.r.corticospinal_tract", "role": "spared", "hypothesis": "h1", "label": "Pirámide der. (respetada)"},
      {"atlas_id": "bs.pons.r.middle_cerebellar_peduncle", "role": "candidate", "confidence": 0.07, "hypothesis": "h2"},
      {"atlas_id": "terr.aica.r.main", "role": "territory", "hypothesis": "h2"}
    ],
    "camera_hint": {"focus": "bs.medulla.m.gross", "view": "posterior"},
    "layers_hint": ["brainstem", "vessels"]
  },
  "suggested_exams": [
    {"pointer": "/cranial_nerves/eom/skew_deviation", "reason": "Frecuente en Wallenberg; apoya lesión bulbar lateral."},
    {"pointer": "/cranial_nerves/XII/atrophy", "reason": "Afectación del XII sugeriría componente bulbar medial."}
  ],
  "warnings": []
}
```

### Caso 3 — Brown-Séquard derecho T8
**Input**
```json
{
  "schema_version": "0.1.0",
  "meta": {"exam_id": "ex-003-brown-sequard-r-t8", "locale": "es", "input_methods": ["form"], "confirmed_by_user": true},
  "mental_status": {"consciousness": "alert", "language": {"aphasia_type": "none"}},
  "cranial_nerves": {"II": {"visual_fields": {"pattern": "full"}}, "VII": {"weakness": {"R": "none", "L": "none"}}},
  "motor": {
    "groups": {
      "shoulder_abduction": {"R": "5", "L": "5"},
      "elbow_flexion": {"R": "5", "L": "5"},
      "elbow_extension": {"R": "5", "L": "5"},
      "finger_abduction": {"R": "5", "L": "5"},
      "hip_flexion": {"R": "2", "L": "5"},
      "knee_extension": {"R": "2", "L": "5"},
      "knee_flexion": {"R": "2", "L": "5"},
      "ankle_dorsiflexion": {"R": "1", "L": "5"},
      "ankle_plantarflexion": {"R": "2", "L": "5"}
    },
    "tone": {"lower_limb": {"R": "spastic", "L": "normal"}}
  },
  "reflexes": {
    "deep_tendon": {"biceps": {"R": "2+", "L": "2+"}, "triceps": {"R": "2+", "L": "2+"}, "patellar": {"R": "4+", "L": "2+"}, "achilles": {"R": "3+", "L": "2+"}},
    "plantar": {"R": "extensor", "L": "flexor"},
    "ankle_clonus": {"R": "sustained", "L": "absent"},
    "superficial": {"abdominal_upper": {"R": "present", "L": "present"}, "abdominal_lower": {"R": "absent", "L": "present"}}
  },
  "sensory": {
    "overall": {"pain_temp": "abnormal", "vibration": "abnormal", "proprioception": "abnormal"},
    "level": {"pain_temp": {"L": "T10"}, "vibration": {"R": "T8"}, "proprioception": {"R": "T8"}}
  },
  "coordination": {"heel_shin": {"R": "limited_by_weakness", "L": "normal"}},
  "gait": {"pattern": "unable"}
}
```
**Output esperado**
```json
{
  "schema_version": "0.1.0",
  "registry_version": "0.1.0-draft",
  "exam_id": "ex-003-brown-sequard-r-t8",
  "engine": {"version": "0.1.0", "ruleset_version": "0.1.0"},
  "status": "localized",
  "derived_signs": [
    {
      "id": "D1",
      "code": "SIGN.UMN_PATTERN",
      "body_side": "R",
      "rule_id": "DRV-UMN-001",
      "supporting_findings": [
        "/reflexes/deep_tendon/patellar/R", "/reflexes/deep_tendon/achilles/R", "/reflexes/plantar/R", "/reflexes/ankle_clonus/R", "/motor/tone/lower_limb/R"
      ]
    },
    {
      "id": "D2",
      "code": "SIGN.MONOPARESIS_LEG",
      "body_side": "R",
      "rule_id": "DRV-MOT-004",
      "supporting_findings": [
        "/motor/groups/hip_flexion/R", "/motor/groups/ankle_dorsiflexion/R", "/motor/groups/shoulder_abduction/R", "/motor/groups/finger_abduction/R",
        "/cranial_nerves/VII/weakness/R"
      ]
    },
    {
      "id": "D3",
      "code": "SIGN.SENSORY_LEVEL",
      "rule_id": "DRV-SEN-001",
      "supporting_findings": ["/sensory/level/pain_temp/L", "/sensory/level/vibration/R", "/sensory/level/proprioception/R"]
    },
    {
      "id": "D4",
      "code": "SIGN.HEMICORD_SENSORY_DISSOCIATION",
      "rule_id": "DRV-SEN-006",
      "supporting_findings": ["/sensory/level/vibration/R", "/sensory/level/proprioception/R", "/sensory/level/pain_temp/L"]
    }
  ],
  "hypotheses": [
    {
      "id": "h1",
      "rank": 1,
      "level": "spinal_cord",
      "span": {"from": "t8", "to": "t9"},
      "side": "r",
      "structure": {"atlas_id": "sc.t8.r.hemicord", "label": "Hemimédula derecha T8–T9"},
      "syndrome": {"code": "SYN.BROWN_SEQUARD", "label": "Síndrome de Brown-Séquard (hemisección medular)"},
      "vascular_territory": null,
      "lesion_pattern": "hemisection",
      "lesion_type": "unspecified",
      "score": 10,
      "confidence": 0.87,
      "explains": [
        "/motor/groups/hip_flexion/R", "/motor/groups/ankle_dorsiflexion/R", "/reflexes/deep_tendon/patellar/R", "/reflexes/plantar/R",
        "/reflexes/ankle_clonus/R", "/reflexes/superficial/abdominal_lower/R", "/sensory/level/vibration/R", "/sensory/level/proprioception/R",
        "/sensory/level/pain_temp/L"
      ],
      "unexplained": [],
      "contradicting": [],
      "reasoning_step_ids": ["S1", "S2", "S3", "S4", "S5", "S7"],
      "rule_ids": ["LOC-SC-002", "RNK-PARS-001"]
    },
    {
      "id": "h2",
      "rank": 2,
      "level": "spinal_cord",
      "span": {"from": "t8", "to": "t9"},
      "side": "bilateral",
      "structure": {"atlas_id": "sc.t8.m.cord", "label": "Médula torácica T8 (transversa incompleta)"},
      "syndrome": null,
      "vascular_territory": null,
      "lesion_pattern": "transverse",
      "lesion_type": "unspecified",
      "score": 5,
      "confidence": 0.08,
      "explains": ["/motor/groups/hip_flexion/R", "/reflexes/plantar/R", "/sensory/level/pain_temp/L"],
      "unexplained": [],
      "contradicting": ["/motor/groups/hip_flexion/L", "/reflexes/plantar/L"],
      "reasoning_step_ids": ["S6", "S7"],
      "rule_ids": ["LOC-SC-001", "RNK-PARS-001"]
    }
  ],
  "reasoning_chain": [
    {
      "id": "S1",
      "stage": "normalize",
      "text": "Brazos, cara y lenguaje normales; déficit en miembro inferior derecho; niveles sensitivos distintos por modalidad y lado.",
      "rule_ids": ["NRM-SIDE-001"],
      "supporting_findings": ["/motor/groups/shoulder_abduction/R", "/cranial_nerves/VII/weakness/R", "/sensory/level/pain_temp/L"]
    },
    {
      "id": "S2",
      "stage": "derive",
      "text": "Paresia de pierna derecha con espasticidad, hiperreflexia, clono y Babinski derechos: primera motoneurona derecha por debajo de los segmentos cervicales (brazos y cara indemnes).",
      "rule_ids": ["DRV-UMN-001", "DRV-MOT-004"],
      "derived_sign_ids": ["D1", "D2"],
      "supporting_findings": ["/motor/groups/hip_flexion/R", "/reflexes/plantar/R", "/reflexes/ankle_clonus/R", "/motor/groups/finger_abduction/R"]
    },
    {
      "id": "S3",
      "stage": "derive",
      "text": "Nivel sensitivo torácico: vibración/posición derechas por debajo de T8; dolor/temperatura izquierdos por debajo de T10.",
      "rule_ids": ["DRV-SEN-001"],
      "derived_sign_ids": ["D3"],
      "supporting_findings": ["/sensory/level/vibration/R", "/sensory/level/pain_temp/L"]
    },
    {
      "id": "S4",
      "stage": "derive",
      "text": "Columnas posteriores ipsilaterales a la paresia y espinotalámico contralateral: disociación de hemimédula. El nivel termoalgésico queda 1–2 segmentos por debajo de la lesión (cruce de fibras en el tracto de Lissauer).",
      "rule_ids": ["DRV-SEN-006"],
      "derived_sign_ids": ["D4"],
      "supporting_findings": ["/sensory/level/proprioception/R", "/sensory/level/pain_temp/L"]
    },
    {
      "id": "S5",
      "stage": "localize",
      "text": "Corticoespinal lateral + columna posterior derechas y espinotalámico derecho (fibras del lado izquierdo ya cruzadas): hemisección derecha T8–T9. Abdominal inferior derecho abolido, compatible con lesión por encima de T10.",
      "rule_ids": ["LOC-SC-002"],
      "supporting_steps": ["S2", "S3", "S4"],
      "supporting_findings": ["/reflexes/superficial/abdominal_lower/R", "/sensory/level/vibration/R"]
    },
    {
      "id": "S6",
      "stage": "localize",
      "text": "Alternativa: lesión transversa incompleta T8; contradicha por fuerza y reflejos normales en la pierna izquierda.",
      "rule_ids": ["LOC-SC-001"],
      "supporting_steps": ["S3"],
      "supporting_findings": ["/motor/groups/hip_flexion/L", "/reflexes/plantar/L"]
    },
    {
      "id": "S7",
      "stage": "rank",
      "text": "Parsimonia: h1 explica la asimetría motora y la disociación sensitiva cruzada con una sola lesión.",
      "rule_ids": ["RNK-PARS-001"],
      "supporting_steps": ["S5", "S6"],
      "supporting_findings": ["/sensory/level/pain_temp/L"]
    }
  ],
  "highlight": {
    "schema": "neuroloc.highlight/0.1",
    "registry_version": "0.1.0-draft",
    "case_id": "ex-003-brown-sequard-r-t8",
    "regions": [
      {"atlas_id": "sc.t8.r.lateral_corticospinal", "role": "pathway", "order": 1, "hypothesis": "h1", "label": "Corticoespinal lateral der."},
      {"atlas_id": "sc.t8.r.fasciculus_gracilis", "role": "pathway", "order": 2, "hypothesis": "h1", "label": "Fascículo grácil der."},
      {"atlas_id": "sc.t8.r.lateral_spinothalamic", "role": "pathway", "order": 3, "hypothesis": "h1", "label": "Espinotalámico lateral der. (hemicuerpo izq.)"},
      {"atlas_id": "sc.t8.m.cord", "role": "candidate", "confidence": 0.08, "hypothesis": "h2"}
    ],
    "spans": [{"atlas_id": "sc.r.hemicord", "from": "t8", "to": "t9", "role": "lesion", "lesion_type": "unspecified", "hypothesis": "h1"}],
    "camera_hint": {"focus": "sc.t8.m.cord", "view": "posterior"},
    "layers_hint": ["spinal_cord"]
  },
  "suggested_exams": [{"pointer": "/sensory/regions/pain_temp", "reason": "Banda de hiperestesia/anestesia segmentaria derecha en T8 precisaría el nivel."}],
  "warnings": []
}
```

### Caso 4 — Radiculopatía L5 izquierda
**Input**
```json
{
  "schema_version": "0.1.0",
  "meta": {"exam_id": "ex-004-l5-radic-l", "locale": "es", "input_methods": ["ocr", "form"], "confirmed_by_user": true},
  "motor": {
    "groups": {
      "hip_flexion": {"R": "5", "L": "5"},
      "hip_abduction": {"R": "5", "L": "4"},
      "knee_extension": {"R": "5", "L": "5"},
      "knee_flexion": {"R": "5", "L": "4+"},
      "ankle_dorsiflexion": {"R": "5", "L": "4"},
      "hallux_extension": {"R": "5", "L": "3"},
      "ankle_inversion": {"R": "5", "L": "4"},
      "ankle_eversion": {"R": "5", "L": "4"},
      "ankle_plantarflexion": {"R": "5", "L": "5"}
    },
    "tone": {"lower_limb": {"R": "normal", "L": "normal"}}
  },
  "reflexes": {
    "deep_tendon": {"patellar": {"R": "2+", "L": "2+"}, "medial_hamstring": {"R": "2+", "L": "1+"}, "achilles": {"R": "2+", "L": "2+"}},
    "plantar": {"R": "flexor", "L": "flexor"}
  },
  "sensory": {
    "overall": {"pain_temp": "abnormal", "light_touch": "abnormal", "vibration": "normal"},
    "regions": {
      "pain_temp": {"L5": {"R": "normal", "L": "hypo"}, "S1": {"R": "normal", "L": "normal"}, "L4": {"R": "normal", "L": "normal"}},
      "light_touch": {"L5": {"R": "normal", "L": "hypo"}}
    }
  },
  "gait": {"pattern": "normal", "heel_walk": {"R": "normal", "L": "impaired"}, "toe_walk": {"R": "normal", "L": "normal"}}
}
```
**Output esperado**
```json
{
  "schema_version": "0.1.0",
  "registry_version": "0.1.0-draft",
  "exam_id": "ex-004-l5-radic-l",
  "engine": {"version": "0.1.0", "ruleset_version": "0.1.0"},
  "status": "localized",
  "derived_signs": [
    {
      "id": "D1",
      "code": "SIGN.LMN_PATTERN",
      "body_side": "L",
      "rule_id": "DRV-LMN-001",
      "supporting_findings": ["/reflexes/deep_tendon/medial_hamstring/L", "/reflexes/plantar/L", "/motor/tone/lower_limb/L"]
    },
    {
      "id": "D2",
      "code": "SIGN.MYOTOME_L5",
      "body_side": "L",
      "rule_id": "DRV-RAD-005",
      "supporting_findings": [
        "/motor/groups/hip_abduction/L", "/motor/groups/ankle_dorsiflexion/L", "/motor/groups/hallux_extension/L", "/motor/groups/ankle_inversion/L",
        "/motor/groups/ankle_eversion/L", "/motor/groups/ankle_plantarflexion/L", "/motor/groups/knee_extension/L"
      ]
    },
    {
      "id": "D3",
      "code": "SIGN.DERMATOME_LOSS",
      "body_side": "L",
      "rule_id": "DRV-RAD-006",
      "supporting_findings": [
        "/sensory/regions/pain_temp/L5/L", "/sensory/regions/light_touch/L5/L", "/sensory/regions/pain_temp/L4/L", "/sensory/regions/pain_temp/S1/L"
      ]
    },
    {
      "id": "D4",
      "code": "SIGN.MULTI_NERVE_SAME_ROOT",
      "body_side": "L",
      "rule_id": "DRV-RAD-007",
      "supporting_findings": ["/motor/groups/hip_abduction/L", "/motor/groups/ankle_dorsiflexion/L", "/motor/groups/ankle_inversion/L"]
    }
  ],
  "hypotheses": [
    {
      "id": "h1",
      "rank": 1,
      "level": "root",
      "span": {"from": "l5", "to": "l5"},
      "side": "l",
      "structure": {"atlas_id": "TBD:pns.lumbosacral.l.root_l5", "label": "Raíz L5 izquierda"},
      "syndrome": {"code": "SYN.RADICULOPATHY_L5", "label": "Radiculopatía L5"},
      "vascular_territory": null,
      "lesion_pattern": "focal",
      "lesion_type": "unspecified",
      "score": 9,
      "confidence": 0.8,
      "explains": [
        "/motor/groups/hip_abduction/L", "/motor/groups/knee_flexion/L", "/motor/groups/ankle_dorsiflexion/L", "/motor/groups/hallux_extension/L",
        "/motor/groups/ankle_inversion/L", "/motor/groups/ankle_eversion/L", "/reflexes/deep_tendon/medial_hamstring/L", "/sensory/regions/pain_temp/L5/L",
        "/gait/heel_walk/L"
      ],
      "unexplained": [],
      "contradicting": [],
      "reasoning_step_ids": ["S1", "S2", "S3", "S4", "S6"],
      "rule_ids": ["LOC-RAD-051", "RNK-PARS-001"]
    },
    {
      "id": "h2",
      "rank": 2,
      "level": "plexus",
      "side": "l",
      "structure": {"atlas_id": "pns.lumbosacral.l.plexus", "label": "Plexo lumbosacro izq. (tronco lumbosacro)"},
      "syndrome": null,
      "vascular_territory": null,
      "lesion_pattern": "focal",
      "lesion_type": "unspecified",
      "score": 7,
      "confidence": 0.12,
      "explains": ["/motor/groups/hip_abduction/L", "/motor/groups/ankle_dorsiflexion/L", "/motor/groups/ankle_inversion/L", "/sensory/regions/pain_temp/L5/L"],
      "unexplained": [],
      "contradicting": [],
      "reasoning_step_ids": ["S5", "S6"],
      "rule_ids": ["LOC-PLX-002", "RNK-PARS-001"]
    },
    {
      "id": "h3",
      "rank": 3,
      "level": "peripheral_nerve",
      "side": "l",
      "structure": {"atlas_id": "pns.lumbosacral.l.common_peroneal", "label": "N. peroneo común izq."},
      "syndrome": null,
      "vascular_territory": null,
      "lesion_pattern": "focal",
      "lesion_type": "unspecified",
      "score": 3,
      "confidence": 0.03,
      "explains": ["/motor/groups/ankle_dorsiflexion/L", "/motor/groups/hallux_extension/L", "/motor/groups/ankle_eversion/L"],
      "unexplained": ["/sensory/regions/pain_temp/L5/L"],
      "contradicting": ["/motor/groups/ankle_inversion/L", "/motor/groups/hip_abduction/L", "/reflexes/deep_tendon/medial_hamstring/L"],
      "reasoning_step_ids": ["S5", "S6"],
      "rule_ids": ["LOC-PN-010", "RNK-PARS-001"]
    }
  ],
  "reasoning_chain": [
    {
      "id": "S1",
      "stage": "normalize",
      "text": "Déficit motor y sensitivo limitado al miembro inferior izquierdo; resto no explorado.",
      "rule_ids": ["NRM-SIDE-001"],
      "supporting_findings": ["/motor/groups/hallux_extension/L", "/sensory/regions/pain_temp/L5/L"]
    },
    {
      "id": "S2",
      "stage": "derive",
      "text": "Reflejo isquiotibial interno disminuido, plantar flexor y tono normal: patrón de segunda motoneurona izquierdo.",
      "rule_ids": ["DRV-LMN-001"],
      "derived_sign_ids": ["D1"],
      "supporting_findings": ["/reflexes/deep_tendon/medial_hamstring/L", "/reflexes/plantar/L"]
    },
    {
      "id": "S3",
      "stage": "derive",
      "text": "Debilidad en abducción de cadera, dorsiflexión, extensión del hallux, inversión y eversión, con flexión plantar (S1) y extensión de rodilla (L3–L4) conservadas: miotomo L5. Hipoestesia en dermatoma L5 con L4 y S1 normales.",
      "rule_ids": ["DRV-RAD-005", "DRV-RAD-006"],
      "derived_sign_ids": ["D2", "D3"],
      "supporting_findings": [
        "/motor/groups/hip_abduction/L", "/motor/groups/ankle_inversion/L", "/motor/groups/ankle_plantarflexion/L", "/sensory/regions/pain_temp/L5/L",
        "/sensory/regions/pain_temp/S1/L"
      ]
    },
    {
      "id": "S4",
      "stage": "localize",
      "text": "Músculos de 3 nervios distintos (glúteo superior, peroneo, tibial posterior) que comparten L5 + dermatoma L5 + isquiotibial interno: raíz L5 izquierda.",
      "rule_ids": ["DRV-RAD-007", "LOC-RAD-051"],
      "derived_sign_ids": ["D4"],
      "supporting_steps": ["S2", "S3"],
      "supporting_findings": ["/motor/groups/hip_abduction/L", "/motor/groups/ankle_dorsiflexion/L", "/motor/groups/ankle_inversion/L"]
    },
    {
      "id": "S5",
      "stage": "localize",
      "text": "Alternativas: tronco lumbosacro (indistinguible sin paraespinales/EMG) y peroneo común (contradicho por inversión y abducción de cadera débiles).",
      "rule_ids": ["LOC-PLX-002", "LOC-PN-010"],
      "supporting_steps": ["S3"],
      "supporting_findings": ["/motor/groups/ankle_inversion/L", "/motor/groups/hip_abduction/L"]
    },
    {
      "id": "S6",
      "stage": "rank",
      "text": "Raíz > plexo por frecuencia y parsimonia segmentaria; peroneo descartado por contradicciones.",
      "rule_ids": ["RNK-PARS-001"],
      "supporting_steps": ["S4", "S5"],
      "supporting_findings": ["/motor/groups/ankle_inversion/L"]
    }
  ],
  "highlight": {
    "schema": "neuroloc.highlight/0.1",
    "registry_version": "0.1.0-draft",
    "case_id": "ex-004-l5-radic-l",
    "regions": [
      {
        "atlas_id": "TBD:pns.lumbosacral.l.root_l5",
        "fallback_atlas_id": "pns.lumbosacral.l.plexus",
        "role": "lesion",
        "lesion_type": "unspecified",
        "confidence": 0.8,
        "hypothesis": "h1",
        "label": "Raíz L5 izq."
      },
      {"atlas_id": "pns.lumbosacral.l.superior_gluteal", "role": "pathway", "order": 1, "hypothesis": "h1"},
      {"atlas_id": "pns.lumbosacral.l.common_peroneal", "role": "pathway", "order": 2, "hypothesis": "h1"},
      {"atlas_id": "pns.lumbosacral.l.tibial", "role": "pathway", "order": 3, "hypothesis": "h1"},
      {"atlas_id": "pns.lumbosacral.l.plexus", "role": "candidate", "confidence": 0.12, "hypothesis": "h2"},
      {"atlas_id": "pns.lumbosacral.l.common_peroneal", "role": "candidate", "confidence": 0.03, "hypothesis": "h3"}
    ],
    "camera_hint": {"focus": "pns.lumbosacral.l.plexus", "view": "posterior"},
    "layers_hint": ["peripheral_nerves"]
  },
  "suggested_exams": [{"pointer": "/motor/groups/hip_extension", "reason": "Glúteo mayor (S1) ayuda a delimitar L5 vs L5–S1."}],
  "warnings": []
}
```

### Caso 5 — Mononeuropatía peroneo común izquierdo
**Input**
```json
{
  "schema_version": "0.1.0",
  "meta": {"exam_id": "ex-005-peroneal-l", "locale": "es", "input_methods": ["voice", "form"], "confirmed_by_user": true},
  "motor": {
    "groups": {
      "hip_abduction": {"R": "5", "L": "5"},
      "knee_extension": {"R": "5", "L": "5"},
      "knee_flexion": {"R": "5", "L": "5"},
      "ankle_dorsiflexion": {"R": "5", "L": "2"},
      "hallux_extension": {"R": "5", "L": "2"},
      "ankle_eversion": {"R": "5", "L": "3"},
      "ankle_inversion": {"R": "5", "L": "5"},
      "ankle_plantarflexion": {"R": "5", "L": "5"}
    }
  },
  "reflexes": {
    "deep_tendon": {"patellar": {"R": "2+", "L": "2+"}, "medial_hamstring": {"R": "2+", "L": "2+"}, "achilles": {"R": "2+", "L": "2+"}},
    "plantar": {"R": "flexor", "L": "flexor"}
  },
  "sensory": {
    "overall": {"pain_temp": "abnormal", "light_touch": "abnormal"},
    "regions": {
      "light_touch": {
        "n.superficial_peroneal": {"R": "normal", "L": "hypo"},
        "n.deep_peroneal": {"R": "normal", "L": "hypo"},
        "n.sural": {"R": "normal", "L": "normal"}
      },
      "pain_temp": {"n.superficial_peroneal": {"R": "normal", "L": "hypo"}, "n.deep_peroneal": {"R": "normal", "L": "hypo"}}
    }
  },
  "gait": {"pattern": "steppage", "heel_walk": {"R": "normal", "L": "unable"}}
}
```
**Output esperado**
```json
{
  "schema_version": "0.1.0",
  "registry_version": "0.1.0-draft",
  "exam_id": "ex-005-peroneal-l",
  "engine": {"version": "0.1.0", "ruleset_version": "0.1.0"},
  "status": "localized",
  "derived_signs": [
    {"id": "D1", "code": "SIGN.LMN_PATTERN", "body_side": "L", "rule_id": "DRV-LMN-001", "supporting_findings": ["/reflexes/plantar/L", "/gait/pattern"]},
    {
      "id": "D2",
      "code": "SIGN.PERONEAL_MOTOR_PATTERN",
      "body_side": "L",
      "rule_id": "DRV-PN-010",
      "supporting_findings": [
        "/motor/groups/ankle_dorsiflexion/L", "/motor/groups/hallux_extension/L", "/motor/groups/ankle_eversion/L", "/motor/groups/ankle_inversion/L",
        "/motor/groups/hip_abduction/L"
      ]
    },
    {
      "id": "D3",
      "code": "SIGN.NERVE_TERRITORY_SENSORY_LOSS",
      "body_side": "L",
      "rule_id": "DRV-PN-011",
      "supporting_findings": [
        "/sensory/regions/light_touch/n.superficial_peroneal/L", "/sensory/regions/light_touch/n.deep_peroneal/L", "/sensory/regions/light_touch/n.sural/L"
      ]
    }
  ],
  "hypotheses": [
    {
      "id": "h1",
      "rank": 1,
      "level": "peripheral_nerve",
      "side": "l",
      "structure": {"atlas_id": "pns.lumbosacral.l.common_peroneal", "label": "N. peroneo común izq. (cabeza del peroné)"},
      "syndrome": {"code": "SYN.COMMON_PERONEAL_NEUROPATHY", "label": "Mononeuropatía del peroneo común"},
      "vascular_territory": null,
      "lesion_pattern": "focal",
      "lesion_type": "unspecified",
      "score": 9,
      "confidence": 0.85,
      "explains": [
        "/motor/groups/ankle_dorsiflexion/L", "/motor/groups/hallux_extension/L", "/motor/groups/ankle_eversion/L",
        "/sensory/regions/light_touch/n.superficial_peroneal/L", "/sensory/regions/light_touch/n.deep_peroneal/L", "/gait/pattern", "/gait/heel_walk/L"
      ],
      "unexplained": [],
      "contradicting": [],
      "reasoning_step_ids": ["S1", "S2", "S3", "S4", "S6"],
      "rule_ids": ["LOC-PN-010", "RNK-PARS-001"]
    },
    {
      "id": "h2",
      "rank": 2,
      "level": "peripheral_nerve",
      "side": "l",
      "structure": {"atlas_id": "pns.lumbosacral.l.sciatic", "label": "N. ciático izq., división peronea"},
      "syndrome": null,
      "vascular_territory": null,
      "lesion_pattern": "focal",
      "lesion_type": "unspecified",
      "score": 6,
      "confidence": 0.08,
      "explains": ["/motor/groups/ankle_dorsiflexion/L", "/motor/groups/ankle_eversion/L", "/sensory/regions/light_touch/n.superficial_peroneal/L"],
      "unexplained": [],
      "contradicting": [],
      "reasoning_step_ids": ["S5", "S6"],
      "rule_ids": ["LOC-PN-012", "RNK-PARS-001"]
    },
    {
      "id": "h3",
      "rank": 3,
      "level": "root",
      "span": {"from": "l5", "to": "l5"},
      "side": "l",
      "structure": {"atlas_id": "TBD:pns.lumbosacral.l.root_l5", "label": "Raíz L5 izquierda"},
      "syndrome": {"code": "SYN.RADICULOPATHY_L5", "label": "Radiculopatía L5"},
      "vascular_territory": null,
      "lesion_pattern": "focal",
      "lesion_type": "unspecified",
      "score": 2,
      "confidence": 0.04,
      "explains": ["/motor/groups/ankle_dorsiflexion/L", "/motor/groups/hallux_extension/L"],
      "unexplained": [],
      "contradicting": ["/motor/groups/ankle_inversion/L", "/motor/groups/hip_abduction/L", "/reflexes/deep_tendon/medial_hamstring/L"],
      "reasoning_step_ids": ["S5", "S6"],
      "rule_ids": ["LOC-RAD-051", "RNK-PARS-001"]
    }
  ],
  "reasoning_chain": [
    {
      "id": "S1",
      "stage": "normalize",
      "text": "Déficit limitado a pierna/pie izquierdos; reflejos osteotendinosos simétricos y normales.",
      "rule_ids": ["NRM-SIDE-001"],
      "supporting_findings": ["/reflexes/deep_tendon/achilles/L", "/reflexes/deep_tendon/patellar/L"]
    },
    {
      "id": "S2",
      "stage": "derive",
      "text": "Pie caído con marcha en steppage y plantar flexor: patrón periférico (segunda motoneurona).",
      "rule_ids": ["DRV-LMN-001"],
      "derived_sign_ids": ["D1"],
      "supporting_findings": ["/gait/pattern", "/reflexes/plantar/L"]
    },
    {
      "id": "S3",
      "stage": "derive",
      "text": "Dorsiflexión, extensión del hallux y eversión débiles con inversión (tibial posterior, n. tibial) y abducción de cadera (glúteo superior) normales; hipoestesia en territorios peroneo superficial y profundo, sural normal.",
      "rule_ids": ["DRV-PN-010", "DRV-PN-011"],
      "derived_sign_ids": ["D2", "D3"],
      "supporting_findings": [
        "/motor/groups/ankle_inversion/L", "/motor/groups/hip_abduction/L", "/sensory/regions/light_touch/n.deep_peroneal/L",
        "/sensory/regions/light_touch/n.sural/L"
      ]
    },
    {
      "id": "S4",
      "stage": "localize",
      "text": "Afectación de ramas profunda y superficial con tibial respetado: n. peroneo común izquierdo, típicamente en la cabeza del peroné.",
      "rule_ids": ["LOC-PN-010"],
      "supporting_steps": ["S2", "S3"],
      "supporting_findings": ["/motor/groups/ankle_eversion/L", "/sensory/regions/light_touch/n.superficial_peroneal/L"]
    },
    {
      "id": "S5",
      "stage": "localize",
      "text": "Alternativas: división peronea del ciático (no excluible sin explorar bíceps femoral porción corta) y raíz L5 (contradicha por inversión, abducción de cadera e isquiotibial interno normales).",
      "rule_ids": ["LOC-PN-012", "LOC-RAD-051"],
      "supporting_steps": ["S3"],
      "supporting_findings": ["/motor/groups/ankle_inversion/L", "/reflexes/deep_tendon/medial_hamstring/L"]
    },
    {
      "id": "S6",
      "stage": "rank",
      "text": "Lesión más distal que explica todo (parsimonia + frecuencia): h1.",
      "rule_ids": ["RNK-PARS-001"],
      "supporting_steps": ["S4", "S5"],
      "supporting_findings": ["/motor/groups/ankle_inversion/L"]
    }
  ],
  "highlight": {
    "schema": "neuroloc.highlight/0.1",
    "registry_version": "0.1.0-draft",
    "case_id": "ex-005-peroneal-l",
    "regions": [
      {
        "atlas_id": "pns.lumbosacral.l.common_peroneal",
        "role": "lesion",
        "lesion_type": "unspecified",
        "confidence": 0.85,
        "hypothesis": "h1",
        "label": "N. peroneo común izq."
      },
      {
        "atlas_id": "TBD:pns.lumbosacral.l.deep_peroneal",
        "fallback_atlas_id": "pns.lumbosacral.l.common_peroneal",
        "role": "pathway",
        "order": 1,
        "hypothesis": "h1"
      },
      {
        "atlas_id": "TBD:pns.lumbosacral.l.superficial_peroneal",
        "fallback_atlas_id": "pns.lumbosacral.l.common_peroneal",
        "role": "pathway",
        "order": 2,
        "hypothesis": "h1"
      },
      {"atlas_id": "pns.lumbosacral.l.tibial", "role": "spared", "hypothesis": "h1"},
      {"atlas_id": "pns.lumbosacral.l.sciatic", "role": "candidate", "confidence": 0.08, "hypothesis": "h2"},
      {
        "atlas_id": "TBD:pns.lumbosacral.l.root_l5",
        "fallback_atlas_id": "pns.lumbosacral.l.plexus",
        "role": "candidate",
        "confidence": 0.04,
        "hypothesis": "h3"
      }
    ],
    "camera_hint": {"focus": "pns.lumbosacral.l.common_peroneal", "view": "lateral_l"},
    "layers_hint": ["peripheral_nerves"]
  },
  "suggested_exams": [
    {
      "pointer": "/motor/groups/knee_flexion",
      "reason": "Porción corta del bíceps femoral (ya normal en conjunto); prueba específica discrimina ciático vs peroneo."
    }
  ],
  "warnings": []
}
```

## 9. Preguntas abiertas
**MedBot (clínicas)**
1. ¿Validáis las tablas de §3a (grupos musculares, raíces, nervios) y los reflejos? ¿Falta algún músculo clave para separar nervios (p. ej. FDP 4–5/cubital, FPL/interóseo anterior, supraespinoso, porción corta del bíceps femoral)?
2. Escalas: MRC con 4-/4/4+ (¿añadir 3+ / 2+?); reflejos 0–4+ con el clono aparte: ¿4+ implica clono?
3. `lesion_type`: con la exploración sola el motor emite `unspecified`. ¿Se permite asumir `ischemic` cuando el patrón encaja en un territorio vascular, o eso necesita el tiempo de evolución (historia)?
4. Dominancia del lenguaje: se asume hemisferio izquierdo (warning). ¿Añadir `meta.handedness` aunque sea un dato de historia?
5. ¿Dolor y temperatura juntos en `pain_temp`, o separados? ¿Es suficiente el nivel sensitivo por modalidad y lado? Revisad también las 31 reglas de §7 y las conclusiones de los 5 casos.

**Neuro3D / NeuroUI (interfaz)**
6. Neuro3D: ¿añadís los IDs que faltan (§6, `TBD:`), el rol `territory`, el campo `fallback_atlas_id` y los valores de `lesion_type` para polineuropatía y NMJ? ¿Un dominio para músculos antes de la Fase 2?
7. Neuro3D: ¿la UI manda `highlight` tal cual al visor (sin transformar)? ¿Es correcto `registry_version` con prerelease (`0.1.0-draft`)?
8. NeuroUI: ¿aceptáis omitir el campo para "no explorado" (sin `null`), MRC y reflejos como strings, `meta.provenance` por puntero y `confirmed_by_user: true` obligatorio?
9. NeuroUI: ¿el texto del razonamiento lo genera el motor en `meta.locale`, o preferís `code` + parámetros e i18n en la UI? ¿La UI calcula el nivel sensitivo o lo deja al motor (propuesta: lo recalcula el motor)?
