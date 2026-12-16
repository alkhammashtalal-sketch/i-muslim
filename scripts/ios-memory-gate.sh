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
# Pass, on every device:
#   - no «WebView process terminated» in the app's log and the page never started again (one «boot» mark);
#   - the peak footprint of the web content process under its cap (CAP_<device> MB below, measured 16 Dec; the
#     simulator has no jetsam, so the cap stands for it), and the page's layers under LAYER_CAP MB (the debug build's
#     count, AppViewController.swift LayerCount: the measure that told the old grid apart, 910 / 482 / 339 MB on the
#     three iPhones against 166 / 121 / 59);
#   - every preview drawn within 1 s of showing, and none blank again once drawn (thumbs-probe.ts: over1s, blankAgain).
# The numbers of each run: <out>/<device>/gate.json; the app's log beside it.
set -uo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
APP="${APP:-$ROOT/web/ios/App/build/DerivedData-sim/Build/Products/Debug-iphonesimulator/App.app}"
ID=com.alkhammashtalal.imuslim
OUT="${1:-$ROOT/out/memory-gate/$(date +%Y%m%d-%H%M)}"
PASSES="${PASSES:-30}"
LOOKS="${LOOKS:-5}"
LANG_="${GATE_LANG:-ar}"
IFS=',' read -r -a DEVS <<< "${DEVICES:-iPhone 17 Pro Max,iPhone 13 mini,iPhone SE (3rd generation)}"
# the caps (MB of the web content process's footprint): the peaks measured on 16 Dec with the pictures (Pro Max 162 to
# 232, 13 mini 198, SE 268; c8f3c5830: 248, 363, 305) and a fifth more; the layers' cap for all three
cap_of() {
  case "$1" in
    *"Pro Max"*) echo "${CAP_PROMAX:-280}" ;;
    *"13 mini"*) echo "${CAP_MINI:-280}" ;;
    *SE*) echo "${CAP_SE:-320}" ;;
    *) echo "${CAP_OTHER:-320}" ;;
  esac
}
LAYER_CAP="${LAYER_CAP:-250}"
[ -d "$APP" ] || { echo "gate: no app at $APP (build it first, see the head of this file)" >&2; exit 2; }
grep -rqE 'sky-test\.json' "$APP/public/assets" || { echo "gate: $APP is not a TEST build (VITE_SKY_TEST=1)" >&2; exit 2; }
# the looks' pictures (web/public/looks, option (c)) drawn from this very code, and served by the app's server: the
# app carries none and fetches them from it (web/src/v2/home/builder/look-pictures.ts). The server is the build's
# VITE_API_BASE: `next` once deployed with this code, or before that a preview of this branch's web build
# (in web/: npx vite build --outDir <d> && npx vite preview --outDir <d> --port <p>, and the TEST build made with
# VITE_API_BASE=http://localhost:<p>).
node "$ROOT/web/scripts/looks-pictures-hash.mjs" --check || exit 2
API="$(grep -o 'connect-src [^;"]*' "$APP/public/index.html" | head -1 | awk '{print $NF}')"
PIC="looks/$LANG_/$(node -p "Object.keys(require('$ROOT/web/src/v2/home/builder/pictures.json').looks)[0]").webp"
if ! curl -sf "$API/$PIC" | cmp -s - "$ROOT/web/public/$PIC"; then
  echo "gate: $API/$PIC is not this code's picture (the server has not this build: see above)" >&2
  exit 2
fi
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
  xcrun simctl boot "$UDID" >/dev/null 2>&1 || true
  xcrun simctl bootstatus "$UDID" -b >/dev/null 2>&1
  xcrun simctl install "$UDID" "$APP" || { echo "gate: install failed on $DEV" | tee -a "$SUMMARY"; FAIL=1; continue; }
  C="$(xcrun simctl get_app_container "$UDID" "$ID" app)"
  printf '{"at":"2026-12-16T09:10:00+03:00","lang":"%s","place":{"lat":21.27,"lng":40.42,"timeZone":"Asia/Riyadh","source":"city","name":"الطائف"},"thumbs":{"passes":%s,"looks":%s}}' "$LANG_" "$PASSES" "$LOOKS" > "$C/public/sky-test.json"
  LOG="$D/app.log"; : > "$LOG"
  xcrun simctl launch --console-pty --terminate-running-process "$UDID" "$ID" > "$LOG" 2>&1 &
  LP=$!
  MEM="$D/mem.tsv"; printf 't\tpid\tname\tmb\n' > "$MEM"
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
    [ -f "$D/open.png" ] || { grep -q 'SKYPROBE open ' "$LOG" && xcrun simctl io "$UDID" screenshot "$D/open.png" >/dev/null 2>&1; }
    [ -f "$D/pass1.png" ] || { grep -q 'SKYPROBE pass {"n":1,' "$LOG" && xcrun simctl io "$UDID" screenshot "$D/pass1.png" >/dev/null 2>&1; }
    grep -qE 'SKYPROBE (end|fail) ' "$LOG" && break
    [ "$now" -gt "$LIMIT" ] && { echo "SKYPROBE fail {\"why\":\"timeout ${LIMIT}s\"}" >> "$LOG"; break; }
    sleep 1
  done
  # the footprint's breakdown of the web content process at the end (its IOSurface and layers)
  WC="$(awk -F'\t' '$3 ~ /WebContent/ {p=$2} END {print p}' "$MEM")"
  [ -n "$WC" ] && footprint "$WC" > "$D/footprint-webcontent.txt" 2>&1
  xcrun simctl io "$UDID" screenshot "$D/end.png" >/dev/null 2>&1
  kill $LP 2>/dev/null; wait $LP 2>/dev/null
  xcrun simctl terminate "$UDID" "$ID" >/dev/null 2>&1
  xcrun simctl shutdown "$UDID" >/dev/null 2>&1
  CAP="$(cap_of "$DEV")"
  LAYER_CAP="$LAYER_CAP" node - "$D" "$DEV" "$CAP" <<'EOF' | tee -a "$SUMMARY"
const fs = require('fs'), path = require('path')
const [d, dev, cap] = process.argv.slice(2)
const log = fs.readFileSync(path.join(d, 'app.log'), 'utf8')
const marks = log.split('\n').filter((l) => l.includes('SKYPROBE ')).map((l) => { const m = l.slice(l.indexOf('SKYPROBE ') + 9); const i = m.indexOf(' '); let data = null; try { data = JSON.parse(m.slice(i + 1)) } catch {} return { mark: m.slice(0, i), data } })
const terminated = (log.match(/WebView process terminated/g) || []).length
const boots = marks.filter((m) => m.mark === 'boot').length
const end = marks.filter((m) => m.mark === 'end').pop()?.data
const fail = marks.find((m) => m.mark === 'fail')?.data
const rows = fs.readFileSync(path.join(d, 'mem.tsv'), 'utf8').trim().split('\n').slice(1).map((l) => l.split('\t'))
const peak = (re) => Math.max(0, ...rows.filter((r) => re.test(r[2])).map((r) => Number(r[3]) || 0))
const wc = peak(/WebContent/), gpu = peak(/GPU/), app = peak(/^App$/)
// the page's layers with a picture, counted by the app (AppViewController.swift LayerCount): their peak, in MB
const lay = log.split('\n').filter((l) => l.includes('LAYERS ')).map((l) => { try { return JSON.parse(l.slice(l.indexOf('{'))) } catch { return null } }).filter(Boolean)
const layerMB = Math.max(0, ...lay.map((x) => x.mb)), layerCount = Math.max(0, ...lay.map((x) => x.backed))
const out = { device: dev, terminated, boots, peakWebContentMB: wc, peakGpuMB: gpu, peakAppMB: app, peakLayerMB: layerMB, peakBackedLayers: layerCount, capMB: Number(cap), over1s: end?.over1s ?? null, blankAgain: end?.blankAgain ?? null, maxWaitMs: end?.maxWait ?? null, end, fail }
const why = []
if (terminated) why.push(`${terminated} terminated`)
if (boots !== 1) why.push(`${boots} boots`)
if (!end) why.push(`no end${fail ? ' (' + fail.why + ')' : ''}`)
if (wc >= Number(cap)) why.push(`web content ${wc} MB ≥ ${cap}`)
if (!lay.length) why.push('layers not counted (a debug TEST build counts them)')
else if (layerMB >= Number(process.env.LAYER_CAP)) why.push(`layers ${layerMB} MB ≥ ${process.env.LAYER_CAP}`)
if (end && end.over1s) why.push(`${end.over1s} previews over 1 s`)
if (end && end.blankAgain) why.push(`${end.blankAgain} blank again`)
out.pass = why.length === 0
out.why = why
fs.writeFileSync(path.join(d, 'gate.json'), JSON.stringify(out, null, 2))
console.log(`${out.pass ? 'PASS' : 'FAIL'} ${dev}: terminated ${terminated}, boots ${boots}, peak WebContent ${wc} MB (cap ${cap}), GPU ${gpu} MB, app ${app} MB, layers ${layerMB} MB in ${layerCount}, max wait ${out.maxWaitMs} ms, over 1 s ${out.over1s}, blank again ${out.blankAgain}${why.length ? ' — ' + why.join('; ') : ''}`)
process.exitCode = out.pass ? 0 : 1
EOF
  [ "${PIPESTATUS[0]}" -eq 0 ] || FAIL=1
done
echo "gate: $OUT ($([ $FAIL -eq 0 ] && echo PASS || echo FAIL))"
exit $FAIL
