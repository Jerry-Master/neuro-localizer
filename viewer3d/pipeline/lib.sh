# Utilidades comunes de los scripts .sh del pipeline (se usa con `. lib.sh`). Compatible con bash 3.2 (macOS).
# Sin arrays asociativos, mapfile, ${v,,}, readlink -f, stat -c, sed -i, grep -P, date -d, find -printf, xargs -r.

PIPE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VIEWER="$(dirname "$PIPE")"
REPO="$(dirname "$VIEWER")"; export REPO

# sha256_of FICHERO -> hash (shasum -a 256 en macOS; si no existe, sha256sum)
sha256_of() {
  if command -v shasum >/dev/null 2>&1; then shasum -a 256 "$1" | awk '{print $1}'
  else sha256sum "$1" | awk '{print $1}'; fi
}

# resolve_raw [VALOR] -> ruta absoluta de la carpeta de atlas (la crea). Misma regla que pipeline/paths.py:
# vacío => pipeline/raw ; "~" y "~/x" se expanden ; relativa => desde viewer3d/ ; absoluta tal cual.
resolve_raw() {
  _r="${1:-}"
  [ -n "$_r" ] || _r="$PIPE/raw"
  # shellcheck disable=SC2088  # (patrón literal "~/", no es una expansión)
  case "$_r" in
    "~") _r="$HOME" ;;
    "~/"*) _r="$HOME/${_r:2}" ;;
  esac
  case "$_r" in /*) ;; *) _r="$VIEWER/$_r" ;; esac
  mkdir -p "$_r"
  (cd "$_r" && pwd -P)
}
