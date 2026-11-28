#!/usr/bin/env bash
# Descarga reproducible de superficies fsaverage + Desikan-Killiany (TemplateFlow, tpl-fsaverage)
set -euo pipefail
cd "$(dirname "$0")"; mkdir -p raw; cd raw
B=https://templateflow.s3.amazonaws.com/tpl-fsaverage
for den in 10k 41k; do for h in L R; do
  for f in pial.surf.gii atlas-Desikan2006_seg-aparc_dseg.label.gii; do
    n=tpl-fsaverage_hemi-${h}_den-${den}_${f}; [ -f "$n" ] || curl -sfO "$B/$n"; done; done; done
[ -f template_description.json ] || curl -sfO "$B/template_description.json"
ls -la
# Territorios arteriales: Liu et al. 2023 (JHU), GitHub Chin-Fu-Liu/Arterial_Atlas (también en NITRC "arterialatlas")
mkdir -p liu; cd liu
for f in data/Atlas/ArterialAtlas.nii data/Atlas/ArterialAtlas_level2.nii data/ArterialAtlasLables.txt LICENSE; do
  n=$(basename "$f"); [ -f "$n" ] || curl -sfLO "https://raw.githubusercontent.com/Chin-Fu-Liu/Arterial_Atlas/main/$f"; done
ls -la
