#!/usr/bin/env bash
# The shots of «أهدافي» with its reminders (add-on 0072-add280) in the iOS simulator, through the calendar's TEST
# harness (cal-test.ts: lang, store, steps), so the page is driven by its own buttons:
#   VITE_CAL_TEST=1 npm run build:native && npx cap copy ios && bash scripts/ios-build.sh sim     (in web/; a TEST build)
#   bash web/scripts/goals-sim-shots.sh up                          create once, boot, Arabic, install the app
#   bash web/scripts/goals-sim-shots.sh shot <file.png> @<json> [size] [seconds]
#   bash web/scripts/goals-sim-shots.sh pending                     the app's pending notifications' ids (its plist)
#   bash web/scripts/goals-sim-shots.sh down
#   bash web/scripts/goals-sim-shots.sh route <path>                 the page the app opens on ('' for home; add286)
#   bash web/scripts/goals-sim-shots.sh grant                       notifications allowed, as a person's «سماح» (add286)
#   bash web/scripts/goals-sim-shots.sh away <file.png> [seconds]   the app sent behind Settings, then a shot (add286:
#                                                                   the reminder arriving with its name and details)
# GOALS_APP: another simulator build to install (the «before» shots of add286 from add280's own TEST build).
# An iPhone 16e (390 × 844 pt) on iOS 26.3 (AlarmKit there), in a device set of its own under web/ios/App/build
# (git-ignored), booted headless: Simulator.app is never opened and the user's own simulators are not touched.
set -euo pipefail

WEB="$(cd "$(dirname "$0")/.." && pwd)"
SET="$WEB/ios/App/build/simset-goals"
ID=com.alkhammashtalal.imuslim
TYPE=com.apple.CoreSimulator.SimDeviceType.iPhone-16e
RUNTIME="${IOS_SIM_RUNTIME:-com.apple.CoreSimulator.SimRuntime.iOS-26-3}"
APP="${GOALS_APP:-$WEB/ios/App/build/DerivedData-sim/Build/Products/Debug-iphonesimulator/App.app}"
ROUTE=today/goals
sim() { xcrun simctl --set "$SET" "$@"; }
mkdir -p "$SET"
UDID="$(cat "$SET/udid" 2>/dev/null || true)"

case "${1:-}" in
  up)
    [ -d "$APP" ] || { echo "goals-sim-shots: no simulator build; run ios-build.sh sim" >&2; exit 1; }
    grep -rq "cal-test.json" "$APP/public/assets" || { echo "goals-sim-shots: the app is not a TEST build (VITE_CAL_TEST=1)" >&2; exit 1; }
    fresh=0
    if [ -z "$UDID" ]; then
      UDID="$(sim create "iPhone 16e goals" "$TYPE" "$RUNTIME")"
      echo "$UDID" > "$SET/udid"
      fresh=1
    fi
    sim boot "$UDID" 2>/dev/null || true
    sim bootstatus "$UDID" -b >/dev/null
    if [ $fresh = 1 ]; then
      sim spawn "$UDID" defaults write -g AppleLanguages -array ar en
      sim spawn "$UDID" defaults write -g AppleLocale ar_SA
      sim shutdown "$UDID"
      sim boot "$UDID"
      sim bootstatus "$UDID" -b >/dev/null
    fi
    sim ui "$UDID" appearance light
    sim status_bar "$UDID" override --time "9:41" --dataNetwork wifi --wifiBars 3 --cellularBars 4 --batteryState charged --batteryLevel 100
    sim install "$UDID" "$APP"
    C="$(sim get_app_container "$UDID" "$ID" app)"
    node -e '
      const fs = require("fs"); const [f, route] = process.argv.slice(1)
      const c = JSON.parse(fs.readFileSync(f, "utf8")); c.server = c.server || {}; c.server.appStartPath = route
      fs.writeFileSync(f, JSON.stringify(c, null, "\t") + "\n")' "$C/capacitor.config.json" "$ROUTE"
    mkdir -p "$C/public/$ROUTE"
    echo "goals-sim-shots: $UDID up, app installed" ;;
  shot)
    OUTFILE="${2:?shot <file.png> @<json> [size] [seconds]}"; JSON="${3:-{\}}"; SIZE="${4:-large}"; WAIT="${5:-10}"
    C="$(sim get_app_container "$UDID" "$ID" app)"
    case "$JSON" in @*) cp "${JSON#@}" "$C/public/cal-test.json" ;; *) printf '%s' "$JSON" > "$C/public/cal-test.json" ;; esac
    sim ui "$UDID" content_size "$SIZE"
    sim terminate "$UDID" "$ID" >/dev/null 2>&1 || true
    sim launch "$UDID" "$ID" >/dev/null
    sleep "$WAIT"
    mkdir -p "$(dirname "$OUTFILE")"
    sim io "$UDID" screenshot "$OUTFILE" >/dev/null 2>&1
    echo "$OUTFILE" ;;
  route)
    # after a boot the app's folder is a placeholder for a moment, until the phone has the app in place again
    for _ in $(seq 1 60); do C="$(sim get_app_container "$UDID" "$ID" app)"; case "$C" in *placeholder*) sleep 2 ;; *) break ;; esac; done
    node -e '
      const fs = require("fs"); const [f, route] = process.argv.slice(1)
      const c = JSON.parse(fs.readFileSync(f, "utf8")); c.server = c.server || {}
      if (route) c.server.appStartPath = route; else delete c.server.appStartPath
      fs.writeFileSync(f, JSON.stringify(c, null, "\t") + "\n")' "$C/capacitor.config.json" "${2-}"
    [ -z "${2-}" ] || mkdir -p "$C/public/$2"
    echo "goals-sim-shots: opens on /${2-}" ;;
  grant)
    # The simulator has no simctl privacy switch for notifications: the app's entry in the phone's notification
    # settings (BulletinBoard), written as the «سماح» of the system's question writes it, with the phone off.
    sim shutdown "$UDID" 2>/dev/null || true
    python3 "$WEB/scripts/sim-notify-grant.py" "$SET/$UDID/data/Library/BulletinBoard/VersionedSectionInfo.plist" "$ID"
    sim boot "$UDID"
    sim bootstatus "$UDID" -b >/dev/null
    sim status_bar "$UDID" override --time "9:41" --dataNetwork wifi --wifiBars 3 --cellularBars 4 --batteryState charged --batteryLevel 100
    echo "goals-sim-shots: notifications allowed" ;;
  away)
    OUTFILE="${2:?away <file.png> [seconds]}"; WAIT="${3:-70}"
    sim launch "$UDID" com.apple.Preferences >/dev/null
    sleep "$WAIT"
    mkdir -p "$(dirname "$OUTFILE")"
    sim io "$UDID" screenshot "$OUTFILE" >/dev/null 2>&1
    echo "$OUTFILE" ;;
  pending)
    # The app's goals' notifications kept for the background refresh (GoalReminders.swift), as the phone holds them.
    D="$(sim get_app_container "$UDID" "$ID" data)"
    plutil -p "$D/Library/Preferences/$ID.plist" 2>/dev/null | grep -E 'muslim\.goals\.(items|inbox|alarms)' || echo "(none)" ;;
  down)
    [ -z "$UDID" ] || sim shutdown "$UDID" 2>/dev/null || true
    echo "goals-sim-shots: down" ;;
  *) echo "goals-sim-shots: up | shot <file.png> @<json> [size] [s] | pending | down" >&2; exit 2 ;;
esac
