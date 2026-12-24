import { expect, test, type Browser, type Page } from '@playwright/test'
import { inkOf } from './ink'

// Add-on 0072-add281: Talal's notes on the site's preview, seen on his iPhone (4 Dec 09:12). These run on WebKit, the
// engine of Safari, at an iPhone's width (the «iphone» project of playwright.site.config.ts), and at 1440 where said:
//   1. every icon in every button centred by its ink, «السابق» of the tour first (its arrow lay against the left side);
//   2. no empty icon circle among the features;
//   3. «شارك العلم»: no dark empty card, the designs at their own shape, a slow turn that stops at a touch;
//   4. the app's screens whole at their own shape (no stretch, no side cut), and every other picture likewise;
//   5. one weight for the names of all languages.
//   cd web && BASE_URL=http://localhost:8852 npx playwright test -c playwright.site.config.ts e2e-site/site281.spec.ts
const open = (l: string) => (l === 'ar' ? '/?lang=ar' : `/${l}/`)

async function fresh(browser: Browser, baseURL: string | undefined, width: number, opts: { reduce?: boolean; init?: () => void } = {}) {
  const ctx = await browser.newContext({
    baseURL,
    viewport: { width, height: width < 600 ? 844 : 900 },
    deviceScaleFactor: width < 600 ? 3 : 2,
    isMobile: width < 600,
    hasTouch: width < 600,
    reducedMotion: opts.reduce ? 'reduce' : 'no-preference',
  })
  const page = await ctx.newPage()
  if (opts.init) await page.addInitScript(opts.init)
  return { ctx, page }
}
async function ready(page: Page, l: string) {
  await page.goto(open(l))
  await page.locator('#muezzins li').first().waitFor()
  await page.evaluate(() => document.fonts.ready)
  await expect(page.locator('#pTitle')).not.toBeEmpty()
  await page.waitForTimeout(900)
}
function offCentre(rows: Awaited<ReturnType<typeof inkOf>>) {
  const bad: string[] = []
  for (const r of rows) {
    if (r.empty) continue
    const tolV = Math.max(1.5, 0.04 * r.h)
    const tolH = Math.max(1.5, 0.04 * r.w)
    const dv = r.top - r.bottom
    const dh = r.left - r.right
    if (Math.abs(dv) > tolV) bad.push(`${r.what}: ${dv > 0 ? 'low' : 'high'} by ${Math.abs(dv / 2).toFixed(1)} px`)
    if (Math.abs(dh) > tolH) bad.push(`${r.what}: off side by ${Math.abs(dh / 2).toFixed(1)} px (left ${r.left.toFixed(1)}, right ${r.right.toFixed(1)}, frame ${r.w.toFixed(0)})`)
  }
  return bad
}

test.describe('§1 every icon in every button centred by its ink, on WebKit', () => {
  test.describe.configure({ timeout: 600_000 })

  // The exact case of talal-0912-1: the tour at «الخطوة ١ من ١٧», right to left, «السابق» an arrow alone in its box.
  // Playwright's WebKit answers getScreenCTM truly for a mirrored icon; Talal's iPhone did not, and the page moved the
  // arrow by that answer, one icon's width, against the box's left side (only the mirrored arrows: his ▶ was centred).
  // Here getScreenCTM answers as the iPhone did: a page that centres by it fails (the old app.js and its CSS mirror,
  // «السابق» 3 px from its left side as in his picture), one that centres by the drawing does not.
  test('«السابق» and every icon-only control stay centred when getScreenCTM is off by the icon’s width (talal-0912-1)', async ({ browser, baseURL }) => {
    // still (reduce motion), so the two pictures of each frame differ by its ink alone
    const { ctx, page } = await fresh(browser, baseURL, 390, {
      reduce: true,
      init: () => {
        const real = SVGGraphicsElement.prototype.getScreenCTM
        SVGGraphicsElement.prototype.getScreenCTM = function (this: SVGGraphicsElement) {
          const m = real.call(this)
          if (!m || !(this instanceof SVGSVGElement)) return m
          // a mirrored icon (CSS scaleX(-1)) answered one icon's width to the right of where it is drawn; the page then
          // moved it one width to the left: «السابق» against its box's left side, and «التالي» with its arrow off
          // centre, while ▶ (not mirrored) stayed in the middle, as on Talal's iPhone
          const t = getComputedStyle(this).transform
          if (t === 'none' || new DOMMatrix(t).a >= 0) return m
          return new DOMMatrix([1, 0, 0, 1, this.getBoundingClientRect().width, 0]).multiply(m)
        }
      },
    })
    await ready(page, 'ar')
    await expect(page.locator('#stepLine')).toHaveText('الخطوة ١ من ١٧')
    const rows = await inkOf(page)
    const prev = rows.find((r) => r.what.includes('.ctrl .pv') || r.what.includes('#prev'))
    expect(prev, 'the tour’s «السابق» measured').toBeTruthy()
    expect(offCentre(rows)).toEqual([])
    await ctx.close()
  })

  test('no icon in a control is drawn through a CSS mirror or turn (an arrow is drawn for each direction)', async ({ browser, baseURL }) => {
    for (const l of ['ar', 'en']) {
      const { ctx, page } = await fresh(browser, baseURL, 390)
      await ready(page, l)
      const bad = await page.evaluate(() =>
        [...document.querySelectorAll<SVGSVGElement>('button svg, a svg, [role=button] svg, .entry .ic svg')]
          .filter((s) => !s.closest('.screen'))
          .map((s) => {
            const t = getComputedStyle(s).transform
            if (t === 'none') return null
            const m = new DOMMatrixReadOnly(t)
            // inkFix's own move is a translation; anything else (scaleX(-1), a turn) depends on an engine's pivot
            return m.a === 1 && m.b === 0 && m.c === 0 && m.d === 1 ? null : `${s.closest('[id]')?.id || s.parentElement?.className}: ${t}`
          })
          .filter(Boolean),
      )
      expect(bad, l).toEqual([])
      await ctx.close()
    }
  })

  // at an iPhone's width in the four languages of site277's check, and at 1440 in Arabic and English (a WebKit picture
  // of each frame twice: some minutes a page at 1440)
  for (const [width, langs] of [[390, ['ar', 'en', 'ur', 'fr']], [1440, ['ar', 'en']]] as const)
    for (const l of langs)
      test(`${l} at ${width}: every text and icon of every control, the card viewer’s too`, async ({ browser, baseURL }) => {
        const { ctx, page } = await fresh(browser, baseURL, width, { reduce: true })
        await ready(page, l)
        await page.locator('#startTour').click()
        await page.waitForTimeout(900)
        const all = await inkOf(page)
        // a frame with no ink: an icon that is not drawn (a control with nothing in it)
        const empty = all.filter((r) => r.empty && /\.entry \.ic|icon-only|\.pv|\.pl|\.tourbtn i|\.clip i/.test(r.what)).map((r) => `empty: ${r.what}`)
        expect([...offCentre(all), ...empty]).toEqual([])
        // the card viewer: its two arrows and its ✕
        const v = await fresh(browser, baseURL, width, { reduce: true })
        await ready(v.page, l)
        await v.page.locator('#share').scrollIntoViewIfNeeded()
        await expect(v.page.locator('#bigFan img').first()).toBeVisible()
        await v.page.locator('#bigFan').click()
        await expect(v.page.locator('#viewer')).toHaveAttribute('open', '')
        await v.page.locator('#vwNext').click()
        const rows = (await inkOf(v.page, ['.vw-b', '.vw-x'])).filter((r) => /vw|icon-only/.test(r.what))
        expect(rows.filter((r) => /vw/.test(r.what)).length).toBeGreaterThanOrEqual(3)
        expect(offCentre(rows)).toEqual([])
        await v.ctx.close()
        await ctx.close()
      })
})

test.describe('§2 every feature has its icon', () => {
  test('18 features, 18 circles, none empty, each icon centred (390 and 1440)', async ({ browser, baseURL }) => {
    for (const width of [390, 1440]) {
      const { ctx, page } = await fresh(browser, baseURL, width, { reduce: true })
      await ready(page, 'ar')
      expect(await page.locator('#feats .entry').count()).toBe(18)
      const drawn = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('#feats .entry')].map((e) => {
          const s = e.querySelector<SVGSVGElement>('.ic svg')
          const b = s?.getBBox()
          return { f: e.dataset.f, w: b?.width ?? 0, h: b?.height ?? 0 }
        }),
      )
      expect(drawn.filter((d) => d.w < 6 || d.h < 6).map((d) => d.f), `${width}: circles with nothing drawn`).toEqual([])
      const rows = (await inkOf(page)).filter((r) => r.what.startsWith('.entry .ic'))
      expect(rows.length).toBe(18)
      expect(rows.filter((r) => r.empty).map((r) => r.what), `${width}: circles with no ink`).toEqual([])
      expect(offCentre(rows)).toEqual([])
      await ctx.close()
    }
  })
})

/** Every picture on the page at its own shape: its box (or, under object-fit: contain, its drawn content) has the
 *  picture's own width-to-height, within 1.5 %; object-fit: cover would cut, so a cover box must match too. */
async function misshapen(page: Page, scope = 'body') {
  return page.evaluate((scope) => {
    const out: string[] = []
    for (const im of document.querySelectorAll<HTMLImageElement>(`${scope} img`)) {
      if (!im.complete || !im.naturalWidth) continue
      // its laid-out size in fractions of a pixel, before any turn of the card in its fan (offsetWidth rounds)
      const cs = getComputedStyle(im), w = parseFloat(cs.width), h = parseFloat(cs.height)
      if (w < 8 || h < 8) continue
      if (getComputedStyle(im).objectFit === 'contain' || getComputedStyle(im).objectFit === 'scale-down') continue
      const want = im.naturalWidth / im.naturalHeight, got = w / h
      if (Math.abs(got / want - 1) > 0.015) out.push(`${im.id || im.className || im.parentElement?.className} ${im.getAttribute('src')}: ${w}×${h}, its own ${im.naturalWidth}×${im.naturalHeight}`)
    }
    return out
  }, scope)
}

test.describe('§3 «شارك العلم»', () => {
  test('the fan’s three cards are drawn (no dark empty card), before and after a turn; no lazy loading in the fan', async ({ browser, baseURL }) => {
    const { ctx, page } = await fresh(browser, baseURL, 390)
    await ready(page, 'ar')
    await page.locator('#share').scrollIntoViewIfNeeded()
    const loaded = () => page.evaluate(() => [...document.querySelectorAll<HTMLImageElement>('#bigFan img')].map((i) => i.complete && i.naturalWidth > 0 && i.loading !== 'lazy'))
    await expect.poll(loaded, { timeout: 8000 }).toEqual([true, true, true])
    const first = await page.locator('#dName').innerText()
    // a swipe sideways turns the design
    const box = (await page.locator('#bigFan').boundingBox())!
    const y = box.y + box.height / 2
    await page.locator('#bigFan').dispatchEvent('pointerdown', { clientX: box.x + box.width * 0.75, clientY: y, pointerType: 'touch' })
    await page.locator('#bigFan').dispatchEvent('pointerup', { clientX: box.x + box.width * 0.25, clientY: y + 4, pointerType: 'touch' })
    await expect(page.locator('#dName')).not.toHaveText(first, { timeout: 5000 })
    await expect.poll(loaded, { timeout: 8000 }).toEqual([true, true, true])
    expect(await page.locator('#viewer').getAttribute('open')).toBeNull()
    await ctx.close()
  })

  test('the designs under it at their own shape (no stretch), at 390 and 1440, and in the tour’s share screen', async ({ browser, baseURL }) => {
    for (const width of [390, 1440]) {
      const { ctx, page } = await fresh(browser, baseURL, width, { reduce: true })
      await ready(page, 'ar')
      await page.locator('#pick').scrollIntoViewIfNeeded()
      await expect.poll(() => page.evaluate(() => [...document.querySelectorAll<HTMLImageElement>('#pick img')].slice(0, 9).every((i) => i.complete && i.naturalWidth > 0)), { timeout: 8000 }).toBe(true)
      const thumbs = await page.evaluate(() => [...document.querySelectorAll<HTMLImageElement>('#pick img')].filter((i) => i.naturalWidth).length)
      expect(thumbs).toBeGreaterThan(5)
      expect(await misshapen(page, '#share')).toEqual([])
      await ctx.close()
    }
  })

  test('it turns slowly (no change before 5 s), stops at the first touch, and never with «reduce motion»', async ({ browser, baseURL }) => {
    test.setTimeout(90_000)
    const { ctx, page } = await fresh(browser, baseURL, 390)
    await ready(page, 'ar')
    await page.locator('#share').scrollIntoViewIfNeeded()
    const name = () => page.locator('#dName').innerText()
    // from one turn to the next: at least 5 s
    const a0 = await name()
    await expect.poll(name, { timeout: 8000, intervals: [100] }).not.toBe(a0)
    const a = await name()
    await page.waitForTimeout(4800)
    expect(await name(), 'no second turn within 5 s of the first').toBe(a)
    await expect.poll(name, { timeout: 4000 }).not.toBe(a)
    // a touch anywhere in the section: the turning stops for good
    await page.locator('#share .dcount').dispatchEvent('pointerdown', { pointerType: 'touch' })
    await page.waitForTimeout(400)
    const b = await name()
    await page.waitForTimeout(13_000)
    expect(await name(), 'still after the touch').toBe(b)
    await ctx.close()
    const r = await fresh(browser, baseURL, 390, { reduce: true })
    await ready(r.page, 'ar')
    await r.page.locator('#share').scrollIntoViewIfNeeded()
    const c = await r.page.locator('#dName').innerText()
    await r.page.waitForTimeout(7000)
    expect(await r.page.locator('#dName').innerText()).toBe(c)
    await r.ctx.close()
  })
})

test.describe('§6 the card in full screen', () => {
  test('the whole card above its bar, at its own shape, the bar’s buttons free to press (390 × 844 and 1440 × 900)', async ({ browser, baseURL }) => {
    for (const width of [390, 1440]) {
      const { ctx, page } = await fresh(browser, baseURL, width, { reduce: true })
      await ready(page, 'en')
      await page.locator('#share').scrollIntoViewIfNeeded()
      await expect(page.locator('#bigFan img').first()).toBeVisible()
      await page.locator('#bigFan').click()
      await expect.poll(() => page.evaluate(() => (document.querySelector('#vwImg') as HTMLImageElement).naturalWidth), { timeout: 8000 }).toBeGreaterThan(0)
      const g = await page.evaluate(() => {
        const i = document.querySelector('#vwImg')!.getBoundingClientRect(), st = document.querySelector('#vwStage')!.getBoundingClientRect(), bar = document.querySelector('.vw-bar')!.getBoundingClientRect()
        return { i: [i.left, i.top, i.right, i.bottom], st: [st.left, st.top, st.right, st.bottom], bar: bar.top, ratio: i.width / i.height }
      })
      expect(g.i[3], `${width}: the card ends above its bar`).toBeLessThanOrEqual(g.bar + 0.5)
      expect(g.i[1] >= g.st[1] - 0.5 && g.i[3] <= g.st[3] + 0.5, `${width}: the card whole in its stage ${JSON.stringify(g)}`).toBe(true)
      expect(Math.abs(g.ratio / 0.75 - 1)).toBeLessThan(0.015)
      await page.locator('#vwNext').click({ timeout: 3000 })
      await expect(page.locator('#vwN')).toContainText('2')
      await ctx.close()
    }
  })
})

test.describe('§4 the app’s screens whole, at their own shape', () => {
  test('«حمّل التطبيق»’s welcome screen and every picture of the page, at 390 and 1440', async ({ browser, baseURL }) => {
    for (const width of [390, 1440]) {
      const { ctx, page } = await fresh(browser, baseURL, width, { reduce: true })
      await ready(page, 'ar')
      // down the page, so every picture that waits to be near is fetched
      for (let y = 0; y < (await page.evaluate(() => document.body.scrollHeight)); y += 500) await page.evaluate((y) => scrollTo(0, y), y)
      await page.locator('#getArt').scrollIntoViewIfNeeded()
      await expect.poll(() => page.evaluate(() => (document.querySelector('#getArt') as HTMLImageElement).naturalWidth), { timeout: 8000 }).toBeGreaterThan(0)
      const art = await page.evaluate(() => {
        const i = document.querySelector('#getArt') as HTMLImageElement
        return { w: parseFloat(getComputedStyle(i).width), h: parseFloat(getComputedStyle(i).height), nw: i.naturalWidth, nh: i.naturalHeight, fit: getComputedStyle(i).objectFit }
      })
      expect(Math.abs(art.w / art.h / (art.nw / art.nh) - 1), JSON.stringify(art)).toBeLessThan(0.015)
      expect(await misshapen(page)).toEqual([])
      await ctx.close()
    }
  })

  test('every step of the tour: its screen at its own shape inside the phone, no side cut', async ({ browser, baseURL }) => {
    test.setTimeout(180_000)
    const { ctx, page } = await fresh(browser, baseURL, 390, { reduce: true })
    await ready(page, 'ar')
    const steps = await page.locator('#prog i').count() // 17, and «رمضان» where its picture is
    expect(steps).toBeGreaterThanOrEqual(17)
    const bad: string[] = []
    for (let k = 0; k < steps; k++) {
      await page.waitForTimeout(250)
      const r = await page.evaluate(() => {
        const out: string[] = []
        const vp = document.querySelector('#vp') as HTMLElement
        for (const im of document.querySelectorAll<HTMLImageElement>('#page .layer img.shot, #page .gal img')) {
          if (!im.complete || !im.naturalWidth) continue
          const w = parseFloat(getComputedStyle(im).width), h = parseFloat(getComputedStyle(im).height)
          const fit = getComputedStyle(im).objectFit
          if (fit !== 'contain' && Math.abs(w / h / (im.naturalWidth / im.naturalHeight) - 1) > 0.015) out.push(`${im.getAttribute('src')} ${w}×${h} vs ${im.naturalWidth}×${im.naturalHeight}`)
          if (w > vp.offsetWidth + 0.5) out.push(`${im.getAttribute('src')} wider than the screen (${w} > ${vp.offsetWidth})`)
        }
        return out
      })
      bad.push(...r.map((x) => `step ${k + 1}: ${x}`))
      if (k < steps - 1) await page.locator('#next').click()
    }
    expect(bad).toEqual([])
    await ctx.close()
  })
})

test.describe('§5 one weight for the names of all languages', () => {
  test('the colophon and the language list: weight 400 each, and no name left to the phone’s UI font (system-ui)', async ({ browser, baseURL }) => {
    const { ctx, page } = await fresh(browser, baseURL, 390)
    await ready(page, 'ar')
    const chips = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('#chipsL span')].map((s) => ({ t: s.textContent, w: getComputedStyle(s).fontWeight, f: getComputedStyle(s).fontFamily })))
    expect(chips.length).toBe(32)
    expect([...new Set(chips.map((c) => c.w))]).toEqual(['400'])
    const needFace = /[Ѐ-ԯऀ-෿฀-๿ሀ-᎟぀-ヿ一-鿿]/
    expect(chips.filter((c) => needFace.test(c.t ?? '') && /system-ui/.test(c.f)).map((c) => `${c.t}: ${c.f}`)).toEqual([])
    expect(chips.filter((c) => needFace.test(c.t ?? '') && !/Plex,\s*['"]?[A-Z]/.test(c.f)).map((c) => `${c.t}: ${c.f}`)).toEqual([])
    await page.locator('#langBtn').click()
    const list = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('#dlgL span[lang]')].map((s) => ({ t: s.textContent, w: getComputedStyle(s).fontWeight, f: getComputedStyle(s).fontFamily })))
    expect(list.length).toBeGreaterThan(100)
    expect([...new Set(list.map((c) => c.w))]).toEqual(['400'])
    expect(list.filter((c) => needFace.test(c.t ?? '') && /system-ui/.test(c.f)).map((c) => c.t)).toEqual([])
    await ctx.close()
  })
})
