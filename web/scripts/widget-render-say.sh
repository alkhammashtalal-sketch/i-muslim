#!/usr/bin/env bash
# The adhkar widget before and after the pronunciation and meaning lines (add-on 0072-add264, Talal's vote 30 Nov), drawn
# by the widget extension's own views inside the iOS simulator (widget-render-say.swift says how):
#   (cd worker && WIDGET_BASE=<0053 samples> WIDGET_SAY_SAMPLES=<samples> npx vitest run test/widget-say-0072-add264.test.ts -t samples)
#   bash web/scripts/widget-render-say.sh after  <samples> <out>      # this branch's sources
#   bash web/scripts/widget-render-say.sh before <samples> <out> <widgets dir of 9a29a0e19>
#        (git archive 9a29a0e19 web/ios/App/MuslimWidgets | tar -x -C <dir>; its AdhkarItem ignores the new fields)
# One simulator, «NW iPhone 16 Pro Max» of widget-render-131.sh's device set (web/ios/App/build, git-ignored), booted
# headless and shut down at the end; run while holding ~/.lock-sim (the heavy-locks skill).
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
WEB="$(cd "$HERE/.." && pwd)"
MODE="${1:?widget-render-say.sh after|before <samples dir> <out dir> [widgets dir]}"
SAMPLES="${2:?samples dir}"
OUT="${3:?out dir}"
W="${4:-$WEB/ios/App/MuslimWidgets}"
SET="$WEB/ios/App/build/simset-names-widget"
BIN="$WEB/ios/App/build/widget-render-say-$MODE"
RUNTIME="${IOS_SIM_RUNTIME:-com.apple.CoreSimulator.SimRuntime.iOS-26-3}"
sim() { xcrun simctl --set "$SET" "$@"; }
mkdir -p "$SET" "$OUT" "$(dirname "$BIN")"

SDK="$(xcrun --sdk iphonesimulator --show-sdk-path)"
MAIN="$(dirname "$BIN")/widget-render-say-main/main.swift"
mkdir -p "$(dirname "$MAIN")" && cp "$HERE/widget-render-say.swift" "$MAIN" && rm -f "$BIN"
ARCH="$(uname -m)"; [ "$ARCH" = arm64 ] || ARCH=x86_64
SRC=("$W/Theme.swift" "$W/../Shared/SkyArt.swift" "$W/../Shared/PrayerPlan.swift" "$W/Views.swift" "$W/WidgetData.swift" "$W/NameViews.swift" "$W/MoreViews.swift" "$W/WeatherFetch.swift"
     "$W/CountdownViews.swift" "$W/NameAyahFit.swift" "$W/Paging.swift" "$W/PagedViews.swift" "$W/AdhkarNav.swift")
FLAGS=(-D "MODE_$(echo "$MODE" | tr a-z A-Z)")
xcrun --sdk iphonesimulator swiftc -O -target "$ARCH-apple-ios17.0-simulator" -sdk "$SDK" ${FLAGS[@]+"${FLAGS[@]}"} -o "$BIN" \
  "${SRC[@]}" "$MAIN" 2>&1 | grep -v "^$" || true
[ -x "$BIN" ] || { echo "widget-render-say: the build failed" >&2; exit 1; }

name="NW iPhone 16 Pro Max"
udid="$(sim list devices | grep -F "$name (" | grep -oE '[0-9A-F-]{36}' | head -1 || true)"
[ -n "$udid" ] || udid="$(sim create "$name" com.apple.CoreSimulator.SimDeviceType.iPhone-16-Pro-Max "$RUNTIME")"
sim boot "$udid" 2>/dev/null || true
sim bootstatus "$udid" -b >/dev/null
sim spawn "$udid" "$BIN" "$W" "$SAMPLES" "$OUT" "$MODE" || { sim shutdown "$udid" 2>/dev/null || true; exit 1; }
sim shutdown "$udid" 2>/dev/null || true
