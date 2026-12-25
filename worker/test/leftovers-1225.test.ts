// Small things left by the reviews of 25 December (branch leftovers-1225):
//   - Android's back button on «يتوفر إصدار جديد» is its «لاحقًا»: the app went to the background and the page stood there
//     at the return (web/src/native/android/back.ts; android-back-1210.test.ts holds the button's own rules);
//   - a style written on an element is read by Android 10's web view as it stands (Chrome 74: android-css74.ts lowers the
//     style sheets alone), so no logical inset there, and no overflow-wrap: anywhere without the older word for it.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = path.resolve(import.meta.dirname, '../../web/src')
const read = (f: string) => fs.readFileSync(path.join(SRC, f), 'utf8')

describe('Android’s back on «يتوفر إصدار جديد»', () => {
  const page = read('v2/update/UpdatePrompt.tsx')
  it('back.ts asks for that page and its «لاحقًا» by their classes, which the page carries, the second only in the kind that has it', () => {
    const back = read('native/android/back.ts')
    expect(back).toContain("document.querySelector<HTMLElement>('.up-page')")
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
