import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { inkOf } from './ink'

// Each test here opens its own sizes and languages where it needs them, so it runs once, under the desktop project.
test.skip(({ isMobile }) => isMobile, 'its own viewports')

// Add-on 0072-add277 (the site raised on itself): the 32 language pages and their previews, the 18 features each
// opening its step of the tour, the design count from the app's code, «استمع», the card in full screen, the step's
// title over the phone on a phone, the Play Store still «قيد الاختبار», the motion that rests, and Talal's rule of
// 3 Dec 09:43 (CLAUDE.md §8): every text, letter and icon centred in its frame by its real ink, measured here at 320,
// 390, 768 and 1440 in Arabic, English, Urdu and French.
//   cd web && BASE_URL=http://localhost:8852 npx playwright test -c playwright.site.config.ts e2e-site/site277.spec.ts
const ROOT = path.resolve(import.meta.dirname, '../..')
const PUBLIC = path.join(ROOT, 'site/public')
const FACTS = JSON.parse(fs.readFileSync(path.join(PUBLIC, 'facts.js'), 'utf8').replace(/^[\s\S]*?window\.MUSLIM_FACTS = /, '').replace(/;\s*$/, '')) as {
  langs: string[]
  books: number
  designs: string[]
  muezzins: { key: string; mosque: string | null; opening: string[]; fajr: string[] }[]
  play: string | null
}
const I18N = (l: string) => JSON.parse(fs.readFileSync(path.join(PUBLIC, 'i18n', `${l}.json`), 'utf8'))
const SITE = 'https://i-muslim-site.alkhammashtalal.workers.dev/'
const pageOf = (l: string) => (l === 'ar' ? '/' : `/${l}/`)
/** The page to open in a browser: «/» follows the device's language (Playwright's is English), so Arabic by ?lang=ar. */
const open = (l: string) => (l === 'ar' ? '/?lang=ar' : `/${l}/`)
const DIGITS: Record<string, string> = { ar: '٠١٢٣٤٥٦٧٨٩', fa: '۰۱۲۳۴۵۶۷۸۹', ur: '۰۱۲۳۴۵۶۷۸۹', ps: '۰۱۲۳۴۵۶۷۸۹', ku: '٠١٢٣٤٥٦٧٨٩', bn: '০১২৩৪৫৬৭৮৯' }
const num = (l: string, n: number) => (DIGITS[l] ? String(n).replace(/\d/g, (d) => DIGITS[l][+d]) : String(n))

/** Console errors, page errors and CSP violations while the page runs. */
async function watch(page: Page) {
  const problems: string[] = []
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()))
  page.on('pageerror', (e) => problems.push(String(e)))
  await page.addInitScript(() => document.addEventListener('securitypolicyviolation', (e) => console.error(`CSP ${e.violatedDirective} ${e.blockedURI}`)))
  return problems
}

test.describe('the 32 language pages (ج11)', () => {
  test('each its language, title, description, preview image, locale, canonical and the 32 hreflang', async ({ request }) => {
    expect(FACTS.langs).toHaveLength(32)
    for (const l of FACTS.langs) {
      const r = await request.get(pageOf(l))
      expect(r.status(), l).toBe(200)
      const html = await r.text()
      const t = I18N(l)
      expect(html, l).toContain(`<html lang="${l}" dir="${['ar', 'ur', 'fa', 'ps', 'ku'].includes(l) ? 'rtl' : 'ltr'}">`)
      const meta = (p: string) => html.match(new RegExp(`<meta (?:property|name)="${p}" content="([^"]*)"`))?.[1]
      expect(html.match(/<title>([^<]*)<\/title>/)?.[1], l).toBe(t.title.replace(/&/g, '&amp;'))
      // Arabic and English: the one live preview of add-on 0072-add285 (its image and words); each other language its own
      const og285 = l === 'ar' || l === 'en'
      expect(meta('og:image'), l).toBe(og285 ? `${SITE}assets/og-image.jpg` : `${SITE}img/og/${l}.jpg`)
      expect(meta('og:url'), l).toBe(l === 'ar' ? SITE : `${SITE}${l}/`)
      if (og285) expect(meta('og:title'), l).toBe(l === 'ar' ? 'مسلم: تعلّم وتثقّف في الإسلام بلغتك' : 'Muslim: learn about Islam in your language')
      else expect(meta('og:title'), l).toBe(t.title.replace(/&/g, '&amp;'))
      expect(meta('twitter:image'), l).toBe(meta('og:image'))
      expect(meta('og:description')?.length, l).toBeGreaterThan(40)
      expect(meta('og:locale'), l).toMatch(new RegExp(`^${l}_[A-Z]{2}$`))
      expect(html.match(/<link rel="canonical" href="([^"]+)">/)?.[1], l).toBe(l === 'ar' ? SITE : `${SITE}${l}/`)
      expect([...html.matchAll(/<link rel="alternate" hreflang="([^"]+)"/g)].map((m) => m[1]).sort(), l).toEqual([...FACTS.langs, 'x-default'].sort())
      // the preview image is there, a JPEG of 1200 × 630
      const img = await request.get(`/img/og/${l}.jpg`)
      expect(img.status(), l).toBe(200)
      const b = await img.body()
      expect([b[0], b[1]], l).toEqual([0xff, 0xd8])
      let i = 2
      let size: number[] = []
      while (i < b.length) {
        const m = b[i + 1]
        const len = b.readUInt16BE(i + 2)
        if (m >= 0xc0 && m <= 0xc3) {
          size = [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]
          break
        }
        i += 2 + len
      }
      expect(size, l).toEqual([1200, 630])
      // the structured data: the app, free, no rating and no count of anyone
      const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([^<]*)<\/script>/)![1])
      expect(ld['@type']).toBe('SoftwareApplication')
      expect(ld.offers.price).toBe('0')
      expect(JSON.stringify(ld)).not.toMatch(/aggregateRating|ratingValue|reviewCount|userInteractionCount/)
    }
    const sm = await (await request.get('/sitemap.xml')).text()
    expect([...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])).toEqual(FACTS.langs.map((l) => (l === 'ar' ? SITE : `${SITE}${l}/`)))
  })

  for (const l of ['ar', 'en', 'ur', 'fr']) {
    test(`${pageOf(l)} opens in ${l} whatever the device says, its texts already written, under the CSP`, async ({ browser, baseURL }) => {
      const ctx = await browser.newContext({ baseURL, locale: l === 'ar' ? 'ar' : l === 'en' ? 'ar' : 'en-US' })
      const t = I18N(l)
      const bare = await ctx.newPage()
      await bare.route('**/app.js', (r) => r.abort()) // the page as written, before any script
      await bare.goto(pageOf(l))
      expect(await bare.locator('h1').innerText()).toBe(t.h1)
      await bare.close()
      const page = await ctx.newPage()
      const problems = await watch(page)
      await page.goto(pageOf(l))
      await expect(page.locator('html')).toHaveAttribute('lang', l)
      await expect(page.locator('#feats .entry')).toHaveCount(18)
      expect(problems).toEqual([])
      await ctx.close()
    })
  }

  test('choosing a language from the list puts its own page in the address, to share with its preview', async ({ page }) => {
    await page.goto('/')
    await page.locator('#langBtn').click()
    await page.locator('#dlgL button[data-l="fr"]').click()
    await expect(page).toHaveURL(/\/fr\/$/)
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
  })
})

test.describe('the features and the tour (§1.1, §1.2)', () => {
  test.use({ reducedMotion: 'reduce' })
  test('18 cards; each opens its step, the new ones on their real screens; about 16 steps', async ({ page }) => {
    const problems = await watch(page)
    await page.goto('/en/')
    const cards = page.locator('#feats .entry')
    await expect(cards).toHaveCount(18)
    const steps = await page.locator('#prog i').count()
    expect(steps).toBeGreaterThanOrEqual(15)
    expect(steps).toBeLessThanOrEqual(18)
    const en = I18N('en')
    const expected: Record<string, { step: string; scr?: RegExp; title?: string }> = {
      muezzins: { step: 'muezzins', scr: /-muezzins$/ },
      meaning: { step: 'adhkar', scr: /-adhkar$/ },
      qudsi: { step: 'home', scr: /-home$/, title: en.app.qudsi },
      library: { step: 'library', scr: /-library$/ },
      widgets: { step: 'widgets', scr: /widgets-1/ },
      look: { step: 'look', scr: /-look$/ },
      times: { step: 'home', scr: /-home$/ },
      mawaqif: { step: 'adhkar' },
      goals: { step: 'calendar' },
      ask: { step: 'ask' },
      cards: { step: 'cards', scr: /^live$/ },
    }
    for (let i = 0; i < 18; i++) {
      const card = cards.nth(i)
      const f = (await card.getAttribute('data-f'))!
      await card.click()
      const want = expected[f] ?? { step: f }
      const layer = page.locator('#page .layer').last()
      await expect(layer, f).toHaveAttribute('data-step', want.step)
      if (want.scr) expect(await layer.getAttribute('data-scr'), f).toMatch(want.scr)
      if (want.title) await expect(page.locator('#pTitle')).toHaveText(want.title)
      // the panel names the step (a card on the home page: the card's own title)
      await expect(page.locator('#pTitle')).not.toBeEmpty()
    }
    // the home's own features stop the home at their card, the qudsi hadith lower than the next prayer
    expect(problems).toEqual([])
  })

  test('the numbers come from the app’s code: languages, books, muezzins and designs', async ({ page }) => {
    const model = fs.readFileSync(path.join(ROOT, 'web/src/v2/cards/model.ts'), 'utf8')
    const styles = JSON.parse(model.match(/export const STYLES: Style\[\] = (\[[^\]]+\])/)![1].replace(/'/g, '"'))
    expect(styles).toHaveLength(23)
    expect(FACTS.designs).toEqual(styles)
    const lib = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/library.json'), 'utf8'))
    expect(FACTS.books).toBe(lib.books.length)
    for (const l of ['ar', 'en']) {
      await page.goto(open(l))
      await expect(page.locator('#dCount')).toContainText(num(l, 23))
      await expect(page.locator('#pick button')).toHaveCount(23)
      await expect(page.locator('#feats .entry[data-f="library"]')).toContainText(num(l, FACTS.books))
      await expect(page.locator('#muezzins li')).toHaveCount(FACTS.muezzins.length)
    }
    // «إزنيق» and «إزنيق الكلاسيكي», as the app names them (strings.ts styleName)
    await page.goto('/?lang=ar')
    await expect(page.locator('#pick button').nth(FACTS.designs.indexOf('iznik2'))).toContainText('إزنيق')
    await expect(page.locator('#pick button').nth(FACTS.designs.indexOf('iznik'))).toContainText('إزنيق الكلاسيكي')
  })

  test('on a phone, the step’s title shows above the phone during the tour (ج16)', async ({ browser, baseURL }) => {
    const ctx = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' })
    const page = await ctx.newPage()
    await page.goto('/en/')
    await expect(page.locator('#mStep')).toBeHidden()
    await page.locator('#startTour').click()
    await expect(page.locator('#mStep')).toBeVisible()
    await expect(page.locator('#mStepT')).toHaveText(await page.locator('#pTitle').innerText())
    const s = (await page.locator('#mStep').boundingBox())!
    const ph = (await page.locator('#phone').boundingBox())!
    expect(s.y + s.height).toBeLessThanOrEqual(ph.y + 1)
    await ctx.close()
  })
})

test.describe('«استمع» (§1.4)', () => {
  test('six muezzins, two clips each; nothing fetched before a press; a press plays, the next stops it', async ({ page }) => {
    const audio: string[] = []
    page.on('request', (r) => /\/audio\//.test(r.url()) && audio.push(r.url()))
    await page.addInitScript(() => {
      const w = window as unknown as { __played: HTMLMediaElement[] }
      w.__played = []
      const play = HTMLMediaElement.prototype.play
      HTMLMediaElement.prototype.play = function () {
        w.__played.push(this)
        return play.call(this)
      }
    })
    const problems = await watch(page)
    await page.goto('/en/')
    const list = page.locator('#muezzins li')
    await expect(list).toHaveCount(6)
    await expect(page.locator('#muezzins .clip')).toHaveCount(12)
    const en = I18N('en')
    for (const [i, m] of FACTS.muezzins.entries()) await expect(list.nth(i).locator('b')).toHaveText(en.app.names[m.key])
    await list.first().scrollIntoViewIfNeeded()
    await page.waitForTimeout(400)
    expect(audio).toEqual([])
    const a = page.locator('#muezzins .clip').nth(0)
    await a.click()
    await expect(a).toHaveAttribute('aria-pressed', 'true')
    await expect.poll(() => page.evaluate(() => { const w = window as unknown as { __played: HTMLMediaElement[] }; const m = w.__played.at(-1); return m ? !m.paused && m.currentTime > 0.3 : false }), { timeout: 15_000 }).toBe(true)
    // the second clip, Fajr's «الصلاة خير من النوم»: the first stops
    const b = page.locator('#muezzins .clip').nth(3)
    await b.click()
    await expect(a).toHaveAttribute('aria-pressed', 'false')
    await expect(b).toHaveAttribute('aria-pressed', 'true')
    await expect.poll(() => page.evaluate(() => (window as unknown as { __played: HTMLMediaElement[] }).__played.filter((m) => !m.paused).length)).toBe(1)
    expect(audio.every((u) => /\/audio\/adhan-(fajr-)?short(--[a-z]+)?\.(m4a|ogg|caf)$/.test(u))).toBe(true)
    await b.click()
    await expect(b).toHaveAttribute('aria-pressed', 'false')
    expect(problems).toEqual([])
  })

  test('the clips are the app’s own files, byte for byte (decision 425; Doha in the public domain)', () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/public/sounds/manifest.json'), 'utf8'))
    for (const m of FACTS.muezzins)
      for (const u of [...m.opening, ...m.fajr]) {
        const site = fs.readFileSync(path.join(PUBLIC, u))
        const app = fs.readFileSync(path.join(ROOT, 'web/public/sounds', path.basename(u)))
        expect(site.equals(app), u).toBe(true)
        expect(manifest.sounds.some((s: { approved: boolean; files: Record<string, { path: string }> }) => s.approved && Object.values(s.files).some((f) => f.path === `/sounds/${path.basename(u)}`)), u).toBe(true)
      }
  })
})

test.describe('«شارك العلم» (§1.3)', () => {
  test('the front card opens in full screen, turns through the set, and closes by its button and by Escape', async ({ page }) => {
    const problems = await watch(page)
    await page.goto('/?lang=ar')
    await page.locator('#bigFan').scrollIntoViewIfNeeded()
    await page.locator('#bigFan').click()
    const v = page.locator('#viewer')
    await expect(v).toBeVisible()
    await expect(page.locator('#vwImg')).toHaveAttribute('src', /-1(@2x)?\.webp$/)
    await page.locator('#vwNext').click()
    await expect(page.locator('#vwImg')).toHaveAttribute('src', /-2(@2x)?\.webp$/)
    await page.locator('#vwX').click()
    await expect(v).toBeHidden()
    await page.locator('#bigFan').click()
    await expect(v).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(v).toBeHidden()
    expect(problems).toEqual([])
  })
})

test('the Play Store is open (20 Dec): a link, a third way with its QR code, no «قيد الاختبار» (§1.5)', async ({ page }) => {
  expect(FACTS.play).toBe('https://play.google.com/store/apps/details?id=com.alkhammashtalal.imuslim')
  for (const l of ['ar', 'en']) {
    await page.goto(open(l))
    await expect(page.locator('a.store[href="https://play.google.com/store/apps/details?id=com.alkhammashtalal.imuslim"]')).toBeVisible()
    await expect(page.locator('#ways .way')).toHaveCount(3)
    await expect(page.locator('#ways .way[href="https://play.google.com/store/apps/details?id=com.alkhammashtalal.imuslim"] img.qr')).toBeVisible()
    await expect(page.locator('.store.off, .playrow')).toHaveCount(0)
    const body = await page.locator('body').innerText()
    expect(body).not.toMatch(/Google Play|جوجل بلاي|أندرويد|قيد الاختبار|in testing/i)
    expect(body).toContain(l === 'ar' ? 'بلاي ستور' : 'Play Store')
  }
})

test('the three ways to get the app, narrow to wide: each code’s frame is square and no word leaves its card', async ({ page }) => {
  test.setTimeout(180_000)
  const bad: string[] = []
  // the languages with the longest words in the cards (French, Tamil, Somali) beside the three always looked at
  for (const width of [320, 360, 390, 480, 900, 1081])
    for (const l of ['ar', 'en', 'ur', 'fr', 'ta', 'so']) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(open(l))
      await expect(page.locator('#ways .way')).toHaveCount(3)
      const r = await page.evaluate(async () => {
        await document.fonts.ready
        const out: string[] = []
        for (const w of document.querySelectorAll<HTMLElement>('#ways .way')) {
          const card = w.getBoundingClientRect()
          const q = w.querySelector('.qr')!.getBoundingClientRect()
          if (Math.abs(q.width - q.height) > 1) out.push(`code ${q.width.toFixed(0)}×${q.height.toFixed(0)}`)
          for (const e of w.querySelectorAll<HTMLElement>('b, small, em')) {
            const text = document.createRange()
            text.selectNodeContents(e)
            for (const b of text.getClientRects()) if (b.left < card.left + 4 || b.right > card.right - 4) out.push(`«${e.innerText.trim()}» leaves its card`)
          }
        }
        return out
      })
      bad.push(...r.map((x) => `${width} ${l}: ${x}`))
    }
  expect(bad).toEqual([])
})

test('no phone number anywhere, no invented count or rating', async ({ request }) => {
  for (const l of FACTS.langs) {
    const html = await (await request.get(pageOf(l))).text()
    const text = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ')
    expect(text, l).not.toMatch(/\+?\d[\d\s-]{8,}\d/)
  }
  const all = fs.readdirSync(path.join(PUBLIC, 'i18n')).filter((f) => f.endsWith('.json')).map((f) => fs.readFileSync(path.join(PUBLIC, 'i18n', f), 'utf8')).join('\n')
  expect(all).not.toMatch(/\d[\d,.]*\s*(stars?|users|downloads|ratings?|reviews)\b|\b(rated|rating)\s*[\d.]/i)
})

test.describe('motion (ج8, §2)', () => {
  test.use({ reducedMotion: 'reduce' })
  test('with «reduce motion» nothing turns or fades on its own', async ({ page }) => {
    await page.goto('/en/')
    expect(await page.locator('.shamsa').evaluate((e) => getComputedStyle(e).animationName)).toBe('none')
    await page.locator('#share').scrollIntoViewIfNeeded()
    const first = await page.locator('#dName').innerText()
    await page.waitForTimeout(4000)
    expect(await page.locator('#dName').innerText()).toBe(first)
  })
})

test.describe('every text, letter and icon centred in its frame by its ink (CLAUDE.md §8, Talal 3 Dec 09:43)', () => {
  test.describe.configure({ timeout: 600_000 })
  for (const width of [320, 390, 768, 1440])
    for (const l of ['ar', 'en', 'ur', 'fr'])
      test(`${l} at ${width}`, async ({ browser, baseURL }) => {
        const ctx = await browser.newContext({ baseURL, viewport: { width, height: 900 }, deviceScaleFactor: 2, reducedMotion: 'reduce' })
        const page = await ctx.newPage()
        await page.goto(open(l))
        await page.locator('#muezzins li').first().waitFor()
        // the tour open, so its controls are measured too
        await page.locator('#startTour').click()
        // the tour's first step drawn and its controls settled (app.js inkFix runs once the panel is up)
        await expect(page.locator('#pTitle')).not.toBeEmpty()
        await page.waitForTimeout(1200)
        const bad: string[] = []
        for (const r of await inkOf(page)) {
          const tolV = Math.max(1.5, 0.04 * r.h)
          const tolH = Math.max(1.5, 0.04 * r.w)
          const dv = r.top - r.bottom
          const dh = r.left - r.right
          if (Math.abs(dv) > tolV) bad.push(`${r.what}: ${dv > 0 ? 'low' : 'high'} by ${Math.abs(dv / 2).toFixed(1)} px (top ${r.top.toFixed(1)}, bottom ${r.bottom.toFixed(1)}, frame ${r.h.toFixed(0)})`)
          if (Math.abs(dh) > tolH) bad.push(`${r.what}: off side by ${Math.abs(dh / 2).toFixed(1)} px (left ${r.left.toFixed(1)}, right ${r.right.toFixed(1)}, frame ${r.w.toFixed(0)})`)
        }
        expect(bad).toEqual([])
        await ctx.close()
      })
})

test.describe('nothing cut, nothing sideways, every control 44 px (ج9, ج15)', () => {
  for (const width of [320, 390, 768, 1440])
    test(`at ${width}, in the four languages`, async ({ browser, baseURL }) => {
      const ctx = await browser.newContext({ baseURL, viewport: { width, height: 900 } })
      const page = await ctx.newPage()
      const bad: string[] = []
      for (const l of ['ar', 'en', 'ur', 'fr']) {
        await page.goto(open(l))
        await page.locator('#muezzins li').first().waitFor()
        if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) bad.push(`${l}: scrolls sideways`)
        const r = await page.evaluate(() => {
          const out: string[] = []
          for (const e of document.querySelectorAll<HTMLElement>('h1,h2,h3,b,p,small,em,button,a,li span,.dname,.dcount')) {
            if (e.closest('.screen, dialog, .strip')) continue
            const cs = getComputedStyle(e)
            if (cs.display === 'none' || cs.visibility === 'hidden') continue
            if (e.scrollWidth > e.clientWidth + 2 && cs.overflowX !== 'visible') out.push(`cut: ${e.tagName} «${e.innerText.trim().slice(0, 24)}»`)
          }
          for (const e of document.querySelectorAll<HTMLElement>('a[href], button')) {
            if (e.closest('.screen, dialog:not([open]), .strip, #feats')) continue
            const b = e.getBoundingClientRect()
            const cs = getComputedStyle(e)
            if (cs.display === 'none' || cs.visibility === 'hidden' || !b.width) continue
            if (b.height < 44 - 0.5) out.push(`small: ${e.tagName}.${e.className} «${(e.innerText || e.getAttribute('aria-label') || '').trim().slice(0, 20)}» ${b.width.toFixed(0)}×${b.height.toFixed(0)}`)
          }
          return out
        })
        bad.push(...r.map((x) => `${l}: ${x}`))
      }
      expect(bad).toEqual([])
      await ctx.close()
    })
})
