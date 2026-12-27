// What Android 10's web view is given in place of the isolating marks it does not know (src/native/android/webview74-polyfills.js):
// each line the app writes with them, laid by this browser once with the marks and once as the old web view gets it. Every letter
// and digit stands at the same place, in a page of either direction. (An embedding read «200–1 آل عمران» for «آل عمران 1–200».)
//   npx playwright test e2e/isolates-74-1227.spec.ts --project mobile
import fs from 'node:fs'
import { expect, test } from '@playwright/test'

test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'one engine is enough'))
const POLYFILLS = fs.readFileSync(new URL('../src/native/android/webview74-polyfills.js', import.meta.url), 'utf8')
const [I, L, R, END] = ['\u2068', '\u2066', '\u2067', '\u2069']
const name = (s: string) => `${I}${s}${END}`
const LINES: Record<'ltr' | 'rtl', string[]> = {
  ltr: [
    `Qibla ${L}244°${END}`,
    `Riyadh, cloudy ${L}12°${END}`,
    `${name('آل عمران')} 1–200`,
    `${name('البقرة')} 142 – ${name('النساء')} 23`,
    `From ${name('الفاتحة')} 1 to ${name('البقرة')} 141`,
    `${name('البقرة')} · 255 · page 42`,
    `Surah ${name('Al-Fatiha')}, 7 ayat`,
    `${name('سورة الكهف')} (18)`,
  ],
  rtl: [
    `القبلة ${R}٢٤٤°${END}`,
    `الرياض، غائم ${R}١٢°${END}`,
    `${name('آل عمران')} ١–٢٠٠`,
    `من ${name('الفاتحة')} ١ إلى ${name('البقرة')} ١٤١`,
    `${name('البقرة')} · ٢٥٥ · صفحة ٤٢`,
    `سورة ${name('Al-Fatiha')}، ٧ آيات`,
    `${name('Mishary Alafasy')} · ٣`,
    `قبلہ ${R}۲۴۴°${END}`,
  ],
}
for (const dir of ['ltr', 'rtl'] as const)
  test(`the same places with the marks and without them (${dir})`, async ({ page }) => {
    await page.setContent(`<!doctype html><html dir="${dir}"><meta charset="utf-8"><body style="font:20px sans-serif;width:600px"><p id="known"></p><p id="given"></p></body></html>`)
    const seen = await page.evaluate(
      ([code, lines]) => {
        // the lines as this browser knows them, before the fill-in is in
        const known = lines.map((t) => document.createTextNode(t))
        const supports = CSS.supports.bind(CSS)
        CSS.supports = ((p: string, v?: string) => (p === 'color' && v === 'revert' ? false : v === undefined ? supports(p) : supports(p, v))) as typeof CSS.supports
        new Function(code)()
        const given = lines.map((t) => document.createTextNode(t))
        const places = (id: string, n: Text) => {
          const p = document.getElementById(id)!
          p.replaceChildren(n)
          const r = document.createRange()
          const out: string[] = []
          for (let i = 0; i < n.data.length; i++) {
            if (/[\u200e\u200f\u202a-\u202e\u2066-\u2069 ]/.test(n.data[i])) continue
            r.setStart(n, i)
            r.setEnd(n, i + 1)
            out.push(`${n.data[i]}${Math.round(r.getBoundingClientRect().left)}`)
          }
          return out.join(' ')
        }
        return lines.map((t, i) => ({ t, known: places('known', known[i]), given: places('given', given[i]), swapped: known[i].data !== given[i].data }))
      },
      [POLYFILLS, LINES[dir]] as const,
    )
    expect(seen.every((s) => s.swapped), 'the fill-in was at work').toBe(true)
    for (const s of seen) expect(s.given, s.t).toBe(s.known)
  })
