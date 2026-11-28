# Créditos y licencias de los assets del visor 3D (NeuroLoc, prototipo)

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
  con IDs NeuroLoc, compresión meshopt + cuantización (glTF-Transform).

## Territorios arteriales (atributo `_TERR` de la corteza y assets/territories_deep.glb)
- **Digital 3D Brain MRI Arterial Territories Atlas** © 2021 The Johns Hopkins University. Liu CF, Hsu J, Xu X, Kim G,
  Sheppard SM, Meier EL, Miller MI, Hillis AE, Faria AV. Sci Data 10, 74 (2023). doi:10.1038/s41597-022-01923-0.
  https://github.com/Chin-Fu-Liu/Arterial_Atlas · https://www.nitrc.org/projects/arterialatlas
- Licencia: **CC BY-SA 4.0** (https://creativecommons.org/licenses/by-sa/4.0/). Los territorios derivados que se
  distribuyen aquí (proyección por vértice sobre fsaverage e isosuperficies) se comparten bajo la misma licencia.
- Modificaciones: proyección a la superficie pial de fsaverage (muestreo a 1–3 mm de profundidad, relleno por vecino
  más cercano, transformación MNI305→MNI152 de FreeSurfer), marching cubes de los territorios profundos, decimación
  y compresión meshopt; etiquetas renombradas a IDs NeuroLoc (`viewer3d/pipeline/terr_mapping.json`).

## Software
three.js (MIT), @react-three/fiber y drei (MIT), React (MIT), glTF-Transform (MIT), meshoptimizer (MIT).
