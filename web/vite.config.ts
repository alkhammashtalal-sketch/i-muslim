import legacy from '@vitejs/plugin-legacy'
import react from '@vitejs/plugin-react'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv, searchForWorkspaceRoot, type Plugin } from 'vite'
import { VitePWA, type ManifestOptions } from 'vite-plugin-pwa'
import { css74, UA74 } from './android-css74.ts'
import { flagPacks } from './flag-packs.ts'
import { checkApiBase, NATIVE_API_DEFAULT, NATIVE_DROPPED_ICONS, nativeCsp, nativeEntryHtml, serverOnly, withCspMeta } from './native-build.ts'
import { applyReleaseFlags, flagsMark, trialOf } from './release-flags.ts'
import { appCopyOf } from './src/native/app-copy.ts'
import { onDemandOnAndroid } from './src/native/android/uthmani-paths.ts'
// The web app's manifest; capacitor.config.ts takes the app's name under the icon from its short_name.
import manifest from './pwa-manifest.json' with { type: 'json' }
import pkg from './package.json' with { type: 'json' }

const here = path.dirname(fileURLToPath(import.meta.url))
// The modules only a lesson page loads (web/src/lessons/registry.ts): each lesson's folder, the page host, and three.js.
/** The oldest web view the Android app runs on (minSdk 29: Android 10 ships WebView 74). */
const ANDROID_WEBVIEW = 'chrome>=74'
const ANDROID_BUILD_MARK = 'android-chrome74'
/** The sources named in search by root's data (scripts/ingest/roots-build.mjs), or [] when the build has none. */
function rootsSources(file: string): string[] {
  if (!fs.existsSync(file)) return []
  const sources = (JSON.parse(fs.readFileSync(file, 'utf8')) as { sources?: unknown }).sources
  return Array.isArray(sources) ? sources.filter((x): x is string => typeof x === 'string') : []
}
/** The grounds that lapis3x.webp and paper3x.webp replaced: in the repository, in no build. */
const OLD_GROUNDS = ['art/sky-lapis.png', 'art/paper.png']
const GROUNDS = ['art/lapis3x.webp', 'art/paper3x.webp']
/** The art kit's four pictures as the build names them (web/src/v2/ornament/art, 356 KB): in a build with VITE_ART_KIT=on
 *  alone, where the pages that show them open offline too. */
const ART_KIT = ['assets/headpiece-*.webp', 'assets/divider-*.webp', 'assets/corner-*.webp', 'assets/ring-*.webp']
/** The same four, as the first visit's copy names them: kept whatever their weight (two of them pass PRECACHE_PICTURE_MAX). */
const ART_KIT_FILE = /^\/?assets\/(?:headpiece|divider|corner|ring)-[\w-]+\.webp$/
/** And «حبر»'s own cut from it, the rosette over the Quran's reading (web/src/theme/kit/art, 11 KB): with VITE_THEME_INK=on alone. */
const INK_ART = ['assets/rosette-*.webp']
const LESSON_CHUNK = /[\\/]src[\\/]lessons[\\/](?:[a-z]+[\\/]|lesson-host|chrome)|[\\/]node_modules[\\/]three[\\/]/
/** The modules of the player's chunk and the daily lists' chunk as the build made them before the share cards' drawing
 *  code left the first screen (docs/PERFORMANCE.md, «Measurements»). */
const LISTEN_CHUNK =
  /[\\/]src[\\/](?:components[\\/](?:Ornaments|Sheet)\.tsx|config[\\/](?:reciter-names|voice-guard|voice-mode)\.json|listen[\\/]|quran[\\/](?:AyahEnd\.tsx|Listen\.tsx|(?:download|qf|recitation|word)-strings\.ts|recitation\.ts)|trust[\\/]sacred\.ts|v2[\\/]reading[\\/](?:Downloads|NowPlaying|ReciterAvatar|RepeatSheet)\.tsx|v2[\\/]reading[\\/](?:display-strings|player-strings|repeat|store|strings)\.ts|v2[\\/]reading[\\/](?:icons|ui)\.tsx|v2[\\/]reading[\\/]photos[\\/]|voice[\\/](?:session|speaker)\.ts)/
const DAILY_CHUNK = /[\\/]data[\\/](?:daily-ayat|salaf-daily)\.json$|[\\/]src[\\/](?:v2[\\/]daily[\\/]names[\\/]strings-name-day|v2[\\/]daily[\\/]salaf[\\/]salaf-model|v2[\\/]home[\\/]daily-ayah)\.ts$/
/** The file that gives a screen its drawing in the reader's style, «حبر» or «مزخرف». */
const IN_STYLE = /[\\/]src[\\/]v2[\\/]in-style\.tsx$/
// The FormatJS polyfill and its four languages' data (web/src/i18n/intl-polyfill.ts, add-on 0072-add159): named intl-*.
const INTL_CHUNK = /[\\/]node_modules[\\/]@formatjs[\\/]|[\\/]src[\\/]i18n[\\/]intl-(?:polyfill-load|hijri-cldr)\./
/** One language's data: a JSON file named by its code (web/src/i18n/packs/fa.json, data/names-i18n/tr.json, …), named lang-* in
 *  the build. Arabic's own stay with the interface. */
const LANG_FILE = /[\\/](?!ar\.)[a-z]{2,3}\.json$/
/** The heaviest picture of a page that the web's first visit downloads by itself; a heavier one is kept once seen. */
const PRECACHE_PICTURE_MAX = 60 * 1024

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // `npm run build:native` (vite build --mode native): the iOS/Android app (Capacitor; reply 0033 §ب). The interface is
  // inside the app, /api/* goes to the absolute VITE_API_BASE, the CSP travels in index.html, and there is no service
  // worker and no web manifest. Every other mode is the web build, unchanged: relative /api/*, vite-plugin-pwa.
  const native = mode === 'native'
  // The build switches from web/release-flags.json, the same for the iPhone, Android, the web and the gate; before
  // anything reads the environment.
  applyReleaseFlags(process.env)
  // The Android app's copy of the native build (add-on 0072-add122 §5; `npm run build:native:android`): the same mode and
  // the same files, with the code lowered to Chrome 74 (Android 10's built-in WebView, which cannot be updated without a
  // Google account) and the core-js polyfills that its code calls for. The iPhone app's build (`npm run build:native`) and
  // the web build do not change.
  const androidLegacy = native && process.env.MUSLIM_NATIVE_PLATFORM === 'android'
  const env = loadEnv(mode, here, 'VITE_')
  const frozen = fs.existsSync(path.resolve(here, '../FREEZE'))
  const apiBase = native ? checkApiBase(env.VITE_API_BASE || process.env.VITE_API_BASE || NATIVE_API_DEFAULT, frozen) : ''
  // The build's folder as resolved (dist, or --outDir): the plugins below remove files from it, never from another.
  let outDir = path.resolve(here, 'dist')
  const outDirOf: Plugin = {
    name: 'muslim-out-dir',
    configResolved(c) {
      outDir = path.resolve(c.root, c.build.outDir)
    },
  }

  // src/v2/in-style.tsx (a screen in the reader's style, «حبر» or «مزخرف») does nothing by being read: said to the bundler,
  // so a build without VITE_THEME_INK, where no screen uses it, keeps no edge from a screen's file to the file it stands in
  // (the month asked for the adhkar's 115 KB when it opened).
  const inStylePure: Plugin = {
    name: 'muslim-in-style-pure',
    transform: { filter: { id: IN_STYLE }, handler: () => ({ moduleSideEffects: false }) },
  }

  // The native build's entry (add-on 0072-add25): src/main-native.tsx loads the device's storage, then main.tsx.
  const nativeEntry: Plugin = {
    name: 'muslim-native-entry',
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => nativeEntryHtml(html),
    },
  }

  // The Android build's index.html: plugin-legacy puts its polyfills' script first in <head>, above <meta charset> and the
  // CSP; it goes back just before the app's own script (both are modules, run in document order, the polyfills first).
  // And the build's mark: web/scripts/android-build.sh refuses an app copied from the iPhone's build.
  const androidHtml: Plugin = {
    name: 'muslim-android-html',
    transformIndexHtml: {
      order: 'post',
      handler: (html) => {
        const tag = html.match(/\s*<script type="module" crossorigin src="\/assets\/polyfills-[\w-]+\.js"><\/script>\s*?\n/)
        if (tag) html = html.replace(tag[0], '').replace(/(\n\s*)(<script type="module" crossorigin src="\/assets\/index-)/, `$1${tag[0].trim()}$1$2`)
        return html.replace('</head>', `  <meta name="muslim-build" content="${ANDROID_BUILD_MARK}" />\n  </head>`)
      },
    },
  }

  // A native build says in its index.html whether it is the store's own or a trial (a switch, a TEST hook, test answers,
  // another server), and ios-build.sh and android-build.sh archive and release the store's alone (web/release-flags.ts).
  const buildMark: Plugin = {
    name: 'muslim-build-mark',
    transformIndexHtml: { order: 'post', handler: (html) => html.replace('</head>', `  ${flagsMark(trialOf({ ...env, ...process.env }, apiBase))}\n  </head>`) },
  }

  // The Android build's CSS for WebView 74 (android-css74.ts), once Vite has minified it.
  const androidCss: Plugin = {
    name: 'muslim-android-css74',
    enforce: 'post',
    apply: 'build',
    generateBundle(_options, bundle) {
      for (const file of Object.values(bundle)) {
        if (file.type !== 'asset' || !file.fileName.endsWith('.css')) continue
        const css = css74(typeof file.source === 'string' ? file.source : new TextDecoder().decode(file.source))
        // A style sheet that styles dialogs begins with what Chrome 74's built-in one lacks for them (UA74).
        file.source = /(^|[^\w-])dialog\b/.test(css) ? UA74 + css : css
      }
    },
  }

  // No QCF page fonts in any build (Talal, 5 Nov 2026, relay/w1/0072-talal-final-1.2.md): the base app ships none, and
  // each print is a download from Quran Foundation's documented CDN at the person's request (src/quran/mushaf/
  // packages.ts). web/public/qcf (outside git) stays for scripts/qf/mushaf-assets.mjs's manifests and the tests.
  const noPageFonts: Plugin = {
    name: 'muslim-no-page-fonts',
    apply: 'build',
    closeBundle() {
      fs.rmSync(path.resolve(outDir, 'qcf'), { recursive: true, force: true })
    },
  }

  // The two old grounds (all-pages-1224 §2, 24 Dec 2026): lapis3x.webp and paper3x.webp took their place at 3 px a point.
  // The pictures stay in the repository (the widgets' own files are checked against them, worker/test/
  // names-card-0072.test.ts; the site copies them) and leave every build.
  const noOldGrounds: Plugin = {
    name: 'muslim-no-old-grounds',
    apply: 'build',
    closeBundle() {
      for (const f of OLD_GROUNDS) fs.rmSync(path.resolve(outDir, f), { force: true })
    },
  }

  // The phone apps' fonts in WOFF2 alone (the coordinator, 21 Dec, the folder budget): every @font-face of @fontsource lists
  // its .woff2 first and the same font as .woff after it, a fallback only for engines without WOFF2. The apps' engines
  // all take WOFF2 (WKWebView since iOS 10, the app's target iOS 15; Android WebView since Chrome 36, the app's floor 74),
  // so they never fetch the .woff: its url() leaves the CSS, and the file the build no longer names leaves the bundle.
  // A .woff in a src without a .woff2 before it is kept. The web build is unchanged.
  const WOFF_AFTER_WOFF2 = /(url\([^)]*\.woff2\)\s*format\(["']woff2["']\))\s*,\s*url\(([^)]*\.woff)\)\s*format\(["']woff["']\)/g
  const woff2Only: Plugin = {
    name: 'muslim-native-woff2-only',
    apply: 'build',
    enforce: 'post',
    generateBundle(_o, bundle) {
      for (const a of Object.values(bundle)) {
        if (a.type !== 'asset' || !a.fileName.endsWith('.css')) continue
        a.source = String(a.source).replace(WOFF_AFTER_WOFF2, '$1')
      }
      const text = Object.values(bundle).map((a) => (a.type === 'chunk' ? a.code : /\.(css|html|js|json)$/.test(a.fileName) ? String(a.source) : '')).join('\n')
      for (const a of Object.values(bundle)) {
        if (a.type === 'asset' && a.fileName.endsWith('.woff') && !text.includes(path.basename(a.fileName))) delete bundle[a.fileName]
      }
    },
  }

  // The welcome's paintings of a design not built (B8, relay/w1/topics/welcome-flower-arch.md) leave the two apps, so their
  // folders stay inside their limits (worker/test/budget-0072-add160.test.ts): the flower arch's six files (9.7 MB) but in a
  // build that draws it (DEFAULT_DESIGN in src/v2/welcome/design.ts, or VITE_WELCOME_DESIGN), the garden's in one that does
  // not. The web keeps every one of them, and the two pictures below: a page fetches only what it draws, and a web app
  // installed from an older build still asks the server for its own welcome the first time it opens after a deploy
  // (review-size-1224, 1004b5720).
  const asked = env.VITE_WELCOME_DESIGN ?? process.env.VITE_WELCOME_DESIGN
  const welcomeDefault = /DEFAULT_DESIGN: WelcomeDesign = '(\w+)'/.exec(fs.readFileSync(path.resolve(here, 'src/v2/welcome/design.ts'), 'utf8'))?.[1]
  if (!welcomeDefault) throw new Error('vite.config.ts: src/v2/welcome/design.ts no longer says its default on the line of DEFAULT_DESIGN')
  const welcomeDesign = asked === 'b5' || asked === 'flower' || asked === 'premium' ? asked : welcomeDefault
  const UNDRAWN_ART = ['welcome-B5.webp', 'card-art-B4.webp']
  const welcomeArt: Plugin = {
    name: 'muslim-welcome-art',
    apply: 'build',
    closeBundle() {
      const art = path.resolve(outDir, 'art')
      // Two pictures no build draws (the coordinator, 24 Dec, relay/w1/topics/final-review-1224.md أ5; 5,460,436 bytes): B5's
      // painting, drawn by a b5 build alone (the share cards take it only behind the dev server's switch, v2/cards/draw.ts
      // useB4), and card-art-B4.webp, the day card's old frame, which no code reads. Both stay in public/ and in git.
      if (welcomeDesign !== 'b5') for (const f of UNDRAWN_ART) fs.rmSync(path.join(art, f), { force: true })
      // The flower build leaves out the garden's painting (welcome-premium.webp, 4.2 MB), drawn only by a premium build
      // (design.ts, «خطوات القلب» step 5).
      if (welcomeDesign === 'flower') {
        if (fs.existsSync(path.join(art, 'welcome-premium.webp'))) fs.rmSync(path.join(art, 'welcome-premium.webp'))
        return
      }
      for (const f of fs.existsSync(art) ? fs.readdirSync(art) : []) if (/^welcome-flower(-[a-z]+)?\.webp$/.test(f)) fs.rmSync(path.join(art, f))
    },
  }

  const nativeShell: Plugin = {
    name: 'muslim-native-shell',
    transformIndexHtml: {
      order: 'post',
      handler: (html) => withCspMeta(html, nativeCsp(fs.readFileSync(path.resolve(here, 'public/_headers'), 'utf8'), apiBase)),
    },
    // The alerts' recorded sounds stay on the server (native-build.ts serverOnly): out of the app's copy of public/.
    closeBundle() {
      const dir = path.resolve(outDir, 'sounds')
      for (const f of fs.existsSync(dir) ? fs.readdirSync(dir) : []) if (serverOnly(`sounds/${f}`)) fs.rmSync(path.join(dir, f))
      // «حديث اليوم»'s language files (scripts/ingest/hadith-day-bundle.mjs, up to 3 MB each, 54 MB in all): not in the app's
      // copy; each comes with its language's content-pack download (src/native/offline.ts dayFile). Arabic's stays.
      const dayDir = path.resolve(outDir, 'hadith-day')
      for (const f of fs.existsSync(dayDir) ? fs.readdirSync(dayDir) : []) if (f !== 'ar.json') fs.rmSync(path.join(dayDir, f))
      // The 1439 print's package files (Talal, 5 Nov 2026: its header and «عن المصحف» inside the 1439 package, not in
      // the base app): the phones download them from the server on request (web/src/quran/mushaf/packages.ts), so
      // they leave the app's copy of public/. The web build keeps them: it is that server.
      fs.rmSync(path.resolve(outDir, 'mushaf/nashr'), { recursive: true, force: true })
      const about = path.resolve(outDir, 'mushaf/about')
      for (const f of fs.existsSync(about) ? fs.readdirSync(about) : []) if (/^hafs-\d+\.jpg$/.test(f)) fs.rmSync(path.join(about, f))
      // The Indo-Pak mushaf's package (add-on 0072-add147 §4, src/quran/mushaf/indopak.ts): downloaded from the server
      // on request, never in the app's own copy.
      fs.rmSync(path.resolve(outDir, 'mushaf/indopak'), { recursive: true, force: true })
      // The web page's large icons (final-1.2 decision 5, about 1.4 MB): the phones show their own app icon (AppIcon,
      // mipmap), so these two leave the app's copy of public/. icon-512 stays (the lock screen's artwork,
      // src/quran/media-session.ts), and icon-192 and apple-touch-icon stay (index.html).
      for (const f of NATIVE_DROPPED_ICONS) fs.rmSync(path.resolve(outDir, 'icons', f), { force: true })
      // The reviewed translations of al-Muyassar hold their words twice in the published files; the apps carry them once,
      // and put the running text back as they read it (src/native/app-copy.ts): about 10.6 MB less, nothing lost. And the
      // reciters' timings say where each ayah ends once, about 8 MB less.
      for (const top of ['explain', 'recitation']) {
        const dir = path.resolve(outDir, top)
        for (const l of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
          for (const f of fs.readdirSync(path.join(dir, l))) {
            const file = path.join(dir, l, f)
            const whole = fs.readFileSync(file, 'utf8')
            const copy = appCopyOf(`${top}/${l}/${f}`, whole)
            if (copy !== whole) fs.writeFileSync(file, copy)
          }
        }
      }
      // The Android app's riwayat on request (add-on 0072-add160 §ب12; src/native/android/uthmani-paths.ts): the texts,
      // fonts and comparison files of the riwayat other than Hafs leave the Android app's copy (about 15 MB) and come
      // from the server when first opened. The iPhone app's build keeps them all, as before.
      if (androidLegacy) {
        const walk = (dir: string): string[] =>
          fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)])) : []
        for (const f of walk(path.resolve(outDir, 'uthmani'))) if (onDemandOnAndroid(path.relative(outDir, f).split(path.sep).join('/'))) fs.rmSync(f)
        fs.rmSync(path.resolve(outDir, 'uthmani/diff'), { recursive: true, force: true })
      }
    },
  }

  return {
    define: {
      // Compile-time switch: demo data is only built in with VITE_ASK_MODE=mock (local development).
      __ASK_MOCK__: JSON.stringify(process.env.VITE_ASK_MODE === 'mock'),
      // '' on the web; the Worker's origin in the native build (web/src/api/base.ts).
      __API_BASE__: JSON.stringify(apiBase),
      // «الإصدار 1.0.0» in «عن التطبيق» and the settings (reply 0042), read from the build.
      __APP_VERSION__: JSON.stringify(pkg.version),
      // The sources of the search by root's data this build carries (add-on 0072-add144 §2; [] without it): the rows of
      // «المصادر والشكر» for those sources show only then (QUL alone today, add-on 0072-add147 §2).
      __ROOTS_DATA__: JSON.stringify(rootsSources(path.resolve(here, 'public/roots/roots.json'))),
      // The tajweed lessons (add-ons 0072-add147 §4, 0072-add148; src/lessons/tajweed-flag.ts): in every build that
      // carries their data.
      __TAJWEED_LESSONS__: JSON.stringify(fs.existsSync(path.resolve(here, 'public/tajweed/tuhfa.json'))),
      // The «غدًا» line under the date card (add-on 0072-add156 §2; src/v2/home/fast-tomorrow-flag.ts): off unless
      // VITE_FAST_TOMORROW_CARD=1, until the coordinator approves the first screen with it (CLAUDE.md §8).
      __FAST_TOMORROW_CARD__: JSON.stringify((env.VITE_FAST_TOMORROW_CARD ?? process.env.VITE_FAST_TOMORROW_CARD) === '1'),
      // «المسلم الجديد»'s questions (add-on 0072-add163 §٥ #5; src/starter/new-muslim/flag.ts): off unless
      // VITE_NEW_MUSLIM_QUESTIONS=1, until the coordinator has reviewed them.
      __NEW_MUSLIM_QUESTIONS__: JSON.stringify((env.VITE_NEW_MUSLIM_QUESTIONS ?? process.env.VITE_NEW_MUSLIM_QUESTIONS) === '1'),
      // «أذكار المواقف»'s review status, read from data/mawaqif.json at build time (src/v2/daily/mawaqif/mawaqif-shown.ts):
      // the home page asks it before the first screen, and importing the table for it put the whole table (74 KB, ≈20 KB
      // gzip) there; the table now loads with its page alone (add-on 0072-add160 §ب12).
      __MAWAQIF_STATUS__: JSON.stringify((JSON.parse(fs.readFileSync(path.resolve(here, '../data/mawaqif.json'), 'utf8')) as { status: string }).status),
    },
    // Fonts stay separate files: the CSP allows fonts from this origin only (no data: URLs).
    build: {
      // The CSS is minified for the oldest engines the web and the iPhone app run on (add-on 0072-add151 §2): Safari 15
      // (the app's iOS 15.0 deployment target). Vite's default (baseline-widely-available, Safari 16.4) made lightningcss
      // drop each fallback line the source keeps for Safari 15 (height: 100vh before 100dvh, a plain size before a cqi
      // one), as overridden. Android's build sets its own (chrome74, by plugin-legacy below).
      ...(androidLegacy ? {} : { cssTarget: ['chrome107', 'edge107', 'firefox104', 'safari15', 'ios15'] }),
      assetsInlineLimit: (file: string) => (/\.(woff2?|ttf|otf)$/.test(file) ? false : undefined),
      // The «علّمني» lessons' chunks (web/src/lessons: three.js, the companion and each lesson's texts) are named
      // lesson-*, so the service worker leaves them out of the first visit's precache and keeps them once opened. The
      // Intl polyfill's chunks likewise intl-* (only a Pashto, Hausa, Somali or Bosnian reader on an engine without them
      // loads them; add-on 0072-add159).
      rolldownOptions: {
        output: {
          // The first screen's style sheets as one file, in their order (src/styles/boot-css-web.ts and boot-css-native.ts;
          // add-on 0072-add160 §ب12): every style sheet the entry reaches statically, so a screen now loaded when first
          // opened keeps its style sheet at start and in its place, and the cascade stays the one it was.
          codeSplitting: {
            groups: [
              { name: 'first-screen', test: /\.css(?:$|\?)/, tags: ['$initial'], priority: 100 },
              // The player and the recitation tables («استمع» on the home page), and the daily lists, stay files of
              // their own beside the entry, as before the cards' drawing code left the first screen
              // (src/v2/cards/LazyCardsSheet.tsx): without it the bundler folded them into the entry. Only the
              // modules named (no dependencies pulled in), and only those read at start: nothing else loads for it.
              { name: 'Listen', test: LISTEN_CHUNK, tags: ['$initial'], priority: 50, includeDependenciesRecursively: false },
              { name: 'salaf-model', test: DAILY_CHUNK, tags: ['$initial'], priority: 50, includeDependenciesRecursively: false },
              // «حبر»: the file that chooses a screen's drawing (src/v2/in-style.tsx), read by every screen that has two, in
              // a file of its own: the bundler stood it in the adhkar's words (Words.tsx, 116 KB), and the month, which
              // reads nothing else there, asked for them all. In a build without VITE_THEME_INK no screen reads it.
              { name: 'in-style', test: IN_STYLE, priority: 60, includeDependenciesRecursively: false },
            ],
          },
          chunkFileNames: (chunk: { name: string; moduleIds: readonly string[] }) =>
            !chunk.name.startsWith('lesson-') && chunk.moduleIds.some((m) => LESSON_CHUNK.test(m))
              ? 'assets/lesson-[name]-[hash].js'
              : !chunk.name.startsWith('intl-') && chunk.moduleIds.some((m) => INTL_CHUNK.test(m))
                ? 'assets/intl-[name]-[hash].js'
                : chunk.moduleIds.length > 0 && chunk.moduleIds.every((m) => LANG_FILE.test(m))
                  ? 'assets/lang-[name]-[hash].js'
                  : 'assets/[name]-[hash].js',
        },
      },
    },
    // `VITE_API_PROXY=https://… npm run dev` reads /api from a running Worker.
    // The dev server's files: the workspace (Vite's default), and node_modules where it is a link to another checkout's
    // (a git worktree's): without it Vite refused @fontsource's files there (403), the cards' kits failed to load, and
    // the ayah was measured in the faces after «Cards Hafs» (e2e/v2-0072-cards-ayah-face, «a glyph not Ver13's»).
    server: {
      fs: { allow: [searchForWorkspaceRoot(here), ...(fs.existsSync(path.resolve(here, 'node_modules')) ? [fs.realpathSync(path.resolve(here, 'node_modules'))] : [])] },
      ...(process.env.VITE_API_PROXY ? { proxy: { '/api': { target: process.env.VITE_API_PROXY, changeOrigin: true } } } : {}),
    },
    plugins: [
      outDirOf,
      // the premium switches' own strings only in a build with the switch on (flag-packs.ts)
      flagPacks({ ...process.env, ...env }),
      inStylePure,
      react(),
      noPageFonts,
      noOldGrounds,
      native && welcomeArt,
      native && woff2Only,
      native && nativeEntry,
      // build.target and cssTarget become chrome74; no legacy (SystemJS) chunks, so no inline script for the CSP. The
      // polyfills are those core-js finds the code calling (modernPolyfills: true), in their own chunk run first.
      androidLegacy &&
        legacy({
          modernTargets: ANDROID_WEBVIEW,
          modernPolyfills: true,
          renderLegacyChunks: false,
          // What WebView 74 lacks and core-js has no polyfill for (AbortSignal.timeout, replaceChildren, unit numbers).
          additionalModernPolyfills: [path.resolve(here, 'src/native/android/webview74-polyfills.js')],
        }),
      androidLegacy && androidHtml,
      native && buildMark,
      androidLegacy && androidCss,
      native
        ? nativeShell
        : VitePWA({
            registerType: 'autoUpdate',
            workbox: {
              // Interface and self-hosted fonts work offline, the reciters' two photos too (jpg, 36 KB; reply 0047 §1).
              // /api/ask is a POST and is never cached.
              // The ready looks' grounds (builder/Thumbs.tsx, Talal 16 Dec §1, about 110 KB): the previews hold offline too.
              // Only these, and the art kit's four with its switch on: every webp of the app would add megabytes to the
              // first visit.
              globPatterns: ['**/*.{js,css,html,woff2,png,jpg,svg,webmanifest}', 'looks/*.webp'].concat(env.VITE_ART_KIT === 'on' ? ART_KIT : []).concat(env.VITE_THEME_INK === 'on' ? INK_ART : []),
              // The main chunk of 1.2 («سماء», the reader and the cards together) is 2.24 MB, over Workbox's 2 MiB default,
              // which fails the web build; it must stay precached, or the app would not open offline (add-on 0072-add148).
              maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
              // The large icons are fetched by the browser when installing; precaching them would add ~650 KB to the first visit.
              // The shamsa of the share images (620 KB, add-on 0072-add10 §3) is fetched when a sheet opens.
              // «رياض الصالحين» (decision 420): the book's files (1.9 MB Arabic, up to 1.5 MB a language) when the book opens.
              // The app icons' thumbnails (add-on 0072-add31 §2) are the iPhone app's settings only; the web never shows them.
              // Quran Foundation's QCF V2 page fonts (add-on 0072-add71 §2, about 94 MB): each page's font when «صفحة» shows it.
              // The Intl polyfill's chunks (intl-*, about 1.6 MB for the four languages): only where the engine lacks the
              // chosen language, so no other reader downloads them (add-on 0072-add159).
              // The languages' own files (lang-*, 421 files, 22 MB) and the pages' heavy pictures (20, 8 MB): the first visit had
              // grown from 13.4 MB (1.3) to 42.3 with them; each is kept once read or seen («langs» and «pictures» below).
              globIgnores: ['**/qcf/**', '**/mushaf/**', '**/app-icons/*.png', '**/app-icons/*.webp', '**/icons/icon-1024.png', '**/icons/icon-512.png', '**/icons/icon-maskable-512.png', '**/assets/lesson-*', '**/assets/intl-*', '**/assets/lang-*', '**/art/medallion.png', '**/assets/SkyTop-*', '**/assets/SkyViewer-*', '**/assets/riyad-book-*', ...OLD_GROUNDS],
              manifestTransforms: [(entries) => ({ manifest: entries.filter((e) => !(/^\/?assets\/.+\.(?:png|jpe?g|webp)$/.test(e.url) && e.size > PRECACHE_PICTURE_MAX) || (env.VITE_ART_KIT === 'on' && ART_KIT_FILE.test(e.url))) })],
              navigateFallbackDenylist: [/^\/api\//],
              // Prayer bells and the portion reminder (reply 0032 part E): the push and notification-click handlers.
              importScripts: ['push-sw.js'],
              runtimeCaching: [
                {
                  // The Complex's mushafs and their fonts (add-on 0072-add65, about 1.9 MB each): Hafs when «صفحة» first
                  // opens, another when chosen (its size shown first), then kept for offline reading. Their URLs carry
                  // the text's hash (?v=), so a corrected text is fetched anew. «الفروق عن حفص» (add160 §ب2) the same way. Only JSON and fonts are kept: a missing
                  // file is answered with the app's page (the Worker's single-page fallback), which must not stay.
                  urlPattern: ({ url }) => /^\/uthmani\/(fonts\/[^/]+\.ttf|[a-z]+\.json|diff\/[a-z]+-(letters|exact)\.json)$/.test(url.pathname),
                  handler: 'CacheFirst',
                  options: {
                    cacheName: 'uthmani',
                    // eight mushafs and their fonts, and the comparison files of the seven (add-on 0072-add160 §ب2)
                    expiration: { maxEntries: 40 },
                    cacheableResponse: { statuses: [200] },
                    plugins: [
                      {
                        cacheWillUpdate: async ({ response }) =>
                          response && /json|font|octet-stream/.test(response.headers.get('content-type') ?? '') ? response : null,
                      },
                    ],
                  },
                },
                {
                  // «عن المصحف» of the riwayat (scripts/qf/mushaf-assets.mjs): asked again when online, the kept copy
                  // offline. JSON and images only (a missing file is answered with the app's page, which must not stay).
                  // Not the 1439 print's header and pages: they are kept in its package (src/quran/mushaf/packages.ts),
                  // and the page fonts are no longer on this server (Talal, 5 Nov 2026: from QF's CDN, at the person's
                  // request).
                  urlPattern: ({ url }) => /^\/mushaf\/about\/(index\.json|(?!hafs-)[\w.-]+)$/.test(url.pathname),
                  handler: 'StaleWhileRevalidate',
                  options: {
                    cacheName: 'mushaf-assets',
                    expiration: { maxEntries: 80 },
                    cacheableResponse: { statuses: [200] },
                    plugins: [
                      {
                        cacheWillUpdate: async ({ response }) =>
                          response && /json|font|octet-stream|image/.test(response.headers.get('content-type') ?? '') ? response : null,
                      },
                    ],
                  },
                },
                {
                  // The tajweed spans and the word-by-word meanings (add-ons 0072-add65, 0072-add66; a few KB per sura):
                  // a sura's file when its word sheet or the colours first need it, then kept for offline. JSON only.
                  urlPattern: ({ url }) => /^\/qul\/(tajweed\/\d+|wbw\/[a-z]{2}\/\d+)\.json$/.test(url.pathname),
                  handler: 'CacheFirst',
                  options: {
                    cacheName: 'qul',
                    expiration: { maxEntries: 400 },
                    cacheableResponse: { statuses: [200] },
                    plugins: [
                      {
                        cacheWillUpdate: async ({ response }) => (response && /json/.test(response.headers.get('content-type') ?? '') ? response : null),
                      },
                    ],
                  },
                },
                {
                  // «الحديث القدسي لليوم» (add-on 0072-add236 §2; scripts/ingest/qudsi-bundle.mjs): ar.json (about 0.7 MB) and
                  // the reader's language file are read by the card on the home, and «حديث اليوم»'s hadith-day/ar.json and language
                  // file (scripts/ingest/hadith-day-bundle.mjs) likewise; kept for offline, renewed when online.
                  // JSON only (a missing file is answered with the app's page, which must not stay).
                  urlPattern: ({ url }) => /^\/(qudsi|hadith-day)\/[a-z]{2,3}\.json$/.test(url.pathname),
                  handler: 'StaleWhileRevalidate',
                  options: {
                    cacheName: 'qudsi',
                    expiration: { maxEntries: 8 },
                    cacheableResponse: { statuses: [200] },
                    plugins: [
                      {
                        cacheWillUpdate: async ({ response }) => (response && /json/.test(response.headers.get('content-type') ?? '') ? response : null),
                      },
                    ],
                  },
                },
                {
                  // Search by root's data (add-on 0072-add144 §2; scripts/ingest/roots-build.mjs): fetched when «الجذر» is
                  // first chosen, kept for offline, renewed when online. JSON only (a missing file is answered with the
                  // app's page, which must not stay).
                  urlPattern: ({ url }) => url.pathname === '/roots/roots.json',
                  handler: 'StaleWhileRevalidate',
                  options: {
                    cacheName: 'roots',
                    expiration: { maxEntries: 2 },
                    cacheableResponse: { statuses: [200] },
                    plugins: [
                      {
                        cacheWillUpdate: async ({ response }) => (response && /json/.test(response.headers.get('content-type') ?? '') ? response : null),
                      },
                    ],
                  },
                },
                {
                  // «حفص العثماني» (add-on 0072-add62 §4, 230 KB): not precached; once chosen, it stays for offline.
                  urlPattern: ({ url }) => /^\/assets\/UthmanicHafs1-Ver13-[^/]+\.ttf$/.test(url.pathname),
                  handler: 'CacheFirst',
                  options: { cacheName: 'quran-fonts', expiration: { maxEntries: 2 }, cacheableResponse: { statuses: [200] } },
                },
                {
                  // «سماء» (the sky options of «مظهر يومك»): its code only once chosen, then kept for offline; its files
                  // (/sky/*) are kept by the sky itself in Cache Storage (web/src/v2/home/sky/engine/load.ts).
                  urlPattern: ({ url }) => /^\/assets\/Sky(Top|Viewer)-[^/]+\.(js|css)$/.test(url.pathname),
                  handler: 'CacheFirst',
                  options: { cacheName: 'sky-options', expiration: { maxEntries: 8 }, cacheableResponse: { statuses: [200] } },
                },
                {
                  // The Intl polyfill loaded once (its chunks, named intl-* above) stands again offline.
                  urlPattern: ({ url }) => /^\/assets\/intl-[^/]+\.js$/.test(url.pathname),
                  handler: 'CacheFirst',
                  options: { cacheName: 'intl-polyfill', expiration: { maxEntries: 20 }, cacheableResponse: { statuses: [200] } },
                },
                {
                  // A language's files read once (lang-* above; main.tsx reads the first visit's again) stand offline.
                  urlPattern: ({ url }) => /^\/assets\/lang-[^/]+\.js$/.test(url.pathname),
                  handler: 'CacheFirst',
                  options: {
                    cacheName: 'langs',
                    expiration: { maxEntries: 60 },
                    cacheableResponse: { statuses: [200] },
                    // a file gone with an old release is answered with the app's page, which must not stay
                    plugins: [{ cacheWillUpdate: async ({ response }) => (response && /javascript/.test(response.headers.get('content-type') ?? '') ? response : null) }],
                  },
                },
                {
                  // The pages' pictures and the occasions' ornaments, kept once seen: the first visit leaves the heavy ones out.
                  urlPattern: ({ url }) => /^\/assets\/[^/]+\.(?:webp|png|jpe?g)$/.test(url.pathname),
                  handler: 'CacheFirst',
                  options: {
                    cacheName: 'pictures',
                    expiration: { maxEntries: 80 },
                    cacheableResponse: { statuses: [200] },
                    plugins: [{ cacheWillUpdate: async ({ response }) => (response && /^image\//.test(response.headers.get('content-type') ?? '') ? response : null) }],
                  },
                },
                {
                  // A lesson opened once (its chunks, named lesson-* above) opens again offline.
                  urlPattern: ({ url }) => /^\/assets\/lesson-[^/]+\.(js|css)$/.test(url.pathname),
                  handler: 'CacheFirst',
                  options: { cacheName: 'lessons', expiration: { maxEntries: 20 }, cacheableResponse: { statuses: [200] } },
                },
                {
                  // Library (Quran reader and aqeedah books): whatever was opened once stays readable offline.
                  urlPattern: ({ url }) => /^\/api\/(suras$|sura\/\d+$|passage\/|books$|book\/[a-z]+$)/.test(url.pathname),
                  handler: 'StaleWhileRevalidate',
                  options: {
                    cacheName: 'reader-api',
                    expiration: { maxEntries: 800, maxAgeSeconds: 60 * 60 * 24 * 60 },
                    cacheableResponse: { statuses: [200] },
                  },
                },
              ],
            },
            // The two grounds under the home and most pages (92 KB, in place of 640 KB of png) hold offline too.
            includeAssets: ['icons/icon-192.png', 'icons/apple-touch-icon.png', ...GROUNDS],
            includeManifestIcons: false,
            manifest: manifest as Partial<ManifestOptions>,
          }),
    ],
  }
})
