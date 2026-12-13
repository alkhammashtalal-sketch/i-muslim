#!/usr/bin/env bash
# The adhkar's reading mode in the iOS simulator, in the app's own WKWebView (relay/w1/topics/adhkar-focus.md): the shots
# and the numbers asked for, on the iPhone SE (3rd generation, iOS 18.5) and the iPhone 17 Pro Max (iOS 26.3); both
# have the view transition (Safari 18+), the CSS move is for iOS 15–17.
#   cd web && VITE_SKY_TEST=1 VITE_ADHKAR_FOCUS=1 npm run build:native && npx cap copy ios && bash scripts/ios-build.sh sim
#   bash web/scripts/adhkar-focus-sim.sh <out dir> [se|max|both] [shots|perf|all]
# Devices of their own in web/ios/App/build/simset-focus (git-ignored), booted headless; Simulator.app is never opened
# and the user's simulators are not touched. Each run writes /sky-test.json into the installed app's folder
# (web/src/sky-test.ts: the place, the language, the clock, the page, and focus-probe.ts's `focus`), launches the app
# with its console attached and acts on its marks:
#   - shots: ar and en, by day (08:40, «أذكار الصباح») and by night (21:30, «أذكار المساء»): the first screen, the sheet
#     open and the closing screen; each saved, then saved again with its framed texts' letters transparent, and the two
#     measured by adhkar-focus-ink.mjs (CLAUDE.md §8);
#   - perf: the counter's presses, the move, the drag and swipe, the sheet: focus-probe.ts's frames; again with the
#     vibration off, so a stall of the simulator's feedback generator shows apart.
# Riyadh, 13 December 2026. Needs ~/.lock-sim held and scripts/heavy/valves.sh passed.
set -uo pipefail

WEB="$(cd "$(dirname "$0")/.." && pwd)"
SET="$WEB/ios/App/build/simset-focus"
ID=com.alkhammashtalal.imuslim
APP="$WEB/ios/App/build/DerivedData-sim/Build/Products/Debug-iphonesimulator/App.app"
OUT="${1:?adhkar-focus-sim <out dir> [se|max|both] [shots|perf|all]}"
WHICH="${2:-both}"
WHAT="${3:-all}"
sim() { xcrun simctl --set "$SET" "$@"; }
[ -d "$APP" ] || { echo "adhkar-focus-sim: no simulator build; run ios-build.sh sim on a VITE_SKY_TEST=1 VITE_ADHKAR_FOCUS=1 build" >&2; exit 1; }
grep -rq "sky-test.json" "$APP/public/assets" || { echo "adhkar-focus-sim: the app is not a TEST build (VITE_SKY_TEST=1)" >&2; exit 1; }
grep -rq "ink-off" "$APP/public/assets" && grep -rq "fx-stage" "$APP/public/assets" || { echo "adhkar-focus-sim: the app has no reading mode (VITE_ADHKAR_FOCUS=1)" >&2; exit 1; }
mkdir -p "$SET" "$OUT" "$OUT/raw"

PLACE='{"lat":24.6877,"lng":46.7219,"timeZone":"Asia/Riyadh","name":"الرياض","source":"city"}'
DAY='2026-12-13T08:40:00+03:00'
NIGHT='2026-12-13T21:30:00+03:00'

device() { # <key> <name> <type> <runtime>: the device's udid, created once
  local f="$SET/udid-$1" u
  u="$(cat "$f" 2>/dev/null || true)"
  if [ -z "$u" ]; then
    u="$(sim create "$2 focus" "com.apple.CoreSimulator.SimDeviceType.$3" "com.apple.CoreSimulator.SimRuntime.$4")"
    echo "$u" > "$f"
  fi
  echo "$u"
}

wait_mark() { # <log> <mark> [tries]: until the probe's mark is in the log
  for _ in $(seq 1 "${3:-120}"); do grep -q "SKYPROBE $2 " "$1" && return 0; sleep 0.25; done
  echo "timeout waiting for $2" >&2
  return 1
}
mark_json() { grep "SKYPROBE $2 " "$1" | head -1 | sed "s/^.*SKYPROBE $2 //"; }

run() { # <udid> <name> <json> <ink: 1|0>
  local U="$1" N="$2" J="$3" INK="$4" C LOG LP
  C="$(sim get_app_container "$U" "$ID" app)"
  printf '%s' "$J" > "$C/public/sky-test.json"
  sim terminate "$U" "$ID" >/dev/null 2>&1 || true
  sleep 0.5
  LOG="$OUT/raw/$N.log"
  : > "$LOG"
  sim launch --console-pty --terminate-running-process "$U" "$ID" > "$LOG" 2>&1 &
  LP=$!
  if wait_mark "$LOG" shown 240; then
    if [ "$INK" = 1 ]; then
      wait_mark "$LOG" ink-on 40 && sim io "$U" screenshot "$OUT/$N.png" >/dev/null 2>&1
      wait_mark "$LOG" ink-off 40 && sim io "$U" screenshot "$OUT/raw/$N-inkoff.png" >/dev/null 2>&1
      mark_json "$LOG" ink-on > "$OUT/raw/$N-frames.json"
      local W
      W="$(mark_json "$LOG" shown | sed 's/.*"w":\([0-9.]*\).*/\1/')"
      node "$WEB/scripts/adhkar-focus-ink.mjs" "$OUT/$N.png" "$OUT/raw/$N-inkoff.png" "$OUT/raw/$N-frames.json" "$W" > "$OUT/$N-ink.json"
      echo "$N: ink $(node -e 'const j=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));console.log(`${j.measured} measured of ${j.frames}, ${j.off} off; cut: ${j.cut.length ? j.cut.join(" | ") : "none"}`)' "$OUT/$N-ink.json")"
    else
      sleep 1
      sim io "$U" screenshot "$OUT/$N.png" >/dev/null 2>&1
    fi
    wait_mark "$LOG" done 160 || true
  fi
  kill "$LP" 2>/dev/null
  wait "$LP" 2>/dev/null
  grep "SKYPROBE" "$LOG" | sed 's/^.*SKYPROBE/SKYPROBE/' > "$OUT/raw/$N.probe"
}

one() { # <key> <name> <type> <runtime>
  local K="$1" U
  U="$(device "$1" "$2" "$3" "$4")"
  sim boot "$U" 2>/dev/null || true
  sim bootstatus "$U" -b >/dev/null
  sim ui "$U" appearance light
  sim ui "$U" content_size large
  sim status_bar "$U" override --time "9:41" --dataNetwork wifi --wifiBars 3 --cellularBars 4 --batteryState charged --batteryLevel 100 2>/dev/null || true
  sim install "$U" "$APP"
  if [ "$WHAT" = all ] || [ "$WHAT" = shots ]; then
    for lang in ar en; do
      for when in day night; do
        local at part
        if [ "$when" = day ]; then at="$DAY"; part=morning; else at="$NIGHT"; part=evening; fi
        for show in first sheet end; do
          run "$U" "focus-$K-$lang-$when-$show" "{\"at\":\"$at\",\"lang\":\"$lang\",\"place\":$PLACE,\"path\":\"/today/adhkar?part=$part\",\"focus\":{\"show\":\"$show\",\"ink\":true}}" 1
        done
      done
    done
  fi
  if [ "$WHAT" = all ] || [ "$WHAT" = perf ]; then
    for lang in ar en; do
      for hap in on off; do
        local N="perf-$K-$lang" H=true
        if [ "$hap" = off ]; then N="perf-$K-$lang-nohaptics"; H=false; fi
        run "$U" "$N" "{\"at\":\"$DAY\",\"lang\":\"$lang\",\"place\":$PLACE,\"path\":\"/today/adhkar?part=morning&hadith=5508\",\"focus\":{\"perf\":true,\"haptics\":$H}}" 0
        mark_json "$OUT/raw/$N.log" perf > "$OUT/$N.json"
        echo "$N: $(cat "$OUT/$N.json")"
      done
    done
  fi
  sim shutdown "$U" >/dev/null 2>&1 || true
}

if [ "$WHICH" = se ] || [ "$WHICH" = both ]; then one se "iPhone SE 3" iPhone-SE-3rd-generation iOS-18-5; fi
if [ "$WHICH" = max ] || [ "$WHICH" = both ]; then one max "iPhone 17 Pro Max" iPhone-17-Pro-Max iOS-26-3; fi
echo "adhkar-focus-sim: $OUT"
