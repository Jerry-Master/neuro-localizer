#!/usr/bin/env bash
# Descarga TODOS los atlas originales desde sus URLs oficiales a RAW_DIR y verifica su sha256 (pipeline/raw.sha256).
#   bash pipeline/fetch_raw.sh [--raw DIR] [--only fsaverage,liu,bp3d,bs_sc,mni152]
# RAW_DIR / --raw: ruta de la carpeta (admite "~" y espacios; relativa => desde viewer3d/; por defecto pipeline/raw).
# Idempotente: un fichero que ya está con el sha256 correcto no se vuelve a bajar. Si una descarga falla, NO aborta:
# imprime el bloque MANUAL (URL, nombre, ruta, sha256) y sigue con el resto; al final sale con código 3 si falta algo.
# Compatible con bash 3.2 (macOS): curl -fL, shasum -a 256 (o sha256sum), unzip. Requiere para bs_sc: `npm ci` hecho en viewer3d/.
set -eu
# shellcheck source=lib.sh
. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/lib.sh"
ARG_RAW="${RAW_DIR:-}"; ONLY=""; LIST=0
while [ $# -gt 0 ]; do
  case "$1" in
    --raw) ARG_RAW="$2"; shift 2 ;;
    --raw=*) ARG_RAW="${1#--raw=}"; shift ;;
    --only) ONLY="$2"; shift 2 ;;
    --list) LIST=1; shift ;;   # imprime "ruta<TAB>URL" de cada fichero y sale (sin descargar)
    -h|--help) sed -n 2,9p "$0"; exit 0 ;;
    *) echo "argumento desconocido: $1" >&2; exit 2 ;;
  esac
done
RAW="$(resolve_raw "$ARG_RAW")"; export RAW_DIR="$RAW"
MANIFEST="$PIPE/raw.sha256"
[ "$LIST" = 1 ] || echo "RAW_DIR = $RAW"
want() { [ -z "$ONLY" ] && return 0; case ",$ONLY," in *",$1,"*) return 0 ;; esac; return 1; }
# descargas cuya respuesta puede cambiar sin que cambie el atlas (API): solo se avisa
is_volatile() { case "$1" in bs_sc/allen_structures.json) return 0 ;; esac; return 1; }
expected_sha() { awk -v r="$1" '$2==r {print $1}' "$MANIFEST"; }

NOK=0; NGOT=0; MISSING=""; BADHASH=""
manual_block() { # rel url nota
  echo "  MANUAL: no se pudo descargar '$1'" >&2
  echo "    URL:               $2" >&2
  echo "    guárdalo como:     $RAW/$1" >&2
  echo "    sha256 esperado:   $(expected_sha "$1")" >&2
  [ -z "${3:-}" ] || echo "    nota:              $3" >&2
}
get() { # get REL URL [NOTA]
  _rel="$1"; _url="$2"; _dest="$RAW/$_rel"; _want="$(expected_sha "$_rel")"
  if [ "$LIST" = 1 ]; then printf '%s\t%s\t%s\n' "$_rel" "$_url" "$_want"; return 0; fi
  if [ -s "$_dest" ]; then
    if [ -z "$_want" ] || [ "$(sha256_of "$_dest")" = "$_want" ]; then NOK=$((NOK + 1)); return 0; fi
    echo "  sha256 distinto en $_rel: intento descargarlo de nuevo"
  fi
  mkdir -p "$(dirname "$_dest")"
  echo "  descargando $_rel"
  if curl -fL --retry 3 --retry-delay 2 -sS -o "$_dest.part" "$_url"; then
    mv "$_dest.part" "$_dest"; NGOT=$((NGOT + 1))
    if [ -n "$_want" ] && [ "$(sha256_of "$_dest")" != "$_want" ]; then
      if is_volatile "$_rel"; then echo "  AVISO: $_rel difiere del manifiesto (respuesta de una API; se tolera)"
      else echo "  ERROR: sha256 de $_rel no coincide con raw.sha256 (¿ha cambiado el origen?)" >&2; BADHASH="$BADHASH $_rel"; fi
    fi
  else
    rm -f "$_dest.part"
    if [ -s "$_dest" ]; then echo "  AVISO: no pude volver a bajar $_rel; conservo el fichero existente (sha256 distinto)" >&2; BADHASH="$BADHASH $_rel"
    else MISSING="$MISSING $_rel"; manual_block "$_rel" "$_url" "${3:-}"; fi
  fi
}
unpack() { # unpack ZIP-REL DIR-DE-DESTINO-REL MARCA   (descomprime en DESTINO; MARCA = fichero testigo)
  [ "$LIST" = 1 ] && return 0
  [ -f "$RAW/$3" ] && return 0
  [ -s "$RAW/$1" ] || { echo "  (sin $1: no descomprimo)"; return 0; }
  echo "  descomprimiendo $1"
  mkdir -p "$RAW/$2"
  if unzip -q -o "$RAW/$1" -d "$RAW/$2"; then : > "$RAW/$3"; else echo "  ERROR: unzip falló en $1 (¿descarga incompleta? bórralo y repite)" >&2; MISSING="$MISSING $1"; fi
}

# --- 1) Corteza: FreeSurfer fsaverage + Desikan-Killiany, vía TemplateFlow (tpl-fsaverage) ---
if want fsaverage; then
  echo "== fsaverage / Desikan-Killiany (TemplateFlow)"
  B=https://templateflow.s3.amazonaws.com/tpl-fsaverage
  for den in 10k 41k; do for h in L R; do for f in pial.surf.gii atlas-Desikan2006_seg-aparc_dseg.label.gii; do
    n="tpl-fsaverage_hemi-${h}_den-${den}_${f}"; get "$n" "$B/$n"
  done; done; done
  get template_description.json "$B/template_description.json"
fi

# --- 2) Territorios arteriales: Liu et al. 2023 (JHU), GitHub Chin-Fu-Liu/Arterial_Atlas (también en NITRC "arterialatlas") ---
if want liu; then
  echo "== Liu 2023 Arterial Atlas"
  L=https://raw.githubusercontent.com/Chin-Fu-Liu/Arterial_Atlas/main
  get liu/ArterialAtlas.nii "$L/data/Atlas/ArterialAtlas.nii" "alternativa: https://www.nitrc.org/projects/arterialatlas"
  get liu/ArterialAtlas_level2.nii "$L/data/Atlas/ArterialAtlas_level2.nii"
  get liu/ArterialAtlasLables.txt "$L/data/ArterialAtlasLables.txt"
  get liu/LICENSE "$L/LICENSE"
fi

# --- 3) Vasos: BodyParts3D 4.0 (DBCLS): listas FMA + OBJ por elemento FJ (~600 MB de zips) ---
if want bp3d; then
  echo "== BodyParts3D 4.0"
  D=https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST
  for k in isa partof; do
    get "bp3d/${k}_parts_list_e.txt" "$D/${k}_parts_list_e.txt"
    get "bp3d/${k}_element_parts.txt" "$D/${k}_element_parts.txt"
    get "bp3d/$k.zip" "$D/${k}_BP3D_4.0_obj_99.zip" "página de descargas: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html (fichero ${k}_BP3D_4.0_obj_99.zip; renómbralo a $k.zip)"
    unpack "bp3d/$k.zip" bp3d "bp3d/.$k.unzipped"
  done
fi

# --- 4) Tronco y médula: Allen HRA 3D 2020, Harvard AAN (espejo canlab), HCP-1065 (Yeh), PAM50, HRA CCF, Open Neuroanatomy Atlas ---
if want bs_sc || want brainstem; then
  echo "== Tronco y médula"
  A=https://download.alleninstitute.org/informatics-archive/allen_human_reference_atlas_3d_2020/version_1
  get bs_sc/allen_annotation.nii.gz "$A/annotation.nii.gz"
  # shellcheck disable=SC2016  # ($eq es parte de la URL de la API)
  get bs_sc/allen_structures.json 'https://api.brain-map.org/api/v2/data/Structure/query.json?criteria=%5Bgraph_id$eq16%5D&num_rows=all' "API Allen graph_id=16 (ontología); puede variar sin que cambie el atlas"
  # Harvard AAN v2.0 (CC0). Dryad (doi:10.5061/dryad.zw3r228d2) exige navegador -> espejo canlab fijado a commit
  C=https://raw.githubusercontent.com/canlab/Neuroimaging_Pattern_Masks/961d0033f7074ef8d6c25c6ac318d016a92bba12/Atlases_and_parcellations/2023_harvard_aan_brainstem_atlas/src
  for n in PAG mRt_L mRt_R PnO_L PnO_R; do
    get "bs_sc/aan/AAN_${n}.nii.gz" "$C/AAN_${n}_MNI152_1mm_v2p0.nii.gz" "original en https://datadryad.org/dataset/doi:10.5061/dryad.zw3r228d2 (fichero AAN_${n}_MNI152_1mm_v2p0.nii.gz; renómbralo)"
  done
  # HCP-YA tract atlas en NIfTI (Yeh 2018), Zenodo record 3627772
  Z=https://zenodo.org/records/3627772/files
  for n in Cortico_Spinal_Tract Medial_Lemniscus Spinothalamic_Tract Medial_Longitudinal_Fasciculus; do
    for s in L R; do get "bs_sc/hcp/${n}_${s}.nii.gz" "$Z/${n}_${s}.nii.gz?download=1" "página: https://zenodo.org/records/3627772"; done
  done
  # PAM50 r20250730 (Spinal Cord Toolbox)
  get bs_sc/PAM50.zip https://github.com/spinalcordtoolbox/PAM50/releases/download/r20250730/PAM50-r20250730.zip
  if [ "$LIST" != 1 ] && [ ! -f "$RAW/bs_sc/.PAM50.unzipped" ] && [ -s "$RAW/bs_sc/PAM50.zip" ]; then
    echo "  descomprimiendo bs_sc/PAM50.zip"
    rm -rf "$RAW/bs_sc/PAM50" "$RAW/bs_sc/PAM50_unz"; mkdir -p "$RAW/bs_sc/PAM50_unz"
    if unzip -q -o "$RAW/bs_sc/PAM50.zip" -d "$RAW/bs_sc/PAM50_unz"; then
      _top=""; for _d in "$RAW/bs_sc/PAM50_unz"/*/; do _top="$_d"; done   # carpeta única de nivel superior
      mv "${_top%/}" "$RAW/bs_sc/PAM50"; rm -rf "$RAW/bs_sc/PAM50_unz"; : > "$RAW/bs_sc/.PAM50.unzipped"
    else echo "  ERROR: unzip falló en PAM50.zip" >&2; MISSING="$MISSING bs_sc/PAM50.zip"; fi
  fi
  # NextBrain, donante P41-16 (UCL, CC0, doi 10.5522/04/24243835): etiquetas manuales de tres bloques del tronco, fijadas a commit
  NBR=https://raw.githubusercontent.com/UCL/brainatlas-p41-16/9c29e15e2eef6db902296f53de636d57fc5aa6a1/P41-16/labels_blocks
  for n in 06 16 38; do get "bs_sc/nextbrain/P41-16_block${n}_LABELS.nii.gz" "$NBR/${n#0}/LABELS.nii.gz" "https://github.com/UCL/brainatlas-p41-16"; done
  # HRA CCF v1.2: médula segmentada C1–S5 del varón VH (HuBMAP, CC BY 4.0), fijada a commit
  get hra/VH_M_Spinal_Cord.glb "https://cdn.jsdelivr.net/gh/hubmapconsortium/ccf-releases@b036a91aaf7234f462b1249d4a5f4fb0e982f412/v1.2/models/VH_M_Spinal_Cord.glb" "https://github.com/hubmapconsortium/ccf-releases/tree/main/v1.2/models"
  # Open Neuroanatomy Atlas (Z-Anatomy sobre BodyParts3D, CC BY-SA 4.0): sin versión publicada -> fijado por sha256 (raw.sha256 / ona.sha256)
  for _f in $(awk '{print $2}' "$PIPE/ona.sha256"); do
    get "ona/$_f" "https://openneuroatlas.net/assets/brainstem/$_f" "página: https://openneuroatlas.net/brainstem/ (descarga el GLB '$_f' desde el navegador)"
  done
  # derivado local: GLB descuantizados (meshopt -> float) que lee build_brainstem.py
  GT="$VIEWER/node_modules/.bin/gltf-transform"
  [ "$LIST" = 1 ] || mkdir -p "$RAW/ona/dq"
  for _f in $(awk '{print $2}' "$PIPE/ona.sha256"); do
    [ "$LIST" = 1 ] && continue
    [ -s "$RAW/ona/dq/$_f" ] && continue
    [ -s "$RAW/ona/$_f" ] || continue
    if [ -x "$GT" ]; then
      "$GT" copy "$RAW/ona/$_f" "$RAW/ona/dq/$_f.tmp.glb" >/dev/null && "$GT" dequantize "$RAW/ona/dq/$_f.tmp.glb" "$RAW/ona/dq/$_f" >/dev/null \
        && rm -f "$RAW/ona/dq/$_f.tmp.glb"
    else echo "  AVISO: falta $GT (haz 'npm ci' en viewer3d/); no puedo crear ona/dq/$_f" >&2; MISSING="$MISSING ona/dq/$_f"; fi
  done
fi

# --- 5) Plantilla MNI152NLin6Asym 1 mm (TemplateFlow; = FSL MNI152_T1_1mm): fondo y rejilla de export_nii.py ---
if want mni152; then
  echo "== MNI152NLin6Asym 1 mm (TemplateFlow)"
  M=https://templateflow.s3.amazonaws.com/tpl-MNI152NLin6Asym
  for n in tpl-MNI152NLin6Asym_res-01_T1w.nii.gz tpl-MNI152NLin6Asym_res-01_desc-brain_mask.nii.gz; do
    get "mni152/$n" "$M/$n" "página: https://www.templateflow.org/browse/ (MNI152NLin6Asym, res-01)"
  done
fi

[ "$LIST" = 1 ] && exit 0
echo "fetch_raw: $NOK ya presentes con sha256 correcto, $NGOT descargados"
if [ -n "$BADHASH" ]; then echo "AVISO sha256 distinto al manifiesto:$BADHASH" >&2; fi
if [ -n "$MISSING" ]; then
  echo "FALTAN (ver bloques MANUAL arriba y la sección MANUAL de pipeline/README.md):$MISSING" >&2
  exit 3
fi
[ -z "$BADHASH" ] || exit 4
echo "fetch_raw: ok"
