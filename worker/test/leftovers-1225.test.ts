// Small things left by the reviews of 25 December (branch leftovers-1225):
//   - Android's back button on «يتوفر إصدار جديد» is its «لاحقًا»: the app went to the background and the page stood there
//     at the return (web/src/native/android/back.ts; android-back-1210.test.ts holds the button's own rules);
//   - a style written on an element is read by Android 10's web view as it stands (Chrome 74: android-css74.ts lowers the
//     style sheets alone), so no logical inset there, and no overflow-wrap: anywhere without the older word for it.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { namesPlan } from '../../web/src/v2/daily/shortcuts/names-fit'

const SRC = path.resolve(import.meta.dirname, '../../web/src')
const read = (f: string) => fs.readFileSync(path.join(SRC, f), 'utf8')

describe('Android’s back on «يتوفر إصدار جديد»', () => {
  const page = read('v2/update/UpdatePrompt.tsx')
  it('back.ts asks for that page and its «لاحقًا» by their classes, which the page carries, the second only in the kind that has it', () => {
    const back = read('native/android/back.ts')
    expect(back).toContain("[...document.querySelectorAll<HTMLElement>('.up-page')].pop()")
    expect(back).toContain("update.querySelector<HTMLElement>('.up-later')")
    // before every other layer's mark: whatever stands open under the page is not touched
    expect(back.indexOf("'.up-page'")).toBeLessThan(back.indexOf("'[data-back]'"))
    expect(page).toContain('className={`up-page${')
    // that button closes the page and is remembered as «لاحقًا»
    expect(page).toMatch(/\{shown\.kind === 'normal' && \(\s*<button type="button" className="up-later" onClick=\{onLater\}/)
    expect(page).toMatch(/onLater=\{\(\) => \{\s*markLater\(\)\s*setShown\(null\)/)
  })
  it('back.ts presses the button a mark names (the builder’s own arrow)', () => {
    expect(read('native/android/back.ts')).toMatch(/dataset\?\.back\?\.startsWith\('\.'\) \? over\.querySelector<HTMLElement>\(over\.dataset\.back\) : null\s*if \(arrow\) return arrow\.click\(\)/)
  })
})

describe('styles written on an element, by Android 10’s web view (Chrome 74)', () => {
  const files = (fs.readdirSync(SRC, { recursive: true }) as string[]).filter((f) => f.endsWith('.tsx'))
  const styles = files.flatMap((f) => [...read(f).matchAll(/style=\{\{([^}]*)\}/g)].map((m) => [f, m[1]] as const))
  it('reads the styles of many files', () => expect(new Set(styles.map(([f]) => f)).size).toBeGreaterThan(40))
  it('no logical inset (Chrome 87)', () => {
    expect(styles.filter(([, s]) => /\binset(?:Inline|Block)/.test(s))).toEqual([])
    // the whole sky's track, from the page's own starting side: the right in Arabic
    expect(read('v2/home/sky/viewer/SkyWhole.tsx')).toContain("const start = dir === 'rtl' ? 'right' : 'left'")
  })
  it('overflow-wrap: anywhere (Chrome 80) with word-break: break-word beside it', () => {
    const wraps = styles.filter(([, s]) => /overflowWrap: *'anywhere'/.test(s))
    expect(wraps.length).toBeGreaterThan(0)
    expect(wraps.filter(([, s]) => !/wordBreak: *'break-word'/.test(s))).toEqual([])
  })
})

describe('the names under the circles: no word broken inside itself (names-fit.ts)', () => {
  const never = () => {
    throw new Error('measured for nothing')
  }
  it('as they are where every word fits; a little smaller, all of them, down to 85 %; past that two to a row', () => {
    expect(namesPlan(1, never)).toEqual({ wide: false, fit: 1 })
    expect(namesPlan(0.9726, never)).toEqual({ wide: false, fit: 0.972 })
    expect(namesPlan(0.85, never)).toEqual({ wide: false, fit: 0.85 })
    expect(namesPlan(0.62, () => 1)).toEqual({ wide: true, fit: 1 })
    expect(namesPlan(0.3, () => 0.71)).toEqual({ wide: true, fit: 0.71 })
  })
  it('every look’s name takes that size, and two to a row come after the narrow phone’s three', () => {
    for (const f of ['v2/daily/shortcuts/shortcuts.css', 'v2/home/wcard/wcard.css', 'v2/home/mihrab/mihrab.css', 'v2/home/codex/codex.css', 'v2/home/glass/sky1.css', 'v2/home/glass/arc.css']) {
      const rules = [...read(f).matchAll(/\.sc-label \{([^}]*)\}/g)].map((m) => m[1]).filter((r) => /font(-size)?:/.test(r))
      expect(rules.length, f).toBeGreaterThan(0)
      for (const r of rules) expect(r, f).toMatch(/font(-size)?: [^;]*calc\([\d.]+(rem|px) \* var\(--sc-fit, 1\)\)/)
    }
    const css = read('v2/daily/shortcuts/shortcuts.css')
    expect(css.indexOf('.sc-grid.is-wide')).toBeGreaterThan(css.indexOf('repeat(3, minmax(0, 1fr))'))
    // the narrow phone hides its fourth only where three stand to a row
    expect(read('v2/home/yourday/yourday.css')).toContain('.sc-grid.is-first-row:not(.is-wide) > :nth-child(n + 4)')
  })
})

// CLAUDE.md §8: «لا كرت داخل كرت». An occasion's hadith that did not arrive showed its card inside the page's own (the iPhone's pictures
// of 25 December, a build with none of the texts).
describe('a hadith that did not arrive on an occasion’s page', () => {
  it('is said on the page’s card, in the hadith’s own place, with no frame of its own; elsewhere in a card as before', () => {
    expect(read('v2/daily/ToolParts.tsx')).toMatch(/export function Failed\(\{ onRetry, className = 'tool-card pad' \}[^]*?<div className=\{className\} role="alert">/)
    const page = read('v2/daily/reminders/OccasionPage.tsx')
    expect(page).toContain('<Failed className="occ-hadith" ')
    expect(page.match(/<Failed /g)).toHaveLength(1)
    expect(page).toMatch(/<section className="tool-card pad" data-testid="occasion-page"[^]*?<OneHadith /)
  })
})
