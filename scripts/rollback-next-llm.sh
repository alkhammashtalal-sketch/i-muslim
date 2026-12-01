#!/usr/bin/env bash
# One command back to next's server as it was before the model fix of 19 November 2026 (Talal's order that day:
# Cloudflare retires @cf/deepseek-ai/deepseek-v4-flash-0731 and deepseek-v4-pro-0813 on 20 November 2026; keep the
# old setting in its own commit, to go back with one command).
#
#   bash scripts/rollback-next-llm.sh            # back to the version below, then the smoke check
#   bash scripts/rollback-next-llm.sh --dry-run  # the same command, checked by wrangler, nothing changes
#
# The version below is the one next served before the fix: commit 9a44ce3f (build 26), deployed 11 November 2026.
# Going back is allowed: wrangler.jsonc and the Durable Object migrations are the same in both (decision 122).
# Note: after 20 November that version's model is retired, so going back only helps while it still answers.
#
# Every wrangler call goes through scripts/wr.sh. While FREEZE_NEXT exists here, the call runs from a clean
# worktree of the commit on branch fix-llm-1017-next that lifted it for this fix (Talal's leave of 19 November).
set -euo pipefail

PREV="0539a231-1a38-469c-b171-fc3f13d96794"
DRY=""
[ "${1:-}" = "--dry-run" ] && DRY="--dry-run"

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
RUN_ROOT="$ROOT"
TMP=""
if [ -f "$ROOT/FREEZE_NEXT" ]; then
  LIFT="$(git -C "$ROOT" log --format=%H -1 --diff-filter=D fix-llm-1017-next -- FREEZE_NEXT)"
  if [ -z "$LIFT" ]; then
    echo "❌ rollback: FREEZE_NEXT exists and no commit on fix-llm-1017-next lifted it" >&2
    exit 1
  fi
  TMP="$(mktemp -d)/rollback-next-${LIFT:0:8}"
  git -C "$ROOT" worktree add --detach "$TMP" "$LIFT" >/dev/null
  trap 'git -C "$ROOT" worktree remove --force "$TMP" >/dev/null 2>&1 || true' EXIT
  ln -s "$ROOT/worker/node_modules" "$TMP/worker/node_modules"
  RUN_ROOT="$TMP"
fi

cd "$RUN_ROOT/worker"
bash ../scripts/wr.sh versions deploy "$PREV@100%" --env next -y $DRY \
  --message "rollback: back to $PREV (commit 9a44ce3f) from the model fix of 19 November 2026"
if [ -z "$DRY" ]; then
  bash ../scripts/smoke-next.sh https://i-muslim-next.alkhammashtalal.workers.dev
fi
echo "rollback: done${DRY:+ (dry run)}"
