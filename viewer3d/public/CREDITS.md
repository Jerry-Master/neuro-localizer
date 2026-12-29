# Créditos y licencias de los assets del visor 3D (neurospot, prototipo)

PROTOTIPO — NO APTO PARA USO CLÍNICO. Atlas promedio poblacional; no representa la anatomía de un paciente.

## Corteza (assets/cortex.41k.glb, assets/cortex.10k.glb)
- Superficie: FreeSurfer **fsaverage** (pial, densidades 41k y 10k vértices/hemisferio).
  Fischl B, Sereno MI, Tootell RB, Dale AM. High-resolution intersubject averaging and a coordinate
  system for the cortical surface. Hum Brain Mapp 1999;8:272-284.
- Parcelación: **Desikan-Killiany** (FreeSurfer `aparc`). Desikan RS et al. An automated labeling system for
  subdividing the human cerebral cortex on MRI scans into gyral based regions of interest. NeuroImage 2006;31:968-980.
- Obtenido de **TemplateFlow** (`tpl-fsaverage`, https://www.templateflow.org, S3 templateflow.s3.amazonaws.com).
  Ciric R et al. TemplateFlow. Nat Methods 2022;19:1568-1571.
- Licencia: FreeSurfer Software License Agreement v1.0 (Parte B permite usar, modificar y redistribuir con el
  texto de la licencia; sin garantía; no destinado a uso clínico). Texto: https://github.com/freesurfer/freesurfer/blob/dev/LICENSE.txt
- Modificaciones: conversión a glTF, ejes RAS -> Y-up, normales recalculadas, etiquetas -> atributo `_REGION`
  con IDs neurospot, compresión meshopt + cuantización (glTF-Transform).

- Campo ocular frontal (esquema): vértices de la parcela caudalmiddlefrontal a ≤ 14 mm del foco publicado en Bedini M et al. (2023)
  Brain Struct Funct, doi:10.1007/s00429-023-02641-y, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).

## Territorios arteriales (atributo `_TERR` de la corteza y assets/territories_deep.glb)
- **Digital 3D Brain MRI Arterial Territories Atlas** © 2021 The Johns Hopkins University. Liu CF, Hsu J, Xu X, Kim G,
  Sheppard SM, Meier EL, Miller MI, Hillis AE, Faria AV. Sci Data 10, 74 (2023). doi:10.1038/s41597-022-01923-0.
  https://github.com/Chin-Fu-Liu/Arterial_Atlas · https://www.nitrc.org/projects/arterialatlas
- Licencia: **CC BY-SA 4.0** (https://creativecommons.org/licenses/by-sa/4.0/). Los territorios derivados que se
  distribuyen aquí (proyección por vértice sobre fsaverage e isosuperficies) se comparten bajo la misma licencia.
- Modificaciones: proyección a la superficie pial de fsaverage (muestreo a 1–3 mm de profundidad, relleno por vecino
  más cercano, transformación MNI305→MNI152 de FreeSurfer), marching cubes de los territorios profundos, decimación
  y compresión meshopt; etiquetas renombradas a IDs neurospot (mapeo en `docs/atlas-registry-draft.json`, `sources[atlas=liu_2023_arterial_territories]`).

## Vasos (assets/vessels.high.glb y assets/vessels.low.glb)
- **BodyParts3D 4.0** © The Database Center for Life Science (DBCLS), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
  El [aviso oficial de LSDB Archive](https://dbarchive.biosciencedbc.jp/update_histories/180) confirma que esta es la licencia vigente
  de sus descargas y que las cabeceras CC BY-SA 2.1 Japan de algunos OBJ están desactualizadas.
  Fuente: https://dbarchive.biosciencedbc.jp/data/bodyparts3d/
- Modificaciones: selección de elementos arteriales por concepto FMA, reflejo izq./der. donde BP3D solo publica un
  lado, alineación afín (ICP) de los hemisferios BP3D a la pial de fsaverage, segundo afín contra las etiquetas del
  Allen Human Reference Atlas 3D 2020 (ver «Tronco») mezclado por vértice según la profundidad, ejes a Y-up, etiquetas -> `_REGION` con
  IDs neurospot, decimación y compresión meshopt. Se comparten bajo la misma licencia.

## Tronco del encéfalo y pares craneales (assets/brainstem.high.glb, assets/brainstem.low.glb)
- **Allen Human Reference Atlas 3D 2020** (version_1, `annotation.nii.gz` + ontología Structure graph 16), © Allen Institute
  for Brain Science, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Ding S-L et al. (2016) J Comp Neurol
  524:3127. https://download.alleninstitute.org/informatics-archive/allen_human_reference_atlas_3d_2020/version_1/
  Usado para: pedúnculo cerebral, núcleo rojo, sustancia negra, pedúnculos cerebelosos, pretectum y el cerebelo de contexto.
- **Harvard Ascending Arousal Network (AAN) Atlas v2.0**, Edlow BL et al. (2024), CC0 1.0
  (https://creativecommons.org/publicdomain/zero/1.0/). Dryad doi:10.5061/dryad.zw3r228d2 (copia usada: canlab
  Neuroimaging_Pattern_Masks, commit 961d0033). Usado para: sustancia gris periacueductal y formación reticular.
- **HCP-YA (HCP842) Tractography Atlas**, Yeh F-C (2018/2022), Nat Commun 13:4933; NIfTI en Zenodo record 3627772,
  CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/); datos de origen Human Connectome Project (WU-Minn,
  términos de uso de HCP). Usado para: haces corticoespinal, lemnisco medial, espinotalámico y FLM.
- **Z-Anatomy** (basado en BodyParts3D), CC BY-SA 4.0, https://github.com/Z-Anatomy/Models-of-human-anatomy;
  **BodyParts3D**, © DBCLS, CC BY-SA 2.1 Japan (https://creativecommons.org/licenses/by-sa/2.1/jp/), https://lifesciencedb.jp/bp3d/.
  Mallas ajustadas a espacio MNI por **Open Neuroanatomy Atlas** (https://openneuroatlas.net/brainstem/, ficheros
  verificados por sha256 en `pipeline/ona.sha256`). Usado para: superficie exterior del tronco, pirámides, olivas,
  colículos, núcleos de pares craneales (III, IV, Edinger-Westphal, VI, VII motor, cocleares, ambiguo,
  XII, solitario) y raíces de los pares III–XII.
- **NextBrain**, donante P41-16, etiquetas histológicas de los bloques 6, 16 y 38. Casamitjana A et al. (2025) A probabilistic
  histological atlas of the human brain for MRI segmentation. Nature 648:678-685, doi:10.1038/s41586-025-09708-2. Datos:
  doi:10.5522/04/24243835, CC0 1.0 (copia usada: github.com/UCL/brainatlas-p41-16, commit 9c29e15e). Usado para: núcleos
  vestibulares (unión de los cuatro, alineada por los núcleos comunes con Z-Anatomy y reflejada al otro lado; posición aproximada).
- Modificaciones: reflejo izq./der. (Allen), recorte al tronco, remallado (marching cubes), suavizado gaussiano y de
  Taubin, atenuación de los extremos cortados, MNI152 -> fsaverage (MNI305), etiquetas -> `_REGION` con IDs neurospot,
  decimación y compresión meshopt. Las partes derivadas de obras CC BY-SA se comparten bajo la misma licencia.

## Médula espinal (assets/spinal.high.glb, assets/spinal.low.glb)
- **PAM50** template (release r20250730), De Leener B et al. (2018) NeuroImage 165:170, Spinal Cord Toolbox, licencia MIT
  (https://github.com/spinalcordtoolbox/PAM50). Usado para: cordón, sustancia gris (astas), haces y niveles C1–S5.
- **HRA CCF v1.2, 3D Reference Object `VH_M_Spinal_Cord.glb`**, HuBMAP / Human Reference Atlas (K. Browne, H. Schlehlein,
  NIAID; K. Börner), CC BY 4.0, https://github.com/hubmapconsortium/ccf-releases (commit b036a91a). Usado solo para la
  línea central (curvaturas cervical/torácica y cono medular) a la que se deforma PAM50.
- Modificaciones: deformación de PAM50 a lo largo de la línea central del HRA, unión con el bulbo de Z-Anatomy,
  suavizado de Taubin, etiquetas -> `_REGION` con IDs neurospot, decimación y compresión meshopt.

## Software
three.js (MIT), @react-three/fiber y drei (MIT), React (MIT), glTF-Transform (MIT), meshoptimizer (MIT).

## Capa profunda (assets/deep.high.glb y assets/deep.low.glb) — v3
- **BodyParts3D 4.0**, © DBCLS, misma licencia y misma alineación afín (ICP BP3D → fsaverage) que los vasos. Elementos (árbol *is-a*):
  tálamo FJ1782/FJ1827, caudado FJ1754/FJ1802, putamen FJ1776/FJ1823, pálido FJ1757/FJ1805, cápsula interna FJ1750/FJ1751,
  cerebelo FJ1781/FJ1830, cuerpo geniculado lateral FJ1766/FJ1813, hipocampo FJ1759/FJ1807, amígdala FJ1753/FJ1829,
  cuerpo calloso FJ1742, nervio óptico FJ1313+FJ1772 / FJ1364+FJ1819, quiasma FJ1771+FJ1818, cintillas FJ1773/FJ1820.
- Modificaciones: cápsula interna dividida en brazo anterior / rodilla / brazo posterior (corte en el vértice medial de la «V» axial);
  cerebelo dividido en hemisferios y vermis (±7 mm de la línea media); simplificación y compresión meshopt.
- **Esquemas neurospot** (no anatomía registrada; `fidelity: schematic`): radiación óptica (asa de Meyer y fibras parietales,
  tubos entre el CGL y los labios de la cisura calcarina de Desikan), tracto olfatorio, corona radiada y núcleo dentado.
  Pipeline: `viewer3d/pipeline/build_deep.py`.

## Sistema nervioso periférico (assets/pns.glb) — v3
- **Esquema neurospot, no anatómico**: raíces C5–T1 y L1–S5 que salen de los segmentos de `spinal.high.glb`, cola de caballo
  (porción intratecal bajo el cono), plexos braquial y lumbosacro, nervios de los miembros sobre proporciones corporales estándar
  con sub-regiones de atrapamiento, y una silueta translúcida de contexto. Sin fuente externa. Pipeline: `viewer3d/pipeline/build_pns.py`.

## Superposiciones del visor
- Las bandas somatotópicas de los giros precentral y poscentral son subdivisiones esquemáticas de neurospot sobre fsaverage y Desikan-Killiany. Los límites son aproximados. Se conservan las etiquetas de los giros de origen.
