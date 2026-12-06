import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { DATA, namesRoute } from './names-stub'
import { pinLook } from './helpers/look'
import { workerRoutes, HAVE_ROWS } from './helpers/worker-data'
import { inkGaps, type InkGap } from './helpers/ink-gaps'

// «هو الله»: no title rides on the text under it (item shahid140, Talal 6 Dec 13:37 «وايضاً مشكلة الشاهد حلها»; CLAUDE.md
// §8 «لا يتلاصق سطران أبدًا»). On build 41, «العظيم»'s first page in «يومك» (46 of 99, Ayat al-Kursi) had «الشاهد» on
// the waqf mark «ۚ» of the verse's first line: source (أ)'s text puts the mark on a space, and Amiri floats a mark on a
// space above the line box, past the 10 px between the title and the verse.
// For the 99 names, in ar, en, ur and fr (a third right-to-left and a left-to-right language), at 390:
//   «يومك»: the open name card, each of its pages (the evidence, the hadith, al-Saʿdi, «القراءة», …);
//   the name's own page (/today/name/<n>): the whole card, every section with its title, verses, hadiths and lines;
// every text block's ink read from the screen (e2e/helpers/ink-gaps.ts), and between any two blocks one above the other
// whose ink overlaps across, at least MIN_GAP px of clear paper. One page, the names reached by the app's own navigation.
//   npx vite --port 5231 & BASE_URL=http://localhost:5231 PROCESSED_DIR=…/data/processed \
//     npx playwright test e2e/names-ink-gap-140.spec.ts --project=mobile
// INK140_NAMES=46,43 limits the names (a quick look); INK140_OUT=dir writes each run's gaps there as JSON.
// INK140_ENGINE=webkit runs in Playwright's WebKit (CoreText, nearer the iPhone); INK140_SCALE=1.353 at the phone's
// «xxxLarge» Text Size; INK140_SHOTS=dir (with INK140_TAG) takes the pictures of «العظيم».
test.skip(!HAVE_ROWS, 'needs data/processed (outside git): the ayat and hadiths of the pages')
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.skip(({ isMobile }) => !isMobile, 'phone width: the mobile project')
// the measure's one style tag past a preview's CSP (style-src 'self')
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
if (process.env.INK140_ENGINE === 'webkit') test.use({ browserName: 'webkit', channel: '' })

/** The least clear paper between two lines' ink, in CSS px. */
const MIN_GAP = 2
const LANGS = ['ar', 'en', 'ur', 'fr'] as const
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }
const ALL = DATA.entries.map((e) => e.n)
const NAMES = process.env.INK140_NAMES ? process.env.INK140_NAMES.split(',').map(Number) : ALL
const OUT = process.env.INK140_OUT ?? ''
/** The phone's Text Size (tokens.css --phone-scale): INK140_SCALE=1.353 is iOS «xxxLarge» (23 px over 17). */
const SCALE = Number(process.env.INK140_SCALE ?? 1)
/** The Riyadh noon of the day whose name is `n` (names-daily.json: entry k on the epoch + k days). */
const dayOf = (n: number) => new Date(Date.parse(`${DATA.epoch}T12:15:00+03:00`) + DATA.entries.findIndex((e) => e.n === n) * 86_400_000)

async function setup(page: Page, lang: string) {
  await pinLook(page, 'sky')
  if (SCALE !== 1)
    await page.addInitScript((scale) => {
      const put = () => {
        const st = document.createElement('style')
        st.textContent = `:root { --phone-scale: ${scale} !important; }`
        document.head.appendChild(st)
      }
      if (document.head) put()
      else document.addEventListener('DOMContentLoaded', put)
    }, SCALE)
  await page.clock.setFixedTime(dayOf(NAMES[0]))
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await workerRoutes(page)
  await namesRoute(page, { enriched: true, quoted: false })
  await page.addInitScript(
    ([place, lang]) => {
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('muslim.place.v1', JSON.stringify(place))
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false }))
      localStorage.setItem('muslim.home.cards.v1', JSON.stringify({ cards: [{ id: 'name', on: true, size: 'compact' }], tilesOff: [], v: 3 }))
    },
    [RIYADH, lang] as const,
  )
}

/** The app's own navigation (quran/route.ts navigate), no reload. */
const go = (page: Page, to: string) =>
  page.evaluate((to) => {
    history.pushState(null, '', to + location.search)
    dispatchEvent(new PopStateEvent('popstate'))
  }, to)

/** The box settled: its fonts drawn and its size the same three times in a row. */
async function stable(box: Locator) {
  await box.page().evaluate(() => document.fonts.ready)
  for (let i = 0, last = '', same = 0; i < 40 && same < 2; i++) {
    await box.page().waitForTimeout(120)
    const b = JSON.stringify(await box.evaluate((x) => [x.scrollHeight, x.getBoundingClientRect().width, x.textContent?.length]))
    same = b === last ? same + 1 : 0
    last = b
  }
}

type Fail = { where: string } & InkGap
function record(where: string, gaps: InkGap[], fails: Fail[], all: { where: string; min: number | null }[]) {
  const min = gaps.length ? Math.min(...gaps.map((g) => g.gap)) : null
  all.push({ where, min })
  for (const g of gaps) if (g.gap < MIN_GAP) fails.push({ where, ...g })
}

function report(name: string, fails: Fail[], all: { where: string; min: number | null }[]) {
  const mins = all.flatMap((x) => (x.min == null ? [] : [x.min]))
  const least = mins.length ? Math.min(...mins) : null
  const worst = all.find((x) => x.min === least)
  test.info().annotations.push({ type: 'ink', description: `${all.length} pages measured; the least gap ${least} px (${worst?.where}); ${fails.length} under ${MIN_GAP} px` })
  if (OUT) {
    fs.mkdirSync(OUT, { recursive: true })
    fs.writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify({ minGap: MIN_GAP, least, worst: worst?.where, measured: all.length, fails, all }, null, 1))
  }
}

for (const lang of LANGS) {
  test(`«يومك»: every page of the open name card, the 99 names, ink apart (${lang})`, async ({ page }) => {
    test.setTimeout(30 * 60_000)
    await setup(page, lang)
    await page.goto(`/?lang=${lang}&theme=light`)
    const fails: Fail[] = []
    const all: { where: string; min: number | null }[] = []
    for (const n of NAMES) {
      const entry = DATA.entries.find((e) => e.n === n)!
      if (n !== NAMES[0]) {
        await page.clock.setFixedTime(dayOf(n))
        await go(page, '/today/names')
        await expect(page.locator('.yd-frame[data-card="name"]')).toHaveCount(0)
        await go(page, '/')
      }
      const head = page.locator('.yd-frame[data-card="name"] > .yd-kc[aria-expanded]')
      // a name with nothing quoted (no ayah, hadith or dua: «المعطي», «المنان», «المانع») has no card on the home, by
      // design (NameOfDay.tsx); its own page is measured below
      if (!(entry.ayah || entry.hadith || entry.meaningAyah || entry.duas?.length)) {
        await page.waitForTimeout(1500)
        await expect(head).toHaveCount(0)
        all.push({ where: `${lang} ${n} ${entry.name}: no card (nothing quoted)`, min: null })
        continue
      }
      await expect(head.locator('.sr-only')).toContainText(entry.name, { timeout: 20_000 })
      if ((await head.getAttribute('aria-expanded')) === 'false') await head.click()
      const body = page.getByTestId('wc-name-body')
      const pg = body.locator('.wc-page')
      await expect(pg).toBeVisible()
      const count = Math.max(1, await body.locator('.wc-dots > span').count())
      for (let p = 0; p < count; p++) {
        await expect(pg).toHaveAttribute('data-page', String(p))
        await stable(pg)
        const { gaps } = await inkGaps(page, pg)
        record(`${lang} ${n} ${entry.name} p${p + 1}/${count} (${await pg.getAttribute('data-kind')})`, gaps, fails, all)
        if (p < count - 1) await body.getByTestId('wc-name-next').click()
      }
    }
    report(`yourday-${lang}`, fails, all)
    expect(fails, `the ink of two lines closer than ${MIN_GAP} px`).toEqual([])
  })

  test(`the name's own page, every section, the 99 names, ink apart (${lang})`, async ({ page }) => {
    test.setTimeout(30 * 60_000)
    await setup(page, lang)
    await page.goto(`/today/name/${NAMES[0]}?lang=${lang}&theme=light`)
    const fails: Fail[] = []
    const all: { where: string; min: number | null }[] = []
    for (const n of NAMES) {
      const entry = DATA.entries.find((e) => e.n === n)!
      if (n !== NAMES[0]) await go(page, `/today/name/${n}`)
      const card = page.locator(`[data-testid="name-page"][data-n="${n}"]`).getByTestId('name-day')
      await expect(card.locator('.nc-sec').first()).toBeVisible({ timeout: 20_000 })
      await stable(card)
      // section by section (each its own picture, not taller than the screen can draw)
      const parts = card.locator(':scope .nc-head, :scope .nc-sec')
      const k = await parts.count()
      for (let i = 0; i < k; i++) {
        const part = parts.nth(i)
        const sec = (await part.getAttribute('data-sec')) ?? 'head'
        const { gaps } = await inkGaps(page, part)
        record(`${lang} ${n} ${entry.name} ${sec}`, gaps, fails, all)
      }
    }
    report(`namepage-${lang}`, fails, all)
    expect(fails, `the ink of two lines closer than ${MIN_GAP} px`).toEqual([])
  })
}

// The before and after pictures (INK140_SHOTS=dir): «العظيم» (46), its first page in «يومك» and the evidence on its own
// page, at noon and at night, in ar, en, ur and fr.
test('pictures of «العظيم» (46)', async ({ page }) => {
  const dir = process.env.INK140_SHOTS
  test.skip(!dir, 'INK140_SHOTS=dir only')
  test.setTimeout(10 * 60_000)
  const tag = process.env.INK140_TAG ?? 'shot'
  for (const lang of LANGS) {
    for (const [light, hhmm] of [['day', '12:15'], ['night', '21:30']] as const) {
      if (lang !== 'ar' && light === 'night') continue
      await page.context().clearCookies()
      const p = await page.context().newPage()
      await setup(p, lang)
      await p.clock.setFixedTime(new Date(dayOf(46).getTime() + (Date.parse(`2026-01-01T${hhmm}:00Z`) - Date.parse('2026-01-01T12:15:00Z'))))
      await p.goto(`/?lang=${lang}&theme=light`)
      const head = p.locator('.yd-frame[data-card="name"] > .yd-kc[aria-expanded]')
      await expect(head.locator('.sr-only')).toContainText('العظيم', { timeout: 20_000 })
      await head.click()
      const pg = p.getByTestId('wc-name-body').locator('.wc-page')
      await stable(pg)
      await pg.evaluate((x) => x.scrollIntoView({ block: 'start' }))
      fs.mkdirSync(dir!, { recursive: true })
      await pg.screenshot({ path: path.join(dir!, `${tag}-yourday-46-${lang}-${light}.png`), animations: 'disabled' })
      await go(p, '/today/name/46')
      const ev = p.locator('[data-testid="name-page"][data-n="46"]').getByTestId('name-day').locator('.nc-sec[data-sec="evidence"]')
      await expect(ev).toBeVisible({ timeout: 20_000 })
      await stable(ev)
      await ev.evaluate((x) => x.scrollIntoView({ block: 'start' }))
      await ev.screenshot({ path: path.join(dir!, `${tag}-namepage-46-${lang}-${light}.png`), animations: 'disabled' })
      await p.close()
    }
  }
})
