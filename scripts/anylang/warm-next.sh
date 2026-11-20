#!/usr/bin/env bash
# The language packs' one-time warm-up on env next (add-on 0072-add210 §1, decision 143 (1) and (3)). Paid: Workers AI
# calls of the layer's two models, within the layer's lifetime $35 (add-on 0072-add211 §2, the warm-up and the on-demand
# routes together), its daily cap and the shared monthly budget (worker/src/config/anylang.json lifetimeUsd, warm). Run by
# window 1 on Talal's order, after the 1.3 deploy on next (the migrations 0019_anylang.sql, 0020_anylang_packs.sql and
# 0021_anylang_cap.sql applied, the Worker with GET /api/anylang/pack deployed):
#
#   scripts/anylang/warm-next.sh [--dry-run] [warm.ts options: --langs …, --phase …, --max-usd …, --max-units …]
#   (--phase content is refused, «ui_first», until the interface is passed in every listed language: decision 220 (و),
#    enforced by the Worker's warm-up route from its row «*»/«ui», read by its key, and printed by warm.ts)
#   scripts/anylang/warm-next.sh --report     the real cost so far (the lifetime total of the $35, and the warm-up's
#                                             own), what is still uncovered by language and by phase, and the packs
#                                             sealed (no model call)
#
# Run from a checkout of the deployed commit, after `npm ci` in worker/ (the pinned wrangler), with FREEZE_NEXT moved
# aside by window 1 (scripts/wr.sh refuses a remote dev on next while it exists) and put back after. Each step printed,
# stopping at the first error, every wrangler call through scripts/wr.sh:
#   (a) D1 imuslim-next's time-travel bookmark, recorded before any write;
#   (b) the migrations on imuslim-next: 0019, 0020 and 0021 must be applied already (this script applies none);
#   (c) a local preview of scripts/anylang/warm-preview.jsonc (the Worker's code with AI and D1 imuslim-next only) with a
#       one-time admin token made here (no secret is created or read; next's public Worker keeps its admin routes
#       closed), and scripts/anylang/warm.ts against it: the interface of every listed world language, then the short
#       content, then the packs; then the real cost (--report).
# Resumable: when it stops at the day's share of the cap, run it again after 00:00 Riyadh time; it goes on where it
# stopped. The estimate first (no request): cd worker && npx vite-node ../scripts/anylang/warm.ts --estimate
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
WR="$ROOT/scripts/wr.sh"
DB="imuslim-next"
DRY=0
PASS=()
for a in "$@"; do
  case "$a" in
    --dry-run) DRY=1 ;;
    *) PASS+=("$a") ;;
  esac
done
export CI=1
OUT="${WARM_OUT:-$(mktemp -d)}"
mkdir -p "$OUT"
step() { echo; echo "== anylang-warm ($(TZ=Asia/Riyadh date +%H:%M:%S)): $*"; }
die() { echo "❌ anylang-warm: $*" >&2; exit 1; }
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
[ $DRY = 1 ] || [ -x "$ROOT/worker/node_modules/.bin/wrangler" ] || die "no worker/node_modules: run npm ci in worker/ first (the pinned wrangler)"
if [ $DRY = 0 ] && [ -f "$ROOT/FREEZE_NEXT" ]; then
  die "FREEZE_NEXT exists at $ROOT: scripts/wr.sh refuses a remote dev on next. Window 1 moves it aside for this run and puts it back after"
fi
(cd "$ROOT/worker" && npx vite-node ../scripts/anylang/warm.ts --estimate ${PASS[@]+"${PASS[@]}"}) | tee "$OUT/estimate.json"

# (a) The bookmark, before any write.
step "(a) D1 $DB time-travel bookmark"
if [ $DRY = 1 ]; then
  wr d1 time-travel info "$DB" --env next --json
else
  BM="$(wr d1 time-travel info "$DB" --env next --json | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const m=s.match(/"bookmark"\s*:\s*"([^"]+)"/);if(!m)process.exit(1);console.log(m[1])})')" || die "no bookmark read"
  echo "$BM" > "$OUT/bookmark.txt"
  echo "   bookmark: $BM"
fi

# (b) The migrations: none of the layer's may be pending (they come with the 1.3 deploy, not from here).
step "(b) migrations on $DB (--env next): 0019, 0020 and 0021 applied"
if [ $DRY = 1 ]; then
  wr d1 migrations list "$DB" --remote --env next
else
  wr d1 migrations list "$DB" --remote --env next | tee "$OUT/migrations-list.txt"
  if grep -qE '0019_anylang\.sql|0020_anylang_packs\.sql|0021_anylang_cap\.sql' "$OUT/migrations-list.txt"; then
    die "0019_anylang.sql, 0020_anylang_packs.sql or 0021_anylang_cap.sql is still pending on $DB: deploy 1.3 first (its migrations with it)"
  fi
fi

# (c) The preview and the warm-up.
step "(c) the warm-up through a local preview of env next"
PORT="${WARM_PORT:-8798}"
TOKEN="$(node -e 'console.log(require("crypto").randomBytes(24).toString("hex"))')"
if [ $DRY = 1 ]; then
  wr dev --remote --env next -c ../scripts/anylang/warm-preview.jsonc --ip 127.0.0.1 --port "$PORT" --var ADMIN_ENABLED:true --var "ADMIN_TOKEN:<one-time>"
  echo "   [dry] then: WORKER_URL=http://127.0.0.1:$PORT npx vite-node ../scripts/anylang/warm.ts ${PASS[*]:-}"
  exit 0
fi
if curl -s -m 2 -o /dev/null "http://127.0.0.1:$PORT/"; then die "port $PORT is in use (set WARM_PORT)"; fi
(cd "$ROOT/worker" && exec bash "$WR" dev --remote --env next -c ../scripts/anylang/warm-preview.jsonc --ip 127.0.0.1 --port "$PORT" \
  --var ADMIN_ENABLED:true --var "ADMIN_TOKEN:$TOKEN" --show-interactive-dev-session=false) > "$OUT/dev.log" 2>&1 &
DEV=$!
trap 'kill $DEV 2>/dev/null || true; pkill -f "wrangler.*dev --remote --env next -c ../scripts/anylang/warm-preview.jsonc --ip 127.0.0.1 --port $PORT" 2>/dev/null || true' EXIT
up=0
for _ in $(seq 1 60); do
  kill -0 $DEV 2>/dev/null || { cat "$OUT/dev.log" >&2; die "the preview stopped (see $OUT/dev.log)"; }
  if curl -s -m 5 "http://127.0.0.1:$PORT/api/health" | grep -q '"ok":true'; then up=1; break; fi
  sleep 2
done
[ $up = 1 ] || { tail -30 "$OUT/dev.log" >&2; die "the preview did not answer /api/health in 120 s"; }
echo "   preview of env next up on 127.0.0.1:$PORT"
(cd "$ROOT/worker" && WORKER_URL="http://127.0.0.1:$PORT" ADMIN_TOKEN="$TOKEN" npx vite-node ../scripts/anylang/warm.ts ${PASS[@]+"${PASS[@]}"}) | tee "$OUT/warm-run.txt" \
  || die "the warm-up stopped at an error (see the line above); run this script again: it goes on where it stopped"
kill $DEV 2>/dev/null || true
step "done: the real cost is in the last block above (realCostSoFar), and again with --report"
