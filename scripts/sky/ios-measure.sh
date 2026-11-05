#!/usr/bin/env bash
# «سماء» v11: one measured series on the iPhone SE (2nd generation) simulator, in the app's own WKWebView.
#   bash scripts/sky/ios-measure.sh <out dir> <name> '<sky-test.json>'
# Before it: a TEST build (VITE_SKY_TEST=1 npm run build:native && npx cap copy ios && bash web/scripts/ios-build.sh sim,
# in web/), the simulator of web/ios/App/build/simset-se2 booted with the app installed, and ~/.lock-sim held.
# The JSON is web/src/sky-test.ts's: the clock, the language, the place, the settings (look, qibla) and `probe`
# (web/src/sky-probe.ts). It is written into the installed app's folder, the app is launched fresh with its console
# attached, and at the probe's marks the screen is saved (`top`: the first screen; `scrolled`: 420 px down) and the
# memory read (the app's process and WebKit's content, GPU and network processes, by footprint).
set -uo pipefail
WEB="$(cd "$(dirname "$0")/../../web" && pwd)"
SET="$WEB/ios/App/build/simset-se2"
ID=com.alkhammashtalal.imuslim
UDID="$(cat "$SET/udid")"
OUT="$1"; NAME="$2"; JSON="$3"
sim() { xcrun simctl --set "$SET" "$@"; }
C="$(sim get_app_container "$UDID" "$ID" app)"
printf '%s' "$JSON" > "$C/public/sky-test.json"
sim terminate "$UDID" "$ID" >/dev/null 2>&1 || true
sleep 1
LOG="$OUT/$NAME.log"; : > "$LOG"
sim launch --console-pty --terminate-running-process "$UDID" "$ID" > "$LOG" 2>&1 &
LP=$!
wait_for() { for i in $(seq 1 ${2:-240}); do grep -q "SKYPROBE $1 " "$LOG" && return 0; sleep 0.5; done; echo "timeout waiting for $1" >&2; return 1; }
wait_for top 360 && { sleep 0.8; sim io "$UDID" screenshot "$OUT/$NAME-first.png" >/dev/null 2>&1; }
# memory while the first screen is shown: the app's process and its web content process(es)
APID="$(sim spawn "$UDID" launchctl list 2>/dev/null | awk '/UIKitApplication:com.alkhammashtalal.imuslim/ {print $1}' | head -1)"
WPIDS="$(pgrep -f 'iOS 18.1.simruntime.*(WebContentExtension|GPUExtension|NetworkingExtension)')"
{
  for p in $APID $WPIDS; do
    printf 'pid %s %s ' "$p" "$(ps -o comm= -p "$p" | sed 's#.*/##')"; footprint "$p" 2>/dev/null | grep -m1 -i "Footprint:" | sed 's/.*Footprint: //' || echo
  done
} > "$OUT/$NAME-mem.txt"
wait_for scrolled 60 && { sleep 0.4; sim io "$UDID" screenshot "$OUT/$NAME-scrolled.png" >/dev/null 2>&1; }
kill $LP 2>/dev/null; wait $LP 2>/dev/null
grep "SKYPROBE" "$LOG" | sed 's/^.*SKYPROBE/SKYPROBE/' > "$OUT/$NAME.probe"
echo "$NAME done: $(wc -l < "$OUT/$NAME.probe") marks"
