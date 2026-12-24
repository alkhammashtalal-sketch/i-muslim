#!/usr/bin/env bash
# The snapshots and the paging report of build 32's widgets (add-on 0072-add247 §1, §5.2), drawn by the widget
# extension's own views inside the iOS simulator (widget-render-32.swift says how; widget-render-131.sh is the same for
# 1.3.1):
#   node scripts/ingest/qudsi-bundle.mjs            # the qudsi bundle from data/processed (git-ignored)
#   (cd worker && WIDGET_BASE=<0053 samples> WIDGET_SAMPLES_32=<samples> npx vitest run test/widgets-32-add247.test.ts -t samples)
#   bash web/scripts/widget-render-32.sh <samples> <out>      # out: relay/w1/0072-review-queue/widgets-32
#   (cd worker && WIDGET_REPORT_32=<out>/report.json npx vitest run test/widgets-32-add247.test.ts)
# The simulators of widget-render-131.sh (the device set under web/ios/App/build, git-ignored), booted headless; run
# while holding ~/.lock-sim (the heavy-locks skill).
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
WEB="$(cd "$HERE/.." && pwd)"
W="$WEB/ios/App/MuslimWidgets"
SAMPLES="${1:?widget-render-32.sh <samples dir> <out dir>}"
OUT="${2:?widget-render-32.sh <samples dir> <out dir>}"
SET="$WEB/ios/App/build/simset-names-widget"
BIN="$WEB/ios/App/build/widget-render-32"
RUNTIME="${IOS_SIM_RUNTIME:-com.apple.CoreSimulator.SimRuntime.iOS-26-3}"
sim() { xcrun simctl --set "$SET" "$@"; }
mkdir -p "$SET" "$OUT" "$(dirname "$BIN")"

SDK="$(xcrun --sdk iphonesimulator --show-sdk-path)"
MAIN="$(dirname "$BIN")/widget-render-32-main/main.swift"
mkdir -p "$(dirname "$MAIN")" && cp "$HERE/widget-render-32.swift" "$MAIN" && rm -f "$BIN"
ARCH="$(uname -m)"; [ "$ARCH" = arm64 ] || ARCH=x86_64
xcrun --sdk iphonesimulator swiftc -O -target "$ARCH-apple-ios17.0-simulator" -sdk "$SDK" -o "$BIN" \
  "$W/Theme.swift" "$W/../Shared/SkyArt.swift" "$W/../Shared/PrayerPlan.swift" "$W/Views.swift" "$W/WidgetData.swift" "$W/NameViews.swift" "$W/MoreViews.swift" "$W/WeatherFetch.swift" \
  "$W/CountdownViews.swift" "$W/NameAyahFit.swift" "$W/Paging.swift" "$W/PagedViews.swift" "$W/AdhkarNav.swift" "$MAIN" 2>&1 | grep -v "^$" || true
[ -x "$BIN" ] || { echo "widget-render-32: the build failed" >&2; exit 1; }

device() {
  local u
  u="$(sim list devices | grep -F "$1 (" | grep -oE '[0-9A-F-]{36}' | head -1 || true)"
  [ -n "$u" ] || u="$(sim create "$1" "$2" "$RUNTIME")"
  echo "$u"
}
DEVICES=("promax:NW iPhone 16 Pro Max:com.apple.CoreSimulator.SimDeviceType.iPhone-16-Pro-Max"
         "se:NW iPhone SE:com.apple.CoreSimulator.SimDeviceType.iPhone-SE-3rd-generation")
for d in "${DEVICES[@]}"; do
  key="${d%%:*}"; rest="${d#*:}"; name="${rest%%:*}"; type="${rest#*:}"
  udid="$(device "$name" "$type")"
  sim boot "$udid" 2>/dev/null || true
  sim bootstatus "$udid" -b >/dev/null
  sim spawn "$udid" "$BIN" "$W" "$SAMPLES" "$OUT" "$key"
  sim shutdown "$udid" 2>/dev/null || true
done
# One report for the test: both phones' pages.
node -e 'const fs=require("fs"),p=require("path"),o=process.argv[1];const all=["report-16promax.json","report-se.json"].flatMap(f=>fs.existsSync(p.join(o,f))?JSON.parse(fs.readFileSync(p.join(o,f),"utf8")):[]);fs.writeFileSync(p.join(o,"report.json"),JSON.stringify(all,null,1));console.log("report.json:",all.length,"widgets")' "$OUT"
