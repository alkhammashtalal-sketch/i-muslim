// The visual audit over every built language (add-on 0072-add158 §2.2; report in
// relay/w1/0072-review-queue/visual-158): the layout fixes it made, each held here so it cannot return, and the audit's
// own rules (the frame after a resize, the digits of Kurdish and Filipino) that keep its findings true.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const WEB = path.resolve(import.meta.dirname, '../../web')
const read = (p: string) => fs.readFileSync(path.join(WEB, p), 'utf8')
const rule = (css: string, sel: string) => {
  const at = css.indexOf(`\n${sel} {`)
  expect(at, sel).toBeGreaterThanOrEqual(0)
  return css.slice(at, css.indexOf('}', at))
}

describe('layout fixes found in the languages beyond the first three', () => {
  it('«آخر فحص» in the sources wraps inside itself where a line cannot hold it (Swahili at 320 pushed the page sideways)', () => {
    const css = read('src/v2/sources/sources.css')
    expect(rule(css, '.sr-follow > div')).toMatch(/min-width: 0;/)
    const checked = rule(css, '.sr-checked')
    expect(checked).toMatch(/display: inline-block;/)
    expect(checked).toMatch(/max-width: 100%;/)
    expect(checked).not.toMatch(/white-space: nowrap/)
  })
  it('a segment button is 44 wide at least (the tasbih «33» beside the Hausa «Babu iyaka» was 42 at 375)', () => {
    const css = read('src/v2/daily/tools.css')
    // a strut of 20 inside its 12 + 12 of padding; no min-width, which let the Indonesian «Tanpa batas» shrink below its text
    expect(rule(css, '.tool-seg button')).toMatch(/padding: 0 12px;/)
    expect(rule(css, '.tool-seg button')).not.toMatch(/min-width/)
    const strut = rule(css, '.tool-seg button::before')
    expect(strut).toMatch(/content: '';\s+display: block;\s+width: 20px;\s+height: 0;/)
  })
  it('the floating bar breaks its longest one-word label where the three cannot fit (Malayalam «About» at «كبير» on 320)', () => {
    const app = read('src/App.tsx')
    expect(app).toContain('if (nav.scrollWidth > nav.clientWidth + 1) {')
    expect(app).toContain("(nav.dataset.tight = ''), (long.dataset.long = '')")
    const css = read('src/styles/v2-shell.css')
    expect(rule(css, '.v2-nav[data-tight] a')).toMatch(/flex: none;\s+width: min-content;/)
    expect(rule(css, '.v2-nav[data-tight] a[data-long]')).toMatch(/flex: 1 1 auto;\s+width: auto;\s+min-width: 0;[\s\S]*word-break: break-word;\s+overflow-wrap: anywhere;/)
  })
  it('a meaning and the starter’s stories line break a word longer than the line (Malayalam at «كبير» on 320)', () => {
    expect(rule(read('src/styles/app.css'), '.translation')).toMatch(/overflow-wrap: break-word;/)
    expect(rule(read('src/starter/starter.css'), '.ss-stories-intro')).toMatch(/overflow-wrap: break-word;/)
  })
  it('Japanese keeps the full width of its punctuation (Chrome’s trim ran a line ending in «。」» 6 px past its box)', () => {
    expect(read('src/styles/app.css')).toMatch(/\n:lang\(ja\) \{\n  text-spacing-trim: space-all;\n\}/)
  })
  it('the sura link in the adhkar is 44 wide while it holds the sura number alone (18 wide before the names load)', () => {
    expect(rule(read('src/v2/daily/tools.css'), '.dhikr-sura-name')).toMatch(/min-width: 44px;/)
  })
})

describe('dates in a language Chrome and its web view lack', () => {
  it('Pashto, Hausa, Somali and Bosnian have a stand-in (they fell to the phone’s language, Pashto in Latin digits)', () => {
    const src = read('src/i18n/digits.ts')
    expect(src).toContain("const NEAREST: Record<string, string> = { ckb: 'ar-IQ', yo: 'en', az: 'en', ps: 'fa-AF', ha: 'en', so: 'en', bs: 'en' }")
  })
  it('the audit checks each language’s calendar heading and weekdays (the dates part, on by default)', () => {
    const spec = read('e2e/v2-0072-visual-audit.spec.ts')
    expect(spec).toContain("process.env.AUDIT_PARTS ?? 'geometry,large,press,dates'")
    expect(spec).toContain("if (PARTS.includes('dates'))")
  })
})

describe('the audit measures the layout the page settles on', () => {
  it('waits for two frames after each resize before measuring, in the three specs that resize', () => {
    expect(read('e2e/helpers/frames.ts')).toContain('requestAnimationFrame(() => requestAnimationFrame(')
    for (const spec of ['e2e/v2-0072-visual-audit.spec.ts', 'e2e/langs-lessons-0072-add157.spec.ts', 'e2e/langs-cards-0072-add157.spec.ts']) {
      const s = read(spec)
      expect(s, spec).toContain("import { frames } from './helpers/frames'")
      expect(s, spec).toMatch(/setViewportSize[\s\S]{0,120}await frames\(page\)/)
    }
  })
  it('counts a line wider than its box only where a letter runs out, not a space hanging at its end (Japanese «　»)', () => {
    const c = read('e2e/fit-check.ts')
    expect(c).toContain('if (/\\s/.test(t[i])) continue')
    expect(c).toContain('if (!ink) continue')
  })
  it('reads Central Kurdish in its Arabic digits and Kurdish and Filipino by their tags (ckb, fil)', () => {
    const c = read('e2e/visual-audit-check.ts')
    expect(c).toContain("ku: 'arab'")
    expect(c).toContain("const TAG: Record<string, string> = { ku: 'ckb', tl: 'fil' }")
  })
})
