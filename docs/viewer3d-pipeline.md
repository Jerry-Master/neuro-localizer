# Visor 3D — pipeline de assets (Fase 1 mínima)

**Estado:** corteza Desikan-Killiany real + territorios arteriales (Liu 2023). Tronco/médula/vasos/periférico pendientes de fuentes reales (otro proceso). PROTOTIPO, no apto para uso clínico.

## Comandos (desde `viewer3d/`)
```
npm ci
RAW_DIR=../atlas npm run assets   # = bash pipeline/build_all.sh: fetch + sha256 + migraciones + capas + registry + verificación
                                  # (RAW_DIR: carpeta de atlas, relativa a viewer3d/, admite ~ y espacios; por defecto pipeline/raw)
npm run dev        # http://127.0.0.1:5173
npm run build && npm run preview   # http://127.0.0.1:4173
npm run shots      # capturas en screenshots-review/ (requiere preview en :4173)
npm run perf       # medición FPS/carga -> pipeline/out/perf-results.json (ver docs/viewer3d-perf.md)
```

**Reproducibilidad completa (versiones, URLs de cada atlas, sha256, pasos manuales, determinismo): `viewer3d/pipeline/README.md`.** Los atlas originales no van al repo.

## Pasos
1. `pipeline/fetch_raw.sh`: descarga de TemplateFlow `tpl-fsaverage` las superficies pial (41k y 10k vért./hemi) y la anotación Desikan-Killiany (`label.gii`) → `RAW_DIR` (por defecto `pipeline/raw/`), con verificación sha256 (`pipeline/raw.sha256`).
2. `pipeline/build_cortex.py` (numpy + nibabel): lee la superficie y las etiquetas; RAS mm → Y-up de three.js `(x, z, -y)`; recalcula normales; escribe un GLB por densidad con **una primitiva por hemisferio** y el atributo de vértice **`_REGION` (uint16)**, que es el índice en `mesh.extras.regions` (lista de `atlas_id`). `unknown` y `corpuscallosum` (pared medial) → `ctx.<lat>.hemisphere`.
3. `gltf-transform meshopt … --level medium`: EXT_meshopt_compression + KHR_mesh_quantization. Se conserva `_REGION`.
4. **Territorios (Liu 2023)** — `pipeline/terr_lib.py` (el mapeo sale del registro canónico):
   - *Corticales* (ACA, ACM frontal/parietal/temporal/occipital/insular, ACP temporal/occipital): `build_cortex.py` añade a la malla de corteza el atributo `_TERR` (índice en `mesh.extras.region_sets._terr`). Muestreo del volumen a 1, 2 y 3 mm bajo la pial (voto mayoritario), solo etiquetas corticales del mismo hemisferio, relleno por vecino más cercano (EDT); fsaverage(MNI305)→MNI152 con la matriz de FreeSurfer. Afín del atlas (cabecera sin origen): `x=90-i, y=j-126, z=k-72`, verificado con centroides (impares = izq.).
   - *Profundos/infratentoriales* (lenticuloestriadas medial y lateral, coroidea ant.+talamoperforantes, coroidea post.+talamoperforantes, basilar, cerebelosa sup. e inf.): `build_territories_deep.py` → gaussiana σ 0,9 + marching cubes por etiqueta → 1 primitiva con `_REGION` → `gltf-transform simplify --ratio 0.15 --error 0.01` → meshopt.
   - **Mapeo atlas → IDs**: en el registro canónico (`docs/atlas-registry-draft.json` 0.3.0-draft), `sources: [{atlas: "liu_2023_arterial_territories", label, intensity, projection: "surface"|"volume"}]`. `terr_lib.py` lo lee al importar; `surface` → `_TERR` de la corteza, `volume` → isosuperficie. `terr_mapping.json` ya no existe. IDs nuevos y cambios de padre: ver `docs/registry-changelog.md` (0.3.0-draft).
   - Sin geometría en el atlas → fallback: `terr.mca.<lat>.superior_division`/`inferior_division` → `terr.mca.<lat>.territory`; `terr.aca.<lat>.medial_frontoparietal` → `terr.aca.<lat>.territory`; `terr.pica|aica.<lat>.main` → `terr.vb.<lat>.inferior_cerebellar`. Ventrículos (31/32) sin mapear.
5. `pipeline/build_registry.py`: `docs/atlas-registry-draft.json` → `public/registry.json` (`id → [padre, nombre_es, members?]`, `registry_version` del canónico, patrones `sc_tract_pattern` y `sc_midline_pattern` expandidos; 1572 IDs). **Sin parches**: cualquier cambio de IDs se hace en el registro canónico (con entrada en el changelog y, si es masivo, un script en `pipeline/migrations/`). El visor lo usa para el fallback.
6. **Vasos (BodyParts3D 4.0)** — `pipeline/build_vessels.py` (descarga en `fetch_raw.sh` → `raw/bp3d/`, ~600 MB, en .gitignore):
   - *Mapeo*: cada ID `vasc.*` lleva en el registro `sources: [{atlas: "bodyparts3d_4.0", fma, elements: [FJ…]}]`; el script solo lee eso. Lado izq. = elemento `FJ…M` (espejo BP3D); si BP3D no lo publica (M1 y lenticuloestriadas izq.), se refleja el derecho en x.
   - *Alineación*: ICP afín de los hemisferios cerebrales BP3D (FMA61819/FMA67292, 38 elementos) a la pial fsaverage 10k (inicialización por cajas, 40 iteraciones, correspondencias pial→BP3D para ignorar la sustancia blanca interior). Error residual: media 2,6 mm, p95 5,0 mm. Ejes BP3D (+x izq., +y posterior, +z craneal) → RAS → Y-up.
   - *Refinamiento Allen ponderado por profundidad* (3D-B-01): el ICP cortical deja la base del encéfalo ~15–20 mm baja (como le pasaba a la capa profunda). Cada vértice mezcla A (ICP cortical) y R·A (el afín contra Allen HRA de la capa profunda, `bp3d_lib.refine_to_allen`): `p' = (1−w)·A·p + w·R·A·p`, `w = dp²/(dp²+dd²)`, con `dp` = distancia a la pial fsaverage y `dd` = distancia al tronco y a las profundas de BP3D. Resultado: basilar 1–6 mm por delante del puente de Z-Anatomy en toda su altura (antes 20–30 mm por delante y 17 mm baja), AICA a ~3 mm del tronco, polígono de Willis a ~2 mm del quiasma de la capa profunda; ramas corticales sin cambio (mediana 0,2 mm). El script imprime `w` y el desplazamiento por vaso.
   - 171 k triángulos brutos → `simplify --ratio 0.21 --error 0.02` (≈36 k, LOD alto) y `--ratio 0.07 --error 0.05` (≈14 k, LOD bajo) → meshopt. Cada elemento es una componente conexa, así que `_REGION` no se mezcla al decimar.
   - Granularidad que da BP3D: ACI y vertebral son un único elemento intracraneal (los segmentos C1–C7/V1–V4 hacen fallback a `*.group`); basilar un único tronco (`vasc.basilar.m.group`). Sin geometría: `aca.a3_distal`, `mca.m3_opercular`, `mca.superior_division`, radiculares y espinales posteriores (fallback o "sin geometría"). Fuera: oftálmica, carótida común/externa.
   - Carga perezosa: la capa `vessels` solo se descarga si el payload trae `vasc.*`.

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
| `public/assets/vessels.high.glb` (capa `vessels`, se carga si el payload trae `vasc.*`) | 35 954 | 32 209 | 380 KB | — |
| `public/assets/vessels.low.glb` (LOD bajo) | 13 730 | 18 850 | 215 KB | — |
| `public/registry.json` | — | — | 131 KB | — |
| JS del visor (bundle único) | — | — | 1.24 MB | 336 KB |
Descarga inicial: corteza sola ≈1,3 MB (JS gz 336 KB + glb 974 KB) con LOD alto; caso con territorios +229 KB. Objetivo ≤2 MB ✓. Licencias: `viewer3d/public/CREDITS.md` y `docs/asset-sources.md`.

## v3 — capas profunda y periférica

- `pipeline/build_deep.py` (requiere `RAW_DIR` con `bp3d/` y la pial/Desikan fsaverage 10k): estructuras de BodyParts3D alineadas con el mismo ICP afín que los vasos; cápsula interna partida en brazos/rodilla, cerebelo en hemisferios/vermis; radiación óptica, tracto olfatorio, corona radiada y dentado como tubos/elipsoides esquemáticos anclados a referencias de Desikan. Salida: `public/assets/deep.{high,low}.glb`.
- `pipeline/build_pns.py` (sin datos crudos): esquema de raíces, cola de caballo, plexos y nervios sobre la médula ya publicada (`glb_centroids.mjs` lee los centroides de `spinal.high.glb`). Salida: `public/assets/pns.glb` (malla `pns` con `_REGION` + malla `pns_body` translúcida sin regiones, que el visor trata como contexto no seleccionable).
- **Geometría esquemática para IDs que usaban la del padre** (3D-F-01, registro 0.4.4). Tronco (`bs_schematic.py`): núcleos pontinos = racimo de elipsoides (k-medias) en la base del puente de Allen (PnBa) sin el corticoespinal de HCP; decusación del PCS = tubos del extremo rostral del PCS de Allen a la línea media (ventral al núcleo del IV) y al núcleo rojo contrario; decusación troclear = tubos del núcleo del IV por el velo medular superior a la raíz contraria de Z-Anatomy. Médula (`build_spinal.py`, `SCHEM`, máscaras PAM50 corte a corte): simpático descendente C1–T1 (zona intermedia lateral desplazada 1 mm al cordón lateral), espinocerebeloso dorsal C1–L2 (borde lateral del corticoespinal lateral llevado a la superficie), espinotalámico anterior C1–L5 (parte ventral del lemnisco espinal, 1 mm medial), parasimpático sacro y Onuf S2–S4 (elipses en la zona intermedia lateral y en el asta ventral ventrolateral dentro de la sección del cordón). Los esquemas medulares quedan fuera del tope de triángulos de PAM50 (no recortan sus haces): +5,4 k triángulos en el LOD alto y +3,9 k en el bajo.
- **Núcleos vestibulares** (`pipeline/nextbrain.py`, registro 0.4.5). Los de Z-Anatomy quedaban enteros en la protuberancia, por encima del núcleo del VI, y el bulbo tomaba prestado ese dibujo. Ahora salen de las etiquetas histológicas de NextBrain (donante P41-16, CC0). El donante no está en MNI: se lleva a nuestro tronco con una semejanza (escala 1,34) más una corrección suave, usando 8 núcleos que tienen los dos atlas; tras alinear, esos núcleos quedan a 0,3–1,4 mm de los de Z-Anatomy. Resultado: 104 mm³ por lado (los mapas de 7 T de Singh et al. 2019, doi 10.3389/fnins.2019.01425, dan unos 130), de la unión bulboprotuberancial a media oliva. Se reparten entre `bs.pons` y `bs.medulla` por el nivel de Allen. Los números de etiqueta no están publicados: se leyeron en el centro de cada región de la ontología. **La posición no está validada por un clínico.**
- **Campo ocular frontal** (`build_cortex.py`, registro 0.4.5): vértices de caudalmiddlefrontal a ≤ 14 mm del foco del metaanálisis de Bedini 2023. El foco real también toca precentral y superiorfrontal, que no se pintan. Esquemático.
- **Tractos fuera de sus niveles**: `registry.json` lleva `cord_levels` (el `levels_valid` del registro) y el visor no dibuja nada donde el tracto no existe (cuneiforme bajo T6, columna intermediolateral fuera de T1–L2…). Antes pintaba el nivel más cercano. Donde el tracto sí existe pero falta la malla (S3–S5) se sigue usando el nivel más cercano, rotulado «dibujo aproximado».
- **Anchura del tronco de Z-Anatomy/ONA frente a MNI** (3D-R-01, cerrado sin cambios). Se sospechaba que los núcleos de ONA eran más estrechos que MNI y que los esquemas anclados heredaban el error. `pipeline/check_ona_width.py` (solo lectura) compara ONA con el Allen Human Reference Atlas 2020, ambos en ICBM 2009b, lado izquierdo:

  | medida (mm) | ONA | Allen | ONA − Allen |
  |---|---|---|---|
  | oliva inferior, centroide x | −6,9 | −7,1 | −0,2 |
  | pirámide, centroide x | −2,7 | −3,1 | −0,3 |
  | bulbo z −58…−52, máx \|x\| | 10,8 | 10,0 | +0,8 |
  | puente z −36…−30, máx \|x\| | 23,2 | 20,0 | +3,2 |
  | mesencéfalo z −16…−10, máx \|x\| | 19,4 | 21,0 | −1,6 |

  La oliva está donde la pone Allen y el bulbo y el puente de ONA son algo más anchos, no más estrechos. El mesencéfalo sale 1,6 mm más estrecho, pero esa franja de Allen incluye el pedúnculo cerebral, que ONA no lleva en `bs_midbrain`. No hay un estrechamiento sistemático que corregir. Los núcleos de ONA sin equivalente en Allen (XII ±0,7, VI ±1,5, VII ±4,3 mm) no se pueden contrastar con esta fuente; si un neurólogo los ve mediales, se revisa con una referencia de núcleos de pares craneales.
- `pipeline/renderable_ids.mjs` → `pipeline/renderable-ids.json`: manifiesto de IDs con geometría; `algo/test/atlas-coverage.test.ts` falla si el motor resalta algo que no se puede dibujar. Auditoría completa: `cd algo && node scripts/coverage-audit.ts`.
