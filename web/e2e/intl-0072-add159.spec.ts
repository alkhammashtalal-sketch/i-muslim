import fs from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { load, setup } from './helpers/audit-screens'
import { pinLook } from './helpers/look'

// «الأصلي»'s home (its date card `.day-date`), the look this spec was written for: the default is «السماء في المحراب»
// since add-on 0072-add255 §2 (e2e/helpers/look.ts)
test.beforeEach(({ page }) => pinLook(page))

// Pashto, Hausa, Somali and Bosnian dates in this Chrome, which (as Android's web view) has no data for them (add-on
// 0072-add159): the FormatJS polyfill writes them (web/src/i18n/intl-polyfill.ts). For each language, the date card
// on «يومك» and the calendar at 390, as screenshots (INTL_OUT, named by INTL_TAG: before/after), and, after, their text
// against CLDR as Node's ICU writes it (what Safari writes): the Gregorian month and weekday names, the Umm al-Qura
// title (Hausa, Somali, Bosnian; Pashto keeps Dari's, CLDR's Pashto Hijri date having Latin letters), the digits, and
// never the root locale's «M11».
//   INTL_TAG=after BASE_URL=http://127.0.0.1:<port> npx playwright test e2e/intl-0072-add159.spec.ts --project=mobile
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
// the card follows the phone's own day, and `greg` below reads Riyadh's: on a machine in UTC the two are a day apart from midnight to three
// in Riyadh (GitHub, 28 December 2026)
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh' })

const LANGS = (process.env.INTL_LANGS ?? 'ps,ha,so,bs').split(',')
const TAG = process.env.INTL_TAG ?? 'after'
const OUT = process.env.INTL_OUT ?? path.resolve('test-results/intl-159')
const LATIN_DIGITS = /[0-9]/
const ARABIC = /[؀-ۿ]/

for (const lang of LANGS)
  test(`${lang}: the date card and the calendar in the language's own words and digits (${TAG})`, async ({ page }) => {
    test.skip(test.info().project.name !== 'mobile', 'one project')
    const failures: string[] = []
    await setup(page, lang, 'md', failures)
    fs.mkdirSync(OUT, { recursive: true })
    const now = new Date()
    const greg = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(`${lang}-u-ca-gregory${lang === 'ps' ? '-nu-arabext' : ''}`, { ...o, timeZone: 'Asia/Riyadh' }).format(now)

    await load(page, { name: 'home', url: '/' }, lang)
    const card = page.locator('article.day-date')
    await card.scrollIntoViewIfNeeded()
    await page.waitForTimeout(600)
    await page.screenshot({ path: path.join(OUT, `home-390-${lang}-${TAG}.png`) })
    const label = (await card.getAttribute('aria-label')) ?? ''
    const corners = await page.locator('.dd-corner, .dd-under').allInnerTexts()

    await load(page, { name: 'calendar', url: '/today/calendar' }, lang)
    await page.screenshot({ path: path.join(OUT, `calendar-390-${lang}-${TAG}.png`) })
    const head = await page.locator('.dt-cal-head').innerText()
    const grid = (await page.locator('.dt-cal').first().innerText()).split('\n').slice(0, 12).join(' ')
    fs.writeFileSync(path.join(OUT, `text-${lang}-${TAG}.json`), JSON.stringify({ label, corners, head, grid, failures }, null, 1))
    if (TAG !== 'after') return

    const all = `${label}\n${corners.join('\n')}\n${head}\n${grid}`
    expect(all, "the root locale's stub month").not.toMatch(/\bM\d{1,2}\b/)
    // The weekday and the Gregorian date on the card, and the month in the calendar's range, by CLDR's names.
    expect(corners.join(' ')).toContain(greg({ weekday: 'long' }))
    expect(label).toContain(greg({ day: 'numeric', month: 'long', year: 'numeric' }))
    expect(head).toContain(greg({ month: 'long' }))
    if (lang === 'ps') {
      expect(all, 'Latin digits in Pashto').not.toMatch(LATIN_DIGITS)
      expect(all, 'Latin letters in Pashto').not.toMatch(/[A-Za-z]/)
    } else {
      expect(all, 'Arabic letters in a language not written in them').not.toMatch(ARABIC)
      // The Umm al-Qura month of the calendar's title, as CLDR writes it in the language.
      const hijriMonths = Array.from({ length: 40 }, (_, i) => new Intl.DateTimeFormat(`${lang}-u-ca-islamic-umalqura`, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(now.getTime() + (i - 20) * 86_400_000)))
      expect(hijriMonths.some((m) => head.includes(m)), `${head} has none of ${[...new Set(hijriMonths)].join(' / ')}`).toBe(true)
    }
    expect(failures).toEqual([])
  })
