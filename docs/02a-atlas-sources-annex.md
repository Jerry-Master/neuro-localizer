# NeuroLoc — Anexo de 02-atlas-ids.md: fuentes 3D por capa (tablas completas) y detalle de stack/presupuesto

**Autor:** Neuro3D · **Creado:** 2026-11-28 · Movido desde `docs/02-atlas-ids.md` (rev. 2 de §1, §4 y §5) para que el documento principal quede corto. El contenido es el mismo que se revisó; la numeración original (§1.x, §4, §5) se conserva para que las referencias sigan valiendo. Registro vivo de procedencia: `docs/asset-sources.md`.

**Estado de integración (2026-11-28):** tronco y médula ya son mallas reales en el visor (ver §1.2 y §2.3 del doc principal): tronco = Allen HRA 3D + Harvard AAN + HCP-YA (NIfTI); médula = PAM50. Brainstem Navigator **no** se usa (su descarga exige aceptar una licencia NC/sin redistribución en NITRC; no se aceptó en nombre de nadie).

---
## A1. Fuentes de atlas/modelos 3D por capa (búsqueda exhaustiva, rev. 2)

**Criterio vigente (Jose/VP, 2026-11-28):** las licencias **no descartan** ninguna fuente por ahora (los autores se contactarán más adelante, solo Jose); se anota la **licencia aparente** y se ordena por **realismo y utilidad técnica**. No hay paquete aparte para SA. Los modelos propios son **último recurso**, justificado por capa en §1.3. Registro vivo (autor/contacto/estado de cada fuente): **`docs/asset-sources.md`**. Verificado el 2026-11-28 en las páginas indicadas (⚠ = indirecto, reconfirmar). Esta búsqueda **no descargó ni extrajo ninguna malla**; solo páginas, APIs públicas y cabeceras HTTP.
Leyenda: **BY** atribución · **SA** share-alike · **NC** no comercial · **ND** sin derivados · "malla directa" = descarga pública de OBJ/STL/GLB sin tratar volúmenes · Veredicto: ✅ usar · 🟡 usar con condiciones · 📨 pedir permiso más adelante · ⛔ descartar (solo por inviabilidad técnica o cobertura nula).

### 1.0 neuroanatomy.ca (UBC) — hallazgos
- `3D/CWbrainstemPG.html` ("Brainstem with Circle of Willis") = **iframe de Sketchfab** `sketchfab.com/models/6ae262548bfd459cbfd1ec1e137a1bd6` (autores: Connor Dunne, Curtis J. Logan [fotogrametría y anotaciones], Ishan Dixit [escáner láser], UBC; líder Dr. Claudia Krebs, HIVE/UBC Faculty of Medicine; cuenta Sketchfab `ubcmedvid`). No hay glTF/OBJ/U3D propio en el HTML.
- API pública de Sketchfab: **593 340 caras**, `isDownloadable: false`, campo `license` **vacío** → licencia de Sketchfab "todos los derechos reservados" por defecto. El sitio declara **CC BY-NC-SA 4.0** en su pie, pero no consta que cubra los modelos de Sketchfab (⚠ aclarar con autores).
- **Extracción técnica:** no hay URL de malla ni botón de descarga; los datos solo llegan por el visor embebido. Sacarlos supondría saltar la protección ⇒ **no se hizo ni se hará**. Vía legítima: contactar (anotado, **no contactado**): `ckrebs@mail.ubc.ca` (email de la página About) / `www.education.med.ubc.ca`; pedir malla original.
- **Contenido:** espécimen real (prosección) por fotogrametría + láser: **anatomía macroscópica** (tronco con polígono de Willis; versión con pares craneales etiquetados). **No** hay núcleos intraaxiales ni tractos (no se ven en un espécimen sin cortar). Útil como referencia de realismo y para pares craneales/vasos de superficie.
- Los otros 6 modelos (todos Sketchfab embebidos, licencia vacía, no descargables): Whole Brain `2df234ff…` (300 k caras), ¾ Brain `63324fd8…` (200 k), Limbic System `f201c869…` (1,79 M), **Brainstem with Cranial Nerves** `160a7a89…` (593 k), **Circle of Willis (impreso 3D)** `253381fc…` (247 k), **Optic/Visual tracts (MRI)** `03ca9ef2…` (692 k). Páginas: `3D/wholebrainPG, 3-4brainPG, limbicPG, brainstemPG, circlewillisLS, optictractsLS`. La página `3Dreconstructions` es un vídeo de YouTube (Visible Human, NLM). Veredicto global: 📨 **pedir permiso más adelante** (valiosos como referencia visual y, si se concede malla, para pares craneales/CoW/vías ópticas).

### 1.1 Tablas por capa (fuente → cobertura → formato → licencia aparente → veredicto)

**A. Corteza**
| Fuente (URL) | Cobertura | Formato | Licencia aparente | Veredicto |
|---|---|---|---|---|
| FreeSurfer fsaverage + Desikan-Killiany `aparc` (github.com/freesurfer/freesurfer; TemplateFlow `tpl-fsaverage`) | 34 parcelas/hemisferio, superficie pial | GIFTI/annot (superficie, no GLB) | FreeSurfer Software License v1.0 (Parte B; no clínico) | ✅ **primaria (ya en el visor)** |
| HCP-MMP1.0 en fsaverage (figshare 10.6084/m9.figshare.3498446) | 180 áreas/hemi | annot/GIFTI | CC BY 4.0 + términos HCP | ✅ 2.º nivel opcional |
| Harvard-Oxford / CerebrA (nist.mni.mcgill.ca/cerebra; G-Node 10.12751/g-node.be5e62) | Parcelas volumétricas | NIfTI | HO: CC BY-SA 4.0 (FSL); CerebrA: **CC0** | 🟡 alternativas |
| Julich-Brain (EBRAINS) / BigBrain 20 µm (bigbrainproject.org) | Citoarquitectónico; BigBrain: hipocampo con mallas STL/OBJ/GIFTI | NIfTI/GIFTI | CC BY-NC-SA 4.0 (⚠ vía CONP/EBRAINS) | 📨 solo si se necesita citoarquitectura/hipocampo |

**B. Profundas, sustancia blanca gruesa, cerebelo**
| Fuente | Cobertura | Formato | Licencia | Veredicto |
|---|---|---|---|---|
| **Allen HRA 3D 2020 → HuBMAP CCF `Allen_{M,F}_Brain.glb`** (cdn.jsdelivr.net/gh/hubmapconsortium/ccf-releases@main/v1.2/models/Allen_M_Brain.glb, 11,98 MB; download.alleninstitute.org/informatics-archive/allen_human_reference_atlas_3d_2020/) | 141 estructuras (profundas, cerebelo, mesencéfalo/puente/bulbo gruesos) de un donante | **GLB directo** + NIfTI | CC BY 4.0 (Allen README; CCF library page) | ✅ **primaria (malla directa)** |
| FreeSurfer `aseg`; SPL/NAC (openanatomy.org/atlases/nac/brain-2017-01.zip, >300 estructuras, 1 sujeto) | Profundas, cerebelo; SPL: hipotálamo, cerebelo parcelado | NIfTI/MRB | FreeSurfer / "3D Slicer License Part B" | 🟡 respaldo |
| SUIT (diedrichsenlab.org/imaging/suit_download.htm) | Cerebelo: lóbulos y núcleos; superficies `.gii` | NIfTI/GIFTI | CC BY-NC 3.0; colección de atlas CC BY-ND | 📨 si se quiere subdivisión cerebelosa |
| NextBrain (surfer.nmr.mgh.harvard.edu/fswiki/HistoAtlasSegmentation; ftp.nmr.mgh.harvard.edu/pub/dist/lcnpublic/dist/Histo_Atlas_Iglesias_2023/) | **333 ROI** a 0,2 mm, incluye tronco/cerebelo/profundas | NIfTI | datos originales **CC0** (https://doi.org/10.5522/04/24243835, comprobado 2026-12-23) | ✅ integrada en 0.4.5 para los núcleos vestibulares; sirve también para otros núcleos del tronco |

**C. Tronco encefálico — núcleos**
| Fuente | Cobertura | Formato | Licencia aparente | Veredicto |
|---|---|---|---|---|
| **Brainstem Navigator v1.1** (nitrc.org/projects/brainstemnavig; descarga con acuerdo, 348 MB; M. Bianciardi, MGH) | 31 núcleos + 11 subnúcleos tronco (76 etiquetas) + 10 diencefálicas; plantillas 7T in vivo, MNI | NIfTI (volumen; hay que mallar) | **NC investigación; prohíbe redistribuir etiquetas/derivados fuera de la organización**; no clínico | 📨 **primaria por realismo** (necesita permiso) |
| **Harvard AAN v2.0** (datadryad.org/dataset/doi:10.5061/dryad.zw3r228d2; E. Edlow, H. Kinney) | 18 nodos del sistema ascendente de activación (LC, DR, PAG, VTA, PBC, PnO, LDTg/PTg…), histología + DWI ex vivo, MNI 1 mm | NIfTI directo (~7 MB/etiqueta) | **CC0 1.0** (Dryad; README canlab) | ✅ **usar ya** (cubre arousal, no pares craneales) |
| **WIKIBrainStem** (fibratlas.univ-tours.fr/brainstems; Destrieux, Poupon et al., NeuroImage 2021) | **99 estructuras + 29 subestructuras** ex vivo 11,7 T (núcleos, tractos, oliva…) en espacio nativo | NIfTI + visor web | CC BY-NC-SA 4.0 | 📨 **primaria por riqueza** si Jose obtiene permiso (requiere registro a MNI) |
| **Z-Anatomy** (github.com/Z-Anatomy/Models-of-human-anatomy, `License.txt`) | Tronco, **núcleos de pares craneales**, pares III–XII, arterias del tronco (comprobado vía openneuroatlas.net/brainstem, que los exporta); nombres también en **español** | Blender/FBX → GLB (malla) | CC BY-SA 4.0 (incluye derivados BodyParts3D CC BY-SA 2.1 JP; evitar piezas NC: oído interno, riñón) | ✅ **primaria inmediata (malla; es ilustración, no atlas de RM)** |
| **Sketchfab "Cranial Nerve Nuclei"** (sketchfab.com/3d-models/cranial-nerve-nuclei-12cdb1b5e4a9424da9d24f523a3a7b98; Medical.Gallery) | Localización de núcleos de pares craneales; 800 k caras | GLB/FBX **descargable** (requiere cuenta Sketchfab) | CC BY (API Sketchfab) | 🟡 referencia/respaldo (ilustración artística) |
| Allen HRA; NextBrain; Visible Korean cabeza (zenodo.org/records/22759852: 300 STL con tronco; park93@ajou.ac.kr) | Tronco grueso / segmentos | GLB / NIfTI / **STL directo (134 MB zip)** | CC BY / ⚠ / **CC BY-NC 4.0** | 🟡 gruesos; VK 📨 |
| Scalable Brain Atlas, Duvernoy digitalizado, Ninon, BigBrain-tronco | SBA: sin atlas de tronco humano (solo HOA/FreeSurfer, mallas X3D). Duvernoy: libro de Springer, sin versión 3D abierta. "Ninon": **no localizado**. BigBrain: sin segmentar el tronco (⚠) | — | — | ⛔ sin cobertura utilizable |

**D. Tronco y médula — tractos**
| Fuente | Cobertura | Formato | Licencia | Veredicto |
|---|---|---|---|---|
| **HCP-1065/HCP842 tract atlas** (brain.labsolver.org/hcp_trk_atlas.html; Yeh, Zenodo) | Fascículos: corticoespinal, lemnisco medial/lateral, espinotalámico, FLM, tracto tegmental central, pedúnculos cerebelosos… | `.trk` streamlines + NIfTI (→ tubos) | CC BY-SA 4.0 + términos HCP | ✅ **primaria** (openneuroatlas.net ya convierte 4 de ellos a glTF: pipeline de referencia) |
| WIKIBrainStem; Z-Anatomy | Fascículos intraaxiales / TA2 | NIfTI / malla | NC-SA / SA | 📨 / 🟡 |
| Sketchfab `aandp`: Corticospinal (CC BY-NC), Spinothalamic (CC BY), Dorsal Column (CC BY-NC) | Vías didácticas, 0,8–2,7 M caras | GLB descargable (cuenta) | variable | 🟡 referencia visual |
| Sketchfab SBCVL_UCSF "White Matter Tracts (Neuroscape DTI)" (de NIH 3DPX-000760) | Tractos DTI cerebro | GLB | CC BY-NC | 📨 |
| PAM50 WM atlas (médula, tractos por nivel) | Ver E | | | ✅ |

**E. Médula espinal por niveles (sustancia gris/blanca, tractos)**
| Fuente | Cobertura | Formato | Licencia aparente | Veredicto |
|---|---|---|---|---|
| **PAM50 + atlas WM (SCT)** (github.com/spinalcordtoolbox/PAM50; spinalcordtoolbox.com/stable/overview/concepts/pam50.html; `sct_download_data -d PAM50`) | Médula + tronco inferior en MNI (ICBM152): **15 tractos WM + 3 regiones GM por lado**, niveles vertebrales y **niveles espinales** (`PAM50_spinal_levels`), línea central | NIfTI probabilístico (**no malla**) | **MIT** según el texto de licencia oficial de PAM50 (OSF) citado por gloneuro.org/credits.html; el repo GitHub no tiene LICENSE (404). Repo `neuropoly/template` y SCT: MIT/LGPL. ⚠ reconfirmar en origen | ✅ **primaria (estructura interna; hay que mallar)** — *corrige* la v0.1 ("sin licencia") |
| **HRA CCF `VH_{M,F}_Spinal_Cord.glb`** (cdn.jsdelivr.net/gh/hubmapconsortium/ccf-releases@main/v1.2/models/VH_M_Spinal_Cord.glb, 490 KB, 16 358 tri, 30 mallas; hubmapconsortium.github.io/ccf/pages/ccf-3d-reference-library.html) | Médula completa (Visible Human) | **GLB directo** | CC BY 4.0 | ✅ **geometría externa (malla directa)** |
| Z-Anatomy (TA2) | Segmentos medulares, raíces y ganglios C2–L2 (⚠ vía documentación de terceros) | Blender/GLB | CC BY-SA 4.0 | ✅ raíces/niveles; 🟡 interior |
| BodyParts3D `FMA7647 spinal cord` (+ `central canal`) | Médula entera | **OBJ directo** | CC BY 4.0 (aviso NBDC) / CC BY-SA 2.1 JP en cabeceras | 🟡 contexto |
| RADO-SCS 3.0 (zenodo.org/records/3715368; Khadka…Bikson) | **T9–T11**: sustancia blanca/gris, raíces, vasos, vértebras (STL, 112 MB) | **STL directo** | CC BY 4.0 | 🟡 detalle local T9–T11 |
| Sketchfab `mcguiret` Spinal Cord (CC BY-NC-SA), `aandp` Cauda Equina (CC BY), `barkangel` (CC BY, low-poly) | Fotogrametría/ilustración | GLB | variable | 🟡 referencia |
| Spinal Cord Toolbox `sct_example_data`, MNI-Poly-AMU, PAM50 normalized metrics (github.com/spinalcordtoolbox/PAM50-normalized-metrics, MIT) | Morfometría por nivel (áreas/diámetros) | CSV | MIT | ✅ dimensiones por segmento |
| Stroke Codex spinal (strokecodex.com), InnerBody | Visores propietarios | no descargable | propietaria | ⛔ |

**F. Vasos intracraneales (CoW, vertebrobasilar) y ramas finas/perforantes**
| Fuente | Cobertura | Formato | Licencia aparente | Veredicto |
|---|---|---|---|---|
| **BodyParts3D 4.0** (dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html; lista FMA `partof_parts_list_e.txt` revisada) | ICA, vertebral, basilar, ACA, MCA (+tronco, división esfenoidal, **rama central anterolateral = lenticuloestriadas**), PCA (+precomunicante), comunicantes ant./post., **coroidea anterior y posteriores, PICA, AICA, SCA, talamoperforantes y talamogeniculadas**, arteria perforante distal; cada una con ID FMA | **OBJ directo** (zip 99 % reducido) | CC BY 4.0 (aviso NBDC) / CC BY-SA 2.1 JP en cabeceras ⚠ | ✅ **primaria (vasos con nombre)** — *corrige* la v0.1 (sí hay PICA/AICA/SCA/perforantes) |
| **BraVa** (cng.gmu.edu/brava; Wright et al., NeuroImage 2013; GMU/Krasnow) | **61 árboles arteriales cerebrales reales** (ACA/MCA/PCA) con radios, reconstruidos desde MRA | **SWC** directo (→ tubos) + MRA | Sin licencia explícita; términos: citar BraVa y el artículo | ✅ **primaria para ramas finas** (árboles sin nombre por rama) |
| Liu 2023 Arterial Atlas (nitrc.org/projects/arterialatlas) | Territorios (ver §1.2) | NIfTI | CC BY-SA 4.0 | ✅ territorios |
| TopCoW 2023/2024 (zenodo.org/records/15692630, 10990868; topcow24.grand-challenge.org) | 250 imágenes MRA/CTA con CoW multiclase (BA, ICA, MCA, ACA, Pcom, PCA, Acom, 3.ª A2) | NIfTI (→ malla) | Zenodo sin campo; términos "OpenData Swiss": uso no comercial libre, comercial con permiso (⚠) | 📨 variantes anatómicas reales |
| Zenodo 17358162 "CoW Centerline Graphs and Morphometric Features" | 250 grafos de líneas centrales + morfometría (no mallas, *corrige v0.1*) | CSV/grafos | CC BY-NC 4.0 | 📨 estadística de variantes |
| Sketchfab `haimezer` "Normal cerebral arteries" N001…N92 (p.ej. …/normal-cerebral-arteries-n001-0237dcd1bf6e4737aca46ebe199dbd02; 22–329 k caras, reconstrucción MRA) | Árboles arteriales sin tejido, varios sujetos | GLB descargable (cuenta) | CC BY | 🟡 realismo de ramas |
| Sketchfab Circle of Willis: `AnsysLearn` (CC BY, 13 k caras), `froodrice` (CC BY-SA, 40 k); `SBCVL_UCSF` "Arterias/Model 8" (CC BY-NC); `jeoacaz.vitor` Vertebrobasilar (CC BY, 50 k, escáner 3dScannerApp) | CoW/vertebrobasilar | GLB | variable | 🟡 referencia |
| embodi3D Circle of Willis (embodi3d.com/files/file/30370-circle-of-willis/) | CoW + ramas, de MRA (79 k caras) | STL directo | CC BY | 🟡 geometría de referencia |
| HRA CCF `VH_{M,F}_Blood_Vasculature.glb` (7,26 MB hembra) | Vasculatura del cuerpo completo (Visible Human); detalle intracraneal ⚠ por comprobar | GLB directo | CC BY 4.0 | 🟡 contexto/ cuello |
| Z-Anatomy | Vasos con nombre (derivados BP3D) | malla | CC BY-SA 4.0 | 🟡 alternativa a BP3D |
| MIDAS/TubeTK 109 MRA sanos (public.kitware.com/Wiki/TubeTK/Data); IXI MRA (CC BY-SA 3.0); NIH 3D (3d.nih.gov, licencia por entrada, p.ej. 3DPX-003892) | Imagen MRA/modelos impresión | NIfTI/STL | sin licencia declarada / CC BY-SA / por entrada | 📨 solo si se quiere segmentar vasos propios |

**G. Arterias espinales (anterior, posteriores, Adamkiewicz)**
| Fuente | Cobertura | Formato | Licencia | Veredicto |
|---|---|---|---|---|
| BodyParts3D `FMA50532 right anterior spinal artery` (la lista solo trae el lado derecho) | Espinal anterior (parcial) | OBJ directo | CC BY 4.0 / SA 2.1 JP | ✅ **primaria parcial** |
| RADO-SCS 3.0 (zenodo.org/records/3715368) | Vasos de T9–T11 en el canal (⚠ no confirmado que sean arteria espinal/radicular) | STL directo | CC BY 4.0 | 🟡 comprobar al abrir |
| Open3DModel "Spinal cord and surroundings" (AnatomyTOOL; incluye espinal anterior y radiculares) | Espinal anterior + arterias radiculares | Blender/OBJ (según página) | CC BY-SA | 📨 **`anatomytool.org` devolvía página de dominio aparcado (Theory7) desde la caja: reintentar** |
| Rata sincrotrón (Frontiers 2020), Stroke Codex | No humano / propietario | — | — | ⛔ |
| **Adamkiewicz / radiculares magna / espinales posteriores** | **No se halló malla o atlas 3D abierto** (búsquedas en Sketchfab, BP3D, Z-Anatomy ⚠, NIH 3D, Zenodo) | — | — | ⛔ **capa sin fuente real** |

**H. Nervios periféricos y plexos**
| Fuente | Cobertura | Formato | Licencia | Veredicto |
|---|---|---|---|---|
| **Z-Anatomy** | Plexo braquial, nervios periféricos, pares craneales (Dundee CC BY 4.0), raíces espinales; lumbosacro ⚠ por confirmar abriendo el `.blend` | Blender/GLB | CC BY-SA 4.0 | ✅ **primaria (malla con nombres)** |
| Open3DModel "Brachial plexus" (AnatomyTOOL; `upper-limb-obj.zip`) | Plexo braquial | OBJ/Blender | CC BY-SA | 📨 (sitio inaccesible hoy) |
| Sketchfab: `3dCAMP` Left Brachial Plexus (CC BY, 104 k), `docart3mis` (CC BY, 9,5 k), `bridget.vanfleet` (CC BY, 49 k), `prajjawalit` (CC BY / BY-ND); **`audreybyrd` Bony Pelvis with Neurovascular Supply from MRI (CC BY, 970 k; plexo lumbosacro desde RM de alta resolución, OSU)** | Plexo braquial / **lumbosacro real** | GLB descargable (cuenta) | CC BY | 🟡 realismo y plexo lumbosacro |
| SPARC "Scaffold map – Human Vagus Nerve" (docs.sparc.science) | Nervio vago humano | STL/VTK/WebGL | ⚠ por dataset | 🟡 solo vago |
| BodyParts3D | **Sin nervios** (lista FMA sin plexos/nervios) | — | — | ⛔ |
| Visible Human (NLM)/Visible Korean cuerpo (PDF con STL) | Segmentaciones | STL/PDF3D | NLM / ⚠ | 📨 |

**I. Territorios arteriales y contexto**
| Fuente | Cobertura | Formato | Licencia | Veredicto |
|---|---|---|---|---|
| **Liu 2023** (nitrc.org/projects/arterialatlas; Sci Data 10:74) | ACA, MCA, PCA, VB + subterritorios (lenticuloestriadas, talamoperforantes, cerebelosos), 2 niveles | NIfTI MNI 1 mm → atributo sobre corteza | CC BY-SA 4.0 | ✅ **primaria** |
| BodyParts3D / HRA `VH_*_Skin/Pelvis` / Z-Anatomy | Cráneo, columna, silueta | OBJ/GLB directo | CC BY / BY-SA | ✅ contexto |

### 1.2 Fuente primaria por capa y ¿malla descargable directamente?
| Capa | Primaria elegida | ¿Malla directa? | Complemento / respaldo |
|---|---|---|---|
| Corteza | FreeSurfer fsaverage + DK | Superficie GIFTI (conversión trivial, ya hecha) | HCP-MMP |
| Profundas/cerebelo | Allen HRA 3D (GLB de HuBMAP CCF) | **Sí (GLB 12 MB)** | NextBrain, SUIT |
| Tronco — núcleos | **Brainstem Navigator** (realismo) 📨; **hoy:** Harvard AAN (CC0) + Z-Anatomy | Navigator/AAN: no (NIfTI → marching cubes); Z-Anatomy: sí (tras export Blender) | WIKIBrainStem 📨, NextBrain |
| Tronco/médula — tractos | HCP-1065 (streamlines → tubos) | No (`.trk`) | WIKIBrainStem, PAM50 |
| Médula por niveles | PAM50 + WM atlas (interior) + HRA/Z-Anatomy (exterior, raíces) | HRA GLB **sí**; PAM50 no | RADO-SCS (T9–T11), SCT morfometría |
| Vasos con nombre | BodyParts3D | **Sí (OBJ por FMA)** | Z-Anatomy, HRA vasculatura |
| Ramas finas/perforantes | BraVa (SWC reales) + BP3D (talamoperforantes, rama central de la MCA) | SWC sí (tubos); BP3D sí | TopCoW, haimezer |
| Arterias espinales | BP3D espinal anterior (parcial) | Sí | Open3DModel 📨 |
| Plexos/nervios | Z-Anatomy | Sí (tras export Blender) | audreybyrd (lumbosacro RM), Open3DModel 📨 |
| Territorios | Liu 2023 | No (NIfTI → atributo) | — |

### 1.3 Capas sin fuente real y justificación de modelo propio (último recurso)
1. **Arteria de Adamkiewicz / radiculares / espinales posteriores:** ningún atlas 3D abierto en las ~25 fuentes revisadas ⇒ **único caso con modelo esquemático justificado** (tubos sobre la espinal anterior de BP3D, marcado `fidelity: schematic`); reintentar Open3DModel cuando `anatomytool.org` responda.
2. **Ramas finas con nombre (p.ej. lenticuloestriadas individuales, perforantes pontinas, segmentos M2–M4):** BP3D da la rama central de la MCA y las talamoperforantes; BraVa da árboles reales pero sin nombres por rama ⇒ nombres = grupos curados sobre BraVa; lo no cubierto = `schematic` (decisión de MedBot).
3. **Plexo lumbosacro con ramas terminales etiquetadas:** depende de confirmar Z-Anatomy; respaldo audreybyrd (RM real) ⇒ solo se esquematiza lo que no esté.
4. **Tronco — núcleos de pares craneales en MNI:** con permiso, Navigator/WIKIBrainStem los cubren; hasta entonces, Z-Anatomy (ilustración) + AAN. **Ya no procede un tronco esquemático propio.**
5. **Médula:** PAM50 (MIT) + HRA cubren; **ya no procede el modelo paramétrico propio** (sí se conserva el corte 2D propio solo si PAM50 no se malla a tiempo).

### 1.4 Riesgos (rev. 2)
1. **Licencias (anotadas, no bloqueantes por decisión de Jose/VP):** NC/no-redistribución en las fuentes de más realismo (Brainstem Navigator, WIKIBrainStem, SBCVL_UCSF, SUIT, BigBrain/Julich, TopCoW comercial, neuroanatomy.ca); SA en Z-Anatomy, HCP-1065, Liu 2023, Harvard-Oxford (sin paquete aparte). Antes de publicar: cerrar permisos y revisar SA/NC.
2. **BodyParts3D ambiguo:** NBDC dice CC BY 4.0, cabeceras OBJ y derivados (Z-Anatomy, openneuroatlas) dicen CC BY-SA 2.1 JP. Atribuir ambos.
3. **FreeSurfer:** incluir texto Parte B; cláusula no clínica. Mismo aviso "prototipo, no apto para uso clínico".
4. **Sketchfab:** la descarga exige cuenta (no se ha descargado nada); la licencia la declara el usuario; neuroanatomy.ca no es descargable y no se ha extraído nada.
5. **Alineación:** fuentes en espacios distintos (fsaverage, MNI/ICBM152, Allen, PAM50, mallas Blender, Sketchfab) ⇒ referencia única MNI y ajuste visual; BP3D/Z-Anatomy (varón adulto) frente a MNI requiere transformación (openneuroatlas.net/brainstem documenta un ajuste similar a ICBM 2009b).
6. **Fidelidad:** Z-Anatomy/BP3D son ilustración/segmentación de un solo cuerpo, no promedio poblacional; el visor mantiene `fidelity` por región.
7. **Fuentes no comprobadas a fondo:** 3D Slicer sample data, VesselVio (software), InnerBody (propietario), OpenNeuro, ISBI/MICCAI distintos de TopCoW: sin hallazgos útiles de mallas, revisión superficial ⚠.

---
## B4. Stack propuesto

- **React + TypeScript con Three.js vía @react-three/fiber (r3f) + drei** en el componente React `<Neuro3DViewer>` (solo web, responsive y fluido en navegadores móviles; sin app nativa; ver `decisions.md`, 2026-11-28). WebGL2 como base; WebGPU no requerido.
- **glTF 2.0 binario (.glb)** con **EXT_meshopt_compression + KHR_mesh_quantization** como formato principal (decoder WASM ≈ pocos KB, decodificación rápida en móvil). Draco solo si hace falta ganar más bytes en cortex; no mezclar ambos por capa.
- **Un glb por capa y por LOD** (`cortex.lod2.glb`, `cortex.lod1.glb`, `cortex.lod0.glb`…); sidecar `layer.json` con IDs ↔ regiones.
- **Resaltado sin draw calls extra**: mallas fusionadas (corteza, territorios, segmentos medulares) llevan un atributo por vértice `_REGION` (uint16) y una textura-LUT pequeña ID→estilo; resaltar = actualizar la LUT. Estructuras pequeñas (núcleos, nervios) = primitivas fusionadas por capa con `extras.region_id`. Picking por colores de ID en un render offscreen (barato y exacto).
- **Carga progresiva y perezosa**: (1) arranque: JS + silueta + corteza LOD2; (2) al recibir un payload, el visor deduce los dominios de los `atlas_id` y **precarga primero esas capas**; (3) mejora de LOD en reposo; (4) resto de capas al activarlas. Assets con hash en la URL + Cache API/Service Worker (encaja con PWA de NeuroUI).
- **LOD**: nivel por dispositivo (sonda inicial: `deviceMemory`, renderer GPU, 30 frames de calibración) + degradación dinámica si el frame time supera el presupuesto; LOD por distancia solo en capas finas (vasos, nervios).
- **Render bajo demanda** (sin bucle continuo en reposo → batería). DPR máx. 2 (1.5 en clase B). Sin MSAA en móvil (usar contorno por ID + FAA/SMAA). Transparencia limitada a ≤3 capas.
- **Fallback sin WebGL**: imágenes estáticas pre-renderizadas por grupo de regiones (decisión pendiente, bajo coste).

---
## B5. Presupuesto de rendimiento (objetivos a medir; cifras de bytes son estimaciones a ~6 B/tri tras meshopt+brotli)

**Dispositivos de referencia:** *Clase A* = gama media 2021 (≈ iPhone 12 / Snapdragon 7-series, 4–6 GB). *Clase B* = gama baja 2018–19 (≈3 GB RAM). Escritorio = iGPU actual.

### 5.1 Triángulos por capa (miles)
| Capa | LOD2 (baja) | **LOD1 (móvil por defecto)** | LOD0 (escritorio) |
|---|---|---|---|
| Corteza (2 hemisferios) | 40 | **80** | 160 |
| Profundas + cerebelo + ventrículos | 15 | **30** | 60 |
| Tronco (envolvente+núcleos+tractos) | 25 | **50** | 100 |
| Vasos cerebrales (CoW, ramas, vertebrobasilar, perforantes) | 30 | **60** | 120 |
| Médula (31 segmentos) + arterias espinales | 20 | **45** | 90 |
| Nervios periféricos y plexos | 15 | **35** | 70 |
| Contexto (cráneo/columna fantasma, silueta) | 10 | **20** | 40 |
| **Total biblioteca** | **155** | **320** | **640** |

- **Tope de triángulos visibles simultáneamente:** clase B ≤ 150 k (LOD2), clase A ≤ 300 k, escritorio ≤ 700 k. Si se supera al activar capas, se degrada automáticamente a LOD2 las capas no resaltadas.
- **Escena por defecto (móvil, LOD1):** corteza 80 + tronco 50 + vasos 60 + contexto 20 = **210 k tri**.
- **Draw calls:** ≤ 100 (móvil) / ≤ 300 (escritorio). **Transparentes:** ≤ 3 capas.

### 5.2 Descarga
| Concepto | Objetivo |
|---|---|
| JS del visor (three tree-shaken + loaders + decoder), gzip/brotli | ≤ 350 KB |
| **Descarga inicial** (JS + silueta + corteza LOD2 + LUT) | **≤ 2 MB** |
| Capa individual LOD1 (estimado: 30–80 k tri) | 0.2–0.5 MB cada una, tope 0.8 MB |
| **Total biblioteca móvil** (LOD1 + LUT/texturas + sidecars) | est. ≈ 3 MB, **tope 8 MB** |
| Total escritorio (LOD0) | est. ≈ 5 MB, tope 20 MB |
| Tiempo a primer render | ≤ 3 s en 4G (≈9 Mbps) clase A, con caché fría |
| Latencia `setHighlights` → píxeles | ≤ 100 ms capa cargada; ≤ 1.5 s si hay que descargarla |

### 5.3 FPS y memoria
| Concepto | Clase A | Clase B | Escritorio |
|---|---|---|---|
| FPS interacción | **60** (p5 ≥ 45) | **≥ 30** | 60 |
| Frame time | ≤ 16.6 ms | ≤ 33 ms | ≤ 16.6 ms |
| DPR máx. | 2 | 1.5 | 2 |
| Memoria GPU total | **≤ 150 MB** | ≤ 100 MB | ≤ 400 MB |
| Heap JS | ≤ 200 MB | ≤ 120 MB | ≤ 500 MB |
| Texturas (LUT/matcap/env) | ≤ 40 MB | ≤ 20 MB | ≤ 100 MB |
- Geometría LOD1 ≈ 320 k tri ≈ 160–200 k vértices × ~20 B (pos cuantizada, normal, `_REGION`) ≈ **4 MB** de GPU: la memoria la dominan buffers de pantalla (1170×2532 a DPR 2 ≈ 3 M px; con MSAA ×4 ≈ 140 MB → de ahí "sin MSAA en móvil").
- Corte transversal medular en 2D (SVG/canvas procedural), no texturas por nivel (31×512² RGBA ≈ 32 MB evitados).

### 5.4 Cómo se verificará
Escena de benchmark con el payload más pesado (hipótesis múltiples + 3 capas) en 1 dispositivo de cada clase; registrar FPS, frame time, bytes transferidos y memoria (Chrome DevTools / Safari Web Inspector) antes de dar por cerrado el presupuesto.

---
## B3. Estilo de resaltado y API del visor (especificación original de §3)
**Estilo (viewer, no del contrato):** paleta Okabe-Ito apta daltonismo; `lesion` sólido naranja, `candidate` ámbar con trama/rayado, `pathway` azul con trazo animado, `spared` verde tenue. Nunca solo color: patrón/contorno distinto por rol. `confidence` → opacidad en 3 pasos (≥0.7, 0.4–0.7, <0.4). `lesion_type` → icono/etiqueta en leyenda (no depende del color).

**API del visor (especificación, sin código):** `setHighlights(payload)`, `clearHighlights()`, `setLayers(list)`, `focus(atlas_id)`, `getRegionInfo(atlas_id)`; eventos `ready{registry_version}`, `layerLoaded{layer,lod}`, `regionSelected{atlas_id}`, `regionFallback{requested,used}`, `error{code}`. El visor no recibe datos del paciente: solo IDs.
