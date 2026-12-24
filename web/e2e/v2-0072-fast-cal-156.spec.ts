import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'
import { expect, test, type Page } from '@playwright/test'
import { FAST } from '../src/v2/daily/strings-fasting'
import fasting from '../../data/fasting-days.json' with { type: 'json' }
import { pinLook } from './helpers/look'

// The fasting calendar (add-on 0072-add156 §2) in the app's own build (vite preview of build or build:native): the
// marks on the days (a gold dot «يُستحب», a grey bar «لا يُصام», a ring «يُكره إفراده») and their legend, the sheet a
// tap opens (the hadith in two lines and «اقرأ الحديث كاملًا»), the offset moving the marks, the evening reminder's text,
// and the date card's «غدًا» line: absent in the default build (its switch is off until the first screen's approval),
// present in a build made with VITE_FAST_TOMORROW_CARD=1 (then run with FAST_TOMORROW_CARD=1). At 390 and 320, Arabic
// and English. Pictures go to FAST_SHOTS (default out/shots/fast-cal-156, git-ignored).
//   BASE_URL=http://localhost:<port> [FAST_SHOTS=dir] npx playwright test e2e/v2-0072-fast-cal-156.spec.ts --project=mobile
test.skip(({ isMobile }) => !isMobile, 'phone sizes')
test.use({ serviceWorkers: 'block' })

const SHOTS = process.env.FAST_SHOTS ?? path.resolve(import.meta.dirname, '../../out/shots/fast-cal-156')
const shot = async (page: Page, name: string) => {
  fs.mkdirSync(SHOTS, { recursive: true })
  // The sheet's rise (0.22 s) finished, so the picture is the sheet at rest.
  await page.screenshot({ path: path.join(SHOTS, name), animations: 'disabled' })
}
const JSONL = path.resolve(import.meta.dirname, '../../data/processed/hadith.jsonl')

/** The calendar's hadiths for the day card under the month, from our HadeethEnc copy when it is here (as the hadith
 *  route gives them: the Arabic row and the reader's language), so the screen looks as it does with the server. */
const HADITHS = new Map<string, Record<string, { text: string; grade: string; attribution: string }>>()
test.beforeAll(async () => {
  if (!fs.existsSync(JSONL)) return
  const want = new Set(['6255', '65874', '4527', '65519', '10108', '6183', '6213', '4196', '3755', '4540', '10121', '6217', '11261', '65523'])
  const rl = readline.createInterface({ input: fs.createReadStream(JSONL) })
  for await (const line of rl) {
    const id = line.match(/"id":"(\d+)"/)?.[1]
    if (!id || !want.has(id)) continue
    const r = JSON.parse(line)
    if (r.lang !== 'ar' && r.lang !== 'en') continue
    const m = HADITHS.get(id) ?? {}
    m[r.lang] = { text: r.hadeeth, grade: r.grade, attribution: r.attribution }
    HADITHS.set(id, m)
  }
})

async function open(page: Page, iso: string, lang: 'ar' | 'en', o: { offset?: number; width?: number } = {}) {
  await page.setViewportSize({ width: o.width ?? 390, height: 844 })
  await page.clock.setFixedTime(new Date(iso))
  await page.addInitScript((offset) => {
    if (offset) localStorage.setItem('muslim.hijri.offset.v1', String(offset))
    else localStorage.removeItem('muslim.hijri.offset.v1')
  }, o.offset ?? 0)
  // Nothing leaves the page; the hadith route is answered from our copy.
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => (/\/api\/hadith\//.test(r.request().url()) ? r.fallback() : r.abort()))
  await page.route(/^https?:\/\/[^/]+\/api\//, (r) => {
    const id = r.request().url().match(/\/api\/hadith\/(\d+)/)?.[1]
    const h = id ? HADITHS.get(id) : undefined
    if (!h?.ar) return r.abort()
    return r.fulfill({ json: { ar: h.ar, ...(lang !== 'ar' && h[lang] ? { tr: h[lang] } : {}) } })
  })
  await page.goto(`/today/calendar?lang=${lang}&theme=light`)
  await expect(page.locator('.dt-cal-day').first()).toBeVisible()
}
/** The day button of the shown month's Hijri day `d`. */
const day = (page: Page, d: number) => page.locator('.dt-cal-day').nth(d - 1)
const noScroll = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1)

for (const [lang, width] of [
  ['ar', 390],
  ['ar', 320],
  ['en', 390],
  ['en', 320],
] as const)
  test.describe(`${lang} at ${width}`, () => {
    const s = FAST[lang]

    test('Dhul-Hijjah 1448: the marks, the legend, and the Eid’s evidence', async ({ page }) => {
      // 6 Dhul-Hijjah 1448 is 12 May 2027.
      await open(page, '2027-05-12T09:00:00+03:00', lang, { width })
      await expect(page.locator('.dt-cal-legend-item')).toHaveText([s.legend.recommended, s.legend.not, s.legend.single])
      // The ten days and Arafah: gold; the Eid and the three days of Tashreeq (the 13th too): grey.
      for (const d of [1, 2, 8, 9]) await expect(day(page, d).locator('.dt-cal-dot'), `${d}`).toHaveCount(1)
      for (const d of [10, 11, 12, 13]) {
        await expect(day(page, d).locator('.dt-cal-mark.is-not'), `${d}`).toHaveCount(1)
        await expect(day(page, d).locator('.dt-cal-dot'), `${d}`).toHaveCount(0)
      }
      // Friday the 15th, with Thursday the 14th (white days): gold, no ring. Friday the 22nd alone: the ring.
      await expect(day(page, 15).locator('.dt-cal-dot')).toHaveCount(1)
      await expect(day(page, 15).locator('.dt-cal-mark.is-single')).toHaveCount(0)
      await expect(day(page, 22).locator('.dt-cal-mark.is-single')).toHaveCount(1)
      await expect(day(page, 22)).toHaveAttribute('aria-label', new RegExp(s.legend.single))
      // Saturday the 23rd: nothing.
      await expect(day(page, 23).locator('.dt-cal-marks')).toHaveCount(0)
      await noScroll(page)
      await shot(page, `calendar-dhulhijjah-${lang}-${width}.png`)

      await day(page, 10).click()
      const sheet = page.locator('dialog.sheet[open]')
      await expect(sheet.locator('.dt-fast-status')).toHaveText(s.status.not.charAt(0).toUpperCase() + s.status.not.slice(1))
      await expect(sheet.locator('.dt-fast-sighting')).toHaveText(s.sighting.charAt(0).toUpperCase() + s.sighting.slice(1))
      const h = sheet.locator('.dt-fast-hadith')
      await expect(h).toHaveCount(1)
      await expect(h).toHaveAttribute('data-hadith', '4527')
      // The quote letter for letter as data/fasting-days.json holds it from HadeethEnc.
      await expect(h.locator('.dt-fast-quote')).toHaveText(`«${fasting.reasons.eid_adha.quote.ar}»`)
      // The Arabic grade and takhrij as received; outside Arabic their reviewed method 2 line beside them, marked (add-on
      // 0072-add163 §ب: «fast-m2»), never in place of them.
      await expect(h.locator('.dt-fast-meta[lang="ar"]')).toHaveText('صحيح · متفق عليه')
      await expect(h.getByTestId('fast-m2')).toHaveCount(lang === 'ar' ? 0 : 1)
      // HadeethEnc's own English, never a machine one; the Arabic sheet has none.
      if (lang === 'en') await expect(h.locator('.dt-fast-tr')).toHaveText(`“${fasting.reasons.eid_adha.quote.en}”`)
      else await expect(h.locator('.dt-fast-tr')).toHaveCount(0)
      await expect(h.locator('.dt-fast-read')).toHaveText(s.readWhole)
      await noScroll(page)
      await shot(page, `sheet-eid-${lang}-${width}.png`)
      await h.locator('.dt-fast-read').click()
      await expect(page).toHaveURL(/\/hadith\/4527/)
    })

    test('Arafah: its two hadiths in two lines each', async ({ page }) => {
      await open(page, '2027-05-12T09:00:00+03:00', lang, { width })
      await day(page, 9).click()
      const sheet = page.locator('dialog.sheet[open]')
      await expect(sheet.locator('.dt-fast-status')).toHaveText(s.status.rec.charAt(0).toUpperCase() + s.status.rec.slice(1))
      await expect(sheet.locator('.dt-fast-hadith')).toHaveCount(2)
      await expect(sheet.locator('.dt-fast-hadith').first()).toHaveAttribute('data-hadith', '65874')
      await expect(sheet.locator('.dt-fast-hadith').first().locator('.dt-fast-quote')).toContainText('صِيَامُ يَوْمِ عَرَفَةَ')
      await expect(sheet.locator('.dt-fast-hadith').first().locator('.dt-fast-meta[lang="ar"]')).toHaveText('صحيح · رواه مسلم')
      // 65874 has no translation in HadeethEnc: the Arabic alone in every language.
      await expect(sheet.locator('.dt-fast-hadith').first().locator('.dt-fast-tr')).toHaveCount(0)
      await shot(page, `sheet-arafah-${lang}-${width}.png`)
    })

    test('Sha‘ban and Ramadan 1448: the days before Ramadan, the day of doubt, Ramadan unmarked with its first day’s line', async ({ page }) => {
      // 26 Sha'ban 1448 is 3 February 2027.
      await open(page, '2027-02-03T09:00:00+03:00', lang, { width })
      for (const d of [29, 30]) await expect(day(page, d).locator('.dt-cal-mark.is-not'), `${d}`).toHaveCount(1)
      // 15 Sha'ban: no mark of any kind (the coordinator's decision, calendar-events.json).
      await expect(day(page, 15).locator('.dt-cal-marks')).toHaveCount(0)
      await day(page, 30).click()
      const sheet = page.locator('dialog.sheet[open]')
      await expect(sheet.locator('.dt-fast-hadith')).toHaveCount(2)
      await expect(sheet.locator('.dt-fast-hadith').nth(0)).toHaveAttribute('data-hadith', '65509')
      await expect(sheet.locator('.dt-fast-hadith').nth(0).locator('.dt-fast-meta[lang="ar"]')).toHaveText('صحيح · رواه أبو داود والترمذي والنسائي وابن ماجه')
      await expect(sheet.locator('.dt-fast-hadith').nth(1)).toHaveAttribute('data-hadith', '4508')
      await shot(page, `sheet-doubt-${lang}-${width}.png`)
      await sheet.getByRole('button', { name: /إغلاق|Close/ }).click()
      await day(page, 29).click()
      await expect(page.locator('dialog.sheet[open] .dt-fast-status')).toHaveText(s.status.notHabit.charAt(0).toUpperCase() + s.status.notHabit.slice(1))
      await page.locator('dialog.sheet[open]').getByRole('button', { name: /إغلاق|Close/ }).click()

      await page.locator('.dt-cal-head button').last().click()
      await expect(page.locator('.dt-cal-marks')).toHaveCount(0)
      await day(page, 1).click()
      const r = page.locator('dialog.sheet[open]')
      await expect(r.locator('.dt-fast-status')).toHaveCount(0)
      await expect(r.locator('.dt-fast-sighting')).toHaveText(s.sighting.charAt(0).toUpperCase() + s.sighting.slice(1))
      await expect(r.locator('.dt-fast-hadith')).toHaveAttribute('data-hadith', '65492')
      await shot(page, `sheet-ramadan1-${lang}-${width}.png`)
    })
  })

test('the offset moves the marks: +1 puts the Eid of al-Adha one day earlier', async ({ page }) => {
  await open(page, '2027-05-12T09:00:00+03:00', 'en')
  await expect(day(page, 10).locator('.dt-cal-g')).toHaveText('16')
  await page.close()
  const p2 = await page.context().newPage()
  await open(p2, '2027-05-12T09:00:00+03:00', 'en', { offset: 1 })
  await expect(day(p2, 10).locator('.dt-cal-g')).toHaveText('15')
  await expect(day(p2, 10).locator('.dt-cal-mark.is-not')).toHaveCount(1)
  // The day that was the Eid is now the 11th, still not fasted; the 9th (Arafah) is gold on the 14th.
  await expect(day(p2, 9).locator('.dt-cal-g')).toHaveText('14')
  await expect(day(p2, 9).locator('.dt-cal-dot')).toHaveCount(1)
})

// The evening reminder (web/src/native/reminders.ts; the phone shows it as a notification): its text as the planner
// gives it, written by worker/test/fasting-calendar-0072.test.ts with FAST_REMINDER_TEXTS=<file> (the planner imports
// JSON as the app's build does, which this runner cannot), drawn here as a plain notification at both sizes.
const TEXTS = process.env.FAST_REMINDER_TEXTS ?? path.resolve(import.meta.dirname, '../../out/shots/fast-cal-156/reminder-texts.json')
for (const [lang, width] of [
  ['ar', 390],
  ['ar', 320],
  ['en', 390],
  ['en', 320],
] as const)
  test(`the evening reminder’s text, ${lang} at ${width}`, async ({ page }) => {
    test.skip(!fs.existsSync(TEXTS), 'the planner’s texts: run the worker test with FAST_REMINDER_TEXTS first')
    const all = JSON.parse(fs.readFileSync(TEXTS, 'utf8')) as Record<string, { title: string; body: string; url: string }[]>
    const [mon, eid] = all[lang]
    expect(mon.body.split('\n')[0]).toBe(lang === 'ar' ? 'غدًا الاثنين: يُستحب صيامه' : 'Tomorrow is Monday: fasting it is recommended')
    expect(eid.body).toBe(lang === 'ar' ? 'غدًا عيد الأضحى: لا يُصام\nبحسب التقويم، والعبرة بإعلان الرؤية' : 'Tomorrow is Eid al-Adha: it is not a day of fasting\nBy the calendar; the sighting’s announcement is what counts')
    expect(eid.title).toBe(FAST[lang].noticeTitle)
    expect(eid.url).toBe('/today/calendar')
    await page.setViewportSize({ width, height: 640 })
    const dir = lang === 'ar' ? 'rtl' : 'ltr'
    const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;')
    const card = (r: { title: string; body: string }) =>
      `<div class="n" dir="${dir}"><div class="app">مسلم</div><div class="t">${esc(r.title)}</div>${r.body
        .split('\n')
        .map((l) => `<div class="b">${esc(l)}</div>`)
        .join('')}</div>`
    await page.setContent(
      `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>
        body{margin:0;padding:16px;background:#2b3a55;font-family:system-ui,sans-serif}
        .n{background:rgba(250,248,242,.96);border-radius:20px;padding:12px 14px;margin:0 0 12px;color:#1f1a12}
        .app{font-size:12px;color:#6b6252;margin-bottom:2px}.t{font-weight:600;font-size:15px;line-height:1.5}
        .b{font-size:14px;line-height:1.6}</style></head><body>${card(mon)}${card(eid)}</body></html>`,
    )
    await expect(page.locator('.n')).toHaveCount(2)
    await expect(page.locator('.n').first().locator('.b').first()).toHaveText(mon.body.split('\n')[0])
    await shot(page, `reminder-${lang}-${width}.png`)
  })

// The date card on «يومك»: its «غدًا» line waits for the first screen's approval (CLAUDE.md §8).
test('the date card: no «غدًا» line in the default build; with the switch on, the line and its evidence', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-10-25T10:00:00+03:00'))
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route(/^https?:\/\/[^/]+\/api\//, (r) => r.abort())
  // «الأصلي»'s date card, the look this test was written for (the default is «السماء في المحراب» since add255 §2)
  await pinLook(page)
  await page.goto('/?lang=ar')
  await expect(page.locator('.day-date')).toBeVisible()
  if (process.env.FAST_TOMORROW_CARD !== '1') {
    await expect(page.locator('.dc-fast')).toHaveCount(0)
    return
  }
  // Sunday 25 October 2026 (14 Jumada al-Ula): tomorrow is Monday the 15th, a white day.
  const line = page.locator('.dc-fast')
  await expect(line).toBeVisible()
  await expect(line.locator('.dc-fast-line')).toHaveText('غدًا من الأيام البيض: يُستحب صيامه')
  await shot(page, 'datecard-ar-390.png')
  await line.click()
  await expect(page.locator('dialog.sheet[open] .dt-fast-hadith').first()).toHaveAttribute('data-hadith', '10108')
  await shot(page, 'datecard-sheet-ar-390.png')
})
