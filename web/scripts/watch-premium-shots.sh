#!/usr/bin/env bash
# The premium watch screens' pictures on the watchOS simulator (add-on 0072-add282 § ٧): the sun's path in six lights,
# the four approach stages, the low wrist (normal and stage 2), «هو الله» in five skies and its pages by day and night,
# the shamsa in colour and in one colour, the Smart Stack cards, the corner and inline, and the shamsa and the simple
# looks; on 42 mm and 49 mm, in Arabic, English and Urdu. Then, with FILM=1, a short film of the sun and the ring moving
# (a fast clock in the debug build: MUSLIM_WATCH_SPEED).
#   bash web/scripts/watch-premium-shots.sh <out dir>
# Needs the simulator lock held by «watch282» (CLAUDE.md §12): it builds with xcodebuild and boots one watch simulator of
# its own at a time («watch282-42», «watch282-49»), never erasing one, and shuts each down after it.
# The day's name comes from WATCH_DEMO_SERVER (default the v11 preview, never the live worker); the times from the app's
# own engine for Makkah (watch-demo-widgets.ts).
set -euo pipefail
OUT="${1:?out dir}"
WEB="$(cd "$(dirname "$0")/.." && pwd)"
APP_DIR="$WEB/ios/App"
BUILD="${WATCH_BUILD:-$APP_DIR/build/watch-premium}"
SCRATCH="${WATCH_SCRATCH:-$(mktemp -d)}"
SERVER="${WATCH_DEMO_SERVER:-https://i-muslim-v11.alkhammashtalal.workers.dev}"
[ "$(head -1 "$HOME/.lock-sim/owner" 2>/dev/null)" = "watch282" ] || { echo "watch-premium-shots: the simulator lock is not watch282's" >&2; exit 1; }
mkdir -p "$OUT" "$SCRATCH"

if [ -z "${SKIP_BUILD:-}" ]; then
  xcodebuild -project "$APP_DIR/App.xcodeproj" -target MuslimWatch -configuration Debug -sdk watchsimulator \
    SYMROOT="$BUILD" OBJROOT="$BUILD/obj" CODE_SIGN_IDENTITY=- CODE_SIGN_STYLE=Manual DEVELOPMENT_TEAM= build > "$SCRATCH/xcodebuild.log" 2>&1 \
    || { tail -40 "$SCRATCH/xcodebuild.log" >&2; exit 1; }
fi
APP="$BUILD/Debug-watchsimulator/MuslimWatch.app"
BID=com.alkhammashtalal.imuslim.watchkitapp

for lang in ar en ur; do
  [ -f "$SCRATCH/widgets-$lang.json" ] || ( cd "$WEB/../worker" && WATCH_DEMO_SERVER="$SERVER" ./node_modules/.bin/vite-node ../web/scripts/watch-demo-widgets.ts -- "$lang" "$SCRATCH/widgets-$lang.json" >/dev/null )
done
# The moments, from the file's own times for today (Makkah): name|ms
node -e '
const d=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));const now=Date.now();
const day=d.days.find(x=>x.start<=now&&now<x.end);const t=Object.fromEntries(day.times.map(x=>[x.key,x.at]));
const M=60000,S=1000;const out={
 "day-1-night":t.fajr-(3*3600+55*60+14)*S, "day-2-after-fajr":t.sunrise-(58*60+30)*S, "day-3-duha":t.dhuhr-(2*3600+15*60+40)*S,
 "day-4-dhuhr":t.dhuhr+40*M, "day-5-after-asr":t.maghrib-(3600+56*60+10)*S, "day-6-after-maghrib":t.isha-(21*60+5)*S,
 "stage-0-normal":t.asr-(45*60+12)*S, "stage-1-30min":t.asr-(25*60+8)*S, "stage-2-10min":t.asr-(8*60+42)*S, "stage-3-adhan":t.asr+60*S,
 "sky-fajr":t.fajr+20*M, "sky-morning":t.sunrise+60*M, "sky-asr":t.asr+20*M, "sky-maghrib":t.maghrib+20*M, "sky-night":t.isha+60*M};
for (const [k,v] of Object.entries(out)) console.log(k+"|"+Math.round(v))' "$SCRATCH/widgets-ar.json" > "$SCRATCH/moments.txt"
at() { grep "^$1|" "$SCRATCH/moments.txt" | cut -d'|' -f2; }

shot() { # <udid> <file> <ms> [VAR=value ...]
  local udid="$1" file="$2" ms="$3"; shift 3
  xcrun simctl terminate "$udid" "$BID" >/dev/null 2>&1 || true
  env SIMCTL_CHILD_MUSLIM_WATCH_DEMO="$DEMO" SIMCTL_CHILD_MUSLIM_WATCH_NOW="$ms" "$@" xcrun simctl launch "$udid" "$BID" >/dev/null
  sleep "${SHOT_WAIT:-4}"
  xcrun simctl io "$udid" screenshot "$file" >/dev/null 2>&1
}

for dev in "42:com.apple.CoreSimulator.SimDeviceType.Apple-Watch-Series-11-42mm:44,174x74" \
           "49:com.apple.CoreSimulator.SimDeviceType.Apple-Watch-Ultra-3-49mm:50,193x82"; do
  mm="${dev%%:*}"; rest="${dev#*:}"; type="${rest%%:*}"; sizes="${rest#*:}"
  name="watch282-$mm"
  UDID=$(xcrun simctl list devices | awk -F'[()]' -v n=" $name " '$0 ~ n"\\(" {print $2; exit}')
  [ -n "$UDID" ] || UDID=$(xcrun simctl create "$name" "$type" com.apple.CoreSimulator.SimRuntime.watchOS-26-2)
  xcrun simctl boot "$UDID" 2>/dev/null || true
  xcrun simctl bootstatus "$UDID" -b >/dev/null
  xcrun simctl status_bar "$UDID" override --time "9:41" >/dev/null 2>&1 || true
  xcrun simctl install "$UDID" "$APP"
  for lang in ${LANGS:-ar en ur}; do
    DEMO="$SCRATCH/widgets-$lang.json"
    o="$OUT/$mm/$lang"; mkdir -p "$o"
    for k in day-1-night day-2-after-fajr day-3-duha day-4-dhuhr day-5-after-asr day-6-after-maghrib stage-0-normal stage-1-30min stage-2-10min stage-3-adhan; do
      shot "$UDID" "$o/sun-$k.png" "$(at $k)" SIMCTL_CHILD_MUSLIM_WATCH_SCREEN=sun
    done
    shot "$UDID" "$o/aod-normal.png" "$(at day-5-after-asr)" SIMCTL_CHILD_MUSLIM_WATCH_SCREEN=sun SIMCTL_CHILD_MUSLIM_WATCH_AOD=1
    shot "$UDID" "$o/aod-stage-2.png" "$(at stage-2-10min)" SIMCTL_CHILD_MUSLIM_WATCH_SCREEN=sun SIMCTL_CHILD_MUSLIM_WATCH_AOD=1
    for s in fajr morning asr maghrib night; do
      shot "$UDID" "$o/names-sky-$s.png" "$(at sky-$s)" SIMCTL_CHILD_MUSLIM_WATCH_SCREEN=names SIMCTL_CHILD_MUSLIM_WATCH_SKY=$s
    done
    for p in 1 2 3; do
      shot "$UDID" "$o/names-page-$p-day.png" "$(at sky-asr)" SIMCTL_CHILD_MUSLIM_WATCH_SCREEN=names SIMCTL_CHILD_MUSLIM_WATCH_NAME_PAGE=$p SIMCTL_CHILD_MUSLIM_WATCH_SKY=asr
      shot "$UDID" "$o/names-page-$p-night.png" "$(at sky-night)" SIMCTL_CHILD_MUSLIM_WATCH_SCREEN=names SIMCTL_CHILD_MUSLIM_WATCH_NAME_PAGE=$p SIMCTL_CHILD_MUSLIM_WATCH_SKY=night
    done
    shot "$UDID" "$o/crown-list.png" "$(at day-1-night)" SIMCTL_CHILD_MUSLIM_WATCH_SCREEN=list
    shot "$UDID" "$o/look-shamsa.png" "$(at day-1-night)" SIMCTL_CHILD_MUSLIM_WATCH_SCREEN=shamsa
    shot "$UDID" "$o/look-shamsa-stage-2.png" "$(at stage-2-10min)" SIMCTL_CHILD_MUSLIM_WATCH_SCREEN=shamsa
    shot "$UDID" "$o/look-simple.png" "$(at day-1-night)" SIMCTL_CHILD_MUSLIM_WATCH_SCREEN=simple
    for g in shamsa tint card name corner; do
      shot "$UDID" "$o/complication-$g.png" "$(at stage-0-normal)" SIMCTL_CHILD_MUSLIM_WATCH_GALLERY=premium-$g SIMCTL_CHILD_MUSLIM_WATCH_SIZES="$sizes"
    done
  done
  if [ -n "${FILM:-}" ] && [ "$mm" = 49 ]; then
    # The sun from 45 minutes before Asr towards maghrib in 24 seconds (the day 600 times as fast), then the shamsa's
    # ring through Asr's four stages (120 times as fast), in Arabic.
    DEMO="$SCRATCH/widgets-ar.json"
    xcrun simctl terminate "$UDID" "$BID" >/dev/null 2>&1 || true
    env SIMCTL_CHILD_MUSLIM_WATCH_DEMO="$DEMO" SIMCTL_CHILD_MUSLIM_WATCH_NOW="$(at stage-0-normal)" SIMCTL_CHILD_MUSLIM_WATCH_SPEED=600 \
      SIMCTL_CHILD_MUSLIM_WATCH_SCREEN=sun xcrun simctl launch "$UDID" "$BID" >/dev/null
    sleep 3
    xcrun simctl io "$UDID" recordVideo --codec=h264 --force "$OUT/film-sun-49-ar.mp4" >/dev/null 2>&1 &
    REC=$!
    sleep 24
    kill -INT "$REC"; wait "$REC" 2>/dev/null || true
    xcrun simctl terminate "$UDID" "$BID" >/dev/null 2>&1 || true
    env SIMCTL_CHILD_MUSLIM_WATCH_DEMO="$DEMO" SIMCTL_CHILD_MUSLIM_WATCH_NOW="$(at stage-0-normal)" SIMCTL_CHILD_MUSLIM_WATCH_SPEED=120 \
      SIMCTL_CHILD_MUSLIM_WATCH_SCREEN=shamsa xcrun simctl launch "$UDID" "$BID" >/dev/null
    sleep 3
    xcrun simctl io "$UDID" recordVideo --codec=h264 --force "$OUT/film-shamsa-49-ar.mp4" >/dev/null 2>&1 &
    REC=$!
    sleep 24
    kill -INT "$REC"; wait "$REC" 2>/dev/null || true
  fi
  xcrun simctl terminate "$UDID" "$BID" >/dev/null 2>&1 || true
  xcrun simctl shutdown "$UDID" >/dev/null 2>&1 || true
done
echo "watch-premium-shots: $OUT"
