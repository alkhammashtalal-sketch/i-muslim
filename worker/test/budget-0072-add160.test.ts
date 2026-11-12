import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { onDemandOnAndroid } from '../../web/src/native/android/uthmani-paths'

// The size and speed budget (add-on 0072-add160 §ب12, research-1.3 idea 14; docs/PERFORMANCE.md): the code read before
// the first screen, the first screen's style sheet, and the folder the phone apps carry, each under a stated budget.
// The budget is the size measured on 12 November 2026 after the splitting (perf-1.3-0072 on integration-1.3-0072
// e9c5b747), plus 3%. A change past it fails here: split it (lazy-screens.tsx), or raise the line below with its reason
// in docs/PERFORMANCE.md. web/scripts/size-report.mjs builds the three (web, iPhone, Android) into a temporary folder,
// never web/dist. The folders' sizes count what this checkout has (public/'s data built from data/raw); the apps'
// offline copy (dist/offline, 15.0 MB from data/processed, made after vite build) is left out, as it takes minutes to
// make. Without the data the folders are smaller, never larger.

const WEB = path.resolve(__dirname, '../../web')

/** What was measured (bytes; gzip at level 9), 12 November 2026. The main and before-the-first-screen lines lowered the
 *  same day when the share cards' builder sheet left the first screen (v2/cards/LazyCardsSheet.tsx): web main 396,290 →
 *  360,710 and boot 662,665 → 616,315; iPhone 193,669 → 193,217 and 676,711 → 633,631; Android 195,807 → 195,313 and
 *  682,992 → 639,129. The style sheets and the folders kept their lines. */
export const MEASURED = {
  web: { mainGzip: 360_710, bootGzip: 616_315, cssGzip: 41_048 },
  // The apps' main lines raised once after ب10 (one adhkar page, merge c37fd3c9): the bundler folded into the main chunk
  // a shared file the first screen already read, so main grew (iPhone 193,217 → 200,210, Android 195,313 → 202,319) and
  // the code before the first screen did not (docs/PERFORMANCE.md). Its own boot line stays the lower one.
  ios: { mainGzip: 200_210, bootGzip: 633_631, cssGzip: 41_102, assets: 83_916_404 },
  android: { mainGzip: 202_319, bootGzip: 639_129, cssGzip: 45_992, assets: 68_660_079 },
} as const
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
  let report: Report | null = null
  const get = (): Report => {
    report ??= JSON.parse(
      execFileSync(process.execPath, ['scripts/size-report.mjs', '--public'], { cwd: WEB, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'], env: buildEnv() }),
    ) as Report
    return report
  }

  it(
    'the code before the first screen, its style sheet and the apps’ folders are within budget',
    () => {
      const r = get()
      const over: string[] = []
      const check = (what: string, got: number, measured: number) => {
        if (got > budget(measured)) over.push(`${what}: ${got} bytes, over the budget of ${budget(measured)} (${measured} + 3%)`)
      }
      for (const k of ['web', 'ios', 'android'] as const) {
        check(`${k} main (gzip)`, r[k].main.gzip, MEASURED[k].mainGzip)
        check(`${k} before the first screen (gzip)`, r[k].boot.gzip, MEASURED[k].bootGzip)
        check(`${k} first screen's CSS (gzip)`, r[k].css.gzip, MEASURED[k].cssGzip)
      }
      check('iPhone app folder', r.ios.assets, MEASURED.ios.assets)
      check('Android app folder', r.android.assets, MEASURED.android.assets)
      expect(over).toEqual([])
    },
    900_000,
  )

  it(
    'the first screen has one style sheet, its modules in the order of boot-css-web.ts / boot-css-native.ts (the cascade as it was)',
    () => {
      const r = get()
      for (const k of ['web', 'ios', 'android'] as const) expect(r[k].css.files, k).toHaveLength(1)
      expect(r.web.cssOrder).toEqual(listed('boot-css-web.ts'))
      expect(r.ios.cssOrder).toEqual(listed('boot-css-native.ts'))
      expect(r.android.cssOrder).toEqual(listed('boot-css-native.ts'))
    },
    600_000,
  )

  it('the main chunk is the app’s own code, not a lesson’s name (the web precache leaves lesson-* out)', () => {
    const r = get()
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
