# Visor 3D — pipeline de assets (Fase 1 mínima)

**Estado:** corteza Desikan-Killiany real + territorios arteriales (Liu 2023). Tronco/médula/vasos/periférico pendientes de fuentes reales (otro proceso). PROTOTIPO, no apto para uso clínico.

## Comandos (desde `viewer3d/`)
```
npm install
npm run assets     # descarga + conversión + meshopt (reproducible)
npm run dev        # http://127.0.0.1:5173
npm run build && npm run preview   # http://127.0.0.1:4173
npm run shots      # capturas en screenshots-review/ (requiere preview en :4173)
npm run perf       # medición FPS/carga -> pipeline/out/perf-results.json (ver docs/viewer3d-perf.md)
```

## Pasos
1. `pipeline/fetch_raw.sh`: descarga de TemplateFlow `tpl-fsaverage` las superficies pial (41k y 10k vért./hemi) y la anotación Desikan-Killiany (`label.gii`) → `pipeline/raw/`.
2. `pipeline/build_cortex.py` (numpy + nibabel): lee la superficie y las etiquetas; RAS mm → Y-up de three.js `(x, z, -y)`; recalcula normales; escribe un GLB por densidad con **una primitiva por hemisferio** y el atributo de vértice **`_REGION` (uint16)**, que es el índice en `mesh.extras.regions` (lista de `atlas_id`). `unknown` y `corpuscallosum` (pared medial) → `ctx.<lat>.hemisphere`.
3. `gltf-transform meshopt … --level medium`: EXT_meshopt_compression + KHR_mesh_quantization. Se conserva `_REGION`.
4. **Territorios (Liu 2023)** — `pipeline/terr_lib.py` + `pipeline/terr_mapping.json`:
   - *Corticales* (ACA, ACM frontal/parietal/temporal/occipital/insular, ACP temporal/occipital): `build_cortex.py` añade a la malla de corteza el atributo `_TERR` (índice en `mesh.extras.region_sets._terr`). Muestreo del volumen a 1, 2 y 3 mm bajo la pial (voto mayoritario), solo etiquetas corticales del mismo hemisferio, relleno por vecino más cercano (EDT); fsaverage(MNI305)→MNI152 con la matriz de FreeSurfer. Afín del atlas (cabecera sin origen): `x=90-i, y=j-126, z=k-72`, verificado con centroides (impares = izq.).
   - *Profundos/infratentoriales* (lenticuloestriadas medial y lateral, coroidea ant.+talamoperforantes, coroidea post.+talamoperforantes, basilar, cerebelosa sup. e inf.): `build_territories_deep.py` → gaussiana σ 0,9 + marching cubes por etiqueta → 1 primitiva con `_REGION` → `gltf-transform simplify --ratio 0.15 --error 0.01` → meshopt.
   - **Mapeo atlas → IDs** y IDs nuevos (`terr.mca.<lat>.{frontal,parietal,temporal,occipital,insular}`, `terr.pca.<lat>.{temporal,occipital}`, `terr.aca.<lat>.medial_lenticulostriate`, `terr.vb.<lat>.{territory,basilar,inferior_cerebellar}`) en `terr_mapping.json`. **No se ha tocado `docs/atlas-registry-draft.json`**: `build_registry.py` fusiona esos IDs, overrides de padre (SCA→`terr.vb.<lat>.territory`; PICA/AICA→`terr.vb.<lat>.inferior_cerebellar`) y `members` (`terr.vb.m.basilar` = basilar izq.+der.) solo en `public/registry.json`. Pendiente: que el dueño del registro los incorpore.
   - Sin geometría en el atlas → fallback: `terr.mca.<lat>.superior_division`/`inferior_division` → `terr.mca.<lat>.territory`; `terr.aca.<lat>.medial_frontoparietal` → `terr.aca.<lat>.territory`; `terr.pica|aica.<lat>.main` → `terr.vb.<lat>.inferior_cerebellar`. Ventrículos (31/32) sin mapear.
5. `pipeline/build_registry.py`: `docs/atlas-registry-draft.json` → `public/registry.json` (`id → [padre, nombre_es]`, con el patrón medular expandido, 1347 IDs). El visor lo usa para el fallback.

## Contrato de asset para enchufar capas nuevas (tronco, médula…)
- Un GLB por capa (y por LOD: `high`/`low`), con mallas que llevan el atributo `_REGION` (uint16) + `mesh.extras.regions: string[]` (IDs del registro) y opcionalmente `extras.layer`.
- Mismo espacio que la corteza: fsaverage/MNI en mm, Y-up `(x, z, -y)`.
- Se activa poniendo su `url` en `viewer3d/src/viewer/layers.ts`. Mientras `url` sea `null`, los IDs de esa capa salen como "capa no disponible".
- Si el ID pedido no existe en la capa, el visor sube por el registro hasta el ancestro renderizable (fallback).

## Assets actuales
| Asset | Triángulos | Vértices | Tamaño | gzip |
|---|---|---|---|---|
| `public/assets/cortex.41k.glb` (por defecto; incluye `_TERR`) | 163 840 | 81 924 | 974 KB | — |
| `public/assets/cortex.10k.glb` (LOD bajo: `?lod=low` o `deviceMemory < 4`) | 40 960 | 20 484 | 259 KB | — |
| `public/assets/territories_deep.glb` (capa `territories`, se carga si el payload trae `terr.*`) | 40 984 | 20 520 | 229 KB | — |
| `public/registry.json` | — | — | 105 KB | 10 KB |
| JS del visor (bundle único) | — | — | 1.24 MB | 336 KB |
Descarga inicial: corteza sola ≈1,3 MB (JS gz 336 KB + glb 974 KB) con LOD alto; caso con territorios +229 KB. Objetivo ≤2 MB ✓. Licencias: `viewer3d/public/CREDITS.md` y `docs/asset-sources.md`.
