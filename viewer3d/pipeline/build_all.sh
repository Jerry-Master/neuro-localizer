#!/usr/bin/env bash
# Pipeline completo, un solo comando:  fetch -> verificación de atlas -> migraciones -> capas -> registry -> verificación de salidas.
#   bash pipeline/build_all.sh [--raw DIR] [--skip-fetch] [--migrate] [--only cortex,territories,vessels,deep,brainstem,spinal,pns] [--strict] [--nii]
# Entorno: RAW_DIR (carpeta de atlas; admite "~" y espacios; relativa => desde viewer3d/; por defecto pipeline/raw),
#          PYTHON (por defecto python3), SKIP_BS_SC=1 (omite tronco y médula), MIGRATE=1 (= --migrate: ejecuta pipeline/migrations/registry_*.py),
#          NII=1 (= --nii: al final exporta un NIfTI por atlas a $RAW_DIR/nii con export_nii.py; opcional, no rompe el build).
# --raw DIR equivale a exportar RAW_DIR (todos los pasos lo heredan). --strict: falla si algún atlas difiere de raw.sha256.
# Compatible con bash 3.2 (macOS).
set -eu
# shellcheck source=lib.sh
. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/lib.sh"
PY="${PYTHON:-python3}"
FETCH=1; STRICT=""; ONLY=""; MIGRATE="${MIGRATE:-0}"; NII="${NII:-0}"
while [ $# -gt 0 ]; do
  case "$1" in
    --raw) export RAW_DIR="$2"; shift 2 ;;
    --raw=*) export RAW_DIR="${1#--raw=}"; shift ;;
    --skip-fetch) FETCH=0; shift ;;
    --strict) STRICT="--strict"; shift ;;
    --migrate) MIGRATE=1; shift ;;
    --nii) NII=1; shift ;;
    --only) ONLY="$2"; shift 2 ;;
    -h|--help) sed -n 2,10p "$0"; exit 0 ;;
    *) echo "argumento desconocido: $1" >&2; exit 2 ;;
  esac
done
want() { [ -z "$ONLY" ] && return 0; case ",$ONLY," in *",$1,"*) return 0 ;; esac; return 1; }
cd "$VIEWER"
RAW_DIR="$(resolve_raw "${RAW_DIR:-}")"; export RAW_DIR
echo "== Entorno: $($PY --version) · node $(node -v) · npm $(npm -v) · RAW_DIR=$RAW_DIR"
[ -x node_modules/.bin/gltf-transform ] || { echo "== npm ci"; npm ci --no-audit --no-fund; }
GT="node_modules/.bin/gltf-transform"
mkdir -p pipeline/out public/assets
meshopt() { "$GT" meshopt "$1" "$2" --level medium >/dev/null; }
simp()    { "$GT" simplify "$1" "$2" --ratio "$3" --error "$4" >/dev/null; }
step()    { echo "== $*"; }

if [ "$FETCH" = 1 ]; then
  step "1. fetch_raw.sh (descarga + sha256)"
  if [ "${SKIP_BS_SC:-0}" = 1 ]; then bash "$PIPE/fetch_raw.sh" --only fsaverage,liu,bp3d; else bash "$PIPE/fetch_raw.sh"; fi
fi
step "1b. sha256 de los atlas originales"; $PY "$PIPE/verify.py" raw $STRICT

# 2. Migraciones del registro canónico (solo con --migrate o MIGRATE=1): registry_*.py en orden (0_3_0_terr, 0_3_0_vasc,
#    0_4_0_medbot_r2, 0_4_1, 0_4_2, ...). El registro ya está migrado y versionado en git: normalmente NO hace falta.
#    Cada migración debe ser idempotente; aquí se comprueba por hash y se avisa si el registro cambia.
if [ "$MIGRATE" = 1 ]; then
  REGF="$REPO/docs/atlas-registry-draft.json"
  step "2. migraciones del registro"; h0="$(sha256_of "$REGF")"
  for m in "$PIPE"/migrations/registry_*.py; do echo "   $(basename "$m")"; $PY "$m" >/dev/null; done
  h1="$(sha256_of "$REGF")"
  if [ "$h0" = "$h1" ]; then echo "   registro sin cambios (ya migrado)"
  else echo "   AVISO: las migraciones han modificado docs/atlas-registry-draft.json (revisar git diff)"; fi
else echo "== 2. migraciones: omitidas (el registro canónico ya está migrado; --migrate para ejecutarlas)"; fi

if want cortex; then step "3a. corteza (fsaverage + DK + _TERR)"; $PY "$PIPE/build_cortex.py"
  meshopt pipeline/out/cortex.41k.raw.glb public/assets/cortex.41k.glb; meshopt pipeline/out/cortex.10k.raw.glb public/assets/cortex.10k.glb; fi
if want territories; then step "3b. territorios profundos (Liu 2023)"; $PY "$PIPE/build_territories_deep.py"
  simp pipeline/out/territories_deep.raw.glb pipeline/out/territories_deep.simp.glb 0.15 0.01
  meshopt pipeline/out/territories_deep.simp.glb public/assets/territories_deep.glb; fi
if want vessels; then step "3c. vasos (BodyParts3D)"; $PY "$PIPE/build_vessels.py"
  simp pipeline/out/vessels.raw.glb pipeline/out/vessels.high.simp.glb 0.21 0.02; meshopt pipeline/out/vessels.high.simp.glb public/assets/vessels.high.glb
  simp pipeline/out/vessels.raw.glb pipeline/out/vessels.low.simp.glb 0.07 0.05;  meshopt pipeline/out/vessels.low.simp.glb  public/assets/vessels.low.glb; fi
if want deep; then step "3d. capa profunda: núcleos, cápsula, cerebelo, vía óptica (BodyParts3D + esquemas) — v3"; $PY "$PIPE/build_deep.py"
  simp pipeline/out/deep.raw.glb pipeline/out/deep.high.simp.glb 0.6 0.005; meshopt pipeline/out/deep.high.simp.glb public/assets/deep.high.glb
  simp pipeline/out/deep.raw.glb pipeline/out/deep.low.simp.glb 0.35 0.01;  meshopt pipeline/out/deep.low.simp.glb  public/assets/deep.low.glb; fi
if [ "${SKIP_BS_SC:-0}" != 1 ]; then
  if want brainstem; then step "3d. tronco y pares craneales"; $PY "$PIPE/build_brainstem.py"
    for l in high low; do meshopt "pipeline/out/brainstem.$l.raw.glb" "public/assets/brainstem.$l.glb"; done; fi
  if want spinal; then step "3e. médula espinal"; $PY "$PIPE/build_spinal.py"
    for l in high low; do meshopt "pipeline/out/spinal.$l.raw.glb" "public/assets/spinal.$l.glb"; done; fi
fi
step "4. registry.json (derivado del registro canónico)"; $PY "$PIPE/build_registry.py"
# v3: el esquema de SNP se apoya en la médula ya publicada (spinal.high.glb); después, manifiesto de IDs con geometría
if want pns; then step "4b. esquema de raíces, plexos y nervios (sin datos crudos) — v3"; $PY "$PIPE/build_pns.py"
  meshopt pipeline/out/pns.raw.glb public/assets/pns.glb; fi
step "4c. manifiesto de IDs renderizables (lo lee algo/test/atlas-coverage.test.ts)"; node "$PIPE/renderable_ids.mjs"
step "5. verificación de salidas (sha256 o tolerancia)"
if [ -n "$ONLY" ]; then $PY "$PIPE/verify.py" outputs "--only=$ONLY"; else $PY "$PIPE/verify.py" outputs; fi
if [ "$NII" = 1 ]; then
  step "6. NIfTI por atlas (opcional) -> $RAW_DIR/nii"
  $PY "$PIPE/export_nii.py" || echo "   AVISO: export_nii.py terminó con errores (ver arriba); los GLB no se ven afectados" >&2
fi
echo "== build_all: OK"
