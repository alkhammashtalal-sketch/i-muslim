#!/bin/bash
# The Android emulator's checks on GitHub's Linux machines (.github/workflows/android-emu.yml; QUEUE 24 Dec 2026 14:12:
# what does not need the project's one Mac runs in the cloud). One check a run, one Android version a job:
#   back    the back button, step by step (page.mjs)
#   exact   «منبّه السحور» on a phone that refuses «Alarms & reminders», the default of a new install from Android 14 on:
#           it must still ring by itself with the app closed and the screen locked, and be stopped and put off from its
#           notification; then with the notifications refused as well: nothing, and no crash
#   audio   the adhan, «منبّه السحور» and the recitation with the app closed and the screen locked, after a restart, and with
#           the exact-alarm grant withdrawn; on 17 again under the background audio hardening «enable» then «throw»
#           (developer.android.com/about/versions/17/changes/bg-audio)
#   restart the adhan and «منبّه السحور» after a restart of the phone alone (a part of audio), with what stood set
#   tap     a tap on the adhan's own notification, on a day of Ramadan and on an ordinary day: the page it opens; over a page
#           already open; and the app given back by the system after such a tap, opened by its icon: the welcome again
#   walk    every page of the app in LANGS (Arabic and English): it opens, has its words, throws nothing and is no wider than
#           the phone; its pictures; and where each piece of it stands. On 29 (Android 10, the oldest it serves, whose web
#           view is Chrome 74) and on a later one, then: node walk-cmp.mjs <walk-ar.json of 29> <walk-ar.json of 34>
#   journey «جديد: يعمل من أول فتح», the page every updated phone sees once: its buttons, the back button over it, both answers to
#           their ends with the phone's own requests, and that it does not come again (page.mjs)
#   bars    the page's place between the phone's bars, on a web view older than 140: it never moves, whatever changes them
#   typing  what is drawn while a person types, in pictures: a plain page, the home, and the home without one kind of style at a time
#   cure    the band of the home drawn twice over the keyboard (web views 124 to 134): as it is, and with two ways of drawing it anew
#   files   a backup saved and read again, and a question by voice, on the web view the phone has
#   film    the film Google Play asks for with the declaration of the foreground service of sound (fgs-media-playback.mp4)
#   place   «استعمل موقعي» with the approximate location alone: allowed, refused, updated from an app that held the precise one; and the
#           qibla's line near the Kaaba
#   closed  «يعمل والتطبيق مغلق», the row of the adhan's check and the card of the times page: the phone's own word, a device of Honor,
#           and the app restricted by Android
#   icon    the launcher's icon in Ramadan and back, on the phone's own home screen: the icon, the alarms, a widget, a pinned dhikr, a
#           shortcut dragged from the icon's menu and an alert from before the change; what is no leaving of the app; on a new install, and
#           on an app updated from one whose entry was MainActivity, the launcher running and not
#   numbers every ayah's number from 1 to 286 as this web view draws it, in every look, read against this machine's own drawing
#   tile    the home, whose pieces web views 124 to 134 show in the wrong place: as it is, and without one kind of thing at a time
#   field   the question's field on the home, pressed eight times: over the keyboard or under it, and all that moves, frame by frame
#   cloud.sh build | cloud.sh <check>. APP: the checkout under test. OUT: what is uploaded. API: 29, 34, 35, 36, 37.0.
# THE DATA: data/ is not in git (CLAUDE.md §7), so the app is built without the offline copy. No secret, no key of ours (a
# debug build). A run starts from an empty machine, so nothing is ever deleted here.
set -uo pipefail
ID=com.alkhammashtalal.imuslim
OUT=${OUT:?where the results go}; mkdir -p "$OUT"; RES=$OUT/result.txt
HERE=$(cd "$(dirname "$0")" && pwd)
SDK=${ANDROID_HOME:?}; ADB=$SDK/platform-tools/adb; export ANDROID_SERIAL=emulator-5580 ANDROID_AVD_HOME=$HOME/avd OUT
EPID=; WPID=; BAD=0
# THE EMULATOR'S OWN CRASH (25 Dec 2026): with «-gpu swiftshader_indirect» the emulator program ended («Segmentation
# fault») within a minute of the app being opened on Android 14, 15 and 16, eight jobs of eight, and never on 17, whose
# image draws through ANGLE; `adb logcat` then waits for ever for a phone that is gone, and a job sat to its limit of four
# hours with nothing checked. So on 14 to 16 the drawing goes through ANGLE on the machine's side («swangle»); a round
# whose phone ends begins again with the next of these; and every word to the phone has an end of its own.
# On 14 all three of the machine's modes end on a sura's page (a RenderThread of the emulator, 25 Dec 2026): there the
# phone draws inside itself first («guest»), so nothing of its drawing runs in the emulator program.
# 27 December: with «guest» too, nine rounds of nine on 14, and on the sura's page each time. So there the web view paints its
# tiles by the processor («…-cpu»: its own flags, which a test image reads from a file), and only their putting together
# goes through the machine: it says that the page works on 14, not how a phone's own graphics draw it.
#   GPUS: the drawing modes to try, in order (emulator -help-gpu). GPU: the one of this round (set below, not by hand)
A=${API:-0}; if [ "${A%%.*}" -ge 37 ]; then GPUS=${GPUS:-swiftshader_indirect swangle lavapipe}; elif [ "${A%%.*}" = 34 ]; then GPUS=${GPUS:-swangle-cpu guest-cpu lavapipe}; else GPUS=${GPUS:-swangle lavapipe swiftshader}; fi
adb_() { timeout "${T:-60}" "$ADB" "$@"; }
sh_() { adb_ shell "$@"; }
living() { case "$(ps -o stat= -p "$EPID" 2>/dev/null)" in '' | Z*) return 1 ;; esac; }
now() { sh_ date +%s | tr -d '\r'; }
log() { echo "[phone $(sh_ date +%H:%M:%S 2>/dev/null | tr -d '\r')] $*" | tee -a "$RES"; }
# verdict <0|1> <what>
verdict() { [ "$1" = 0 ] && log "PASS $2" || { BAD=1; log "FAIL $2"; }; }

build() {
  : "${APP:?the checkout under test}"
  export VITE_SKY_TEST=1 RELEASE_FLAGS=${RELEASE_FLAGS:-store} MUSLIM_NATIVE_PLATFORM=android JAVA_HOME=${JAVA_HOME_21_X64:-${JAVA_HOME:-}}
  { date; git -C "$APP" log --oneline -1; echo "flags: $RELEASE_FLAGS"; } > "$RES"
  { (cd "$APP/worker" && npm ci) && (cd "$APP/web" && npm ci); } > "$OUT/npm.log" 2>&1 || { echo "npm ci failed" >> "$RES"; tail -20 "$OUT/npm.log"; return 1; }
  # npm run build:native:android without the steps that read data/ (they skip here) and without the offline copy
  (cd "$APP/web" && npx tsc -b && npx vite build --mode native && npx cap sync android) > "$OUT/web.log" 2>&1 || { echo "web build failed" >> "$RES"; tail -40 "$OUT/web.log"; return 1; }
  mkdir -p "$OUT/apk"
  if [ "${CHECK:-}" = place ]; then # the app a phone is updated from: this one, with the precise location in its manifest as 1.3.4 had it
    sed -i 's/\(ACCESS_FINE_LOCATION"\) tools:node="remove"/\1/' "$APP/web/android/app/src/main/AndroidManifest.xml"
    bash "$APP/web/scripts/android-build.sh" debug > "$OUT/gradle-old.log" 2>&1 && cp "$APP/web/android/app/build/outputs/apk/debug/app-debug.apk" "$OUT/apk/app-old.apk"
    git -C "$APP" checkout -- web/android/app/src/main/AndroidManifest.xml
  fi
  if [ "${CHECK:-}" = icon ]; then # the same app with its entry as every version to 1.3.4 had it: MainActivity itself, no aliases, and shortcuts that name none
    python3 -I - "$APP/web/android/app/src/main" <<'P'
import pathlib,re,sys
for p in pathlib.Path(sys.argv[1],'java').rglob('*.java'):
    if p.name=='AppActivity.java': continue
    s=p.read_text(encoding='utf-8'); t=re.sub(r'\n *\.setActivity\(AppIconPlugin\.entry\(ctx\)\)','',re.sub(r'\bAppActivity\b','MainActivity',s))
    if t!=s: p.write_text(t,encoding='utf-8')
p=sys.argv[1]+'/AndroidManifest.xml'; s=open(p,encoding='utf-8').read()
s,n=re.subn(r'\s*<activity-alias\b.*?</activity-alias>','',s,flags=re.S)
s,m=re.subn(r'category\.INFO"','category.LAUNCHER"',s,count=1)
assert n==3 and m==1,(n,m)
s=s.replace('".AppActivity"','".MainActivity"')
open(p,'w',encoding='utf-8').write(s)
P
    bash "$APP/web/scripts/android-build.sh" debug > "$OUT/gradle-old.log" 2>&1 && cp "$APP/web/android/app/build/outputs/apk/debug/app-debug.apk" "$OUT/apk/app-old.apk" ||
      { echo "the older app did not build" >> "$RES"; grep -E 'error:|FAILURE|What went wrong' -A4 "$OUT/gradle-old.log" | head -60; return 1; }
    git -C "$APP" checkout -- web/android/app/src/main
  fi
  bash "$APP/web/scripts/android-build.sh" debug > "$OUT/gradle.log" 2>&1 || { echo "android build failed" >> "$RES"; grep -E 'error:|FAILURE|What went wrong' -A4 "$OUT/gradle.log" | head -60; return 1; }
  mkdir -p "$OUT/apk" && cp "$APP/web/android/app/build/outputs/apk/debug/app-debug.apk" "$OUT/apk/app.apk"
  git -C "$APP" status --short >> "$RES"; echo "built" >> "$RES"
}

phone() { # the emulator of $API, booted, in Riyadh's time
  local img="system-images;android-$API;google_apis;x86_64" m=$SDK/cmdline-tools/latest/bin i
  mkdir -p "$ANDROID_AVD_HOME"
  yes 2>/dev/null | "$m/sdkmanager" --licenses > /dev/null 2>&1
  "$m/sdkmanager" --install platform-tools emulator "$img" > "$OUT/sdk.log" 2>&1 || { echo "no image $img" >> "$RES"; tail -5 "$OUT/sdk.log"; return 1; }
  echo no | "$m/avdmanager" create avd -n "check-$GPU" -k "$img" -d pixel_6 --force > "$OUT/avd.log" 2>&1 || { echo "no avd" >> "$RES"; tail -5 "$OUT/avd.log"; return 1; }
  printf 'hw.ramSize=4096\ndisk.dataPartition.size=4G\nhw.keyboard=no\n' >> "$ANDROID_AVD_HOME/check-$GPU.avd/config.ini"
  "$SDK/emulator/emulator" -version 2>/dev/null | head -1 >> "$RES"; ulimit -c 0
  "$SDK/emulator/emulator" -avd "check-$GPU" -port 5580 -no-window -no-audio -no-snapshot -no-boot-anim -gpu "${GPU%-cpu}" > "$OUT/emulator-$GPU.log" 2>&1 &
  EPID=$!
  # the round ends with the phone: nothing after that moment says anything about the app
  ( while living; do sleep 3; done; kill -TERM $$ ) & WPID=$!
  timeout 300 "$ADB" wait-for-device || { echo "the emulator did not come up" >> "$RES"; tail -20 "$OUT/emulator-$GPU.log"; return 1; }
  up || return 1
  case "$GPU" in *-cpu) sh_ "echo '_ --disable-gpu-rasterization --disable-accelerated-2d-canvas' > /data/local/tmp/webview-command-line; chmod 644 /data/local/tmp/webview-command-line"; echo "the web view paints by the processor: $(sh_ cat /data/local/tmp/webview-command-line | tr -d '\r')" >> "$RES" ;; esac
  sh_ settings put global auto_time_zone 0; sh_ setprop persist.sys.timezone Asia/Riyadh
  sh_ settings put global window_animation_scale 0; sh_ settings put global transition_animation_scale 0
  log "Android $(sh_ getprop ro.build.version.release | tr -d '\r') (API $(sh_ getprop ro.build.version.sdk | tr -d '\r')) up"
}
up() { # booted and root
  local i
  for i in $(seq 1 150); do [ "$(sh_ getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ] && break; sleep 3; done
  [ "$(sh_ getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ] || { echo "not booted" >> "$RES"; return 1; }
  sleep 10; adb_ root > /dev/null; sleep 4; timeout 120 "$ADB" wait-for-device
}
inst() { # installed with the permissions asked for at run time, opened once, and the phone still there after it
  adb_ uninstall "$ID" > /dev/null 2>&1; T=300 adb_ install -r -g "$1" | tail -1 >> "$RES"
  sh_ am start -W -n "$ID/.MainActivity" > /dev/null; sleep 45; pic first-open; sh_ input keyevent HOME; sleep 15
  [ -n "$(now)" ] || { echo "the phone no longer answers after the app was opened" >> "$RES"; return 1; }
}
ready() { phone && inst "$APK" && return; kill "$WPID" 2>/dev/null; kill -9 "$EPID" 2>/dev/null; exit 99; } # another mode, then
# the app as swiped away: its process gone, its alarms kept (a forced stop would drop them)
gone() { sh_ kill -9 "\$(pidof $ID)" 2> /dev/null; sleep 1; }
asleep() { sh_ input keyevent HOME; sleep 2; sh_ input keyevent KEYCODE_SLEEP; sleep 1; }
awake() { sh_ input keyevent KEYCODE_WAKEUP; sleep 1; sh_ wm dismiss-keyguard; sleep 2; }
pic() { adb_ exec-out screencap -p > "$OUT/$1.png"; }
crashes() { local n; n=$(sh_ logcat -d -b crash | grep -c "$ID"); verdict "$([ "$n" = 0 ] && echo 0 || echo 1)" "no crash of the app in the log ($n lines)"; }

# ---- «منبّه السحور» without the grant
# standing now: the system's list of records (its archive below keeps those already gone)
note() { sh_ dumpsys notification --noredact | grep -cE 'NotificationRecord\(.*channel=suhoor-note-'; }
# ringing in the foreground: a start the system refused leaves the service's name in the list (seen on 17: 3 lines, nothing
# running), which had the later rounds «ring» minutes before their time
service() { sh_ dumpsys activity services "$ID" | grep -A40 'SuhoorService' | grep -c 'isForeground=true'; }
# the players the system has started now: usage and state, whoever holds them (a notification's sound is the system's)
# (a player's line begins «AudioPlaybackConfiguration» on Android 11 and later, «ID:47 -- type:…» on Android 10, whose sounding alarms
# were written as silent on 27 Dec 2026)
PLAYER='(AudioPlaybackConfiguration|ID:[0-9]+ -- type:)'
players() { sh_ dumpsys audio | grep -E "$PLAYER.*state:started" | grep -oE 'usage=[A-Z_]+' | sort -u | tr '\n' ' '; }
# rings <seconds ahead> <seconds to wait after it>: sets LATE (s after its time), or fails; LEFT: Fajr so many minutes after
rings() {
  local at t
  sh_ am start -n "$ID/.suhoor.SuhoorProbeActivity" -e in "$1" ${LEFT:+-e left "$LEFT"} > /dev/null; at=$(($(now) + $1)); sleep 4
  sh_ dumpsys alarm | grep -B3 -A12 "suhoor.ALARM" | grep -E 'suhoor|window=|whenElapsed|type=' | head -12 >> "$OUT/alarms.txt"
  gone; asleep
  [ "${2:-}" ] && [ "${DOZE:-}" ] && { sh_ dumpsys battery unplug > /dev/null; sh_ dumpsys deviceidle force-idle | tail -1 >> "$RES"; }
  while t=$(now); [ "$t" -lt $((at + $2)) ]; do
    if [ "$(note)" != 0 ] || [ "$(service)" != 0 ]; then LATE=$((t - at)); [ "$LATE" -ge -5 ]; return; fi
    sleep 5
  done
  return 1
}
exact() {
  local r c
  ready
  sh_ appops set "$ID" SCHEDULE_EXACT_ALARM deny; sleep 2
  log "exact alarms: $(sh_ appops get "$ID" SCHEDULE_EXACT_ALARM | tr -d '\r' | tail -1); bucket $(sh_ am get-standby-bucket "$ID" | tr -d '\r')"
  adb_ logcat -c
  rings 420 3900; r=$?
  verdict $r "rings by itself, the app closed, the screen locked (${LATE:-never} s after its time)"
  if [ $r = 0 ]; then
    sleep 4; c=$(players); log "sounds: ${c:-none}; service $(service), notification $(note)"
    verdict "$(echo "$c" | grep -q USAGE_ALARM && echo 0 || echo 1)" "with the alarm's own sound"
    awake; sh_ cmd statusbar expand-notifications; sleep 3; pic exact-shade
    sh_ uiautomator dump /sdcard/u.xml > /dev/null 2>&1; adb_ pull /sdcard/u.xml "$OUT/shade.xml" > /dev/null 2>&1
    verdict "$(grep -q 'غفوة' "$OUT/shade.xml" && grep -q 'إيقاف' "$OUT/shade.xml" && echo 0 || echo 1)" "«غفوة» and «إيقاف» on it"
    press 'غفوة'; sleep 4; c=$(players)
    verdict "$([ "$(note)" = 0 ] && ! echo "$c" | grep -q USAGE_ALARM && echo 0 || echo 1)" "«غفوة» silences it at once (${c:-no sound})"
    asleep; local from; from=$(now); r=1
    while [ $(($(now) - from)) -lt 4200 ]; do [ "$(note)" != 0 ] && { r=0; break; }; sleep 10; done
    verdict $r "and it rings again ($(($(now) - from)) s later)"
    if [ $r = 0 ]; then awake; sh_ cmd statusbar expand-notifications; sleep 3; pic exact-again; press 'إيقاف'; sleep 4
      verdict "$([ "$(note)" = 0 ] && ! players | grep -q USAGE_ALARM && echo 0 || echo 1)" "«إيقاف» ends it"; fi
  fi
  # the least choice, a quarter of an hour before Fajr: «غفوة» still rings, a minute before Fajr at the latest (900 s after
  # the alarm's time), however long the system holds it back (SuhoorRules.snoozeAt)
  log "== a quarter of an hour before Fajr"
  sh_ cmd statusbar collapse; LEFT=15; LATE=; rings 180 700; r=$?; LEFT=
  verdict $r "rings (${LATE:-never} s after its time)"
  if [ $r = 0 ]; then
    local at; at=$(($(now) - LATE)); awake; sh_ cmd statusbar expand-notifications; sleep 3
    press 'غفوة' || BAD=1; sleep 4; asleep; r=1
    while [ $(($(now) - at)) -lt 1000 ]; do [ "$(note)" != 0 ] && { r=0; break; }; sleep 5; done
    c=$(($(now) - at)); verdict "$([ $r = 0 ] && [ $c -le 850 ] && echo 0 || echo 1)" "«غفوة» there rings again $([ $r = 0 ] && echo "$c s" || echo "never, $c s") after the alarm's time (Fajr at 900)"
    [ $r = 0 ] && { awake; sh_ cmd statusbar expand-notifications; sleep 3; pic exact-near-fajr; press 'إيقاف'; sleep 4; }
  fi
  if [ "${DOZE_TOO:-1}" = 1 ]; then
    log "== the phone deep asleep (doze)"
    DOZE=1; LATE=; sh_ cmd statusbar collapse; rings 420 3900; r=$?; DOZE=
    verdict $r "rings in deep sleep (${LATE:-never} s after its time)"
    sh_ dumpsys deviceidle unforce > /dev/null; sh_ dumpsys battery reset > /dev/null; awake; gone; sh_ am start -n "$ID/.MainActivity" > /dev/null; sleep 6
  fi
  log "== the notifications refused as well"
  sh_ pm revoke "$ID" android.permission.POST_NOTIFICATIONS; sleep 2
  LATE=; rings 180 900; r=$?
  log "with neither: $([ $r = 0 ] && echo "shown after $LATE s" || echo "nothing, as the page says")"
  crashes
}
press() { # the button of that word on the screen
  sh_ uiautomator dump /sdcard/u.xml > /dev/null 2>&1; adb_ pull /sdcard/u.xml "$OUT/u.xml" > /dev/null 2>&1
  local xy; xy=$(python3 -I - "$OUT/u.xml" "$1" <<'Y'
import re,sys
for m in re.finditer(r'<node [^>]*>',open(sys.argv[1],encoding='utf-8',errors='ignore').read()):
    n=m.group(0); t=(re.search(r' text="([^"]*)"',n) or [0,''])[1]+'|'+(re.search(r'content-desc="([^"]*)"',n) or [0,''])[1]; b=re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',n)
    if b and re.search(sys.argv[2],t) and int(b[4])>int(b[2]): print((int(b[1])+int(b[3]))//2,(int(b[2])+int(b[4]))//2); break
Y
); [ -n "$xy" ] && { sh_ input tap $xy; log "pressed «$1» at $xy"; return 0; }; log "not on the screen: «$1»"; pic "missing-$(date +%s)"; return 1
}

# ---- the adhan, the suhoor and the recitation (final-review-1224 أ1)
# plan <id:note:seconds ahead[:prayer]> …: the adhan's kept list written with the app's process gone, then set as after a clock change
plan() {
  local n; n=$(now)
  python3 -I - "$n" "$@" > "$OUT/prefs.xml" <<'Y'
import sys,json
from xml.sax.saxutils import escape
now=int(sys.argv[1]); it=[]
for a in sys.argv[2:]:
    i,n,o,p=(a+':x').split(':')[:4]; note=n=='1'
    it.append(dict(id=int(i),at=(now+int(o))*1000,prayer=p,file='' if note else 'muslim-test-000000000000.wav',title='T'+i,body='b',ntitle='N'+i,chan='',note=note))
s=json.dumps(dict(items=it,stop='stop',volume=1.0,channel='adhan'))
print("<?xml version='1.0' encoding='utf-8' standalone='yes' ?>\n<map>\n<string name=\"saved\">"+escape(s,{'"':'&quot;'})+"</string>\n</map>")
Y
  local U; U=$(sh_ stat -c %u /data/data/$ID | tr -d '\r'); gone
  sh_ mkdir -p /data/data/$ID/files/sounds /data/data/$ID/shared_prefs
  adb_ push "$OUT/tone.wav" /data/data/$ID/files/sounds/muslim-test-000000000000.wav > /dev/null
  adb_ push "$OUT/prefs.xml" /data/data/$ID/shared_prefs/muslim.adhanAlarms.xml > /dev/null
  sh_ chown -R $U:$U /data/data/$ID/files /data/data/$ID/shared_prefs; sh_ restorecon -R /data/data/$ID > /dev/null 2>&1
  sh_ am broadcast -f 32 -n $ID/.adhan.AdhanReceiver -a android.intent.action.TIME_SET > /dev/null; sleep 3
}
# heard <round> <usage>: the app's own players by the system's list; muted ones do not count
heard() {
  sh_ dumpsys audio > "$OUT/audio-$1.txt"; local u; u=$(sh_ stat -c %u /data/data/$ID | tr -d '\r')
  local l; l=$(grep -E "$PLAYER.*u/pid:$u/.*state:started" "$OUT/audio-$1.txt")
  log "$1: $(echo "$l" | grep -oE 'usage=[A-Z_]+|mutedState:[^ ]+' | sort -u | tr '\n' ' ')| $(sh_ dumpsys activity services $ID | grep -oE '(Adhan|Suhoor|Recitation)Service|isForeground=true' | sort -u | tr '\n' ' ')| $(sh_ dumpsys power | grep -oE 'mWakefulness=[A-Za-z]+' | head -1)"
  verdict "$(echo "$l" | grep -E "usage=$2" | grep -vqE 'mutedState:[^ ]*(appOps|clientVolume|streamVolume|hardening|portVolume)' && echo 0 || echo 1)" "$1 heard ($2)"
}
hard() { [ "${API%%.*}" -ge 37 ] || return 0; sh_ logcat -d | grep -i 'AudioHardening' > "$OUT/hardening-$1.txt"; local n; n=$(grep -c . "$OUT/hardening-$1.txt"); [ "$n" = 0 ] || { log "AudioHardening after $1: $n lines, $(grep -oE 'level: *[a-z]+' "$OUT/hardening-$1.txt" | sort | uniq -c | tr '\n' ' ')"; head -3 "$OUT/hardening-$1.txt" | cut -c1-240 >> "$RES"; }; verdict "$(grep -q 'level: *partial' "$OUT/hardening-$1.txt" && echo 1 || echo 0)" "$1: nothing held by the hardening"; }
quiet_() { gone; sleep 2; }
# The adhan and the suhoor alarm after a restart, the app not opened. The system tells an app of the restart
# (BOOT_COMPLETED) when it gets to it, on a slow machine minutes after the boot, and a prayer whose time passed before that
# word is dropped by design (AdhanAlarmPlugin.arm: never rung late). So the adhan is set well ahead, and when the word came
# and what stood set before and after it are written: a silent adhan then says why.
# Only what stands set: the system's list names each pending alarm («RTC_WAKEUP #n: Alarm{…}») and, under it, its tag; the
# same tags come again further down, in its history of those that rang or were taken away.
setnow() { awk -v id="$ID" '/^ *[A-Z_]+ #[0-9]+: Alarm/ { a = index($0, id); next } a && /tag=/ { if (match($0, /(adhan|suhoor)\.[A-Z_]+/)) print substr($0, RSTART, RLENGTH); a = 0 }' "$OUT/$1" | sort | uniq -c | tr -s ' \n' ' '; }
# 10 active, 20 working set, 30 frequent, 40 rare, 45 restricted, 50 never used
bucket() { sh_ am get-standby-bucket $ID 2> /dev/null | tr -d '\r' | tail -1; }
sounding() { # sounding <seconds>: waits that long at the most for a player of the app, and says how long it took
  local f u; f=$(now); u=$(sh_ stat -c %u /data/data/$ID | tr -d '\r')
  while [ $(($(now) - f)) -lt "$1" ]; do sh_ dumpsys audio | grep -qE "$PLAYER.*u/pid:$u/.*state:started" && { log "sounding after $(($(now) - f)) s"; return; }; sleep 2; done
  log "nothing sounding in $1 s"
}
restarted() {
  local n b a s old id end
  log "== after a restart of the phone, the app not opened"
  sh_ setprop persist.logd.size 16M
  # The suhoor first, then the app ended, and the adhan last: the probe closes onto the app's own page, which sets its plan
  # again and drops an adhan it does not know. On 25 Dec 2026 (Android 14, 15 and 16) the check's adhan was gone in that way
  # before the restart began, and the silence after it was written as the app's failure.
  s=$(($(now) + 760)); sh_ am start -n $ID/.suhoor.SuhoorProbeActivity -e in 760 > /dev/null; sleep 6; gone
  a=$(($(now) + 600)); plan 41:0:600; n=$(now)
  sh_ dumpsys alarm > "$OUT/alarm-before.txt"; b=$(setnow alarm-before.txt); log "set before it: $b"
  case "$b" in *adhan.ALARM*suhoor.ALARM*) ;; *) log "FAIL the check's own alarms do not stand before the restart: it says nothing of the app"; BAD=1; return ;; esac
  # The grant given by a command is kept in memory and written to the disk some time after: written now, so the restart does
  # not take it back (Android 14 that night: the suhoor's alarm came back inexact, its window 8 min 34 s)
  sh_ cmd appops write-settings > /dev/null 2>&1; sleep 2
  log "the app's standby bucket: $(bucket)"
  # A person's restart, which tells the system's services first (svc power reboot). «adb reboot» cuts them off, and Android 10, which had
  # not yet written that the app had been used, took it back as an app never used: such an app's exact alarms wait a day (quota 0 of
  # its bucket), and the adhan came 48 s late, only because the emulator had charged for ten minutes (27 Dec 2026).
  # (it goes down in its own time, and answers until it has: back is another boot than this one)
  old=$(sh_ cat /proc/sys/kernel/random/boot_id | tr -d '\r'); sh_ svc power reboot; end=$(($(date +%s) + 300))
  while id=$(timeout 10 "$ADB" shell cat /proc/sys/kernel/random/boot_id 2> /dev/null | tr -d '\r'); [ -z "$id" ] || [ "$id" = "$old" ]; do
    [ "$(date +%s)" -lt $end ] || { log "FAIL the phone did not restart in 300 s"; BAD=1; return; }; sleep 3
  done
  up; log "back after $(($(now) - n)) s, exact alarms: $(sh_ appops get $ID SCHEDULE_EXACT_ALARM | tr -d '\r' | tail -1)"
  while b=$(sh_ logcat -d -b events | grep am_proc_start | grep -m1 "$ID" | tr -d '\r'); [ -z "$b" ] && [ "$(now)" -lt $((a - 40)) ]; do sleep 5; done
  log "the app first woken: ${b:-not before $((a - n - 40)) s}"
  sleep 8; sh_ dumpsys alarm > "$OUT/alarm-after.txt"; log "set $(($(now) - n)) s after: $(setnow alarm-after.txt)"; log "the app's standby bucket: $(bucket)"
  while [ "$(now)" -lt $((a - 6)) ]; do sleep 2; done; sounding 45; heard restart-adhan 'USAGE_[A-Z_]+'
  sh_ logcat -d -b all > "$OUT/restart-log.txt"
  gone; while [ "$(now)" -lt $((s - 6)) ]; do sleep 2; done; sounding 45; heard restart-suhoor USAGE_ALARM; hard restart; quiet_
}
adhan() { log "== the adhan, the app closed, the screen locked ($1)"; adb_ logcat -c; plan 40:0:70; asleep; sleep 75; heard "adhan-$1" 'USAGE_[A-Z_]+'; hard "adhan-$1"; quiet_; }
suhoor() { log "== the suhoor alarm, the app closed, the screen locked ($1)"; adb_ logcat -c; sh_ am start -n $ID/.suhoor.SuhoorProbeActivity -e in 90 > /dev/null; sleep 4; gone; asleep; sleep 95; heard "suhoor-$1" USAGE_ALARM; awake; pic "suhoor-$1"; hard "suhoor-$1"; quiet_; }
recite() {
  log "== the recitation, home, then the screen locked ($1)"; adb_ logcat -c; awake
  node "$HERE/page.mjs" listen || { BAD=1; return; }
  sleep 14; heard "recite-$1-open" USAGE_MEDIA; asleep; sleep 45; heard "recite-$1-locked" USAGE_MEDIA; hard "recite-$1"; quiet_
}
audio() {
  tone; ready
  # the welcome behind it, as a user who has been through it (page.mjs seeds the same)
  node "$HERE/page.mjs" seed || true
  sh_ appops set $ID SCHEDULE_EXACT_ALARM allow; sleep 2
  adhan default; suhoor default; recite default
  restarted
  # (Android 12 and later: before it there is no such grant to withdraw, and the app sets no guard)
  if [ "${API%%.*}" -ge 31 ]; then
  log "== the exact-alarm grant withdrawn: the prayer's notification with its sound"
  adb_ logcat -b events -c; plan 42:1:90; sh_ appops set $ID SCHEDULE_EXACT_ALARM deny; sleep 170; adb_ logcat -d -b events > "$OUT/events.txt"
  verdict "$(grep -q 'notification_enqueue.*,42,adhan-guard,' "$OUT/events.txt" && echo 0 || echo 1)" "the prayer's notification comes ($(grep 'notification_alert:.*|42|adhan-guard|' "$OUT/events.txt" | tail -1 | cut -c1-160))"
  sh_ appops set $ID SCHEDULE_EXACT_ALARM allow
  fi
  if [ "${API%%.*}" -ge 37 ]; then for m in enable throw; do log "#### hardening $m: $(sh_ cmd audio set-enable-hardening $m 2>&1 | tr -d '\r')"; adhan $m; suhoor $m; recite $m; done; fi
  crashes
}

# the recitation alone, with the app put away and then the phone locked: a quarter of `audio`'s time
listen() { tone; ready; node "$HERE/page.mjs" seed || true; recite default; crashes; }

restart() {
  tone; ready
  sh_ appops set $ID SCHEDULE_EXACT_ALARM allow; sleep 2
  restarted; crashes
}

# A press on a notification as a person makes it: again when the shade is still the window in front and the notification is
# still on it. On 25 Dec 2026 the shade of Android 14 took none of a press made while it was settling (its log has no
# start at all, and the picture after it shows the shade as it was). What the app does with a press that is taken is not
# touched by this.
pressnote() {
  local i
  press "$1" || return 1
  for i in 2 3; do
    sleep 5; sh_ dumpsys window | grep -E 'mCurrentFocus' | grep -qE 'NotificationShade|StatusBar' || return 0
    log "the shade is still in front, press $i"; pic "press-$1-$i"
    # folded to one line, the title stands in the notification's head (beside «now» and the arrow that opens it): the words
    # under it are pressed next, as a person would
    press "$([ "$i" = 2 ] && echo '^b\|' || echo "$1")" || return 0
  done
}

# ---- a tap on the adhan's own notification (QUEUE 24 Dec 23:42 item 12)
tone() {
  python3 -I - "$OUT/tone.wav" <<'Y'
import math,struct,sys,wave
w=wave.open(sys.argv[1],'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(22050)
w.writeframes(b''.join(struct.pack('<h',int(9000*math.sin(2*math.pi*440*i/22050))) for i in range(22050*90))); w.close()
Y
}
# tapped <what> <the page wanted> <id:note:seconds:prayer> <seconds to wait> <the notification's title>
tapped() { # and, last, the part of the page that must be in view
  log "== $1"; plan "$3"; asleep; sleep "$4"; awake; sh_ cmd statusbar expand-notifications; sleep 4; pic "tap-shade-$(echo "$3" | tr -c '[:alnum:]\n' -)$(sh_ date +%m%d | tr -d '\r')"
  pressnote "$5" || { verdict 1 "$1: the notification is there"; return; }
  sleep 3; timeout 300 node "$HERE/page.mjs" at "$2" "$1" "${6:-}" || BAD=1; pic "tap-page-$(echo "$3" | tr -c '[:alnum:]\n' -)$(sh_ date +%m%d | tr -d '\r')"
  [ "${STAY:-}" ] || quiet_
}
# over <what> <id> <prayer> <the link the app stands open on> <a hash, or nothing> <the page wanted> [its part in view]: the
# alarm's own broadcast reaches the app as it stands (the kept plan is the app's to rewrite while it is open)
over() {
  log "== $1"; awake; timeout 300 node "$HERE/page.mjs" open "$4" "$5" || { BAD=1; return; }
  sh_ am broadcast -f 32 -n $ID/.adhan.AdhanReceiver -a $ID.adhan.ALARM --ei id "$2" --el at "$(now)000" --es file muslim-test-000000000000.wav --es title "T$2" --es body b --es ntitle "N$2" --es stop stop --es channel adhan --ef volume 0.2 --es prayer "$3" > /dev/null
  sleep 6; sh_ cmd statusbar expand-notifications; sleep 4; pic "tap-over-shade-$2"
  pressnote "T$2" || { verdict 1 "$1: the notification is there"; return; }
  sleep 3; timeout 300 node "$HERE/page.mjs" at "$6" "$1" "${7:-}" || BAD=1; pic "tap-over-page-$2"; quiet_
}
# The app opened by the notification, left, then ended by the system for its memory («am kill», which ends only what is in
# the background; the adhan's own service holds it there until its tone is over): the icon opens it as at every launch
givenback() {
  local i how=$1
  sh_ input keyevent HOME
  for i in $(seq 40); do sh_ dumpsys activity services $ID | grep -q AdhanService || break; sleep 5; done
  sleep 5; sh_ am kill $ID; sleep 4
  [ -z "$(sh_ pidof $ID | tr -d '\r')" ] || { verdict 1 "$how: ended by the system"; return; }
  if [ "$how" = icon ]; then sh_ am start -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -f 0x10200000 -n $ID/.MainActivity > /dev/null
  else sh_ input keyevent KEYCODE_APP_SWITCH; sleep 4; pic tap-recents; sh_ input tap 540 1100; fi
  sleep 5; timeout 300 node "$HERE/page.mjs" welcome "given back after the tap, opened from the $how" || BAD=1; pic "tap-given-back-$how"
}
tap() {
  tone; ready
  timeout 300 node "$HERE/page.mjs" seed || true
  sh_ settings put global auto_time 0; sh_ appops set $ID SCHEDULE_EXACT_ALARM allow; sleep 2
  sh_ date -u 021514002027.00 > /dev/null; sleep 3; log "the phone's day: $(sh_ date | tr -d '\r') (8 Ramadan 1448 on the calendar)"
  local iftar='/today/ramadan?part=iftar' part='[data-testid=ramadan-iftar]'
  tapped "Ramadan, the Maghrib's adhan" "$iftar" 50:0:60:maghrib 68 T50 "$part"
  tapped "Ramadan, the Isha's adhan" /today/times 51:0:60:isha 68 T51
  sh_ appops set $ID SCHEDULE_EXACT_ALARM deny; sleep 2
  tapped "Ramadan, the grant withdrawn: the Maghrib's own notification" "$iftar" 52:1:60:maghrib 170 N52 "$part"
  sh_ appops set $ID SCHEDULE_EXACT_ALARM allow; sleep 2
  over "the Maghrib's adhan over the evening adhkar" 54 maghrib 'imuslim://today/adhkar?part=evening' '' "$iftar" "$part"
  over "the Isha's adhan over «عن التطبيق»" 55 isha imuslim://quran about /today/times
  STAY=1 tapped "Ramadan, the Maghrib's adhan, then the app left" "$iftar" 56:0:60:maghrib 68 T56 "$part"
  givenback icon; givenback recents; quiet_
  sh_ date -u 030914002027.00 > /dev/null; sleep 3; log "the phone's day: $(sh_ date | tr -d '\r') (the day after the 29th of Ramadan)"
  tapped "the day that may be the Eid, the Maghrib's adhan" /today/times 53:0:60:maghrib 68 T53
  crashes
}

back() {
  ready
  timeout 3000 node "$HERE/page.mjs" back || { [ $? = 124 ] && log "FAIL the back round: not done in 50 minutes, stopped after the line above"; BAD=1; }
}

journey() {
  ready
  log "the web view: $(sh_ dumpsys webviewupdate | grep 'Current WebView' | tail -1 | tr -d '\r')"
  timeout 1800 node "$HERE/page.mjs" journey || { [ $? = 124 ] && log "FAIL the page of the first opening: not done in 30 minutes"; BAD=1; }
  crashes
}

bars() {
  ready
  log "the web view: $(sh_ dumpsys webviewupdate | grep -m1 'Current WebView' | tr -d '\r')"
  timeout 6000 node "$HERE/page.mjs" bars || { [ $? = 124 ] && log "FAIL the bars: not done in 100 minutes"; BAD=1; }
  crashes
}

typing() {
  ready
  log "the web view: $(sh_ dumpsys webviewupdate | grep 'Current WebView' | tail -1 | tr -d '\r')"
  timeout 2400 node "$HERE/page.mjs" typing ${1:-} || { [ $? = 124 ] && log "FAIL typing: not done in 40 minutes"; BAD=1; }
  crashes
}
field() { typing 8; }
cure() { typing -4; }
files() {
  ready
  timeout 1800 node "$HERE/page.mjs" files || { [ $? = 124 ] && log "FAIL files: not done in 30 minutes"; BAD=1; }
  crashes
}
place() {
  ready
  # what the package itself asks for, the libraries' permissions among it
  local a=$(ls "$SDK"/build-tools/*/aapt2 | sort -V | tail -1)
  "$a" dump permissions "$APK" | grep -o "android.permission[A-Z_.]*" | sort -u | tr '\n' ' ' >> "$RES"; echo >> "$RES"
  verdict "$("$a" dump permissions "$APK" | grep -c ACCESS_FINE_LOCATION)" "the package does not hold the precise location"
  verdict "$("$a" dump permissions "$APK" | grep -q ACCESS_COARSE_LOCATION; echo $?)" "it holds the approximate one"
  timeout 3000 node "$HERE/page.mjs" place || { [ $? = 124 ] && log "FAIL place: not done in 50 minutes"; BAD=1; }
  crashes
}
film() {
  ready
  sh_ settings put global window_animation_scale 1; sh_ settings put global transition_animation_scale 1
  timeout 1500 node "$HERE/page.mjs" film || { [ $? = 124 ] && log "FAIL film: not done in 25 minutes"; BAD=1; }
  crashes
  [ -f "$OUT/film.json" ] || return
  which ffmpeg > /dev/null || sudo apt-get install -y ffmpeg > "$OUT/ffmpeg.log" 2>&1
  # the parts kept, one after another, a still held for as long as it was on the screen; and a sheet of the film, a picture for each second
  python3 -I - "$OUT" <<'Y'
import json,subprocess,sys,os
out=sys.argv[1]; k=json.load(open(out+'/film.json')); parts=[]
for a in k:
    if parts and parts[-1]['file']==a['file'] and a['from']<=parts[-1]['to']+0.3: parts[-1]['to']=max(parts[-1]['to'],a['to'])
    else: parts.append(dict(a))
names=[]
for i,p in enumerate(parts):
    n=f"{out}/part-{i:02d}.mp4"; names.append(n)
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',f"{out}/{p['file']}.mp4",'-vf',f"fps=30,tpad=stop_mode=clone:stop_duration=30,trim=start={p['from']:.2f}:end={p['to']:.2f},setpts=PTS-STARTPTS,format=yuv420p",'-an','-c:v','libx264','-crf','20',n],check=True)
open(out+'/parts.txt','w').write(''.join(f"file '{n}'\n" for n in names))
subprocess.run(['ffmpeg','-y','-loglevel','error','-f','concat','-safe','0','-i',out+'/parts.txt','-c','copy','-movflags','+faststart',out+'/fgs-media-playback.mp4'],check=True)
for n in names: os.remove(n)
s=subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',out+'/fgs-media-playback.mp4'],capture_output=True,text=True).stdout.strip()
subprocess.run(['ffmpeg','-y','-loglevel','error','-i',out+'/fgs-media-playback.mp4','-vf','fps=1,scale=200:-1,tile=12x5','-frames:v','1',out+'/fgs-sheet.png'],check=True)
open(out+'/result.txt','a').write(f"the film: {s} s, {len(parts)} parts: "+'; '.join(f"{p['what']} {p['to']-p['from']:.1f}" for p in parts)+'\n')
Y
}
closed() {
  ready
  timeout 2400 node "$HERE/page.mjs" closed || { [ $? = 124 ] && log "FAIL closed: not done in 40 minutes"; BAD=1; }
  crashes
}
icon() {
  ready
  timeout 9000 node "$HERE/page.mjs" icon || { [ $? = 124 ] && log "FAIL icon: not done in two and a half hours"; BAD=1; }
  crashes
}
numbers() {
  ready
  timeout 2400 node "$HERE/page.mjs" numbers || { [ $? = 124 ] && log "FAIL numbers: not done in 40 minutes"; BAD=1; }
  crashes
}
tile() {
  ready
  log "the web view: $(sh_ dumpsys webviewupdate | grep 'Current WebView' | tail -1 | tr -d '\r')"
  timeout 2700 node "$HERE/page.mjs" tile || { [ $? = 124 ] && log "FAIL tile: not done in 45 minutes"; BAD=1; }
  crashes
}

# A day of its own, the same on every phone, so two phones' pages hold the same words (a day near today: the server's
# certificate must stand in it)
walk() {
  local l
  ready
  sh_ settings put global auto_time 0; sh_ date -u 122607002026.00 > /dev/null; sleep 3; log "the phone's day: $(sh_ date | tr -d '\r')"
  for l in ${LANGS:-ar en}; do timeout 3300 node "$HERE/page.mjs" walk "$l" || { [ $? = 124 ] && log "FAIL the walk in $l: not done in 55 minutes"; BAD=1; }; done
  crashes
}

case "${1:-}" in build | back | journey | bars | typing | field | cure | files | film | place | closed | icon | numbers | tile | exact | audio | listen | restart | tap | walk) ;; *) echo "cloud.sh build | back | journey | bars | typing | field | exact | audio | listen | restart | tap | walk" >&2; exit 2 ;; esac
if [ "$1" != build ] && [ -z "${GPU:-}" ]; then # the round as a process of its own, once for each drawing mode until its phone lasts
  : "${API:?}" "${APK:?}"; date > "$RES"; r=99
  for g in $GPUS; do
    echo "---- $1 on $API, drawn with -gpu $g" >> "$RES"; GPU=$g bash "$0" "$1"; r=$?; [ $r = 99 ] || break
    echo "---- no phone with -gpu $g: the emulator program itself ended, or did not come up (nothing about the app; what failed after the phone's last answer does not count)" | tee -a "$RES"; adb_ kill-server
    # why it ended: killed for the machine's memory, or a fault of its own (on 14 it ends on the sura's page, 25 Dec 2026)
    { free -m | awk '/^Mem|^Swap/{print "     the machine after it: "$1" "$3" of "$2" MB used"}'; sudo -n dmesg -T 2> /dev/null | grep -iE 'out of memory|oom-kill|killed process|segfault|general protection|traps:' | tail -4 | sed 's/^/     /'; } >> "$RES"
  done
  echo; cat "$RES"; exit $r
fi
trap 'exit 99' TERM
"$1"; r=$?
if [ -n "$EPID" ]; then
  living || exit 99
  kill "$WPID" 2>/dev/null; T=120 adb_ logcat -d > "$OUT/logcat.txt" 2>/dev/null; adb_ emu kill > /dev/null 2>&1
fi
[ "$1" = build ] && { echo; cat "$RES"; }
[ $r = 0 ] && [ $BAD = 0 ]
