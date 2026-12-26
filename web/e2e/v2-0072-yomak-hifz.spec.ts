import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { namesRoute } from './names-stub'
import { pinLook } from './helpers/look'

// «الأصلي»'s home (its date card `.day-date`), the look this spec was written for: the default is «السماء في المحراب»
// since add-on 0072-add255 §2 (e2e/helpers/look.ts). Pinned in setup(), after its own seeding, which clears the storage.

// «يومك وحفظك» (add-ons 0072-add153, 0072-add154, 0072-add163 §٢; boards relay/w1/0072-review-queue/yomak-hifz/), on a
// preview (never a deployed link), in Arabic and English at 390 and 360:
//   0  a reader without a plan sees the home page as it was: no «وِردي اليوم»
//   A4 «صليت» with «حالي اليوم»: travel marks «قصرًا/جمعًا»; ill «بحسب استطاعتي»; menstruation or postnatal bleeding
//      asks nothing of the five; each state's «المصدر» is its hadith's page in the app (65532, 10951, 3449)
//   A7 in Ramadan «أفطرت اليوم؟» adds the day to «قضاء الصيام», once; the same reason again takes it back
//   B2 «خطتي»: «تعاهدوا» under the setting, as our data has it; saved, «وِردي اليوم» comes first after the date card
//   A6 «أوقف الخطة أيامًا»: no reason asked
//   B8 the five minutes, «أدومها وإن قل» cut from the row
//   D6 the Forty: the 42, all from HadeethEnc (decision 44 of 1.3, db406810), in two parts, 12 agreed upon; 41 (66535) in
//   E1 the khatma: a month by default, seven suggested, never fewer than three days
//   T  the self-test: no counter
// SHOTS=dir saves each screen for the review (relay/w1/0072-review-queue/yomak-hifz/built/).
//   npx vite preview --port 4181 && BASE_URL=http://localhost:4181 npx playwright test e2e/v2-0072-yomak-hifz.spec.ts --project=mobile
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh' })
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.skip(({ isMobile }) => !isMobile, 'phone widths: the mobile project')

const SHOTS = process.env.SHOTS ?? ''
const DAY = new Date('2026-11-11T09:00:00+03:00')
const RAMADAN_DAY = new Date('2027-02-20T09:00:00+03:00')
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }
const ROOT = path.resolve(import.meta.dirname, '..')
const WH = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/v2/wird/wird-hadiths.json'), 'utf8'))
const FORTY = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/v2/wird/forty.json'), 'utf8')).forty as { id: string; part: string; title: string }[]
const COMBOS = [
  ['ar', 390],
  ['ar', 360],
  ['en', 390],
  ['en', 360],
] as const

// The ayat the self-test and the reader's index ask for: our rows (data/processed/quran.jsonl when present, else the
// repository's sample), never written here.
const QURAN = (() => {
  const f = [path.resolve(ROOT, '../data/processed/quran.jsonl'), path.resolve(ROOT, '../data/samples/quran.sample.jsonl')].find((x) => fs.existsSync(x))!
  const out = new Map<string, Record<string, unknown>>()
  for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
    if (!line.trim()) continue
    const r = JSON.parse(line)
    if (r.sura === 67 || r.sura === 1) out.set(r.id, r)
  }
  return out
})()

async function setup(page: Page, o: { at?: Date; seed?: Record<string, unknown> } = {}) {
  await page.clock.install({ time: o.at ?? DAY })
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route(/^https?:\/\/[^/]+\/api\//, (r) => {
    const u = new URL(r.request().url())
    const m = u.pathname.match(/^\/api\/passage\/(quran:\d+:\d+)$/)
    if (m && QURAN.has(m[1])) {
      const q = QURAN.get(m[1])!
      return r.fulfill({ json: { id: q.id, kind: 'ayah', text: q.text, ref: q.ref, url: q.url, verified: true, ayah: { sura: q.sura, aya: q.aya, page: q.page, suraName: q.sura_name, suraAyat: 30 } } })
    }
    if (u.pathname === '/api/suras') return r.fulfill({ json: [{ n: 1, name: 'الفاتحة', ayat: 7, page: 1 }, { n: 67, name: 'الملك', ayat: 30, page: 562 }] })
    return r.fallback()
  })
  await namesRoute(page)
  await page.route(/^https?:\/\/[^/]+\/api\//, (r, req) => (/\/api\/(passage|suras|names)/.test(req.url()) ? r.fallback() : r.fulfill({ status: 404, json: { ok: false } })))
  await page.addInitScript(
    ([place, seed]) => {
      if (sessionStorage.getItem('wd-seeded')) return
      localStorage.clear()
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('muslim.place.v1', JSON.stringify(place))
      for (const [k, v] of Object.entries(seed as Record<string, unknown>)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v))
      sessionStorage.setItem('wd-seeded', '1')
    },
    [RIYADH, o.seed ?? {}] as const,
  )
  await pinLook(page)
}
const go = async (page: Page, lang: string, width: number, p: string) => {
  await page.setViewportSize({ width, height: 844 })
  await page.goto(`${p}${p.includes('?') ? '&' : '?'}lang=${lang}&theme=light`)
}
const shot = async (page: Page, name: string, lang: string, width: number, full = true) => {
  if (!SHOTS) return
  await page.clock.runFor(400)
  await page.screenshot({ path: path.join(SHOTS, `${name}-${lang}-${width}.png`), fullPage: full })
}
/** The text as shown, without the «…» the screen adds after a cut. */
const textOf = async (page: Page, sel: string) => ((await page.locator(sel).first().textContent()) ?? '').replace(/[ \u00a0]…$/, '')

/** A plan of Al-Mulk, five lines a day, made today (as «خطتي» saves it; one day already memorised). */
const PLAN = {
  v: 1,
  what: { kind: 'sura', n: 67 },
  lines: 5,
  after: { new: 'fajr', review: 'asr', khatma: 'isha' },
  withKhatma: true,
  from: [67, 1],
  ends: [[67, 4], [67, 8], [67, 12], [67, 15], [67, 19], [67, 23], [67, 27], [67, 30]],
  done: 1,
  start: '2026-11-10',
}
const CARD = (due: string) => ({ due, stability: 3, difficulty: 5, elapsed_days: 1, scheduled_days: 1, learning_steps: 0, reps: 2, lapses: 0, state: 2, last_review: '2026-11-10T05:00:00.000Z' })
const CARDS = { 'imuslim.hifz.j29.v1': { v: 1, cards: { '562': CARD('2026-11-11T03:00:00.000Z'), '563': CARD('2026-11-11T04:00:00.000Z') } } }
/** The Fatihah's page memorised: its seven ayat are among the repository's samples, so the self-test finds them everywhere
 *  (Al-Mulk's are in data/processed alone, outside git). */
const FATIHAH = { 'imuslim.hifz.j01.v1': { v: 1, cards: { '1': CARD('2026-11-11T03:00:00.000Z') } } }

for (const [lang, width] of COMBOS)
  test.describe(`${lang} at ${width}`, () => {
    test('0: without a plan the home page shows no «وِردي اليوم»', async ({ page }) => {
      await setup(page)
      await go(page, lang, width, '/')
      await expect(page.locator('.day-date')).toBeVisible({ timeout: 15000 })
      await page.clock.runFor(500)
      await expect(page.locator('[data-card="wird"]')).toHaveCount(0)
      await expect(page.getByTestId('wird-card')).toHaveCount(0)
    })

    test('A4/A5: «حالي اليوم» in «صليت»: travel, ill, menstruation; each source is its hadith in the app', async ({ page }) => {
      await setup(page)
      await go(page, lang, width, '/today/goals')
      await expect(page.getByTestId('today-state')).toBeVisible({ timeout: 15000 })
      await page.getByTestId('today-state').click()
      await expect(page.getByTestId('state-sheet')).toBeVisible()
      for (const [k, id] of [['travel', '65532'], ['ill', '10951'], ['hayd', '3449']] as const) await expect(page.getByTestId(`src-${k}`)).toHaveAttribute('href', `/hadith/${id}`)
      await page.getByTestId('state-travel').click()
      await shot(page, 'A5', lang, width, false)
      await page.keyboard.press('Escape')
      await page.getByTestId('how-qasr').click()
      await expect(page.getByTestId('how-qasr')).toHaveAttribute('aria-pressed', 'true')
      await expect(page.locator('.dt-prayed-tick')).toHaveCount(5)
      await shot(page, 'A4', lang, width)
      // menstruation or postnatal bleeding: the five are not asked
      await page.getByTestId('today-state').click()
      await page.getByTestId('state-hayd').click()
      await page.keyboard.press('Escape')
      await expect(page.locator('.dt-prayed-tick')).toHaveCount(0)
      await expect(page.getByTestId('hayd-line')).toBeVisible()
      // «حالي اليوم» stays on the device: never in the cloud's keys (checked in worker/test/wird-0072.test.ts)
      const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('muslim.today.state.v1') ?? 'null'))
      expect(stored.state).toBe('hayd')
    })

    test('A7: in Ramadan, «أفطرت اليوم؟» adds the day to «قضاء الصيام» once; the same reason again takes it back', async ({ page }) => {
      await setup(page, { at: RAMADAN_DAY })
      await go(page, lang, width, '/today/goals')
      await expect(page.getByTestId('ramadan-fast')).toBeVisible({ timeout: 15000 })
      await expect(page.getByTestId('src-baqarah-184')).toHaveAttribute('href', /\/quran\/2\/184|\/quran\/2:184|2.*184/)
      await page.getByTestId('fast-travel').click()
      await page.getByTestId('fast-ill').click()
      const q = await page.evaluate(() => JSON.parse(localStorage.getItem('muslim.qada.v1') ?? 'null'))
      expect(q).toMatchObject({ owed: 1, made: 0, year: 1448 })
      await expect(page.getByTestId('qada')).toBeVisible()
      await shot(page, 'A7', lang, width)
      await page.getByTestId('fast-ill').click()
      expect((await page.evaluate(() => JSON.parse(localStorage.getItem('muslim.qada.v1') ?? '{}'))).owed ?? 0).toBe(0)
    })

    test('B2: «خطتي»: «تعاهدوا» as our data has it; saved, «وِردي اليوم» is first after the date card', async ({ page }) => {
      await setup(page)
      await go(page, lang, width, '/today/wird')
      await expect(page.getByTestId('taahadu')).toBeVisible({ timeout: 15000 })
      expect(await textOf(page, '[data-testid="taahadu"] blockquote')).toBe(WH.taahadu.text)
      if (lang === 'en') await expect(page.getByTestId('taahadu').locator('.dt-hadith-tr')).toHaveText(WH.taahadu.tr.en.hadeeth)
      await expect(page.getByTestId('taahadu')).toContainText(lang === 'ar' ? 'مسلم ٧٩١' : 'Muslim 791')
      await page.getByTestId('sura-select').selectOption('67')
      await page.getByTestId('lines-5').click()
      await shot(page, 'B2', lang, width)
      await page.getByTestId('save-plan').click()
      await expect(page.getByTestId('plan-today')).toBeVisible()
      await expect(page.getByTestId('taahadu')).toHaveCount(0)
      await shot(page, 'B2-plan', lang, width)
      const plan = await page.evaluate(() => JSON.parse(localStorage.getItem('muslim.wird.v1')!))
      expect(plan.what).toEqual({ kind: 'sura', n: 67 })
      expect(plan.ends.at(-1)).toEqual([67, 30])
      // home: the card in the reserved place, first after the date card
      await page.evaluate(() => history.pushState({}, '', '/'))
      await go(page, lang, width, '/')
      await expect(page.getByTestId('wird-card')).toBeVisible({ timeout: 15000 })
      const firstCard = await page.locator('.yd-frame').first().getAttribute('data-card')
      expect(firstCard).toBe('wird')
    })

    test('A1/A6: the home card with a plan and due reviews; «أوقف الخطة أيامًا» asks no reason', async ({ page }) => {
      await setup(page, { seed: { 'muslim.wird.v1': { ...PLAN, done: 1, doneOn: undefined }, ...CARDS } })
      await go(page, lang, width, '/')
      await expect(page.getByTestId('wird-card')).toBeVisible({ timeout: 15000 })
      await page.clock.runFor(500)
      // compact by default: open it in place to see the parts
      const compact = page.locator('[data-card="wird"] .yd-kc')
      if (await compact.count()) await compact.click()
      await expect(page.locator('.wd-row[data-part="new"]')).toBeVisible()
      await expect(page.locator('.wd-row[data-part="review"]')).toBeVisible()
      await expect(page.locator('.wd-row[data-part="khatma"]')).toBeVisible()
      // the card opened: its header (the compact line, data-testid wird-card) and the card under it, the same id
      await page.getByTestId('yd-body').getByTestId('wird-card').scrollIntoViewIfNeeded()
      await shot(page, 'A1', lang, width, false)
      await go(page, lang, width, '/today/wird')
      await page.getByTestId('open-pause').click()
      await expect(page.getByTestId('pause-sheet')).toBeVisible()
      await expect(page.getByTestId('pause-sheet').locator('input, textarea')).toHaveCount(0)
      await shot(page, 'A6', lang, width, false)
      await page.getByTestId('pause-it').click()
      await expect(page.getByTestId('resume')).toBeVisible()
      const plan = await page.evaluate(() => JSON.parse(localStorage.getItem('muslim.wird.v1')!))
      expect(plan.pause).toMatchObject({ from: '2026-11-11', until: '2026-11-14', keepKhatma: true })
    })

    test('B8: the five minutes, «أدومها وإن قل» cut from our row, no countdown', async ({ page }) => {
      await setup(page, { seed: { 'muslim.wird.v1': PLAN, ...CARDS } })
      await go(page, lang, width, '/today/wirdfive')
      await expect(page.getByTestId('adwamuha')).toBeVisible({ timeout: 15000 })
      const shown = await textOf(page, '[data-testid="adwamuha"] blockquote')
      expect(shown).toBe(WH.adwamuha.cut)
      expect(WH.adwamuha.text.startsWith(shown)).toBe(true)
      expect(await page.locator('[data-testid="adwamuha"]').textContent()).toContain(lang === 'ar' ? 'البخاري ٦٤٦٥، مسلم ٧٨٣' : 'al-Bukhari 6465 · Muslim 783')
      if (lang === 'en') await expect(page.getByTestId('adwamuha')).toContainText('has no translation')
      await expect(page.locator('.wd-steps li')).toHaveCount(3)
      await shot(page, 'B8', lang, width)
    })

    test('D6: the Forty: the 42 in two parts, the agreed upon first; each title as our data has it', async ({ page }) => {
      await setup(page)
      await go(page, lang, width, '/today/forty')
      expect(FORTY).toHaveLength(42)
      await expect(page.locator('.wd-forty-item')).toHaveCount(42, { timeout: 15000 })
      await expect(page.locator('.wd-forty-item[data-part="agreed"]')).toHaveCount(12)
      const ids = await page.locator('.wd-forty-item').evaluateAll((els) => els.map((e) => e.getAttribute('data-hadith')))
      expect(ids).toEqual(FORTY.map((f) => f.id))
      expect(await page.locator('.wd-forty-title').first().textContent()).toBe(FORTY[0].title)
      // Hadith 41 («حتى يكون هواه تبعًا») is among the 42 now, with its grade as HadeethEnc writes it (wird-0072.test.ts).
      await expect(page.locator('[data-hadith="66535"]')).toHaveCount(1)
      await shot(page, 'D6', lang, width)
    })

    test('E1: the khatma: a month by default, seven suggested, never fewer than three days', async ({ page }) => {
      await setup(page)
      await go(page, lang, width, '/quran/ward')
      await expect(page.locator('.rd-page')).toBeVisible({ timeout: 15000 })
      await expect(page.getByTestId('per-prayer')).toBeVisible()
      await page.getByRole('button', { name: lang === 'ar' ? 'مدة أختارها' : 'My own', exact: true }).click()
      for (let i = 0; i < 40; i++) {
        const b = page.getByTestId('khatma-fewer')
        if (await b.isDisabled()) break
        await b.click()
      }
      await expect(page.getByTestId('khatma-fewer')).toBeDisabled()
      await expect(page.getByTestId('khatma-days')).toHaveText(lang === 'ar' ? 'الأيام: ٣' : 'Days: 3')
      const ward = await page.evaluate(() => JSON.parse(localStorage.getItem('muslim.reading.v1')!).ward)
      expect(ward.days).toBe(3)
      await shot(page, 'E1', lang, width)
    })

    test('T: the self-test: an ayah from a memorised page, the next shown on a tap, rated by the reader; nothing counted', async ({ page }) => {
      await setup(page, { seed: { 'muslim.wird.v1': PLAN, ...FATIHAH } })
      // The ayah is picked at random; not the page's last here, whose next opens page 2, which the samples do not have.
      await page.addInitScript(() => {
        const random = Math.random
        Math.random = () => random() * 0.85
      })
      const asked: string[] = []
      page.on('request', (r) => {
        const m = new URL(r.url()).pathname.match(/^\/api\/passage\/(quran:1:\d)$/)
        if (m) asked.push(m[1])
      })
      await go(page, lang, width, '/today/selftest')
      await expect(page.getByTestId('self-test')).toBeVisible({ timeout: 15000 })
      await expect(page.locator('.wd-ayah').first()).toBeVisible()
      await page.getByTestId('show-next').click()
      await expect(page.locator('.wd-ayah')).toHaveCount(2)
      // the second is the ayah after the first, each in its row's own words
      expect(asked).toEqual([asked[0], `quran:1:${Number(asked[0].split(':')[2]) + 1}`])
      expect(await page.locator('.wd-ayah').allTextContents()).toEqual(asked.map((id) => QURAN.get(id)!.text))
      await shot(page, 'T', lang, width)
      await page.getByTestId('needs-review').click()
      await expect(page.locator('[role="status"]')).toBeVisible()
      expect(await page.locator('[data-testid="self-test"]').textContent()).not.toMatch(/\d+\s*\/\s*\d+|%/)
    })
  })
