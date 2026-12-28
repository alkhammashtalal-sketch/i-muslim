// The lessons' step bar in the premium drawing («مزخرف»), 28 December: on the iPhone 17 Pro Max the Hajj's 26 dashes ran 2 px under
// «التالي» (run 52301001468), in Chrome as in Safari; every check before opened the lessons only where the texts' data is.
// Here the bar alone, the texts not asked for: in every language, on 440, 375 and 320, the Hajj's 26 steps, the wudu's,
// and a prayer's (its map is its progress, no dashes: its count is measured): what stands between the two buttons 8 px at least
// from each, one row, inside the bar.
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
  test(`the step bar: ${lang}, the Hajj, the wudu and a prayer, 440 375 320: its dashes clear of both buttons`, async ({ page }) => {
    const all: string[] = []
    for (const [id, prayer] of [['hajj', undefined], ['wudu', undefined], ['prayer', 'isha']] as const) {
      await openLesson(page, id, { lang, width: 440, step: 1, texts: 'none', prayer })
      await expect(page.getByTestId('lessons-premium')).toBeVisible({ timeout: 30_000 })
      for (const w of [440, 375, 320]) {
        await page.setViewportSize({ width: w, height: 800 })
        await page.waitForTimeout(300)
        const r = await page.evaluate(() => {
          const nav = document.querySelector<HTMLElement>('.lp nav.stepper')!
          const n = nav.getBoundingClientRect()
          const dashes = [...nav.querySelectorAll('.dots i')].map((e) => e.getBoundingClientRect())
          const across = [...dashes].sort((a, b) => a.left - b.left)
          const rooms = across.slice(1).map((d, i) => d.left - across[i].right)
          const words = document.createRange()
          words.selectNodeContents(nav.querySelector('.count')!)
          const dots = [...dashes, words.getBoundingClientRect()]
          const btns = [...nav.querySelectorAll('.btn')].map((e) => e.getBoundingClientRect())
          const left = Math.min(...dots.map((d) => d.left))
          const right = Math.max(...dots.map((d) => d.right))
          // beside a button or over it (the narrow bar's two buttons under the count): the room between the two boxes
          const near = Math.min(...btns.flatMap((b) => dots.map((d) => Math.max(b.left - d.right, d.left - b.right, b.top - d.bottom, d.top - b.bottom))))
          return { fit: nav.dataset.fit, n: dashes.length, rows: new Set(dashes.map((d) => Math.round(d.top))).size, thin: Math.min(...dashes.map((d) => d.width)), room: rooms.find((x) => Math.abs(x - Math.round(x)) > 0.1) ?? null, near, out: Math.max(n.left - left, right - n.right) }
        })
        const at = `${id}${prayer ? ` ${prayer}` : ''} ${w} (${r.fit}, ${r.n} dashes)`
        if (id === 'hajj' && r.n !== 26) all.push(`${at}: not the Hajj's 26`)
        if (prayer ? r.n !== 0 : r.n === 0) all.push(`${at}: the dashes are not where they were`)
        if (r.n && r.rows !== 1) all.push(`${at}: ${r.rows} rows`)
        if (r.near < 7.5) all.push(`${at}: ${r.near.toFixed(1)} px from a button`)
        if (r.thin < 1) all.push(`${at}: a dash of ${r.thin.toFixed(2)} px`)
        if (r.room !== null) all.push(`${at}: ${r.room.toFixed(2)} px between two dashes, a fraction: drawn uneven`)
        if (r.out > 0.5) all.push(`${at}: ${r.out.toFixed(1)} px out of the bar`)
        if (SHOTS && ['ar', 'en', 'de', 'ta'].includes(lang)) {
          fs.mkdirSync(SHOTS, { recursive: true })
          await page.locator('.lp nav.stepper').screenshot({ path: path.join(SHOTS, `bar-${lang}-${id}-${w}-playwright.png`) })
        }
      }
    }
    expect(all, all.join('\n')).toEqual([])
  })
