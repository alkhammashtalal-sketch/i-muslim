#!/usr/bin/env bash
# «مسار الشمس» from the right (widget-manuscript.md (و), (ز)); widget-rtl-render.swift says what is drawn:
#   (cd worker && SUNPATH_SAMPLES=<samples> npx vitest run --maxWorkers=1 test/widget-sunpath-0072-add255.test.ts -t samples)
#   bash web/scripts/widget-rtl-render.sh <web dir of the sources> <samples> <out> [all | cross-only | only=<shot>] [before]
# WIDGETRTL_REUSE=1 keeps the binary already built in WIDGETRTL_WORK (the memory runs, one shot a process).
# The sources' MuslimWidgets and Shared compiled with the renderer (-D RTL140 unless `before`, an older tree without the
# direction), run in a simulator of its own device set (WIDGETRTL_SET, default ~/Library/Developer/widget-rtl-sims;
# never the user's own simulators), booted headless and shut down after. Under ~/.lock-sim, after scripts/heavy/valves.sh.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
SRCWEB="$(cd "${1:?widget-rtl-render.sh <web dir> <samples> <out>}" && pwd)"
SAMPLES="${2:?}"
OUT="${3:?}"
MODE="${4:-all}"
FLAG="-D RTL140"; [ "${5:-}" = before ] && FLAG=""
W="$SRCWEB/ios/App/MuslimWidgets"
WORK="${WIDGETRTL_WORK:-$(mktemp -d -t widgetrtl)}"
BIN="$WORK/widget-rtl-render"
SRC="$WORK/src"
rm -rf "$SRC" && mkdir -p "$SRC" "$OUT"
cp "$W"/*.swift "$SRC/"
for f in FastingCountdown TasbihSession PrayerCountdown OpenPageIntent PrayerPlan SkyArt; do cp "$SRCWEB/ios/App/Shared/$f.swift" "$SRC/"; done
sed -i '' 's/^@main$//' "$SRC/Widgets.swift"
cp "$HERE/widget-rtl-render.swift" "$SRC/main.swift"
SDK="$(xcrun --sdk iphonesimulator --show-sdk-path)"
ARCH="$(uname -m)"; [ "$ARCH" = arm64 ] || ARCH=x86_64
if [ "${WIDGETRTL_REUSE:-}" != 1 ] || [ ! -x "$BIN" ]; then
rm -f "$BIN"
# shellcheck disable=SC2086
nice -n 15 xcrun --sdk iphonesimulator swiftc -O -target "$ARCH-apple-ios17.0-simulator" -sdk "$SDK" -D MAWAQIF_REVIEWED $FLAG -o "$BIN" \
  "$SRC"/*.swift 2>&1 | grep -E "error" || true
fi
[ -x "$BIN" ] || { echo "widget-rtl-render: the build failed" >&2; exit 1; }
SET="${WIDGETRTL_SET:-$HOME/Library/Developer/widget-rtl-sims}"
mkdir -p "$SET"
UDID="$(xcrun simctl --set "$SET" list devices available | grep -F "wrtl-render (" | grep -oE '[0-9A-F-]{36}' | head -1 || true)"
if [ -z "$UDID" ]; then
  RT="$(xcrun simctl list runtimes available | grep -E '^iOS' | tail -1 | grep -oE 'com\.apple\.CoreSimulator\.SimRuntime\.[A-Za-z0-9-]+')"
  UDID="$(xcrun simctl --set "$SET" create wrtl-render "iPhone 17 Pro Max" "$RT")"
fi
xcrun simctl --set "$SET" boot "$UDID" 2>/dev/null || true
trap 'xcrun simctl --set "$SET" shutdown "$UDID" 2>/dev/null || true' EXIT
xcrun simctl --set "$SET" bootstatus "$UDID" -b >/dev/null
ARG=""; [ "$MODE" = cross-only ] && ARG="cross-only"; case "$MODE" in only=*) ARG="$MODE" ;; esac
# shellcheck disable=SC2086
nice -n 15 xcrun simctl --set "$SET" spawn "$UDID" "$BIN" "$W" "$SAMPLES" "$OUT" $ARG
