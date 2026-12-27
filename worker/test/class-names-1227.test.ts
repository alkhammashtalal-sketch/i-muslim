// One class name, one sheet (27 December 2026). A sheet stays read after its page is left, so a name that two features both use styles the
// other's page from then on. The mosques' page was `.mp`, a page of the mushaf, whose `overflow: hidden` took its scroll and its fixed head
// where the mushaf's sheet came last; its `.mp-line` put a frame round every line of the mushaf once the mosques had been opened; and the
// sheet of «اقرأ المزيد» changed the names' list behind it. So a class that stands alone in a rule (`.name {`) is one sheet's, but for
// those written here.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = path.resolve(import.meta.dirname, '../../web/src')
const walk = (d: string): string[] =>
  fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.css') ? [path.join(d, e.name)] : []))

/** The selectors of a list, parted at its own commas and not at those within `:is(…)`. */
function parts(list: string): string[] {
  const out = ['']
  let depth = 0
  for (const c of list) {
    if (c === '(') depth++
    if (c === ')') depth--
    if (c === ',' && !depth) out.push('')
    else out[out.length - 1] += c
  }
  return out.map((s) => s.trim())
}
/** The classes a sheet has rules for with nothing before or after them, or with themselves alone (`.nm-q + .nm-q`). */
export function alone(css: string): Set<string> {
  const out = new Set<string>()
  for (const m of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{};]+)\{/g)) for (const s of parts(m[1])) {
    const c = /^\.([A-Za-z][\w-]*)(?: [+~] \.\1)?$/.exec(s)
    if (c) out.add(c[1])
  }
  return out
}

/** The same thing in two sheets of one feature, or one thing on two pages, written so on purpose. This list only grows shorter. */
const SHARED: Record<string, string> = {
  // the app’s column
  column: 'styles/app.css + styles/v2-shell.css',
  // the date’s card
  'day-date': 'v2/home/home.css + v2/home/sky.css',
  // the prayer times’ table
  'dt-next-ends': 'v2/daily/prayer-now.css + v2/daily/today.css',
  'dt-sunan-fard': 'v2/daily/prayer-now.css + v2/daily/today.css',
  'dt-time-at': 'v2/daily/prayer-now.css + v2/daily/today.css',
  'dt-time-name': 'v2/daily/prayer-now.css + v2/daily/today.css',
  // the home’s line of the next prayer
  'dt-nextline': 'v2/daily/today.css + v2/home/home.css',
  // a hadith’s grade, in an answer and on its page (hadith.css says how they meet)
  'hd-grade-line': 'v2/answer/hadith-box.css + v2/hadith/hadith.css',
  // the lessons’ frame, whose sheet is read inside its own shadow tree
  'ik-frame': 'theme/kit/kit.css + theme/lessons/frame-shadow.css',
  'ik-frame-in': 'theme/kit/kit.css + theme/lessons/frame-shadow.css',
  // the name’s card and its light
  nc: 'v2/daily/names/name-card.css + v2/daily/names/time-light.css',
  // the list of the surahs
  'reader-index': 'quran/quran.css + v2/reading/display.css',
  // a passage’s box, the same rule in two chunks
  'segment-box': 'library/library.css + trust/trust.css',
  // the tools’ chips
  'tool-chip': 'v2/daily/adhkar/virtue.css + v2/daily/tools.css',
  // the talk of «اسأل»
  turn: 'styles/app.css + v2/answer/answer.css',
  turns: 'styles/app.css + v2/answer/answer.css',
  // the looks’ own rows, fitted in the settings’ sheet
  'v2-build-entry': 'components/settings-fit.css + v2/home/sky/look-settings.css',
  'v2-build-hint': 'components/settings-fit.css + v2/home/sky/look-settings.css',
  'v2-build-row': 'components/settings-fit.css + v2/home/sky/look-settings.css',
  // the home
  'v2-home': 'v2/home/home.css + v2/home/yourday/yourday.css',
}

describe('a class name is one sheet’s', () => {
  it('no two sheets have a rule for the same class alone, but those named', () => {
    const by = new Map<string, string[]>()
    for (const f of walk(SRC)) for (const c of alone(fs.readFileSync(f, 'utf8'))) by.set(c, [...(by.get(c) ?? []), path.relative(SRC, f)])
    const two = Object.fromEntries([...by].filter(([, f]) => f.length > 1).map(([c, f]) => [c, f.sort().join(' + ')]))
    expect(two).toEqual(SHARED)
  })

  it('a page’s own class (PremiumPage, InkPage) is no other feature’s: what is written under it is seldom the class alone', () => {
    const tsx = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? tsx(path.join(d, e.name)) : e.name.endsWith('.tsx') ? [path.join(d, e.name)] : []))
    const sheets = walk(SRC).map((f) => [path.relative(SRC, f), alone(fs.readFileSync(f, 'utf8'))] as const)
    const seen: string[] = []
    const taken: string[] = []
    for (const f of tsx(SRC))
      for (const m of fs.readFileSync(f, 'utf8').matchAll(/<(?:PremiumPage|InkPage)\b[^>]*?\bclassName=(?:"([^"]+)"|\{`([^`$]+))/g))
        for (const c of (m[1] ?? m[2]).trim().split(/\s+/)) {
          seen.push(c)
          // (its own sheet stands beside it)
          for (const [s, names] of sheets) if (names.has(c) && path.dirname(s) !== path.dirname(path.relative(SRC, f))) taken.push(`${path.relative(SRC, f)}: .${c} in ${s}`)
        }
    expect(seen).toContain('msq')
    expect(seen.length).toBeGreaterThan(10)
    expect(taken).toEqual([])
  })

  it('reads a list by its own commas', () => {
    expect([...alone('.a, .b .c, :is(.d, .e) > .f, .g:hover { color: red } @media (x) { .h { top: 0 } } /* .i { */ .j.k {} .l + .l, .m + .n {}')]).toEqual(['a', 'h', 'l'])
  })
})
