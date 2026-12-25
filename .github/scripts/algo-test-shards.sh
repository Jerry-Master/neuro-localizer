#!/usr/bin/env bash
# Engine test shards for CI (.github/workflows/ci.yml, job algo-tests).
#
# node --test --test-shard splits by file, not by duration, and put the two heaviest files
# (battery + atlas-coverage) in the same shard. So the split is explicit and balanced by measured duration:
#   families  -> test/families.test.ts         (~400 s with ruleset 0.23.0, so it runs in FAMILIES_PARTS parts: NEUROLOC_SHARD
#                gives each part every n-th exam of the battery, and together they cover all of them)
#   battery   -> test/battery.test.ts          (~126 s on main, ~142 s on the #29 stack)
#   rest      -> every other test/**/*.test.ts (atlas-coverage ~108-127 s + b03, multifocal, calibration, ...)
# New test files land in "rest" automatically.
#
# Usage (from algo/):
#   bash ../.github/scripts/algo-test-shards.sh check          # verify the partition only
#   bash ../.github/scripts/algo-test-shards.sh <shard>        # verify, then run that shard
#   bash ../.github/scripts/algo-test-shards.sh families 1/2   # the same, one part of the exams
# The check fails if any test file is in no shard or in more than one, if a named shard file is missing,
# if the glob misses a tracked *.test.ts file, or if ci.yml does not run every part of families.
set -euo pipefail

SHARDS=(families battery rest)
FAMILIES_PARTS=2
CI_YML="../.github/workflows/ci.yml"
NAMED_families="test/families.test.ts"
NAMED_battery="test/battery.test.ts"

# Same glob as "npm test" (node --test "test/**/*.test.ts").
mapfile -t ALL < <(shopt -s globstar nullglob; for f in test/**/*.test.ts; do printf '%s\n' "$f"; done | sed 's#^\./##' | sort -u)

files_for() {
  local shard="$1" f
  for f in "${ALL[@]}"; do
    case "$shard" in
      families) [ "$f" = "$NAMED_families" ] && printf '%s\n' "$f" ;;
      battery)  [ "$f" = "$NAMED_battery" ] && printf '%s\n' "$f" ;;
      rest)     [ "$f" != "$NAMED_families" ] && [ "$f" != "$NAMED_battery" ] && printf '%s\n' "$f" ;;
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

  for f in "$NAMED_families" "$NAMED_battery"; do
    printf '%s\n' "${ALL[@]}" | grep -qxF "$f" || { echo "::error::named shard file $f not found"; errors=1; }
  done

  for f in "${ALL[@]}"; do
    count=0
    for s in "${SHARDS[@]}"; do
      files_for "$s" | grep -qxF "$f" && count=$((count + 1))
    done
    if [ "$count" -ne 1 ]; then echo "::error::$f is assigned to $count shards (must be exactly 1)"; errors=1; fi
  done

  for ((i = 1; i <= FAMILIES_PARTS; i++)); do
    grep -qF "families $i/$FAMILIES_PARTS" "$CI_YML" || { echo "::error::ci.yml does not run families $i/$FAMILIES_PARTS"; errors=1; }
  done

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
if [ "$ok" -ne 1 ]; then echo "usage: $0 check|families|battery|rest [i/n]" >&2; exit 2; fi
part="${2:-}"
if [ -n "$part" ]; then
  # Only families splits its exams; any other file would silently run a part of its cases.
  if [ "$shard" != families ] || ! [[ "$part" =~ ^[1-9]/$FAMILIES_PARTS$ ]] || [ "${part%/*}" -gt "$FAMILIES_PARTS" ]; then
    echo "::error::part $part is not valid for shard $shard" >&2; exit 2
  fi
  export NEUROLOC_SHARD="$part"
fi

check
mapfile -t FILES < <(files_for "$shard")
[ "${#FILES[@]}" -gt 0 ] || { echo "::error::shard $shard has no files"; exit 1; }
echo "running shard $shard${part:+ $part}: ${FILES[*]}"
exec node --test "${FILES[@]}"
