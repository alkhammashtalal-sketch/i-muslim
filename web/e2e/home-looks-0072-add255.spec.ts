import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'

// add-on 0072-add255 §3: every other look and its variants, built from section skins. Run on the app's own build
// (vite preview): BASE_URL=http://localhost:<port>.
//   1. each new look and each variant of the default in ar/en/ur at 375, 390, 430 and the iPad: its skins on the page,
//      nothing wider than the screen, order B in every sun arc, strip and table, the golden Kaaba where the look has a
//      qibla, the header's buttons;
//   2. every new skin in its section through the registry (?skin.<section>=<id>) on the default look, with no error;
//   3. the sub-options in «مظهر يومك» (the mihrab's shape and the header's ornament), kept and drawn;
//   4. the text-in-frame rule (§5) in all 32 languages at 375 and 430 for every new skin; the results written to
//      relay/w1/0072-review-queue/final-1.3.1/text-in-frame-C.md (TIF_OUT overrides).
// SHOTS=<dir> saves each look at day and at night for the side-by-side review.

test.skip(({ isMobile }) => !isMobile, 'phone layouts (the mobile project)')

const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', source: 'city', name: 'الرياض' }
const DAY = '2026-11-20'
const SHOTS = process.env.SHOTS ?? ''

type Open = { lang?: string; at?: string; look?: string; q?: string; arch?: string; crest?: string }
async function open(page: Page, o: Open = {}) {
  const lang = o.lang ?? 'ar'
  await page.clock.install({ time: new Date(`${DAY}T${o.at ?? '16:40'}:00+03:00`) })
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route(/^https?:\/\/[^/]+\/api\//, (r) => r.abort())
  await page.addInitScript(
    ([lang, place, look, arch, crest]) => {
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('muslim.place.v1', JSON.stringify(place))
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false, ...(look ? { look } : {}), ...(arch ? { arch } : {}), ...(crest ? { crest } : {}) }))
    },
    [lang, RIYADH, o.look ?? null, o.arch ?? null, o.crest ?? null] as const,
  )
  await page.goto(`/?lang=${lang}${o.q ? `&${o.q}` : ''}`)
  await page.locator('[data-testid=mihrab-home]').waitFor({ timeout: 20_000 })
  await page.clock.runFor(4500)
  // the look's chunk is in: its hero is drawn
  await page.locator('[data-testid=mihrab-home]:not(.is-loading)').waitFor({ timeout: 20_000 })
  await page.evaluate(() => document.fonts.ready)
}

const errorsOf = (page: Page) => {
  const errs: string[] = []
  page.on('pageerror', (e) => errs.push(String(e)))
  return errs
}

/** The looks and variants of §3: what is set, and the hero each draws. */
const CASES: { name: string; o: Open; hero: string; qibla: boolean }[] = [
  { name: 'mihrab-iwan', o: { arch: 'iwan' }, hero: 'mihrab-hero', qibla: true },
  { name: 'mihrab-band', o: { arch: 'band' }, hero: 'mihrab-hero', qibla: true },
  { name: 'crest-icon', o: { crest: 'icon' }, hero: 'mihrab-hero', qibla: true },
  { name: 'crest-crown', o: { crest: 'crown' }, hero: 'mihrab-hero', qibla: true },
  { name: 'codex1', o: { look: 'codex1' }, hero: 'codex1-hero', qibla: true },
  { name: 'sky1', o: { look: 'sky1' }, hero: 'sky1-hero', qibla: true },
  { name: 'sky2', o: { look: 'sky2' }, hero: 'sky2-hero', qibla: true },
  { name: 'sky3', o: { look: 'sky3' }, hero: 'sky3-hero', qibla: true },
]

// ---- 1. each look and variant in ar/en/ur at four sizes
const SIZES = [
  ['375', 375, 667, 2],
  ['390', 390, 844, 3],
  ['430', 430, 932, 3],
  ['ipad', 820, 1180, 2],
] as const
for (const c of CASES)
  for (const lang of ['ar', 'en', 'ur'] as const)
    for (const [size, width, height, scale] of SIZES)
      test.describe(`${c.name} in ${lang} at ${size}`, () => {
        test.use({ viewport: { width, height }, deviceScaleFactor: scale })
        test('its hero, order B, the Kaaba, nothing past the screen', async ({ page }) => {
          const errs = errorsOf(page)
          await open(page, { ...c.o, lang })
          await expect(page.getByTestId(c.hero)).toBeVisible()
          if (c.o.arch) await expect(page.getByTestId('mihrab-hero')).toHaveAttribute('data-arch', c.o.arch)
          if (c.o.crest) await expect(page.getByTestId('mihrab-hero')).toHaveAttribute('data-crest', c.o.crest)
          // the hero scaled to the column as a whole
          const box = (await page.getByTestId('mihrab-hero-box').boundingBox())!
          const pageBox = (await page.getByTestId('mihrab-home').boundingBox())!
          expect(Math.abs(box.width - pageBox.width)).toBeLessThanOrEqual(1)
          const inner = (await page.getByTestId(c.hero).boundingBox())!
          expect(Math.abs(inner.width - pageBox.width)).toBeLessThanOrEqual(1)
          // order B in every table and strip: Fajr first on the left, Isha last on the right
          const cells = page.locator('[data-testid=mihrab-table] .mh-cell')
          if (await cells.count()) {
            await expect(cells.first()).toHaveAttribute('data-prayer', 'fajr')
            await expect(cells.last()).toHaveAttribute('data-prayer', 'isha')
            const cx = await cells.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().x))
            for (let i = 1; i < cx.length; i++) expect(cx[i]).toBeGreaterThan(cx[i - 1])
          }
          // and on every sun path: Fajr's mark left of Isha's (the Fajr-to-Isha path, §2.5)
          for (const svg of await page.locator('[data-testid=mihrab-sunpath]').all()) {
            const fx = (await svg.locator('[data-prayer=fajr]').boundingBox())!.x
            const ix = (await svg.locator('[data-prayer=isha]').boundingBox())!.x
            expect(fx).toBeLessThan(ix)
          }
          // the golden Kaaba of §2.6, wherever the look has a qibla
          if (c.qibla) await expect(page.getByTestId('mihrab-kaaba')).toHaveCount(1)
          await expect(page.getByTestId('mihrab-settings')).toBeVisible()
          await expect(page.getByTestId('mihrab-lang')).toBeVisible()
          await expect(page.locator('#q')).toBeVisible()
          const over = await page.evaluate(() => document.querySelector('.scroll')!.scrollWidth - document.querySelector('.scroll')!.clientWidth)
          expect(over).toBeLessThanOrEqual(0)
          expect(errs).toEqual([])
        })
      })

// ---- 2. every new skin, chosen in code
const NEW_SKINS: [string, string[]][] = [
  ['base', ['sky-page', 'sky-page2', 'sky-page3']],
  ['hero', ['mihrab-iwan', 'mihrab-band', 'codex1-hero', 'sky1-hero', 'sky2-hero', 'sky3-hero', 'sky2-hero-first', 'sky3-hero-first']],
  ['crest', ['crest-dawn', 'crest-icon', 'crest-crown', 'none']],
  ['next', ['next-simple', 'next-glass-arc', 'next-glass-ring', 'next-glass-ring-first', 'next-glass-strip']],
  ['ask', ['ask-codex1', 'ask-glass', 'ask-glass-bar', 'ask-glass-chip']],
  ['tiles', ['tiles-shamsa', 'tiles-glass', 'tiles-squircle']],
  ['name', ['name-panel', 'name-lapis', 'name-lapis-2']],
  ['cards', ['cards-codex1', 'cards-glass', 'cards-glass-stack', 'cards-glass-stack-first']],
  ['footer', ['footer-codex', 'footer-glass']],
]
test.describe('every new skin in its section, through the registry', () => {
  test.use({ viewport: { width: 390, height: 844 } })
  for (const [section, ids] of NEW_SKINS)
    for (const id of ids)
      test(`${section} = ${id}`, async ({ page }) => {
        const errs = errorsOf(page)
        await open(page, { q: `skin.${section}=${id}` })
        await expect(page.getByTestId('mihrab-home')).toHaveAttribute('data-skins', new RegExp(`(^| )${id}( |$)`))
        await expect(page.locator('#q')).toBeVisible()
        if (section === 'tiles') await expect(page.getByTestId('mihrab-tiles')).toBeVisible()
        if (section === 'next') await expect(page.getByTestId('mihrab-next')).toBeVisible()
        expect(errs).toEqual([])
      })
})

// ---- 3. «مظهر يومك»: the sub-options and the looks, kept and drawn
test.describe('«مظهر يومك»: the mihrab’s shape and the header’s ornament; the new looks', () => {
  test.use({ viewport: { width: 390, height: 844 } })
  test('choosing «إيوان» and «تاج المخطوطة» draws them, kept with the settings', async ({ page }) => {
    await open(page)
    await page.getByTestId('mihrab-settings').click()
    await expect(page.getByTestId('look-variant-arch')).toBeVisible()
    await page.getByTestId('look-arch-iwan').click()
    await page.getByTestId('look-crest-crown').click()
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('mihrab-hero')).toHaveAttribute('data-arch', 'iwan')
    await expect(page.getByTestId('mihrab-hero')).toHaveAttribute('data-crest', 'crown')
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('imuslim.settings.v1') ?? '{}'))
    expect(stored).toMatchObject({ arch: 'iwan', crest: 'crown' })
  })
  test('the new looks in the list (codex2 and codex3 removed, Talal 16 December), each with its live preview; choosing one draws it', async ({ page }) => {
    await open(page)
    await page.getByTestId('mihrab-settings').click()
    for (const id of ['codex1', 'sky1', 'sky2', 'sky3']) {
      const b = page.getByTestId(`home-look-${id}`)
      await expect(b).toBeVisible()
      // never a picture of text: its ground is one picture with no word in it, shipped in the app, and its words are set over it live
      // (Talal 16 Dec §1; builder/Thumbs.tsx pictureOf)
      await expect(b.locator('.bd-thumb')).toHaveCount(1)
      await expect(b.locator('img')).toHaveCount(1)
      await expect(b.locator('img.bd-thumb-img')).toHaveAttribute('src', new RegExp(`^/looks/${id}-rtl-(?:day|night)\\.webp$`))
      await expect(b.locator('.bd-thumb-words')).toContainText('الرياض')
    }
    // the sub-options show only under the default look
    await page.getByTestId('home-look-codex1').click()
    await expect(page.getByTestId('look-variant-arch')).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('codex1-hero')).toBeVisible()
  })
  test('the sky looks rest: reduced motion stops the path’s drawing, the sun’s coming and the drift', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await open(page, { look: 'sky3', at: '13:00' })
    const anim = await page.evaluate(() => ['.g2-done', '.g2-sun', '.g2-dw'].map((s) => getComputedStyle(document.querySelector(s)!).animationName))
    expect(anim).toEqual(['none', 'none', 'none'])
  })
})

// ---- 4. text in its frame, 32 languages, every new skin
const LANGS = ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi', 'fa', 'ru', 'zh', 'sw', 'ha', 'de', 'ps', 'uz', 'bs', 'so', 'am', 'yo', 'tl', 'ta', 'ml', 'ku', 'th', 'vi', 'ja', 'pt', 'it', 'az']
// the other served interfaces (stage E): ko from web/src/anylang/ready-ui, the six static packs of shared/static-ui.json
const EXTRA = ['ko', 'om', 'lg', 'ln', 'rn', 'ak', 'ff']
LANGS.push(...EXTRA)
const TIF_OUT = process.env.TIF_OUT ?? path.resolve('../relay/w1/0072-review-queue/final-1.3.1/text-in-frame-C.md')
type Row = { lang: string; width: number; look: string; checked: number; bad: string[] }
const rows: Row[] = []
async function frameCheck(page: Page) {
  return page.evaluate(() => {
    const pairs: [Element, Element, string][] = []
    const add = (sel: string, frame: (e: Element) => Element | null, name: string) =>
      document.querySelectorAll(sel).forEach((e) => {
        const f = frame(e)
        if (f) pairs.push([e, f, name])
      })
    add('.mh-band-h > span', (e) => e.closest('.mh-band-title')?.querySelector('[data-frame]') ?? null, 'band title / cartouche')
    add('.c2-cart-t', (e) => e.closest('.c2-cart'), 'cartouche title / cartouche')
    add('.mh-fit', (e) => e.parentElement, 'text / its frame')
    add('.mh-cell-name, .mh-cell-time', (e) => e.closest('.mh-cell'), 'cell')
    add('.mh-qlabel', (e) => e.closest('.mh-page'), 'qibla line / page')
    add('.mh-next-name, .mh-next-in', (e) => e.closest('[data-testid=mihrab-next]'), 'next prayer / its card')
    add('.mh-city, .g1-gdate, .cx1-gdate, .c2-gdate, .c3-gdate, .g2-gdate, .mh-gdate', (e) => e.closest('[data-testid=mihrab-hero-box]'), 'date line / hero')
    add('.ask-label, .ask-note', (e) => e.closest('[data-testid=mihrab-ask]'), 'ask / frame')
    add('.sc-label', (e) => e.closest('.sc-tile'), 'tile label / tile')
    add('.g2-chip-t', (e) => e.closest('.g2-chip'), 'chip')
    const bad: string[] = []
    for (const [e, f, name] of pairs) {
      const a = e.getBoundingClientRect()
      const b = f.getBoundingClientRect()
      if (!a.width || !b.width) continue
      // kept for screen readers only (1 px, clipped on purpose): not drawn text
      if (a.width <= 1 && a.height <= 1) continue
      const out = a.left < b.left - 1 || a.right > b.right + 1 || a.top < b.top - 1 || a.bottom > b.bottom + 1
      const clipped = (e as HTMLElement).scrollWidth > (e as HTMLElement).clientWidth + 1 && getComputedStyle(e).overflow !== 'visible'
      if (out || clipped) bad.push(`${name}: «${(e.textContent ?? '').trim().slice(0, 40)}» ${Math.round(a.left)}–${Math.round(a.right)} in ${Math.round(b.left)}–${Math.round(b.right)}`)
    }
    return { checked: pairs.length, bad }
  })
}
test.describe('text in its frame (§5), 32 languages, every new skin', () => {
  // every run, even after a failure, so the record names them all
  for (const width of [375, 430])
    for (const lang of LANGS)
      test(`${lang} at ${width}`, async ({ context }) => {
        test.setTimeout(240_000)
        const bad: string[] = []
        for (const c of CASES) {
          const page = await context.newPage()
          await page.setViewportSize({ width, height: 900 })
          await open(page, { ...c.o, lang })
          const res = await frameCheck(page)
          rows.push({ lang, width, look: c.name, ...res })
          expect(res.checked, c.name).toBeGreaterThan(8)
          bad.push(...res.bad.map((b) => `${c.name}: ${b}`))
          await page.close()
        }
        expect(bad).toEqual([])
      })
  test.afterAll(() => {
    if (!rows.length) return
    const runs = new Map<string, Row[]>()
    for (const r of rows) runs.set(`${r.lang} ${r.width}`, [...(runs.get(`${r.lang} ${r.width}`) ?? []), r])
    const ok = [...runs.values()].filter((rs) => rs.every((r) => !r.bad.length)).length
    const lines = [
      '# Text in its frame, stage C (add-on 0072-add255 §5)',
      '',
      `Run ${new Date().toISOString()} by web/e2e/home-looks-0072-add255.spec.ts on every new look and variant of §3 (the mihrab's iwan and decorated frame, the header like the icon and the manuscript crown, the gilded manuscript 1–3, the open sky 1–3), so every new skin: the heroes' headers and dates, the cartouches, the next prayer's cards, cells and strips, the qibla lines, the occasion pills, the ask frames and bars and the chip, the tiles. Each text's box is checked inside its frame's box (1 px tolerance); a text is never clipped or ellipsised.`,
      '',
      `**${ok} of ${runs.size} runs clean** (${LANGS.length} languages × 375 and 430 px; each run is the ten looks and variants).`,
      '',
      '| language | width | look | boxes checked | outside their frame |',
      '|---|---|---|---|---|',
      ...rows.map((r) => `| ${r.lang} | ${r.width} | ${r.look} | ${r.checked} | ${r.bad.length ? r.bad.join('<br>') : '0'} |`),
      '',
    ]
    fs.mkdirSync(path.dirname(TIF_OUT), { recursive: true })
    fs.writeFileSync(TIF_OUT, lines.join('\n'))
  })
})

// ---- the review's shots: each look at day and at night
test.describe('shots for the review', () => {
  test.skip(!SHOTS, 'SHOTS=<dir>')
  test.use({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 2 })
  for (const c of CASES)
    for (const [when, at] of [
      ['day', '13:00'],
      ['night', '21:00'],
    ] as const)
      test(`${c.name} at ${when}`, async ({ page }) => {
        await open(page, { ...c.o, at })
        await page.clock.runFor(6000)
        await page.waitForTimeout(3800)
        await page.screenshot({ path: path.join(SHOTS, `app-${c.name}-${when}.png`), clip: { x: 0, y: 0, width: 430, height: 932 } })
      })
})
