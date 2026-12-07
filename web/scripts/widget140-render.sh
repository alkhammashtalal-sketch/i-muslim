#!/usr/bin/env bash
# «مسار الشمس» in the manuscript's looks (relay/w1/topics/widget-manuscript.md), drawn by the widget extension's own
# views inside the iOS simulator (widget140-render.swift says how):
#   (cd worker && SUNPATH_SAMPLES=<samples> npx vitest run --maxWorkers=1 test/widget-sunpath-0072-add255.test.ts -t samples)
#   bash web/scripts/widget140-render.sh <samples> <out>
# One simulator, the iPhone 17 Pro Max of the default set, booted headless and shut down after; run while holding
# ~/.lock-sim (the heavy-locks skill), never at night without Talal's word.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
WEB="$(cd "$HERE/.." && pwd)"
W="$WEB/ios/App/MuslimWidgets"
SAMPLES="${1:?widget140-render.sh <samples dir> <out dir>}"
OUT="${2:?widget140-render.sh <samples dir> <out dir>}"
BIN="$WEB/ios/App/build/widget140-render"
MAIN="$(dirname "$BIN")/widget140-render-main/main.swift"
mkdir -p "$OUT" "$(dirname "$MAIN")" && cp "$HERE/widget140-render.swift" "$MAIN" && rm -f "$BIN"
SDK="$(xcrun --sdk iphonesimulator --show-sdk-path)"
ARCH="$(uname -m)"; [ "$ARCH" = arm64 ] || ARCH=x86_64
# The extension's sources as the widget target compiles them (its own and the six it shares with the app and the watch), the bundle's
# @main taken out so the renderer's main.swift is the entry.
SRC="$(dirname "$BIN")/widget140-render-src"
rm -rf "$SRC" && mkdir -p "$SRC"
cp "$W"/*.swift "$SRC/"
for f in FastingCountdown TasbihSession PrayerCountdown OpenPageIntent PrayerPlan SkyArt; do cp "$WEB/ios/App/Shared/$f.swift" "$SRC/"; done
sed -i '' 's/^@main$//' "$SRC/Widgets.swift"
nice -n 15 xcrun --sdk iphonesimulator swiftc -O -target "$ARCH-apple-ios17.0-simulator" -sdk "$SDK" -D MAWAQIF_REVIEWED -o "$BIN" \
  "$SRC"/*.swift "$MAIN" 2>&1 | grep -E "error" || true
[ -x "$BIN" ] || { echo "widget140-render: the build failed" >&2; exit 1; }
UDID="$(xcrun simctl list devices available | grep -F "iPhone 17 Pro Max (" | grep -oE '[0-9A-F-]{36}' | head -1)"
[ -n "$UDID" ] || { echo "widget140-render: no iPhone 17 Pro Max simulator" >&2; exit 1; }
xcrun simctl boot "$UDID" 2>/dev/null || true
trap 'xcrun simctl shutdown "$UDID" 2>/dev/null || true' EXIT
xcrun simctl bootstatus "$UDID" -b >/dev/null
nice -n 15 xcrun simctl spawn "$UDID" "$BIN" "$W" "$SAMPLES" "$OUT"
