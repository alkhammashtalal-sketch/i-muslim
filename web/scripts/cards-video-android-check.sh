#!/usr/bin/env bash
# «حفظ فيديو» (add-on 0072-add169 §٢): the Android video writer (android/.../video/CardsVideoEncoder.java) checked on a
# running emulator or device by CardsVideoEncoderTest (android/app/src/androidTest): a set of cards written as the app
# writes them, then read back (one H.264 track, 1080 × 1920 shown upright, 3 s a card, every frame, each card's colour).
# The file it wrote is copied out. Heavy work: take ~/.lock-sim first (.claude/skills/heavy-locks), start the emulator
# read-only (`emulator -avd <avd> -no-window -read-only`), and build the app and its test APK:
#   (cd web/android && ./gradlew :app:assembleDebug :app:assembleDebugAndroidTest)
#   bash web/scripts/cards-video-android-check.sh <out dir>
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
OUT="${1:?cards-video-android-check.sh <out dir>}"
ADB="${ADB:-$HOME/Library/Android/sdk/platform-tools/adb}"
PKG=com.alkhammashtalal.imuslim
APKS="$HERE/../android/app/build/outputs/apk"
"$ADB" install -r -t "$APKS/debug/app-debug.apk" >/dev/null
"$ADB" install -r -t "$APKS/androidTest/debug/app-debug-androidTest.apk" >/dev/null
"$ADB" shell run-as "$PKG" rm -rf files/cards-video-check
"$ADB" logcat -c
"$ADB" shell am instrument -w -e class "$PKG.video.CardsVideoEncoderTest" "$PKG.test/androidx.test.runner.AndroidJUnitRunner" | tee /dev/stderr | grep -q '^OK (1 test)'
"$ADB" logcat -d -s CardsVideoEncoderTest:I | grep 'OK cards=' || true
mkdir -p "$OUT"
"$ADB" exec-out run-as "$PKG" cat files/cards-video-check/android.mp4 > "$OUT/android-check.mp4"
ls -l "$OUT/android-check.mp4"
