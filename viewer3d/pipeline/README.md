# viewer3d/pipeline — assets reproducibles desde los atlas originales

Todo lo que hay en `viewer3d/public/assets/*.glb` y `viewer3d/public/registry.json` se genera aquí a partir de los atlas
originales y del registro canónico `docs/atlas-registry-draft.json`. **Los atlas (raw) no van al repo.** Un solo comando:

```bash
cd viewer3d
python3 -m venv .venv && .venv/bin/pip install -r pipeline/requirements.txt     # una vez
RAW_DIR=../atlas PYTHON=.venv/bin/python bash pipeline/build_all.sh              # fetch -> build -> registry -> verificación
# equivalente: make all   |   npm run assets
```

## Requisitos
| | versión probada |
|---|---|
| Python | **3.13.5** (`pipeline/requirements.txt`: numpy 2.5.5, scipy 1.18.1, nibabel 5.5.0, scikit-image 0.26.0, trimesh 5.2.2, shapely 2.2.0, fast_simplification 0.2.0 + transitivas fijadas) |
| Node / npm | **v24.22.1 / 11.21.1** (`engines` en `package.json`); `npm ci` instala `@gltf-transform/cli` 4.5.1 (meshopt, simplify, dequantize) |
| bash | **≥ 3.2** (macOS de serie). Los `.sh` no usan bashismos 4+ ni opciones solo GNU; pasan `shellcheck --shell=bash` y `bash -n` con bash 3.2.57 |
| Herramientas | `curl`, `unzip`, `awk`, y `shasum -a 256` (macOS) o `sha256sum` (Linux) |
| Navegador | solo para `npm run perf` / `npm run shots`: Chrome/Chromium (`CHROME=/ruta` para forzarlo) |
Espacio: ≈1,2 GB de atlas (BodyParts3D 870 MB) + intermedios en `pipeline/out/` (ignorado por git).

## Carpeta de entrada (RAW_DIR)
Orden de prioridad: `--raw DIR` → variable `RAW_DIR` → por defecto `viewer3d/pipeline/raw`.
- **Una ruta relativa se resuelve desde `viewer3d/`** (donde corre `npm`/`make`): `RAW_DIR=../atlas` es `<repo>/atlas` (ya en `.gitignore`).
- Se expande `~` y se admiten espacios: `RAW_DIR=~/Desktop/neuro-localizer/atlas`, `RAW_DIR="$HOME/Mi Carpeta/atlas"`.
- La regla vive en un solo sitio por lenguaje: `pipeline/paths.py` (`raw_dir()`, `REPO`, `VIEWER`, `PIPELINE`, `OUT`, `ASSETS`, `REGISTRY`, `REGISTRY_PUBLIC`) y `pipeline/lib.sh` (`resolve_raw`, `sha256_of`). Los scripts nuevos deben usar `from paths import raw_dir`.
- Disposición dentro de RAW_DIR: `tpl-fsaverage_*`, `liu/`, `bp3d/`, `bs_sc/` (+ `PAM50/`), `hra/`, `ona/` (+ `ona/dq/`, derivado local), `mni152/`; salida opcional `nii/` (ver «NIfTI por atlas»).

## Pasos (los ejecuta `build_all.sh`, en este orden)
1. **`fetch_raw.sh`** — descarga todo a RAW_DIR desde las URLs originales y verifica sha256 contra `pipeline/raw.sha256`. Idempotente (un fichero presente con hash correcto no se vuelve a bajar). Si una descarga falla **no aborta**: imprime un bloque `MANUAL` (URL, ruta, sha256) y sigue; termina con código 3 si falta algo. `build_brainstem.fetch.sh` es un envoltorio de `fetch_raw.sh --only bs_sc`. `--list` imprime ruta · URL · sha256 de cada fichero.
2. **`verify.py raw`** — comprueba otra vez los sha256 de RAW_DIR (`--strict` falla si difieren; sin él avisa).
3. **Migraciones del registro** (solo con `--migrate` / `MIGRATE=1`; el registro canónico ya viene migrado en git) — `migrations/registry_*.py` en orden alfabético, con rutas vía `paths.py`: `registry_0_3_0_terr.py` (territorios Liu, 0.3.0), `registry_0_3_0_vasc.py` (fuentes BodyParts3D de `vasc.*`), `registry_0_4_0_medbot_r2.py` (revisión MedBot r2, 0.4.0), `registry_0_4_1.py` (0.4.1-draft), `registry_0_4_2.py` (0.4.2-draft, cuando exista). Deben ser idempotentes; `build_all --migrate` compara el hash del registro antes/después y avisa si cambia. Son historia reproducible, no parte del build normal.
4. **Capas** (cada una → `pipeline/out/*.raw.glb` → `gltf-transform` → `public/assets/`):
   - `build_cortex.py` → `cortex.{41k,10k}.glb` (fsaverage pial + Desikan-Killiany + `_TERR`, meshopt).
   - `build_territories_deep.py` → `territories_deep.glb` (Liu 2023, marching cubes, `simplify 0.15/0.01`, meshopt).
   - `build_vessels.py` → `vessels.{high,low}.glb` (BodyParts3D, ICP afín a fsaverage + afín a Allen ponderado por profundidad, `simplify 0.21/0.02` y `0.07/0.05`, meshopt).
   - `build_deep.py` → `deep.{high,low}.glb` (BodyParts3D + Allen + esquemas). `build_pns.py` → `pns.glb` (SNP procedural, apoyado en `spinal.high.glb`). Lectura de BodyParts3D y afines: `bp3d_lib.py`.
   - `build_brainstem.py` → `brainstem.{high,low}.glb`; `build_spinal.py` → `spinal.{high,low}.glb` (proceso del tronco/médula; meshopt `--level medium`). `SKIP_BS_SC=1` los omite.
5. **`build_registry.py`** → `public/registry.json` derivado **solo** del registro canónico (sin parches paralelos).
6. **`verify.py outputs`** — compara con `pipeline/expected.json` (ver «Determinismo»).
7. *(opcional, `--nii` / `NII=1`)* **`export_nii.py`** → `$RAW_DIR/nii/` (un NIfTI por atlas; ver abajo). Si falla, avisa y el build sigue.

Opciones: `--skip-fetch`, `--migrate`, `--only cortex,territories,vessels,deep,brainstem,spinal,pns`, `--strict`, `--raw DIR`, `--nii`.
Aparte: `npm run build && npm run preview` y luego `npm run shots` / `npm run perf` (capturas y rendimiento; no forman parte de `build_all`).

## NIfTI por atlas (`export_nii.py`, `make nii`)
Un `.nii.gz` por atlas (volumen entero de etiquetas uint16, qform = sform) + tablas de etiquetas `.txt` (ITK-SNAP),
`.ctbl` (3D Slicer) y `.lut` (FSLeyes), `LEEME.md` (qué es cada fichero, espacio, vóxel, fuente, nº de etiquetas y cómo abrirlo)
y `resumen.json`. Salida: `--out DIR` / `NII_DIR` / por defecto **`$RAW_DIR/nii`**. **No usa red**: solo lee RAW_DIR; si falta
una fuente, omite ese atlas, dice qué fichero falta y cómo conseguirlo, sigue con los demás y sale con código 3.
No hay dependencias nuevas (numpy, scipy, nibabel, trimesh de `requirements.txt`). Tarda ≈1 min y ocupa ≈14 MB (11 MB son la plantilla MNI152).

```bash
# macOS (bash 3.2, make de Xcode) y Linux: idéntico. Una vez, con red:
cd viewer3d
python3 -m venv .venv && .venv/bin/pip install -r pipeline/requirements.txt && npm ci
bash pipeline/fetch_raw.sh --raw ~/Desktop/neuro-localizer/atlas          # 71 ficheros (+ ona/dq/ y descompresión)
# Sin red a partir de aquí:
make nii RAW_DIR=~/Desktop/neuro-localizer/atlas                          # -> ~/Desktop/neuro-localizer/atlas/nii/
#   = .venv/bin/python pipeline/export_nii.py --raw ~/Desktop/neuro-localizer/atlas
#   opciones: ONLY=liu,desikan (--only), NII_DIR=/otra/carpeta (--out); dentro del build: build_all.sh --nii
itksnap -g ~/Desktop/neuro-localizer/atlas/nii/MNI152.nii.gz -s .../liu.nii.gz -l .../liu.txt
```
Si ya tienes los 69 ficheros anteriores, basta `bash pipeline/fetch_raw.sh --only mni152` (2 ficheros, 11 MB). Sin red:
copia `mni152/` desde otra máquina (sha256 en `raw.sha256`).

| Fichero | Contenido | Espacio | Vóxel | Etiquetas |
|---|---|---|---|---|
| `MNI152` | plantilla T1 (intensidad) | MNI152NLin6Asym (= FSL MNI152 1 mm), 182×218×182 | 1 mm | — |
| `liu` | territorios arteriales Liu 2023 nivel 1 | rejilla de `MNI152` | 1 mm | 32 |
| `aan` | PAG, mRt y PnO (Harvard AAN v2.0) | rejilla de `MNI152` | 1 mm | 5 |
| `hcp` | 8 haces HCP-1065 (CST, LM, ET, FLM × lado) | rejilla de `MNI152` | 1 mm | 8 |
| `desikan` | corteza Desikan-Killiany proyectada a la SG de MNI152 | rejilla de `MNI152` | 1 mm | 68 |
| `allen_brainstem` | 18 estructuras del tronco (Allen HRA 3D 2020) | ICBM 2009b sym, recortado | 0,5 mm | 18 |
| `ona_brainstem` | tronco, 15 núcleos y raíces III–XII (ONA) voxelizados | ICBM 2009b (ajuste ONA) | 0,5 mm | 64 |
| `pam50_tracts` | 36 haces/regiones + LCR (argmax, p ≥ 0,3) + SB/SG restantes | plantilla PAM50 enderezada | 0,5 mm | 39 |
| `pam50_levels` | segmentos medulares C1–S5 | plantilla PAM50 enderezada | 0,5 mm | 30 |
| `hra_spinal_cord` | médula C1–S5 del varón VH, voxelizada | **nativo HRA** (no MNI) | 0,5 mm | 30 |
| `bp3d_vessels` | 48 arterias `vasc.*` del visor, voxelizadas | **nativo BodyParts3D** (no MNI) | 0,5 mm | 48 |

Decisiones y limitaciones (detalle en el `LEEME.md` generado):
- **PAM50 en dos ficheros**: un vóxel no puede ser a la vez haz y nivel. Haces = argmax de los 37 mapas de probabilidad si p ≥ 0,3; el resto de la médula va a 51 (SB) / 52 (SG). Se exportan segmentos **medulares** (`PAM50_spinal_levels`), no vertebrales.
- **Sin registros inventados**: `hra_spinal_cord` y `bp3d_vessels` quedan en su espacio nativo (origen arbitrario). El ICP afín BodyParts3D→fsaverage y el anclaje de la médula HRA al bulbo que usa el visor son aproximaciones del visor y **no** se aplican aquí.
- `desikan` es una **aproximación**: fsaverage (MNI305) → MNI152 con la matriz lineal de FreeSurfer y etiqueta por vértice más cercano sobre la SG de MNI152 (k-medias de 3 clases en la máscara cerebral, ≤ 5 mm de la pial; sin tronco ni cerebelo usando Liu). La pial media de fsaverage tiene surcos anchos: rellenarla directamente caía dentro de la SB. Sin `mni152/` se usa esa banda de 3 mm (peor).
- `liu`: la cabecera original no trae origen; se usa la rejilla MNI 181×217×181 estándar (como `terr_lib.py`), copiada sin interpolar.
- `allen_brainstem`: Allen etiqueta las estructuras pares solo a la izquierda; no se refleja. IDs de Allen renumerados 1..N.
- `allen_brainstem`/`ona_brainstem` (ICBM 2009b) y `MNI152` (NLin6Asym) difieren en ~1–3 mm; rejillas distintas: en ITK-SNAP ábrelos con el propio atlas como imagen principal o usa FSLeyes/Slicer (alinean por coordenadas de mundo).
- Mallas: relleno exacto par-impar si la malla es cerrada; si no (los segmentos HRA son tubos sin tapas), cierre + relleno corte a corte. Estructuras < 0,5 mm pueden perder detalle; las pequeñas se pintan encima de las grandes.
- Nombres en español si están en el registro; si no, el de la fuente (p. ej. varios haces PAM50, estructuras de Allen, ventrículos de Liu).
- **Pendiente**: registro real de BodyParts3D/HRA a MNI (no hay uno publicado); PAM50 a MNI con SCT (`sct_register_to_template`); niveles vertebrales PAM50; Allen bilateral si se acepta el espejo; nombres en español para las etiquetas que solo tienen nombre en inglés; `.seg.nrrd` de Slicer si hiciera falta.

## Determinismo y verificación
La salida de las capas de corteza, territorios y vasos fue **bit a bit idéntica** entre una ejecución limpia en un directorio nuevo
(venv limpio, atlas descargados de cero) y los `.glb` de partida. Aun así, el sha256 de un GLB depende de las versiones de
numpy/scipy/scikit-image/meshoptimizer, así que `verify.py outputs` aplica esta regla:
1. sha256 igual → `OK exacto`.
2. Si difiere: `OK tolerancia` solo si (a) triángulos y vértices de cada GLB están dentro de **±0,5 %**, (b) el **conjunto de IDs de región** (`mesh.extras.regions` y `region_sets`) es idéntico y (c) el nº de mallas coincide; para `registry.json`, mismo nº de IDs y versión. En otro caso, falla.
`python3 pipeline/verify.py --update outputs` y `--update raw` regeneran `expected.json` y `raw.sha256` (hacerlo al cambiar una fuente o una capa a propósito).

## Fuentes
| Capa | Atlas | Origen |
|---|---|---|
| Corteza | FreeSurfer fsaverage (pial) + Desikan-Killiany | TemplateFlow `tpl-fsaverage` — https://templateflow.s3.amazonaws.com/tpl-fsaverage/ |
| Territorios | Liu et al. 2023, Arterial Atlas (JHU) | https://github.com/Chin-Fu-Liu/Arterial_Atlas (también https://www.nitrc.org/projects/arterialatlas) |
| Vasos | BodyParts3D 4.0 (DBCLS) | https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/ |
| Tronco | Allen Human Reference Atlas 3D 2020 | https://download.alleninstitute.org/informatics-archive/allen_human_reference_atlas_3d_2020/version_1/ y API `api.brain-map.org` (graph 16) |
| Tronco | Harvard AAN v2.0 (CC0) | original en Dryad (doi:10.5061/dryad.zw3r228d2, exige navegador) → **espejo canlab** fijado a commit `961d0033…` en GitHub |
| Tronco/médula | HCP-1065 tract atlas NIfTI (Yeh) | Zenodo 3627772 — https://zenodo.org/records/3627772 |
| Médula | PAM50 r20250730 (Spinal Cord Toolbox) | https://github.com/spinalcordtoolbox/PAM50/releases/tag/r20250730 |
| Médula | HRA CCF v1.2 `VH_M_Spinal_Cord.glb` | jsDelivr fijado a commit de `hubmapconsortium/ccf-releases` |
| Tronco | Open Neuroanatomy Atlas (Z-Anatomy sobre BodyParts3D) | https://openneuroatlas.net/brainstem/ (fijado por sha256; `ona.sha256`) |
| NIfTI (fondo) | MNI152NLin6Asym 1 mm, T1 + máscara cerebral (solo `export_nii.py`) | TemplateFlow `tpl-MNI152NLin6Asym` — https://templateflow.s3.amazonaws.com/tpl-MNI152NLin6Asym/ |
Licencias y créditos: `docs/asset-sources.md`, `viewer3d/public/CREDITS.md`.

## MANUAL — si un atlas no se puede bajar con el script
**Ninguna fuente exige login ni click-through hoy**: todas se descargan solas con `fetch_raw.sh`. Las dos que podrían fallar
por políticas del servidor son las de abajo; para cualquier otra, la tabla del anexo da URL, nombre y sha256.
En todos los casos: descarga el fichero, **guárdalo con el nombre y la ruta de la columna «Ruta dentro de RAW_DIR»** y vuelve a lanzar
`build_all.sh`; `fetch_raw.sh` detectará que ya está (comprobando el sha256) y seguirá.
- **BodyParts3D** (`bp3d/isa.zip`, `bp3d/partof.zip`, 4 listas `.txt`): web https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html — ficheros `isa_BP3D_4.0_obj_99.zip` y `partof_BP3D_4.0_obj_99.zip` (**renómbralos a `isa.zip` / `partof.zip`**) y `isa|partof_parts_list_e.txt`, `isa|partof_element_parts.txt` en `…/LATEST/`. Los zips se descomprimen solos en `bp3d/`.
- **Open Neuroanatomy Atlas** (`ona/*.glb`, 32 ficheros): abre https://openneuroatlas.net/brainstem/ y descarga cada GLB del tronco con el nombre de la tabla (p. ej. `bs_midbrain.glb`) en `ona/`. Comprueba con `cd RAW_DIR/ona && shasum -a 256 -c ../../pipeline/ona.sha256` (o `sha256sum -c`).
- **Harvard AAN** (si el espejo canlab desapareciera): Dryad https://datadryad.org/dataset/doi:10.5061/dryad.zw3r228d2, fichero `AAN_<PAG|mRt_L|mRt_R|PnO_L|PnO_R>_MNI152_1mm_v2p0.nii.gz` → renombrar a `bs_sc/aan/AAN_<…>.nii.gz`.
- `bs_sc/allen_structures.json` es la respuesta de una API: su sha256 puede variar sin que cambie el atlas (solo avisa).
Tras `npm ci`, `fetch_raw.sh` también genera `ona/dq/` (GLB descuantizados, derivado local; no se versiona ni se hashea).

## GLB esperados (`pipeline/expected.json`)
| Fichero (`public/`) | triángulos | regiones | sha256 |
|---|---|---|---|
| `assets/brainstem.high.glb` | 56823 | 86 | `fa6ed4530325d3838d8e1abcd7caa5347d8353369b4681c3b5b2d709b42d319a` |
| `assets/brainstem.low.glb` | 24455 | 86 | `870fe80dc2f38801ab4a456bfc493cf1d01a47b60d7915357827d222e0e9df75` |
| `assets/cortex.10k.glb` | 40960 | 86 | `1044a15a8d93e4355d6b630abb5e7b0eb682ae096f2448f3e43226a870d4208a` |
| `assets/cortex.41k.glb` | 163840 | 86 | `86ef8804d29f4408e1654778ed84a8a53b99fd596086a37356bfeaf792ba9ede` |
| `assets/spinal.high.glb` | 53965 | 508 | `7a711d89e2ae7e7c0f7788f5df7eec685c349c4c58c6ae78a37e3eea5ac508db` |
| `assets/spinal.low.glb` | 24654 | 488 | `776e3e2bb13e1b8f164ffa1f7e9e2bfc1f55b8770030cc2a22db5cca6ef79464` |
| `assets/territories_deep.glb` | 40984 | 14 | `df30e64794348b93b998990f6dc68d08e0624414fffa12f2ca5c2c1c8188a1d6` |
| `assets/vessels.high.glb` | 35954 | 48 | `d5026e27b67428684ab7de92aba5b91c89e09a23e6a3a5f66f5ed05628377889` |
| `assets/vessels.low.glb` | 13730 | 48 | `b7930b2e0f6ba8bd0dcd56761892fa382ace08cb06171c466ed9452543e8795d` |
| `registry.json` | — | 1753 IDs (0.4.2-draft) | `ca547af712296423bd7a33cfe23a0dbf6e77b8c565dcb10e2380fb4d5507a39a` |

> Filas de `spinal.*` y `registry.json` fijadas el 28-nov-2026 (registro 0.4.2-draft). Si cambian, regenerar con `python3 pipeline/verify.py --update outputs --only=<capa>`.

## Anexo: los 71 ficheros de RAW_DIR (ruta · URL · sha256)
| Ruta dentro de RAW_DIR | URL | sha256 |
|---|---|---|
| `tpl-fsaverage_hemi-L_den-10k_pial.surf.gii` | <https://templateflow.s3.amazonaws.com/tpl-fsaverage/tpl-fsaverage_hemi-L_den-10k_pial.surf.gii> | `2201cd917aae312477747c06c6a7a4a7cc8debe28b053190afbe1622ae0ee699` |
| `tpl-fsaverage_hemi-L_den-10k_atlas-Desikan2006_seg-aparc_dseg.label.gii` | <https://templateflow.s3.amazonaws.com/tpl-fsaverage/tpl-fsaverage_hemi-L_den-10k_atlas-Desikan2006_seg-aparc_dseg.label.gii> | `0d7e68e9e19c345ddc6286e1b32b706b543b965a1ef4a3cfa005901a67a80096` |
| `tpl-fsaverage_hemi-R_den-10k_pial.surf.gii` | <https://templateflow.s3.amazonaws.com/tpl-fsaverage/tpl-fsaverage_hemi-R_den-10k_pial.surf.gii> | `e1583407d0daf26c08404c5518063f25714ae06d22d71d430554f7802802d6cc` |
| `tpl-fsaverage_hemi-R_den-10k_atlas-Desikan2006_seg-aparc_dseg.label.gii` | <https://templateflow.s3.amazonaws.com/tpl-fsaverage/tpl-fsaverage_hemi-R_den-10k_atlas-Desikan2006_seg-aparc_dseg.label.gii> | `5aab7074118df85cf9654172bb829dcc0504431ae2ba6c1dca128aa3b6bbb3dc` |
| `tpl-fsaverage_hemi-L_den-41k_pial.surf.gii` | <https://templateflow.s3.amazonaws.com/tpl-fsaverage/tpl-fsaverage_hemi-L_den-41k_pial.surf.gii> | `d5610cc67b1e951bfd4c277824bd6ff8c2c02bb4cba8c8dc6fabacd47f0d85f7` |
| `tpl-fsaverage_hemi-L_den-41k_atlas-Desikan2006_seg-aparc_dseg.label.gii` | <https://templateflow.s3.amazonaws.com/tpl-fsaverage/tpl-fsaverage_hemi-L_den-41k_atlas-Desikan2006_seg-aparc_dseg.label.gii> | `6976a387b4718ddc96740a7359de85b1876b6c6550206856259fb32e766c6dec` |
| `tpl-fsaverage_hemi-R_den-41k_pial.surf.gii` | <https://templateflow.s3.amazonaws.com/tpl-fsaverage/tpl-fsaverage_hemi-R_den-41k_pial.surf.gii> | `2f047860bf243010e057a62f1d0ad49a39be3e997e0c8fb8c01ff2de277354cc` |
| `tpl-fsaverage_hemi-R_den-41k_atlas-Desikan2006_seg-aparc_dseg.label.gii` | <https://templateflow.s3.amazonaws.com/tpl-fsaverage/tpl-fsaverage_hemi-R_den-41k_atlas-Desikan2006_seg-aparc_dseg.label.gii> | `09380f2a5898abf04e83f30fc504d013f1d1fc6b4b0b3dfe1da30a900380f1ae` |
| `template_description.json` | <https://templateflow.s3.amazonaws.com/tpl-fsaverage/template_description.json> | `826b682065751d21ed23e45a4e69168582c131e5851ab91d336023f995bf307b` |
| `liu/ArterialAtlas.nii` | <https://raw.githubusercontent.com/Chin-Fu-Liu/Arterial_Atlas/main/data/Atlas/ArterialAtlas.nii> | `78ecdefd9e25e6831e24d2a0e703c984914308f5a9f1efb529bf3f7f5c4012de` |
| `liu/ArterialAtlas_level2.nii` | <https://raw.githubusercontent.com/Chin-Fu-Liu/Arterial_Atlas/main/data/Atlas/ArterialAtlas_level2.nii> | `e24036a71e66deb08c587ede6812cc0222ebbe38b26e03043f6c3c3656c3cd3a` |
| `liu/ArterialAtlasLables.txt` | <https://raw.githubusercontent.com/Chin-Fu-Liu/Arterial_Atlas/main/data/ArterialAtlasLables.txt> | `0665c99177c6dbe83ca4d6658a11a5cd428f7edb6544628c5dbecc3a34fe7233` |
| `liu/LICENSE` | <https://raw.githubusercontent.com/Chin-Fu-Liu/Arterial_Atlas/main/LICENSE> | `7abe19ec9bb73b36141b999b861d24ad855e808bafe0f81e84cce28556f6c297` |
| `bp3d/isa_parts_list_e.txt` | <https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/isa_parts_list_e.txt> | `ab7796deedd49205e77f3609a1cb8c53e2bbee14ecb5c9a6ca05227469780513` |
| `bp3d/isa_element_parts.txt` | <https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/isa_element_parts.txt> | `a3de74423f943b0d724ae8f59b3a817f87c423a544f8db98113b1980817cbeaf` |
| `bp3d/isa.zip` | <https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/isa_BP3D_4.0_obj_99.zip> | `ac7d9ab0b3d75b4c75445f0f39e3782f309bbb321d2191f449773107ae504793` |
| `bp3d/partof_parts_list_e.txt` | <https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/partof_parts_list_e.txt> | `9224080557053e6f1322f1e13ab27f0ecde0db19bb3b505f0631afad230eeebd` |
| `bp3d/partof_element_parts.txt` | <https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/partof_element_parts.txt> | `3f5f6df1028eb122b30de77c711597b6bb8e5541658e5985859fd228adbf88ea` |
| `bp3d/partof.zip` | <https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/partof_BP3D_4.0_obj_99.zip> | `1fba9424c85fafa28ccebf939fd4a6b36cce216f51ae5936f790b0419cccee11` |
| `bs_sc/allen_annotation.nii.gz` | <https://download.alleninstitute.org/informatics-archive/allen_human_reference_atlas_3d_2020/version_1/annotation.nii.gz> | `be23763c15386f2f211105f1e8144a6887e7615571229090e209b1c78355d378` |
| `bs_sc/allen_structures.json` | <https://api.brain-map.org/api/v2/data/Structure/query.json?criteria=%5Bgraph_id$eq16%5D&num_rows=all> | `3e51017b4c820ac6e7e2daec35608a75c2de795e13513c4cb8b67ba2c5a080c1` |
| `bs_sc/aan/AAN_PAG.nii.gz` | <https://raw.githubusercontent.com/canlab/Neuroimaging_Pattern_Masks/961d0033f7074ef8d6c25c6ac318d016a92bba12/Atlases_and_parcellations/2023_harvard_aan_brainstem_atlas/src/AAN_PAG_MNI152_1mm_v2p0.nii.gz> | `c2bd657f97fd1aee656f70eea83553890c7c00a8466e691246669ae4d9348c2a` |
| `bs_sc/aan/AAN_mRt_L.nii.gz` | <https://raw.githubusercontent.com/canlab/Neuroimaging_Pattern_Masks/961d0033f7074ef8d6c25c6ac318d016a92bba12/Atlases_and_parcellations/2023_harvard_aan_brainstem_atlas/src/AAN_mRt_L_MNI152_1mm_v2p0.nii.gz> | `25dcee6faf7384dea8893d9ef5ee239ff0fafb6e8f03d118ed451e17c22c6a5a` |
| `bs_sc/aan/AAN_mRt_R.nii.gz` | <https://raw.githubusercontent.com/canlab/Neuroimaging_Pattern_Masks/961d0033f7074ef8d6c25c6ac318d016a92bba12/Atlases_and_parcellations/2023_harvard_aan_brainstem_atlas/src/AAN_mRt_R_MNI152_1mm_v2p0.nii.gz> | `0491fe3e46c186cbd0c65821fef8ee68a511e5fb5685f05dd9edaf8ffea4670b` |
| `bs_sc/aan/AAN_PnO_L.nii.gz` | <https://raw.githubusercontent.com/canlab/Neuroimaging_Pattern_Masks/961d0033f7074ef8d6c25c6ac318d016a92bba12/Atlases_and_parcellations/2023_harvard_aan_brainstem_atlas/src/AAN_PnO_L_MNI152_1mm_v2p0.nii.gz> | `e34d187122dd1432d4c4cb4262b5d9fb99892873bf8e84154216e41e6ffd6a45` |
| `bs_sc/aan/AAN_PnO_R.nii.gz` | <https://raw.githubusercontent.com/canlab/Neuroimaging_Pattern_Masks/961d0033f7074ef8d6c25c6ac318d016a92bba12/Atlases_and_parcellations/2023_harvard_aan_brainstem_atlas/src/AAN_PnO_R_MNI152_1mm_v2p0.nii.gz> | `abf9eb992135b93ab55b7301c9aba9de089c00aa29109e798c6c1c065aebb4c0` |
| `bs_sc/hcp/Cortico_Spinal_Tract_L.nii.gz` | <https://zenodo.org/records/3627772/files/Cortico_Spinal_Tract_L.nii.gz?download=1> | `21c86261299f14ed966c0a1531b31326231aba733a0153523da6563e778c2ee9` |
| `bs_sc/hcp/Cortico_Spinal_Tract_R.nii.gz` | <https://zenodo.org/records/3627772/files/Cortico_Spinal_Tract_R.nii.gz?download=1> | `ba49b0ad64951a75c33dbf9d3f3ec3a4e28e8459e6408e2c5c53847322f56406` |
| `bs_sc/hcp/Medial_Lemniscus_L.nii.gz` | <https://zenodo.org/records/3627772/files/Medial_Lemniscus_L.nii.gz?download=1> | `8f917841e6dacd63166f3e5b18873287b7500ed2adffb8dcde0f2edda5ea649e` |
| `bs_sc/hcp/Medial_Lemniscus_R.nii.gz` | <https://zenodo.org/records/3627772/files/Medial_Lemniscus_R.nii.gz?download=1> | `d115421ee8b58e37a79d45a0808a29d134027c630b8e1374ec19a91f108889b0` |
| `bs_sc/hcp/Spinothalamic_Tract_L.nii.gz` | <https://zenodo.org/records/3627772/files/Spinothalamic_Tract_L.nii.gz?download=1> | `509fa1d29a40fcc9a26ca1e778c55a3b31cffdeb3b39a41087902aa76dc86b4f` |
| `bs_sc/hcp/Spinothalamic_Tract_R.nii.gz` | <https://zenodo.org/records/3627772/files/Spinothalamic_Tract_R.nii.gz?download=1> | `f42b72a27f2b8d9e9d9c8ec3a0aee4b8190214fc0139ff59d22746d1cec4c973` |
| `bs_sc/hcp/Medial_Longitudinal_Fasciculus_L.nii.gz` | <https://zenodo.org/records/3627772/files/Medial_Longitudinal_Fasciculus_L.nii.gz?download=1> | `3bc815415c53f395ab22100566e9c6198c5fafbbb25c768f777fc8c8113f85a5` |
| `bs_sc/hcp/Medial_Longitudinal_Fasciculus_R.nii.gz` | <https://zenodo.org/records/3627772/files/Medial_Longitudinal_Fasciculus_R.nii.gz?download=1> | `a3ec974748fd1e3a341b48716438e635c7ed6dbc20ee9acccfdfd02cefe5c16c` |
| `bs_sc/PAM50.zip` | <https://github.com/spinalcordtoolbox/PAM50/releases/download/r20250730/PAM50-r20250730.zip> | `8347c7a240a54e7c44ecd9cc43ef7c3c650784757bf9ed8c8bb2f8587dfc8846` |
| `hra/VH_M_Spinal_Cord.glb` | <https://cdn.jsdelivr.net/gh/hubmapconsortium/ccf-releases@b036a91aaf7234f462b1249d4a5f4fb0e982f412/v1.2/models/VH_M_Spinal_Cord.glb> | `a7858d88c2237aa7d559c4c1d638923d213d2a9f46c575dea03d6ba67a9975c0` |
| `ona/bs_midbrain.glb` | <https://openneuroatlas.net/assets/brainstem/bs_midbrain.glb> | `eac37b738304f2fdcbabd76895b0baeac58daea5e6d92abb1930e65d4c10b7ee` |
| `ona/bs_pons.glb` | <https://openneuroatlas.net/assets/brainstem/bs_pons.glb> | `e74364f806dab94f32815d49fd5eb5c39b697b315175251b54fea35009fd23a5` |
| `ona/bs_medulla.glb` | <https://openneuroatlas.net/assets/brainstem/bs_medulla.glb> | `dd01f00fd9cca6af6593a1e61ad7857afb55ad12ee228bd5a5cd44f356c72ed5` |
| `ona/bs_crus.glb` | <https://openneuroatlas.net/assets/brainstem/bs_crus.glb> | `91c00472588137285ac6b8d91fdc0ecba8b39691769af268814d3b7af6e20246` |
| `ona/bs_pyramid.glb` | <https://openneuroatlas.net/assets/brainstem/bs_pyramid.glb> | `1ceffdbd86695bbe2b5df3a58030de175807998a018b93011072f8dc5a1abf7a` |
| `ona/bs_olive.glb` | <https://openneuroatlas.net/assets/brainstem/bs_olive.glb> | `24cd9aff8827439083106cb2b110c71f59176d2b74efae1384c9f1d8d743dd05` |
| `ona/bs_superior_colliculus.glb` | <https://openneuroatlas.net/assets/brainstem/bs_superior_colliculus.glb> | `67ba93ac311146fb0e0015606f40202908dd3fe47fa4e0edbeb13bea6b4a53d8` |
| `ona/bs_inferior_colliculus.glb` | <https://openneuroatlas.net/assets/brainstem/bs_inferior_colliculus.glb> | `921bd762796077ce59b228b3733443e2603e4f8f7a0d585bb62e819f74a8265e` |
| `ona/bs_n_abducens.glb` | <https://openneuroatlas.net/assets/brainstem/bs_n_abducens.glb> | `8a4b5655254d77eec081ecc9f64d1673639a88feb6714c2213058c7f8e28b82c` |
| `ona/bs_n_accessory.glb` | <https://openneuroatlas.net/assets/brainstem/bs_n_accessory.glb> | `a38bea3d39ceaf2fd30f70c6f4cc9aa29f2fcedfeedee2657ba0bf7679e3cf34` |
| `ona/bs_n_ambiguus.glb` | <https://openneuroatlas.net/assets/brainstem/bs_n_ambiguus.glb> | `aea73d8e5001e034074f92c2115ad7bd08c819fa8066c1823331217a0bbcb91c` |
| `ona/bs_n_cochlear_ant.glb` | <https://openneuroatlas.net/assets/brainstem/bs_n_cochlear_ant.glb> | `a4df5b3399e3d38e551fe1a3c172ee993a83e9f8c802a9809654492407814017` |
| `ona/bs_n_cochlear_post.glb` | <https://openneuroatlas.net/assets/brainstem/bs_n_cochlear_post.glb> | `c60ec29b81f4f8797ca85a7ce9d40090c4c95464ee694c0de223cf8af99fa365` |
| `ona/bs_n_dorsal_vagal.glb` | <https://openneuroatlas.net/assets/brainstem/bs_n_dorsal_vagal.glb> | `0ef50778f39facadc79a88b5e6611386dd097a39b4d6fa18eb0df7619b5c5223` |
| `ona/bs_n_edinger_westphal.glb` | <https://openneuroatlas.net/assets/brainstem/bs_n_edinger_westphal.glb> | `af737e1fc3ced39baa033a5f122284273935d1ce3573cb95c9307c60041d0b0c` |
| `ona/bs_n_facial.glb` | <https://openneuroatlas.net/assets/brainstem/bs_n_facial.glb> | `2b835b55387c35296eb31ecee1ae519b08065e65decb73f168092950f0532946` |
| `ona/bs_n_hypoglossal.glb` | <https://openneuroatlas.net/assets/brainstem/bs_n_hypoglossal.glb> | `c1f639d91b7efeb40b210714f6c7ea9542c6a0c2a013328c9f6c0c68d4f01e55` |
| `ona/bs_n_inf_salivatory.glb` | <https://openneuroatlas.net/assets/brainstem/bs_n_inf_salivatory.glb> | `b708879d9b6f6b7489913d66e3a76767face1f27cb65d74be13ae217afb603ec` |
| `ona/bs_n_oculomotor.glb` | <https://openneuroatlas.net/assets/brainstem/bs_n_oculomotor.glb> | `2a6c4398f28207e31978180d98a0d8a1c381c16a128d810a71aae7a60da7dfe4` |
| `ona/bs_n_solitary.glb` | <https://openneuroatlas.net/assets/brainstem/bs_n_solitary.glb> | `d16f947f8f98c2f03c1544ce0eb207896de089f14576b34bddf49ea9423b1d97` |
| `ona/bs_n_sup_salivatory.glb` | <https://openneuroatlas.net/assets/brainstem/bs_n_sup_salivatory.glb> | `a022145657878cfbb8db87ed9da8b7ee30799f80e3540992f0352c9792861c58` |
| `ona/bs_n_trochlear.glb` | <https://openneuroatlas.net/assets/brainstem/bs_n_trochlear.glb> | `1376efeabbcc002b3c3e13eb3d4147c8e8fbae1c8f2e63d8f5cda2f849a3a0d8` |
| `ona/bs_n_vestibular.glb` | <https://openneuroatlas.net/assets/brainstem/bs_n_vestibular.glb> | `31c7b889db0c3b3e0220f49e993e5b7955b14f5e891068c9261169abfb77f83e` |
| `ona/bs_cn_abducens_nerve.glb` | <https://openneuroatlas.net/assets/brainstem/bs_cn_abducens_nerve.glb> | `bc0382ddf14a6223cdef05848927de74451572a057937ef8c66a3d71fc26b139` |
| `ona/bs_cn_accessory_nerve.glb` | <https://openneuroatlas.net/assets/brainstem/bs_cn_accessory_nerve.glb> | `575eb698e3f8d8ca11051037c6d02b6e8d86387b99b8ea680590b08cdc997bd6` |
| `ona/bs_cn_facial_nerve.glb` | <https://openneuroatlas.net/assets/brainstem/bs_cn_facial_nerve.glb> | `25ac7b56805f6293b3ee76501d85b2f3f7d9ed3be489d44166fa278bfdc4d1ea` |
| `ona/bs_cn_glossopharyngeal_nerve.glb` | <https://openneuroatlas.net/assets/brainstem/bs_cn_glossopharyngeal_nerve.glb> | `9320c1abb2a486b7e1ba34422dac112d09ec6ce9d4c339e378377e286a5efc73` |
| `ona/bs_cn_hypoglossal_nerve.glb` | <https://openneuroatlas.net/assets/brainstem/bs_cn_hypoglossal_nerve.glb> | `9f503b2f5aad56b2353f7b0dd77778b4118450d9b1cefc909e27699dfbf30b6e` |
| `ona/bs_cn_oculomotor_nerve.glb` | <https://openneuroatlas.net/assets/brainstem/bs_cn_oculomotor_nerve.glb> | `527d07378ed8aa31e22a3da040a272c3f0c698d4753cb50be084930db8503074` |
| `ona/bs_cn_trigeminal_nerve.glb` | <https://openneuroatlas.net/assets/brainstem/bs_cn_trigeminal_nerve.glb> | `92876e2756ce02d95898152c9da0658e3941d97d1e68d1187463f1b1e8cf4892` |
| `ona/bs_cn_trochlear_nerve.glb` | <https://openneuroatlas.net/assets/brainstem/bs_cn_trochlear_nerve.glb> | `20ecf2ca5db8780f8e49a73cfac1ac2a211be928bd298777f93c4d7549f1a7f1` |
| `ona/bs_cn_vagus_nerve.glb` | <https://openneuroatlas.net/assets/brainstem/bs_cn_vagus_nerve.glb> | `2fb19fcf97b91af13a5c2689021fcdcdd9023663cd7f57553325f44acdbe4768` |
| `ona/bs_cn_vestibulocochlear_nerve.glb` | <https://openneuroatlas.net/assets/brainstem/bs_cn_vestibulocochlear_nerve.glb> | `3d4491961ff82b5a10b9d581addffa1b82761926a0c6609881c6072105954f29` |
| `mni152/tpl-MNI152NLin6Asym_res-01_T1w.nii.gz` | <https://templateflow.s3.amazonaws.com/tpl-MNI152NLin6Asym/tpl-MNI152NLin6Asym_res-01_T1w.nii.gz> | `f675946c0a077e0682885c3d6085f10acb0dd22b2274a6cbbf04969c08a77258` |
| `mni152/tpl-MNI152NLin6Asym_res-01_desc-brain_mask.nii.gz` | <https://templateflow.s3.amazonaws.com/tpl-MNI152NLin6Asym/tpl-MNI152NLin6Asym_res-01_desc-brain_mask.nii.gz> | `6d540075dac093fa5070a929dc5ea52795d54cc9ab57fe1272086dc70314b428` |
