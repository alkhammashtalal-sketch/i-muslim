#!/usr/bin/env bash
# «مسار الشمس» beside the board (add-on 0072-add255 §4), drawn by the widget extension's own views inside the iOS
# simulator (sunpath-render.swift says how):
#   (cd worker && SUNPATH_SAMPLES=<samples> npx vitest run --maxWorkers=1 test/widget-sunpath-0072-add255.test.ts -t samples)
#   bash web/scripts/sunpath-render.sh <samples> <out>
# One simulator, the iPhone 17 Pro Max of the default set, booted headless and shut down after; run while holding
# ~/.lock-sim (the heavy-locks skill).
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
WEB="$(cd "$HERE/.." && pwd)"
W="$WEB/ios/App/MuslimWidgets"
SAMPLES="${1:?sunpath-render.sh <samples dir> <out dir>}"
OUT="${2:?sunpath-render.sh <samples dir> <out dir>}"
BOARD="${SUNPATH_BOARD:-$WEB/../relay/w1/0072-review-queue/home-final/png/SunWidget2.jpg}"
BIN="$WEB/ios/App/build/sunpath-render"
MAIN="$(dirname "$BIN")/sunpath-render-main/main.swift"
mkdir -p "$OUT" "$(dirname "$MAIN")" && cp "$HERE/sunpath-render.swift" "$MAIN" && rm -f "$BIN"
SDK="$(xcrun --sdk iphonesimulator --show-sdk-path)"
ARCH="$(uname -m)"; [ "$ARCH" = arm64 ] || ARCH=x86_64
# The extension's sources as the widget target compiles them (its own and the five it shares with the app), the bundle's
# @main taken out so the renderer's main.swift is the entry.
SRC="$(dirname "$BIN")/sunpath-render-src"
rm -rf "$SRC" && mkdir -p "$SRC"
cp "$W"/*.swift "$SRC/"
for f in FastingCountdown TasbihSession PrayerCountdown OpenPageIntent PrayerPlan; do cp "$WEB/ios/App/Shared/$f.swift" "$SRC/"; done
sed -i '' 's/^@main$//' "$SRC/Widgets.swift"
nice -n 15 xcrun --sdk iphonesimulator swiftc -O -target "$ARCH-apple-ios17.0-simulator" -sdk "$SDK" -D MAWAQIF_REVIEWED -o "$BIN" \
  "$SRC"/*.swift "$MAIN" 2>&1 | grep -E "error" || true
[ -x "$BIN" ] || { echo "sunpath-render: the build failed" >&2; exit 1; }
UDID="$(xcrun simctl list devices available | grep -F "iPhone 17 Pro Max (" | grep -oE '[0-9A-F-]{36}' | head -1)"
[ -n "$UDID" ] || { echo "sunpath-render: no iPhone 17 Pro Max simulator" >&2; exit 1; }
xcrun simctl boot "$UDID" 2>/dev/null || true
trap 'xcrun simctl shutdown "$UDID" 2>/dev/null || true' EXIT
xcrun simctl bootstatus "$UDID" -b >/dev/null
nice -n 15 xcrun simctl spawn "$UDID" "$BIN" "$W" "$SAMPLES" "$BOARD" "$OUT"
