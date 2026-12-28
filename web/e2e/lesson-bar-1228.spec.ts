// The lessons' step bar in the premium drawing («مزخرف»), 28 December: on the iPhone 17 Pro Max the Hajj's 26 dashes ran 2 px under
// «التالي» (run 52301001468), in Chrome as in Safari; every check before opened the lessons only where the texts' data is.
// Here the bar alone, the texts not asked for: in every language, on 440, 375 and 320, the longest lessons (the Hajj's 26 steps, a
// four-rakah prayer's) at their first step and at their last: the dashes 8 px at least from both buttons, one row, inside the bar.
//   cd web && VITE_POLISH_LESSONS=on npx vite --port 5591
//   BASE_URL=http://127.0.0.1:5591 npx playwright test e2e/lesson-bar-1228.spec.ts --project=mobile
import fs from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { ORNATE } from '../playwright.config'
import { INTERFACE_LANGS } from '../../shared/langs'
import { openLesson } from './lesson-helpers'

const SHOTS = process.env.SHOTS ?? ''
test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'phone widths: the mobile project'))
test.use({ storageState: ORNATE, serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
test.setTimeout(180_000)

for (const lang of INTERFACE_LANGS)
  test(`the step bar: ${lang}, the Hajj and a prayer, 440 375 320: its dashes clear of both buttons`, async ({ page }) => {
    const all: string[] = []
    for (const [id, prayer] of [['hajj', undefined], ['prayer', 'isha']] as const) {
      await openLesson(page, id, { lang, width: 440, step: 1, texts: 'none', prayer })
      await expect(page.getByTestId('lessons-premium')).toBeVisible({ timeout: 30_000 })
      for (const w of [440, 375, 320]) {
        await page.setViewportSize({ width: w, height: 800 })
        await page.waitForTimeout(300)
        const r = await page.evaluate(() => {
          const nav = document.querySelector<HTMLElement>('.lp nav.stepper')!
          const n = nav.getBoundingClientRect()
          const dots = [...nav.querySelectorAll('.dots i')].map((e) => e.getBoundingClientRect())
          const btns = [...nav.querySelectorAll('.btn')].map((e) => e.getBoundingClientRect())
          const left = Math.min(...dots.map((d) => d.left))
          const right = Math.max(...dots.map((d) => d.right))
          const near = btns.filter((b) => b.top < dots[0].bottom + 8 && b.bottom > dots[0].top - 8).map((b) => Math.max(b.left - right, left - b.right))
          const count = nav.querySelector('.count')!.getBoundingClientRect()
          return { fit: nav.dataset.fit, n: dots.length, rows: new Set(dots.map((d) => Math.round(d.top))).size, thin: Math.min(...dots.map((d) => d.width)), near: near.length ? Math.min(...near) : null, out: Math.max(n.left - left, right - n.right, n.left - count.left, count.right - n.right) }
        })
        const at = `${id} ${w} (${r.fit}, ${r.n} steps)`
        if (r.n < 20) all.push(`${at}: too few steps to try the bar`)
        if (r.rows !== 1) all.push(`${at}: ${r.rows} rows`)
        if (r.near !== null && r.near < 8) all.push(`${at}: ${r.near.toFixed(1)} px from a button`)
        if (r.thin < 1) all.push(`${at}: a dash of ${r.thin.toFixed(2)} px`)
        if (r.out > 0.5) all.push(`${at}: ${r.out.toFixed(1)} px out of the bar`)
        if (SHOTS && ['ar', 'en', 'de', 'ta'].includes(lang)) {
          fs.mkdirSync(SHOTS, { recursive: true })
          await page.locator('.lp nav.stepper').screenshot({ path: path.join(SHOTS, `bar-${lang}-${id}-${w}-playwright.png`) })
        }
      }
    }
    expect(all, all.join('\n')).toEqual([])
  })
