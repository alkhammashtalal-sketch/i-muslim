import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'

// thumbs255 (add-on 0072-add256 §4 carried into «مظهر يومك», CLAUDE.md §1): in a non-Arabic interface no look of add255,
// no «تصميمي» and neither of the builder entry card's two pages is a picture (web/public/sky/thumb-*.webp carried
// Arabic text); each is drawn live from its real skins with the reader's city, times and language (builder/Thumbs.tsx),
// and its text stays inside its frame (fit.ts). Run on the app's own build (vite preview): BASE_URL=..., the mobile
// project. PAIRS=<dir> saves each live preview beside the earlier picture (git HEAD's thumb-<id>.webp, given as
// OLD=<dir>) for the review.

test.skip(({ isMobile }) => !isMobile, 'phone layouts (the mobile project)')
test.use({ viewport: { width: 390, height: 844 } })

const DAY = '2026-11-20'
const PAIRS = process.env.PAIRS ?? ''
const OLD = process.env.OLD ?? ''
const NEW = ['mihrab', 'codex1', 'sky1', 'sky2', 'sky3'] as const
// Riyadh as the city list names it in each interface (public/geo/cities.json, and names/ur.json for Urdu): a reader who
// picked the city in that language
const NAMES: Record<string, string> = { ar: 'الرياض', en: 'Riyadh', ur: 'ریاض' }
const ARABIC_ONLY = /[ء-غف-ي]/

async function open(page: Page, lang: string, extra: Record<string, unknown> = {}) {
  await page.clock.install({ time: new Date(`${DAY}T16:40:00+03:00`) })
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route(/^https?:\/\/[^/]+\/api\//, (r) => r.abort())
  const place = { lat: 24.688, lng: 46.722, timeZone: 'Asia/Riyadh', source: 'city', name: NAMES[lang] }
  await page.addInitScript(
    ([lang, place, extra]) => {
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('muslim.place.v1', JSON.stringify(place))
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false, ...(extra as object) }))
    },
    [lang, place, extra] as const,
  )
  await page.goto(`/?lang=${lang}`)
  await page.locator('[data-testid=mihrab-home]').waitFor({ timeout: 20_000 })
  await page.clock.runFor(4500)
  await page.locator('[data-testid=mihrab-home]:not(.is-loading)').waitFor({ timeout: 20_000 })
  await page.evaluate(() => document.fonts.ready)
  await page.locator('[data-testid=mihrab-settings]').first().click()
  await page.locator('[data-testid=build-entry]').waitFor()
}

/** Scrolls a preview into view (they are drawn only once seen) and waits for its drawing. */
async function ready(page: Page, sel: string) {
  const box = page.locator(sel)
  await box.scrollIntoViewIfNeeded()
  await box.locator('[data-thumb=ready]').first().waitFor({ timeout: 30_000 })
}

/** Every fitted text of a drawing inside its frame (the still keeps the page's layout, scaled as a whole). */
const outOfFrame = (page: Page, sel: string) =>
  page.locator(sel).evaluate((root) => {
    const bad: string[] = []
    for (const el of root.querySelectorAll<HTMLElement>('.bd-thumb-in .mh-fit')) {
      const r = el.getBoundingClientRect()
      if (!r.width) continue
      const f = el.parentElement!.getBoundingClientRect()
      if (r.left < f.left - 1 || r.right > f.right + 1) bad.push(`«${el.textContent}»`)
    }
    return bad
  })

for (const lang of ['en', 'ur']) {
  test(`${lang}: the new looks, «تصميمي» and the entry card are drawn live, never a picture`, async ({ page }) => {
    await open(page, lang, { mine: { base: 'sky', hero: 'sky2-hero', crest: 'none', next: 'next-glass-ring', ask: 'ask-glass-bar', tiles: 'tiles-squircle', name: 'name-lapis', cards: 'cards-glass' }, mineOn: false })
    const sheet = page.locator('[data-testid=home-look-settings]')
    // no picture of a new look anywhere in «مظهر يومك» (the earlier looks keep theirs: see the report)
    const pics = await sheet.locator('img').evaluateAll((l) => l.map((i) => (i as HTMLImageElement).getAttribute('src') ?? ''))
    for (const src of pics) expect(src, src).not.toMatch(/thumb-(mihrab|codex\d|sky\d)\.webp/)
    for (const sel of ['[data-testid=build-entry]', '[data-testid=home-look-mine]', ...NEW.map((id) => `[data-testid=home-look-${id}]`)]) {
      // no picture in its place but the look's own ground, with no word in it (Talal 16 Dec §1: web/public/looks/
      // <look>-<dir>-day.webp, its words set live over it; the drawing's own page may hold the skin's art)
      const own = (await page.locator(`${sel} img:not(.bd-thumb-in img)`).evaluateAll((l) => l.map((i) => (i as HTMLImageElement).getAttribute('src') ?? ''))).filter((s) => !/^\/looks\/[a-z0-9]+-(rtl|ltr)-(day|night)\.webp$/.test(s))
      expect(own, sel).toEqual([])
      await ready(page, sel)
      const srcs = await page.locator(`${sel} img`).evaluateAll((l) => l.map((i) => (i as HTMLImageElement).getAttribute('src') ?? ''))
      for (const src of srcs) expect(src, `${sel} ${src}`).not.toMatch(/\/sky\/thumb-/)
      expect(await outOfFrame(page, sel), sel).toEqual([])
    }
    await expect(page.locator('[data-testid=build-entry] [data-thumb=ready]')).toHaveCount(2)
    // «تصميمي» is drawn live (its parts are the reader's own): its still in the reader's language (a still is in the
    // page only near the screen)
    await ready(page, '[data-testid=home-look-mine]')
    await expect(page.locator('[data-testid=home-look-mine] .bd-thumb-in')).toHaveCount(1)
    // a ready look is its ground, and its words in the reader's language with the reader's city and day
    await expect(page.locator('[data-testid=home-look-mihrab] img.bd-thumb-img')).toHaveAttribute('src', `/looks/mihrab-${lang === 'ur' ? 'rtl' : 'ltr'}-day.webp`)
    const words = (await page.locator('[data-testid=home-look-mihrab] .bd-thumb-words').textContent()) ?? ''
    expect(words).toContain(NAMES[lang])
    expect(words).toContain(new Intl.DateTimeFormat(lang, { month: 'long' }).format(new Date(`${DAY}T12:00:00+03:00`)))
    if (lang === 'en') expect(words.replace(/مسلم/g, '')).not.toMatch(ARABIC_ONLY)
    // each live drawing is the page in the reader's language: its header names the language, its date is in it
    const still = page.locator('[data-testid=home-look-mine] .bd-thumb-in')
    await expect(still).toHaveAttribute('class', /bd-thumb-in/)
    const text = (await still.textContent()) ?? ''
    const date = new Intl.DateTimeFormat(lang, { month: 'long' }).format(new Date(`${DAY}T12:00:00+03:00`))
    expect(text).toContain(date)
    expect(text).toContain(NAMES[lang])
    if (lang === 'en') {
      // the hero's own lines (the city, the dates, the header) carry no Arabic letter in English
      const hero = (await page.locator('[data-testid=home-look-mine] .bd-thumb-in .mh-date').allTextContents()).join(' ')
      expect(hero).not.toMatch(ARABIC_ONLY)
    }
  })
}

test('ar: a ready look is its right-to-left ground with its Arabic words', async ({ page }) => {
  await open(page, 'ar')
  await ready(page, '[data-testid=home-look-codex1]')
  await expect(page.locator('[data-testid=home-look-codex1] img.bd-thumb-img')).toHaveAttribute('src', '/looks/codex1-rtl-day.webp')
  await expect(page.locator('[data-testid=home-look-codex1] .bd-thumb-words')).toContainText('الرياض')
})

// The review's pairs: the earlier picture beside the live drawing, in Arabic, English and Urdu at 390.
test('pairs for the review (PAIRS=<dir>)', async ({ page }) => {
  test.skip(!PAIRS, 'PAIRS=<dir> writes the side-by-side pairs')
  test.setTimeout(240_000)
  fs.mkdirSync(PAIRS, { recursive: true })
  for (const lang of ['ar', 'en', 'ur']) {
    await open(page, lang)
    for (const sel of ['build-entry', ...NEW.map((id) => `home-look-${id}`)]) await ready(page, `[data-testid=${sel}]`)
    await page.clock.runFor(600)
    // each look's live drawing, cut out at the card's size (2x), beside the earlier picture
    for (const id of NEW) {
      const live = await page.locator(`[data-testid=home-look-${id}] .v2-look-pic`).screenshot({ animations: 'disabled' })
      const old = OLD ? fs.readFileSync(path.join(OLD, `thumb-${id}.webp`)).toString('base64') : ''
      fs.writeFileSync(path.join(PAIRS, `.${lang}-${id}.png`), live)
      await pair(page, lang, id, `data:image/webp;base64,${old}`, `data:image/png;base64,${live.toString('base64')}`)
    }
    const entry = await page.locator('[data-testid=build-entry]').screenshot({ animations: 'disabled' })
    fs.writeFileSync(path.join(PAIRS, `${lang}-entry-card-live.png`), entry)
    await page.locator('[data-testid=home-look-settings] .v2-looks').screenshot({ path: path.join(PAIRS, `${lang}-grid-live.png`), animations: 'disabled' })
    await page.goto('about:blank')
  }
  for (const f of fs.readdirSync(PAIRS)) if (f.startsWith('.')) fs.rmSync(path.join(PAIRS, f))
})

/** One pair on a blank page: «before» (the picture) and «after» (the live drawing), each at the card's 144×208. */
async function pair(page: Page, lang: string, id: string, before: string, after: string) {
  const p = await page.context().newPage()
  await p.setContent(`<body style="margin:0;background:#fff;font:13px system-ui;display:flex;gap:16px;padding:12px">
    <figure style="margin:0"><img src="${before}" style="width:144px;height:208px;border-radius:14px;display:block"><figcaption>before (picture)</figcaption></figure>
    <figure style="margin:0"><img src="${after}" style="width:144px;height:208px;border-radius:14px;display:block"><figcaption>after (live, ${lang})</figcaption></figure></body>`)
  await p.waitForTimeout(100)
  await p.screenshot({ path: path.join(PAIRS, `${lang}-${id}.png`), clip: { x: 0, y: 0, width: 340, height: 250 } })
  await p.close()
}
