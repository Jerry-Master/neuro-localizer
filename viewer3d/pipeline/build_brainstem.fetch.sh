#!/usr/bin/env bash
# Descarga de los atlas de tronco y médula. La implementación vive en fetch_raw.sh (una sola, con verificación sha256,
# compatible con bash 3.2/macOS y bloques MANUAL). Uso igual que antes: [--raw DIR] (o RAW_DIR=DIR).
exec bash "$(cd "$(dirname "$0")" && pwd)/fetch_raw.sh" --only bs_sc "$@"
