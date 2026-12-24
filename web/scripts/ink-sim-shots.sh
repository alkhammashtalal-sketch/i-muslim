#!/usr/bin/env bash
# «حبر» on the iOS simulator, in the app's own WKWebView (ink-foundation-140; the review of 21 Dec 2026): every screen
# the style draws, on the iPhone SE (3rd generation, iOS 18.5) and the iPhone 17 Pro Max (iOS 26.3), in Arabic and
# English, by day (11:00) and by night (22:00), Riyadh, 14 December 2026; each with its texts' contrast on what is under
# them (screen-probe.ts), and the launch's first frame with the flag on and off (median of three, on the SE).
#   cd web && VITE_SKY_TEST=1 VITE_THEME_INK=on npm run build:native && npx cap copy ios && bash scripts/ios-build.sh sim
#   bash web/scripts/ink-sim-shots.sh <out dir> shots [se|max|both]       (ONLY=<screen> for one screen)
#   bash web/scripts/ink-sim-shots.sh <out dir> timing <the flag-off TEST build's folder (vite build --mode native)>
# Devices of their own in web/ios/App/build/simset-ink (git-ignored), booted headless; Simulator.app is never opened
# and the user's simulators are not touched. Each run writes /sky-test.json into the installed app's folder and
# launches the app with its console attached. Needs ~/.lock-sim held and scripts/heavy/valves.sh passed.
set -uo pipefail

WEB="$(cd "$(dirname "$0")/.." && pwd)"
SET="$WEB/ios/App/build/simset-ink"
ID=com.alkhammashtalal.imuslim
APP="$WEB/ios/App/build/DerivedData-sim/Build/Products/Debug-iphonesimulator/App.app"
OUT="${1:?ink-sim-shots <out dir> shots|timing …}"
WHAT="${2:-shots}"
sim() { xcrun simctl --set "$SET" "$@"; }
[ -d "$APP" ] || { echo "ink-sim-shots: no simulator build" >&2; exit 1; }
grep -rq "sky-test.json" "$APP/public/assets" || { echo "ink-sim-shots: not a TEST build (VITE_SKY_TEST=1)" >&2; exit 1; }
grep -rq "data-ink-home" "$APP/public/assets" || { echo "ink-sim-shots: «حبر» is not in this build (VITE_THEME_INK=on)" >&2; exit 1; }
mkdir -p "$SET" "$OUT" "$OUT/raw"

PLACE='{"lat":24.7136,"lng":46.6753,"timeZone":"Asia/Riyadh","name":"الرياض","source":"city"}'
DAY='2026-12-14T11:00:00+03:00'
NIGHT='2026-12-14T22:00:00+03:00'
SETTINGS_BTN='header .v2-actions button[aria-haspopup=\"dialog\"], [data-testid=mihrab-settings]'
SCREENS=(
  "library|/books|"
  "settings|/books|$SETTINGS_BTN"
  "quran|/quran|"
  "sura|/quran/36|"
  "times|/today/times|"
  "qibla|/today/qibla|"
  "adhkar|/today/adhkar|"
  "sources|/sources|"
  "about|/#about|"
)

device() { # <key> <name> <type> <runtime>: the device's udid, created once
  local f="$SET/udid-$1" u
  u="$(cat "$f" 2>/dev/null || true)"
  if [ -z "$u" ]; then
    u="$(sim create "$2 ink" "com.apple.CoreSimulator.SimDeviceType.$3" "com.apple.CoreSimulator.SimRuntime.$4")"
    echo "$u" > "$f"
  fi
  echo "$u"
}
wait_mark() { # <log> <mark> [tries]
  for _ in $(seq 1 "${3:-160}"); do grep -q "SKYPROBE $2 " "$1" && return 0; sleep 0.25; done
  echo "timeout waiting for $2 in $1" >&2
  return 1
}
mark_json() { grep "SKYPROBE $2 " "$1" | head -1 | sed "s/^.*SKYPROBE $2 //" | tr -d '\r'; }

run() { # <udid> <name> <json> [shot: 1|0]
  local U="$1" N="$2" J="$3" SHOT="${4:-1}" C LOG LP
  C="$(sim get_app_container "$U" "$ID" app)"
  printf '%s' "$J" > "$C/public/sky-test.json"
  sim terminate "$U" "$ID" >/dev/null 2>&1 || true
  sleep 0.5
  LOG="$OUT/raw/$N.log"
  : > "$LOG"
  sim launch --console-pty --terminate-running-process "$U" "$ID" > "$LOG" 2>&1 &
  LP=$!
  if wait_mark "$LOG" shown 200; then
    [ "$SHOT" = 1 ] && sim io "$U" screenshot "$OUT/$N.png" >/dev/null 2>&1
  fi
  kill "$LP" 2>/dev/null
  wait "$LP" 2>/dev/null
  grep "SKYPROBE" "$LOG" | sed 's/^.*SKYPROBE/SKYPROBE/' | tr -d '\r' > "$OUT/raw/$N.probe"
}

boot() { # <udid>
  sim boot "$1" 2>/dev/null || true
  sim bootstatus "$1" -b >/dev/null
  sim ui "$1" appearance light
  sim status_bar "$1" override --time "9:41" --dataNetwork wifi --wifiBars 3 --cellularBars 4 --batteryState charged --batteryLevel 100
  sim install "$1" "$APP"
}

if [ "$WHAT" = shots ]; then
  WHICH="${3:-both}"
  for d in se max; do
    [ "$WHICH" = both ] || [ "$WHICH" = "$d" ] || continue
    if [ "$d" = se ]; then U="$(device se "iPhone SE (3rd generation)" iPhone-SE-3rd-generation iOS-18-5)"; K=iphone-se
    else U="$(device max "iPhone 17 Pro Max" iPhone-17-Pro-Max iOS-26-3)"; K=iphone-17-pro-max; fi
    boot "$U"
    for lang in ar en; do
      for at in day night; do
        T=$([ "$at" = day ] && echo "$DAY" || echo "$NIGHT")
        for s in "${SCREENS[@]}"; do
          IFS='|' read -r key path click <<< "$s"
          [ -z "${ONLY:-}" ] || [ "$ONLY" = "$key" ] || continue
          screen="{\"contrast\":true"
          [ -n "$click" ] && screen="$screen,\"click\":\"$click\""
          screen="$screen}"
          N="sim-$K-$lang-$key-ink-$at"
          run "$U" "$N" "{\"at\":\"$T\",\"lang\":\"$lang\",\"place\":$PLACE,\"path\":\"$path\",\"screen\":$screen}"
          c="$(mark_json "$OUT/raw/$N.log" contrast)"
          echo "$N: $(node -e 'const j=JSON.parse(process.argv[1]||"{}");console.log(`style ${j.style} ${j.ink}; ${j.texts} texts, ${j.pictured} over a picture, ${(j.low||[]).length} under: ${(j.low||[]).join(" | ")}`)' "$c")"
        done
      done
    done
    sim shutdown "$U" >/dev/null 2>&1 || true
  done
fi

if [ "$WHAT" = timing ]; then
  OFF="${3:?the folder of the flag-off TEST build}"
  U="$(device se "iPhone SE (3rd generation)" iPhone-SE-3rd-generation iOS-18-5)"
  for mode in off on; do
    boot "$U"
    C="$(sim get_app_container "$U" "$ID" app)"
    # the flag-off build's page in the same app: its index.html and assets in place of the flag-on build's
    if [ "$mode" = off ]; then rm -rf "$C/public/assets" && cp -R "$OFF/assets" "$C/public/assets" && cp "$OFF/index.html" "$C/public/index.html"; fi
    grep -rq "data-ink-home" "$C/public/assets" && has=on || has=off
    [ "$has" = "$mode" ] || { echo "timing: the page in the app is not the flag-$mode build" >&2; exit 1; }
    # one launch to warm the disk, then five measured (the median of the five, and of the first three)
    for i in 0 1 2 3 4 5; do
      N="timing-se-$mode-$i"
      run "$U" "$N" "{\"at\":\"$DAY\",\"lang\":\"ar\",\"place\":$PLACE,\"path\":\"/books\",\"screen\":{\"settle\":300}}" 0
      [ "$i" = 0 ] || echo "$mode $(mark_json "$OUT/raw/$N.log" paint)"
    done
    sim uninstall "$U" "$ID" >/dev/null 2>&1 || true
  done | tee "$OUT/timing.txt"
  node -e '
    const rows = require("fs").readFileSync(process.argv[1], "utf8").trim().split("\n").map((l) => l.split(" ")).filter((r) => r.length === 2)
    const all = (m) => rows.filter((r) => r[0] === m).map((r) => JSON.parse(r[1]).ms)
    const med = (v) => [...v].sort((a, b) => a - b)[(v.length - 1) >> 1]
    const on = all("on"), off = all("off")
    const line = (n) => { const a = med(on.slice(0, n)), b = med(off.slice(0, n)); return `median of ${n}: flag on ${a} ms, off ${b} ms (${a - b >= 0 ? "+" : ""}${a - b} ms)` }
    console.log(`first frame on the SE (the page, from its start): ${line(3)}; ${line(5)}; on ${on.join(", ")}; off ${off.join(", ")}`)
  ' "$OUT/timing.txt" | tee -a "$OUT/timing.txt"
  sim shutdown "$U" >/dev/null 2>&1 || true
fi
