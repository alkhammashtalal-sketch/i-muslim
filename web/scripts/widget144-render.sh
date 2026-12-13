#!/usr/bin/env bash
# Build 44's widget fixes before and after (widget144-render.swift says what is drawn):
#   (cd worker && SUNPATH_SAMPLES=<samples> npx vitest run --maxWorkers=1 test/widget-sunpath-0072-add255.test.ts -t samples)
#   bash web/scripts/widget144-render.sh <web dir of the sources> <samples> <out>
# The sources' MuslimWidgets and Shared compiled with this script's renderer, run in a simulator of its own device set
# (WIDGET144_SET, default ~/Library/Developer/build44-sims; never the user's own simulators), booted headless and shut
# down after. Under ~/.lock-sim, after scripts/heavy/valves.sh (the heavy-locks skill).
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
SRCWEB="$(cd "${1:?widget144-render.sh <web dir> <samples> <out>}" && pwd)"
SAMPLES="${2:?}"
OUT="${3:?}"
W="$SRCWEB/ios/App/MuslimWidgets"
WORK="${WIDGET144_WORK:-$(mktemp -d -t widget144)}"
BIN="$WORK/widget144-render"
SRC="$WORK/src"
rm -rf "$SRC" && mkdir -p "$SRC" "$OUT"
cp "$W"/*.swift "$SRC/"
for f in FastingCountdown TasbihSession PrayerCountdown OpenPageIntent PrayerPlan SkyArt; do cp "$SRCWEB/ios/App/Shared/$f.swift" "$SRC/"; done
sed -i '' 's/^@main$//' "$SRC/Widgets.swift"
cp "$HERE/widget144-render.swift" "$SRC/main.swift"
SDK="$(xcrun --sdk iphonesimulator --show-sdk-path)"
ARCH="$(uname -m)"; [ "$ARCH" = arm64 ] || ARCH=x86_64
nice -n 15 xcrun --sdk iphonesimulator swiftc -O -target "$ARCH-apple-ios17.0-simulator" -sdk "$SDK" -D MAWAQIF_REVIEWED -o "$BIN" \
  "$SRC"/*.swift 2>&1 | grep -E "error" || true
[ -x "$BIN" ] || { echo "widget144-render: the build failed" >&2; exit 1; }
SET="${WIDGET144_SET:-$HOME/Library/Developer/build44-sims}"
mkdir -p "$SET"
UDID="$(xcrun simctl --set "$SET" list devices available | grep -F "b44-render (" | grep -oE '[0-9A-F-]{36}' | head -1 || true)"
if [ -z "$UDID" ]; then
  RT="$(xcrun simctl list runtimes available | grep -E '^iOS' | tail -1 | grep -oE 'com\.apple\.CoreSimulator\.SimRuntime\.[A-Za-z0-9-]+')"
  UDID="$(xcrun simctl --set "$SET" create b44-render "iPhone 17 Pro Max" "$RT")"
fi
xcrun simctl --set "$SET" boot "$UDID" 2>/dev/null || true
trap 'xcrun simctl --set "$SET" shutdown "$UDID" 2>/dev/null || true' EXIT
xcrun simctl --set "$SET" bootstatus "$UDID" -b >/dev/null
nice -n 15 xcrun simctl --set "$SET" spawn "$UDID" "$BIN" "$W" "$SAMPLES" "$OUT"
