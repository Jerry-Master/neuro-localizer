"""Rutas comunes del pipeline (sin rutas absolutas: todo relativo a este fichero).

    from paths import raw_dir, REPO, VIEWER, PIPELINE, OUT, ASSETS, REGISTRY, DOCS

Carpeta de entrada (atlas originales), por orden de prioridad:
  1. argumento de línea de comandos  --raw DIR  (o --raw=DIR)
  2. variable de entorno             RAW_DIR
  3. por defecto                     <repo>/viewer3d/pipeline/raw
Una ruta RELATIVA se resuelve desde `viewer3d/` (el directorio donde corre `npm run ...`),
de modo que `RAW_DIR=../atlas` es `<repo>/atlas` (carpeta ignorada por git). Las absolutas valen tal cual.
Misma regla en fetch_raw.sh y build_all.sh.

Disposición dentro de la carpeta de entrada (la crea fetch_raw.sh):
  tpl-fsaverage_*  liu/  bp3d/  bs_sc/   (y lo que añada el proceso del tronco/médula: hra/, ona/)
"""
import os, pathlib, sys

PIPELINE = pathlib.Path(__file__).resolve().parent
VIEWER = PIPELINE.parent
REPO = VIEWER.parent
DOCS = REPO / "docs"
REGISTRY = DOCS / "atlas-registry-draft.json"
OUT = PIPELINE / "out"                 # intermedios (ignorado por git)
PUBLIC = VIEWER / "public"
ASSETS = PUBLIC / "assets"             # GLBs finales
REGISTRY_PUBLIC = PUBLIC / "registry.json"
DEFAULT_RAW = PIPELINE / "raw"


def _cli_raw():
    a = sys.argv
    for i, x in enumerate(a):
        if x == "--raw" and i + 1 < len(a): return a[i + 1]
        if x.startswith("--raw="): return x.split("=", 1)[1]
    return None


def resolve(p) -> pathlib.Path:
    p = pathlib.Path(os.path.expanduser(str(p)))
    return (p if p.is_absolute() else VIEWER / p).resolve()


def raw_dir() -> pathlib.Path:
    """Carpeta con los atlas originales (ver docstring del módulo)."""
    v = _cli_raw() or os.environ.get("RAW_DIR")
    return resolve(v) if v else DEFAULT_RAW


if __name__ == "__main__":      # `python3 pipeline/paths.py` imprime la ruta (la usa build_all.sh)
    print(raw_dir())
