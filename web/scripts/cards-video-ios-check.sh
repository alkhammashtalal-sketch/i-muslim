#!/usr/bin/env bash
# «حفظ فيديو» (add-on 0072-add169 §٢): the iOS video writer (ios/App/App/CardsVideoWriter.swift) checked on its own,
# with cards-video-check.swift as its driver: built for the Mac and run there, then built for the iOS simulator and run
# inside it (xcrun simctl spawn, in the device set of ios-sim.sh: its device, made and booted here when there is none). Each run writes a set of cards as
# the app does and reads the file back (H.264 1080 × 1920, no audio, 3 s a card, every frame, each card's colour).
#   bash web/scripts/cards-video-ios-check.sh [cards] [out-dir]
# Under «قفل المحاكي» (~/.lock-sim): the simulator.
set -euo pipefail
WEB="$(cd "$(dirname "$0")/.." && pwd)"
CARDS="${1:-4}"
OUT="${2:-$WEB/ios/App/build/cards-video-check}"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$OUT"
cp "$WEB/scripts/cards-video-check.swift" "$TMP/main.swift"
cp "$WEB/ios/App/App/CardsVideoWriter.swift" "$TMP/CardsVideoWriter.swift"

echo "== the Mac"
xcrun -sdk macosx swiftc -O -o "$TMP/check-mac" "$TMP/main.swift" "$TMP/CardsVideoWriter.swift"
"$TMP/check-mac" "$OUT/mac.mp4" "$CARDS"

SET="$WEB/ios/App/build/simset"
UDID="$(cat "$SET/udid" 2>/dev/null || true)"
if [ -z "$UDID" ]; then
  mkdir -p "$SET"
  UDID="$(xcrun simctl --set "$SET" create "iPhone 16 Pro Max" com.apple.CoreSimulator.SimDeviceType.iPhone-16-Pro-Max "${IOS_SIM_RUNTIME:-com.apple.CoreSimulator.SimRuntime.iOS-18-5}")"
  echo "$UDID" > "$SET/udid"
fi
xcrun simctl --set "$SET" boot "$UDID" 2>/dev/null || true
xcrun simctl --set "$SET" bootstatus "$UDID" -b >/dev/null
echo "== the iOS simulator ($UDID)"
xcrun -sdk iphonesimulator swiftc -O -target "$(uname -m)-apple-ios17.0-simulator" -o "$TMP/check-sim" "$TMP/main.swift" "$TMP/CardsVideoWriter.swift"
# the simulator's own temporary folder, then the file copied out
DATA="$(xcrun simctl --set "$SET" getenv "$UDID" TMPDIR 2>/dev/null || true)"
xcrun simctl --set "$SET" spawn "$UDID" "$TMP/check-sim" "${DATA:-/tmp/}cards-video-check.mp4" "$CARDS" | tee "$TMP/sim.txt"
grep -q '^OK ' "$TMP/sim.txt"
f="$(sed -n 's/.* file=//p' "$TMP/sim.txt")"
[ -f "$f" ] && cp "$f" "$OUT/simulator.mp4"
echo "files: $OUT"
