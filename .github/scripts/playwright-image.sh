#!/usr/bin/env bash
# Playwright e2e image helpers, shared by ci.yml (e2e-device) and warm-playwright-image.yml.
#   playwright-image.sh load <image> [tar]   docker load the cached tarball if it was restored, else docker pull
#   playwright-image.sh pull <image>         docker pull (3 attempts)
#   playwright-image.sh save <image> [tar]   docker save to a tarball (actions/cache compresses it with zstd)
# Never fails because of the cache: a missing or unreadable tarball falls back to pulling from MCR.
set -euo pipefail

cmd="${1:?usage: playwright-image.sh load|pull|save <image> [tar]}"
image="${2:?image missing}"
tar="${3:-/tmp/playwright-image/image.tar}"

pull() {
  for attempt in 1 2 3; do
    if docker pull "$image"; then return 0; fi
    echo "::warning::docker pull attempt $attempt failed"; sleep $((attempt * 10))
  done
  return 1
}

case "$cmd" in
  load)
    if [ -s "$tar" ]; then
      start=$(date +%s)
      if docker load -i "$tar" && docker image inspect "$image" > /dev/null; then
        echo "image loaded from the Actions cache in $(( $(date +%s) - start )) s"
        rm -f "$tar"   # free ~3 GB of runner disk
        exit 0
      fi
      echo "::warning::cached image tarball could not be loaded; pulling from MCR instead"
      rm -f "$tar"
    else
      echo "no cached tarball; pulling from MCR"
    fi
    pull
    ;;
  pull) pull ;;
  save)
    mkdir -p "$(dirname "$tar")"
    docker save "$image" -o "$tar"
    ls -l "$tar"
    ;;
  *) echo "unknown command $cmd" >&2; exit 2 ;;
esac
