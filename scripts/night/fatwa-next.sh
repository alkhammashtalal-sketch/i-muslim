#!/usr/bin/env bash
# The fatwas' index into env next (add-on 0072-add72 §5), before the Worker that binds VECTORIZE_FATWA is deployed;
# fatwa-ref then works behind the guard of add-on 0072-add69 §2 (worker/src/fatwa-guard.ts).
#
#   scripts/night/fatwa-next.sh [--dry-run]
#
# Run from a checkout of the commit that adds the binding (env.next VECTORIZE_FATWA → imuslim-next-fatwas), after
# `npm ci` in worker/ (the pinned wrangler; npx would fetch another one), with FREEZE_NEXT moved aside by window 1 first
# (scripts/wr.sh refuses every write to next while it exists) and put back after the deploy. FREEZE_NEXT is tracked: while
# it is aside the checkout shows it deleted, and wr-guard.test.ts («the repository holds FREEZE_NEXT today») fails there;
# scripts/deploy.sh builds from its own worktree of the commit, so the deploy is not affected. In order, each step printed, stopping at the first error, every wrangler call through scripts/wr.sh:
#   (a) D1 imuslim-next's time-travel bookmark, recorded before any write;
#   (b) the pending migrations on imuslim-next (--env next): 0018_fatwas.sql only, or it stops;
#   (c) the fatwas' rows (data/processed/fatwas.jsonl → fatwas.sql, upsert by id), rows read and written printed. D1's
#       import (d1 execute --file) leaves imuslim-next unavailable while it runs: some seconds for 763 rows;
#   (d) Vectorize imuslim-next-fatwas, created if missing (1024, cosine). No metadata index: src/fatwa.ts queries it
#       without a filter;
#   (e) the general fatwas' keyword rows and question vectors (bge-m3), through a local `wr.sh dev --remote --env next`
#       preview of scripts/night/fatwa-preview.jsonc (the Worker's code with AI, D1 imuslim-next and imuslim-next-fatwas
#       only: remote dev sends no Durable Object migration, so next's full config is not previewed), its admin route (worker/src/fatwa-index.ts, the same code and fields as imuslim-v11-fatwas), two requests a
#       second at most, stopping at the first error; the count and the neurons estimate printed before;
#   (f) the next step.
# Idempotent: a second run applies no migration, upserts the same rows, creates nothing, and upserts the same vectors.
# --dry-run: no remote call at all. Each wrangler step prints scripts/wr.sh's decision (WR_DRY=1, which never runs
# wrangler), and (c) and (e) print their counts and the estimate from the local data.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
WR="$ROOT/scripts/wr.sh"
DB="imuslim-next"
INDEX="imuslim-next-fatwas"
DATA="${DATA_DIR:-$ROOT/data}"
DRY=0
for a in "$@"; do
  case "$a" in
    --dry-run) DRY=1 ;;
    *) echo "unknown argument: $a" >&2; exit 2 ;;
  esac
done
# wrangler asks no question (migrations apply, d1 execute) when CI is set.
export CI=1
OUT="${FATWA_NEXT_OUT:-$(mktemp -d)}"
mkdir -p "$OUT"
step() { echo; echo "== fatwa-next ($(TZ=Asia/Riyadh date +%H:%M:%S)): $*"; }
die() { echo "❌ fatwa-next: $*" >&2; exit 1; }
# wr <args…>: through scripts/wr.sh from worker/ (its config); in a dry run, the guard's decision only.
wr() {
  if [ $DRY = 1 ]; then
    local d
    d="$(cd "$ROOT/worker" && WR_DRY=1 bash "$WR" "$@" 2>&1 || true)"
    echo "   [dry] scripts/wr.sh $*"
    echo "   [dry] → ${d%%$'\n'*}"
    return 0
  fi
  (cd "$ROOT/worker" && bash "$WR" "$@")
}

step "start: $(git -C "$ROOT" rev-parse --short HEAD) on $(git -C "$ROOT" rev-parse --abbrev-ref HEAD); logs in $OUT"
[ $DRY = 1 ] && echo "   DRY RUN: no remote call"
[ -f "$DATA/processed/fatwas.jsonl" ] || die "no $DATA/processed/fatwas.jsonl (set DATA_DIR)"
[ $DRY = 1 ] || [ -x "$ROOT/worker/node_modules/.bin/wrangler" ] || die "no worker/node_modules: run npm ci in worker/ first (the pinned wrangler)"
# The binding must be in this checkout's config: the preview of (e) is built from it, and the deploy after carries it.
node -e '
  const fs = require("fs")
  import(process.argv[1] + "/scripts/index/fatwa-target.mjs").then(({ stripJsonc, fatwaIndexOf, checkPreview, NEXT_FATWA_INDEX }) => {
    const c = JSON.parse(stripJsonc(fs.readFileSync(process.argv[1] + "/worker/wrangler.jsonc", "utf8")))
    try { checkPreview(JSON.parse(stripJsonc(fs.readFileSync(process.argv[1] + "/scripts/night/fatwa-preview.jsonc", "utf8"))), c) } catch (e) { console.error(e.message); process.exit(1) }
    const idx = fatwaIndexOf(c.env?.next)
    if (idx !== NEXT_FATWA_INDEX) { console.error("env.next binds VECTORIZE_FATWA to " + idx + ", not " + NEXT_FATWA_INDEX + ": check out the binding commit"); process.exit(1) }
    if (fatwaIndexOf(c)) { console.error("the top-level (live) config binds VECTORIZE_FATWA"); process.exit(1) }
    console.log("   config: env.next VECTORIZE_FATWA → " + idx)
  })' "$ROOT" || die "worker/wrangler.jsonc"
if [ $DRY = 0 ] && [ -f "$ROOT/FREEZE_NEXT" ]; then
  die "FREEZE_NEXT exists at $ROOT: scripts/wr.sh refuses every write to next. Window 1 moves it aside for this step and the deploy (mv FREEZE_NEXT FREEZE_NEXT.lifted-add72), and puts it back after"
fi

# (a) The bookmark, before any write.
step "(a) D1 $DB time-travel bookmark"
if [ $DRY = 1 ]; then
  wr d1 time-travel info "$DB" --env next --json
else
  BM="$(wr d1 time-travel info "$DB" --env next --json | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const m=s.match(/"bookmark"\s*:\s*"([^"]+)"/);if(!m)process.exit(1);console.log(m[1])})')" || die "no bookmark read"
  echo "$BM" > "$OUT/bookmark.txt"
  echo "   bookmark: $BM  (restore: scripts/wr.sh d1 time-travel restore $DB --env next --bookmark $BM)"
fi

# (b) The migrations: 0018_fatwas.sql is the only one expected.
step "(b) migrations on $DB (--env next)"
if [ $DRY = 1 ]; then
  wr d1 migrations list "$DB" --remote --env next
  wr d1 migrations apply "$DB" --remote --env next
else
  wr d1 migrations list "$DB" --remote --env next | tee "$OUT/migrations-list.txt"
  PENDING="$(grep -oE '[0-9]{4}_[A-Za-z0-9_-]+\.sql' "$OUT/migrations-list.txt" | sort -u || true)"
  if [ -z "$PENDING" ]; then
    echo "   no migration pending (0018 applied before)"
  elif [ "$PENDING" = "0018_fatwas.sql" ]; then
    wr d1 migrations apply "$DB" --remote --env next 2>&1 | tee "$OUT/migrations-apply.txt"
    grep -qE '0018_fatwas\.sql.*(✅|applied)|Successfully|No migrations to apply' "$OUT/migrations-apply.txt" || die "0018 not reported as applied (see $OUT/migrations-apply.txt)"
  else
    die "pending migrations other than 0018_fatwas.sql: $(echo $PENDING) — not applied; ask the coordinator"
  fi
fi

# (c) The rows.
step "(c) the fatwas' rows into $DB"
if [ $DRY = 1 ]; then
  node -e 'const r=require("fs").readFileSync(process.argv[1],"utf8").trim().split("\n").map(JSON.parse);console.log("   [dry] "+r.length+" rows ("+r.filter(x=>x.general).length+" general) would be upserted by id")' "$DATA/processed/fatwas.jsonl"
  wr d1 execute "$DB" --remote --env next --file "$DATA/processed/fatwas.sql" --json
else
  DATA_DIR="$DATA" node "$ROOT/scripts/index/fatwas-sql.mjs"
  wr d1 execute "$DB" --remote --env next --file "$DATA/processed/fatwas.sql" --json > "$OUT/rows.json" 2> "$OUT/rows.err" || { cat "$OUT/rows.err" >&2; die "d1 execute"; }
  node -e '
    const s = require("fs").readFileSync(process.argv[1], "utf8")
    let read = 0, written = 0, n = 0
    for (const m of s.matchAll(/"rows_read"\s*:\s*(\d+)/g)) read += +m[1]
    for (const m of s.matchAll(/"rows_written"\s*:\s*(\d+)/g)) { written += +m[1]; n++ }
    if (!n) { console.error("no rows_written in the output:\n" + s.slice(0, 800)); process.exit(1) }
    console.log("   rows_read " + read + ", rows_written " + written)' "$OUT/rows.json" || die "rows not confirmed (see $OUT/rows.json)"
  # The count back, by the primary key's index (one row read per fatwa, CLAUDE.md §12: no count(*) loop, this is once).
  wr d1 execute "$DB" --remote --env next --json --command "SELECT count(*) AS n, sum(general) AS g FROM fatwas" | tee "$OUT/rows-count.json" | grep -E '"(n|g)"' || true
fi

# (d) The index.
step "(d) Vectorize $INDEX"
if [ $DRY = 1 ]; then
  wr vectorize list --json
  wr vectorize create "$INDEX" --dimensions=1024 --metric=cosine --env next
else
  LIST="$(wr vectorize list --json)" || die "vectorize list"
  if grep -qE "\"name\": *\"$INDEX\"" <<<"$LIST"; then
    echo "   $INDEX exists"
  else
    wr vectorize create "$INDEX" --dimensions=1024 --metric=cosine --env next
  fi
  wr vectorize get "$INDEX" | tee "$OUT/index.txt"
  grep -qE "$INDEX.*1024.*cosine" "$OUT/index.txt" || die "$INDEX is not 1024-dimensional cosine"
fi

# (e) The vectors and keyword rows, through a local preview of env next.
step "(e) the general fatwas into $INDEX and fatwa_fts (bge-m3, two requests a second at most)"
DATA_DIR="$DATA" node "$ROOT/scripts/index/fatwa-index.mjs" --env next --estimate
PORT="${FATWA_PORT:-8797}"
TOKEN="$(node -e 'console.log(require("crypto").randomBytes(24).toString("hex"))')"
if [ $DRY = 1 ]; then
  wr dev --remote --env next -c ../scripts/night/fatwa-preview.jsonc --ip 127.0.0.1 --port "$PORT" --var ADMIN_ENABLED:true --var "ADMIN_TOKEN:<one-time>"
  echo "   [dry] then: WORKER_URL=http://127.0.0.1:$PORT node scripts/index/fatwa-index.mjs --env next"
else
  # Nothing else may answer on the port (another preview would take the indexer's requests).
  if curl -s -m 2 -o /dev/null "http://127.0.0.1:$PORT/"; then die "port $PORT is in use (set FATWA_PORT)"; fi
  (cd "$ROOT/worker" && exec bash "$WR" dev --remote --env next -c ../scripts/night/fatwa-preview.jsonc --ip 127.0.0.1 --port "$PORT" \
    --var ADMIN_ENABLED:true --var "ADMIN_TOKEN:$TOKEN" --show-interactive-dev-session=false) > "$OUT/dev.log" 2>&1 &
  DEV=$!
  trap 'kill $DEV 2>/dev/null || true; pkill -f "wrangler.*dev --remote --env next -c ../scripts/night/fatwa-preview.jsonc --ip 127.0.0.1 --port $PORT" 2>/dev/null || true' EXIT
  up=0
  for _ in $(seq 1 60); do
    kill -0 $DEV 2>/dev/null || { cat "$OUT/dev.log" >&2; die "the preview stopped (see $OUT/dev.log)"; }
    if curl -s -m 5 "http://127.0.0.1:$PORT/api/health" | grep -q '"ok":true'; then up=1; break; fi
    sleep 2
  done
  [ $up = 1 ] || { tail -30 "$OUT/dev.log" >&2; die "the preview did not answer /api/health in 120 s"; }
  echo "   preview of env next up on 127.0.0.1:$PORT"
  WORKER_URL="http://127.0.0.1:$PORT" ADMIN_TOKEN="$TOKEN" DATA_DIR="$DATA" node "$ROOT/scripts/index/fatwa-index.mjs" --env next | tee "$OUT/index-run.json" \
    || die "indexing did not complete (see the line above: an error stops it at once, skipped fatwas are counted at the end); rerun this script: every step is idempotent"
  kill $DEV 2>/dev/null || true
  wr vectorize info "$INDEX" || true
  echo "   (Vectorize counts its vectors a few seconds after the insert: vectorCount may show less at first)"
fi

# (f) Next.
step "(f) done$([ $DRY = 1 ] && echo ' (dry run)')"
cat <<EOF
   Next, in order (window 1):
   1. scripts/deploy.sh --env next   (the commit with the VECTORIZE_FATWA binding; FREEZE_NEXT still aside)
   2. scripts/night/fatwa-check.sh   (two questions with fatwa 2587 and its stored link, one with no number)
   3. mv FREEZE_NEXT.lifted-add72 FREEZE_NEXT, then: bash scripts/wr.sh d1 execute $DB --remote --env next --command "select 1"  → must be refused (2)
EOF
