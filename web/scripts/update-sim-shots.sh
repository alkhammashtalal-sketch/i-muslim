#!/usr/bin/env bash
# «يتوفر إصدار جديد» in the iOS simulator, in the app's own WKWebView (relay/w1/topics/update-prompt.md §(ب)7: normal
# and mandatory, day and night, ar and en), from a TEST build that carries update-shot.tsx:
#   VITE_UPDATE_SHOT=1 npm run build:native && npx cap copy ios && bash scripts/ios-build.sh sim     (in web/; a TEST build)
#   bash web/scripts/update-sim-shots.sh up                         create, boot, install the app
#   bash web/scripts/update-sim-shots.sh shot <file.png> '<json>'   write /update-shot.json (update-shot.tsx) in the
#                                                                   installed app's folder, open the app, save the screen
#   bash web/scripts/update-sim-shots.sh down                       shut down and delete the device set
# An iPhone 16e (390 × 844 pt) on iOS 18.5, in a device set of its own (UPDATE_SIM_SET, default web/ios/App/build/
# simset-update, git-ignored), booted headless: Simulator.app is never opened and the user's own simulators are not
# touched. Under ~/.lock-sim, after scripts/heavy/valves.sh (the heavy-locks skill). The TEST build must never be
# archived: ios-build.sh refuses an archive whose App/public carries a shot hook.
set -euo pipefail

WEB="$(cd "$(dirname "$0")/.." && pwd)"
SET="${UPDATE_SIM_SET:-$WEB/ios/App/build/simset-update}"
ID=com.alkhammashtalal.imuslim
TYPE=com.apple.CoreSimulator.SimDeviceType.iPhone-16e
RUNTIME="${IOS_SIM_RUNTIME:-com.apple.CoreSimulator.SimRuntime.iOS-18-5}"
APP="${UPDATE_SIM_APP:-$WEB/ios/App/build/DerivedData-sim/Build/Products/Debug-iphonesimulator/App.app}"
sim() { xcrun simctl --set "$SET" "$@"; }
mkdir -p "$SET"
UDID="$(cat "$SET/udid" 2>/dev/null || true)"

case "${1:-}" in
  up)
    [ -d "$APP" ] || { echo "update-sim-shots: no simulator build; run ios-build.sh sim" >&2; exit 1; }
    grep -rq "update-shot.json" "$APP/public/assets" || { echo "update-sim-shots: the app is not a TEST build (VITE_UPDATE_SHOT=1)" >&2; exit 1; }
    if [ -z "$UDID" ]; then
      UDID="$(sim create "iPhone 16e update" "$TYPE" "$RUNTIME")"
      echo "$UDID" > "$SET/udid"
    fi
    sim boot "$UDID" 2>/dev/null || true
    sim bootstatus "$UDID" -b >/dev/null
    sim ui "$UDID" appearance light
    sim status_bar "$UDID" override --time "9:41" --dataNetwork wifi --wifiBars 3 --cellularBars 4 --batteryState charged --batteryLevel 100
    sim install "$UDID" "$APP"
    echo "update-sim-shots: $UDID up, app installed" ;;
  shot)
    OUTFILE="${2:?shot <file.png> <json> [seconds]}"; JSON="${3:-{\}}"; WAIT="${4:-8}"
    C="$(sim get_app_container "$UDID" "$ID" app)"
    printf '%s' "$JSON" > "$C/public/update-shot.json"
    sim terminate "$UDID" "$ID" >/dev/null 2>&1 || true
    sim launch "$UDID" "$ID" >/dev/null
    sleep "$WAIT"
    mkdir -p "$(dirname "$OUTFILE")"
    sim io "$UDID" screenshot "$OUTFILE" >/dev/null 2>&1
    echo "$OUTFILE" ;;
  down)
    if [ -n "$UDID" ]; then
      sim shutdown "$UDID" 2>/dev/null || true
      sim delete "$UDID" 2>/dev/null || true
    fi
    rm -rf "$SET"
    echo "update-sim-shots: down, device set removed" ;;
  *) echo "update-sim-shots: up | shot <file.png> <json> [s] | down" >&2; exit 2 ;;
esac
