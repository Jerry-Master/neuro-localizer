# Changelog del registro de atlas NeuroLoc

El registro máquina-legible es `docs/atlas-registry-draft.json`.
**No se edita `docs/02-atlas-ids.md` en estas entradas** (otro proceso lo reescribe). Las notas «para §2» y «para §3» de abajo son para copiar allí cuando toque.

---

## 0.4.5-draft — 2026-12-24 (Europe/Madrid)

Script idempotente: `viewer3d/pipeline/migrations/registry_0_4_5.py`. Ningún ID se borra ni se renombra. **Pendiente de revisión clínica humana.**

- `registry_version`: `0.4.4-draft` → **`0.4.5-draft`**. Regiones enumeradas: 616.
- `bs.{pons,medulla}.{l,r}.vestibular_nuclei`: malla de NextBrain (CC0). El bulbo pasa de schematic sin malla a **atlas** y pierde su `fallback_to`. La protuberancia cambia de fuente (antes Z-Anatomy).
- `ctx.{l,r}.grp_fef`: malla propia **schematic** dentro de caudalmiddlefrontal (Bedini 2023, CC BY 4.0); pierde su `fallback_to`.
- `public/registry.json` gana `cord_levels` (los `levels_valid` de los tractos medulares).
- `renderable-ids.json`: 1097 → 1101 IDs con geometría.

## 0.4.4-draft — 2026-12-09 (Europe/Madrid)

Autor: Neuro3D (backlog 3D). Script idempotente: `viewer3d/pipeline/migrations/registry_0_4_4.py`. Copia previa: `docs/_backup/atlas-registry-draft.0.4.3-draft.pre-0.4.4.json`. Ningún ID se borra ni se renombra. **Pendiente de revisión clínica humana.**

- `registry_version`: `0.4.3-draft` → **`0.4.4-draft`**. Regiones enumeradas: 616.
- **3D-F-04 · `fidelity` según la geometría que dibuja el visor.** La insignia «Esquema/Atlas» del visor lee el registro desde 2026-12-08; la regex antigua del visor y el registro diferían en 137 IDs.
  - atlas → **schematic**: `cn.1.{l,r}.nerve` (tubo procedural bajo el giro recto) y `pns.{brachial,lumbosacral}.{l,r}.plexus` (todo el SNP es procedural).
  - schematic → **atlas**: `sub.{l,r}.lateral_geniculate`, `wm.{l,r}.optic_tract`, `cn.2.m.chiasm` (BodyParts3D 4.0, capa profunda; se quita el `fallback_to` del CGL) y los núcleos de Z-Anatomy/ONA III, IV, Edinger-Westphal, VI, VII, vestibulares, cocleares, ambiguo, XII y solitario, más `bs.midbrain.{l,r}.tectum` (su malla propia es el colículo inferior de Z-Anatomy). Se corrige `sources`.
  - Cápsula interna (3 brazos × 2 lados): sigue **schematic** (malla real de BodyParts3D partida por un corte heurístico); fuente corregida a BodyParts3D.
  - Las otras ~98 diferencias son IDs sin malla propia (subdivisiones corticales FEF/M1–S1 pierna/labios calcarinos/Wernicke, grupos `sc.*.m.cord`, ramas del V y VIII, territorios y vasos sin malla): schematic es correcto y no se ve.
- **3D-F-01 · geometría propia (esquemática) para IDs que usaban la del padre.** Fidelity schematic; fuentes con la receta de cada esquema.
  - Tronco (`viewer3d/pipeline/bs_schematic.py`): `bs.pons.{l,r}.pontine_nuclei` (base del puente de Allen sin el corticoespinal de HCP), `bs.midbrain.m.scp_decussation` (PCS de Allen → línea media ventral al núcleo del IV → núcleo rojo contrario), `bs.midbrain.m.trochlear_decussation` (núcleo del IV → velo medular superior → raíz contraria de Z-Anatomy).
  - Patrón medular (`viewer3d/pipeline/build_spinal.py`, máscaras derivadas de PAM50): `mesh_levels` explícitos — `descending_sympathetic` C1–T1, `dorsal_spinocerebellar` C1–L2, `anterior_spinothalamic` C1–L5, `sacral_parasympathetic` y `onuf` S2–S4 — con `mesh_note`. Se quitan `fallback_to_template`, `fallback_kind` y `beyond_mesh_fallback` del parasimpático sacro y de Onuf (ya tienen malla S2–S4).
  - `renderable-ids.json`: 969 → 1097 IDs con geometría.

## 0.4.3-draft — 2026-11-29 (Europe/Madrid)

Autor: Neuro3D (NeuroLoc 0.4.0). Pedido: geometría para las estructuras del tronco que usan las reglas y vías del visor. Script idempotente: `viewer3d/pipeline/migrations/registry_0_4_3.py`. Copia previa: `docs/_backup/atlas-registry-draft.0.4.2-draft.pre-0.4.3.json`. Ningún ID previo se borra ni se renombra. **Pendiente de revisión clínica humana** (posiciones esquemáticas aproximadas).

- `registry_version`: `0.4.2-draft` → **`0.4.3-draft`**. Regiones enumeradas: 606 → **616** (+10). `public/registry.json`: 1763 IDs.
- **Nuevos:** `bs.pons.{l,r}.locus_coeruleus`, `bs.medulla.{l,r}.dorsal_motor_nucleus_vagus`, `sub.{l,r}.medial_geniculate`, `bs.medulla.m.area_postrema`, `bs.{midbrain,pons,medulla}.m.raphe_nuclei`.
- **Con malla de atlas (fidelity atlas):** `sub.{l,r}.vpl`, `sub.{l,r}.vpm`, `sub.{l,r}.subthalamic_nucleus`, `sub.{l,r}.medial_geniculate` (Allen HRA 3D 2020); `bs.{pons,medulla}.{l,r}.spinal_trigeminal_tract` (parte intraaxial de la raíz del V de Z-Anatomy/ONA); `bs.medulla.{l,r}.dorsal_motor_nucleus_vagus` (Z-Anatomy). Se quita su `fallback_to`.
- **Con malla esquemática anclada** (`viewer3d/pipeline/bs_schematic.py`): locus coeruleus, PPRF, riMLF, FLM bulbar, núcleos espinal/sensitivo principal/motor del V, grácil y cuneiforme, simpática descendente, corticobulbar y trigeminotalámico ventral (3 niveles), fascículos III/VI/VII/XII (tubo por el trayecto intraaxial de Z-Anatomy), decusaciones piramidal y del lemnisco, rafe y área postrema.
- **Patrón medular:** `intermediolateral_column` (T1–L2) con malla = mitad lateral de la zona intermedia de PAM50.
- **Capa profunda:** segundo afín (ICP por estructura) de BodyParts3D contra Allen HRA (tálamo, caudado, putamen, pálido, cuerpo calloso, cerebelo): antes quedaba ~15–20 mm baja respecto al tronco y MNI.

## 0.4.2-draft — 2026-11-28 (Europe/Madrid)

Autor: Neuro3D. Pedido: unificar siglas vasculares en español en textos visibles, e IDs de atrapamiento + padre medial de la cola (NeuroAlgo). Script idempotente: `viewer3d/pipeline/migrations/registry_0_4_2.py` (rutas vía `pipeline/paths.py`). Copia previa: `docs/_backup/atlas-registry-draft.0.4.1-draft.pre-0.4.2.json`. No se hace commit. Ningún ID previo se borra ni se renombra.

### Versión y recuento

- `registry_version`: `0.4.1-draft` → **`0.4.2-draft`**.
- Regiones enumeradas: **597 → 606** (+9). `public/registry.json`: 1753 IDs.
- Segunda ejecución: 0 altas, 0 `name_es` cambiados (idempotente).

### 1) Siglas en español (textos visibles)

En `name_es`, `label_short` y notas, sin tocar IDs ni `sources` ni `name_en`:

| Inglesa | Española |
|---|---|
| MCA | ACM |
| ACA | ACA (sin cambio) |
| PCA | ACP |
| ICA | ACI |
| PICA | ACPI |
| AICA | ACAI |
| SCA | ACS |

Ejemplo: «Territorio MCA izq.» → «Territorio ACM izq.». También «(PICA+AICA)» → «(ACPI+ACAI)». **30 `name_es`**, 24 `label_short` y 12 notas. No se sustituyó «BA» de las áreas de Brodmann (BA 8, BA 44/45, BA 47). No había usos de BA/VA como arteria en los textos visibles (ya estaban «A. basilar», «A. vertebral»).

### 2) IDs nuevos (NeuroAlgo), adaptados a la gramática

Los nervios existentes son `pns.brachial.{l,r}.{median,ulnar,radial}` (no `pns.{l,r}.median`). Los sitios de atrapamiento se cuelgan de esos padres: `pns.brachial.<lat>.<nervio>.<sitio>`. Todos `fidelity: schematic`, sin malla (`fallback_to` = el nervio), `label_short` ≤ 14:

- `pns.brachial.{l,r}.median.carpal_tunnel` — «Túnel carpiano»
- `pns.brachial.{l,r}.ulnar.cubital_tunnel` — «Túnel cubital»
- `pns.brachial.{l,r}.ulnar.guyon_canal` — «Canal de Guyon»
- `pns.brachial.{l,r}.radial.spiral_groove` — «Canal espiral»

Padre de línea media de la cola: **`pns.m.cauda_equina`** (ID pedido por NeuroAlgo; excepción de lat en 2.ª posición, como `sc.conus`). Se asigna como `parent` de `pns.cauda_equina.{l,r}.group` **sin cambiar esos IDs**.

### Notas para §2 de `02-atlas-ids.md`

- Gramática de sitios de atrapamiento: `pns.brachial.<lat>.<nervio>.<sitio>`.
- Excepción `pns.m.cauda_equina` (línea media).
- Textos visibles usan siglas en español (ACM, ACP, ACI, ACPI, ACAI, ACS).

---

## 0.4.1-draft — 2026-11-28 (Europe/Madrid)

Autor: Neuro3D. Revisión: MedBot ronda 3 (`docs/medical-review.md`, *atlas-registry 0.4.0-draft — revisión MedBot (ronda 3)*) + etiquetas cortas de NeuroDesign (`docs/04-design-system.md` v0.2 y terminología MedBot §3.4). Script idempotente: `viewer3d/pipeline/migrations/registry_0_4_1.py` (rutas vía `pipeline/paths.py`). Copia previa: `docs/_backup/atlas-registry-draft.0.4.0-draft.pre-0.4.1.json`. No se hace commit. No se regeneran GLB.

### Versión y recuento

- `registry_version`: `0.4.0-draft` → **`0.4.1-draft`**. Minor de parche: ningún ID se borra ni se renombra.
- Regiones enumeradas: **595 → 597** (+2 grupos `sub.{l,r}.subthalamus`, para dar un padre correcto al STN). `public/registry.json`: 1744 IDs + mapa `label_short`.
- Segunda ejecución: 0 altas (idempotente). La migración valida `label_short` (≤ 14 caracteres sin el lado; prohíbe «M1» salvo prefijo ACM y prohíbe «Wallenberg») y falla si alguna se pasa.

### A) MedBot ronda 3

1. Se retira `parent: bs.pons.m.gross` de `cn.5.{l,r}.nerve` y `cn.8.{l,r}.nerve`. En su lugar, `fallback_to: bs.pons.m.gross` con **`fallback_kind: display_approx`** (aproximación solo de visualización; el V y el VIII extraaxiales no son partes del puente). El VIII anota que lo ideal sería la unión / ángulo pontocerebeloso (no hay ID de unión).
2. STN: deja de poder colgar del tálamo. Nuevo padre `sub.{l,r}.subthalamus` (grupo del subtálamo / diencéfalo ventral). `fallback_to: bs.midbrain.m.gross` con `fallback_kind: display_approx` (vecino tosco mesencéfalo rostral).
3. Trigeminotalámico ventral: `fallback_to` pasa al **lemnisco medial** del mismo nivel y lado (`display_approx`), no al espinotalámico. En puente/mesencéfalo el espinotalámico queda como `fallback_to_secondary`. En el bulbo, `body_side: contra` se mantiene con nota de que el tracto aún cruza (aproximación).
4. FLM bulbar: `fallback_to: bs.medulla.m.gross` (nivel correcto, grosero). Ya no apunta al FLM pontino.
5. No se crea un grupo `vestibular_complex`; bastan las notas cruzadas.
6. FEF: se confirma / mantiene el fallback a **`caudalmiddlefrontal`** (no `superiorfrontal`). Nota: «parte posterior del giro frontal medio en la unión con el surco precentral (⚑ variable)». `fallback_kind: display_approx`. `geometry_todo` apunta un TODO: banda de vértices en esa unión cuando `build_cortex.py` lo permita; no se regeneran los glb. Se corrige `priority_note` (ya no dice que no hay región FEF).
7. Wernicke: recorte operativo (criterio MedBot ⚑, sin referencia publicada) documentado en `geometry_todo`: universo `superiortemporal` por detrás del margen posterior de Heschl; cascarón `bankssts` detrás del mismo plano; **sin** `transversetemporal` (ni supramarginal / parietal inferior). Solo metadato/TODO; no se regeneran glb.
8. Onuf: fallback a **asta ventral** del mismo nivel. Parasimpático sacro: fallback al **segmento medular** (no hay IML sacro en la malla; no caer a Onuf). `levels_valid` se mantiene `[s2, s4]`. Geometría PAM50 hasta S2; S3–S4 marcados como aproximación de visualización (`mesh_levels`, `beyond_mesh_fallback`).

`fallback_kind_values: ["display_approx"]` en la raíz. Los fallback a un ancestro o grupo propio no llevan la etiqueta.

### B) `label_short` y nombres

- Campo `label_short` (máx. 14 caracteres **sin** el lado) en las 597 regiones enumeradas y en las plantillas de los patrones medulares (1744 IDs en `public/registry.json`, mapa de primer nivel `label_short`, sin cambiar la tupla `[parent, name_es, members?]` que consume `registry.ts`).
- Corteza motora: **«C. motora»**, nunca «M1» (homógrafo del segmento ACM M1; ese sí puede ir como «ACM M1»).
- **«Bulbo lateral»**, sin Wallenberg (el epónimo implica infarto).
- Otros nombres `name_es` corregidos según MedBot §3.4:
  1. «Par craneal 5 (Trigémino)» (y el resto I–XII) → «Nervio trigémino (V)», etc.
  2. «Precentral» / «Poscentral» → «Corteza motora primaria (giro precentral)» / «Corteza somatosensitiva primaria (giro poscentral)».
  3. «Médula espinal (completa)» → «Médula espinal».
  - Además (mismo párrafo del doc): «Pars opercular/triangular» → «Porción opercular/triangular» (y orbitaria).

### Notas para `docs/02-atlas-ids.md` y `02a`

No se han editado esos ficheros en esta pasada (02 sigue siendo de otro proceso). Cuando se reescriban, llevar a §2:

- Nuevos campos de región: `label_short`, `fallback_kind` (`display_approx`), `fallback_to_secondary`, `geometry_todo`, y en el patrón medular `fallback_to_template`, `mesh_levels`, `beyond_mesh_fallback`.
- `parent` de `cn.5` / `cn.8` `.nerve` ya no es el puente; la geometría provisional va por `fallback_to` etiquetado.
- `name_es` de pares, pre/poscentral, médula, pars y bulbo lateral, como arriba.
- 02a (fuentes) no cambia: no hay assets nuevos ni regeneración de mallas. Los TODO de recorte (FEF, Wernicke) esperan a `build_cortex.py` (hoy solo emite parcelas DK enteras).

---

## 0.4.0-draft — 2026-11-28 (Europe/Madrid)

Autor: Neuro3D. Revisión: MedBot ronda 2 (`docs/medical-review.md`, sección *atlas-registry 0.2.0-draft — revisión MedBot (ronda 2)*). Script idempotente: `viewer3d/pipeline/migrations/registry_0_4_0_medbot_r2.py` (rutas vía `pipeline/paths.py`). Copia previa: `docs/_backup/atlas-registry-draft.0.3.0-draft.pre-0.4.0.json`. No se tocó UI, App, `layers.ts`, assets ni otros scripts del pipeline.

### Versión y recuento

- `registry_version`: `0.3.0-draft` → **`0.4.0-draft`**. Minor aditivo: ningún ID de 0.3 se borra ni se renombra.
- Regiones enumeradas: **549 → 595** (+46, `status: draft`, `fidelity: schematic` salvo donde se indica). `public/registry.json`: 1742 IDs (patrones medulares expandidos; Onuf y parasimpático sacro se expanden en la plantilla).
- La segunda ejecución del script no añade regiones ni cambia fidelidades (idempotente).

### Respuestas de MedBot (ronda 2) aplicadas

- **Cocleares:** `body_side: ipsi`. Vacío (no `bilat`) en riMLF, tectum / colículo superior / pretectum, formación reticular (ARAS) y vermis.
- **Vestibulares:** se conservan los dos IDs (puente y bulbo) como tramos rostral y caudal del mismo complejo, con notas cruzadas. Wallenberg usa el bulbar. v1 no subdivide los 4 núcleos.
- **`lateral_group`:** miembros como se propusieron (núcleo/tracto espinal V, simpática descendente, ambiguo, PCI, espinotalámico, vestibulares bulbares). Sin cocleares ni motor dorsal del X. El solitario solo como nota de hallazgo ocasional.
- **Broca:** `grp_broca` = opercular + triangular (BA 44/45), `fidelity: atlas`. Sin `parsorbitalis`.
- **Wernicke:** recorte de vértices del tercio posterior de `superiortemporal` / planum (no la parcela entera). `optional_shell: bankssts`. Sin supramarginal ni parietal inferior. `parent` y `fallback_to` = `superiortemporal` (para que el visor caiga a geometría DK).
- **Banda tronco** en M1/S1 confirmada (tira estrecha, variable). Nuevos `ctx.{l,r}.paracentral.m1_leg` y `paracentral.s1_leg` (pie y pierna distal, cara medial, ACA). `precentral.leg` / `postcentral.leg` = borde dorsomedial (cadera y muslo proximal). Fallback de los hijos paracentrales a `paracentral`.
- **Edinger-Westphal:** se mantiene `l`/`r` (pareados, no `m`) con `body_side: ipsi`.
- **Sural:** `parent` = tibial y `also_from` = peroneo común (comunicante), con nota de variabilidad.
- **Cola de caballo:** members L2–S5, sin Co1. Grupo espacial; las raíces siguen con `parent` = plexo. L1 solo en el plexo.
- **Corticoespinal anterior:** `levels_valid: [c1, t8]` y nota de extinción ≈T6–T8, variable (no un corte rígido).
- **`vertebral_range`:** `display_prefix: "≈"`, `tolerance: "±1"`, `display_template` y `vertebral_range_display` en cada segmento y en el cono (p. ej. `≈T5–T6 (±1), variable`). C5–C6 siguen 1:1 (el desplazamiento opcional C5≈C4–C5 no se aplicó). `sc.conus [t12, l1]` es la *ocupación*, no la terminación (≈L1–L2).
- **FLM** pontino y mesencefálico: `priority: brainstem_cranial` (body_side ipsi se conserva).

### Altas (orden MedBot)

1. `sub.{l,r}.vpl` y `vpm` (parent/fallback: tálamo).
2. Vía visual: `wm.{l,r}.optic_tract`; `sub.{l,r}.lateral_geniculate` (fallback tálamo); `wm.{l,r}.optic_radiation` (grupo) + `optic_radiation_meyer` (campo superior) + `optic_radiation_parietal` (campo inferior); `ctx.{l,r}.pericalcarine.{superior,inferior}_bank` (fallback a pericalcarine).
3. `cn.5.{l,r}.{gasserian_ganglion,v1,v2,v3}` (parent/fallback: nervio V).
4. Parasimpático sacro S2–S4 y núcleo de Onuf: plantillas del patrón `sc_tract_pattern` (`sacral_parasympathetic`, `onuf`, `levels_valid: [s2, s4]`), schematic, sin malla.
5. VIII dividido: `cn.8.{l,r}.cochlear` y `.vestibular` (parent/fallback: nervio VIII).
6. FEF: `ctx.{l,r}.grp_fef` (priority `frontal_eye_field`; fallback a `caudalmiddlefrontal`).
7. STN: `sub.{l,r}.subthalamic_nucleus` (body_side contra, hemibalismo).
8. Trigeminotalámico ventral por nivel: `bs.{midbrain,pons,medulla}.{l,r}.ventral_trigeminothalamic_tract` (body_side contra; fallback al espinotalámico del mismo nivel, que sí tiene malla).
9. FLM bulbar: `bs.medulla.{l,r}.medial_longitudinal_fasciculus` (fallback al FLM pontino).
10. **Músculos / miotomas:** no se añaden al atlas (tabla del motor, NeuroAlgo).

Las altas de corteza (bancos de V1, FEF, paracentral.*_leg, Wernicke) se resuelven por fallback al ancestro con malla DK. sub/wm dependen de la capa `deep` (aún sin `url`). A `cn.5.{l,r}.nerve` y `cn.8.{l,r}.nerve` se les asignó `parent: bs.pons.m.gross` (IDs intactos) para que V1–V3, Gasser y el VIII partido caigan a geometría del puente mientras no haya malla de pares.

### Fidelidad `schematic` → `atlas` (solo IDs con malla real)

Fuente: `docs/asset-sources.md`, sección *IDs con malla real*. **Los que solo existen por fallback no se tocan.**

- **44 `bs.*`** (Allen / AAN / HCP) listados en esa sección.
- **Patrón medular PAM50:** las plantillas `lateral_corticospinal`, `anterior_corticospinal`, `fasciculus_gracilis`, `fasciculus_cuneatus`, `lateral_spinothalamic`, `ventral_spinocerebellar`, `rubrospinal`, `vestibulospinal`, `reticulospinal`, `dorsal_horn`, `ventral_horn` y `hemicord` pasan a `fidelity: atlas`. Siguen schematic: `dorsal_spinocerebellar`, `anterior_spinothalamic`, `intermediolateral_column`, `descending_sympathetic`, Co1, Onuf y parasimpático sacro.
- **48 `vasc.*`** con malla BodyParts3D (los segmentos de ICA/vertebral/basilar que caen al `*.group` se quedan como estaban).
- **`terr.*` con fuente Liu y sin `fallback_to`:** ninguno seguía en schematic (ya eran atlas en 0.3). Las divisiones ACM/ACA medial frontoparietal (solo fallback) permanecen schematic.

### Notas para §2

- Nuevos sufijos: `paracentral.m1_leg|s1_leg`, `pericalcarine.{superior,inferior}_bank`, `grp_fef`, `cn.5.{gasserian_ganglion,v1,v2,v3}`, `cn.8.{cochlear,vestibular}`, `sub.{vpl,vpm,lateral_geniculate,subthalamic_nucleus}`, `wm.optic_tract|optic_radiation|optic_radiation_meyer|optic_radiation_parietal`, `bs.*.ventral_trigeminothalamic_tract`, `bs.medulla.*.medial_longitudinal_fasciculus`.
- Campo opcional `also_from` (sural), `optional_shell` (Wernicke), `vertebral_range_display`.
- Wernicke cambió de `parent` (lóbulo temporal → `superiortemporal`); el ID no cambia de significado.

### Qué no se ha hecho

- No se editó `docs/02-atlas-ids.md`, UI, App, `layers.ts` ni assets.
- No se añadieron músculos ni un dominio `myo`.
- No se aplicó el ajuste opcional C5≈C4–C5 / C6≈C5–C6.

### Lo que queda para MedBot

1. Confirmación de las altas nuevas (VPL/VPM, vía visual y bancos de V1, V1–V3/Gasser, VIII partido, FEF, STN, trigeminotalámico, FLM bulbar, Onuf / parasimpático sacro) y de los `fallback_to` que no son ancestro estricto (trigeminotalámico → espinotalámico del mismo nivel; FLM bulbar → FLM pontino).
2. ¿Hace falta un grupo `vestibular_complex`, o bastan las notas cruzadas?
3. FEF: ¿el fallback a `caudalmiddlefrontal` es aceptable, o preferís `superiorfrontal` / una banda propia?
4. Límites exactos del recorte de Wernicke (vértices) cuando haya geometría propia.
5. Onuf / parasimpático sacro: la malla PAM50 actual cubre sobre todo C1–S2; S3–S4 no tienen geometría todavía.

---

## 0.3.0-draft — 2026-11-28 (Europe/Madrid)

Autor: Neuro3D (dueño del registro). Scripts idempotentes: `viewer3d/pipeline/migrations/registry_0_3_0_terr.py` y `registry_0_3_0_vasc.py`. Copia previa: `docs/_backup/atlas-registry-draft.0.2.0-draft.pre-0.3.0.json`.

### Versión y recuento

- `registry_version`: `0.2.0-draft` → **`0.3.0-draft`**. Minor aditivo: no se borra ni renombra ningún ID; las 524 regiones de 0.2 siguen ahí.
- Regiones enumeradas: **524 → 549** (+25, todas `status: draft`, `fidelity: atlas`). `public/registry.json`: 1572 IDs con los patrones medulares expandidos.

### Altas

| IDs | Padre | Origen |
|---|---|---|
| `terr.mca.{l,r}.{frontal,parietal,temporal,occipital,insular}` | `terr.mca.<lat>.main` | Liu 2023 (corticales, proyectados a fsaverage) |
| `terr.pca.{l,r}.{temporal,occipital}` | `terr.pca.<lat>.cortical` | Liu 2023 |
| `terr.aca.{l,r}.medial_lenticulostriate` | `terr.aca.<lat>.territory` | Liu 2023 (profundo) |
| `terr.vb.{l,r}.territory` (grupo) | — | agrupa SCA, basilar e inferior cerebeloso |
| `terr.vb.{l,r}.basilar`, `terr.vb.{l,r}.inferior_cerebellar` | `terr.vb.<lat>.territory` | Liu 2023 (profundo) |
| `vasc.pca.{l,r}.posterior_choroidal` | `vasc.pca.<lat>.group` | BodyParts3D (FMA50658/50659) |
| `vasc.basilar.m.group` (grupo) | — | members: proximal, mid, distal_tip, pontine_perforators |

### Cambios de padre / members

- `terr.sca.<lat>.territory` → padre `terr.vb.<lat>.territory`; `terr.pica|aica.<lat>.territory` → padre `terr.vb.<lat>.inferior_cerebellar`.
- `terr.vb.m.basilar`: `members` = `terr.vb.l.basilar`, `terr.vb.r.basilar`.
- `vasc.basilar.m.{proximal,mid,distal_tip,pontine_perforators}` → padre `vasc.basilar.m.group` (antes sin padre).
- `members` actualizados en todos los padres afectados (sin referencias rotas: verificado).

### Fuentes (esquema de `sources`)

- Territorios: `{"atlas": "liu_2023_arterial_territories", "label": "MCAFL", "intensity": 7, "projection": "surface"|"volume"}` en todos los `terr.*` con geometría. Es la **única** fuente del mapeo (antes en `viewer3d/pipeline/terr_mapping.json`, eliminado).
- Vasos: `{"atlas": "bodyparts3d_4.0", "fma": "FMA…", "elements": ["FJ…", …]}` en 48 `vasc.*` (sustituye a `bodyparts3d_or_inhouse`). El lado izq. usa los elementos espejo `FJ…M` de BP3D.
- `fallback_to` + nota en IDs sin geometría propia: `terr.mca.<lat>.superior_division|inferior_division` → `terr.mca.<lat>.territory`; `terr.aca.<lat>.medial_frontoparietal` → `terr.aca.<lat>.territory`; `terr.pica|aica.<lat>.main` → `terr.vb.<lat>.inferior_cerebellar`. Notas en `vasc.ica|vertebral.<lat>.group` y `vasc.basilar.m.group` (BP3D no segmenta: los segmentos hacen fallback al grupo).

### Derivación

- `viewer3d/pipeline/build_registry.py` deriva `public/registry.json` **solo** del registro canónico (`[padre, nombre_es, members?]`, versión incluida). Sin parches paralelos.

### Notas para §2

- Nuevo prefijo de grupo `terr.vb.<lat>.*` (vertebrobasilar por lado). Los segmentos de vasos que el modelo no separa se resuelven por fallback al `*.group`, no con IDs nuevos.

---

## 0.2.0-draft — 2026-11-28 (Europe/Madrid)

Autor: Neuro3D. Revisión anatómica de origen: MedBot (`docs/medical-review.md`, sección *02-atlas-ids.md §1.2 y apéndice A + atlas-registry-draft.json*, tabla R1b). IDs adicionales: NeuroAlgo (`docs/01-data-contract.md` v0, §6 *Coordinación con Neuro3D*).

Copia previa del JSON (tras los retoques de MedBot, antes de esta ingestión): `docs/_backup/atlas-registry-draft.0.1.0-draft.pre-neuro3d-medbot-ingest.json`. Copia anterior a MedBot: `/workspace/medbot-notes/atlas-registry-draft.pre-medbot.json`.

### Versión y recuento

- `registry_version`: `0.1.0-draft` → **`0.2.0-draft`** (prerelease semver, como pide NeuroAlgo). Minor aditivo: IDs viejos conservan significado; no hay major.
- Regiones enumeradas: **417 → 524** (+107, todas `status: draft`, `fidelity: schematic` salvo `ctx.{l,r}.grp_broca`, que es un grupo sobre parcelas DK ya existentes y queda `fidelity: atlas`).
- Las 417 regiones de 0.1 pasan a `status: reviewed_medbot` (MedBot no tocó `status`; lo actualiza Neuro3D).
- `viewer3d/` no se ha tocado.

### Cambios de esquema (campos nuevos, optativos / heredados)

| Campo | Dónde | Valores | Uso |
|---|---|---|---|
| `body_side` | segmentos de vía (región o tracto del patrón) | `contra` \| `ipsi` \| `bilat` | Relación entre el **lado anatómico de la estructura** (el ID, `l/r/m`) y el **lado corporal afectado**. Reglas R1b. **No se deduce del ID.** El motor es dueño de las reglas. Omitido si no aplica o si el patrón es especial (núcleo del III, decusación piramidal). |
| `offset_segments` | espinotalámicos | `[1, 2]` | Cruce 1–2 segmentos por encima de la entrada (Lissauer). |
| `priority` | por región, si encaja en R2 | `motor`, `sensory`, `visual`, `brainstem_cranial`, `spinal`, `language`, `cerebellum`, `basal_ganglia`, `frontal_eye_field` | Orden MedBot: motora, sensitiva, visual, tronco/pares craneales, médula, lenguaje; después cerebelo, ganglios basales y campo ocular frontal. Omitido en vasos, territorios, PNS y límbico/v2. El valor `frontal_eye_field` está en el enum; **aún no hay región FEF**. |
| `vertebral_range` | cada `sc.{c1…co1}.m.cord` y `sc.conus` | `[from, to]` inclusive, códigos de vértebra en minúscula (`t12`, `l1`…) | Escala dual: se localiza por **segmento**; la vértebra se muestra como rango aproximado, variable entre individuos (±1, ⚑). Regla y tabla en `vertebral_mapping`. |
| `status` | toda región | `draft` \| `reviewed_medbot` | Las 417 de 0.1: `reviewed_medbot`. Altas 0.2: `draft`. |
| `aliases` | p. ej. `nucleus_cuneatus` | lista de strings | Alias «núcleo cuneiforme (Burdach)» (R1). |
| `highlight_contract` | raíz del JSON | ver abajo | Extensiones de contrato aceptadas (para §3). |
| `body_side_values`, `priority_values`, `status_values`, `vertebral_mapping` | raíz | — | Enums y la regla de mapeo segmento→vértebra. |

`fidelity`, `name_es` (79 vasos/territorios), `levels_valid` de `fasciculus_cuneatus` y la nota de Adamkiewicz **ya los había editado MedBot** en 0.1.0-draft; no se revierten.

### Notas para §2 (gramática y registro)

- Gramática sin cambio de contrato: `dominio.segmento(.*)`, segmentos `[a-z0-9_]+`, lateralidad `l/r/m` en posición fija por dominio (lado **anatómico** de la estructura).
- Jerarquía en `parent` / `members`, no inferida del texto del ID.
- **IDs inmutables:** ninguno de 0.1 ha cambiado de significado ni se ha reutilizado. Tibial y peroneo común **conservan su ID**; solo cambia `parent` (plexo → ciático). No se usa `replaced_by` porque no hay renombrado. Los hijos nuevos (`deep_peroneal`, `superficial_peroneal`) cuelgan de `common_peroneal`; `anterior_interosseous` del mediano; `posterior_interosseous` del radial.
- `sc.conus` y `sc.cord` son grupos sin token `l/r/m` en el ID (excepción ya presente en `sc.cord`). La comisura blanca anterior medular no se enumera: patrón `sc_midline_pattern` → `sc.{level}.m.anterior_white_commissure`.
- Bandas somatotópicas: `ctx.{l,r}.precentral.{face,hand,trunk,leg}` y `ctx.{l,r}.postcentral.{face,hand,trunk,leg}` (hijos, no parcelas DK; `fidelity: schematic`). `hand` se etiqueta «mano/brazo».
- Wernicke: `ctx.{l,r}.grp_wernicke` (grupo curado, schematic). Broca: `ctx.{l,r}.grp_broca` (grupo sobre `parsopercularis` + `parstriangularis`; fidelity atlas).
- Cola de caballo: `pns.cauda_equina.{l,r}.group`, members = raíces L2–S5; esas raíces tienen `parent` = plexo lumbosacro (igual que las braquiales).
- Patrón medular: se añade `descending_sympathetic` con `levels_valid: [c1, l2]` y `body_side: ipsi`. Los tractos del patrón heredan `body_side` / `priority`.
- Semver: cambio incompatible (redefinir un ID, quitar un campo obligatorio, romper la gramática) = **major** + aviso a NeuroAlgo y VP + entrada aquí.

### Notas para §3 (contrato de resaltado, aceptadas desde NeuroAlgo §6)

Copiar a `02-atlas-ids.md` §3 cuando se reescriba. El visor debe **ignorar campos desconocidos**.

1. **Rol `territory`**: territorios `terr.*` asociados a una hipótesis. Si el visor no lo soporta aún, tratarlo como `candidate`. Roles completos: `lesion` \| `candidate` \| `pathway` \| `spared` \| `territory`.
2. **Campo `fallback_atlas_id`** (opcional, en cada entrada de `highlight.regions` / `spans`): ancestro o ID cargado que el visor debe resaltar cuando `atlas_id` aún no existe en assets o era `TBD:`. Emitir `regionFallback{requested,used}`. Si el campo falta, el visor cae al ancestro del registro como hasta ahora. Los IDs `TBD:` de los ejemplos de NeuroAlgo **ya existen** en 0.2.0-draft (mapeo abajo), así que el motor puede emitir el ID final y omitir el fallback para esos casos.
3. **`lesion_type` extra** (polineuropatía / NMJ y afines): `metabolic_toxic`, `hereditary`, `autoimmune`. Se suman al enum previo (`ischemic`, `hemorrhagic`, `compressive`, `neoplastic`, `demyelinating`, `inflammatory_infectious`, `degenerative`, `traumatic`, `vascular_malformation`, `unspecified`). Enum completo en `highlight_contract.lesion_type_full`.
4. **`lesion_pattern`** es un **campo aparte** (no un valor de `lesion_type`): p. ej. focal, dependiente de longitud, hemisección. El visor lo **ignora** o lo usa **solo en la leyenda**; no cambia el estilo de resaltado.
5. **`registry_version`** admite prerelease semver (`0.2.0-draft`). El output de NeuroAlgo lo copia en la raíz y en `highlight`.

### Mapeo de IDs pedidos por NeuroAlgo (`TBD:` → ID final)

La gramática ya coincidía; no ha hecho falta rebautizar. Se crean ambos lados (`l` y `r`) aunque el ejemplo solo usara uno.

| ID pedido (NeuroAlgo §6) | ID final en el registro | Notas |
|---|---|---|
| `TBD:bs.medulla.r.lateral_group` | `bs.medulla.r.lateral_group` | También `bs.medulla.l.lateral_group`. Grupo Wallenberg (members propuestos: núcleo/tracto espinal V, simpática descendente, ambiguo, PCI, espinotalámico, núcleos vestibulares bulbares). |
| `TBD:bs.medulla.r.descending_sympathetic` | `bs.medulla.r.descending_sympathetic` | También `.l`, y por nivel en mesencéfalo y puente. En médula: patrón `sc.{level}.{lat}.descending_sympathetic` (C1–L2). |
| `TBD:bs.medulla.r.vestibular_nuclei` | `bs.medulla.r.vestibular_nuclei` | También `.l`. **No duplica** ni sustituye `bs.pons.{l,r}.vestibular_nuclei` (intactos). El complejo ocupa la unión; hay entrada en ambos niveles. |
| `TBD:pns.lumbosacral.l.root_l5` | `pns.lumbosacral.l.root_l5` | Raíces **L1–S5** × ambos lados (`root_l1`…`root_s5`). MedBot pedía mínimo L2–S2; se cubre el rango más amplio de NeuroAlgo. |
| `TBD:pns.lumbosacral.l.deep_peroneal` | `pns.lumbosacral.l.deep_peroneal` | También `.r`. Parent: `common_peroneal`. |
| `TBD:pns.lumbosacral.l.superficial_peroneal` | `pns.lumbosacral.l.superficial_peroneal` | También `.r`. Parent: `common_peroneal`. |

### Altas por bloque (MedBot R1–R6)

1. **Tronco:** corticobulbar por nivel (mesencéfalo/puente/bulbo); tracto espinal del V (puente y bulbo; el núcleo ya existía); simpática descendente por nivel; Edinger-Westphal; PPRF; riMLF; tectum (grupo) + colículo superior + pretectum; fascículos intraaxiales `bs.<nivel>.<lat>.cn{3,6,7,12}_fascicle`; núcleos cocleares (un grupo dorsal/ventral en bulbo); formación reticular / ARAS (mesencéfalo y puente).
2. **Decusaciones `m`:** `bs.medulla.m.pyramidal_decussation`, `bs.medulla.m.medial_lemniscus_decussation`, `bs.midbrain.m.scp_decussation`, `bs.midbrain.m.trochlear_decussation` (opcional R1b, incluida). Comisura anterior medular: patrón `sc.{level}.m.anterior_white_commissure`.
3. **`priority`** asignado según R2 (véase esquema).
4. **Bandas M1/S1** schematic y **Wernicke** (`grp_wernicke`). Extra: grupo Broca (`grp_broca`) sobre parcelas DK.
5. **`sc.conus`** (members S1–Co1, `vertebral_range: [t12, l1]`) y **`pns.cauda_equina.{l,r}.group`**. `vertebral_range` en los 31 segmentos.
6. **Plexos:** dorsal de la escápula; interóseo anterior y posterior; raíces L1–S5; glúteo inferior; peroneo profundo y superficial; sural. Tibial y peroneo común: cambio de `parent` al ciático (IDs intactos).

### Validación (esta revisión)

JSON parsea (`python -m json.tool`). 524 IDs únicos. Todos los `parent` existen. Todos los `members` existen.

### Dudas que quedan para MedBot

1. **`body_side` especial:** se omitió (con nota) en el núcleo del III y en la decusación piramidal, y también en riMLF/tectum (mirada vertical a menudo bilateral), núcleos cocleares, formación reticular y vermis. ¿Asignar `bilat` o dejarlo vacío?
2. **Núcleos vestibulares en puente y bulbo:** ¿es correcto tener ambos, o un único ID de unión y el otro como alias/`replaced_by`?
3. **Miembros de `lateral_group`:** lista propuesta arriba. ¿Incluir solitario o cocleares? ¿Excluir alguno?
4. **Límites de Wernicke:** ¿solo STG posterior / planum, o también `bankssts` / supramarginal? ¿Aceptáis el grupo Broca?
5. **Bandas M1/S1:** ¿límites de la banda tronco (no estaba en face/hand/leg de R2)? ¿La pierna debe ser también hija de `paracentral`, o basta la nota ACA?
6. **Edinger-Westphal:** se usó laterality `l`/`r`. ¿Preferís `m`?
7. **Sural:** `parent` = tibial (aporte medial), con nota del comunicante peroneo. ¿Mejor parent = plexo o peroneo común?
8. **Cola de caballo:** members L2–S5; L1 solo en el plexo. ¿Incluir raíces coccígeas? ¿Deberían L2–S5 tener `parent` = cauda en vez del plexo?
9. **Corticoespinal anterior:** MedBot sugiere extinción ≈T6–T8; no se ha puesto `levels_valid` todavía.
10. **`vertebral_range` interpolado** a partir de los rangos agrupados de R5: ¿validáis la tabla segmento a segmento?
11. **Pendiente v1 / v1.5 no creado aquí** (lo señaló MedBot o NeuroAlgo, fuera del brief de esta pasada): VPL/VPM, CGL, tracto óptico, radiación (Meyer / parietal), FEF, núcleo subtalámico, parasimpático sacro S2–S4, Onuf, FLM en bulbo, trigeminotalámico ventral, ramas V1/V2/V3, VIII coclear vs vestibular, dominio de músculos. ¿Prioridad para la siguiente minor?

### Qué no se ha hecho

- No se editó `docs/02-atlas-ids.md`.
- No se tocó `viewer3d/`.
- No se contactó a autores externos.
- No se añadieron IDs de vía visual, FEF, subdivisiones talámicas ni dominio muscular.
