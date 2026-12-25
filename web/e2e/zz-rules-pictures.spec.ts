import fs from 'node:fs'
import path from 'node:path'
import { test, type Page } from '@playwright/test'
import { SCREENS, setup, type Screen } from './helpers/audit-screens'
import { frames } from './helpers/frames'
import { DECOR, scan, type Finding } from './helpers/rules-scan'

// A probe, never merged: a picture of each doubtful finding of the rules' check (rules-screens-1225.spec.ts), as it stood in its window.
test.skip(({ isMobile }) => !isMobile, 'one project')
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
test.describe.configure({ mode: 'parallel' })
const OUT = process.env.SHOTS ?? ''
const SIZES = [
  { w: 390, h: 844, top: 47, bottom: 34 },
  { w: 320, h: 568, top: 20, bottom: 0 },
  { w: 440, h: 956, top: 62, bottom: 34 },
] as const
const EIDS = { eidFitr: { on: true, date: '2027-03-09' }, eidAdha: { on: true, date: '2027-05-16' } }
const MORE: Screen[] = [
  { name: 'name', url: '/today/name/5' },
  { name: 'situation', url: '/mawaqif/graves' },
  { name: 'month', url: '/today/month' },
  { name: 'ramadan', url: '/today/ramadan' },
  { name: 'times-explained', url: '/today/times', open: (p) => p.getByTestId('times-explain-open').click() },
]
const WANT = ['settings', 'answer', 'sura', 'sura-end', 'ayah', 'ayah-sheet', 'masahif', 'mushaf-page', 'reciters', 'ward', 'books', 'hadith', 'calendar', 'names', 'goals', 'name', 'situation', 'month', 'times-explained', 'ramadan', 'times']
const PAGES = [...SCREENS, ...MORE].filter((s) => WANT.includes(s.name))
/** Judged already (the text's own box, the controls that are one piece). */
const NAMED = /voice-toggle|is-next|bd-thumb|dt-cal-day|cp-day|cl-day/
const STYLES = process.env.RELEASE_FLAGS === 'store' ? (['ornate'] as const) : (['ornate', 'ink'] as const)

for (const style of STYLES)
  for (const lang of ['ar', 'en'])
    for (const p of PAGES)
      test(`${p.name}, ${lang}, ${style}`, async ({ page }) => {
        test.setTimeout(240_000)
        await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
        await page.clock.setFixedTime(new Date(p.name === 'ramadan' ? '2027-02-20T16:30:00+03:00' : '2027-01-20T10:00:00+03:00'))
        await setup(page, lang, 'md', [])
        for (const u of ['**/config/hijri.json', '**/api/config/hijri']) await page.route(u, (r) => r.fulfill({ json: { offset: 0, occasions: EIDS } }))
        await page.addInitScript((style) => localStorage.setItem('muslim.style.v1', JSON.stringify({ style, appearance: 'auto' })), style)
        const cdp = await page.context().newCDPSession(page)
        const phone = async (s: (typeof SIZES)[number]) => {
          await page.setViewportSize({ width: s.w, height: s.h })
          await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: s.top, bottom: s.bottom, left: 0, right: 0 } } as never)
          await page.waitForTimeout(250)
          await frames(page)
        }
        await phone(SIZES[0])
        await page.goto(`${p.url}${p.url.includes('?') ? '&' : '?'}lang=${lang}`)
        await page.locator('#root > *').first().waitFor({ timeout: 30_000 })
        await page.evaluate(() => document.fonts.ready)
        await page.waitForTimeout(1200)
        if (p.open) (await p.open(page), await page.waitForTimeout(700))
        const rows: { file: string; what: string }[] = []
        const seen = new Set<string>()
        const file = (n: number, w: number) => `${p.name}-${lang}-${style}-${w}-${n}.png`
        for (const s of SIZES) {
          await phone(s)
          // the whole window once, at the start
          if (OUT) await page.screenshot({ path: path.join(OUT, `${p.name}-${lang}-${style}-${s.w}-top.png`) })
          const scroller = await page.evaluateHandle(() => {
            const sheet = document.querySelector('dialog[open]')
            const all = [...(sheet ?? document).querySelectorAll('*'), ...(sheet ? [sheet] : [])].filter((e) => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 4)
            all.sort((a, b) => b.clientHeight * b.clientWidth - a.clientHeight * a.clientWidth)
            return (all[0] ?? document.scrollingElement) as Element
          })
          const max = await scroller.evaluate((e) => e.scrollHeight - e.clientHeight)
          const step = Math.max(200, Math.floor(s.h / 2))
          for (let y = 0, n = 0; n < 9; y = Math.min(max, y + step), n++) {
            await scroller.evaluate((e, y) => ((e as HTMLElement).scrollTop = y), y)
            await frames(page)
            const within = (await page.locator('dialog[open]').count()) ? 'dialog[open]' : undefined
            for (const x of (await page.evaluate(scan, { at: y, decor: DECOR, top: s.top, bottom: s.bottom, asks: [], within })) as Finding[]) {
              const kind = x.detail.replace(/«[^»]*»/g, '«»').replace(/-?[\d.]+ px/, 'N px')
              if (NAMED.test(x.detail) || seen.has(`${s.w}${kind}`) || !x.box) continue
              seen.add(`${s.w}${kind}`)
              const [l, t, r, b] = x.box
              const x0 = Math.max(0, l - 40)
              const y0 = Math.max(0, t - 70)
              const clip = { x: x0, y: y0, width: Math.max(60, Math.min(s.w, r + 40) - x0), height: Math.max(60, Math.min(s.h, b + 70) - y0) }
              const f = file(rows.length, s.w)
              if (OUT) await page.screenshot({ path: path.join(OUT, f), clip })
              rows.push({ file: f, what: `${s.w} at ${y}: ${x.kind}: ${x.detail} box ${x.box}` })
            }
            if (y >= max) break
          }
          await scroller.evaluate((e) => ((e as HTMLElement).scrollTop = 0))
        }
        console.log('FOUND ' + JSON.stringify({ page: p.name, lang, at: 'day', style, found: rows }))
        if (OUT) fs.writeFileSync(path.join(OUT, `${p.name}-${lang}-${style}.json`), JSON.stringify(rows, null, 1))
      })
