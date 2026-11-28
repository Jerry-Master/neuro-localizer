# Changelog del registro de atlas NeuroLoc

El registro máquina-legible es `docs/atlas-registry-draft.json`.
**No se edita `docs/02-atlas-ids.md` en estas entradas** (otro proceso lo reescribe). Las notas «para §2» y «para §3» de abajo son para copiar allí cuando toque.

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
