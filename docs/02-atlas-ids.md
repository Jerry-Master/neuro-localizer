# NeuroLoc — Atlas 3D: fuentes abiertas, IDs de región, stack y presupuesto móvil

**Autor:** Neuro3D · **Versión:** 0.3 (2026-11-28: §1/§4/§5 resumidos con detalle en `02a-atlas-sources-annex.md`; §2–§3 al día con el registro 0.3.0-draft) · **Alcance:** documentación.
**Estado:** pendiente de revisión por NeuroAlgo (§3) y MedBot (Apéndice A).
**Principio (decisión Jose):** la opción más simple que funcione: 1 malla fusionada por capa con atributo de ID; fuentes reales primero; "esquemático" solo donde no existe fuente y siempre marcado (`fidelity`).

---
## 1. Fuentes de atlas/modelos 3D por capa (resumen; tablas completas en el anexo)

**Tablas por capa (fuente → cobertura → formato → licencia aparente → veredicto), hallazgos de neuroanatomy.ca, capas sin fuente y riesgos:** **`docs/02a-atlas-sources-annex.md`** (§A1.0–A1.4). Registro vivo con autor/contacto/licencia de cada asset: **`docs/asset-sources.md`**.
**Criterio (Jose/VP, 2026-11-28):** las licencias no descartan fuentes por ahora (se anotan; los autores los contactará Jose más adelante); se ordena por realismo y utilidad técnica; sin paquete aparte para SA; los modelos propios son último recurso. neuroanatomy.ca no es descargable y no se ha extraído.

| Capa | Fuente primaria | ¿Malla directa? | Estado en el visor |
|---|---|---|---|
| Corteza | FreeSurfer fsaverage + DK | GIFTI (conversión trivial) | ✅ integrada |
| Tronco | Allen HRA 3D 2020 (CC BY 4.0) + Harvard AAN v2 (CC0) + HCP-YA tract atlas NIfTI (CC BY-SA 4.0) | No (volúmenes → marching cubes) | ✅ integrada (`brainstem.{high,low}.glb`) |
| Médula | PAM50 r20250730 (MIT) | No (volúmenes → marching cubes) | ✅ integrada (`spinal.{high,low}.glb`) |
| Territorios | Liu 2023 | No (NIfTI → atributo) | ✅ integrada (otro proceso) |
| Vasos con nombre | BodyParts3D 4.0 | Sí (OBJ por FMA) | en curso (otro proceso) |
| Profundas/cerebelo | Allen HRA (GLB HuBMAP CCF) | Sí | pendiente |
| Plexos/nervios | Z-Anatomy | Sí (export Blender) | pendiente |
| Adamkiewicz/radiculares/espinales post. | — (sin atlas 3D abierto) | — | único esquemático justificado |

Mejoras de realismo posibles con permiso de sus autores (no usadas: exigen aceptar licencias NC/sin redistribución): Brainstem Navigator (núcleos de pares craneales en MNI), WIKIBrainStem.
---
## 2. Taxonomía de IDs estables (registro `0.3.0-draft`, 549 regiones + patrones)

### 2.1 Gramática
```
atlas_id = dominio "." segmento ("." segmento)*      segmento = [a-z0-9_]+   (minúsculas, sin acentos)
```
- **Lateralidad** `l` | `r` | `m` en posición fija por dominio = **lado anatómico de la estructura** (no del síntoma); el motor resuelve decusaciones. La relación con el lado corporal va en `body_side` (no se deduce del ID).
- **Jerarquía** en `parent` / `members`, nunca inferida del texto del ID. `sc.cord` y `sc.conus` son grupos sin token de lado.
- **Inmutabilidad**: un ID nunca cambia de significado ni se reutiliza (renombrar = ID nuevo + `deprecated`, `replaced_by`). Cambiar solo `parent` no es renombrar (p. ej. tibial/peroneo común → ciático).
- **Semver** en `registry_version`, con prerelease (`0.3.0-draft`). Incompatible (redefinir un ID, quitar un campo obligatorio, romper la gramática) = **major** + aviso a NeuroAlgo y VP + entrada en `docs/registry-changelog.md`.
- **Sin números de atlas fuente en el ID** (van en `sources`).
- **Nivel medular** `c1…c8, t1…t12, l1…l5, s1…s5, co1` = **segmento medular**, no vértebra; la vértebra se muestra como rango aproximado (`vertebral_range`).

| Dominio | Patrón | Ejemplo |
|---|---|---|
| `ctx` corteza | `ctx.<lat>.<parcela\|lobe_x\|grp_x>[.banda]` | `ctx.l.precentral`, `ctx.l.precentral.hand`, `ctx.l.grp_broca` |
| `sub` / `wm` / `cb` | `<dom>.<lat>.<estructura>` | `sub.l.thalamus`, `cb.m.vermis` |
| `bs` tronco | `bs.<midbrain\|pons\|medulla>.<lat>.<estructura>`; decusaciones con `m` | `bs.pons.l.abducens_nucleus`, `bs.medulla.m.pyramidal_decussation` |
| `cn` pares craneales (extraaxial) | `cn.<1-12>.<lat>.<segmento>` | `cn.7.r.nerve` |
| `sc` médula | `sc.<segmento>.<lat>.<tracto>` (patrón) · `sc.<segmento>.m.cord` | `sc.c5.r.hemicord`, `sc.c5.l.lateral_corticospinal` |
| `vasc` / `terr` | `vasc.<arteria>.<lat>.<segmento>` · `terr.<arteria>.<lat>.<sub>`; grupo `terr.vb.<lat>.*` | `vasc.mca.l.superior_division`, `terr.vb.l.basilar` |
| `pns` | `pns.<plexo>.<lat>.<elemento>` | `pns.lumbosacral.l.root_l5` |

### 2.2 Campos del registro (por región)
`id, type, name_es, name_en, parent, members?, laterality, granularity, fidelity (atlas|schematic|placeholder), status (draft|reviewed_medbot), sources[…], body_side? (contra|ipsi|bilat, solo segmentos de vía), offset_segments? (espinotalámicos [1,2]), priority? (motor, sensory, visual, brainstem_cranial, spinal, language, cerebellum, basal_ganglia, frontal_eye_field), vertebral_range? ([from,to] en sc.*.m.cord y sc.conus), aliases?, fallback_to?, deprecated?, replaced_by?, note?`.
- Raíz: `body_side_values`, `priority_values`, `status_values`, `vertebral_mapping` (regla segmento→vértebra de MedBot R5), `highlight_contract` (§3).
- **Patrones** que se expanden al cargar (no se enumeran): `sc_tract_pattern` (`sc.{level}.{lat}.{tract}`, 31 niveles × 2 lados × 16 elementos, `levels_valid` por tracto, p. ej. cuneiforme C1–T6, intermediolateral T1–L2, simpática descendente C1–L2; padre `sc.{level}.m.cord`) y `sc_midline_pattern` (`sc.{level}.m.anterior_white_commissure`). `public/registry.json` (derivado por `viewer3d/pipeline/build_registry.py`) los lleva expandidos.
- **Fallback**: si un ID no tiene geometría, el visor resalta su ancestro más cercano con geometría (o `fallback_atlas_id` del payload, §3) y emite `regionFallback{requested,used}`.
- Detalle de cada versión: `docs/registry-changelog.md`.

### 2.3 Mapeo a atlas fuente (geometría real; nada esquemático en tronco ni médula)
| Dominio | Fuente de geometría | Regla de mapeo |
|---|---|---|
| `ctx` | FreeSurfer fsaverage + DK (`aparc`) | parcela→`ctx.<lat>.<parcela>`; MMP como hijos (futuro) |
| `sub`,`cb`,`wm` | Allen HRA 3D / FreeSurfer `aseg` | tabla etiqueta→ID en pipeline |
| `bs` | **Allen HRA 3D 2020** (exterior, rojo, sustancia negra, oliva inf., pedúnculo cerebral/pirámide, pedúnculos cerebelosos, colículo sup., pretectum) + **Harvard AAN** (PAG, formación reticular mesencefálica y pontina) + **HCP-YA tract atlas** (corticoespinal pontino, lemnisco medial, espinotalámico, FLM; repartidos por nivel) | `viewer3d/pipeline/build_brainstem.py` (tabla acrónimo→ID; izq. reflejado a der.). Núcleos de pares craneales (III, IV, VI, VII, V, XII, ambiguo, solitario…) **sin fuente abierta descargable sin licencia NC** → fallback a `bs.<nivel>.m.gross` |
| `sc` | **PAM50** (Spinal Cord Toolbox, MIT): `PAM50_cord` (exterior), atlas WM/GM (tractos, astas), `PAM50_spinal_levels` (C1–S5) | `viewer3d/pipeline/build_spinal.py`; `sc.<nivel>.<lado>.<tracto>`; hemimédula = conjunto secundario `_HEMI` |
| `vasc` | BodyParts3D 4.0 (FMA) | `sources: {atlas: bodyparts3d_4.0, fma, elements}` |
| `terr` | Liu 2023 | `sources: {atlas: liu_2023_arterial_territories, label, intensity, projection}` |
| `pns`, `cn` | Z-Anatomy (pendiente) | — |

**Espacio común:** fsaverage (MNI305) en mm, convertido a three.js `(x, z, −y)`. Tronco: MNI152 → MNI305 con la inversa de la matriz MNI305→MNI152 de FreeSurfer. Médula: solo la traslación de esa transformación evaluada en la unión bulbomedular (la cizalla extrapolada a 500 mm desviaba la médula ≈9 mm) + ajuste rígido de +3.7 mm anterior medido en la unión. Ver docstrings de los scripts y `pipeline/build_spinal.check.py`.
---
## 3. Contrato de resaltado (NeuroAlgo → visor)

Alineado con la propuesta provisional de NeuroUI (`docs/03-ui-spec.md` §8: `regions[{atlas_id, role, confidence, label}]`, `camera_hint`, eventos `regionSelected/ready/error`). **NeuroAlgo es el dueño del output**; esto es la parte que consume el visor. Lateralidad en IDs = `l/r/m` (la UI localiza D/I).

```json
{
  "schema": "neuroloc.highlight/0.1",
  "registry_version": "0.3.0-draft",
  "case_id": "c-0001",
  "regions": [
    { "atlas_id": "bs.pons.r.abducens_nucleus", "role": "lesion",
      "lesion_type": "ischemic", "confidence": 0.7, "hypothesis": "h1",
      "label": "Núcleo abducens der.", "order": null },
    { "atlas_id": "terr.vb.m.basilar", "role": "candidate", "lesion_type": "ischemic",
      "confidence": 0.4, "hypothesis": "h2", "label": "Territorio basilar" },
    { "atlas_id": "bs.medulla.r.corticospinal_tract", "role": "pathway", "order": 1,
      "hypothesis": "h1", "label": "CST" },
    { "atlas_id": "sc.c1.l.lateral_corticospinal", "role": "pathway", "order": 2,
      "hypothesis": "h1" }
  ],
  "spans": [ { "atlas_id": "sc.l.lateral_corticospinal", "from": "c5", "to": "t1",
               "role": "lesion", "lesion_type": "compressive", "hypothesis": "h3" } ],
  "camera_hint": { "focus": "bs.pons.m.gross", "view": "auto" },
  "layers_hint": ["brainstem", "vessels"]
}
```
Campos:
- `role` ∈ `lesion` | `candidate` | `pathway` | `spared` (estructura explorada y normal) | `territory` (territorio `terr.*` asociado a una hipótesis; un visor que no lo soporte lo trata como `candidate`).
- `lesion_type` (lo fija NeuroAlgo con MedBot): `ischemic, hemorrhagic, compressive, neoplastic, demyelinating, inflammatory_infectious, degenerative, traumatic, vascular_malformation, metabolic_toxic, hereditary, autoimmune, unspecified`.
- `lesion_pattern` (opcional): campo **aparte** de `lesion_type` (p. ej. `focal`, `length_dependent`, `hemisection`); el visor lo ignora o lo usa solo en la leyenda, sin cambiar el estilo.
- `fallback_atlas_id` (opcional, en `regions` y `spans`): ID cargado que se resalta si `atlas_id` aún no tiene geometría o era `TBD:`; se emite `regionFallback{requested,used}`. Si falta, se cae al ancestro del registro.
- `registry_version` admite prerelease semver (`0.3.0-draft`); NeuroAlgo lo copia en la raíz y en `highlight`. El visor **ignora campos desconocidos**.
- `confidence` 0–1 (opcional; solo estilo). `hypothesis` agrupa regiones de una misma hipótesis; `order` ordena un recorrido; `label` texto UI (el visor no genera texto clínico).
- `spans`: rango de niveles medulares (`from`,`to` inclusive; `atlas_id` = patrón sin nivel `sc.<lat>.<tracto>`) para evitar listar 8 IDs.
- `camera_hint.view` ∈ `auto|lateral_l|lateral_r|anterior|posterior|superior|inferior|medial_l|medial_r`.
- Un ID desconocido nunca rompe el render: se ignora o se degrada a ancestro y se notifica.

Estilo de resaltado y API del visor (especificación original): anexo §B3.

---
## 4–5. Stack y presupuesto (resumen; detalle en el anexo §B4–B5)
- React + TS + three.js (@react-three/fiber, drei); un `.glb` por capa y LOD con `EXT_meshopt_compression` + `KHR_mesh_quantization`; atributo por vértice `_REGION` (uint16) + `mesh.extras.regions`, conjuntos secundarios en `extras.region_sets` (p. ej. `_TERR`, `_HEMI`); carga perezosa por dominio del payload; render bajo demanda.
- Presupuesto LOD por defecto (miles de tri): corteza 80, tronco ≤60, médula ≤70, vasos 60; tope visible móvil clase A ≤300 k. Medido: ver `docs/viewer3d-perf.md`.
---
## 6. Pasos siguientes
1. Licencias (solo Jose, más adelante): Brainstem Navigator / WIKIBrainStem (núcleos de pares craneales), reconfirmar PAM50 = MIT (la release no trae LICENSE), atribución CC BY-SA de HCP-YA.
2. Registro: pasar a `fidelity: atlas` los IDs `bs.*`/`sc.*` que ya tienen malla real (lista en `docs/asset-sources.md`); MedBot valida Apéndice A.
3. NeuroAlgo confirma gramática, `lesion_type`, spans y lateralidad.
4. Pipeline de assets documentado en `docs/viewer3d-pipeline.md` y en los scripts `viewer3d/pipeline/build_*.py`.
---
## Apéndice A — Regiones iniciales (resumen; lista completa en `docs/atlas-registry-draft.json`; recuentos de 0.1, ver `registry-changelog.md` para 0.2–0.3)
| Dominio | Qué incluye (nº IDs) | Fidelidad |
|---|---|---|
| `ctx` (82) | 34 parcelas DK × 2 lados + 6 lóbulos/grupos × 2 + hemisferio ×2. Lóbulos: frontal, parietal, temporal, occipital, límbico (cingulado), ínsula | atlas (DK) |
| `sub`,`wm`,`cb` (26) | tálamo, caudado, putamen, globo pálido, hipocampo, amígdala; cápsula interna (brazo ant., rodilla, brazo post.), corona radiada, cuerpo calloso; hemisferio cerebeloso, dentado, vermis | atlas / esquemático |
| `bs` (67) | mesencéfalo/puente/bulbo (gruesos) + 18 núcleos×2 (III, IV, rojo, sust. negra, PAG, VI, VII motor, V motor y sensitivo principal, vestibulares, pontinos, ambiguo, XII, solitario, espinal V, oliva inf., grácil, cuneiforme) + 14 tractos/pedúnculos×2 (corticoespinal por nivel, lemnisco medial, espinotalámico, FLM, pedúnculos cerebelosos) + altas 0.2 (corticobulbar, espinal V, simpática descendente, EW, PPRF, riMLF, tectum, fascículos III/VI/VII/XII, cocleares, reticular, decusaciones) | **atlas real** para lo que tiene malla (Allen/AAN/HCP, §2.3); resto = fallback a `bs.<nivel>.m.gross` |
| `cn` (25) | pares I–XII × 2 lados (extraaxial) + quiasma | atlas/esquemático |
| `sc` (32 + patrón) | 31 segmentos (C1–C8, T1–T12, L1–L5, S1–S5, Co1) + patrón nivel×lado×15 elementos: corticoespinal lat./ant., grácil, cuneiforme, espinotalámico lat./ant., espinocerebelosos dors./vent., rubroespinal, vestibuloespinal, reticuloespinal, asta dorsal, asta ventral, columna intermediolateral (T1–L2), hemimédula (Brown-Séquard), simpática descendente | **atlas real (PAM50)** salvo espinocerebeloso dorsal, espinotalámico anterior, intermediolateral y simpática descendente (sin etiqueta en PAM50 → fallback a `sc.<nivel>.m.cord`) |
| `vasc` (88) | ICA, ACA, MCA, PCA por segmentos y ramas principales, coroidea ant., vertebral, PICA, AICA, SCA, basilar, comunicantes, espinal anterior/posteriores, radicular magna | atlas (BodyParts3D) / esquemático (Adamkiewicz, radiculares) |
| `terr` (41) | ACA, MCA, PCA, coroidea ant., PICA, AICA, SCA, basilar, espinales | atlas (Liu 2023) |
| `pns` (56) | plexos braquial y lumbosacro (raíces, troncos/fascículos, nervios terminales) ×2 | pendiente (Z-Anatomy) |

**Grupos funcionales pendientes de MedBot** (no incluidos hasta validar): área de Broca/Wernicke, M1 por somatotopía (cara/mano/pierna), campos visuales/radiación óptica, sistemas de lenguaje y negligencia.
---
## Changelog y decisiones
- **2026-11-28 — tronco y médula reales + anexo:** §1 (tablas) y el detalle de §4–§5 pasan a `docs/02a-atlas-sources-annex.md`; §2 y §3 actualizados con las notas del registro (`docs/registry-changelog.md`: 0.2.0-draft/0.3.0-draft, `body_side`, `priority`, `vertebral_range`, `status`, patrones; contrato: rol `territory`, `fallback_atlas_id`, `lesion_type` `metabolic_toxic`/`hereditary`/`autoimmune`, `lesion_pattern` aparte, prerelease). §2.3, §6 y Apéndice A ya no dicen "esquemático propio" para tronco/médula: tronco = Allen HRA + Harvard AAN + HCP-YA, médula = PAM50 (`viewer3d/pipeline/build_brainstem.py`, `build_spinal.py`). Copia previa: `docs/_backup/02-atlas-ids.pre-annex-2026-11-28.md`.
- **2026-11-28 — §1 reescrita (búsqueda exhaustiva de atlas reales, Jose vía VP):** tablas por capa con licencia aparente (no descartan); neuroanatomy.ca no descargable; PAM50 = MIT; BodyParts3D sí tiene PICA/AICA/SCA/coroideas/talamoperforantes; nuevas primarias Harvard AAN, HRA CCF, BraVa, HCP-1065; única capa sin fuente: Adamkiewicz/radiculares/espinales posteriores. Detalle en el anexo.
- **2026-11-28 — acuerdo con NeuroAlgo (contrato v0.1):** lateralidad `l/r/m` = lado anatómico (el motor resuelve las decusaciones); se aceptan `spans`, `hypothesis` y `lesion_type`; granularidad media con fallback al ancestro en el visor; IDs que falten se listan como `TBD:` en `docs/01-data-contract.md`. `registry_version` lo mantiene Neuro3D (semver); un cambio mayor exige entrada en este changelog y aviso a NeuroAlgo y VP.
- **2026-11-28 — Fase 1 mínima (visor):** solo corteza Desikan-Killiany real (fsaverage vía TemplateFlow); tronco, médula, vasos y periférico se muestran como "capa no disponible" hasta tener fuentes reales. Visor en `viewer3d/`, pipeline en `docs/viewer3d-pipeline.md`, procedencia de assets en `docs/asset-sources.md`.
