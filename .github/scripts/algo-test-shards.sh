#!/usr/bin/env bash
# Engine test shards for CI (.github/workflows/ci.yml, job algo-tests). Runs the FULL tier (NEUROLOC_FULL=1: the sweep
# tests over the synthetic battery that `npm test` skips locally, see algo/test/tier.ts).
#
# node --test --test-shard splits by file, not by duration, so the split is explicit and balanced by measured duration
# (engine 0.17.1, 2026-12-28, local wall time with the other shards running):
#   battery -> test/battery.test.ts         (~90 s: 2 591 single-sign + 37 012 two-sign exams)
#   atlas   -> test/atlas-coverage.test.ts  (~80 s: every atlas id highlighted across the battery)
#   rest    -> every other test/**/*.test.ts (~40 s; the A/B families check, ~400 s, was removed with the PN/CN migration)
# New test files land in "rest" automatically.
#
# Usage (from algo/):
#   bash ../.github/scripts/algo-test-shards.sh check     # verify the partition only
#   bash ../.github/scripts/algo-test-shards.sh <shard>   # verify, then run that shard
# The check fails if any test file is in no shard or in more than one, if a named shard file is missing, if the glob misses
# a tracked *.test.ts file, or if ci.yml does not run every shard.
set -euo pipefail

SHARDS=(battery atlas rest)
CI_YML="../.github/workflows/ci.yml"
NAMED_battery="test/battery.test.ts"
NAMED_atlas="test/atlas-coverage.test.ts"

# Same glob as "npm test" (node --test "test/**/*.test.ts").
mapfile -t ALL < <(shopt -s globstar nullglob; for f in test/**/*.test.ts; do printf '%s\n' "$f"; done | sed 's#^\./##' | sort -u)

files_for() {
  local shard="$1" f
  for f in "${ALL[@]}"; do
    case "$shard" in
      battery) [ "$f" = "$NAMED_battery" ] && printf '%s\n' "$f" ;;
      atlas)   [ "$f" = "$NAMED_atlas" ] && printf '%s\n' "$f" ;;
      rest)    [ "$f" != "$NAMED_battery" ] && [ "$f" != "$NAMED_atlas" ] && printf '%s\n' "$f" ;;
    esac
  done
  return 0
}

check() {
  local errors=0 s f count
  if [ "${#ALL[@]}" -eq 0 ]; then echo "::error::no test files match test/**/*.test.ts (run from algo/)"; return 1; fi

  # Every tracked *.test.ts under test/ must be picked up by the glob.
  if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
    while IFS= read -r f; do
      f="${f#algo/}"
      if ! printf '%s\n' "${ALL[@]}" | grep -qxF "$f"; then
        echo "::error::tracked test file $f is not matched by test/**/*.test.ts"; errors=1
      fi
    done < <(git ls-files -- 'test/*.test.ts' 'test/**/*.test.ts' | sort -u)
  fi

  for f in "$NAMED_battery" "$NAMED_atlas"; do
    printf '%s\n' "${ALL[@]}" | grep -qxF "$f" || { echo "::error::named shard file $f not found"; errors=1; }
  done

  for f in "${ALL[@]}"; do
    count=0
    for s in "${SHARDS[@]}"; do
      files_for "$s" | grep -qxF "$f" && count=$((count + 1))
    done
    if [ "$count" -ne 1 ]; then echo "::error::$f is assigned to $count shards (must be exactly 1)"; errors=1; fi
  done

  local want; want="shard: [$(printf '%s, ' "${SHARDS[@]}" | sed 's/, $//')]"
  grep -qF "$want" "$CI_YML" || { echo "::error::ci.yml does not have \"$want\""; errors=1; }

  for s in "${SHARDS[@]}"; do
    echo "shard $s: $(files_for "$s" | wc -l) file(s)"
    files_for "$s" | sed 's/^/  /'
  done
  echo "total: ${#ALL[@]} test files"
  [ "$errors" -eq 0 ] || return 1
  echo "partition OK: every test file is in exactly one shard"
}

shard="${1:-}"
if [ "$shard" = check ]; then check; exit $?; fi
ok=0; for s in "${SHARDS[@]}"; do [ "$shard" = "$s" ] && ok=1; done
if [ "$ok" -ne 1 ]; then echo "usage: $0 check|battery|atlas|rest" >&2; exit 2; fi

check
mapfile -t FILES < <(files_for "$shard")
[ "${#FILES[@]}" -gt 0 ] || { echo "::error::shard $shard has no files"; exit 1; }
echo "running shard $shard (full tier): ${FILES[*]}"
export NEUROLOC_FULL=1
exec node --test "${FILES[@]}"
