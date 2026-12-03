#!/usr/bin/env bash
# The Apple Watch's pictures on the watchOS simulator (add-on 0072-add278 §2): the watch app's one screen, its
# complications drawn by the app's debug gallery at their families' sizes (circular, rectangular, inline), and a
# prayer notification with its two buttons, in Arabic, English and Urdu. Only the simulator: it shows the shapes, not
# what a real watch does with a forwarded notification (apple-docs.md: not something the simulator reproduces).
#   bash web/scripts/watch-sim-shots.sh <out dir>
# Needs the simulator lock held by «watch278» (CLAUDE.md §12, .claude/skills/heavy-locks): it builds with xcodebuild and
# boots one watch simulator of its own («watch278»), never touching another simulator, and shuts it down at the end.
set -euo pipefail
OUT="${1:?out dir}"
WEB="$(cd "$(dirname "$0")/.." && pwd)"
APP_DIR="$WEB/ios/App"
BUILD="$APP_DIR/build/watch-sim"
SCRATCH="${WATCH_SCRATCH:-$(mktemp -d)}"
[ "$(head -1 "$HOME/.lock-sim/owner" 2>/dev/null)" = "watch278" ] || { echo "watch-sim-shots: the simulator lock is not watch278's" >&2; exit 1; }
mkdir -p "$OUT" "$SCRATCH"

xcodebuild -project "$APP_DIR/App.xcodeproj" -target MuslimWatch -configuration Debug -sdk watchsimulator \
  SYMROOT="$BUILD" CODE_SIGN_IDENTITY=- CODE_SIGN_STYLE=Manual DEVELOPMENT_TEAM= build > "$SCRATCH/xcodebuild.log" 2>&1 \
  || { tail -40 "$SCRATCH/xcodebuild.log" >&2; exit 1; }
APP="$BUILD/Debug-watchsimulator/MuslimWatch.app"
[ -d "$APP/PlugIns/MuslimWatchWidgets.appex" ] || { echo "watch-sim-shots: no widget extension in $APP" >&2; exit 1; }
BID=com.alkhammashtalal.imuslim.watchkitapp

UDID=$(xcrun simctl list devices | awk -F'[()]' '/ watch278 \(/{print $2; exit}')
[ -n "$UDID" ] || UDID=$(xcrun simctl create watch278 com.apple.CoreSimulator.SimDeviceType.Apple-Watch-Series-11-46mm com.apple.CoreSimulator.SimRuntime.watchOS-26-2)
trap 'xcrun simctl shutdown "$UDID" >/dev/null 2>&1 || true' EXIT
xcrun simctl boot "$UDID" 2>/dev/null || true
xcrun simctl bootstatus "$UDID" -b >/dev/null
xcrun simctl status_bar "$UDID" override --time "9:41" >/dev/null 2>&1 || true
xcrun simctl install "$UDID" "$APP"

for lang in ar en ur; do
  ( cd "$WEB/../worker" && ./node_modules/.bin/vite-node ../web/scripts/watch-demo-widgets.ts -- "$lang" "$SCRATCH/widgets-$lang.json" >/dev/null )
  for g in screen circular rectangular inline; do
    xcrun simctl terminate "$UDID" "$BID" >/dev/null 2>&1 || true
    if [ "$g" = screen ]; then
      SIMCTL_CHILD_MUSLIM_WATCH_DEMO="$SCRATCH/widgets-$lang.json" xcrun simctl launch "$UDID" "$BID" >/dev/null
    else
      SIMCTL_CHILD_MUSLIM_WATCH_DEMO="$SCRATCH/widgets-$lang.json" SIMCTL_CHILD_MUSLIM_WATCH_GALLERY="$g" xcrun simctl launch "$UDID" "$BID" >/dev/null
    fi
    sleep 4
    xcrun simctl io "$UDID" screenshot "$OUT/watch-$lang-$g.png" >/dev/null 2>&1
  done
  # the circle's letters alone, for the ink check (watch-ink-shots.swift)
  xcrun simctl terminate "$UDID" "$BID" >/dev/null 2>&1 || true
  SIMCTL_CHILD_MUSLIM_WATCH_DEMO="$SCRATCH/widgets-$lang.json" SIMCTL_CHILD_MUSLIM_WATCH_GALLERY=circular SIMCTL_CHILD_MUSLIM_WATCH_NORING=1 xcrun simctl launch "$UDID" "$BID" >/dev/null
  sleep 4
  xcrun simctl io "$UDID" screenshot "$OUT/ink-$lang-circular-noring.png" >/dev/null 2>&1
done

# The notification with its two buttons, in Arabic: the app in the background, a push with the prayer's category.
xcrun simctl terminate "$UDID" "$BID" >/dev/null 2>&1 || true
xcrun simctl privacy "$UDID" grant notifications "$BID" >/dev/null 2>&1 || true
SIMCTL_CHILD_MUSLIM_WATCH_DEMO="$SCRATCH/widgets-ar.json" SIMCTL_CHILD_MUSLIM_WATCH_ACTIONS="صليت|ذكّرني بعد ١٠ دقائق" xcrun simctl launch "$UDID" "$BID" >/dev/null
sleep 4
xcrun simctl io "$UDID" screenshot "$OUT/watch-notify-0-permission.png" >/dev/null 2>&1
xcrun simctl launch "$UDID" com.apple.NanoSettings >/dev/null 2>&1 || true
sleep 2
TITLE=$(cd "$WEB/../worker" && node -e "
const d=JSON.parse(require('fs').readFileSync('$SCRATCH/widgets-ar.json','utf8'));const now=Date.now();
let b=null;for(const day of d.days)for(const t of day.times)if(t.prayer&&t.at>now&&(!b||t.at<b.at))b=t;console.log(b.name+' '+b.text)")
NAME=${TITLE%% *}
cat > "$SCRATCH/push.apns" <<EOF
{"Simulator Target Bundle": "$BID", "aps": {"alert": {"title": "$TITLE", "body": "حان وقت صلاة $NAME"}, "sound": "default", "category": "muslim.prayer"}}
EOF
xcrun simctl push "$UDID" "$BID" "$SCRATCH/push.apns" >/dev/null
for t in 1 3 6 10; do
  sleep $([ $t = 1 ] && echo 1 || echo 3)
  xcrun simctl io "$UDID" screenshot "$OUT/watch-notify-$t.png" >/dev/null 2>&1
done
echo "watch-sim-shots: $OUT"
