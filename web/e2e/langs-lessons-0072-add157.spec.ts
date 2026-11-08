import fs from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { check } from './fit-check'
import { frames } from './helpers/frames'
import { known, setup } from './helpers/audit-screens'

// The wudu and prayer lessons in every interface language (add-on 0072-add157 §7: «ما أبغى أحد يدخل الإسلام مو فاهم»):
// every step of both lessons at 320×568 and 390×844, with the normal text and the largest step («كبير»), checked by the
// fit sweep (e2e/fit-check.ts: text wider than its box, cut, out of its card), and the lesson's own words in the
// reader's language: none of the page's own English lines (web/src/lessons/tr/source.json) left on the page outside the
// hadith texts, which stay HadeethEnc's English by design (a line under the lesson says so).
//   LESSON_LANGS=ur,am BASE_URL=http://localhost:<port> npx playwright test e2e/langs-lessons-0072-add157.spec.ts --project=mobile --workers=2
// Findings go to LESSON_AUDIT_OUT (a folder) as JSON, one file per language.
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.use({ serviceWorkers: 'block' })
test.describe.configure({ mode: 'parallel' })

// Russian and Italian since add-on 0072-add158 §1.6 (built)
const ALL = ['ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi', 'fa', 'ru', 'zh', 'sw', 'ha', 'de', 'ps', 'uz', 'bs', 'so', 'am', 'yo', 'tl', 'ta', 'ml', 'ku', 'th', 'vi', 'ja', 'pt', 'it', 'az']
const LANGS = (process.env.LESSON_LANGS ?? ALL.join(',')).split(',')
const OUT = process.env.LESSON_AUDIT_OUT ?? path.resolve('test-results/lessons-langs')
const SIZES: [number, number][] = [
  [320, 568],
  [390, 844],
]
// the lessons and their steps: wudu's 14, and the Fajr prayer's (the choice of a prayer first, then step by step)
const LESSONS = [
  { id: 'wudu', url: (n: number) => `/today/lesson/wudu?step=${n}`, steps: 14 },
  { id: 'prayer', url: (n: number) => `/today/lesson/prayer?prayer=fajr&step=${n}`, steps: 30 },
]
const SOURCE = JSON.parse(fs.readFileSync(path.resolve('src/lessons/tr/source.json'), 'utf8')).rows as { en: string; ids: string[] }[]
// the English lines a translated page must not show (long enough to be a sentence of ours, not a name)
const ENGLISH = SOURCE.map((r) => r.en).filter((en) => en.length > 24 && !/\{/.test(en) && /[a-z]{4} [a-z]{3,}/.test(en))

for (const lang of LANGS)
  test(`the lessons in ${lang}: every step at 320 and 390, normal and largest text`, async ({ browser }) => {
    test.skip(test.info().project.name !== 'mobile', 'one project: the sizes are set here')
    test.setTimeout(1_800_000)
    const found: string[] = []
    for (const font of ['md', 'lg'] as const) {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ar', serviceWorkers: 'block' })
      const page = await ctx.newPage()
      const failures: string[] = []
      await setup(page, lang, font, failures)
      for (const l of LESSONS) {
        let last = ''
        for (let n = 1; n <= l.steps; n++) {
          await page.setViewportSize({ width: 390, height: 844 })
          // a slow first load (the lesson's chunk with its figure) is retried once, then counted as a finding
          let shown = false
          for (let a = 0; a < 2 && !shown; a++) {
            await page.goto(`${l.url(n)}&lang=${lang}`).catch(() => {})
            shown = await page
              .locator('.lsn[data-ready], .lsn article, .lsn .card')
              .first()
              .waitFor({ timeout: 60000 })
              .then(() => true)
              .catch(() => false)
          }
          if (!shown) {
            found.push(`${l.id} step ${n} ${font}: the lesson did not open`)
            break
          }
          await page.waitForTimeout(900)
          const card = await page.locator('.lsn article, .lsn .card').first().innerText().catch(() => '')
          if (n > 1 && card === last) break // past the last step: the page stays on it
          last = card
          const text = await page.locator('.lsn').innerText()
          for (const en of ENGLISH) if (text.includes(en)) found.push(`${l.id} step ${n} ${font}: English left «${en.slice(0, 60)}»`)
          for (const [w, h] of SIZES) {
            await page.setViewportSize({ width: w, height: h })
            await page.waitForTimeout(250)
            await frames(page)
            for (const x of await page.evaluate(check)) found.push(`${l.id} step ${n} ${w}×${h} ${font}: ${x}`)
          }
        }
      }
      found.push(...failures.map((f) => `${font}: ${f}`))
      await ctx.close()
    }
    const all = [...new Set(found)]
    fs.mkdirSync(OUT, { recursive: true })
    fs.writeFileSync(path.join(OUT, `${lang}.json`), JSON.stringify({ lang, found: all }, null, 1))
    const open = all.filter((x) => !known(x))
    expect(open, open.slice(0, 40).join('\n')).toEqual([])
  })
