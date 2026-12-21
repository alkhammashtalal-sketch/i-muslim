#!/usr/bin/env bash
# The memory gate of «التصاميم الجاهزة» before every TestFlight (Talal 16 Dec, relay/w1/topics/talal-1216-review.md §1.4
# and §7.5). On each simulator: the settings opened, the looks' grid scrolled from its first row to its last and back
# PASSES times, LOOKS looks picked; and all along the memory of the app's WebKit processes read by footprint.
#
#   bash scripts/ios-memory-gate.sh [out dir]          # every device of DEVICES
#   DEVICES="iPhone 13 mini" PASSES=3 bash scripts/ios-memory-gate.sh /tmp/g
#
# Before it (in web/): the looks' pictures drawn from this code (web/scripts/looks-pictures.ts; checked below) and on
# the app's server (below), then a TEST build of the branch that goes to TestFlight, with its own flags:
#   VITE_SKY_TEST=1 npm run build:native && npx cap sync ios && bash scripts/ios-build.sh sim
# and ~/.lock-sim held (the skill heavy-locks), after `bash scripts/heavy/valves.sh`.
#
# Each device is run RUNS times (3 by default). Pass, on every device (scripts/ios-memory-gate-judge.mjs):
#   - on every run: no «WebView process terminated» in the app's log and the page never started again (one «boot» mark);
#   - the median of the runs' peak footprints of the web content process under its cap (CAP_<device> MB below,
#     measured 16 Dec; the simulator has no jetsam, so the cap stands for it; the peak at launch moves by about 40 MB
#     from run to run, the review of 20 Dec), and on every run the page's layers under its LAYER_CAP_<device> MB (the debug build's
#     count, AppViewController.swift LayerCount: the measure that told the old grid apart, 910 / 482 / 339 MB on the
#     three iPhones against 167 / 122 / 59);
#   - on every run, every preview drawn within 1 s of showing, and none blank again once drawn (thumbs-probe.ts: over1s, blankAgain).
# The numbers: <out>/<device>/gate.json; each run's log and samples in <out>/<device>/run<N>/.
set -uo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
APP="${APP:-$ROOT/web/ios/App/build/DerivedData-sim/Build/Products/Debug-iphonesimulator/App.app}"
ID=com.alkhammashtalal.imuslim
OUT="${1:-$ROOT/out/memory-gate/$(date +%Y%m%d-%H%M)}"
PASSES="${PASSES:-30}"
LOOKS="${LOOKS:-5}"
RUNS="${RUNS:-3}"
LANG_="${GATE_LANG:-ar}"
IFS=',' read -r -a DEVS <<< "${DEVICES:-iPhone 17 Pro Max,iPhone 13 mini,iPhone SE (3rd generation)}"
# the caps (MB), from the peaks measured on 16 Dec with each ready look a shipped ground and its live words (Pro Max:
# web content 186, layers 167; 13 mini: 214, 122; SE: 201, 59; the same with the server unreachable) and about an eighth
# more; the base c8f3c5830 fails every one of them (web content 248, 363, 305; layers 910, 482, 339)
cap_of() {
  case "$1" in
    *"Pro Max"*) echo "${CAP_PROMAX:-210}" ;;
    *"13 mini"*) echo "${CAP_MINI:-240}" ;;
    *SE*) echo "${CAP_SE:-230}" ;;
    *) echo "${CAP_OTHER:-240}" ;;
  esac
}
layer_cap_of() {
  case "$1" in
    *"Pro Max"*) echo "${LAYER_CAP_PROMAX:-190}" ;;
    *"13 mini"*) echo "${LAYER_CAP_MINI:-140}" ;;
    *SE*) echo "${LAYER_CAP_SE:-80}" ;;
    *) echo "${LAYER_CAP_OTHER:-190}" ;;
  esac
}
[ -d "$APP" ] || { echo "gate: no app at $APP (build it first, see the head of this file)" >&2; exit 2; }
grep -rqE 'sky-test\.json' "$APP/public/assets" || { echo "gate: $APP is not a TEST build (VITE_SKY_TEST=1)" >&2; exit 2; }
# the looks' grounds (web/public/looks, one picture per look and reading direction, shipped in the app; their words are
# set live, builder/thumb-text.tsx) drawn from this very code, and carried by this build: nothing is fetched
node "$ROOT/web/scripts/looks-pictures-hash.mjs" --check || exit 2
for f in "$ROOT"/web/public/looks/*.webp; do
  cmp -s "$f" "$APP/public/looks/$(basename "$f")" || { echo "gate: $APP does not carry this code's $(basename "$f") (build it again)" >&2; exit 2; }
done
mkdir -p "$OUT"

# the pids of a simulator's processes (its launchd_sim and all under it), by its UDID
sim_pids() {
  local root
  root="$(ps -axo pid=,command= | awk -v u="$1" 'index($0, "launchd_sim") && index($0, u) {print $1; exit}')"
  [ -n "$root" ] || return 0
  ps -axo pid=,ppid= | awk -v r="$root" '{ p[$1] = $2 } END { for (k in p) { x = k; while (x != "" && x != r && x != 1 && x in p) x = p[x]; if (x == r) print k } }'
}
# footprint in MB of a pid (0 if gone)
fp_mb() {
  footprint "$1" 2>/dev/null | sed -nE '1,4s/.*Footprint: ([0-9.]+) (B|KB|MB|GB).*/\1 \2/p' | head -1 | awk '{ v = $1; if ($2 == "KB") v /= 1024; else if ($2 == "GB") v *= 1024; else if ($2 == "B") v /= 1048576; print int(v) }'
}

FAIL=0
SUMMARY="$OUT/summary.txt"; : > "$SUMMARY"
for DEV in "${DEVS[@]}"; do
  UDID="$(xcrun simctl list devices available | grep -F "$DEV (" | head -1 | sed -E 's/.*\(([0-9A-F-]{36})\).*/\1/')"
  [ -n "$UDID" ] || { echo "gate: no simulator named «$DEV»" | tee -a "$SUMMARY"; FAIL=1; continue; }
  D="$OUT/$(echo "$DEV" | tr ' ()' '-__')"; mkdir -p "$D"
  echo "gate: $DEV ($UDID)"
  for RUN in $(seq 1 "$RUNS"); do
    R="$D/run$RUN"; mkdir -p "$R"
    xcrun simctl boot "$UDID" >/dev/null 2>&1 || true
    xcrun simctl bootstatus "$UDID" -b >/dev/null 2>&1
    xcrun simctl install "$UDID" "$APP" || { echo "gate: install failed on $DEV" | tee -a "$SUMMARY"; FAIL=1; continue 2; }
    C="$(xcrun simctl get_app_container "$UDID" "$ID" app)"
    printf '{"at":"2026-12-16T09:10:00+03:00","lang":"%s","place":{"lat":21.27,"lng":40.42,"timeZone":"Asia/Riyadh","source":"city","name":"الطائف"},"thumbs":{"passes":%s,"looks":%s}}' "$LANG_" "$PASSES" "$LOOKS" > "$C/public/sky-test.json"
    LOG="$R/app.log"; : > "$LOG"
    xcrun simctl launch --console-pty --terminate-running-process "$UDID" "$ID" > "$LOG" 2>&1 &
    LP=$!
    MEM="$R/mem.tsv"; printf 't\tpid\tname\tmb\n' > "$MEM"
    T0=$(date +%s)
    LIMIT=$(( 120 + PASSES * 40 + LOOKS * 10 ))
    while :; do
      now=$(( $(date +%s) - T0 ))
      for p in $(sim_pids "$UDID"); do
        n="$(ps -o comm= -p "$p" 2>/dev/null | sed 's#.*/##')"
        case "$n" in
          *WebContent* | *GPU* | App) printf '%s\t%s\t%s\t%s\n' "$now" "$p" "$n" "$(fp_mb "$p")" >> "$MEM" ;;
        esac
      done
      # the shots: the grid as it opens, and after the first pass
      [ -f "$R/open.png" ] || { grep -q 'SKYPROBE open ' "$LOG" && xcrun simctl io "$UDID" screenshot "$R/open.png" >/dev/null 2>&1; }
      [ -f "$R/pass1.png" ] || { grep -q 'SKYPROBE pass {"n":1,' "$LOG" && xcrun simctl io "$UDID" screenshot "$R/pass1.png" >/dev/null 2>&1; }
      grep -qE 'SKYPROBE (end|fail) ' "$LOG" && break
      [ "$now" -gt "$LIMIT" ] && { echo "SKYPROBE fail {\"why\":\"timeout ${LIMIT}s\"}" >> "$LOG"; break; }
      sleep 1
    done
    # the footprint's breakdown of the web content process at the end (its IOSurface and layers)
    WC="$(awk -F'\t' '$3 ~ /WebContent/ {p=$2} END {print p}' "$MEM")"
    [ -n "$WC" ] && footprint "$WC" > "$R/footprint-webcontent.txt" 2>&1
    xcrun simctl io "$UDID" screenshot "$R/end.png" >/dev/null 2>&1
    kill $LP 2>/dev/null; wait $LP 2>/dev/null
    xcrun simctl terminate "$UDID" "$ID" >/dev/null 2>&1
    xcrun simctl shutdown "$UDID" >/dev/null 2>&1
  done
  CAP="$(cap_of "$DEV")"
  node "$ROOT/scripts/ios-memory-gate-judge.mjs" "$D" "$DEV" "$CAP" "$(layer_cap_of "$DEV")" | tee -a "$SUMMARY"
  [ "${PIPESTATUS[0]}" -eq 0 ] || FAIL=1
done
echo "gate: $OUT ($([ $FAIL -eq 0 ] && echo PASS || echo FAIL))"
exit $FAIL
