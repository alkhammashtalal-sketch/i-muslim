import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { onDemandOnAndroid } from '../../web/src/native/android/uthmani-paths'

// The size and speed budget (add-on 0072-add160 §ب12, research-1.3 idea 14; docs/PERFORMANCE.md): the code read before
// the first screen, the first screen's style sheet, and the folder the phone apps carry, each under a stated budget.
// The budget is the size measured on 12 November 2026 after the splitting (perf-1.3-0072 on integration-1.3-0072
// e9c5b747), measured again on the 1.3.1 candidate on 26 November 2026 (MEASURED below), plus 3%. A change past it fails here: split it (lazy-screens.tsx), or raise the line below with its reason
// in docs/PERFORMANCE.md. web/scripts/size-report.mjs builds the three (web, iPhone, Android) into a temporary folder,
// never web/dist. The folders' sizes count what this checkout has (public/'s data built from data/raw); the apps'
// offline copy (dist/offline, 15.0 MB from data/processed, made after vite build) is left out, as it takes minutes to
// make. Without the data the folders are smaller, never larger.

const WEB = path.resolve(__dirname, '../../web')

/** What was measured (bytes; gzip at level 9). The lines of 12 November 2026 (perf-1.3-0072, cad1a8f82: web main
 *  360,710, boot 616,315, CSS 41,048; iPhone 200,210 / 633,631 / 41,102, folder 83,916,404; Android 202,319 / 639,129 /
 *  45,992, folder 68,660,079) were measured again on the 1.3.1 candidate (dd0d37ca0 with the first screen's style sheet
 *  made one again, regfinal-1.3.1) on 26 November 2026, every byte of the growth traced to its add-on in
 *  relay/w1/0072-review-queue/final-1.3.1/budget.md (add-on 0072-add252 §3.3, the coordinator's re-baseline on that
 *  condition; decision 351). The largest items, by line:
 *  - main and before the first screen: «السماء» the default top (add220 §4, decision 260(أ)) brings the sky engine and
 *    astronomy-engine (99.7 KB rendered, ≈25 KB gzip) into the first screen, where it was a lazy chunk (SkyTop); the
 *    «يومك» cards from the widget's pieces (add220 §3: WCard, QudsiOfDay, NameWCard, PrayerCard, DayCard ≈16.8 KB gzip
 *    on the web); any language (add179/add210/add216/add231/add238 ≈8 KB); the Names' pronunciation, meaning and books
 *    (add177 §3d ≈3.6 KB); the translation-in-progress line (add241/add242/add243 ≈4.6 KB); «شاركهم الأجر» (add179 §2
 *    ≈2.4 KB); the ayah of the day as its mushaf page (add167 ≈2.8 KB); the prayer card's rawatib line (add220 §3, PrayerCard.tsx) bringing sunan.ts and
 *    sunan-friday.json, files of 1 November, from a lazy chunk into main (≈7 KB);
 *  - the first screen's CSS: wcard.css (add220 §3, +20,335 source bytes), look-settings.css (add221 §2), share-ajr.css
 *    (add179 §2), name-card.css (add177 §3d), pending.css (add241 §1), the rest smaller, cards.css 7,300 bytes less;
 *  - the apps' folders: the reviewed method-2 Muyassar (explain/, +21,938,703 bytes, add160 §أ A1 and decisions
 *    169/296–325) and hadith sharh (sharh/, +4,996,768, A2), the languages' lazy chunks (assets/, +17.8 MB: the Names'
 *    full explanation in 32 languages 8.8 MB rendered, add177 §3d tier 3; the human interface packs of add231/add238
 *    1.3 MB; Riyad, the Forty, Bulugh and Hisn meanings add177 §3أ/add178/add238), the offline qudsi and day-hadith
 *    bundles (qudsi/ +6,278,203, hadith-day/ +2,662,332, add236 §2), the share cards' art (art/cards +1,160,403,
 *    add196–add204), al-Fatiha's recitation in the prayer lesson (lessons/fatiha +584,094, add236 §2), the sky's art
 *    (sky/ +166,432, add220–add236 §4) and the band (art/band.webp +77,632, decision 265 (أ) §7). */
export const MEASURED = {
  web: { mainGzip: 444_063, bootGzip: 729_765, cssGzip: 46_829 },
  ios: { mainGzip: 235_641, bootGzip: 752_573, cssGzip: 46_908, assets: 143_592_132 }, // bootGzip 752_529 → 752_573: raised only by the measured +44 bytes on release-134 9f866a04e (iPhone before the first screen 775,150 gzip against 775,105; approved content, add-ons 0072-add282 and 0072-add283, Talal 4 Dec 11:06 and 11:18; coordinator decision, 4 Dec)
  android: { mainGzip: 238_784, bootGzip: 759_785, cssGzip: 52_229, assets: 128_364_619 }, // cssGzip 52_219 → 52_229: raised only by the measured +10 bytes on build34-1.3.1 0058e43d9 (Android first screen 53,796 gzip; approved content, Talal 1 Dec 21:01, decision 433)
} as const
/** The apps' folders, raised by Talal on 1 December 2026 21:01 (relay/w1/go.md; coordinator decision 430, build34-1.3.1
 *  cc87950c9 measured iPhone 151.9 MB, Android 136.7 MB against 147.9 / 132.2): approved content (Riyad al-Salihin,
 *  the Library, Hisn al-Muslim editions), Talal 1 Dec 21:01. iPhone 160 MB; Android by the same ratio,
 *  132.2 x 160 / 147.9 = 143.0 MB (Talal wrote «~140»; the ratio is used). Bytes, decimal MB. The trace is in
 *  relay/w1/0072-review-queue/budget34.md. */
export const FOLDER_LIMIT = { ios: 160_000_000, android: 143_000_000 } as const
/** The budget: what was measured, plus 3%. */
export const BUDGET_MARGIN = 0.03
const budget = (n: number) => Math.ceil(n * (1 + BUDGET_MARGIN))

/** The builds' own environment: not vitest's (NODE_ENV=test would build React's development code). */
function buildEnv(): NodeJS.ProcessEnv {
  const env = { ...process.env }
  for (const k of Object.keys(env)) if (k === 'NODE_ENV' || k.startsWith('VITEST') || k === 'TEST') delete env[k]
  return env
}

type Build = {
  main: { file: string; raw: number; gzip: number }
  boot: { files: number; raw: number; gzip: number }
  css: { files: string[]; raw: number; gzip: number }
  cssOrder: string[]
  assets: number
  undrawn: string[]
  ink: string[]
  v2: number
  offline: boolean
}
type Report = { web: Build; ios: Build; android: Build }

/** The style sheets a boot-css-*.ts list imports, as the build names their modules (src/…, @fontsource/…). */
function listed(file: string): string[] {
  const s = fs.readFileSync(path.join(WEB, 'src/styles', file), 'utf8')
  return [...s.matchAll(/^import '([^']+\.css)'$/gm)].map(([, p]) =>
    p.startsWith('.') ? path.relative(WEB, path.resolve(WEB, 'src/styles', p)).split(path.sep).join('/') : p,
  )
}

describe('the size budget (add-on 0072-add160 §ب12)', () => {
  // The three builds take a minute: run asynchronously, so the test worker keeps answering vitest (a synchronous child
  // process blocked it past vitest's 60 s RPC timeout, «Timeout calling onTaskUpdate», and the run exited 1).
  let report: Promise<Report> | null = null
  const get = (): Promise<Report> =>
    (report ??= promisify(execFile)(process.execPath, ['scripts/size-report.mjs', '--public'], { cwd: WEB, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, env: buildEnv() }).then(
      ({ stdout }) => JSON.parse(stdout) as Report,
    ))

  it(
    'the code before the first screen, its style sheet and the apps’ folders are within budget',
    async () => {
      const r = await get()
      const over: string[] = []
      const check = (what: string, got: number, measured: number) => {
        if (got > budget(measured)) over.push(`${what}: ${got} bytes, over the budget of ${budget(measured)} (${measured} + 3%)`)
      }
      for (const k of ['web', 'ios', 'android'] as const) {
        check(`${k} main (gzip)`, r[k].main.gzip, MEASURED[k].mainGzip)
        check(`${k} before the first screen (gzip)`, r[k].boot.gzip, MEASURED[k].bootGzip)
        check(`${k} first screen's CSS (gzip)`, r[k].css.gzip, MEASURED[k].cssGzip)
      }
      const limit = (what: string, got: number, max: number) => {
        if (got > max) over.push(`${what}: ${got} bytes, over the limit of ${max} (Talal 1 Dec 21:01)`)
      }
      limit('iPhone app folder', r.ios.assets, FOLDER_LIMIT.ios)
      limit('Android app folder', r.android.assets, FOLDER_LIMIT.android)
      expect(over).toEqual([])
    },
    900_000,
  )

  it(
    'the first screen has one style sheet, its modules in the order of boot-css-web.ts / boot-css-native.ts (the cascade as it was)',
    async () => {
      const r = await get()
      for (const k of ['web', 'ios', 'android'] as const) expect(r[k].css.files, k).toHaveLength(1)
      expect(r.web.cssOrder).toEqual(listed('boot-css-web.ts'))
      expect(r.ios.cssOrder).toEqual(listed('boot-css-native.ts'))
      expect(r.android.cssOrder).toEqual(listed('boot-css-native.ts'))
    },
    600_000,
  )

  it('the two pictures no build draws are in neither app, and nothing built asks for them, on the web either (final-review-1224 أ5); both stay in the repository', async () => {
    // named here too, or a name dropped from the list would bring its megabytes back unseen (review-size-1224 §1). A build
    // that draws B5 again, asked for or made the default (welcome/design.ts), keeps its painting, and is seen below
    const TWO = ['welcome-B5.webp', 'card-art-B4.webp']
    expect(fs.readFileSync(path.join(WEB, 'vite.config.ts'), 'utf8')).toContain(`const UNDRAWN_ART = ['${TWO.join("', '")}']`)
    const r = await get()
    for (const k of ['web', 'ios', 'android'] as const) {
      // welcome-B5's address is still written twice: in the table of the two welcomes (welcome/design.ts), of which the build
      // draws the other, and in the share cards, behind the development server's switch, which returns false in a build
      const files = r[k].undrawn.filter((u) => u.endsWith(': the file itself'))
      const asked = r[k].undrawn.filter((u) => !files.includes(u)).map((u) => u.replace(/^[^:]+: /, '').replace(/["'`]/g, '`'))
      expect(asked.sort(), `${k}: ${r[k].undrawn.join(' | ')}`).toEqual(['b5:{src:`/art/', 'never asked for'])
      expect(files.sort(), k).toEqual(k === 'web' ? TWO.map((f) => `art/${f}: the file itself`).sort() : [])
    }
    for (const f of TWO) expect(fs.existsSync(path.join(WEB, 'public/art', f)), f).toBe(true)
  })

  it('the store’s builds carry no file of «حبر» while its switch is off there (review-ink-1226.md, «before the store»)', async () => {
    const r = await get()
    const flags = JSON.parse(fs.readFileSync(path.join(WEB, 'release-flags.json'), 'utf8')) as { ships: 'store' | 'premium' } & Record<'store' | 'premium', Record<string, string>>
    const on = flags[flags.ships].VITE_THEME_INK === 'on'
    for (const k of ['web', 'ios', 'android'] as const) {
      // (the same count sees the first look's files)
      expect(r[k].v2, k).toBeGreaterThan(100)
      if (on) expect(r[k].ink, k).toContain('src/theme/ink-runtime.ts')
      else expect(r[k].ink, k).toEqual([])
    }
  }, 900_000)

  it('the main chunk is the app’s own code, not a lesson’s name (the web precache leaves lesson-* out)', async () => {
    const r = await get()
    expect(r.web.main.file).toMatch(/^assets\/index-/)
    expect(r.ios.main.file).toMatch(/^assets\/main-/)
    expect(r.android.main.file).toMatch(/^assets\/main-/)
  })
})

describe('what loads when first opened (lazy-screens.tsx)', () => {
  const read = (p: string) => fs.readFileSync(path.join(WEB, p), 'utf8')
  it('App.tsx loads the screens and sheets off the first screen with lazy(), never statically', () => {
    const app = read('src/App.tsx')
    for (const m of ['./components/About', './library/Books', './quran/Quran', './v2/hadith/HadithPage', './v2/daily/ToolsView', './v2/daily/TodayView', './starter/StarterStep', './components/Sheets', './v2/answer/SourceSheets', './trust/HowFound', './starter/StarterSheet', './components/Cards', './offline-search/OfflineCard']) {
      expect(app, m).toContain(`import('${m}')`)
      expect(app, m).not.toMatch(new RegExp(`^import [^\\n]* from '${m.replace(/[./]/g, '\\$&')}'`, 'm'))
    }
    // the welcome and the first screen stay static
    for (const m of ['./v2/welcome/Welcome', './v2/home/Home', './v2/home/AskCard', './v2/lang/LangPicker']) expect(app).toMatch(new RegExp(`from '${m.replace(/[./]/g, '\\$&')}'`))
  })
  it('a daily tool opens without the Mushaf’s reader or the cards’ drawing code: nothing in its static imports leads to them', () => {
    const src = path.join(WEB, 'src')
    const file = (from: string, to: string) => ['', '.ts', '.tsx', '/index.ts', '/index.tsx'].map((x) => path.resolve(path.dirname(from), to) + x).find((p) => fs.existsSync(p) && fs.statSync(p).isFile())
    const reach = (entry: string) => {
      const seen = new Set([path.join(src, entry)])
      for (const f of seen) {
        if (!/\.tsx?$/.test(f)) continue
        for (const m of fs.readFileSync(f, 'utf8').matchAll(/^(?:import|export) (?!type\b)(?:[^'"\n;]*? from )?['"](\.[^'"]+)['"]/gm)) {
          const to = file(f, m[1])
          if (to) seen.add(to)
        }
      }
      return [...seen].map((f) => path.relative(src, f))
    }
    for (const entry of ['v2/daily/TodayView.tsx', 'v2/daily/mawaqif/Mawaqif.tsx', 'v2/daily/adhkar/QuranBox.tsx']) {
      const all = reach(entry)
      expect(all.length, entry).toBeGreaterThan(10)
      for (const heavy of ['quran/SuraView.tsx', 'quran/AyahSheet.tsx', 'v2/cards/draw.ts']) expect(all, `${entry} → ${heavy}`).not.toContain(heavy)
    }
    // and none of the light tools brings the adhkar's words with it
    expect(reach('v2/daily/TodayView.tsx')).not.toContain('v2/daily/mawaqif/Words.tsx')
  })
  it('the web’s first visit downloads the interface, not every language and painting; each is kept once read', () => {
    const vite = read('vite.config.ts')
    expect(vite).toContain("'assets/lang-[name]-[hash].js'")
    expect(vite).toContain("'**/assets/lang-*'")
    expect(vite).toMatch(/manifestTransforms: .*PRECACHE_PICTURE_MAX/)
    for (const name of ['langs', 'pictures']) expect(vite).toContain(`cacheName: '${name}'`)
    expect(read('src/main.tsx')).toMatch(/controllerchange[\s\S]{0,120}lang-/)
  })
  it('the warm-up reads code only, after the first screen, and never the network', () => {
    const s = read('src/lazy-screens.tsx')
    expect(s).toMatch(/WARM_AFTER_MS = 4000/)
    expect(s).not.toMatch(/fetch\(/)
  })
})

describe('the Android app’s riwayat on request (uthmani-paths.ts)', () => {
  it('Hafs and the index stay in the app; the other riwayat, their fonts and the comparisons come on request', () => {
    expect(onDemandOnAndroid('uthmani/index.json')).toBe(false)
    expect(onDemandOnAndroid('uthmani/hafs.json')).toBe(false)
    expect(onDemandOnAndroid('uthmani/fonts/KFGQPC-Hafs-V30.ttf')).toBe(false)
    expect(onDemandOnAndroid('uthmani/warsh.json')).toBe(true)
    expect(onDemandOnAndroid('uthmani/fonts/UthmanicSousi-V20.ttf')).toBe(true)
    expect(onDemandOnAndroid('uthmani/diff/warsh-exact.json')).toBe(true)
    expect(onDemandOnAndroid('mushaf/about/index.json')).toBe(false)
    expect(onDemandOnAndroid('qul/index.json')).toBe(false)
  })
  it('the iPhone and the web keep fetching them from the app itself; Android alone goes through its loader', () => {
    const f = fs.readFileSync(path.join(WEB, 'src/quran/uthmani-fetch.ts'), 'utf8')
    expect(f).toMatch(/isAndroid\(\) \? import\('\.\.\/native\/android\/uthmani-remote'\)[^:]+: fetch\(url\)/)
    const vite = fs.readFileSync(path.join(WEB, 'vite.config.ts'), 'utf8')
    expect(vite).toMatch(/if \(androidLegacy\) \{\n\s+const walk[\s\S]{0,400}onDemandOnAndroid\(/)
  })
  it('the server lets the Android app (https://localhost) read /uthmani/*', () => {
    const h = fs.readFileSync(path.join(WEB, 'public/_headers'), 'utf8')
    expect(h).toMatch(/\/uthmani\/\*\n {2}Access-Control-Allow-Origin: \*/)
  })
})
