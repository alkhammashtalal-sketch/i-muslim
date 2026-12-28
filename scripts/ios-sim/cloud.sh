#!/bin/bash
# The iPhone simulator's checks on GitHub's Mac (.github/workflows/ios-sim.yml; QUEUE 24 Dec 2026 14:12: what does not need
# the project's own Mac runs in the cloud). The same steps as the Mac's own turns, on the same Xcode (26.2) and the same
# runtimes, one check a run:
#   kb      the software keyboard on the iPhone SE: the box wholly over it, nothing of the page under the clock
#           (scripts/ios-uitest/ask-tabbar-140, twelve cases: three screens, Arabic and English, two text sizes;
#           LIST: some of them alone, by name, e.g. «library-largest-ar ask-largest-ar»)
#   shots   screens of the app at a moment, a page and a language: LIST, one shot a line or between «;»:
#           «<name> <hh:mm> <path> <lang> [day, 2026-12-24] [points scrolled down] [fitr:<day> | adha:<day>]»
#           <lang> may carry the look after a colon, «ar:ornate» (or ink): «مزخرف» in the premium build, whose own look is «حبر»; and the path
#           «settings» opens the settings' sheet over «يومك» with a press, as a person does
#           a path that ends in «!off»: opened by a phone without a connection (told so; our servers out of reach); «start»: the welcome's button pressed
#           the last: that Eid announced for the Kingdom in the evening before the day, as the phone keeps the server's word
#           (web/src/v2/daily/store.ts); our server is then out of the simulator's reach, so its own file cannot replace it
#   looks   no simulator: the pictures of the home's ready looks drawn again from this code (web/scripts/looks-pictures.ts;
#           the unit suite refuses pictures drawn from other code), for a person to look at and commit
#   journey what the first opening of 1.4.0 tells, with real presses and the phone's own requests (journey/JourneyUITests.swift)
#   spotlight the app's titles in the phone's own search, the app shut: three words typed, the result pressed, its page seen
#   mushaf  the Mushaf's reading screen with real presses, in both styles
#   burst   pages photographed once a second for two minutes, to tell what is late from what never comes: LIST
#   ramadan the Ramadan page with real presses, its whole way, the Hijri date's adjustment, and the countdown on the Lock Screen
#   iconwhy «أيقونة المناسبات» on the iPhone without a UI test: the app itself presses its own buttons and tells every call of the icon's
#           plugin with the phone's answer (icon/icon-why.ts), over an ordinary day, Ramadan, the Eid announced and the days after
#   swift   no simulator: all the Swift compiled, the units that build it, the fake clock's 72 hours twice (27 Dec 2026, 12:50)
#   widgets every widget of the home screen at every size, in Ramadan and on Eid al-Fitr (Talal, 27 Dec 2026 15:30), by the extension's own
#           views inside the simulator (widgets/SeasonRender.swift), and what stands under the ornament counted; LIST: the languages, and
#           after a colon the widgets alone, by name («ar en : fasting wird»); then web/scripts/season-gap.py: size and distance
#   watch   the watch's sun and shamsa in Ramadan and on Eid al-Fitr on 41 and 49 mm (the item of 27 Dec 2026 16:25, 4), with the watch's own
#           language Arabic then English: the system's clock changes its side, and the ornament is to be on the other
# cloud.sh build | cloud.sh kb | cloud.sh shots | cloud.sh journey | cloud.sh looks. APP: the checkout of the code under test. OUT: what is uploaded.
# WORK: the simulator tests' own build, not uploaded. A run starts from an empty machine, so nothing is ever deleted here.
# THE DATA: data/processed is not in git (CLAUDE.md §7), so the app is built without the offline copy, as in ios-duo.yml:
# a check that needs it (server down, a year without an update) stays on the Mac. No signing, no secret, no archive.
set -uo pipefail
APP=${APP:?the checkout under test}; OUT=${OUT:?where the results go}; WORK=${WORK:?a folder for the tests build}
ID=com.alkhammashtalal.imuslim
BIN=$APP/web/ios/App/build/DerivedData-sim/Build/Products/Debug-iphonesimulator/App.app
PLACE='{"lat":24.6877,"lng":46.7219,"timeZone":"Asia/Riyadh","name":"الرياض","source":"city"}'
mkdir -p "$OUT" "$WORK"; RES=$OUT/result.txt
# a command of its own time: ended after that many seconds (macOS has no `timeout`)
within() { # <seconds> <command…>
  local s=$1 p w r; shift
  "$@" < /dev/null & p=$!
  (sleep "$s"; kill -9 "$p") > /dev/null 2>&1 & w=$!
  wait "$p" 2> /dev/null; r=$?
  kill "$w" 2> /dev/null; wait "$w" 2> /dev/null
  return $r
}
# the simulator may stop answering for good (run 51994597025, iOS 27: two hours at one command, and its pictures lost with the machine)
sim() {
  local s=120 r
  case "$1" in boot | bootstatus | create | install) s=1200 ;; esac
  within $s xcrun simctl "$@"; r=$?
  [ $r = 137 ] && echo "no answer in $s s: simctl $1" >> "$RES"
  return $r
}

build() {
  export VITE_SKY_TEST=1 RELEASE_FLAGS=${RELEASE_FLAGS:-store}
  { date; git -C "$APP" log --oneline -1; xcodebuild -version | tr '\n' ' '; uname -m; echo "flags: $RELEASE_FLAGS"; } > "$RES"
  # a branch from before the one file of switches (web/release-flags.json)
  if [ ! -f "$APP/web/release-flags.ts" ] && [ "$RELEASE_FLAGS" = premium ]; then
    for f in ASK CALENDAR EMPTY G1 GOALS LESSONS LIBRARY MOSQUES NEWMUSLIM QIBLA RECITERS SETTINGS TASBIH TIMES; do export "VITE_POLISH_$f=on"; done
  fi
  { (cd "$APP/worker" && npm ci) && (cd "$APP/web" && npm ci); } > "$OUT/npm.log" 2>&1 || { echo "npm ci failed" >> "$RES"; tail -20 "$OUT/npm.log"; return 1; }
  # the occasions' icon: where the lists of the head looked at turn it on for the iPhone, by their own word; else by hand (it was off there from the
  # night of 27 December 2026 to the morning of the 28th)
  case "${CHECK:-}" in icon | iconwhy)
    if grep -c '"VITE_OCC_ICON": "\(on\|ios\)"' "$APP/web/release-flags.json" | grep -qx 2; then echo "VITE_OCC_ICON: the lists' own" >> "$RES"
    else export VITE_OCC_ICON=ios; echo "VITE_OCC_ICON=ios by hand" >> "$RES"; fi ;;
  esac
  if [ "${CHECK:-}" = iconwhy ]; then
    cp "$(cd "$(dirname "$0")" && pwd)/icon/icon-why.ts" "$APP/web/src/icon-why.ts"
    perl -0pi -e 's/\n  if \(t\.probe\) \{/\n  { const w = (t as { why?: object }).why; if (w) void import("\.\/icon-why").then((m) => m.iconWhy(w)) }\n  if (t.probe) {/' "$APP/web/src/sky-test.ts"
    grep -q 'm.iconWhy(w)' "$APP/web/src/sky-test.ts" || { echo "the diagnosis is not in the test hook" >> "$RES"; return 1; }
  fi
  if [ "${CHECK:-}" = mushaf ] && printf ' %s ' "${LIST:-}" | grep -q ' why '; then
    cp "$(cd "$(dirname "$0")" && pwd)/mushaf/read-why.ts" "$APP/web/src/read-why.ts"
    perl -0pi -e 's/\n  if \(t\.probe\) \{/\n  if ((t as { reading?: boolean }).reading) void import("\.\/read-why").then((m) => m.readWhy())\n  if (t.probe) {/' "$APP/web/src/sky-test.ts"
    grep -q 'm.readWhy()' "$APP/web/src/sky-test.ts" || { echo "the reading's notes are not in the test hook" >> "$RES"; return 1; }
  fi
  if [ "${CHECK:-}" = spotlight ]; then
    cp "$(cd "$(dirname "$0")" && pwd)/spotlight/title-why.ts" "$APP/web/src/title-why.ts"
    perl -0pi -e 's/\n  if \(t\.probe\) \{/\n  if ((t as { titles?: boolean }).titles) void import("\.\/title-why").then((m) => m.titleWhy())\n  if (t.probe) {/' "$APP/web/src/sky-test.ts"
    python3 -I "$(cd "$(dirname "$0")" && pwd)/spotlight/title-why.py" "$APP/web/ios/App/App/TitleIndexPlugin.swift" || { echo "the plugin's steps could not be told" >> "$RES"; return 1; }
    grep -q 'm.titleWhy()' "$APP/web/src/sky-test.ts" || { echo "the titles' question is not in the test hook" >> "$RES"; return 1; }
  fi
  # a branch from before the test hook's «path» (the store's line of 1.3.5): that one line, in the test hook alone, which
  # no other build holds (main.tsx, VITE_SKY_TEST)
  if ! grep -q 't\.path' "$APP/web/src/sky-test.ts"; then
    perl -0pi -e 's/\n  if \(t\.probe\) \{/\n  { const p = (t as { path?: string }).path; if (p) history.replaceState(null, "", p) }\n  if (t.probe) {/' "$APP/web/src/sky-test.ts"
    grep -q 'path?: string }).path' "$APP/web/src/sky-test.ts" && echo "the test hook's path added to this older line" >> "$RES" || { echo "no path in the test hook" >> "$RES"; return 1; }
  fi
  # «off» in a shot: the page told, before it is drawn, that the phone has no connection (the simulator's own cannot be cut: it is this Mac's)
  perl -0pi -e 's/\n  if \(t\.probe\) \{/\n  if ((t as { off?: boolean }).off) Object.defineProperty(Navigator.prototype, "onLine", { configurable: true, get: () => false })\n  if (t.probe) {/' "$APP/web/src/sky-test.ts"
  grep -q 'off?: boolean }).off' "$APP/web/src/sky-test.ts" || { echo "«off» is not in the test hook" >> "$RES"; return 1; }
  # «points down» on any page, not the reading screens (.dt-screen) alone, as far as it goes: the same test hook's own line
  perl -0pi -e 's/if \(sc && sc\.scrollHeight > sc\.clientHeight \+ y\) sc\.scrollTop = y\n\s*else if \(\+\+tries < 40\) setTimeout\(go, 150\)/const long = (e: Element | null): e is HTMLElement => !!e && e.scrollHeight > e.clientHeight + 60 && (e === document.scrollingElement || \/auto|scroll\/.test(getComputedStyle(e).overflowY))\n      const on = long(sc) ? sc : [document.scrollingElement, ...document.querySelectorAll("main, main *")].find(long)\n      if (on) on.scrollTop = y\n      if (++tries < 40) setTimeout(go, 150)/' "$APP/web/src/sky-test.ts"
  grep -q 'const on = long(sc)' "$APP/web/src/sky-test.ts" && echo "the test hook scrolls any page" >> "$RES"
  # npm run build:native without the steps that read data/ (they skip here) and without the offline copy
  (cd "$APP/web" && npx tsc -b && npx vite build --mode native) > "$OUT/web.log" 2>&1 || { echo "web build failed" >> "$RES"; tail -40 "$OUT/web.log"; return 1; }
  (cd "$APP/web" && npx cap sync ios && git checkout -- ios/App/CapApp-SPM/Package.swift) > "$OUT/cap.log" 2>&1 || { echo "cap sync failed" >> "$RES"; tail -40 "$OUT/cap.log"; return 1; }
  bash "$APP/web/scripts/ios-build.sh" sim "ARCHS=$(uname -m)" ONLY_ACTIVE_ARCH=YES > "$OUT/xcode.log" 2>&1 || { echo "ios build failed" >> "$RES"; grep -E 'error:|BUILD' "$OUT/xcode.log" | sort -u | tail -40; return 1; }
  git -C "$APP" status --short >> "$RES"
  echo "built; the app $(du -sk "$BIN" | cut -f1) KB, its pictures' file $(stat -f %z "$BIN/Assets.car") bytes" >> "$RES"
}

UDID=
# The phone's own zone is the Mac's: GitHub's is UTC, and an Eid announced for the Kingdom is told only to who is wholly in it
# (web/src/occasions/engine.ts, announcedDay: the place and the phone). On GitHub's machine alone, never on the project's Mac.
riyadh() {
  [ "${GITHUB_ACTIONS:-}" = true ] || return 0
  sudo systemsetup -settimezone Asia/Riyadh > /dev/null 2>&1
  [ "$(date +%z)" = +0300 ] || sudo ln -sf /var/db/timezone/zoneinfo/Asia/Riyadh /etc/localtime
  echo "the phone's zone: $(date +%z)" >> "$RES"
}
phone() { # <type> <runtime>
  riyadh
  UDID=$(sim create "check $1" "com.apple.CoreSimulator.SimDeviceType.$1" "com.apple.CoreSimulator.SimRuntime.$2") || { echo "no simulator $1 $2" >> "$RES"; sim list runtimes >> "$RES"; return 1; }
  # the software keyboard, as on a phone
  defaults write com.apple.iphonesimulator ConnectHardwareKeyboard -bool false
  sim boot "$UDID"; sim bootstatus "$UDID" -b > /dev/null
  sim spawn "$UDID" defaults write com.apple.keyboard.preferences DidShowContinuousPathIntroduction -bool true
  sim spawn "$UDID" defaults write com.apple.keyboard.preferences KeyboardContinuousPathEnabled -bool false
  sim status_bar "$UDID" override --time 9:41 --dataNetwork wifi --wifiBars 3 --cellularBars 4 --batteryState charged --batteryLevel 100
  sim ui "$UDID" appearance light
  sim install "$UDID" "$BIN" || { echo "install failed" >> "$RES"; return 1; }
  echo "simulator: $1 $2" >> "$RES"
}
# what the TEST build reads at its start (web/src/sky-test.ts), in the installed app's own folder
hook() { local c; c=$(sim get_app_container "$UDID" "$ID" app) && printf '%s' "$1" > "$c/public/sky-test.json"; }

# the status area's height where the test's own rule (20 pt on the SE, 62 on the Pro Max) is not the phone's
STATUS_PT=; case "${DEVICE:-}" in iPhone-16e | iPhone-14 | iPhone-13) STATUS_PT=47 ;; iPhone-13-mini | iPhone-12-mini) STATUS_PT=50 ;; esac
UITEST=$APP/scripts/ios-uitest/ask-tabbar-140/AskUITests.xcodeproj
one() { # <tag> <lang> <path> <field> <app size sm|md> <phone text size>: 0 when it passed
  local try r=1 log
  # LIST: these cases alone, by name (an Intel Mac takes most of an hour over three)
  if [ -n "${LIST:-}" ] && ! printf ' %s ' "$LIST" | grep -q " $1 "; then return 0; fi
  sim ui "$UDID" content_size "$6"
  hook "$(printf '{"at":"2026-12-21T10:00:00+03:00","lang":"%s","settings":{"fontSize":"%s"},"place":%s,"path":"%s"}' "$2" "$5" "$PLACE" "$3")"
  # a simulator that did not answer in time is neither a pass nor a failure: asked once more, and the log says so
  for try in 1 2; do
    log=$OUT/$1-xcodebuild-$try.log
    sim terminate "$UDID" "$ID" > /dev/null 2>&1
    TEST_RUNNER_SHOTS_DIR=$OUT TEST_RUNNER_SHOT_TAG=$1 TEST_RUNNER_FIELD=$4 TEST_RUNNER_STATUS_PT=$STATUS_PT xcodebuild test-without-building -project "$UITEST" -scheme AskUITests \
      -destination "id=$UDID" -derivedDataPath "$WORK/dd" -destination-timeout 180 > "$log" 2>&1; r=$?
    [ $r = 0 ] && break
    grep -qE "on the page|[Tt]imed out|Failed to (launch|get)|not running|Lost connection" "$log" || break
    [ $try = 1 ] && echo "again $1 (the simulator did not answer in time)" >> "$RES"
  done
  echo "$([ $r = 0 ] && echo PASS || echo FAIL) $1 $(cat "$OUT/$1-frames.json" 2>/dev/null)" >> "$RES"
  [ $r = 0 ] || grep -E "error:" "$log" | cut -c1-400 | sort -u | head -4 >> "$RES"
  return $r
}

kb() {
  phone "${DEVICE:-iPhone-SE-3rd-generation}" "${RUNTIME:-iOS-18-5}" || return 1
  local AX=accessibility-extra-extra-extra-large l bad=0
  xcodebuild build-for-testing -project "$UITEST" -scheme AskUITests -destination "id=$UDID" -derivedDataPath "$WORK/dd" > "$OUT/uitest-build.log" 2>&1 || { echo "ui test build failed" >> "$RES"; grep error: "$OUT/uitest-build.log" | head; return 1; }
  for l in en ar; do
    one library-default-$l $l /quran searchField md large || bad=1
    one reciters-default-$l $l /quran/reciters searchField md large || bad=1
    one ask-small-$l $l /ask textView sm large || bad=1
    one library-largest-$l $l /quran searchField md $AX || bad=1
    one reciters-largest-$l $l /quran/reciters searchField md $AX || bad=1
    one ask-largest-$l $l /ask textView md $AX || bad=1
  done
  return $bad
}

# a picture as 24 by 12 dots, and how many of two pictures' colours are far apart (cmp writes them in octal)
tiny() { sips -s format bmp -z 24 12 "$1" --out "$2" > /dev/null 2>&1; }
apart() { cmp -l "$1" "$2" 2> /dev/null | awk 'function o(s, i, v) { v = 0; for (i = 1; i <= length(s); i++) v = v * 8 + substr(s, i, 1); return v } { d = o($2) - o($3); if (d > 40 || d < -40) n++ } END { print n + 0 }'; }

# the server's word of an Eid as the phone keeps it (key muslim.hijri.server.v1), read well at 19:30 of the evening before
word() { # fitr:<day> | adha:<day>
  local key day=${1#*:} at
  case $1 in fitr:*) key=eidFitr ;; adha:*) key=eidAdha ;; *) return 1 ;; esac
  at=$(($(date -j -u -f '%Y-%m-%d %H:%M:%S' "$day 16:30:00" +%s) - 86400))
  printf '{"at":%s000,"occasions":{"ramadan":{"on":true,"switchAt":"maghrib"},"lastTen":{"on":true,"switchAt":"maghrib"},"%s":{"on":true,"date":"%s","zones":["Asia/Riyadh"]}},"months":{}}' "$at" "$key" "$day"
}
away() { # our servers' names lead nowhere from now on: the simulator asks this Mac for them
  local h
  for h in $(grep -rhoE 'i-muslim-[a-z0-9]+\.[a-z0-9.-]+\.workers\.dev' "$BIN/public" --include='*.js' --include='*.html' | sort -u); do echo "127.0.0.1 $h" | sudo tee -a /etc/hosts > /dev/null; echo "out of reach: $h" >> "$RES"; done
  sudo dscacheutil -flushcache; sudo killall -HUP mDNSResponder 2> /dev/null
}
shots() {
  phone "${DEVICE:-iPhone-17-Pro-Max}" "${RUNTIME:-iOS-26-2}" || return 1
  local name time path lang day down eid try first=1 n=0 kept look screen off
  printf '%s' "${LIST:-}" | grep -qE '(fitr|adha):|!off' && away
  while read -r name time path lang day down eid; do
    [ -n "$name" ] || continue
    sim status_bar "$UDID" override --time "$time" --batteryState charged --batteryLevel 100
    # the word as a string inside the hook's own JSON; none, and what an earlier shot kept is taken out
    kept='"muslim.hijri.server.v1":"null"'
    look=; case "$lang" in *:*) look=${lang#*:}; lang=${lang%%:*} ;; esac
    if [ -n "$look" ]; then look=",\"muslim.style.v1\":\"{\\\"style\\\":\\\"$look\\\",\\\"appearance\\\":\\\"auto\\\"}\""; fi
    off=; case "$path" in *'!off') off=',"off":true'; path=${path%'!off'} ;; esac
    screen=; [ "$path" = start ] && { path=/; screen=',"screen":{"click":".wl-start"}'; }
    [ "$path" = settings ] && { path=/; screen=',"screen":{"click":"header .v2-actions button[aria-haspopup=\"dialog\"], [data-testid=mihrab-settings]"}'; }
    [ -n "$eid" ] && kept="\"muslim.hijri.server.v1\":\"$(word "$eid" | sed 's/"/\\"/g')\""
    hook "$(printf '{"at":"%sT%s:00+03:00","lang":"%s","place":%s,"path":"%s"%s,"store":{%s}%s}' "${day:-2026-12-24}" "$time" "$lang" "$PLACE" "$path" "${down:+,\"scroll\":$down}" "$kept$look" "$screen$off")"
    # the first start is the slow one (the web view's own first run): the app shown once before the first shot
    [ $first = 1 ] && { sim launch "$UDID" "$ID" > /dev/null; sleep 30; first=0; }
    # a word is read as the app starts: once to keep it, then the shot's own start
    [ -n "$eid" ] && { sim terminate "$UDID" "$ID" > /dev/null 2>&1; sim launch "$UDID" "$ID" > /dev/null; sleep 12; }
    sim terminate "$UDID" "$ID" > /dev/null 2>&1; sim launch "$UDID" "$ID" > /dev/null; sleep 2
    # the launch picture, to tell when it has gone: on a slow machine it is still up twelve seconds later (24 December,
    # one of eight shots). The home's welcome page is that same picture, so there the wait only ends by its count
    sim io "$UDID" screenshot "$WORK/launch.png" > /dev/null 2>&1; tiny "$WORK/launch.png" "$WORK/launch.bmp"; sleep 10
    for try in 1 2 3 4 5 6; do
      sim io "$UDID" screenshot "$WORK/now.png" > /dev/null 2>&1; tiny "$WORK/now.png" "$WORK/now.bmp"
      [ "$(apart "$WORK/launch.bmp" "$WORK/now.bmp")" -gt 90 ] && break
      sleep 5
    done
    sleep 3
    if sim io "$UDID" screenshot "$OUT/$name.png" > /dev/null 2>&1; then echo "shot $name $time $path $lang ${look:+(the look asked for)} ${screen:+(settings)} ${day:-} ${down:-} (try $try)" >> "$RES"; n=$((n + 1)); else echo "no shot $name" >> "$RES"; fi
  done < <(printf '%s\n' "${LIST:-}" | tr ';' '\n' | sed 's/^ *//')
  [ $n -gt 0 ]
}

# What the first opening of 1.4.0 tells (v2/journey), with real presses: a new install answered «موافق», an update answered
# «لاحقًا» with a new thing switched off, and each opened again. The app's own project of UI tests with this check's file in it.
kept() { # the app's own kept values that tell of it, as the phone holds them, and how many notifications the phone holds for it
  local d; d=$(sim get_app_container "$UDID" "$ID" data) || return 0
  echo "   kept after $1:" >> "$RES"
  python3 -I - "$d/Library/Preferences/$ID.plist" "$HOME/Library/Developer/CoreSimulator/Devices/$UDID/data/Library/UserNotifications" "$ID" >> "$RES" 2>&1 <<'P'
import pathlib, plistlib, sys
kept, held, app = sys.argv[1:]
try:
    d = plistlib.loads(pathlib.Path(kept).read_bytes())
except Exception as e:
    d = {}; print('     no kept values read:', type(e).__name__)
for k in ('firstRun', 'journey', 'push', 'extraReminders', 'alarm'):
    for x in sorted(d):
        if x.endswith(f'muslim.{k}.v1'): print(f'     {x}: {str(d[x])[:600]}')
# every file of the phone's own list of what is still to be told, read as an archive: its texts that are ids of ours
for f in sorted(pathlib.Path(held).rglob('*.plist')) if pathlib.Path(held).exists() else []:
    try:
        o = plistlib.loads(f.read_bytes())
    except Exception:
        continue
    print(f'     the phone: {f.relative_to(held)}, {f.stat().st_size} bytes, {len(o.get("$objects", o)) if isinstance(o, dict) else len(o)} things')
P
}
press() { # <test> <tag>
  local r
  TEST_RUNNER_SHOTS_DIR=$OUT TEST_RUNNER_SHOT_TAG=$2 xcodebuild test-without-building -project "$WORK/journey/AskUITests.xcodeproj" -scheme AskUITests -only-testing:"AskUITests/AskUITests/$1" \
    -destination "id=$UDID" -derivedDataPath "$WORK/dd" -destination-timeout 180 > "$OUT/$2-$1.log" 2>&1; r=$?
  cat "$OUT/journey.txt" >> "$RES" 2> /dev/null; rm -f "$OUT/journey.txt"
  [ $r = 0 ] && echo "PASS $2 $1" >> "$RES" || { echo "FAIL $2 $1" >> "$RES"; grep -E 'error:' "$OUT/$2-$1.log" | cut -c1-300 | sort -u | head -6 >> "$RES"; }
  return $r
}
journey() {
  phone "${DEVICE:-iPhone-17-Pro-Max}" "${RUNTIME:-iOS-26-2}" || return 1
  local bad=0 here; here=$(cd "$(dirname "$0")" && pwd)
  sim location "$UDID" set 24.6877,46.7219
  rm -rf "$WORK/journey"; cp -R "$APP/scripts/ios-uitest/ask-tabbar-140" "$WORK/journey" && cp "$here/journey/JourneyUITests.swift" "$WORK/journey/AskUITests/AskUITests.swift"
  xcodebuild build-for-testing -project "$WORK/journey/AskUITests.xcodeproj" -scheme AskUITests -destination "id=$UDID" -derivedDataPath "$WORK/dd" > "$OUT/uitest-build.log" 2>&1 || { echo "ui test build failed" >> "$RES"; grep error: "$OUT/uitest-build.log" | head | tee -a "$RES"; return 1; }
  echo "== a new install, «موافق»" >> "$RES"
  press testNew new || bad=1
  kept "a new install"
  press testAgain new || bad=1
  # an update: the app put on anew, with what an earlier version keeps (the hook writes it as the app starts)
  echo "== an update, «لاحقًا»" >> "$RES"
  sim uninstall "$UDID" "$ID"; sim install "$UDID" "$BIN"
  hook "$(printf '{"at":"%s","lang":"ar","place":%s,"store":{"muslim.journey.v1":"null","muslim.firstRun.v1":"null"}}' "$(date +%Y-%m-%dT%H:%M:%S+03:00)" "$PLACE")"
  # opened once with it and closed: from then on the app finds those keys as its own, says by itself that it is an update, and
  # the hook is taken away
  # (until the phone holds what it says of itself, not for a count of seconds: 28 December, a slow machine, closed before it had said it)
  sim launch "$UDID" "$ID" > /dev/null; sleep 40
  local prefs; prefs="$(sim get_app_container "$UDID" "$ID" data)/Library/Preferences/$ID.plist"
  for _ in $(seq 1 40); do plutil -p "$prefs" 2> /dev/null | grep -F 'firstRun.v1' | grep -q upgrade && break; sleep 5; done
  echo "   before the update's opening: $(plutil -p "$prefs" 2> /dev/null | grep -F 'firstRun.v1' | cut -c1-200)" >> "$RES"
  sim terminate "$UDID" "$ID" > /dev/null 2>&1; sleep 3
  rm -f "$(sim get_app_container "$UDID" "$ID" app)/public/sky-test.json"
  press testUpdate update || bad=1
  kept "an update"
  press testAgain update || bad=1
  return $bad
}
# «أيقونة المناسبات» with real presses, the days set by the test build's own clock: «العاجية» chosen, the question in Ramadan, the Fitr by
# itself, «العاجية» back; then a second install, the other answer.
icon() {
  phone "${DEVICE:-iPhone-17-Pro-Max}" "${RUNTIME:-iOS-26-2}" || return 1
  local bad=0 here first='"muslim.firstRun.v1":"{\"v\":140,\"kind\":\"upgrade\",\"at\":\"2026-12-01T09:00:00.000Z\"}"'; here=$(cd "$(dirname "$0")" && pwd)
  rm -rf "$WORK/journey"; cp -R "$APP/scripts/ios-uitest/ask-tabbar-140" "$WORK/journey" && cp "$here/icon/IconUITests.swift" "$WORK/journey/AskUITests/AskUITests.swift"
  xcodebuild build-for-testing -project "$WORK/journey/AskUITests.xcodeproj" -scheme AskUITests -destination "id=$UDID" -derivedDataPath "$WORK/dd" > "$OUT/uitest-build.log" 2>&1 || { echo "ui test build failed" >> "$RES"; grep error: "$OUT/uitest-build.log" | head | tee -a "$RES"; return 1; }
  day() { hook "$(printf '{"at":"%s+03:00","lang":"ar","place":%s,"store":{%s%s}%s}' "$1" "$PLACE" "$first" "${2:+,$2}" "${3:-}")"; echo "== $1${3:+ (another page)}" >> "$RES"; }
  # what the app keeps of it, and what the phone said of the change
  turned() {
    local d; d=$(sim get_app_container "$UDID" "$ID" data) || return 0
    echo "   kept after $1: $(plutil -p "$d/Library/Preferences/$ID.plist" 2> /dev/null | grep -F 'occasions.icon' | cut -c1-200)" >> "$RES"
    { echo "== $1"; sim spawn "$UDID" log show --last 6m --style compact --predicate 'eventMessage CONTAINS[c] "alternate" AND eventMessage CONTAINS[c] "icon"' 2> /dev/null | tail -30 | cut -c1-400; } >> "$OUT/icon-phone.log"
  }
  # iOS 26's simulator never shows its notice of a changed icon, and refuses every other change while that one stands (runs 52151006021 and
  # 52232722156: «no notice», then the next icon refused). A person answers it; there the phone starts anew after each change. On iOS 18 the
  # notice comes and is pressed, and one change follows the other with no new start.
  anew() { case "${RUNTIME:-iOS-26-2}" in iOS-18*) return 0 ;; esac
    sim shutdown "$UDID"; sim boot "$UDID"; sim bootstatus "$UDID" -b > /dev/null; sleep 10; sim status_bar "$UDID" override --time 9:41 > /dev/null 2>&1
    echo "   (the simulator started anew: it shows no notice of the change before this)" >> "$RES"; }
  day 2027-01-20T10:00:00; press testChoose icon || bad=1; anew
  day 2027-02-10T10:00:00; press testAsked icon || bad=1; turned "«نعم»"; anew
  day 2027-02-11T10:00:00; press testStays icon || bad=1
  # the Fitr as announced: the server's word as the phone keeps it, and the server itself (which has none) out of reach
  away
  # its answer may be kept for 300 s, and a phone not started anew gave the app that one, of Ramadan's opening, as a fresh word without an Eid
  # (runs 52232728058, 52241696647 and 52249693699, all on iOS 18): past it before the Eid's day
  case "${RUNTIME:-iOS-26-2}" in iOS-18*) sleep 320 ;; esac
  # (that word is read as the app starts, so it is opened once before; on another page, for the icon turns with the home at rest)
  day 2027-03-09T10:00:00 "\"muslim.hijri.server.v1\":\"$(word fitr:2027-03-09 | sed 's/"/\\"/g')\"" ',"path":"/today/times"'
  # (run 52232728058, a slow machine, was closed before it held the word, and that Eid was announced to nobody: the home had no star, and the
  # person's own icon came back, as it should without an announcement. What it holds is read once it is closed: while it is open the system
  # keeps its file on the disk as it was, run 52241906629)
  local prefs held='' n; prefs="$(sim get_app_container "$UDID" "$ID" data)/Library/Preferences/$ID.plist"
  for n in 60 90 150; do
    sim launch "$UDID" "$ID" > /dev/null; sleep "$n"; sim terminate "$UDID" "$ID" > /dev/null 2>&1; sleep 6
    held=$(plutil -p "$prefs" 2> /dev/null | grep -F 'muslim.hijri.server.v1' | grep -F eidFitr | cut -c1-200)
    [ -n "$held" ] && break
  done
  if [ -n "$held" ]; then echo "   the phone holds the Eid's announcement" >> "$RES"; else echo "FAIL the check's own: the phone does not hold the Eid's announcement: $(plutil -p "$prefs" 2>&1 | grep -F hijri | cut -c1-200)" >> "$RES"; bad=1; fi
  day 2027-03-09T10:00:00 "\"muslim.hijri.server.v1\":\"$(word fitr:2027-03-09 | sed 's/"/\\"/g')\""
  press testEid icon || bad=1; turned "the Fitr"; anew
  day 2027-03-12T10:00:00; press testBack icon || bad=1; turned "the way back"
  echo "== a second person, on a new install" >> "$RES"
  sim uninstall "$UDID" "$ID"; sim install "$UDID" "$BIN"
  day 2027-02-10T10:00:00; press testNo icon || bad=1
  return $bad
}
# The home of the Fitr as announced, opened five times, and Ramadan's twice, seven pictures each (testHome): the date in the arch was cut in
# bands in one picture of 28 December (run 52241906629). The icon's question is answered «no» beforehand, so nothing changes the icon.
homes() {
  phone "${DEVICE:-iPhone-17-Pro-Max}" "${RUNTIME:-iOS-26-2}" || return 1
  local bad=0 here i n prefs held='' fitr first='"muslim.firstRun.v1":"{\"v\":140,\"kind\":\"upgrade\",\"at\":\"2026-12-01T09:00:00.000Z\"}","muslim.occasions.icon.v1":"{\"wish\":\"off\"}"'
  here=$(cd "$(dirname "$0")" && pwd)
  rm -rf "$WORK/journey"; cp -R "$APP/scripts/ios-uitest/ask-tabbar-140" "$WORK/journey" && cp "$here/icon/IconUITests.swift" "$WORK/journey/AskUITests/AskUITests.swift"
  xcodebuild build-for-testing -project "$WORK/journey/AskUITests.xcodeproj" -scheme AskUITests -destination "id=$UDID" -derivedDataPath "$WORK/dd" > "$OUT/uitest-build.log" 2>&1 || { echo "ui test build failed" >> "$RES"; return 1; }
  at() { hook "$(printf '{"at":"%s+03:00","lang":"ar","place":%s,"store":{%s%s}%s}' "$1" "$PLACE" "$first" "${2:+,$2}" "${3:-}")"; echo "== $1${3:+ (another page)}" >> "$RES"; }
  fitr="\"muslim.hijri.server.v1\":\"$(word fitr:2027-03-09 | sed 's/"/\\"/g')\""
  away
  for i in 1 2; do at 2027-02-10T10:00:00; press testHome "ramadan$i" || bad=1; done
  at 2027-03-09T10:00:00 "$fitr" ',"path":"/today/times"'
  prefs="$(sim get_app_container "$UDID" "$ID" data)/Library/Preferences/$ID.plist"
  for n in 60 90 150; do
    sim launch "$UDID" "$ID" > /dev/null; sleep "$n"; sim terminate "$UDID" "$ID" > /dev/null 2>&1; sleep 6
    held=$(plutil -p "$prefs" 2> /dev/null | grep -F 'muslim.hijri.server.v1' | grep -F eidFitr | cut -c1-200)
    [ -n "$held" ] && break
  done
  [ -n "$held" ] && echo "   the phone holds the Eid's announcement" >> "$RES" || echo "   the phone does not hold the Eid's announcement: $(plutil -p "$prefs" 2>&1 | grep -F hijri | cut -c1-200)" >> "$RES"
  for i in 1 2 3 4 5; do at 2027-03-09T10:00:00 "$fitr"; press testHome "fitr$i" || bad=1; done
  return $bad
}
# The Ramadan page with real presses (ramadan/RamadanUITests.swift): its whole way on the page's own clock, 15 February 2027 (8 Ramadan); then
# the countdown on the Lock Screen, which counts by the phone's own clock: there the machine itself stands in that day for a few minutes, on
# GitHub's machine alone, and is set right again by its own count of seconds since it started.
ramadan() {
  phone "${DEVICE:-iPhone-17-Pro-Max}" "${RUNTIME:-iOS-26-2}" || return 1
  local bad=0 here real mono first='"muslim.firstRun.v1":"{\"v\":140,\"kind\":\"upgrade\",\"at\":\"2026-12-01T09:00:00.000Z\"}","muslim.occasions.icon.v1":"{\"wish\":\"off\"}"'
  here=$(cd "$(dirname "$0")" && pwd)
  rm -rf "$WORK/journey"; cp -R "$APP/scripts/ios-uitest/ask-tabbar-140" "$WORK/journey" && cp "$here/ramadan/RamadanUITests.swift" "$WORK/journey/AskUITests/AskUITests.swift"
  xcodebuild build-for-testing -project "$WORK/journey/AskUITests.xcodeproj" -scheme AskUITests -destination "id=$UDID" -derivedDataPath "$WORK/dd" > "$OUT/uitest-build.log" 2>&1 || { echo "ui test build failed" >> "$RES"; grep error: "$OUT/uitest-build.log" | head | tee -a "$RES"; return 1; }
  at() { hook "$(printf '{"at":"%s+03:00","lang":"ar","place":%s,"store":{%s}%s}' "$1" "$PLACE" "$first" "${2:-}")"; echo "== $1" >> "$RES"; }
  at 2027-02-15T14:30:00; press testWay way || bad=1
  at 2027-02-15T14:30:00; press testHijri hijri || bad=1
  [ "${GITHUB_ACTIONS:-}" = true ] || { echo "the Lock Screen's countdown: on GitHub's machine alone" >> "$RES"; return $bad; }
  # LIST=way: the presses alone. The Lock Screen's part sets the machine's own clock seven weeks on, and GitHub may cut a run that is long in it, with
  # nothing kept (run 52308579450, the SE; it passed on the 17 Pro Max, run 52298213907); so what the presses said is in the run's log first
  [ "${LIST:-}" = way ] && { echo "the Lock Screen's countdown: not asked for (LIST=way)" >> "$RES"; return $bad; }
  cat "$RES"
  tick() { perl -MTime::HiRes=clock_gettime,CLOCK_MONOTONIC -e 'printf "%d", clock_gettime(CLOCK_MONOTONIC)'; }
  sim shutdown "$UDID"
  sudo systemsetup -setusingnetworktime off > /dev/null 2>&1; sudo launchctl bootout system/com.apple.timed > /dev/null 2>&1
  real=$(date +%s); mono=$(tick)
  sudo date "$(date -j -f '%Y-%m-%d %H:%M' '2027-02-15 15:30' +%m%d%H%M%Y)" > /dev/null; echo "== the machine's own clock: $(date)" >> "$RES"
  sim boot "$UDID"; sim bootstatus "$UDID" -b > /dev/null; sleep 10
  hook "$(printf '{"at":"%s","lang":"ar","place":%s,"store":{%s},"path":"/today/ramadan"}' "$(date +%Y-%m-%dT%H:%M:%S+03:00)" "$PLACE" "$first")"
  press testLock lock || bad=1
  sim io "$UDID" screenshot "$OUT/lock-6-after.png" > /dev/null 2>&1
  sudo date -u "$(date -u -r $((real + $(tick) - mono)) +%m%d%H%M%Y.%S)" > /dev/null; sudo launchctl bootstrap system /System/Library/LaunchDaemons/com.apple.timed.plist > /dev/null 2>&1; sudo systemsetup -setusingnetworktime on > /dev/null 2>&1
  echo "== the machine's clock set right: $(date)" >> "$RES"
  return $bad
}
# One page watched: LIST as in «shots» (the first six fields), each opened and photographed about once a second for two minutes, to tell a piece of the
# page that is late from one that never comes (run 52296507834: two of twelve Ramadan pages with a blank where words are). The pictures, 375 wide, in
# burst/<name>-<n>.jpg; result.txt has each one's second after the launch. Between the pages, in the same LIST: «for <seconds>» instead of 120,
# «still» (the phone's «Reduce Motion» on, from the next page) and «moving» (off again): two of ten Pashto and Urdu openings lost three lines 40 to
# 48 s after the launch and never had them back (run 52306733904). «squeeze <seconds>»: from the next page on, that long after the launch and again
# fifteen seconds later the machine is told that its memory is critically short, as a phone is (0: no more): does the page draw itself again?
burst() {
  phone "${DEVICE:-iPhone-17-Pro-Max}" "${RUNTIME:-iOS-26-2}" || return 1
  mkdir -p "$OUT/burst"
  local name time path lang day eid kept look n=0 t0 i first=1 long=120 squeeze=0 told
  while read -r name time path lang day eid; do
    [ -n "$name" ] || continue
    case "$name" in
      for) long=$time; continue ;;
      squeeze) squeeze=$time; echo "== memory short at $squeeze s" >> "$RES"; continue ;;
      still|moving) sim spawn "$UDID" defaults write com.apple.Accessibility ReduceMotionEnabled -bool "$([ "$name" = still ] && echo true || echo false)"; sim spawn "$UDID" notifyutil -p com.apple.accessibility.cache.reduce.motion > /dev/null 2>&1; echo "== $name" >> "$RES"; continue ;;
    esac
    look=; case "$lang" in *:*) look=${lang#*:}; lang=${lang%%:*} ;; esac
    if [ -n "$look" ]; then look=",\"muslim.style.v1\":\"{\\\"style\\\":\\\"$look\\\",\\\"appearance\\\":\\\"auto\\\"}\""; fi
    kept='"muslim.hijri.server.v1":"null"'
    hook "$(printf '{"at":"%sT%s:00+03:00","lang":"%s","place":%s,"path":"%s","store":{%s}}' "${day:-2026-12-24}" "$time" "$lang" "$PLACE" "$path" "$kept$look")"
    [ $first = 1 ] && { sim launch "$UDID" "$ID" > /dev/null; sleep 30; first=0; }
    sim terminate "$UDID" "$ID" > /dev/null 2>&1; sim launch "$UDID" "$ID" > /dev/null
    t0=$(date +%s); i=0; told=0
    while [ $(($(date +%s) - t0)) -lt "$long" ]; do
      if [ "$squeeze" -gt 0 ] && [ $told -lt 2 ] && [ $(($(date +%s) - t0)) -ge $((squeeze + told * 15)) ]; then
        told=$((told + 1)); within 20 sudo -n memory_pressure -S -l critical -s 3 >> "$OUT/squeeze.log" 2>&1; echo "$name told, answer $?" >> "$RES"
      fi
      i=$((i + 1)); local at=$(($(date +%s) - t0)) f="$OUT/burst/$name-$(printf %03d $i)"
      sim io "$UDID" screenshot "$WORK/b.png" > /dev/null 2>&1 && sips -s format jpeg -s formatOptions 70 --resampleWidth 375 "$WORK/b.png" --out "$f.jpg" > /dev/null 2>&1 && echo "$name $i $at s" >> "$RES"
      sleep 0.5
    done
    n=$((n + 1))
  done < <(printf '%s\n' "${LIST:-}" | tr ';' '\n' | sed 's/^ *//')
  [ $n -gt 0 ]
}
# The Mushaf's reading screen with real presses (mushaf/MushafUITests.swift), in both styles: read on, shut, opened at the same ayah; «…» and its rows.
mushaf() {
  phone "${DEVICE:-iPhone-17-Pro-Max}" "${RUNTIME:-iOS-26-2}" || return 1
  local bad=0 here look style first='"muslim.firstRun.v1":"{\"v\":140,\"kind\":\"upgrade\",\"at\":\"2026-12-01T09:00:00.000Z\"}"'; here=$(cd "$(dirname "$0")" && pwd)
  rm -rf "$WORK/journey"; cp -R "$APP/scripts/ios-uitest/ask-tabbar-140" "$WORK/journey" && cp "$here/mushaf/MushafUITests.swift" "$WORK/journey/AskUITests/AskUITests.swift"
  xcodebuild build-for-testing -project "$WORK/journey/AskUITests.xcodeproj" -scheme AskUITests -destination "id=$UDID" -derivedDataPath "$WORK/dd" > "$OUT/uitest-build.log" 2>&1 || { echo "ui test build failed" >> "$RES"; grep error: "$OUT/uitest-build.log" | head | tee -a "$RES"; return 1; }
  # LIST=ink or ornate: one look alone (run 52314783915, the two together: GitHub lost the machine after an hour and nothing was kept)
  # «why» in LIST: the last place alone, with its notes (read-why.ts)
  local why=; printf ' %s ' "${LIST:-}" | grep -q ' why ' && why=1
  for look in ${LIST:-ink ornate}; do
    case $look in why | sheets) continue ;; esac
    # each look on an app installed anew: the last place of the first is not the second's
    sim uninstall "$UDID" "$ID"; sim install "$UDID" "$BIN" || return 1
    style="\"muslim.style.v1\":\"{\\\"style\\\":\\\"$look\\\",\\\"appearance\\\":\\\"auto\\\"}\""
    hook "$(printf '{"lang":"ar","place":%s,"path":"/quran/18","store":{%s,%s}}' "$PLACE" "$first" "$style")"
    echo "== $look" >> "$RES"
    # the web view's own first run is the slow one, a minute with nothing drawn (run 52306896201): shown once before the presses, as in «shots»
    [ -f "$OUT/first-start.png" ] || { sim launch "$UDID" "$ID" > /dev/null; sleep 60; sim io "$UDID" screenshot "$OUT/first-start.png" > /dev/null 2>&1; sim terminate "$UDID" "$ID" > /dev/null 2>&1; }
    if [ -n "$why" ]; then
      hook "$(printf '{"lang":"ar","place":%s,"path":"/quran/18","reading":true,"store":{%s,%s}}' "$PLACE" "$first" "$style")"
      press testPlace "$look" || bad=1
      # a start by XCUITest has no console: this one prints what the starts before it noted
      (within 90 xcrun simctl launch --console-pty "$UDID" "$ID" > "$OUT/$look-notes.log" 2>&1) &
      local n=0; until grep -aq 'READWHY end' "$OUT/$look-notes.log" 2> /dev/null || [ $n -ge 85 ]; do sleep 1; n=$((n + 1)); done
      sim terminate "$UDID" "$ID" > /dev/null 2>&1; wait $!
      echo "$(grep -ac READWHY "$OUT/$look-notes.log") notes" >> "$RES"
      continue
    fi
    # «sheets» in LIST: the options' sheets alone, as they open
    if printf ' %s ' "${LIST:-}" | grep -q ' sheets '; then press testSheets "$look" || bad=1; continue; fi
    press testRead "$look" || bad=1
  done
  return $bad
}
# The app's titles in the phone's own search, the app shut (spotlight/SpotlightUITests.swift; review-spotlight-1224.md (أ)): no page in the hook, for it would
# open the page by itself. A build from the public repository has no suras' names of its own: they come from the server.
spotlight() {
  phone "${DEVICE:-iPhone-17-Pro-Max}" "${RUNTIME:-iOS-26-2}" || return 1
  local bad=0 here first='"muslim.firstRun.v1":"{\"v\":140,\"kind\":\"upgrade\",\"at\":\"2026-12-01T09:00:00.000Z\"}"'; here=$(cd "$(dirname "$0")" && pwd)
  rm -rf "$WORK/journey"; cp -R "$APP/scripts/ios-uitest/ask-tabbar-140" "$WORK/journey" && cp "$here/spotlight/SpotlightUITests.swift" "$WORK/journey/AskUITests/AskUITests.swift"
  xcodebuild build-for-testing -project "$WORK/journey/AskUITests.xcodeproj" -scheme AskUITests -destination "id=$UDID" -derivedDataPath "$WORK/dd" > "$OUT/uitest-build.log" 2>&1 || { echo "ui test build failed" >> "$RES"; grep error: "$OUT/uitest-build.log" | head | tee -a "$RES"; return 1; }
  # twice before the search: the titles written and what the phone answered, then the same list again, which the index must still hold
  hook "$(printf '{"lang":"ar","place":%s,"titles":true,"store":{%s}}' "$PLACE" "$first")"
  local i log
  for i in 1 2; do
    log=$OUT/titles-$i.log
    # until the list is written, or held already: in run 52339730860 the simulator's own index agent stood silent for 75 s (the common index with
    # it), broke off (NSCocoaErrorDomain 4097) and was started anew, and the app was closed 25 s later with nothing written yet
    (within 660 xcrun simctl launch --console-pty "$UDID" "$ID" > "$log" 2>&1) &
    local n=0; until grep -aqE 'TITLEWHY native [0-9]+ (batch:|fetch: ar)' "$log" 2> /dev/null || [ $n -ge 640 ]; do sleep 1; n=$((n + 1)); done
    echo "start $i: waited $n s for the list to be written or found held" >> "$RES"
    sleep 40; sim terminate "$UDID" "$ID" > /dev/null 2>&1; wait $!
    echo "== the titles, start $i" >> "$RES"; grep -aoE 'TITLEWHY .*' "$log" | tr -d '\r' | cut -c1-420 >> "$RES"
  done
  hook "$(printf '{"lang":"ar","place":%s,"store":{%s}}' "$PLACE" "$first")"
  press testFind find || bad=1
  sim spawn "$UDID" log show --last 25m --style compact --predicate 'eventMessage CONTAINS "CSSearchable" OR eventMessage CONTAINS "TitleIndex" OR (process == "App" AND subsystem == "com.apple.corespotlight")' 2> /dev/null | tail -60 | cut -c1-300 > "$OUT/phone.log"
  return $bad
}
# the same days with the app told to press and to tell (icon/icon-why.ts); after each, the Home Screen and what the phone's own log has of icons
iconwhy() {
  phone "${DEVICE:-iPhone-17-Pro-Max}" "${RUNTIME:-iOS-26-2}" || return 1
  local first='"muslim.firstRun.v1":"{\"v\":140,\"kind\":\"upgrade\",\"at\":\"2026-12-01T09:00:00.000Z\"}"' eid
  eid="\"muslim.hijri.server.v1\":\"$(word fitr:2027-03-09 | sed 's/"/\\"/g')\""
  one_day() { # <name> <moment> <what the page does, JSON> <seconds> [keys] [path]
    local log=$OUT/why-$1.log p
    # the simulator never shows iOS's notice of a changed icon, and while it stands iOS refuses every other change (run 52151006021, the phone's log:
    # «couldn't make icon alert token»): a person answers it, here the phone starts anew
    [ "$1" = 1-choose ] || { sim shutdown "$UDID"; sim boot "$UDID"; sim bootstatus "$UDID" -b > /dev/null; sleep 10; sim status_bar "$UDID" override --time 9:41 > /dev/null 2>&1; }
    hook "$(printf '{"at":"%s+03:00","lang":"ar","place":%s,"store":{%s%s}%s,"why":%s}' "$2" "$PLACE" "$first" "${5:+,$5}" "${6:+,\"path\":\"$6\"}" "$3")"
    echo "== $1: $2" >> "$RES"
    xcrun simctl launch --console-pty --terminate-running-process "$UDID" "$ID" > "$log" 2>&1 < /dev/null & p=$!
    local n=0; until grep -q 'ICONWHY end' "$log" || [ $n -gt "$4" ]; do sleep 2; n=$((n + 2)); done
    sim io "$UDID" screenshot "$OUT/why-$1-app.png" > /dev/null 2>&1
    sim terminate "$UDID" "$ID" > /dev/null 2>&1; kill $p 2> /dev/null; sleep 6
    sim io "$UDID" screenshot "$OUT/why-$1-home.png" > /dev/null 2>&1
    grep -aoE 'ICONWHY (call|answer|refused|entered|yes|error|unhandled|end) .*' "$log" | tr -d '\r' | cut -c1-260 | uniq >> "$RES"
    grep -aoE 'ICONWHY state .*' "$log" | tr -d '\r' | sed -n '1p;$p' | cut -c1-420 >> "$RES"
    { echo "== $1"; sim spawn "$UDID" log show --last 5m --style compact --predicate 'eventMessage CONTAINS[c] "alternateIcon" OR eventMessage CONTAINS "AppIconRamadan" OR eventMessage CONTAINS "AppIconEid" OR eventMessage CONTAINS "AppIconIvory" OR eventMessage CONTAINS "IconAlert"' 2> /dev/null | grep -v 'log run noninteractively' | tail -60 | cut -c1-500; } >> "$OUT/why-phone.log"
  }
  one_day 1-choose 2027-01-20T10:00:00 '{"set":"AppIconIvory","secs":60}' 240
  one_day 2-ramadan 2027-02-10T10:00:00 '{"yes":true,"secs":90}' 300
  one_day 3-stays 2027-02-11T10:00:00 '{"secs":50}' 240
  away
  # the Eid's word is read as the app starts: opened once before, on another page
  one_day 4-word 2027-03-09T10:00:00 '{"secs":30}' 200 "$eid" /today/times
  one_day 5-eid 2027-03-09T10:00:00 '{"secs":90}' 300 "$eid"
  one_day 6-after 2027-03-12T10:00:00 '{"secs":90}' 300
  one_day 7-again 2027-03-12T10:00:00 '{"secs":50}' 240
  return 0
}
looks() {
  { date; git -C "$APP" log --oneline -1; uname -m; "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --version; } > "$RES" 2>&1
  { (cd "$APP/worker" && npm ci) && (cd "$APP/web" && npm ci); } > "$OUT/npm.log" 2>&1 || { echo "npm ci failed" >> "$RES"; tail -20 "$OUT/npm.log"; return 1; }
  (cd "$APP/web" && npx tsc -b && npx vite build) > "$OUT/web.log" 2>&1 || { echo "web build failed" >> "$RES"; tail -40 "$OUT/web.log"; return 1; }
  (cd "$APP/web" && exec npx vite preview --port 4190 --strictPort) > "$OUT/preview.log" 2>&1 &
  local n=0
  until curl -sf http://localhost:4190/ > /dev/null; do n=$((n + 1)); [ $n -gt 60 ] && { echo "no preview" >> "$RES"; return 1; }; sleep 1; done
  (cd "$APP/web" && BASE_URL=http://localhost:4190 npx tsx scripts/looks-pictures.ts) > "$OUT/looks.log" 2>&1 || { echo "the drawing failed" >> "$RES"; tail -40 "$OUT/looks.log"; return 1; }
  mkdir -p "$OUT/looks"; cp "$APP"/web/public/looks/*.webp "$APP/web/src/v2/home/builder/pictures.json" "$OUT/looks/"
  { node "$APP/web/scripts/looks-pictures-hash.mjs" --check; git -C "$APP" status --short -- web; git -C "$APP" diff --stat -- web; } >> "$RES" 2>&1
}

# Swift whole: the app was built above with its widgets, the watch app and its complications (one scheme); what each target
# compiled is counted here, then the units that build the app's own Swift files with the Mac's compiler, and the fake
# clock's 72 hours in both its sets. UNITS: the files of worker/test, by name; empty: the ones that hold Swift.
swift() {
  local t n r bad=0 files=()
  for t in App MuslimWidgets MuslimWatch MuslimWatchWidgets; do
    n=$(grep -cE "^(SwiftCompile|CompileSwift) .*in target '$t' from project 'App'" "$OUT/xcode.log")
    echo "compiled for $t: $n steps" >> "$RES"; [ "$n" -gt 0 ] || bad=1
  done
  ls -d "$BIN/PlugIns/"*.appex "$BIN/Watch/"*.app "$BIN/Watch/"*.app/PlugIns/*.appex 2>&1 | sed "s|$BIN/||" >> "$RES"
  { echo "the compiler's warnings in the app's own files:"; grep -E "/web/ios/App/(App|Shared|Muslim[A-Za-z]*)/.*warning:" "$OUT/xcode.log" | sed 's|.*/web/ios/App/||' | sort -u | head -40; } >> "$RES"
  java -version 2>&1 | head -1 >> "$RES"
  if [ -n "${LIST:-}" ]; then for t in $LIST; do files+=("test/$t.test.ts"); done
  else while read -r t; do files+=("$t"); done < <(cd "$APP/worker" && grep -lE "swiftc|xcrun" test/*.test.ts | grep -v fakeclock-72h); fi
  (cd "$APP/worker" && LC_ALL=C.UTF-8 NO_COLOR=1 npx vitest run --maxWorkers=1 --reporter=default --reporter=json --outputFile="$OUT/units.json" "${files[@]}") > "$OUT/units.log" 2>&1 || bad=1
  { echo "== units (${#files[@]} files)"; grep -E "FAIL|Tests |Test Files|AssertionError|Error:" "$OUT/units.log" | sort -u | head -40; } >> "$RES"
  (cd "$APP/worker" && FAKECLOCK_72H=1 FAKECLOCK_OUT="$OUT/clock-run1.json" LC_ALL=C.UTF-8 NO_COLOR=1 npx vitest run --maxWorkers=1 test/fakeclock-72h-140.test.ts) > "$OUT/clock-run1.log" 2>&1 & r=$!
  (cd "$APP/worker" && FAKECLOCK_72H=1 FAKECLOCK_SET=occasions FAKECLOCK_OUT="$OUT/clock-occasions.json" LC_ALL=C.UTF-8 NO_COLOR=1 npx vitest run --maxWorkers=1 test/fakeclock-72h-140.test.ts) > "$OUT/clock-occasions.log" 2>&1 || bad=1
  wait $r || bad=1
  for t in run1 occasions; do { echo "== the fake clock, $t"; grep -E "FAIL|Tests |Test Files|AssertionError|Error:" "$OUT/clock-$t.log" | sort -u | head -30; } >> "$RES"; done
  return $bad
}

# The samples are the file the app writes, made here by the app's own code from our own server (v11); nothing of it is uploaded but pictures.
widgets() {
  local here w src sdk langs=${LIST:-ar en ml} only= d; here=$(cd "$(dirname "$0")" && pwd)
  case "$langs" in *:*) only=$(echo ${langs#*:}); langs=$(echo ${langs%%:*}) ;; esac
  { date; git -C "$APP" log --oneline -1; xcodebuild -version | tr '\n' ' '; uname -m; } > "$RES"
  { (cd "$APP/worker" && npm ci) && (cd "$APP/web" && npm ci); } > "$OUT/npm.log" 2>&1 || { echo "npm ci failed" >> "$RES"; tail -20 "$OUT/npm.log"; return 1; }
  cp "$here/widgets/season-samples.test.ts" "$APP/worker/test/zz-season-samples.test.ts"
  (cd "$APP/worker" && SEASON_SAMPLES="$WORK/samples" SEASON_LANGS="$langs" NO_COLOR=1 npx vitest run --maxWorkers=1 test/zz-season-samples.test.ts) > "$OUT/samples.log" 2>&1 || { echo "no samples" >> "$RES"; tail -30 "$OUT/samples.log" >> "$RES"; return 1; }
  grep -E '^(ar|en|[a-z]{2}) season' "$OUT/samples.log" >> "$RES"
  w=$APP/web/ios/App/MuslimWidgets; src=$WORK/season-src; mkdir -p "$src/main"
  cp "$w"/*.swift "$src/"; for f in FastingCountdown TasbihSession PrayerCountdown OpenPageIntent PrayerPlan SkyArt; do cp "$APP/web/ios/App/Shared/$f.swift" "$src/"; done
  sed -i '' 's/^@main$//' "$src/Widgets.swift"; cp "$here/widgets/SeasonRender.swift" "$src/main/main.swift"
  sdk=$(xcrun --sdk iphonesimulator --show-sdk-path)
  xcrun --sdk iphonesimulator swiftc -O -target "$(uname -m)-apple-ios17.0-simulator" -sdk "$sdk" -D MAWAQIF_REVIEWED -o "$WORK/season-render" "$src"/*.swift "$src/main/main.swift" > "$OUT/swiftc.log" 2>&1
  [ -x "$WORK/season-render" ] || { echo "the renderer was not built" >> "$RES"; grep error: "$OUT/swiftc.log" | sort -u | head -20 >> "$RES"; return 1; }
  UDID=$(sim create widgets "com.apple.CoreSimulator.SimDeviceType.${DEVICE:-iPhone-17-Pro-Max}" "com.apple.CoreSimulator.SimRuntime.${RUNTIME:-iOS-26-2}") || return 1
  sim boot "$UDID"; sim bootstatus "$UDID" -b > /dev/null
  within 3600 xcrun simctl spawn "$UDID" "$WORK/season-render" "$w" "$WORK/samples" "$OUT/widgets" "${langs// /,}" "${only// /,}" > "$OUT/render.log" 2>&1; local r=$?
  tail -80 "$OUT/render.log" >> "$RES"; ls "$OUT/widgets" | wc -l >> "$RES"
  # how far the ornament stands from the words, and how large, each measured alone against the same widget drawn without it (the coordinator's
  # check of 27 Dec 2026, 21:25, and its limits); then the pictures made light for the way out, the two that serve the measure alone left out
  if grep -q "'bare'" "$APP/web/scripts/season-gap.py" 2> /dev/null; then
    { python3 -m venv "$WORK/py" && "$WORK/py/bin/pip" install --quiet --only-binary=:all: 'numpy>=2,<3' 'pillow>=11,<13' 'scipy>=1.13,<2'; } > "$OUT/pip.log" 2>&1 || { echo "no numpy, pillow or scipy" >> "$RES"; tail -5 "$OUT/pip.log" >> "$RES"; return 1; }
    for d in promax se; do
      "$WORK/py/bin/python" "$APP/web/scripts/season-gap.py" "$OUT/widgets" --device $d --langs "$langs" --only "$only" --json "$OUT/gap-$d.json" > "$OUT/gap-$d.txt" 2>&1 || r=1
      sed -n '/^==/,$p' "$OUT/gap-$d.txt" | head -200 >> "$RES"; grep -q '^== ' "$OUT/gap-$d.txt" || { echo "the measure of $d did not end" >> "$RES"; tail -5 "$OUT/gap-$d.txt" >> "$RES"; r=1; }
    done
    "$WORK/py/bin/python" - "$OUT/widgets" <<'P' >> "$RES" 2>&1
import pathlib, sys
from PIL import Image
n = 0
for f in pathlib.Path(sys.argv[1]).glob('*.png'):
    if not f.stem.endswith(('-bare', '-words')):
        Image.open(f).save(f.with_suffix('.webp'), quality=88, method=4); n += 1
    f.unlink()
print(n, 'pictures made light')
P
  fi
  return $r
}

# The app's debug build and its own demo hooks (web/scripts/watch-premium-shots.sh); the season is laid over the demo file, all day.
watch() {
  local app=$WORK/watch-build bid=com.alkhammashtalal.imuslim.watchkitapp lang kind sys dev mm type o k scr n=0 bad=0
  { date; git -C "$APP" log --oneline -1; xcodebuild -version | tr '\n' ' '; uname -m; } > "$RES"
  { (cd "$APP/worker" && npm ci) && (cd "$APP/web" && npm ci); } > "$OUT/npm.log" 2>&1 || { echo "npm ci failed" >> "$RES"; return 1; }
  xcodebuild -project "$APP/web/ios/App/App.xcodeproj" -target MuslimWatch -configuration Debug -sdk watchsimulator SYMROOT="$app" OBJROOT="$app/obj" \
    CODE_SIGN_IDENTITY=- CODE_SIGN_STYLE=Manual DEVELOPMENT_TEAM= build > "$OUT/watch-build.log" 2>&1 || { echo "watch build failed" >> "$RES"; grep -E "error:" "$OUT/watch-build.log" | sort -u | head -20 >> "$RES"; return 1; }
  mkdir -p "$WORK/demo" "$OUT/watch"
  for lang in ${LIST:-ar en ml}; do
    (cd "$APP/worker" && WATCH_DEMO_SERVER=https://i-muslim-v11.alkhammashtalal.workers.dev ./node_modules/.bin/vite-node ../web/scripts/watch-demo-widgets.ts -- "$lang" "$WORK/demo/$lang.json") >> "$OUT/demo.log" 2>&1 || { echo "no demo file for $lang" >> "$RES"; tail -5 "$OUT/demo.log" >> "$RES"; return 1; }
    node -e '
      const fs=require("fs"),[f]=process.argv.slice(1),d=JSON.parse(fs.readFileSync(f)),now=Date.now(),day=d.days.find(x=>x.start<=now&&now<x.end)
      for (const kind of ["none","ramadan","eidFitr"]) fs.writeFileSync(f.replace(".json","-"+kind+".json"),JSON.stringify({...d,season:kind==="none"?undefined:[{kind,from:day.start-864e5,to:day.end+864e5}]}))
      const t=Object.fromEntries(day.times.map(x=>[x.key,x.at]))
      fs.writeFileSync(f.replace(".json",".moments"),[["night",t.fajr-3.9*36e5],["duha",t.dhuhr-2.26*36e5],["noon",t.dhuhr+24e5],["soon",t.asr-522e3]].map(([k,v])=>k+" "+Math.round(v)).join("\n")+"\n")' "$WORK/demo/$lang.json" || return 1
  done
  for dev in 41:Apple-Watch-Series-9-41mm 49:Apple-Watch-Ultra-3-49mm; do
    mm=${dev%%:*}; type=${dev#*:}
    UDID=$(sim create "watch $mm" "com.apple.CoreSimulator.SimDeviceType.$type" "com.apple.CoreSimulator.SimRuntime.${RUNTIME:-watchOS-26-2}") || { echo "no watch $type" >> "$RES"; sim list runtimes >> "$RES"; return 1; }
    for sys in ar en; do
      sim boot "$UDID"; sim bootstatus "$UDID" -b > /dev/null
      sim spawn "$UDID" defaults write "Apple Global Domain" AppleLanguages -array "$sys"
      sim spawn "$UDID" defaults write "Apple Global Domain" AppleLocale -string "$([ $sys = ar ] && echo ar_SA || echo en_US)"
      sim shutdown "$UDID"; sim boot "$UDID"; sim bootstatus "$UDID" -b > /dev/null
      sim status_bar "$UDID" override --time 9:41 > /dev/null 2>&1
      sim install "$UDID" "$app/Debug-watchsimulator/MuslimWatch.app" || { echo "install failed on $mm" >> "$RES"; return 1; }
      for lang in ${LIST:-ar en ml}; do
        for kind in ramadan eidFitr none; do
          while read -r k at; do
            for scr in sun shamsa; do
              # the shamsa's screen, and the plain one, once each
              [ $scr = shamsa ] && [ $k != noon ] && continue
              [ $kind = none ] && [ $k != noon ] && continue
              o=$mm-sys_$sys-app_$lang-$scr-$k-$kind
              sim terminate "$UDID" $bid > /dev/null 2>&1
              SIMCTL_CHILD_MUSLIM_WATCH_DEMO=$WORK/demo/$lang-$kind.json SIMCTL_CHILD_MUSLIM_WATCH_NOW=$at SIMCTL_CHILD_MUSLIM_WATCH_SCREEN=$scr sim launch "$UDID" $bid > /dev/null || { echo "no launch: $o" >> "$RES"; bad=1; continue; }
              sleep 4
              sim io "$UDID" screenshot "$OUT/watch/$o.png" > /dev/null 2>&1 && n=$((n + 1)) || { echo "no picture: $o" >> "$RES"; bad=1; }
            done
          done < "$WORK/demo/$lang.moments"
        done
      done
      sim shutdown "$UDID"
    done
    echo "$mm mm done, $n pictures so far" >> "$RES"
  done
  UDID=
  return $bad
}

case "${1:-}" in build | kb | shots | journey | icon | homes | ramadan | spotlight | mushaf | burst | iconwhy | looks | swift | widgets | watch) ;; *) echo "cloud.sh build | kb | shots | journey | icon | homes | ramadan | spotlight | mushaf | burst | iconwhy | looks | swift | widgets | watch" >&2; exit 2 ;; esac
"$1"; r=$?
[ -n "$UDID" ] && sim shutdown "$UDID" > /dev/null 2>&1
[ "$1" = build ] || date >> "$RES"
cat "$RES"
exit $r
