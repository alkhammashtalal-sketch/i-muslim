# Performance: what loads before the first screen, and the size budget

Add-on 0072-add160 §ب12 (code splitting), final-1.2 decisions 4–5 (the iPhone SE started 11% slower and used 15% more
memory in 1.2), research-1.3 idea 14 (a stated size and speed budget). Branch `perf-1.3-0072`, measured on
12 November 2026.

## What changed (no screen shows anything different)

1. **Screens and sheets off the first screen load when first opened** (`web/src/App.tsx`, `web/src/lazy-screens.tsx`):
   the library (Quran reader, books), the daily screens (`TodayView`, `ToolsView`: prayer times, adhan settings, wird
   and plans, names, adhkar, calendar, Ramadan…), the hadith page, About (with «عن الترجمات»), the starting path, the
   settings, install, full-text, report, «كيف وجدت», starter and «عن المصدر» sheets, and the answer's cards. Inside
   the home page: «رتّب يومك» (`ArrangeSheet`), the fasting day's evidence (`FastingSheet`, with its method 2 loaders)
   and the salaf saying's image sheet (`SalafShare`). A sheet is mounted the first time it opens and then kept
   mounted, as before (`OnceOpened`). Each of these is a file of the app (the phones' own copy, or the service
   worker's precache on the web), so nothing waits for the network, at start or later. The connection card
   («تعذّر الاتصال», `components/ErrorCard.tsx`) stays in the first code, so a question asked with no connection is
   answered by it at once; and on the web before the service worker holds every file (a first visit), a screen opened
   with no connection waits for it to return (`whenOnline`) instead of failing.
2. **The likeliest next screens are read ahead** 4 s after the first screen, when the page is idle (`warmScreens`:
   the reader and the daily screens), so their first opening is as quick as before. Code only; nothing is fetched.
3. **Small modules moved out of big ones** so the home page does not pull a whole screen for one helper; each old module
   re-exports what moved: `prayer-state.ts` (from `PrayerTimes.tsx`), `add-days.ts` (from `bells.ts`),
   `ramadan/days-text.ts` (from `RamadanPage.tsx`), `mawaqif-shown.ts` (from `mawaqif-model.ts`, reading the table's
   status only), `FastMark.tsx` (from `FastingSheet.tsx`), `sources/paths.ts` and `sources/meaning-source.ts` (from
   `place.ts`, so the 194 KB sources registry is no longer read at start). `quran/downloads` and `quran/qcf` are
   imported when their 3-second tasks run.
4. **The cascade is kept exactly.** Moving a component to a later file would move its style sheet after the global
   ones and could change which rule wins. So the first screen's style sheets are listed in the order each build has
   always loaded them (`web/src/styles/boot-css-web.ts`, imported by `main.tsx`; `boot-css-native.ts`, imported by
   `main-native.tsx`) and kept in one file (`codeSplitting` group `first-screen` in `vite.config.ts`). The web's
   first-screen CSS is byte-identical to before (same file hash); the apps' is the same rules in the same order, one
   file instead of four. The lazy screens' own style sheets (lessons, qira'at, sky, about-translations) are unchanged.
5. **Android: the riwayat other than Hafs on request** (`web/src/native/android/uthmani-paths.ts`,
   `uthmani-remote.ts`, `web/src/quran/uthmani-fetch.ts`). The texts, the Complex's fonts and the comparison files of
   the seven riwayat leave the Android app's copy (15.4 MB). When a reader first opens one, it comes from the app's
   server (the same static file the web serves, by its hash) and is kept on the phone (the mushaf packages' file
   store), then read from there with no connection. Hafs, its font and the index stay in the app. The server answers
   `/uthmani/*` to any origin (`web/public/_headers`, as `/mushaf/*`): **this needs the next deploy of the web build
   before an Android build with it reaches testers.**
6. The native build's plugins now remove files from the build's own folder (`--outDir`), never from `web/dist`.

## Not done, and why

- **iPhone: the riwayat stay in the app.** Making them on request changes the iPhone's reading path (its files, its
  offline behaviour on first use), which this work does not touch. Trade-off: about 15 MB of the iPhone app's folder
  (the App Store compresses it to roughly 4–5 MB) against a download of about 1.9 MB per riwaya on first use.
- ~~The share-cards' drawing code is still read at start~~ **Done (same day):** `MakeCardsButton` has its own file
  (`web/src/v2/cards/MakeCardsButton.tsx`) and the builder sheet loads when first opened (`LazyCardsSheet.tsx`,
  `OnceOpened` + `lazy`), wherever it is used. Before the first screen (gzip): web 665,076 → 616,315 (−48,761), iPhone
  679,224 → 633,631 (−45,593), Android 685,456 → 639,129 (−46,327). Without it the bundler folded the player's chunk and
  the daily lists' chunk into the web entry (+73 KB gzip there); two `codeSplitting` groups in `vite.config.ts`
  (`LISTEN_CHUNK`, `DAILY_CHUNK`, initial modules only, no dependencies pulled in) keep both files as they were (same
  hashes). `decks.ts` stays at start: the cards build their deck when «اصنع كروت» is pressed.
- **The player and the recitation tables** (`Ornaments`/`Listen` chunk, 87 KB gzip; `downloads`, 49 KB gzip) are on
  the home page itself (the ayah of the day's «استمع») and are read at start. **Since 25 December 2026** the table of
  the recordings' sizes (`config/recitation-sizes.json`, 39 KB gzip of those 49) is a file of its own, read by the
  screens that show a size (`readSizes`, `useSizes` in `quran/downloads.ts`): no size is shown on the home page. The
  budget below was not raised for it nor lowered; `worker/test/boot-sizes-1225.test.ts` holds it.
- **The ten interface languages' strings** (`i18n`, 54 KB gzip) are the first screen's strings and stay.
- **Other large optional data in the apps** (not changed): `qul/wbw` word meanings (11.8 MB), the recitation timings
  (12.6 MB), the art (15.8 MB), the offline copy (15 MB). Each is read offline today («بلا إنترنت» add160 §ب11);
  on request would trade that for size.
- «أزرار رقم الآية 44» (§ب12's third item) changes what screens show; it is not part of this work.

## Measurements

Bytes; gzip at level 9. "Before the first screen" is every script the first screen needs: the web entry and its
static imports; in the apps, the entry and main.tsx's preload list. **1.3 before** is `integration-1.3-0072` at
`e9c5b747`; **1.3 after** is this branch merged with it; **1.2** is the shipped 1.2 build (`9a44ce3f`, candidate-26).

### Web (vite build)

| | 1.3 before | 1.3 after | change |
| --- | --- | --- | --- |
| Main entry (raw / gzip) | 2,953,106 / 913,954 | 1,243,751 / 396,290 | −58% / −57% |
| Before the first screen (gzip) | 1,023,939 (20 files) | 662,665 (36 files) | −35% |
| First-screen CSS (raw / gzip) | 226,857 / 41,048 | 226,857 / 41,048 | identical bytes |
| All scripts (gzip) | 3,909,630 | 3,955,687 | +1.2% (more, smaller files) |
| Service worker precache | 298 entries, 13,359 KiB | 367 entries, 13,415 KiB | +0.4% (every screen still offline) |

### iPhone app (vite build --mode native)

| | 1.2 | 1.3 before | 1.3 after | after vs before |
| --- | --- | --- | --- | --- |
| Main chunk (raw / gzip) | 1,883,057 / 602,070 | 2,008,652 / 641,091 | 600,236 / 193,669 | −70% |
| Before the first screen (gzip) | 941,634 | 1,037,155 | 676,711 | −35% |
| First-screen CSS (gzip) | 39,236 (2 files) | 43,729 (4 files) | 41,102 (1 file, same rules) | |
| Web assets folder (dist + public + offline) | 88,985,369 | 98,838,033 | 98,906,011 | +0.07% |

### Android app (vite build --mode native, Chrome 74)

| | 1.2 | 1.3 before | 1.3 after | after vs before |
| --- | --- | --- | --- | --- |
| Main chunk (raw / gzip) | 1,905,564 / 609,297 | 2,033,900 / 649,625 | 607,120 / 195,807 | −70% |
| Before the first screen (gzip) | 982,971 | 1,080,142 | 682,992 | −37% |
| First-screen CSS (gzip) | 43,863 | 48,631 | 45,992 (same rules) | |
| Web assets folder | 89,189,758 | 99,066,113 | 83,649,686 | −15.4 MB |

### Cold start

Launch (the Mac's or the device's clock just before `simctl launch` / `am start`) to the page's first contentful
paint (the welcome, which shows on every launch; «يومك» is drawn under it), read over Web Inspector / CDP. Median of
12 cold launches per build, three rounds alternating the builds, a clean install each round, Arabic, Riyadh. The Mac
was loaded by other agents' tests (load 9–20), so the numbers are for comparing builds, not a phone's.

| | 1.2 (`9a44ce3f`) | 1.3 before (`e9c5b747`) | 1.3 after |
| --- | --- | --- | --- |
| iPhone SE (3rd gen.) simulator, iOS 18.1: launch → first paint | 2.15 s (2.12–2.96) | 3.70 s (2.29–4.80) | **2.22 s** (2.12–3.77) |
| iPhone SE: memory of the page's process after 15 s on «يومك» (3 rounds) | 110–113 MB | 114–116 MB | 109–115 MB |
| Android 10 emulator (im29, WebView 74): launch → first paint | 2.50 s (2.02–11.70) | — | **2.25 s** (2.10–2.62) |
| Android 10: `am start -W` TotalTime | 4.54 s | — | **4.08 s** |
| Android 10: the welcome's «ابدأ» answering (upper bound, probe attach) | 5.43 s | — | 5.13 s |
| Android 10: app process PSS after 15 s (3 rounds) | 110–120 MB | — | 105–113 MB |

The 1.3 before build is 72% slower to first paint than 1.2 on the SE (the twenty card designs, Hajj and 1.3's other
work in the main chunk); after the splitting it is back to 1.2's time (+3%). The 1.3 before Android build was not
measured (one APK build less); the after build is 10% faster than 1.2 to first paint.

Web (Chrome, 4× CPU slowdown, mobile 390×844, a cold first visit with no service worker, median of 7):

| | 1.3 before | 1.3 after |
| --- | --- | --- |
| First contentful paint | 1.76 s | **1.58 s** (−11%) |
| «يومك»'s date card drawn | 1.88 s | **1.68 s** (−11%) |
| Scripts transferred | 1,026 KB | 666 KB |

## The budget

`worker/test/budget-0072-add160.test.ts` builds the three (`web/scripts/size-report.mjs`, into a temporary folder)
and fails when any of these is more than **3%** over what was measured after this work:

| | web | iPhone | Android |
| --- | --- | --- | --- |
| Main (gzip) | 444,063 → 457,385 | 235,641 → 242,711 | 238,784 → 245,948 |
| Before the first screen (gzip) | 729,765 → 751,658 | 752,529 → 775,105 | 759,739 → 782,532 |
| First-screen CSS (gzip) | 46,829 → 48,234 | 46,908 → 48,316 | 52,219 → 53,786 |
| App folder without the offline copy (bytes) | — | 143,592,132 → **160,000,000** | 128,364,619 → **143,000,000** |

**Measured again on 26 November 2026** (the 1.3.1 candidate, add-on 0072-add252 §3.3, decision 351): the lines of 12
November (web 360,710 / 616,315 / 41,048; iPhone 200,210 / 633,631 / 41,102 / 83,916,404; Android 202,319 / 639,129 /
45,992 / 68,660,079) were passed by the 1.3 and 1.3.1 add-ons. Every byte of the growth is traced to its add-on in
`relay/w1/0072-review-queue/final-1.3.1/budget.md`; the one thing not ordered by any add-on, the apps' first screen
loading three style sheets (wcard.css, share-ajr.css and pending.css left out of `boot-css-native.ts`), was fixed at
its root, so the first screen is one style sheet again.

**The apps' folders raised on 1 December 2026** (Talal 21:01, relay/w1/go.md; coordinator decision 430): build 34
(build34-1.3.1 cc87950c9) measured iPhone 151.9 MB and Android 136.7 MB against 147.9 / 132.2. Approved content
(Riyad al-Salihin, the Library, Hisn al-Muslim editions). The iPhone line is 160 MB; Android by the same ratio,
132.2 × 160 / 147.9 = 143.0 MB (Talal wrote «~140»; the ratio is used). These two lines are fixed limits, not
measured + 3%.

**The two lines held, 25 December 2026** (1.4.0 with the flower-arch welcome, whose two lossless paintings weigh 5.5 MB more
than the garden's): the folders measured iPhone 162.7 MB and Android 147.5 MB. The published files of the reviewed translations of
al-Muyassar hold their words twice (the running text, and its sentences); the apps' build now carries the sentences alone
and the app joins them as it reads (`web/src/native/app-copy.ts`), 10.6 MB less on each phone, no picture touched and no
word lost: `worker/test/native-app-0037.test.ts` compares every one of the 24,271 files, to the letter.

It also holds the first screen to one style sheet in the order of the two lists, and App.tsx's screens to `lazy()`.
The folders count what the checkout has (public/'s data built from data/raw); the offline copy (15.0 MB, made from
data/processed after the build; 15.3 MB since «بلا إنترنت», B11 of 1.3: the four aqeedah books with their chapters and
the 99 name cards without the readings, +0.35 MB) is left out of the test, as making it takes minutes. Without the data the folders are
smaller, never larger. A change past a line: split it (`lazy-screens.tsx`), or raise the line
here and in the test with its reason.



Measure by hand: `cd web && node scripts/size-report.mjs --public` (about a minute; `--offline` adds the offline copy).

**Raised once, for ب10 (one adhkar page, 12 November, merge `c37fd3c9`):** the adhkar page now carries the situations'
grid (`v2/daily/mawaqif/MawaqifTiles.tsx`), and the bundler folded into the apps' main chunk a shared file the first
screen already read. The apps' main grew (iPhone 193,217 → 200,210, Android 195,313 → 202,319 bytes gzip) while the code
before the first screen stayed under its lower line (the share cards' one). Lazy-loading the grid did not undo it, and a
named group for the calendar strings did not either; the two main lines were measured again. The web's are unchanged.
