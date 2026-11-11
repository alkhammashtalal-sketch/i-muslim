# Crash reports

Add-on 0072-add160 §ج4: crash reports come only from the two stores' own tools. The app has no crash or analytics SDK,
asks for no new permission, and sends nothing itself. A report reaches Apple or Google from the phone's system, and only
when the person has chosen to share diagnostics with app developers in the phone's settings.

## Where to see them

**iPhone (Apple)**
- **Xcode → Window → Organizer → Crashes**, signed in with the developer account, app «i مسلم», by version and build.
  Each crash is shown symbolicated (function names and lines), and «Open in Project» jumps to the code.
- **App Store Connect → the app → TestFlight → Crashes** for TestFlight builds, with the tester's comment when one was
  sent from the TestFlight app.
- **App Store Connect → the app → App Analytics → Metrics** for counts over time (crash rate per version).
- Also in Organizer: **Energy**, **Hang Rate**, **Disk Writes** and **Launch Time** reports.
- Reports appear about a day after the crashes, and only from people who allowed «Share with App Developers»
  (Settings → Privacy & Security → Analytics & Improvements).

**Android (Google)**
- **Play Console → «مسلم» → Monitor and improve → Android vitals → Crashes and ANRs**: each crash and «app not
  responding» with its stack trace, Android version and device model, by release.
- **Android vitals → Overview** shows the crash and ANR rates against Google's bad-behaviour thresholds.
- Only from installs through Google Play, and only from people who allowed «Usage & diagnostics» on the phone.

## What the builds needed (checked 11 November 2026)

- **iOS: nothing to change.** The Release configuration builds `dwarf-with-dsym` (web/ios/App/App.xcodeproj), the
  archive of build 26 holds the dSYMs of the app, the widgets, Capacitor and Cordova, and `uploadSymbols` is on in
  web/ios/ExportOptions.plist, so `web/scripts/ios-build.sh upload` sends them to Apple with the build.
- **Android: nothing to change.** The release is not minified (`minifyEnabled false` in web/android/app/build.gradle),
  so stack traces read as written and there is no mapping file to upload. The bundle holds no native (`.so`) code, so
  there are no native symbols to upload. If minifying is turned on one day, the bundle carries its mapping file by
  itself (Android Gradle Plugin), and nothing else is needed.

## What these reports do not show

- Errors inside the app's web pages (a JavaScript error) do not crash the app, so neither store reports them. Mistakes
  in content still reach us through «Report a mistake» as described in docs/PRIVACY.md.
- No report holds the person's questions, place or data: they are the system's crash logs (the code that was running).

## Privacy

Nothing in the app changed for this. docs/PRIVACY.md stays true as written: no third party is loaded, no analytics,
no identifier. The store privacy answers (out/release-1.2/store-privacy-1.2.md: «Diagnostics» not declared) stay as
filed, as the app itself collects and sends no diagnostics.
