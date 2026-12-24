#!/usr/bin/env bash
# The boards and snapshots of the widgets of 1.3.1 (add-on 0072-add246 §2–§3), drawn by the widget extension's own
# views inside the iOS simulator (widget-render-131.swift says how; widget-render.sh is the same for add-on 0072-add10):
#   node scripts/ingest/qudsi-bundle.mjs            # the qudsi bundle from data/processed (git-ignored)
#   (cd worker && WIDGET_BASE=<0053 samples> WIDGET_SAMPLES_131=<samples> npx vitest run test/widgets-131-add246.test.ts -t samples)
#   bash web/scripts/widget-render-131.sh <samples> <out>
# Its own simulators («NW iPhone 16 Pro Max», «NW iPhone SE», the device set under web/ios/App/build, git-ignored),
# booted headless; run while holding ~/.lock-sim (the heavy-locks skill).
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
WEB="$(cd "$HERE/.." && pwd)"
W="$WEB/ios/App/MuslimWidgets"
SAMPLES="${1:?widget-render-131.sh <samples dir> <out dir>}"
OUT="${2:?widget-render-131.sh <samples dir> <out dir>}"
SET="$WEB/ios/App/build/simset-names-widget"
BIN="$WEB/ios/App/build/widget-render-131"
RUNTIME="${IOS_SIM_RUNTIME:-com.apple.CoreSimulator.SimRuntime.iOS-26-3}"
sim() { xcrun simctl --set "$SET" "$@"; }
mkdir -p "$SET" "$OUT" "$(dirname "$BIN")"

SDK="$(xcrun --sdk iphonesimulator --show-sdk-path)"
MAIN="$(dirname "$BIN")/widget-render-131-main/main.swift"
mkdir -p "$(dirname "$MAIN")" && cp "$HERE/widget-render-131.swift" "$MAIN" && rm -f "$BIN"
ARCH="$(uname -m)"; [ "$ARCH" = arm64 ] || ARCH=x86_64
xcrun --sdk iphonesimulator swiftc -O -target "$ARCH-apple-ios17.0-simulator" -sdk "$SDK" -o "$BIN" \
  "$W/Theme.swift" "$W/../Shared/SkyArt.swift" "$W/../Shared/PrayerPlan.swift" "$W/Views.swift" "$W/WidgetData.swift" "$W/NameViews.swift" "$W/MoreViews.swift" "$W/WeatherFetch.swift" "$W/CountdownViews.swift" "$MAIN" 2>&1 | grep -v "^$" || true
[ -x "$BIN" ] || { echo "widget-render-131: the build failed" >&2; exit 1; }

device() {
  local u
  u="$(sim list devices | grep -F "$1 (" | grep -oE '[0-9A-F-]{36}' | head -1 || true)"
  [ -n "$u" ] || u="$(sim create "$1" "$2" "$RUNTIME")"
  echo "$u"
}
# ONLY=grounds: the grounds alone on the large phone, for the contrast audit (relay/w1/home-design/widgets-1.3.1/audit.py).
DEVICES=("promax:NW iPhone 16 Pro Max:com.apple.CoreSimulator.SimDeviceType.iPhone-16-Pro-Max"
         "se:NW iPhone SE:com.apple.CoreSimulator.SimDeviceType.iPhone-SE-3rd-generation")
[ "${ONLY:-all}" = grounds ] && DEVICES=("${DEVICES[0]}")
for d in "${DEVICES[@]}"; do
  key="${d%%:*}"; rest="${d#*:}"; name="${rest%%:*}"; type="${rest#*:}"
  udid="$(device "$name" "$type")"
  sim boot "$udid" 2>/dev/null || true
  sim bootstatus "$udid" -b >/dev/null
  sim spawn "$udid" "$BIN" "$W" "$SAMPLES" "$OUT" "$key" "${ONLY:-all}"
  sim shutdown "$udid" 2>/dev/null || true
done
