import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'

// add-on 0072-add256 «صمّم صفحتك»: the reader builds the home section by section. Run on the app's own build (vite
// preview): BASE_URL=http://localhost:<port>, the mobile project, one worker.
//   - the entry card at the top of «مظهر يومك», and the current look ticked;
//   - one test per step (its options from the registry, the live preview ringed, the choice drawn on the page);
//   - the base change (compatible choices kept, the others replaced by the new base's default, one line naming them);
//   - the draft and «أكمل تصميمك»; «اعتمد تصميمي»; the revert with «تصميمي» still saved; «تصميمي» after a reload and a
//     language change; the VoiceOver labels; memory across 50 option changes (MEM_OUT records the numbers);
//   - text in its frame in all 32 languages at 375 and 430 on every builder screen (TIF=1; written to
//     relay/w1/0072-review-queue/final-1.3.1/text-in-frame-D.md, TIF_OUT overrides).
// SHOTS=<dir> saves each screen for the side-by-side review.

test.skip(({ isMobile }) => !isMobile, 'phone layouts (the mobile project)')

const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', source: 'city', name: 'الرياض' }
const DAY = '2026-11-20'
const SHOTS = process.env.SHOTS ?? ''

type Open = { lang?: string; extra?: Record<string, unknown>; keep?: boolean }
async function open(page: Page, o: Open = {}) {
  const lang = o.lang ?? 'ar'
  await page.clock.install({ time: new Date(`${DAY}T16:40:00+03:00`) })
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route(/^https?:\/\/[^/]+\/api\//, (r) => r.abort())
  await page.addInitScript(
    ([lang, place, extra, keep]) => {
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('muslim.place.v1', JSON.stringify(place))
      // seeded once per test: a reload is an app restart with what was kept
      if ((keep && localStorage.getItem('imuslim.settings.v1')) || sessionStorage.getItem('bd.seeded')) return
      sessionStorage.setItem('bd.seeded', '1')
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false, ...(extra as object) }))
    },
    [lang, RIYADH, o.extra ?? {}, !!o.keep] as const,
  )
  await page.goto(`/?lang=${lang}`)
  await page.locator('[data-testid=mihrab-home]').waitFor({ timeout: 20_000 })
  await page.clock.runFor(4500)
  await page.locator('[data-testid=mihrab-home]:not(.is-loading)').waitFor({ timeout: 20_000 })
  await page.evaluate(() => document.fonts.ready)
}

async function openSettings(page: Page) {
  await page.locator('[data-testid=mihrab-settings]').first().click()
  await page.locator('[data-testid=build-entry]').waitFor()
}
async function openBuilder(page: Page) {
  await openSettings(page)
  await page.locator('[data-testid=build-start]').click()
  await page.locator('[data-testid=builder]').waitFor()
}
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('imuslim.settings.v1') ?? '{}'))
/** Waits until the preview's page has its chunks (it then has no is-loading). */
async function previewReady(page: Page) {
  await page.locator('[data-testid=builder-preview] [data-testid=mihrab-home]:not(.is-loading)').waitFor({ timeout: 20_000 })
  await page.clock.runFor(400)
}
async function toStep(page: Page, n: number) {
  for (let i = 0; i < n; i++) await page.locator('[data-testid=builder-next]').click()
}
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.clock.runFor(1500)
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) })
}

test('the entry card sits above the ready looks, the current look ticked', async ({ page }) => {
  await open(page)
  await openSettings(page)
  const entry = page.locator('[data-testid=build-entry]')
  await expect(entry).toContainText('صمّم صفحتك')
  await expect(page.locator('[data-testid=build-start]')).toHaveText('ابدأ')
  const eBox = (await entry.boundingBox())!
  const grid = (await page.locator('[data-testid=home-look-mihrab]').boundingBox())!
  expect(eBox.y + eBox.height).toBeLessThanOrEqual(grid.y)
  await expect(page.locator('[data-testid=home-look-mihrab]')).toHaveAttribute('aria-checked', 'true')
  await shot(page, '1-entry-ar')
})

test('step 1, the base: two cards, the note, the sky chosen changes the design', async ({ page }) => {
  await open(page)
  await openBuilder(page)
  await expect(page.locator('[data-testid=builder]')).toHaveAttribute('data-step', 'base')
  await expect(page.locator('[data-testid=builder-count]')).toHaveText('١ من ٧')
  await expect(page.locator('[data-testid=builder-base-paper]')).toHaveAttribute('aria-checked', 'true')
  await page.locator('[data-testid=builder-base-paper] [data-thumb=ready]').waitFor({ timeout: 20_000 })
  await shot(page, '2-base-ar')
  await page.locator('[data-testid=builder-base-sky]').click()
  await expect(page.locator('[data-testid=builder-base-sky]')).toHaveAttribute('aria-checked', 'true')
  await expect.poll(async () => (await stored(page)).draft?.d.base).toBe('sky')
})

test('step 2, the header: tabs on paper, the Sky heroes on the sky; the frame turns gold', async ({ page }) => {
  await open(page)
  await openBuilder(page)
  await toStep(page, 1)
  await expect(page.locator('[data-testid=builder]')).toHaveAttribute('data-step', 'hero')
  await previewReady(page)
  await expect(page.locator('[data-testid=builder-preview]')).toHaveClass(/is-whole/)
  await expect(page.locator('[data-testid=builder-ring]')).toHaveCount(0)
  await expect(page.locator('[data-testid=builder-tab-crest]')).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('[data-testid^=builder-opt-]')).toHaveCount(3)
  await page.locator('[data-testid=builder-opt-crest-crown]').click()
  await expect(page.locator('[data-testid=builder-preview] [data-testid=mihrab-home]')).toHaveAttribute('data-skins', /crest-crown/)
  await page.locator('[data-testid=builder-opt-crest-dawn] [data-thumb=ready]').waitFor({ timeout: 20_000 })
  // the thumbnail keeps the page's inline styles under the app's CSP (style-src 'self', the native index.html): the
  // hero has its height and shows the header, not the sections under it
  const heroH = await page.locator('[data-testid=builder-opt-crest-dawn] [data-thumb=ready] .mh-hero').first().evaluate((e) => e.getBoundingClientRect().height)
  expect(heroH).toBeGreaterThan(80)
  await shot(page, '3-hero-ar')
  await page.locator('[data-testid=builder-tab-arch]').click()
  await page.locator('[data-testid=builder-opt-codex1-hero]').click()
  await expect(page.locator('[data-testid=builder-preview] [data-testid=mihrab-home]')).toHaveAttribute('data-hero', 'codex1-hero')
  // on the sky: the three Sky heroes and the first forms of ٢ and ٣ (decision 411/5), no tabs
  await page.locator('[data-testid=builder-prev]').click()
  await page.locator('[data-testid=builder-base-sky]').click()
  await toStep(page, 1)
  await expect(page.locator('[data-testid=builder-tab-crest]')).toHaveCount(0)
  await expect(page.locator('[data-testid^=builder-opt-]')).toHaveCount(5)
  await page.locator('[data-testid=builder-opt-sky2-hero]').click()
  await expect(page.locator('[data-testid=builder-preview] [data-testid=mihrab-home]')).toHaveAttribute('data-hero', 'sky2-hero')
})

const STEPS: { n: number; step: string; pick: string; off: string }[] = [
  { n: 2, step: 'next', pick: 'next-simple', off: 'next-glass-strip' },
  { n: 3, step: 'ask', pick: 'ask-codex1', off: 'ask-glass-bar' },
  { n: 4, step: 'tiles', pick: 'tiles-shamsa', off: 'tiles-squircle' },
  { n: 5, step: 'name', pick: 'name-panel', off: 'name-lapis' },
  { n: 6, step: 'cards', pick: 'cards-codex1', off: 'cards-glass' },
]
for (const s of STEPS)
  test(`step ${s.n + 1}, ${s.step}: the section ringed, the choice drawn, the sky's options faded`, async ({ page }) => {
    await open(page)
    await openBuilder(page)
    await toStep(page, s.n)
    await expect(page.locator('[data-testid=builder]')).toHaveAttribute('data-step', s.step)
    await previewReady(page)
    // the fake clock drives the frames: let it run until the ring is placed
    await expect.poll(async () => (await page.clock.runFor(200), page.locator('[data-testid=builder-ring]').count()), { timeout: 20_000 }).toBe(1)
    await page.locator(`[data-testid=builder-opt-${s.pick}]`).click()
    await expect(page.locator('[data-testid=builder-preview] [data-testid=mihrab-home]')).toHaveAttribute('data-skins', new RegExp(`\\b${s.pick}\\b`))
    const off = page.locator(`[data-testid=builder-opt-${s.off}]`)
    await expect(off).toHaveAttribute('data-fits', '0')
    await expect(off).toContainText('مع أساس السماء')
    expect(Number(await off.locator('.bd-opt-pic').evaluate((e) => getComputedStyle(e).opacity))).toBeCloseTo(0.45, 2)
    expect((await stored(page)).draft.d[s.step]).toBe(s.pick)
    await page
      .locator(`[data-testid=builder-opt-${s.pick}] [data-thumb=ready]`)
      .waitFor({ timeout: 20_000 })
      .catch(async (e: Error) => {
        const at = await page.evaluate(() => ({
          options: [...document.querySelectorAll<HTMLElement>('[data-testid^=builder-opt-]')].map((o) => `${o.dataset.testid} ${o.querySelector('[data-thumb]')?.getAttribute('data-thumb')} at ${Math.round(o.getBoundingClientRect().left)}`),
          drawing: [...document.querySelectorAll('.bd-factory .mh-page')].map((p) => p.className),
        }))
        throw new Error(`${e.message}\n${JSON.stringify(at, null, 1)}`)
      })
    await shot(page, `4-${s.step}-ar`)
  })

test('the base change: compatible choices kept, the others replaced, one line naming them', async ({ page }) => {
  await open(page)
  await openBuilder(page)
  await toStep(page, 2)
  await page.locator('[data-testid=builder-opt-next-simple]').click()
  await toStep(page, 1)
  await page.locator('[data-testid=builder-opt-ask-capsule]').click()
  await toStep(page, 1)
  // an option of the sky on paper: the confirm sheet
  await page.locator('[data-testid=builder-opt-tiles-squircle]').click()
  const sheet = page.locator('[data-testid=builder-confirm]')
  await expect(sheet).toContainText('يحتاج أساس السماء. هل نغيّر الأساس؟')
  await shot(page, '5-confirm-ar')
  // «إلغاء» changes nothing
  await page.locator('[data-testid=builder-confirm-no]').click()
  await expect(sheet).toHaveCount(0)
  expect((await stored(page)).draft.d.base).toBe('paper')
  await page.locator('[data-testid=builder-opt-tiles-squircle]').click()
  await page.locator('[data-testid=builder-confirm-yes]').click()
  const d = (await stored(page)).draft.d
  expect(d.base).toBe('sky')
  expect(d.tiles).toBe('tiles-squircle')
  // every paper-only choice replaced by the sky's default
  expect(d.hero).toBe('sky1-hero')
  expect(d.next).toBe('next-glass-arc')
  expect(d.ask).toBe('ask-glass')
  expect(d.name).toBe('name-lapis')
  expect(d.cards).toBe('cards-glass')
  await expect(page.locator('[data-testid=builder-changed]')).toContainText('تغيّر مع الأساس')
  await expect(page.locator('[data-testid=builder-changed]')).toContainText('الصلاة القادمة')
  await shot(page, '5-changed-ar')
})

test('the draft: leaving midway keeps it, the card reads «أكمل تصميمك», and it opens where it was left', async ({ page }) => {
  await open(page)
  await openBuilder(page)
  await toStep(page, 2)
  await page.locator('[data-testid=builder-opt-next-simple]').click()
  await page.locator('[data-testid=builder-back]').click()
  await expect(page.locator('[data-testid=builder]')).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(page.locator('[data-testid=builder]')).toHaveCount(0)
  await page.reload()
  await page.locator('[data-testid=mihrab-home]').waitFor()
  await openSettings(page)
  await expect(page.locator('[data-testid=build-start]')).toHaveText('أكمل تصميمك')
  await page.locator('[data-testid=build-start]').click()
  await expect(page.locator('[data-testid=builder]')).toHaveAttribute('data-step', 'hero')
  await toStep(page, 1)
  await expect(page.locator('[data-testid=builder-opt-next-simple]')).toHaveClass(/is-on/)
})

async function finish(page: Page) {
  await openBuilder(page)
  await toStep(page, 2)
  await page.locator('[data-testid=builder-opt-next-simple]').click()
  await toStep(page, 2)
  await page.locator('[data-testid=builder-opt-tiles-shamsa]').click()
  await toStep(page, 3)
  await expect(page.locator('[data-testid=builder]')).toHaveAttribute('data-step', 'ready')
}

test('«صفحتك جاهزة»: chips, «عدّل جزءًا» jumps, «اعتمد تصميمي» makes «تصميمي» the look, after a reload and a language change', async ({ page }) => {
  await open(page)
  await finish(page)
  await expect(page.locator('[data-testid=builder-chips]')).toContainText('الجدول البسيط')
  await expect(page.locator('[data-testid=builder-chips]')).toContainText('شمسات المخطوطة')
  await page.locator('[data-testid=builder-edit]').click()
  await expect(page.locator('[data-testid=builder-edit-list] li')).toHaveCount(7)
  await page.locator('[data-testid=builder-edit-ask]').click()
  await expect(page.locator('[data-testid=builder]')).toHaveAttribute('data-step', 'ask')
  await toStep(page, 4)
  await page.locator('[data-testid=builder-apply]').click()
  await expect(page.locator('[data-testid=builder]')).toHaveCount(0)
  const s = await stored(page)
  expect(s.mineOn).toBe(true)
  expect(s.mine.next).toBe('next-simple')
  expect(s.draft).toBeUndefined()
  const home = page.locator('[data-testid=mihrab-home]').first()
  await expect(home).toHaveAttribute('data-skins', /next-simple/)
  await expect(home).toHaveAttribute('data-skins', /tiles-shamsa/)
  // an app restart
  await page.reload()
  await expect(page.locator('[data-testid=mihrab-home]').first()).toHaveAttribute('data-skins', /next-simple/)
  await openSettings(page)
  await expect(page.locator('[data-testid=home-look-mine]')).toHaveAttribute('aria-checked', 'true')
  await expect(page.locator('[data-testid=home-look-mihrab]')).toHaveAttribute('aria-checked', 'false')
  // a language change
  await page.goto('/?lang=en')
  await page.locator('[data-testid=mihrab-home]').first().waitFor()
  await expect(page.locator('[data-testid=mihrab-home]').first()).toHaveAttribute('data-skins', /next-simple/)
  await openSettings(page)
  await expect(page.locator('[data-testid=home-look-mine]')).toContainText('My design')
})

test('«رجوع للتصميم الافتراضي»: the default look, «تصميمي» still saved and chosen again in one tap', async ({ page }) => {
  await open(page)
  await finish(page)
  await page.locator('[data-testid=builder-revert]').click()
  const s = await stored(page)
  expect(s.look ?? 'mihrab').toBe('mihrab')
  expect(s.mineOn).toBeUndefined()
  expect(s.mine.next).toBe('next-simple')
  await expect(page.locator('[data-testid=mihrab-home]').first()).toHaveAttribute('data-skins', /next-glyphs/)
  await openSettings(page)
  await expect(page.locator('[data-testid=home-look-mihrab]')).toHaveAttribute('aria-checked', 'true')
  await page.locator('[data-testid=home-look-mine]').click()
  expect((await stored(page)).mineOn).toBe(true)
})

test('VoiceOver: each option «الاسم، محدد/غير محدد، الخطوة N من ٧», the preview «معاينة صفحتك»', async ({ page }) => {
  await open(page)
  await openBuilder(page)
  await expect(page.locator('[data-testid=builder-base-paper]')).toHaveAttribute('aria-label', 'ورق المخطوطة، محدد، الخطوة ١ من ٧')
  await expect(page.locator('[data-testid=builder-base-sky]')).toHaveAttribute('aria-label', 'السماء، غير محدد، الخطوة ١ من ٧')
  await toStep(page, 2)
  await expect(page.locator('[data-testid=builder-opt-next-glyphs]')).toHaveAttribute('aria-label', 'مع رموز الشمس، محدد، الخطوة ٣ من ٧')
  await expect(page.locator('[data-testid=builder-opt-next-simple]')).toHaveAttribute('aria-label', 'الجدول البسيط، غير محدد، الخطوة ٣ من ٧')
  const pv = page.locator('[data-testid=builder-preview]')
  await expect(pv).toHaveAttribute('role', 'img')
  await expect(pv).toHaveAttribute('aria-label', 'معاينة صفحتك')
  await expect(pv.locator('.bd-page')).toHaveAttribute('aria-hidden', 'true')
})

test('memory stays flat across 50 option changes', async ({ page }) => {
  await open(page)
  await openBuilder(page)
  await toStep(page, 2)
  await previewReady(page)
  const cdp = await page.context().newCDPSession(page)
  const heap = async () => {
    await cdp.send('HeapProfiler.collectGarbage')
    await cdp.send('HeapProfiler.collectGarbage')
    const m = (await cdp.send('Runtime.getHeapUsage')) as { usedSize: number }
    return m.usedSize
  }
  // («الجدول المذهّب», next-lattice, removed with «المخطوطة المذهّبة ٢» on 16 December: the paper's two tables)
  const opts = ['next-simple', 'next-glyphs']
  const fifty = async () => {
    for (let i = 0; i < 50; i++) {
      await page.locator(`[data-testid=builder-opt-${opts[i % opts.length]}]`).click()
      await page.clock.runFor(250)
    }
    await page.clock.runFor(2000)
  }
  // a warm-up round, so every chunk the changes use is in, and with them what the app reads after its first screen
  // (branch boot-1225: read on the page's own timers, which wait for this clock, then over the network, which does not)
  for (const o of opts) await page.locator(`[data-testid=builder-opt-${o}]`).click()
  for (let i = 0; i < 3; i++) {
    await page.clock.runFor(2000)
    await page.waitForLoadState('networkidle')
  }
  const before = await heap()
  await fifty()
  const after = await heap()
  // what grows once is a cache filled; what leaks grows again with every fifty
  await fifty()
  const later = await heap()
  const growth = (after - before) / before
  const again = (later - after) / after
  const mb = (n: number) => (n / 1048576).toFixed(2)
  const line = `memory across 50 option changes: before ${mb(before)} MB, after ${mb(after)} MB, growth ${(growth * 100).toFixed(1)} %; a second fifty: ${mb(later)} MB, ${(again * 100).toFixed(1)} %`
  console.log(line)
  if (process.env.MEM_OUT) fs.writeFileSync(process.env.MEM_OUT, line + '\n')
  expect(growth, line).toBeLessThan(0.1)
  expect(again, line).toBeLessThan(0.05)
})

// ---- text in its frame, 32 languages × 375 and 430, every builder screen
const LANGS = ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi', 'fa', 'ru', 'zh', 'sw', 'ha', 'de', 'ps', 'uz', 'bs', 'so', 'am', 'yo', 'tl', 'ta', 'ml', 'ku', 'th', 'vi', 'ja', 'pt', 'it', 'az']
// the other served interfaces (stage E): ko from web/src/anylang/ready-ui, the six static packs of shared/static-ui.json
const EXTRA = ['ko', 'om', 'lg', 'ln', 'rn', 'ak', 'ff']
LANGS.push(...EXTRA)
const TIF_OUT = process.env.TIF_OUT ?? path.resolve(process.cwd(), '../../../../relay/w1/0072-review-queue/final-1.3.1/text-in-frame-D.md')
/** Every text box of the builder inside its frame (its parent box, or the screen). */
const overflowOf = (page: Page) =>
  page.evaluate(() => {
    const bad: string[] = []
    const root = document.querySelector('[data-testid=builder]')!
    const vw = window.innerWidth
    for (const el of root.querySelectorAll<HTMLElement>('.bd-fit, .bd-hint, .bd-note, .bd-changed, .bd-confirm-t')) {
      if (el.closest('.bd-page')) continue
      const r = el.getBoundingClientRect()
      if (!r.width) continue
      const frame = el.parentElement!.getBoundingClientRect()
      // the options' row scrolls sideways by design: an option out of sight is not out of its frame
      if (!el.closest('.bd-opts') && (r.left < -0.5 || r.right > vw + 0.5)) bad.push(`${el.className}: off the screen «${el.textContent}»`)
      else if (r.left < frame.left - 1 || r.right > frame.right + 1) bad.push(`${el.className}: out of its frame «${el.textContent}»`)
      if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== 'visible') bad.push(`${el.className}: clipped «${el.textContent}»`)
    }
    return bad
  })

test('text in its frame: 32 languages at 375 and 430 on every builder screen', async ({ browser, baseURL }) => {
  test.skip(!process.env.TIF, 'TIF=1 runs the 32-language sweep')
  test.setTimeout(1_800_000)
  const rows: string[] = []
  let fails = 0
  for (const w of [375, 430]) {
    for (const lang of LANGS) {
      const bad: string[] = []
      // a fresh app for each language and width
      const ctx = await browser.newContext({ baseURL, viewport: { width: w, height: 860 }, isMobile: true, hasTouch: true })
      const page = await ctx.newPage()
      await open(page, { lang })
      await openSettings(page)
      bad.push(
        ...(await page.evaluate(() => {
          const out: string[] = []
          for (const el of document.querySelectorAll<HTMLElement>('[data-testid=build-entry] .mh-fit')) {
            const r = el.getBoundingClientRect()
            const f = el.parentElement!.getBoundingClientRect()
            if (r.left < f.left - 1 || r.right > f.right + 1) out.push(`entry: «${el.textContent}»`)
          }
          return out
        })),
      )
      await page.locator('[data-testid=build-start]').click()
      await page.locator('[data-testid=builder]').waitFor()
      const screens: string[] = []
      for (let i = 0; i <= 7; i++) {
        if (i === 2) await page.locator('[data-testid=builder-opt-tiles-squircle], [data-testid=builder-opt-next-glass-strip]').first().count()
        bad.push(...(await overflowOf(page)).map((x) => `step ${i + 1}: ${x}`))
        screens.push(String(i + 1))
        if (i === 2) {
          await page.locator('[data-testid=builder-opt-next-glass-strip]').click()
          bad.push(...(await overflowOf(page)).map((x) => `confirm: ${x}`))
          await page.locator('[data-testid=builder-confirm-no]').click()
        }
        if (i < 7) await page.locator('[data-testid=builder-next]').click()
      }
      await page.locator('[data-testid=builder-edit]').click()
      bad.push(...(await overflowOf(page)).map((x) => `edit list: ${x}`))
      await ctx.close()
      if (bad.length) fails++
      rows.push(`| ${lang} | ${w} | ${bad.length ? `✗ ${bad.slice(0, 3).join('; ')}` : '✓'} |`)
    }
  }
  fs.mkdirSync(path.dirname(TIF_OUT), { recursive: true })
  fs.writeFileSync(
    TIF_OUT,
    `# Text in its frame, stage D («صمّم صفحتك», add-on 0072-add256 §6)\n\nweb/e2e/builder-0072-add256.spec.ts, the mobile project, on the app's build. Every builder screen (the entry card, the seven steps, the base-change sheet, «صفحتك جاهزة», the «عدّل جزءًا» list): every text box inside its frame and the screen, none clipped.\n\n| language | width | result |\n| --- | --- | --- |\n${rows.join('\n')}\n\n${fails ? `${fails} failing` : 'All pass'} (${rows.length} runs).\n`,
  )
  expect(fails).toBe(0)
})
