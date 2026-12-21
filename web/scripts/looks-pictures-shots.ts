// The ready looks' previews in the grid of «مظهر يومك» at the narrowest phone (320), for the review: each language of
// LANGS, by day and by night, and once with a long city name; and a count of the words that leave their frame (a line
// of the page that has one line wrapping, or a word wider than its frame without its ellipsis). Writes OUT/<name>.png.
//   (in web/) BASE_URL=http://localhost:<p> OUT=<dir> [LANGS=ar,en,ur,de,ta,bn,hi] npx tsx scripts/looks-pictures-shots.ts
import fs from 'node:fs'
import path from 'node:path'
import { chromium, type Browser } from 'playwright'
import { DAY, NIGHT, openLook } from './looks-pictures'

const BASE = process.env.BASE_URL ?? ''
if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+/.test(BASE)) throw new Error('BASE_URL: a local preview of this build (vite preview)')
const OUT = process.env.OUT ?? ''
if (!OUT) throw new Error('OUT=<dir>')
const LANGS = (process.env.LANGS ?? 'ar,en,ur,de,ta,bn,hi').split(',')
const MAKKAH = { lat: 21.427, lng: 39.826, timeZone: 'Asia/Riyadh', source: 'city', name: 'مكة المكرمة', nameLang: 'ar' }
// a long city name, as the reader's list may give it, in the reader's language
const LONG = (lang: string) => ({ ...MAKKAH, name: lang === 'ar' || lang === 'ur' ? 'المدينة المنورة، منطقة المدينة المنورة، المملكة العربية السعودية' : 'Saint-Jean-sur-Richelieu, Montérégie, Québec, Canada', nameLang: lang })

async function shot(browser: Browser, lang: string, name: string, place: object, at: string) {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 1500 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: lang, bypassCSP: true })
  const page = await ctx.newPage()
  await openLook(page, BASE, 'mihrab', lang, place, at)
  await page.locator('[data-testid=mihrab-settings]').first().click()
  const card = page.locator('[data-testid=sp-look-current]')
  if (await card.count()) await card.click()
  const grid = page.locator('[data-testid=home-look-settings] .v2-looks').first()
  await grid.scrollIntoViewIfNeeded()
  await page.clock.runFor(800)
  await page.evaluate(() => Promise.all([...document.querySelectorAll<HTMLImageElement>('.bd-thumb-img')].map((i) => i.decode().catch(() => undefined))))
  // the words that leave their frame
  const bad = await page.evaluate(() => {
    const out: string[] = []
    for (const w of document.querySelectorAll<HTMLElement>('.bd-thumb.is-pic .bd-word, .bd-thumb.is-pic .is-one')) {
      const one = w.classList.contains('is-one')
      const range = document.createRange()
      range.selectNodeContents(w)
      // lines: text boxes whose tops differ by more than half the type's size (a run of digits beside Arabic letters
      // starts a little lower on the same line)
      const fs = parseFloat(getComputedStyle(w).fontSize) * (w.getBoundingClientRect().height / (w.offsetHeight || 1))
      const tops = [...range.getClientRects()].filter((r) => r.width > 1).map((r) => r.top).sort((a, b) => a - b)
      const lines = tops.filter((t, i) => i === 0 || t - tops[i - 1] > fs * 0.5).length
      if (one && lines > 1) out.push(`wraps: «${w.textContent}»`)
      if (one && w.scrollWidth > w.clientWidth + 1) out.push(`shrunk to its least, then an ellipsis: «${w.textContent}»`)
      if (!one && w.scrollWidth > w.clientWidth + 1 && getComputedStyle(w).overflow === 'visible') out.push(`wider than its frame: «${w.textContent}»`)
    }
    return out
  })
  const phase = await page.locator('.bd-thumb.is-pic').first().getAttribute('data-phase')
  await grid.screenshot({ path: path.join(OUT, `${name}.png`), animations: 'disabled', caret: 'hide' })
  await ctx.close()
  return { bad, phase }
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true })
  const browser = await chromium.launch({ channel: 'chrome' })
  for (const lang of LANGS)
    for (const [label, place, at] of [
      ['day', MAKKAH, DAY],
      ['night', MAKKAH, NIGHT],
      ['long-city', LONG(lang), DAY],
    ] as const) {
      const r = await shot(browser, lang, `${lang}-${label}`, place, at)
      console.log(`${lang}\t${label}\t${r.phase}\t${r.bad.length ? r.bad.join('; ') : 'every word on its line, inside its frame'}`)
    }
  await browser.close()
}
void main()
