import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { DATA, namesRoute, shown, type Day } from './names-stub'
import { digitsIn } from '../src/i18n/digits'
import { letters } from '../src/quran/mushaf/letters'
import { HAVE_ROWS, hadithPair, passageOut, toolHadithOut, workerRoutes } from './helpers/worker-data'

// «اسم من أسماء الله» (reply 0071 §4.2; add-ons 0071-add1 §2–4, 0071-add2 §2, 0071-add5 §2, 0071-add7): the entry in
// the approved look, on the name's own page since add-on 0072-add1 (/today/name/<n>; the home card is its short form,
// e2e/v2-0072-names-pages.spec.ts). Runs against a server with NAMES_READINGS on (env v11):
//   BASE_URL=https://i-muslim-v11.… npx playwright test e2e/v2-0071-names-card.spec.ts --project=mobile
// or a vite server of this branch proxied to it (VITE_API_PROXY=https://i-muslim-v11.… npx vite --port 8841). Where
// the server has no names routes yet (404), they are served from this branch's data (e2e/names-stub.ts), and the test
// says so in its annotations; every other text (the ayat, the tafsir, the hadiths, their pages) is the server's.
// The quoted texts come first and are the server's letter for letter; the readings follow under their fixed heading,
// in Arabic in every language, under «الشرح متاح بالعربية» in the reader's language outside Arabic; an ayah or a hadith
// they cite by number is a link to its page (add-on 0071-add5 §2). When the route sends no readings (the switch off,
// mocked here) the entry shows the quoted texts alone.
// Screenshots at 390, by day, go to SHOTS_DIR (default out/shots/0071-names).
// Release 1.3's e2e pass: the server's other texts (/api/passage, /api/hadith, /api/adhkar/hadith, /api/sura) are
// answered from the rows its D1 is loaded from (e2e/helpers/worker-data.ts, the Worker's own shapes), and compared with
// those rows, so no server is needed; the names routes from data/names-daily.json where none answers (names-stub.ts).
test.skip(!HAVE_ROWS, 'data/processed (the rows D1 is loaded from) is not in this tree')
test.use({ serviceWorkers: 'block' })
test.beforeEach(({ page }) => workerRoutes(page, ['passage', 'hadith', 'adhkar', 'sura']))
const SHOTS = process.env.SHOTS_DIR ?? path.resolve(import.meta.dirname, '../../out/shots/0071-names')
const HEADING = 'شرح تعليمي أعدّه التطبيق، وليس نقلًا عن العلماء'
// The rotation's first day (data/names-daily.json): entry 1, الصمد; entry n falls on the (n − 1)th day after it.
const EPOCH = Date.parse('2026-10-22T09:00:00Z')
const dayOf = (n: number) => new Date(EPOCH + (n - 1) * 86_400_000)


/** Entry n on its own page, as the home card opens it on its day. The readings this spec reads are the old reading a
 *  card keeps until its rewrite (add-on 0072-add157 §1.2, data/names-quoted.json) passes its checks: next sends the
 *  rewrite for the 99, so it is taken out here (names-stub.ts `quoted: false`), and the rewrite is
 *  e2e/v2-0072-names-157.spec.ts's. */
async function open(page: Page, lang: string, n: number, opts: { readings?: boolean } = {}) {
  await namesRoute(page, { quoted: false, ...opts })
  await page.clock.setFixedTime(dayOf(n))
  const got = page.waitForResponse((r) => r.url().includes(`/api/names/entry/${n}`) && r.status() === 200)
  await page.goto(`/today/name/${n}?lang=${lang}&theme=light`)
  const body = (await (await got).json()) as Day
  const card = page.getByTestId('name-day')
  await expect(card).toBeVisible()
  await expect(card).toHaveAttribute('data-n', String(n))
  return { card, body }
}

/** The whole card at 390: the page scrolls inside the app's frame under a fixed head and bar, so the viewport is made
 *  tall enough to hold the card unscrolled for the picture, then put back. */
async function shoot(page: Page, card: ReturnType<Page['getByTestId']>, name: string) {
  const size = page.viewportSize()!
  const h = await card.evaluate((el) => el.getBoundingClientRect().height)
  await page.setViewportSize({ width: size.width, height: Math.ceil(h) + 2400 })
  await page.evaluate(() => document.fonts.ready)
  fs.mkdirSync(SHOTS, { recursive: true })
  await card.screenshot({ path: path.join(SHOTS, name), animations: 'disabled' })
  await page.setViewportSize(size)
}

/** An ayah part's text without its end marker: the passage's text as served. */
const ayahText = (s: string) => s.replace(/ [\s\S]*$/, '')

test('ar: the quoted texts first, letter for letter, then the readings under their heading', async ({ page }) => {
  const { card, body } = await open(page, 'ar', 1)
  expect(body.entry.name).toBe('الصمد')
  await expect(card.locator('.nd-name')).toHaveText('الصمد')
  // the page's title «هو الله» since add-on 0072-add169
  await expect(page.locator('.dt-head h1')).toHaveText('هو الله')
  // The evidence (al-Ikhlas 2), the dua that names the name (HadeethEnc 5486, «…الأحد الصمد», add-on 0072-add79 §2),
  // and the tafsir by al-Saʿdi and Ibn Kathir (since add-on 0072-add11 §1 in that order, the tafsir last and folded).
  const parts = card.locator('[data-testid="name-day-quoted"] .nd-part')
  await expect(parts.first()).toHaveAttribute('data-id', 'quran:112:2')
  await expect(card.locator('[data-part="tafsir"][data-key="saadi"]')).toBeVisible()
  await expect(card.locator('[data-part="tafsir"][data-key="katheer"]')).toBeVisible()
  await expect(card.locator('.nd-part[data-part="ayah"]')).toHaveCount(1)
  const p = passageOut('quran:112:2') as { text: string }
  expect(ayahText((await card.locator('.nd-part[data-id="quran:112:2"] .nd-ayah').textContent()) ?? '')).toBe(p.text.trimEnd())
  const dua = card.locator('[data-sec="dua"] .nd-part[data-part="hadith"]')
  await expect(dua).toHaveAttribute('data-id', '5486')
  const h = toolHadithOut('5486', 'ar') as { text: string }
  await expect(dua.locator('.tool-text p')).toHaveText(h.text)
  const katheer = passageOut('quran:112:2', { katheer: true }) as { tafsir: { key: string; paragraphs: string[] }[] }
  await expect(card.locator('[data-part="tafsir"][data-key="katheer"] .nd-tafsir').first()).toHaveText(katheer.tafsir.find((t) => t.key === 'katheer')!.paragraphs[0])
  // Ibn Kathir folded whole under his name (twelve paragraphs on al-Ikhlas 2), as al-Saʿdi.
  for (const k of ['saadi', 'katheer']) expect(await card.locator(`details[data-key="${k}"]`).evaluate((d: HTMLDetailsElement) => d.open)).toBe(false)

  // The readings, as the server sent them, after every quoted part, with the exact heading.
  expect(body.readings, 'the server under test must have NAMES_READINGS on').toBeTruthy()
  const made = card.getByTestId('name-day-readings')
  await expect(made).toBeVisible()
  await expect(made.locator('.nd-made-h')).toHaveText(HEADING)
  await expect(made).toHaveAttribute('lang', 'ar')
  await expect(made.getByTestId('name-day-in-arabic')).toHaveCount(0)
  await expect(made).toContainText(shown(body.readings!.easy))
  for (const p of body.readings!.deep) await expect(made).toContainText(shown(p))
  // The readings after the evidence and the scholars' words, before the duas and the tafsir (add-on 0072-add11 §1).
  const after = await page.evaluate(() => {
    const ev = document.querySelector('[data-sec="evidence"]')!
    const m = document.querySelector('[data-testid="name-day-readings"]')!
    const dua = document.querySelector('[data-sec="dua"]')!
    return ev.getBoundingClientRect().bottom <= m.getBoundingClientRect().top && m.getBoundingClientRect().bottom <= dua.getBoundingClientRect().top
  })
  expect(after).toBe(true)
  await shoot(page, card, 'app-ar-390.png')
})

test('ar: the route sends no readings (the switch off): the quoted texts alone', async ({ page }) => {
  const { card, body } = await open(page, 'ar', 1, { readings: false })
  expect(body.readings).toBeUndefined()
  await expect(card.locator('[data-testid="name-day-quoted"] .nd-part').first()).toBeVisible()
  await expect(card.getByTestId('name-day-readings')).toHaveCount(0)
  await expect(card).not.toContainText(HEADING)
})

test('ar: الحكم, al-Anʿam 114 its evidence and the ayah of its tafsir (add-on 0072-add96 §3)', async ({ page }) => {
  const { card, body } = await open(page, 'ar', 84)
  expect(body.entry).toMatchObject({ name: 'الحكم', quranOnly: true, ayah: 'quran:6:114', duas: [], tafsirOf: 'quran:6:114' })
  const part = card.locator('.nd-part[data-part="ayah"]').first()
  await expect(part).toHaveAttribute('data-id', 'quran:6:114')
  await expect(card.getByTestId('name-day-readings')).toBeVisible()
})

test('ar: المعطي, no evidence and no dua that names it (add-ons 0072-add79 §2, 0072-add80 §2): no quoted text, no tafsir', async ({ page }) => {
  const { card, body } = await open(page, 'ar', 93)
  expect(body.entry).toMatchObject({ name: 'المعطي', quranOnly: true, duas: [], tafsirOf: null })
  // al-Qasas 24 was a dua that does not name it: hidden with its tafsir; the readings stay.
  await expect(card.locator('.nd-part')).toHaveCount(0)
  await expect(card.locator('[data-part="tafsir"]')).toHaveCount(0)
  await expect(card.getByTestId('name-day-readings')).toBeVisible()
  await shoot(page, card, 'app-ar-390-quran-only.png')
})

test('ar: a hadith as evidence, with its grade and attribution as stored (الجميل)', async ({ page }) => {
  const { card } = await open(page, 'ar', 82)
  const part = card.locator('.nd-part[data-part="hadith"]').first()
  await expect(part).toHaveAttribute('data-id', '6209')
  const h = toolHadithOut('6209', 'ar') as { text: string; grade: string; attribution: string }
  await expect(part.locator('.tool-text p')).toHaveText(h.text)
  await expect(part.locator('.tool-badge')).toHaveText(h.grade)
  await expect(part.locator('.tool-meta')).toContainText(h.attribution)
  await shoot(page, card, 'app-ar-390-hadith.png')
})

test('ar: السيد with its HadeethEnc evidence (add-on 0071-add7 §2): 3389 from D1 with its grade and takhrij, quoted as stored', async ({ page }) => {
  const { card, body } = await open(page, 'ar', 89)
  expect(body.entry).toMatchObject({ name: 'السيد', hadith: '3389', quranOnly: false })
  const part = card.locator('.nd-part[data-part="hadith"]').first()
  await expect(part).toHaveAttribute('data-id', '3389')
  await expect(card.locator('[data-sec="evidence"] .nc-h')).toHaveText('الدليل')
  const h = toolHadithOut('3389', 'ar') as { text: string; grade: string; attribution: string }
  await expect(part.locator('.tool-text p')).toHaveText(h.text)
  await expect(part.locator('.tool-badge')).toHaveText(h.grade)
  await expect(part.locator('.tool-meta')).toContainText(h.attribution)
  // No ayah of its own: no tafsir, as every entry whose evidence is a hadith.
  await expect(card.locator('[data-part="tafsir"]')).toHaveCount(0)
  // The readings quote the hadith in its stored words.
  const quoted = h.text.match(/«([^»]+)»/)![1]
  await expect(card.getByTestId('name-day-readings')).toContainText(`«${quoted}»`)
  await expect(card.getByTestId('name-day-readings')).not.toContainText('تبارك وتعالى')
  await shoot(page, card, 'app-ar-390-sayyid.png')
})

test('ar: الجواد keeps one line of the dispute, Talal’s words (add-on 0071-add7 §1)', async ({ page }) => {
  const { card } = await open(page, 'ar', 83)
  const made = card.getByTestId('name-day-readings')
  await expect(made).toContainText('أثبته ابن عثيمين في القواعد المثلى، وفي عدّه اسمًا خلاف بين أهل العلم')
  const text = (await made.textContent()) ?? ''
  expect(text.split('خلاف')).toHaveLength(2)
  expect(text).not.toMatch(/القولين|ابن منده|البيهقي|ابن القيم|الألباني/)
})

test('ar at 320 and the largest text size: nothing in the card scrolls sideways', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await page.addInitScript(() => document.documentElement.setAttribute('data-font', 'lg'))
  const { card } = await open(page, 'ar', 1)
  await expect(card.getByTestId('name-day-readings')).toBeVisible()
  const over = await card.evaluate((el) =>
    [el, ...el.querySelectorAll('*')].filter((x) => (x as HTMLElement).scrollWidth > (x as HTMLElement).clientWidth + 1 && getComputedStyle(x).overflowX !== 'visible').length,
  )
  expect(over).toBe(0)
  const box = (await card.boundingBox())!
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(320)
})

test('en: the Arabic texts with the meaning in English, then «The explanation is available in Arabic» and the readings in Arabic', async ({ page }) => {
  const { card, body } = await open(page, 'en', 1)
  await expect(page.locator('.dt-head h1')).toHaveText('He is Allah')
  // The name in Arabic alone: no source of ours gives it in Latin letters.
  await expect(card.locator('.nd-name')).toHaveText('الصمد')
  expect(await card.locator('.nd-name').textContent()).not.toMatch(/[A-Za-z\u00C0-\u024F\u1E00-\u1EFF]/)
  const evidence = card.locator('.nd-part[data-id="quran:112:2"]')
  await expect(card.locator('[data-sec="evidence"] .nc-h')).toHaveText('The evidence')
  await expect(evidence.locator('.nd-ayah')).toHaveAttribute('lang', 'ar')
  await expect(evidence.locator('.translation[lang="en"]')).toBeVisible()
  // The readings: sent for English too, shown in Arabic under the line in English.
  expect(body.readings, 'the readings reach every language while the switch is on').toBeTruthy()
  const made = card.getByTestId('name-day-readings')
  await expect(made.locator('.nd-made-h')).toHaveText('An educational explanation prepared by the app, not quoted from the scholars')
  const line = made.getByTestId('name-day-in-arabic')
  await expect(line).toHaveText('The explanation is available in Arabic')
  await expect(line).toHaveAttribute('lang', 'en')
  const ar = made.getByTestId('name-day-readings-ar')
  await expect(ar).toHaveAttribute('lang', 'ar')
  await expect(ar).toHaveAttribute('dir', 'rtl')
  await expect(ar).toContainText(shown(body.readings!.meaning))
  for (const p of body.readings!.deep) await expect(ar).toContainText(shown(p))
  const order = await made.evaluate((el) => {
    const l = el.querySelector('[data-testid="name-day-in-arabic"]')!
    const a = el.querySelector('[data-testid="name-day-readings-ar"]')!
    return l.getBoundingClientRect().bottom <= a.getBoundingClientRect().top
  })
  expect(order).toBe(true)
  await shoot(page, card, 'app-en-390.png')
})

test('the readings in the other eight languages: the line in that language, the readings in Arabic', async ({ page }) => {
  const LINE: Record<string, string> = {
    ur: 'وضاحت عربی میں دستیاب ہے',
    id: 'Penjelasan tersedia dalam bahasa Arab',
    ms: 'Penerangan tersedia dalam bahasa Arab',
    tr: 'Açıklama Arapça olarak mevcuttur',
    fr: 'L’explication est disponible en arabe',
    es: 'La explicación está disponible en árabe',
    bn: 'ব্যাখ্যাটি আরবিতে পাওয়া যায়',
    hi: 'व्याख्या अरबी में उपलब्ध है',
  }
  await namesRoute(page, { quoted: false })
  await page.clock.setFixedTime(dayOf(1))
  for (const [lang, line] of Object.entries(LINE)) {
    await page.goto(`/today/name/1?lang=${lang}&theme=light`)
    const made = page.getByTestId('name-day').getByTestId('name-day-readings')
    await expect(made.getByTestId('name-day-in-arabic'), lang).toHaveText(line)
    await expect(made.getByTestId('name-day-readings-ar')).toHaveAttribute('lang', 'ar')
    await expect(made.getByTestId('name-day-readings-ar')).toContainText(shown(DATA.entries[0].readings.easy))
  }
})

// In the Arabic interface the numbers of the readings are written in Arabic digits, as every number of a source (NameEntry.tsx Cited);
// outside Arabic the readings keep their own.
test('ar: an ayah the readings cite by number is a link to its page in the reader (الحفيظ: هود 57)', async ({ page }) => {
  const { card, body } = await open(page, 'ar', 2)
  expect(body.entry.name).toBe('الحفيظ')
  const made = card.getByTestId('name-day-readings')
  const link = made.locator('a.nd-cite[data-cite="quran:11:57"]')
  await expect(link).toHaveText('هود ٥٧')
  await expect(link).toHaveAttribute('href', '/quran/11/57')
  await expect(made.locator('a.nd-cite[data-cite="quran:12:64"]')).toHaveText('يوسف ٦٤')
  // The reading's own words around it, letter for letter (rewritten from al-Saʿdi's quoted words, add-on 0072-add157 §1.2–1.3).
  await expect(made).toContainText('إثبات الاسم من هود ٥٧. وقال السعدي في قول يعقوب عليه السلام في يوسف ٦٤')
  await expect(made).toContainText(digitsIn(shown(DATA.entries.find((e) => e.n === 2)!.readings.meaning), 'ar'))
  await shoot(page, card, 'app-ar-390-links.png')
  await link.click()
  await expect(page).toHaveURL(/\/quran\/11\/57(\?|$)/)
  const p = passageOut('quran:11:57') as { text: string }
  await expect(page.locator('#a-57')).toBeVisible()
  // The reader shows the Complex's Uthmani text (CLAUDE.md §2 أ٢) and the passage is the everyday spelling (أ): the same
  // words, compared by their letters.
  const shownAyah = (await page.locator('#a-57').textContent()) ?? ''
  expect(letters(shownAyah)).toContain(letters(p.text.trim().split(' ').slice(0, 3).join(' ')))
})

test('en: the same links in the Arabic readings, under the line in English (الحفيظ)', async ({ page }) => {
  const { card } = await open(page, 'en', 2)
  const made = card.getByTestId('name-day-readings')
  await expect(made.getByTestId('name-day-in-arabic')).toHaveText('The explanation is available in Arabic')
  const link = made.getByTestId('name-day-readings-ar').locator('a.nd-cite[data-cite="quran:11:57"]')
  await expect(link).toHaveText('هود 57')
  await shoot(page, card, 'app-en-390-links.png')
  await link.click()
  await expect(page).toHaveURL(/\/quran\/11\/57(\?|$)/)
  await expect(page.locator('#a-57')).toBeVisible()
})

// الأول (15), the card this was written on, has its «أثره في قلبك» rewrite in the reading's place since next sends it
// (add-on 0072-add12: «heart» replaces an entry's reading, batch by batch), and the rewrite cites no number; الباطن
// (18) keeps its reading, which cites the same hadith.
test('ar: a hadith the readings cite by number, matched to HadeethEnc, is a link to its page (الباطن: مسلم 2713)', async ({ page }) => {
  const { card, body } = await open(page, 'ar', 18)
  expect(body.entry.name).toBe('الباطن')
  const link = card.getByTestId('name-day-readings').locator('a.nd-cite[data-cite="hadith:6335"]')
  await expect(link).toHaveText('مسلم ٢٧١٣')
  await expect(link).toHaveAttribute('href', '/hadith/6335')
  await link.click()
  await expect(page).toHaveURL(/\/hadith\/6335(\?|$)/)
  const h = hadithPair('6335', 'ar') as unknown as { ar: { attribution: string; grade: string } }
  await expect(page.locator('.hd-text')).toBeVisible()
  await expect(page.locator('.hd-page')).toContainText(h.ar.attribution)
  await expect(page.locator('.hd-page')).toContainText(h.ar.grade)
})

test('ar: what did not match is not in the readings, and no number is left outside a link (الستير، الآخر)', async ({ page }) => {
  for (const n of [96, 16]) {
    const { card } = await open(page, 'ar', n)
    const made = card.getByTestId('name-day-readings')
    await expect(made).toBeVisible()
    const text = (await made.locator('[data-testid="name-day-readings-ar"]').textContent()) ?? ''
    const linked = (await made.locator('a.nd-cite').allTextContents()).join(' ')
    // (each number in the digits it is shown in)
    const numbers = (x: string) => x.replace(/[^\d٠-٩]/g, '')
    expect(numbers(text)).toBe(numbers(linked))
    await expect(made).not.toContainText(/2590|2441|مسلم 2713|٢٥٩٠|٢٤٤١|مسلم ٢٧١٣/)
  }
})
