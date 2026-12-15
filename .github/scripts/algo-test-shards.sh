#!/usr/bin/env bash
# Engine test shards for CI (.github/workflows/ci.yml, job algo-tests).
#
# node --test --test-shard splits by file, not by duration, and put the two heaviest files
# (battery + atlas-coverage) in the same shard. So the split is explicit and balanced by measured duration:
#   families  -> test/families.test.ts         (~193 s on main, ~218 s on the #29 stack)
#   battery   -> test/battery.test.ts          (~126 s on main, ~142 s on the #29 stack)
#   rest      -> every other test/**/*.test.ts (atlas-coverage ~108-127 s + b03, multifocal, calibration, ...)
# New test files land in "rest" automatically.
#
# Usage (from algo/):
#   bash ../.github/scripts/algo-test-shards.sh check          # verify the partition only
#   bash ../.github/scripts/algo-test-shards.sh <shard>        # verify, then run that shard
# The check fails if any test file is in no shard or in more than one, if a named shard file is missing,
# or if the glob misses a tracked *.test.ts file.
set -euo pipefail

SHARDS=(families battery rest)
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
if [ "$ok" -ne 1 ]; then echo "usage: $0 check|families|battery|rest" >&2; exit 2; fi

check
mapfile -t FILES < <(files_for "$shard")
[ "${#FILES[@]}" -gt 0 ] || { echo "::error::shard $shard has no files"; exit 1; }
echo "running shard $shard: ${FILES[*]}"
exec node --test "${FILES[@]}"
