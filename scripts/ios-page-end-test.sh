#!/usr/bin/env bash
# The native net of Talal 16 Dec §1.3 on the simulator: the web content process is ended by hand (kill -9, as jetsam
# does) while «مظهر يومك» is open and scrolled; the reload must come under the launch screen and give back the settings
# and their scroll, without the welcome. Screens every ~0.3 s from the kill (the cover, then the page).
#   bash scripts/ios-page-end-test.sh [out dir] [device name]
# Before it: the TEST build of scripts/ios-memory-gate.sh (APP= the same), and ~/.lock-sim held.
set -uo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
APP="${APP:-$ROOT/web/ios/App/build/DerivedData-sim/Build/Products/Debug-iphonesimulator/App.app}"
ID=com.alkhammashtalal.imuslim
OUT="${1:-$ROOT/out/page-end/$(date +%Y%m%d-%H%M)}"
DEV="${2:-iPhone 17 Pro Max}"
mkdir -p "$OUT"
UDID="$(xcrun simctl list devices available | grep -F "$DEV (" | head -1 | sed -E 's/.*\(([0-9A-F-]{36})\).*/\1/')"
[ -n "$UDID" ] || { echo "no simulator «$DEV»" >&2; exit 2; }
xcrun simctl boot "$UDID" >/dev/null 2>&1 || true
xcrun simctl bootstatus "$UDID" -b >/dev/null 2>&1
xcrun simctl install "$UDID" "$APP" || exit 2
C="$(xcrun simctl get_app_container "$UDID" "$ID" app)"
printf '{"at":"2026-12-16T09:10:00+03:00","lang":"ar","place":{"lat":21.27,"lng":40.42,"timeZone":"Asia/Riyadh","source":"city","name":"الطائف"},"thumbs":{"hold":true}}' > "$C/public/sky-test.json"
LOG="$OUT/app.log"; : > "$LOG"
xcrun simctl launch --console-pty --terminate-running-process "$UDID" "$ID" > "$LOG" 2>&1 &
LP=$!
for _ in $(seq 1 240); do grep -q 'SKYPROBE held ' "$LOG" && break; sleep 0.5; done
grep -q 'SKYPROBE held ' "$LOG" || { echo "no held mark" >&2; kill $LP; exit 1; }
sleep 1
xcrun simctl io "$UDID" screenshot "$OUT/0-before.png" >/dev/null 2>&1
ROOTPID="$(ps -axo pid=,command= | awk -v u="$UDID" 'index($0, "launchd_sim") && index($0, u) {print $1; exit}')"
WC="$(ps -axo pid=,ppid=,comm= | awk -v r="$ROOTPID" '{ p[$1] = $2; c[$1] = $0 } END { for (k in p) { x = k; while (x != "" && x != r && x != 1 && x in p) x = p[x]; if (x == r && c[k] ~ /WebContent/) print k } }' | head -1)"
[ -n "$WC" ] || { echo "no web content process" >&2; kill $LP; exit 1; }
kill -9 "$WC"
for i in 1 2 3 4 5 6 7 8 9 10; do xcrun simctl io "$UDID" screenshot "$OUT/$i-after-kill.png" >/dev/null 2>&1; done
for _ in $(seq 1 60); do grep -q 'SKYPROBE back ' "$LOG" && break; sleep 0.5; done
xcrun simctl io "$UDID" screenshot "$OUT/z-back.png" >/dev/null 2>&1
kill $LP 2>/dev/null; wait $LP 2>/dev/null
xcrun simctl terminate "$UDID" "$ID" >/dev/null 2>&1
HELD="$(grep -a 'SKYPROBE held ' "$LOG" | sed 's/.*"scrollTop":\([0-9]*\).*/\1/')"
BACK="$(grep -a 'SKYPROBE back ' "$LOG" | sed 's/.*SKYPROBE back //')"
echo "killed $WC; terminated lines: $(grep -c 'WebView process terminated' "$LOG"), net lines: $(grep -c "the page's process ended" "$LOG")"
echo "held scroll $HELD; back: $BACK"
node -e '
const [held, back] = [Number(process.argv[1]), JSON.parse(process.argv[2] || "null")]
const ok = back && back.settingsOpen && !back.welcome && Math.abs(back.scrollTop - held) <= 2 && back.pageEnded >= 1
console.log(ok ? "PASS" : "FAIL")
process.exit(ok ? 0 : 1)' "$HELD" "$BACK"
