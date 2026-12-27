// The languages' page, a locked first screen: the chosen language's check stands at the end of its row, as in the approved pictures, and
// not under the name (in English at 390 and 375 the wide badge «Some hadiths in Arabic» left it no place). The name of the chosen row alone asks for
// less room (v2/lang/lang.css; the coordinator, 27 December 2026 13:25, first-screen-lock.json «language-tick-1227»), on two conditions held here:
// the Arabic page of the lock stands as it did, and no language's name is cut or broken. (A narrower least width for every name, tried
// first, moved the badges of the Arabic page at 375 by 34 points.)
//   npx playwright test e2e/lang-tick-1227.spec.ts --project mobile
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'

test.skip(({ isMobile }) => !isMobile, 'phone width: the mobile project')

const open = async (page: Page, lang: string, w: number, h: number) => {
  await page.setViewportSize({ width: w, height: h })
  await page.goto(`/language?lang=${lang}`)
  await expect.poll(() => page.locator('.lp-row').count(), { timeout: 40_000 }).toBeGreaterThan(30)
  await expect(page.locator('.lp-row[aria-pressed="true"]').first()).toBeAttached()
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(600)
}

/** Every row as it stands: its box, its name's, its badges' and its check's; and what is wrong in it. */
const rows = (page: Page) =>
  page.evaluate(() => {
    const box = (e: Element | null) => {
      if (!e) return null
      const b = e.getBoundingClientRect()
      return [b.left, b.top, b.width, b.height].map((x) => Math.round(x * 100) / 100)
    }
    const r = document.createRange()
    return [...document.querySelectorAll<HTMLElement>('.lp-row')].map((row) => {
      const name = row.querySelector<HTMLElement>('.lp-name')!
      const check = row.querySelector<HTMLElement>('.lp-check')!
      const [R, N, C] = [row, name, check].map((e) => e.getBoundingClientRect())
      const s = getComputedStyle(row)
      const rtl = s.direction === 'rtl'
      const end = rtl ? C.left - R.left - parseFloat(s.paddingLeft) : R.right - parseFloat(s.paddingRight) - C.right
      const broken: string[] = []
      const walk = document.createTreeWalker(name, NodeFilter.SHOW_TEXT)
      for (let n = walk.nextNode() as Text | null; n; n = walk.nextNode() as Text | null)
        for (const m of n.data.matchAll(/\S+/g)) {
          const at = (i: number) => (r.setStart(n!, i), r.setEnd(n!, i + 1), r.getBoundingClientRect())
          const [a, b] = [at(m.index), at(m.index + m[0].length - 1)]
          if (a.height && b.height && Math.abs(b.top - a.top) > a.height / 2) broken.push(m[0])
        }
      return {
        name: name.textContent!.trim(),
        chosen: row.getAttribute('aria-pressed') === 'true',
        /** The check's distance from the row's end, and whether it is beside the name and not under it. */
        end: Math.round(end * 100) / 100,
        beside: C.top < N.bottom && C.bottom > N.top,
        cut: name.scrollWidth > name.clientWidth + 1 || N.left < R.left - 0.5 || N.right > R.right + 0.5,
        broken,
        boxes: [box(row), box(name), ...[...row.querySelectorAll('.lp-badge')].map(box), box(check)],
      }
    })
  })

// (Indonesian, French, Malay, Vietnamese, Somali: the widest badges after English, by the reviewer's reckoning; 360 is the narrow Android)
for (const lang of ['ar', 'en', 'as', 'ur', 'id', 'fr', 'ms', 'vi', 'so'])
  for (const w of [320, 360, 375, 390, 402, 430])
    test(`${lang} at ${w}: the check at the end of the chosen row, and every name whole`, async ({ page }, info) => {
      await open(page, lang, w, 844)
      const all = await rows(page)
      const chosen = all.filter((x) => x.chosen)
      expect(chosen.length).toBeGreaterThan(0)
      await page.locator('.lp-row[aria-pressed="true"]').first().scrollIntoViewIfNeeded()
      const file = path.join(process.env.LANG_OUT ?? info.outputPath(), `tick-${lang}-${w}.png`)
      fs.mkdirSync(path.dirname(file), { recursive: true })
      await page.screenshot({ path: file })
      await info.attach(`tick-${lang}-${w}`, { path: file, contentType: 'image/png' })
      expect(all.filter((x) => x.cut || x.broken.length).map((x) => `${x.name} ${x.broken.join(' ')}`), 'names cut or broken').toEqual([])
      // on the narrowest phones a badge too wide for any name beside it goes under it, and the check with it
      if (w >= 360) expect(chosen.filter((x) => !x.beside || Math.abs(x.end) > 1).map((x) => `${x.name}: ${x.end} from the end, ${x.beside ? 'beside' : 'under'} the name`)).toEqual([])
      console.log(`${lang} ${w}: ${chosen.map((x) => `${x.name} ${x.beside ? 'beside' : 'under'} ${x.end}`).join('; ')}`)
    })

// the lock's own two pictures: the 16 Pro Max and the SE, in Arabic
for (const [w, h] of [[440, 956], [375, 667]])
  test(`the Arabic page at ${w}: every row stands to the hundredth of a point where it stood before the chosen row's own rule`, async ({ page }) => {
    await open(page, 'ar', w, h)
    const now = await rows(page)
    await page.evaluate(() => {
      const s = new CSSStyleSheet()
      s.replaceSync('.lp-row .lp-text { flex: 1 1 9em !important; min-width: min(9em, 100%) !important; } .lp-row > .lp-badge, .lp-row > .lp-badges { max-width: 100% !important; }')
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, s]
    })
    await page.waitForTimeout(400)
    const before = await rows(page)
    expect(now.length).toBeGreaterThan(30)
    expect(now.map((x) => [x.name, x.boxes])).toEqual(before.map((x) => [x.name, x.boxes]))
  })
