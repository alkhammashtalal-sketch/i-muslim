#!/usr/bin/env bash
# add-on 0072-add255 §4: the widget's Swift sun path against the TS fixture (sunpath-swift-check.swift says how).
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
cp "$HERE/sunpath-swift-check.swift" "$TMP/main.swift"
nice -n 15 xcrun swiftc -O "$ROOT/web/ios/App/Shared/PrayerPlan.swift" "$ROOT/web/ios/App/MuslimWidgets/SunPath.swift" "$TMP/main.swift" -o "$TMP/check"
"$TMP/check" "$ROOT/worker/test/fixtures/sunpath-add255.json"
