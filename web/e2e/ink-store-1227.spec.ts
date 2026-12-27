// The shell's watch over every page's frames (v2/ink-frames-rules8.ts PAGE_INK) on the longest page it measures: the 99 names in Urdu.
// WebKit draws each marked or right-to-left text on a canvas to read it (ink-centre.ts drawnLetters) and keeps what it read; at 400 kept
// the store was emptied whole, and this page, some 490 texts, was drawn again at every turn of the scroll (the bar's class changes in the
// shell). Judged in the Mac's WebKit, the phone's own engine (dev server).
// And the languages' page, whose rows may not grow with their words' move.
//   npx playwright test e2e/ink-store-1227.spec.ts --project mobile
import fs from 'node:fs'
import { expect, test, webkit, type Page } from '@playwright/test'
import { WELCOMED } from '../playwright.config'

test.skip(({ isMobile }) => !isMobile, 'phone width: the mobile project')
// (on the gate's machine there is none: a Mac runs it, scripts/gate-specs.mjs data)
test.skip(!fs.existsSync(webkit.executablePath()), 'Playwright WebKit is not installed (npx playwright install webkit)')

test('the 99 names in Urdu: once read, a pass over the page draws no word again', async ({ baseURL }) => {
  test.setTimeout(120_000)
  const browser = await webkit.launch({ channel: undefined })
  try {
    const page = await (await browser.newContext({ baseURL, storageState: WELCOMED, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' })).newPage()
    await page.addInitScript(() => {
      const w = window as unknown as { __reads: number }
      w.__reads = 0
      const read = CanvasRenderingContext2D.prototype.getImageData
      CanvasRenderingContext2D.prototype.getImageData = function (...a: Parameters<typeof read>) {
        w.__reads++
        return read.apply(this, a)
      }
    })
    await page.goto('/today/names?lang=ur')
    await expect.poll(() => page.locator('.nm-list a').count(), { timeout: 40_000 }).toBeGreaterThanOrEqual(99)
    const reads = () => page.evaluate(() => (window as unknown as { __reads: number }).__reads)
    let before = -1
    await expect.poll(async () => { const now = await reads(); const same = now === before && now > 0; before = now; return same }, { timeout: 60_000, intervals: [1500] }).toBe(true)
    const pass = await page.evaluate(async () => {
      const { nudgeAll } = (await import('/src/v2/ink-nudge.ts' as string)) as typeof import('../src/v2/ink-nudge')
      const { PAGE_INK } = (await import('/src/v2/ink-frames-rules8.ts' as string)) as typeof import('../src/v2/ink-frames-rules8')
      const t = performance.now()
      nudgeAll(document.querySelector<HTMLElement>('.shell')!, PAGE_INK)
      return Math.round(performance.now() - t)
    })
    const after = await reads()
    console.log(`the 99 names in Urdu, WebKit: ${before} texts drawn once; a pass after them ${pass} ms, ${after - before} drawn again`)
    expect(before, 'the page is one that is drawn to be read').toBeGreaterThan(400)
    expect(after - before, 'drawn again by one pass').toBeLessThan(5)
    // the page read down and up a little, and left: the bar at the foot goes and comes, and the words are not measured again for it. A pass
    // takes off what it wrote before it measures, and nothing else takes a padding off
    const turns = await page.evaluate(async () => {
      const w = window as unknown as { __passes: number }
      w.__passes = 0
      const off = CSSStyleDeclaration.prototype.removeProperty
      CSSStyleDeclaration.prototype.removeProperty = function (p: string) {
        if (p === 'padding-top') w.__passes++
        return off.call(this, p)
      }
      const nav = document.querySelector('.v2-nav')!
      let flips = 0
      new MutationObserver((l) => (flips += l.length)).observe(nav, { attributes: true, attributeFilter: ['class'] })
      let s: Element | null = document.querySelector('.nm-list a')
      while (s && !(s.scrollHeight > s.clientHeight + 200 && /auto|scroll/.test(getComputedStyle(s).overflowY))) s = s.parentElement
      const rest = (ms: number) => new Promise((f) => setTimeout(f, ms))
      for (const d of [40, 40, 40, 40, 40, 40, 40, 40, -40, -40, -40, 40, 40, 40, 40]) ((s ?? document.scrollingElement!).scrollTop += d), await rest(60)
      await rest(1600)
      const seen = { flips, passes: w.__passes }
      // and the counter counts: a word that changes is measured
      document.querySelector('.nm-list a')!.append(' ')
      await rest(1600)
      return { ...seen, counted: w.__passes }
    })
    console.log(`the 99 names in Urdu, WebKit: the bar turned ${turns.flips} times, ${turns.passes} paddings taken off for it`)
    expect(turns.flips, 'the bar went and came').toBeGreaterThan(1)
    expect(turns.passes, 'the page measured again as it is scrolled').toBe(0)
    expect(turns.counted, 'and measured when its words change').toBeGreaterThan(0)
  } finally {
    await browser.close()
  }
})

// «اللغة» is a locked first screen: its words are centred in their rows (LANG_INK), and the rows, the list and the page stand where they did.
for (const lang of ['ar', 'en']) {
  test(`the languages' rows keep their height when their words are centred (${lang})`, async ({ page: own, baseURL }) => {
    const browser = await webkit.launch({ channel: undefined })
    try {
      const phone = await (await browser.newContext({ baseURL, storageState: WELCOMED, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' })).newPage()
      for (const [engine, page] of [['WebKit', phone], ['Chrome', own]] as [string, Page][]) {
        await page.goto(`/language?lang=${lang}`)
        await expect(page.locator('.lp-row').first()).toBeVisible()
        await page.evaluate(() => document.fonts.ready)
        const moved = () => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.lp-text')].filter((e) => e.style.paddingTop).length)
        await expect.poll(moved, { timeout: 20_000 }).toBeGreaterThan(5)
        const r = await page.evaluate(async () => {
          const { nudgeAll } = (await import('/src/v2/ink-nudge.ts' as string)) as typeof import('../src/v2/ink-nudge')
          const { LANG_INK } = (await import('/src/v2/ink-frames-rules8.ts' as string)) as typeof import('../src/v2/ink-frames-rules8')
          const rows = [...document.querySelectorAll<HTMLElement>('.lp-row')]
          const high = () => rows.map((e) => e.getBoundingClientRect().height)
          const t = performance.now()
          nudgeAll(document.querySelector<HTMLElement>('.lp-search')!.parentElement!, LANG_INK)
          const ms = Math.round(performance.now() - t)
          const after = high()
          // the words' box in the middle of its row, on every row of the page and not the first ones alone; but the chosen one, whose check
          // comes under its name in English at 390 and takes its words 11.5 px up: older than this check, on a locked screen, told to the
          // coordinator (item 39 of for-coordinator-1225.md) and not mended here
          const mid = (e: Element) => ((b) => (b.top + b.bottom) / 2)(e.getBoundingClientRect())
          const aside = rows.filter((e) => e.getAttribute('aria-pressed') !== 'true').map((e) => [e.textContent!.slice(0, 24), Math.round((mid(e.querySelector('.lp-text')!) - mid(e)) * 10) / 10] as const)
          for (const e of document.querySelectorAll<HTMLElement>('.lp-text, .lp-badge')) e.removeAttribute('style')
          const before = high()
          return { ms, rows: rows.length, low: aside.length, aside: aside.filter(([, d]) => Math.abs(d) > 1.5), grown: rows.map((e, i) => [e.textContent!.slice(0, 24), Math.round((after[i] - before[i]) * 100) / 100] as const).filter(([, d]) => Math.abs(d) > 0.3) }
        })
        console.log(`«اللغة» ${lang}, ${engine}: ${r.rows} rows, a pass ${r.ms} ms, grown: ${JSON.stringify(r.grown)}`)
        expect(r.rows, engine).toBeGreaterThan(30)
        expect(r.grown, engine).toEqual([])
        expect(r.low, `${engine}: rows judged`).toBeGreaterThan(30)
        expect(r.aside, `${engine}: words out of the middle of their row`).toEqual([])
      }
    } finally {
      await browser.close()
    }
  })
}
