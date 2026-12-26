import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import registry from '../../data/sources.json' with { type: 'json' }
import FLAGS from '../release-flags.json' with { type: 'json' }
import kaaba from './fixtures/answer-kaaba.json' with { type: 'json' }
import { noTip } from './helpers/no-tip'
import { TODAY } from '../src/v2/daily/strings-today'
import { SOURCES_UI } from '../src/v2/sources/strings'
import { openSettings } from './helpers/look'

// «المصادر والشكر» and «أبلغ عن خطأ» (reply 0033 §أ3; boards Sources and SourcesN), on a preview of next (never the
// live link). next lacks migration 0014 until the orchestrator applies it, so the status route answers «no check yet»
// there; the tests that need a check or a pending update stub it, and every report is intercepted (nothing written).
//   cd web && BASE_URL=http://localhost:8843 npx playwright test e2e/v2-0033-sources.spec.ts --project=mobile
// SHOTS=dir saves the page (day, night) and the sheets there; COMPARE=dir also writes board|ours side by side.
test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.use({ serviceWorkers: 'block' })

const SHOTS = process.env.SHOTS
const COMPARE = process.env.COMPARE
const BOARDS = process.env.BOARDS ?? path.resolve(import.meta.dirname, '../../out/design-v2/three/screens')
const ar = SOURCES_UI.ar
const en = SOURCES_UI.en
type Src = { id: string; group: string; langs?: string[] }
const SOURCES = registry.sources as Src[]

const CHECKED = { checked_at: '2026-11-01', pending: [], meaning: null, mukhtasar: null }
async function stubStatus(page: Page, body: unknown = CHECKED) {
  await page.route('**/api/sources/status*', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) }))
  // Quran Foundation's extras off, as these checks are written («off here» below): the server's QF_EXTRAS (GET
  // /api/qf/extras, add-on 0072-add71) is a setting of the server under test, and next has it on
  await page.route('**/api/qf/extras', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ reciters: false, pages: false, sync: false, wbw: false }) }))
}
async function catchReports(page: Page) {
  const sent: unknown[] = []
  await page.route('**/api/report', async (r) => {
    sent.push(r.request().postDataJSON())
    await r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' })
  })
  return sent
}
const noHorizontalScroll = (page: Page) =>
  page.evaluate(() => {
    const scroller = document.querySelector('.dt-screen') as HTMLElement
    return document.documentElement.scrollWidth <= innerWidth && scroller.scrollWidth <= scroller.clientWidth
  })

/** The whole screen in one picture: the viewport grown to the scrolling area's height. */
async function fullShot(page: Page, file: string) {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  const h = await page.evaluate(() => {
    const el = document.querySelector('.dt-screen') as HTMLElement
    return Math.ceil(el.scrollHeight + el.getBoundingClientRect().top)
  })
  const vp = page.viewportSize()!
  await page.setViewportSize({ width: vp.width, height: h })
  await page.waitForTimeout(250)
  const bottom = await page.evaluate(() => Math.ceil(document.querySelector('.dt-main')!.getBoundingClientRect().bottom))
  await page.screenshot({ path: path.join(SHOTS, file), animations: 'disabled', clip: { x: 0, y: 0, width: vp.width, height: Math.min(h, bottom) } })
  await page.setViewportSize(vp)
}

/** board | ours, each 390 px wide, written to COMPARE/<board>.png. The board's picture is the 390-wide screen at 3×
 *  with a 28-point margin all round (1338 = 3 × (390 + 2 × 28)), so it is shown at 446 points, cropped by 28. */
async function compare(page: Page, board: string, ours: string) {
  if (!SHOTS || !COMPARE) return
  fs.mkdirSync(COMPARE, { recursive: true })
  const b64 = (f: string) => `data:image/png;base64,${fs.readFileSync(f).toString('base64')}`
  const p2 = await page.context().newPage()
  await p2.setViewportSize({ width: 820, height: 800 })
  await p2.setContent(
    `<body style="margin:0;background:#ddd;display:flex;gap:16px;align-items:flex-start;padding:8px;font:14px sans-serif">` +
      `<figure style="margin:0;width:390px"><figcaption>board ${board}</figcaption><div style="width:390px;overflow:hidden"><img style="display:block;width:446px;margin:-28px 0 -28px -28px" src="${b64(path.join(BOARDS, `${board}.png`))}"></div></figure>` +
      `<figure style="margin:0;width:390px"><figcaption>ours</figcaption><img style="width:390px" src="${b64(path.join(SHOTS, ours))}"></figure></body>`,
  )
  await p2.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0))
  await p2.screenshot({ path: path.join(COMPARE, `${board}.png`), fullPage: true })
  await p2.close()
}

// The sources of the search by root's data the server here was built with: what vite.config.ts reads for __ROOTS_DATA__
// (web/public/roots, made from data/sources; both are outside git, so the gate's build has none).
const ROOTS_FILE = path.resolve(import.meta.dirname, '../public/roots/roots.json')
const ROOTS_FROM: string[] = fs.existsSync(ROOTS_FILE) ? ((JSON.parse(fs.readFileSync(ROOTS_FILE, 'utf8')) as { sources?: string[] }).sources ?? []) : []
// The new calendar's library is credited where that calendar is (VITE_POLISH_CALENDAR; feb970481, B16): the switch of the
// set the server here was started with (web/release-flags.json: off in the store's).
const CALENDAR = FLAGS[process.env.RELEASE_FLAGS === 'premium' ? 'premium' : 'store'].VITE_POLISH_CALENDAR === 'on'
const shownHere = (flag?: string) =>
  flag === 'calendar' ? CALENDAR : flag === 'roots' ? ROOTS_FROM.includes('qul') : flag === 'roots-qac' ? ROOTS_FROM.includes('qac-0.4') : flag !== 'qf'
const HAVE_QUL_ROOTS = shownHere('roots')

test.describe('the page', () => {
  test('ar, day: every registry source in its group, counts from the data, the last check from the Worker, the du\'a', async ({ page }) => {
    await stubStatus(page)
    await page.goto('/sources?lang=ar&theme=light')
    await expect(page.getByRole('heading', { level: 1, name: ar.title })).toBeVisible()
    await expect(page.locator('.sr-intro')).toHaveText(ar.intro)
    // The groups in the board's order, each with exactly its registry sources.
    const groups = page.locator('section.sr-group')
    await expect(groups).toHaveCount(registry.groups.length)
    for (const [i, g] of registry.groups.entries()) {
      await expect(groups.nth(i).locator('h2')).toHaveText(g.name.ar)
      const ids = await groups.nth(i).locator('.sr-row').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.source))
      // Quran Foundation's row shows only while the server's QF_EXTRAS is on (add-on 0072-add71); off here.
      // The root search's rows show only for the source its data in this build comes from (vite.config.ts __ROOTS_DATA__).
      expect(ids).toEqual(SOURCES.filter((s) => s.group === g.id && shownHere((s as { flag?: string }).flag)).map((s) => s.id))
    }
    // Counts come from the data: QuranEnc's languages (27), not a number written by hand.
    const qe = SOURCES.find((s) => s.id === 'quranenc')!.langs!.length
    const arNum = (n: number) => new Intl.NumberFormat('ar-u-nu-arab').format(n)
    await expect(page.locator('[data-source=quranenc] .sr-row-sub')).toContainText(`إلى ${arNum(qe)} لغة`)
    await expect(page.locator('[data-source=hadeethenc] .sr-row-meta')).toHaveText('الإصدار ١٫٧٫٠')
    await expect(page.locator('[data-source=ksu] .sr-row-meta')).toHaveText('٥ أكتوبر ٢٠٢٦')
    await expect(page.locator('[data-source=adhan] .sr-row-sub')).toContainText('رخصة MIT')
    await expect(page.locator('[data-source=osm] .sr-row-sub')).toContainText('© OpenStreetMap contributors')
    await expect(page.locator('.sr-follow')).toContainText('آخر فحص: ١ نوفمبر ٢٠٢٦.')
    await expect(page.locator('.sr-dua')).toHaveText('جزى الله القائمين على هذه المصادر خير الجزاء، فلولا عملهم ما كان هذا التطبيق.')
    // One filled button on the page (V2 rule 4), every row and button a 44-point target.
    await expect(page.locator('.sr-btn-primary')).toHaveCount(1)
    for (const h of await page.locator('.sr-row, .sr-btn, .dt-head button').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))) expect(h).toBeGreaterThanOrEqual(44)
    expect(await noHorizontalScroll(page)).toBe(true)
    await fullShot(page, 'Sources.png')
    await compare(page, 'Sources', 'Sources.png')
  })

  test('the phone on dark keeps the day page (reply 0043-add7)', async ({ page }) => {
    await stubStatus(page)
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto('/sources?lang=ar')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
    expect(bg).toBe('rgb(246, 244, 239)')
    await expect(page.locator('.sr-dua')).toBeVisible()
  })

  test('without a check yet (next before the first of the month): no «آخر فحص», nothing invented', async ({ page }) => {
    await page.goto('/sources?lang=ar&theme=light')
    await expect(page.locator('.sr-follow')).toContainText(ar.followBody)
    // The preview's D1 has no source_checks table yet, or no row in it.
    await expect(page.locator('.sr-checked')).toHaveCount(0)
  })

  test('320 px and 130 % text: no horizontal scroll, rows grow', async ({ page }) => {
    await stubStatus(page)
    await page.setViewportSize({ width: 320, height: 700 })
    await page.addInitScript(() => {
      document.addEventListener('DOMContentLoaded', () => (document.documentElement.style.fontSize = '130%'))
    })
    await page.goto('/sources?lang=ar&theme=light')
    await expect(page.locator('[data-source=ksu]')).toBeVisible()
    expect(await noHorizontalScroll(page)).toBe(true)
    // At 320 the date sits under the row's line, the chevron stays at the end.
    const [text, meta] = await Promise.all([page.locator('[data-source=ksu] .sr-row-text').boundingBox(), page.locator('[data-source=ksu] .sr-row-meta').boundingBox()])
    expect(meta!.y).toBeGreaterThanOrEqual(text!.y + text!.height - 1)
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'Sources-320-130.png'), animations: 'disabled' })
  })
})

test.describe('the sheets', () => {
  test('a row opens its facts; outside links have no opener and no Referer; keyboard and Escape', async ({ page }) => {
    await stubStatus(page)
    await page.goto('/sources?lang=ar&theme=light')
    const row = page.locator('[data-source=hadeethenc]')
    await row.focus()
    await page.keyboard.press('Enter')
    const sheet = page.locator('dialog.v2-sheet[open]')
    await expect(sheet.locator('.v2-src-name')).toHaveText('موسوعة الأحاديث النبوية المترجمة')
    const label = (l: string) => sheet.locator('.v2-src-row', { has: page.locator('dt', { hasText: new RegExp(`^${l}$`) }) })
    await expect(label(ar.rowTake).locator('dd')).toHaveText('نص الحديث ودرجته ومخرّجه، وشرحه وفوائده، وترجماتها')
    await expect(label(ar.rowVersion).locator('dd')).toHaveText('١٫٧٫٠')
    await expect(label(ar.rowFetched).locator('dd')).toHaveText('١٢ أكتوبر ٢٠٢٦')
    await expect(label(ar.rowTerms).locator('dd')).toContainText('بشروطهم السبعة')
    for (const a of await sheet.locator('a[href^="https://"]').all()) {
      await expect(a).toHaveAttribute('rel', 'noopener noreferrer')
      await expect(a).toHaveAttribute('referrerpolicy', 'no-referrer')
      await expect(a).toHaveAttribute('target', '_blank')
    }
    await expect(sheet.getByRole('link', { name: ar.openSite })).toHaveAttribute('href', 'https://hadeethenc.com/')
    if (SHOTS) await sheet.screenshot({ path: path.join(SHOTS, 'Sources-sheet-hadeethenc.png'), animations: 'disabled' })
    await page.keyboard.press('Escape')
    await expect(sheet).toHaveCount(0)
    await expect(row).toBeFocused()
  })

  test('QuranEnc: the version of the reader\'s language translation, from D1 (fr), and an update waiting', async ({ page }) => {
    // Unstubbed first: the preview's own D1 answers with the French translation's version.
    const live = (await (await page.request.get('/api/sources/status?lang=fr')).json()) as { meaning: { key: string; version: string; translator: string } | null }
    expect(live.meaning?.key).toBe('french_rashid')
    await stubStatus(page, { ...CHECKED, pending: [{ source: 'quranenc', key: 'french_rashid', lang: 'fr', ours: live.meaning!.version, theirs: '9.9.9' }], meaning: live.meaning })
    await page.goto('/sources?lang=fr&theme=light')
    const fr = SOURCES_UI.fr
    await expect(page.locator('[data-source=quranenc] .sr-badge')).toHaveText(fr.pending)
    await page.locator('[data-source=quranenc]').click()
    const sheet = page.locator('dialog.v2-sheet[open]')
    const dd = (l: string) => sheet.locator('.v2-src-row', { has: page.locator('dt', { hasText: new RegExp(`^${l}$`) }) }).locator('dd')
    await expect(dd(fr.rowVersion)).toContainText(`français : ${live.meaning!.version}`)
    await expect(dd(fr.rowVersion)).toContainText(fr.pendingVersion.replace('{v}', '9.9.9'))
    await expect(dd(fr.rowPrepared)).toContainText(live.meaning!.translator)
    await expect(dd(fr.rowChecked)).toHaveText('1 novembre 2026')
    if (SHOTS) await sheet.screenshot({ path: path.join(SHOTS, 'Sources-sheet-quranenc-fr.png'), animations: 'disabled' })
  })

  test('QUL\'s roots (add-on 0072-add149 §2): the corpus\'s licence linked, and QUL\'s terms with the corpus\'s conditions, both', async ({ page }) => {
    test.skip(!HAVE_QUL_ROOTS, 'the root search\'s data of this server is not QUL\'s')
    await stubStatus(page)
    for (const lang of ['ar', 'en'] as const) {
      await page.goto(`/sources?lang=${lang}&theme=light`)
      await page.locator('[data-source=qul-roots]').click()
      const sheet = page.locator('dialog.v2-sheet[open]')
      const s = SOURCES_UI[lang]
      const dd = (l: string) => sheet.locator('.v2-src-row', { has: page.locator('dt', { hasText: new RegExp(`^${l}$`) }) }).locator('dd')
      await expect(dd(s.rowLicence)).toContainText('GNU GPL v3')
      await expect(dd(s.rowLicence).getByRole('link', { name: s.licenceLink })).toHaveAttribute('href', 'https://corpus.quran.com/license.jsp')
      await expect(dd(s.rowTerms)).toContainText(lang === 'ar' ? 'رخصة جنو العمومية، الإصدار الثالث' : 'the GNU General Public License, version 3')
      await expect(dd(s.rowTerms).getByRole('link', { name: s.termsLink })).toHaveAttribute('href', 'https://qul.tarteel.ai/faq')
      // No person's name in the sheet (CLAUDE.md §14); no Latin letter inside the Arabic terms (CLAUDE.md §8).
      await expect(sheet).not.toContainText(/Dukes|Kais/)
      if (lang === 'ar') expect(/[A-Za-z]/.test(await dd(s.rowTerms).evaluate((e) => e.firstChild?.textContent ?? ''))).toBe(false)
      if (SHOTS) await sheet.screenshot({ path: path.join(SHOTS, `Sources-sheet-qul-roots-${lang}.png`), animations: 'disabled' })
      await page.keyboard.press('Escape')
      await expect(sheet).toHaveCount(0)
    }
  })

  test('Arabic reader: QuranEnc says each translation has its version (no Arabic translation of the meanings)', async ({ page }) => {
    await stubStatus(page)
    await page.goto('/sources?lang=ar&theme=light')
    await page.locator('[data-source=quranenc]').click()
    await expect(page.locator('dialog.v2-sheet[open]')).toContainText(ar.versionEach)
  })
})

test.describe('«أبلغ عن خطأ»', () => {
  test('from the sources page: no place; the type first; the note and its line; the server gets kind and note only', async ({ page }) => {
    await stubStatus(page)
    const sent = await catchReports(page)
    await page.goto('/sources?lang=ar&theme=light')
    await page.getByRole('button', { name: ar.report }).click()
    const sheet = page.locator('dialog.v2-sheet[open]')
    await expect(sheet.getByRole('heading', { name: ar.reportTitle })).toBeVisible()
    await expect(sheet.locator('.sr-where')).toHaveCount(0)
    const send = sheet.getByRole('button', { name: ar.send })
    await expect(send).toBeDisabled()
    await expect(sheet.getByRole('group', { name: ar.typeLegend }).getByRole('radio')).toHaveCount(4)
    await expect(sheet.getByText(ar.noteHint)).toBeVisible()
    await sheet.getByRole('radio', { name: ar.typeTranslation }).check()
    await expect(send).toBeEnabled()
    const note = sheet.getByRole('textbox', { name: ar.noteLabel })
    await expect(note).toHaveAttribute('maxlength', '500')
    await note.fill('كلمة في الترجمة الفرنسية')
    if (SHOTS) await sheet.screenshot({ path: path.join(SHOTS, 'Report-sources.png'), animations: 'disabled' })
    await send.click()
    await expect(sheet.getByRole('status')).toHaveText(ar.sent)
    expect(sent).toEqual([{ kind: 'translation', note: 'كلمة في الترجمة الفرنسية' }])
  })

  test('from the hadith page (en): the hadith number, the language, the source and the version of the part reported', async ({ page }) => {
    const sent = await catchReports(page)
    await page.goto('/hadith/5503?lang=en&theme=light')
    await page.locator('#hd-text .hd-source').click()
    const outer = page.locator('dialog[open]').first()
    await outer.getByRole('button', { name: en.report }).click()
    const sheet = page.locator('dialog.v2-sheet[open]')
    const where = sheet.locator('.sr-where')
    await expect(where).toContainText('No. 5503')
    await expect(where).toContainText('English')
    await expect(where).toContainText('Encyclopedia of Translated Prophetic Hadiths')
    // The reader's translation (and its explanation) has the English file's version; the Arabic text has the Arabic one.
    const enVersion = (await where.locator('.sr-ver').textContent())!
    expect(enVersion).toMatch(/^Version \d+\.\d+\.\d+$/)
    await sheet.getByRole('radio', { name: en.typeTranslation }).check()
    await expect(where.locator('.sr-ver')).toHaveText(enVersion)
    await sheet.getByRole('radio', { name: en.typeText }).check()
    const arVersion = (await where.locator('.sr-ver').textContent())!
    expect(arVersion).toMatch(/^Version \d+\.\d+\.\d+$/)
    expect(arVersion).not.toBe(enVersion)
    if (SHOTS) await sheet.screenshot({ path: path.join(SHOTS, 'Report-hadith-en.png'), animations: 'disabled' })
    await sheet.getByRole('button', { name: en.send }).click()
    await expect(sheet.getByRole('status')).toHaveText(en.sent)
    expect(sent).toEqual([{ kind: 'text', loc: { type: 'hadith', id: '5503', lang: 'en', source: 'hadeethenc', version: arVersion.replace('Version ', 'v') } }]) // (sent as the source writes it)
  })

  test('from the ayah sheet (fr): a «translation» is QuranEnc\'s with its version; the text stays KSU\'s', async ({ page }) => {
    // The version the preview's D1 serves for the French meaning (unstubbed).
    const live = (await (await page.request.get('/api/sources/status?lang=fr')).json()) as { meaning: { key: string; version: string } | null }
    expect(live.meaning?.key).toBe('french_rashid')
    await stubStatus(page)
    const sent = await catchReports(page)
    await page.goto('/quran/2/255?lang=fr&theme=light')
    await page.locator('dialog.sheet[open] .rd-source').first().click()
    const about = page.locator('dialog.v2-sheet[open]')
    await about.getByRole('button', { name: SOURCES_UI.fr.report }).click()
    const sheet = page.locator('dialog.v2-sheet[open]').last()
    const where = sheet.locator('.sr-where')
    const name = (id: string) => (registry.sources.find((x) => x.id === id)!.name as Record<string, string>).fr
    await sheet.getByRole('radio', { name: SOURCES_UI.fr.typeText }).check()
    await expect(where.locator('[data-source]')).toHaveAttribute('data-source', 'ksu')
    await expect(where).toContainText(name('ksu'))
    await sheet.getByRole('radio', { name: SOURCES_UI.fr.typeTranslation }).check()
    await expect(where.locator('[data-source]')).toHaveAttribute('data-source', 'quranenc')
    await expect(where).toContainText(name('quranenc'))
    await expect(where.locator('.sr-ver')).toContainText(live.meaning!.version.replace(/^v/i, ''))
    if (SHOTS) await sheet.screenshot({ path: path.join(SHOTS, 'Report-ayah-fr.png'), animations: 'disabled' })
    await sheet.getByRole('button', { name: SOURCES_UI.fr.send }).click()
    await expect(sheet.getByRole('status')).toHaveText(SOURCES_UI.fr.sent)
    expect(sent).toEqual([{ kind: 'translation', loc: { type: 'ayah', id: '2:255', lang: 'fr', source: 'quranenc', version: live.meaning!.version } }])
    expect(live.meaning!.version).toBe('1.0.3')
  })

  test('from the ayah sheet (ar): the ayah, Arabic, the Electronic Mushaf; and «كل المصادر والشكر» leads to the page', async ({ page }) => {
    await stubStatus(page)
    const sent = await catchReports(page)
    await page.goto('/quran/2/255?lang=ar&theme=light')
    await page.locator('dialog.sheet[open] .rd-source').first().click()
    const about = page.locator('dialog.v2-sheet[open]')
    await expect(about.locator('.sr-foot')).toBeVisible()
    if (SHOTS) await about.screenshot({ path: path.join(SHOTS, 'AboutSource-ayah-foot.png'), animations: 'disabled' })
    await about.getByRole('button', { name: ar.report }).click()
    const sheet = page.locator('dialog.v2-sheet[open]').last()
    const where = sheet.locator('.sr-where')
    await expect(where).toContainText('البقرة ٢٥٥')
    await expect(where).toContainText('العربية')
    await expect(where).toContainText('المصحف الإلكتروني')
    await sheet.getByRole('radio', { name: ar.typeText }).check()
    await sheet.getByRole('button', { name: ar.send }).click()
    await expect(sheet.getByRole('status')).toHaveText(ar.sent)
    expect(sent).toEqual([{ kind: 'text', loc: { type: 'ayah', id: '2:255', lang: 'ar', source: 'ksu' } }])
    // Escape closes the report alone; «عن المصدر» stays, and so does the ayah sheet under it.
    await page.keyboard.press('Escape')
    await expect(page.locator('dialog[open]')).toHaveCount(2)
    await about.getByRole('link', { name: ar.allSources }).click()
    await expect(page).toHaveURL(/\/sources/)
    await expect(page.getByRole('heading', { level: 1, name: ar.title })).toBeVisible()
    await expect(page.locator('dialog[open]')).toHaveCount(0)
  })

  test('from the answer card (fr): «عن المصدر» of an ayah gives its place, and its meaning is reported as QuranEnc\'s', async ({ page }) => {
    // The answer's first-time tip (V2 c20) dims the page and takes the tap on «عن المصدر»: not what this test is about.
    await noTip(page)
    // The fixture's answer with each ayah's French meaning as the preview's D1 serves it, so no model is called.
    const quotes = []
    for (const q of kaaba.quotes) quotes.push({ ...q, meaning: (await (await page.request.get(`/api/passage/${encodeURIComponent(q.id)}?ml=fr`)).json()).meaning })
    const m = quotes[0].meaning as { source_key: string; version: string }
    expect(m.source_key).toBe('french_rashid')
    await page.route('**/api/ask', (r) => r.fulfill({ json: { ...kaaba, quotes, answer_lang: 'fr' } }))
    await page.route('**/api/explain**', (r) => r.fulfill({ status: 404, json: { error: 'not_found' } }))
    const sent = await catchReports(page)
    await page.goto('/?lang=fr&theme=light')
    await page.locator('#q:visible').fill('Pourquoi les musulmans se tournent-ils vers la Kaaba ?')
    await page.locator('button.send:visible').click()
    const card = page.locator('.turn').last().locator('article.card')
    await card.locator('.v2-srcline:visible').first().click()
    const about = page.locator('dialog.v2-sheet[open]')
    await about.getByRole('button', { name: SOURCES_UI.fr.report }).click()
    const sheet = page.locator('dialog.v2-sheet[open]').last()
    const where = sheet.locator('.sr-where')
    await sheet.getByRole('radio', { name: SOURCES_UI.fr.typeTranslation }).check()
    await expect(where.locator('[data-source]')).toHaveAttribute('data-source', 'quranenc')
    await expect(where.locator('.sr-ver')).toContainText(m.version.replace(/^v/i, ''))
    await sheet.getByRole('button', { name: SOURCES_UI.fr.send }).click()
    await expect(sheet.getByRole('status')).toHaveText(SOURCES_UI.fr.sent)
    expect(sent).toEqual([{ kind: 'translation', loc: { type: 'ayah', id: '106:3', lang: 'fr', source: 'quranenc', version: m.version } }])
  })

  test('the daily limit reached says so kindly', async ({ page }) => {
    await stubStatus(page)
    await page.route('**/api/report', (r) => r.fulfill({ status: 429, contentType: 'application/json', body: '{"ok":false,"error":"rate_limited"}' }))
    await page.goto('/sources?lang=ar&theme=light')
    await page.getByRole('button', { name: ar.report }).click()
    const sheet = page.locator('dialog.v2-sheet[open]')
    await sheet.getByRole('radio', { name: ar.typeOther }).check()
    await sheet.getByRole('button', { name: ar.send }).click()
    await expect(sheet.getByRole('status')).toHaveText(ar.limited)
  })
})

test('the settings lead to the page, and back returns', async ({ page }) => {
  await stubStatus(page)
  await page.goto('/?lang=ar&theme=light')
  await openSettings(page)
  await page.locator('dialog[open]').getByRole('button', { name: ar.title }).click()
  await expect(page).toHaveURL(/\/sources/)
  await expect(page.getByRole('heading', { level: 1, name: ar.title })).toBeVisible()
  await page.getByRole('button', { name: TODAY.ar.back }).click()
  await expect(page).not.toHaveURL(/\/sources/)
})
