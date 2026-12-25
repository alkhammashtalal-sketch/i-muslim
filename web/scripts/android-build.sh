#!/usr/bin/env bash
# Builds the Android app with no window and no prompt (reply 0066):
#   bash web/scripts/android-build.sh [debug|release]
#     debug (default)  app-debug.apk, debuggable: the emulator checks (its web view can be inspected)
#     release          app-release.aab for Google Play and app-release.apk to try, both signed with the upload key
# The web side must be built and copied first: npm run build:native:android && npm run cap:sync:android (in web/). That is
# the native build lowered to Chrome 74 with its polyfills, for Android 10's built-in web view (add-on 0072-add122 §5); the
# iPhone's `npm run build:native` is refused here, as its code does not run there.
# Tools: JDK 21 (Capacitor 8; Gradle 8.14 does not run on Android Studio's own JDK 25) and the Android SDK in
# ~/Library/Android/sdk, or JAVA_HOME and ANDROID_HOME when set.
# The upload key: ~/keys/i-muslim-upload.jks (IMUSLIM_UPLOAD_STORE to use another), its password read from the login
# Keychain item «i-muslim-upload-keystore» for this build only, never written to a file or printed. Nothing is uploaded.
set -euo pipefail
V=/Users/talal/i-muslim/scripts/heavy/valves.sh; [ -x "$V" ] && { bash "$V" || exit 3; }  # disk, swap and heat valves (Talal 10 Dec)
MODE="${1:-debug}"
WEB="$(cd "$(dirname "$0")/.." && pwd)"
ANDROID="$WEB/android"
INDEX="$ANDROID/app/src/main/assets/public/index.html"
[ -f "$INDEX" ] || { echo "android-build: the web app is not in the project; run npm run build:native:android && npm run cap:sync:android first" >&2; exit 1; }
grep -q '<meta name="muslim-build" content="android-chrome74" />' "$INDEX" || { echo "android-build: the web app in the project is not the Android build (Chrome 74); run npm run build:native:android && npm run cap:sync:android first" >&2; exit 1; }

export JAVA_HOME="${JAVA_HOME:-$(/usr/libexec/java_home -v 21)}"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
# Java in English whatever the Mac's language, so no tool writes Arabic-Indic digits into a build file.
export JAVA_TOOL_OPTIONS="-Duser.language=en -Duser.country=US"
GRADLE=("$ANDROID/gradlew" -p "$ANDROID" --console=plain)

case "$MODE" in
  debug)
    "${GRADLE[@]}" assembleDebug
    ls -l "$ANDROID/app/build/outputs/apk/debug/app-debug.apk"
    ;;
  release)
    # The pictures of «التصاميم الجاهزة» are this code's (a warning on the work branches at GitHub, never here).
    node "$WEB/scripts/looks-pictures-hash.mjs" --check || exit 1
    # Only the store's own build is released: vite writes in index.html which one it is (web/release-flags.ts).
    if ! grep -q 'name="muslim-flags" content="store"' "$INDEX"; then
      echo "android-build: not the store's build ($(grep -o 'name="muslim-flags"[^>]*' "$INDEX" || echo 'no mark: built before it')); run npm run build:native:android && npm run cap:sync:android" >&2; exit 1
    fi
    # And it carries this code's pictures (the check above reads the tree alone): not those of a build synced before they were drawn again.
    for f in "$WEB"/public/looks/*.webp; do
      cmp -s "$f" "$(dirname "$INDEX")/looks/$(basename "$f")" || { echo "android-build: the app does not carry this code's $(basename "$f"); run npm run build:native:android && npm run cap:sync:android" >&2; exit 1; }
    done
    export IMUSLIM_UPLOAD_STORE="${IMUSLIM_UPLOAD_STORE:-$HOME/keys/i-muslim-upload.jks}"
    [ -f "$IMUSLIM_UPLOAD_STORE" ] || { echo "android-build: no upload key at $IMUSLIM_UPLOAD_STORE" >&2; exit 1; }
    IMUSLIM_UPLOAD_PASSWORD="$(security find-generic-password -s i-muslim-upload-keystore -a upload -w)"
    export IMUSLIM_UPLOAD_PASSWORD
    "${GRADLE[@]}" bundleRelease assembleRelease
    unset IMUSLIM_UPLOAD_PASSWORD
    AAB="$ANDROID/app/build/outputs/bundle/release/app-release.aab"
    APK="$ANDROID/app/build/outputs/apk/release/app-release.apk"
    ls -l "$AAB" "$APK"
    # Signed with the upload key: the APK by apksigner, the bundle by jarsigner (both print the certificate's subject).
    "$ANDROID_HOME/build-tools/35.0.0/apksigner" verify --print-certs "$APK" | grep -E "Signer #1 certificate (DN|SHA-256)"
    "$JAVA_HOME/bin/jarsigner" -verify "$AAB" | tail -1
    shasum -a 256 "$AAB" "$APK"
    ;;
  *)
    echo "android-build: debug or release" >&2
    exit 2
    ;;
esac
