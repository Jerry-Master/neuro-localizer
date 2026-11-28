#!/usr/bin/env bash
# Descarga de datos crudos para tronco (build_brainstem.py) y médula (build_spinal.py) -> pipeline/raw/bs_sc/
# Fuentes (ver docs/asset-sources.md): Allen HRA 3D 2020 (CC BY 4.0), Harvard AAN v2.0 (CC0; espejo canlab porque Dryad
# bloquea descargas automáticas), HCP-YA tract atlas NIfTI (Yeh, CC BY-SA 4.0, Zenodo 3627772), PAM50 r20250730 (MIT, SCT).
set -euo pipefail
D="$(dirname "$0")/raw/bs_sc"; mkdir -p "$D/aan" "$D/hcp"
get() { [ -s "$2" ] || curl -fsSL --retry 3 -o "$2" "$1"; }
A=https://download.alleninstitute.org/informatics-archive/allen_human_reference_atlas_3d_2020/version_1
get $A/annotation.nii.gz "$D/allen_annotation.nii.gz"
get 'https://api.brain-map.org/api/v2/data/Structure/query.json?criteria=%5Bgraph_id$eq16%5D&num_rows=all' "$D/allen_structures.json"
C=https://raw.githubusercontent.com/canlab/Neuroimaging_Pattern_Masks/master/Atlases_and_parcellations/2023_harvard_aan_brainstem_atlas/src
for n in PAG mRt_L mRt_R PnO_L PnO_R; do get $C/AAN_${n}_MNI152_1mm_v2p0.nii.gz "$D/aan/AAN_${n}.nii.gz"; done
Z=https://zenodo.org/records/3627772/files
for n in Cortico_Spinal_Tract Medial_Lemniscus Spinothalamic_Tract Medial_Longitudinal_Fasciculus; do
  for s in L R; do get "$Z/${n}_${s}.nii.gz?download=1" "$D/hcp/${n}_${s}.nii.gz"; done; done
get https://github.com/spinalcordtoolbox/PAM50/releases/download/r20250730/PAM50-r20250730.zip "$D/PAM50.zip"
[ -d "$D/PAM50" ] || (cd "$D" && unzip -q PAM50.zip -d PAM50_unz && mv PAM50_unz/* PAM50 2>/dev/null || mv PAM50_unz PAM50)
echo ok; du -sh "$D"
