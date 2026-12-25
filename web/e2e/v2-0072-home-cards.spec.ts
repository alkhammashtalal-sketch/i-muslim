import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { HOME } from '../src/v2/home/strings'
import { HOME_CARDS } from '../src/v2/home/yourday/strings'
import { SHORTCUTS } from '../src/v2/daily/shortcuts/strings-shortcuts'
import en from '../src/i18n/en'
import { namesRoute } from './names-stub'

// «يومك» as cards (add-on 0072-add161 §2; the coordinator's choices by Talal's mandate, 0072-add163 §1), on a preview
// (never a deployed link), in Arabic and English at 390 and 360:
//   D  every card expanded by the reader («وسّع الكل»): the home page's sections in the same order and with the same
//      text as 9a44ce3f's build (the reference e2e/fixtures/home-dom-9a44ce3f.json, written by this spec with REF_OUT
//      against that build); the one thing added is «+ أضف بطاقة» at the end. Since add-on 0072-add177 §0 (Talal, 15
//      November 20:44) every card is compact by default (e2e/daily-short-0072-add177.spec.ts): the tests that need the
//      sections as they were start from that expanded layout
//   U  «رتّب يومك» by «أعلى / أسفل» and the arrow keys on the handle: announced, kept after a reload
//   G  by dragging the handle
//   H  hide by the long press's sheet, show again from «أضف بطاقة»
//   C  «اختصر الكل / وسّع الكل»; a compact card opens in place (180 ms) and folds back; since add-on 0072-add220 §3
//      (decision 260(ج)) the compact card is the widget's folded paper card, and opened in place its body is the
//      widget's open card (wc-ayah-body, wc-hadith-body); a card the reader made «expanded» keeps its full card
//   R  «إعادة الترتيب الافتراضي»
//   M  reduced motion: no transition
//   N  the new cards from «أضف بطاقة», with their previews
// SHOTS=dir saves the default, «رتّب يومك», the add list and the compact page.
//   npx vite preview --port 4151 && BASE_URL=http://localhost:4151 npx playwright test e2e/v2-0072-home-cards.spec.ts --project=mobile
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh' })
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.skip(({ isMobile }) => !isMobile, 'phone widths: the mobile project')

const SHOTS = process.env.SHOTS ?? ''
const REF_OUT = process.env.REF_OUT ?? ''
const REF = path.resolve(import.meta.dirname, 'fixtures/home-dom-9a44ce3f.json')
const DAY = new Date('2026-10-25T10:00:00+03:00')
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }
const KEY = 'muslim.home.cards.v1'
/** The reader's «وسّع الكل» on the default (add-on 0072-add177 §0: the default is every card compact), with
 *  «شاركهم الأجر» (add-on 0072-add179 §2, after the reference build) hidden, so the page compares with 9a44ce3f's. */
const EXPANDED = {
  cards: ['wird', 'shortcuts', 'ayah', 'hadith', 'mawaqif', 'ramadan', 'name', 'salaf', 'shareAjr', 'nextPrayer', 'prayerLesson', 'wuduLesson', 'fasting', 'qibla', 'weather'].map((id, k) => ({ id, on: k < 8, size: k < 8 ? 'expanded' : 'compact' })),
  tilesOff: [],
  v: 2,
}
const SAMPLES = path.resolve(import.meta.dirname, '../../data/samples')
/** The cards drawn by default on the fixed day, in Talal's order (add-on 0072-add220 §2): «رمضان» has its frame (out
 *  of season it draws nothing); «من أقوال السلف» in Arabic and in English too since its reviewed rows (add-on
 *  0072-add163 §ب); «وِردي اليوم» waits for the reading plan; «شاركهم الأجر» last (add-on 0072-add179 §2). */
const DEFAULT_ORDER = () => ['shortcuts', 'name', 'qudsi', 'ayah', 'hadith', 'salaf', 'mawaqif', 'ramadan', 'shareAjr']
/** EXPANDED's own order, a reader's saved one: kept, with «الحديث القدسي لليوم» right after «اسم الله لليوم» (add-on
 *  0072-add220 §2); «شاركهم الأجر» hidden. */
const SAVED_ORDER = () => ['shortcuts', 'ayah', 'hadith', 'mawaqif', 'ramadan', 'name', 'qudsi', 'salaf']
/** The reference build's words renamed since: «كتب العقيدة» → «مكتبة العقيدة» (add-on 0072-add220 §2) → «المكتبة», the
 *  app's own word, once the tile opened every book (library-34; fixes-34, fix 3); the cards' button «شارك العلم» →
 *  «شارك كبطاقة», one name everywhere (all-pages-1224 §3). */
const RENAMED = (line: string) =>
  line
    .replace(/م?كتبة?العقيدة/, 'المكتبة')
    .replace(/(Books|Library) ofcreed/, 'Library')
    .replace(/شارك العلم$/, 'شارك كبطاقة')
    .replace(/Share knowledge$/, 'Share as a card')
const COMBOS = [
  ['ar', 390],
  ['ar', 360],
  ['en', 390],
  ['en', 360],
] as const

const firstLine = (f: string) => JSON.parse(fs.readFileSync(path.join(SAMPLES, f), 'utf8').split('\n')[0]) as Record<string, unknown>

/** The day's texts from the repository's samples (data/samples, the sources' own rows): the ayah and the hadith. */
async function stubDay(page: Page) {
  const q = firstLine('quran.sample.jsonl')
  const h = firstLine('hadith.sample.jsonl')
  const passage = {
    id: q.id,
    kind: 'ayah',
    text: q.text,
    text_en: q.text_en,
    ref: q.ref,
    url: q.url,
    verified: true,
    ayah: { sura: q.sura, aya: q.aya, page: q.page, suraName: q.sura_name, suraAyat: 7 },
  }
  const hadith = {
    id: h.id,
    lang: 'ar',
    title: h.title,
    text: h.hadeeth,
    intro: null,
    attribution: h.attribution ?? null,
    grade: h.grade ?? null,
    explanation: null,
    hints: [],
    words: [],
    reference: null,
    categories: [],
    class: 'sahih',
    tier: '',
    version: h.version ?? null,
    url: `https://hadeethenc.com/ar/browse/hadith/${h.id}`,
  }
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  // the day's hadith from the sample: a build with data reads its own day-hadith files first (add-on 0072-add236 §2)
  await page.route('**/hadith-day/**', (r) => r.fulfill({ status: 404, body: '' }))
  await page.route(/^https?:\/\/[^/]+\/api\//, (r) => {
    const u = new URL(r.request().url())
    if (u.pathname.startsWith('/api/passage/quran:')) return r.fulfill({ json: passage })
    // outside Arabic the Worker gives only a hadith the reader understands (add-on 0072-add177 §2): with its row in the
    // language, the sample's own text standing in for it here
    if (u.pathname === '/api/today')
      return r.fulfill({ json: { day: '2026-10-25', hadith: u.searchParams.get('lang') === 'ar' ? { ar: hadith } : { ar: hadith, tr: { ...hadith, lang: u.searchParams.get('lang') } } } })
    return r.fallback()
  })
  await namesRoute(page)
  await page.route(/^https?:\/\/[^/]+\/api\//, (r, req) => (/\/api\/(passage|today|names)/.test(req.url()) ? r.fallback() : r.fulfill({ status: 404, json: { ok: false } })))
}

/** `look`: the home's look in the reader's settings (the settings API, as e2e/home-sky-0072-add220.spec.ts): D compares
 *  the page with the reference build's, whose blue date card «السماء» (the default since add-on 0072-add220 §4) puts in
 *  the sky instead, so D is read under «الأصلي». */
async function setup(page: Page, o: { layout?: unknown; reduce?: boolean; look?: string } = {}) {
  await page.clock.install({ time: DAY })
  if (o.reduce) await page.emulateMedia({ reducedMotion: 'reduce' })
  await stubDay(page)
  await page.addInitScript(
    ([place, key, layout, look]) => {
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('muslim.place.v1', JSON.stringify(place))
      if (look) localStorage.setItem('imuslim.settings.v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('imuslim.settings.v1') ?? '{}'), look }))
      if (!sessionStorage.getItem('yd-seeded')) {
        if (layout) localStorage.setItem(key as string, JSON.stringify(layout))
        else localStorage.removeItem(key as string)
        sessionStorage.setItem('yd-seeded', '1')
      }
    },
    [RIYADH, KEY, o.layout ?? null, o.look ?? null] as const,
  )
}

async function open(page: Page, lang: string, width: number, cards = true) {
  await page.setViewportSize({ width, height: 844 })
  await page.goto(`/?lang=${lang}&theme=light`)
  // the home drawn (under «السماء» the date is the sky's, add-on 0072-add220 §4)
  await expect(page.locator('.v2-home')).toBeVisible({ timeout: 15000 })
  if (cards) {
    await expect(page.locator('.dc-ayah-card, [data-card="ayah"] .yd-kc').first()).toBeVisible()
    await expect(page.locator('.dc-hadith-card, [data-card="hadith"] .yd-kc').first()).toBeVisible()
  } else await expect(page.locator('.dc-hadith-card, [data-card="hadith"] .yd-kc').first()).toBeVisible()
  await page.clock.runFor(500)
}

/** The home page's sections in order: tag, classes, test id and text, the cards' frames (no box of their own)
 *  looked through. The live regions and «+ أضف بطاقة» are named apart. */
const signature = (page: Page) =>
  page.evaluate(() => {
    const out: string[] = []
    const walk = (el: Element) => {
      for (const c of el.children) {
        if (c.classList.contains('yd-frame')) {
          walk(c)
          continue
        }
        if (c.tagName === 'DIALOG') continue
        const cls = [...c.classList].sort().join('.')
        const tid = c.getAttribute('data-testid')
        // the device voice's buttons under the ayah come when the phone's voices are known (not part of this change)
        const copy = c.cloneNode(true) as Element
        for (const x of copy.querySelectorAll('.dc-listen')) x.remove()
        // «صفحة الحديث:» before the day's hadith, for screen readers only, came after the reference build (B8 of 1.3)
        for (const x of copy.querySelectorAll('[data-sr="hadith-page"]')) x.remove()
        const text = (copy.textContent ?? '').replace(/\s+/g, ' ').trim()
        out.push(`${c.tagName.toLowerCase()}${cls ? '.' + cls : ''}${tid ? `[${tid}]` : ''} ${text}`)
      }
    }
    walk(document.querySelector('.v2-home')!)
    return out
  })

/** The reference's ayah line in its parts: the card's title, the sura's title, its order and count, the ayah, the rest. */
const AYAH_LINE = {
  ar: /^(article\.dc-ayah-card\S* آية اليوم)(.+)(ترتيبها ١آياتها ٧)(.+)( ١صفحة ١.*)$/,
  en: /^(article\.dc-ayah-card\S* Ayah of the day)(.+)(Surah 17 ayat)(.+)( ١Page 1.*)$/,
}
/** The reference's lines as this build writes the ayah (add-on 0072-add167, src/quran/mushaf-ayah): the King Fahd
 *  Complex's sura title and words where the build has the Complex's file (public/uthmani/hafs.json, made from files
 *  outside git), as the reference build had; where it has not, as on GitHub, what the card shows then: the sura's name and
 *  (أ)'s own text, here the sample's. Every other word of the line, and every other line, is the reference's. */
async function asBuilt(page: Page, lang: 'ar' | 'en', lines: string[]) {
  const file = await page.request.get('/uthmani/hafs.json')
  if (file.ok() && /json/.test(file.headers()['content-type'] ?? '')) return lines
  const q = firstLine('quran.sample.jsonl') as { sura: number; sura_name: string; text: string }
  const name = lang === 'ar' ? `سورة ${q.sura_name}` : fill(en.suraNum, { n: q.sura })
  return lines.map((l) => l.replace(AYAH_LINE[lang], (_, title, _sura, counts, _ayah, rest) => title + name + counts + q.text + rest))
}

const cardOrder = (page: Page) => page.locator('.yd-frame').evaluateAll((els) => els.map((e) => e.getAttribute('data-card')))
const visible = async (l: Locator) => (await l.count()) > 0 && (await l.first().isVisible())

async function openArrange(page: Page) {
  await page.getByTestId('yd-add').click()
  await page.getByTestId('yd-open-arrange').click()
  await expect(page.getByTestId('yd-arrange')).toBeVisible()
}
const closeSheet = (page: Page) => page.locator('dialog[open] .sheet-head .icon-btn').click()

/** A long press on a card (held 700 ms), then released. */
async function hold(page: Page, l: Locator) {
  await l.scrollIntoViewIfNeeded()
  const b = (await l.boundingBox())!
  await page.mouse.move(b.x + b.width / 2, b.y + Math.min(30, b.height / 2))
  await page.mouse.down()
  await page.clock.runFor(700)
  await page.mouse.up()
}

// ---------- the reference from 9a44ce3f's build (run once against that build, one page per language and width)
for (const [lang, width] of COMBOS)
  test(`REF: 9a44ce3f’s home page, its sections and texts (${lang} ${width})`, async ({ page }) => {
    test.skip(!REF_OUT, 'REF_OUT not given')
    // run against 9a44ce3f's own build, where «الأصلي» is its page
    await setup(page, { layout: EXPANDED, look: 'original' })
    await open(page, lang, width)
    const ref = fs.existsSync(REF_OUT) ? JSON.parse(fs.readFileSync(REF_OUT, 'utf8')) : { build: '9a44ce3f', day: DAY.toISOString(), sections: {} }
    ref.sections[`${lang}-${width}`] = await signature(page)
    fs.writeFileSync(REF_OUT, JSON.stringify(ref, null, 1) + '\n')
  })

for (const [lang, width] of COMBOS) {
  const H = HOME_CARDS[lang]
  const S = SHORTCUTS[lang]
  const ayah = HOME[lang].ayahDayTitle
  const hadith = HOME[lang].hadithDayTitle

  test.describe(`${lang} at ${width}`, () => {
    // the page 9a44ce3f's reference is of, «الأصلي», was removed by Talal's word of 16 December (talal-1216-review.md §3):
    // the three instrument looks draw the same day page (.v2-home) under their sky, so the comparison holds there, line
    // for line («السماء» and «النجوم» put the date in the sky, the looks of add255 draw their own page)
    for (const look of ['khalil', 'zaman', 'maghribi'])
    test(`D: by default the page is 9a44ce3f’s, with «+ أضف بطاقة» alone added at its end; nothing stored (${look})`, async ({ page }) => {
      test.skip(!!REF_OUT)
      await setup(page, { layout: EXPANDED, look })
      await open(page, lang, width)
      await expect(page.locator('.day-date')).toBeVisible()
      const ref = JSON.parse(fs.readFileSync(REF, 'utf8')) as { sections: Record<string, string[]> }
      const now = await signature(page)
      const added = now.filter((s) => /\[yd-(add|live)\]/.test(s))
      expect(added).toHaveLength(2)
      // the tiles in Talal's order since add-on 0072-add254 (its own spec, e2e/tiles-order-0072-add254.spec.ts): the
      // shortcuts' line is compared without them; every other line as the reference build had it
      const noTiles = (l: string) => (/sc-shortcuts\[shortcuts\]/.test(l) ? l.replace(/\].*$/, ']') : l)
      // and «الحديث القدسي لليوم» (add-on 0072-add218, after the reference build) after «هو الله»
      const later = (l: string) => /\[qudsi-compact\]/.test(l)
      const want = await asBuilt(page, lang, ref.sections[`${lang}-${width}`].map(RENAMED))
      expect(now.filter((s) => !added.includes(s) && !later(s)).map(noTiles)).toEqual(want.map(noTiles))
      // «+ أضف بطاقة» after the fixed sections, before the foot line
      const at = (re: RegExp) => now.findIndex((s) => re.test(s))
      expect(at(/\[yd-add\]/)).toBeGreaterThan(at(/home-sections/))
      expect(at(/\[yd-add\]/)).toBeLessThan(at(/home-footer/))
      // (the qudsi card, later than the layout stored here, takes the default: folded)
      await expect(page.locator('.yd-frame:not([data-card="qudsi"]) .yd-kc')).toHaveCount(0)
      expect(await cardOrder(page)).toEqual(SAVED_ORDER())
      const add = page.getByTestId('yd-add')
      await expect(add).toHaveText(H.addCard)
      const box = (await add.boundingBox())!
      expect(box.height).toBeGreaterThanOrEqual(44)
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(width)
      expect(JSON.parse((await page.evaluate((k) => localStorage.getItem(k), KEY))!)).toEqual(EXPANDED)
      // nothing wider than the screen
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    })

    test('U: «أعلى / أسفل» and the arrow keys, announced, kept after a reload', async ({ page }) => {
      await setup(page, { layout: EXPANDED })
      await open(page, lang, width)
      await openArrange(page)
      const rows = page.locator('.yd-rows[data-group="shown"] .yd-row')
      const before = await rows.evaluateAll((els) => els.map((e) => e.getAttribute('data-id')))
      expect(before.slice(0, 3)).toEqual(['shortcuts', 'ayah', 'hadith'])
      await expect(page.getByRole('button', { name: fill(H.up, { name: hadith }) })).toBeVisible()
      await page.getByRole('button', { name: fill(H.up, { name: hadith }) }).click()
      await expect(page.getByTestId('yd-arrange-live')).toHaveText(fill(S.position, { name: hadith, n: 2, total: before.length }))
      // the first row's «أعلى» is disabled; the arrow key on a handle moves too
      await expect(page.getByRole('button', { name: fill(H.up, { name: H.shortcuts }) })).toBeDisabled()
      const handle = page.locator('.yd-row[data-id="shortcuts"] .yd-handle')
      await handle.focus()
      await page.keyboard.press('ArrowDown')
      await expect(page.getByTestId('yd-arrange-live')).toHaveText(fill(S.position, { name: H.shortcuts, n: 2, total: before.length }))
      await expect(handle).toBeFocused()
      // every control of the list is 44 px at least
      for (const b of await page.locator('.yd-row[data-id="ayah"] button').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(38)
      for (const b of await page.locator('.yd-row[data-id="ayah"] .yd-handle, .yd-row[data-id="ayah"] .yd-move, .yd-row[data-id="ayah"] .yd-switch').all()) {
        const bb = (await b.boundingBox())!
        expect(Math.min(bb.width, bb.height)).toBeGreaterThanOrEqual(44)
      }
      await closeSheet(page)
      expect((await cardOrder(page)).slice(0, 3)).toEqual(['hadith', 'shortcuts', 'ayah'])
      await page.reload()
      await expect(page.locator('.v2-home')).toBeVisible()
      await expect(page.locator('.dc-hadith-card')).toBeVisible()
      expect((await cardOrder(page)).slice(0, 3)).toEqual(['hadith', 'shortcuts', 'ayah'])
      // the hadith card stands before the grid on the page
      const hb = (await page.locator('.dc-hadith-card').boundingBox())!
      const gb = (await page.getByTestId('shortcuts').boundingBox())!
      expect(hb.y).toBeLessThan(gb.y)
    })

    test('G: dragged by the handle', async ({ page }) => {
      await setup(page, { layout: EXPANDED })
      await open(page, lang, width)
      await openArrange(page)
      // the hadith's row dragged above the grid's (both in view in the sheet)
      await page.locator('.yd-row[data-id="shortcuts"]').evaluate((e) => e.scrollIntoView({ block: 'start' }))
      const from = (await page.locator('.yd-row[data-id="hadith"] .yd-handle').boundingBox())!
      const to = (await page.locator('.yd-row[data-id="shortcuts"]').boundingBox())!
      await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
      await page.mouse.down()
      for (let i = 1; i <= 12; i++) await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2 + ((to.y + 8 - (from.y + from.height / 2)) * i) / 12)
      await page.mouse.up()
      const ids = await page.locator('.yd-rows[data-group="shown"] .yd-row').evaluateAll((els) => els.map((e) => e.getAttribute('data-id')))
      expect(ids.slice(0, 2)).toEqual(['hadith', 'shortcuts'])
      await expect(page.getByTestId('yd-arrange-live')).toContainText(lang === 'ar' ? '«' : '')
      await closeSheet(page)
      expect((await cardOrder(page)).slice(0, 2)).toEqual(['hadith', 'shortcuts'])
    })

    test('H: hidden from the long press’s sheet, shown again from «أضف بطاقة»', async ({ page }) => {
      await setup(page)
      await open(page, lang, width)
      await hold(page, page.locator('.yd-frame[data-card="ayah"] > .yd-kc'))
      const menu = page.getByTestId('yd-menu')
      await expect(menu).toBeVisible()
      // the press did not open the ayah's page
      expect(new URL(page.url()).pathname).toBe('/')
      await expect(page.locator('dialog[open] .sheet-head h2')).toHaveText(ayah)
      await menu.getByRole('button', { name: H.hideThis }).click()
      await expect(page.locator('.yd-frame[data-card="ayah"]')).toHaveCount(0)
      await expect(page.getByTestId('yd-live')).toHaveText(fill(H.hiddenSaid, { name: ayah }))
      await page.getByTestId('yd-add').click()
      const row = page.locator('.yd-addrow[data-id="ayah"]')
      await expect(row).toBeVisible()
      await row.getByRole('button', { name: fill(H.addNamed, { name: ayah }) }).click()
      await closeSheet(page)
      await expect(page.locator('.yd-frame[data-card="ayah"] > .yd-kc')).toBeVisible()
      // back in its place (the default order, add-on 0072-add220 §2)
      expect(await cardOrder(page)).toEqual(DEFAULT_ORDER())
      expect(await page.evaluate((k) => localStorage.getItem(k), KEY)).toBeNull()
    })

    test('C: «اختصر الكل», a compact card opens in place under its line and folds; «وسّع الكل»', async ({ page }) => {
      await setup(page, { layout: EXPANDED })
      await open(page, lang, width)
      await openArrange(page)
      await page.getByRole('button', { name: H.compactAll, exact: true }).click()
      await closeSheet(page)
      const kc = page.locator('.yd-frame[data-card="ayah"] > .yd-kc')
      await expect(kc).toBeVisible()
      await expect(page.locator('.dc-ayah-card')).toHaveCount(0)
      await expect(page.locator('.yd-kgrid')).toBeVisible()
      // the grid's first row only, then «كل الاختصارات»
      const tiles = page.locator('[data-testid="shortcuts"] .sc-tile')
      const shownTiles = await tiles.evaluateAll((els) => els.filter((e) => (e as HTMLElement).offsetParent !== null).length)
      expect(shownTiles).toBe(width < 360 ? 3 : 4)
      await expect(page.getByTestId('shortcuts-all')).toBeVisible()
      // nothing wider than the screen, every compact card 44 px tall at least
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
      for (const c of await page.locator('.yd-kc').all()) expect((await c.boundingBox())!.height).toBeGreaterThanOrEqual(44)
      // a tap opens it in place under its own line (add-on 0072-add177 §0), 180 ms, the line focused and «موسّع»
      await kc.click()
      const body = page.locator('.yd-opened[data-card="ayah"] .yd-body')
      await expect(body.getByTestId('wc-ayah-body')).toBeVisible()
      expect(await body.evaluate((e) => getComputedStyle(e).animationDuration)).toBe('0.18s')
      await expect(kc).toHaveAttribute('aria-expanded', 'true')
      await expect(kc).toBeFocused()
      await kc.click()
      await expect(body).toHaveCount(0)
      await expect(kc).toHaveAttribute('aria-expanded', 'false')
      await expect(kc).toBeFocused()
      // still on the home page
      expect(new URL(page.url()).pathname).toBe('/')
      await openArrange(page)
      await page.getByRole('button', { name: H.expandAll, exact: true }).click()
      await closeSheet(page)
      await expect(page.locator('[data-card="ayah"] .yd-kc')).toHaveCount(0)
      await expect(page.locator('.dc-ayah-card')).toBeVisible()
    })

    test('R: «إعادة الترتيب الافتراضي» brings the page back as it was', async ({ page }) => {
      await setup(page, { layout: { cards: [{ id: 'salaf', on: true, size: 'compact' }, { id: 'ayah', on: false, size: 'expanded' }, { id: 'qibla', on: true, size: 'compact' }], tilesOff: ['ask'] } })
      await open(page, lang, width, false)
      await expect(page.locator('.dc-ayah-card')).toHaveCount(0)
      await openArrange(page)
      await page.getByTestId('yd-reset').click()
      await expect(page.getByTestId('yd-arrange-live')).toHaveText(H.resetDone)
      await expect(page.getByTestId('yd-reset')).toHaveCount(0)
      await closeSheet(page)
      // the default since add-on 0072-add177 §0: every card compact
      await expect(page.locator('.yd-frame[data-card="ayah"] > .yd-kc')).toBeVisible()
      await expect(page.locator('.dc-ayah-card')).toHaveCount(0)
      expect(await cardOrder(page)).toEqual(DEFAULT_ORDER())
      expect(await page.evaluate((k) => localStorage.getItem(k), KEY)).toBeNull()
      await expect(page.locator('[data-testid="shortcuts"] .sc-tile[data-id="ask"]')).toHaveCount(1)
    })

    test('M: with reduced motion a card opens with no transition', async ({ page }) => {
      await setup(page, { reduce: true, layout: { cards: [{ id: 'hadith', on: true, size: 'compact' }] } })
      await open(page, lang, width)
      await page.locator('[data-card="hadith"] .yd-kc').click()
      const opened = page.locator('.yd-opened[data-card="hadith"] .yd-body')
      await expect(opened.getByTestId('wc-hadith-body')).toBeVisible()
      expect(await opened.evaluate((e) => getComputedStyle(e).animationName)).toBe('none')
    })

    test('N: the new cards from «أضف بطاقة», each with its preview; the next-prayer line stays as it is', async ({ page }) => {
      // the next-prayer line (.dt-nextline) of the look this test was written for, «الأصلي», removed on 16 December:
      // «عنكبوت خليل» draws the same day page under its sky
      await setup(page, { look: 'khalil' })
      await open(page, lang, width)
      const line = await page.locator('.dt-nextline').innerHTML()
      await page.getByTestId('yd-add').click()
      const list = page.getByTestId('yd-addlist')
      for (const id of ['nextPrayer', 'prayerLesson', 'wuduLesson', 'fasting', 'qibla', 'weather']) {
        const row = list.locator(`.yd-addrow[data-id="${id}"]`)
        if (!(await visible(row))) continue
        // one card each: a compact line, or the widget's card (the prayer card, add-on 0072-add220 §3)
        await expect(row.locator('.yd-preview :is(.yd-kc, .wc)')).toHaveCount(1)
        await expect(row.locator('.yd-preview')).toHaveAttribute('aria-hidden', 'true')
      }
      await list.locator('.yd-addrow[data-id="qibla"] button').click()
      await list.locator('.yd-addrow[data-id="nextPrayer"] button').click()
      await expect(page.getByTestId('yd-live').first()).toBeAttached()
      await closeSheet(page)
      await expect(page.getByTestId('yd-qibla')).toBeVisible()
      await expect(page.getByTestId('yd-qibla')).toContainText('°')
      await expect(page.getByTestId('yd-nextPrayer')).toBeVisible()
      expect((await cardOrder(page)).slice(-2)).toEqual(['nextPrayer', 'qibla'])
      expect(await page.locator('.dt-nextline').innerHTML()).toBe(line)
      // a tool card opens its page
      await page.getByTestId('yd-qibla').click()
      await expect(page).toHaveURL(/\/today\/qibla/)
    })

    test(`shots: default, «رتّب يومك», the add list, compact (${lang} ${width})`, async ({ page }) => {
      test.skip(!SHOTS || width !== 390, 'SHOTS not given (390 only)')
      fs.mkdirSync(SHOTS, { recursive: true })
      await setup(page)
      await page.setViewportSize({ width, height: 844 })
      await open(page, lang, width)
      await page.evaluate(() => document.fonts.ready)
      const tall = async (file: string) => {
        const h = await page.evaluate(() => {
          const s = document.querySelector('.scroll') as HTMLElement
          return s.scrollHeight
        })
        await page.setViewportSize({ width, height: Math.min(h + 40, 6000) })
        await page.clock.runFor(300)
        await page.screenshot({ path: path.join(SHOTS, file), animations: 'disabled' })
        await page.setViewportSize({ width, height: 844 })
      }
      await tall(`default-${lang}.png`)
      await page.getByTestId('yd-add').click()
      await page.clock.runFor(300)
      await page.screenshot({ path: path.join(SHOTS, `add-list-${lang}.png`), animations: 'disabled' })
      await page.getByTestId('yd-open-arrange').click()
      await page.clock.runFor(300)
      await page.screenshot({ path: path.join(SHOTS, `arrange-${lang}.png`), animations: 'disabled' })
      await page.getByRole('button', { name: H.compactAll, exact: true }).click()
      for (const id of ['nextPrayer', 'fasting', 'qibla', 'weather']) {
        const sw = page.locator(`.yd-row[data-id="${id}"] .yd-switch`)
        if (await visible(sw)) await sw.click()
      }
      await closeSheet(page)
      await tall(`compact-${lang}.png`)
    })
  })
}

function fill(s: string, v: Record<string, string | number>) {
  return s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? `{${k}}`))
}
