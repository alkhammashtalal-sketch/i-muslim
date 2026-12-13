// The times page's own bell tap (web/src/v2/daily/PrayerTimes.tsx toggleBell), run the way React runs it, for the
// fake-clock run's scenario 15 and its unit (fakeclock-fix-140.test.ts). There is no DOM in these tests, so the page is
// not rendered: the function's text is taken from the file as it is on the branch and compiled with esbuild. Each render
// gives the button a closure over that render's `push`; setPush draws the page again, so a tap after it sees the new
// state, and a tap before it still sees the old one (two taps within 300 ms, the second before the first answered).
import fs from 'node:fs'
import path from 'node:path'
import { transformSync } from 'esbuild'

type Prefs = { bells: string[]; ward: boolean }
type Result = string
export type BellPageDeps = {
  /** push.ts, as loaded now (a cold launch loads it again). */
  push: () => {
    applyAlerts: (next: never, ctx: never) => Promise<Result>
    loadPushPrefs: () => Prefs
    tapBell?: (n: never, ctx: never) => Promise<{ r: Result; next: Prefs }>
  }
  place: () => unknown
  method: string
  prefs: { asr: string; adjust?: Record<string, number> }
  lang: string
}

const ROOT = path.resolve(import.meta.dirname, '../..')
const NAMES = ['push', 'setPush', 'setBellMsg', 'applyAlerts', 'tapBell', 'loadPushPrefs', 'isNative', 'window', 'CustomEvent', 'SHEET_EVENT', 'deniedIn', 's', 'place', 'method', 'prefs', 'lang'] as const

/** The page's toggleBell source, from `const toggleBell` to the line after it. */
export function toggleBellSource(): string {
  const src = fs.readFileSync(path.join(ROOT, 'web/src/v2/daily/PrayerTimes.tsx'), 'utf8')
  const from = src.indexOf('const toggleBell = async')
  const to = src.indexOf('const state = useMemo(', from)
  if (from < 0 || to < 0) throw new Error('PrayerTimes.tsx: toggleBell not found')
  return src.slice(from, to)
}

/** The page mounted with `initial` (else what is saved), and its bell button. */
export function bellPage(deps: BellPageDeps, initial?: Prefs) {
  const js = transformSync(toggleBellSource(), { loader: 'ts' }).code
  const make = new Function(...NAMES, `${js}\nreturn toggleBell`) as (...a: unknown[]) => (n: string) => Promise<void>
  const words = { bellDenied: 'denied', bellDeniedApp: 'denied (app)', bellNoPlace: 'no place', bellError: 'error' }
  let push: Prefs = initial ?? deps.push().loadPushPrefs()
  let msg: string | null = null
  let sheets = 0
  const win = { dispatchEvent: () => ((sheets += 1), true) }
  const render = (): ((n: string) => Promise<void>) => {
    const p = deps.push()
    return make(
      push,
      (next: Prefs) => {
        push = next
        tap = render()
      },
      (m: string | null) => {
        msg = m
      },
      p.applyAlerts,
      p.tapBell,
      p.loadPushPrefs,
      () => true,
      win,
      globalThis.CustomEvent ?? class {},
      'muslim:adhan-sheet',
      () => 'app',
      words,
      deps.place(),
      deps.method,
      deps.prefs,
      deps.lang,
    )
  }
  let tap = render()
  return {
    /** A tap on the bell of `n`, with the closure of the render on screen now. */
    tap: (n: string) => tap(n),
    get push() {
      return push
    },
    get msg() {
      return msg
    },
    get sheets() {
      return sheets
    },
  }
}
