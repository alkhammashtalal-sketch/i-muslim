import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page, type Route } from '@playwright/test'
import { HOME_LOOKS } from '../src/v2/home/sky/look'
import { fromData } from './names-stub'
import { HAVE_ROWS, hadithPair, passageOut } from './helpers/worker-data'

// Talal's phone review of 16 December (relay/w1/topics/talal-1216-review.md), §7 «حتى لا يتكرر», two of its checks,
// on every look of «مظهر يومك» (HOME_LOOKS: a look added or removed is checked or dropped with it), by day and at night.
// Playwright in Chrome with the phone's status area emulated (CDP Emulation.setSafeAreaInsetsOverride), not the
// simulator.
//   rule 4  «أعلى الشاشة»: the status area (the safe area's top inset, and 8 pt under it, where a strip or a veil ends)
//           has no hard edge and no jump of grain, at rest and after the page has moved 300 and 800 px, at 390 × 844,
//           320 × 568 and 440 × 956. Measured on the screen's two side margins (8 pt each, where no text or button of
//           the header stands), in 1 pt bands: an edge is a step of colour between the 3 pt above a row and the 3 pt
//           under it that is sharp against the change inside them, or a flat side meeting a textured one (W,
//           STEP_RATIO, grainJump). Moving, the page's own texts and cards are set aside first, so what is measured is
//           the ground the area shows. On the section looks also: no veil or cap drawn over the area, at rest no mask,
//           and once the page moves, the scroll's top faded by its mask (talal-1216 §2: «يتلاشى بقناع ناعم»). On the
//           build before the change it fails on mihrab, codex1, codex2 and codex3 at rest (the strip, 19 pt) and on
//           every section look moving (add263's veil, no mask).
//   rule 2  «لا كرت داخل كرت»: in each section of the home, at most one frame layer: no framed box (a border, a ring of
//           box-shadow, a framing ::before/::after, or its own ground with round corners) holding another framed box
//           that fills most of it and shows its own edge inside it. The Name of the day is checked folded and open.
//           Named ornaments are allowed (ORNAMENTS); what other sections still do is listed (KNOWN) with the item that
//           owns it, and a listed finding that no longer occurs fails too, so the list stays true.
// SHOTS=<dir> keeps each state's top (rule 4) and each look's Name (rule 2).
//   cd web && npm run build:native && npx vite preview --mode native --port <port>
//   BASE_URL=http://localhost:<port> npx playwright test e2e/home-top-talal1216.spec.ts --project=mobile
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.skip(({ isMobile }) => !isMobile, 'one project: the sizes are set here')
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh' })
test.describe.configure({ mode: 'parallel' })

const SHOTS = process.env.SHOTS ?? ''
/** The three sizes of §7, each with its phone's status area (insets measured in the simulator, overlap263/insets.md). */
const SIZES = [
  { name: '390', w: 390, h: 844, top: 47, dpr: 3 },
  { name: '320', w: 320, h: 568, top: 20, dpr: 2 },
  { name: '440', w: 440, h: 956, top: 62, dpr: 3 },
] as const
const TIMES = { day: '2026-11-25T10:00:00+03:00', night: '2026-11-25T22:00:00+03:00' } as const
const MOVES = [0, 300, 800]
const ALL_CARDS = ['wird', 'shortcuts', 'name', 'qudsi', 'ayah', 'hadith', 'salaf', 'mawaqif', 'ramadan', 'shareAjr', 'nextPrayer', 'prayerLesson', 'wuduLesson', 'fasting', 'qibla', 'weather']
/** An edge between the 3 pt above a row and the 3 pt under it (W), on the side margins:
 *  - a step: their mean colours apart by more than 2.5 (0–255, the largest channel) and by more than STEP_RATIO times
 *    the largest step between neighbouring 1 pt bands inside them (+0.5), so a sky's gradient, a cloud or the
 *    lattice's gold lines (which change inside the bands too) are no edge, and a flat band meeting another is; measured
 *    on every look before the change: codex1's strip 11.4, codex2's 4.6; after it, the worst 2.0;
 *  - or a change of grain: one side flat in each of its bands and the other textured in each of its bands (its least
 *    grain over 0.6 and over 4 times the flat side's most): a strip's flat colour meeting the lapis (mihrab, codex3),
 *    never a few stars or a cloud's edge, which leave some bands of their side flat. */
const W = 3
const STEP_RATIO = 3.5
const grainJump = (up: number[], dn: number[]) => {
  const flat = (xs: number[]) => Math.max(...xs)
  const rough = (xs: number[]) => Math.min(...xs)
  return (rough(dn) > 0.6 && rough(dn) > 4 * flat(up)) || (rough(up) > 0.6 && rough(up) > 4 * flat(dn))
}

const H = { 'access-control-allow-origin': '*', 'content-type': 'application/json' }
/** The texts the cards read, from this branch's rows (data/processed) and data/names-daily.json; nothing leaves. */
async function data(page: Page) {
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route(/\/api\//, (r: Route) => {
    const u = new URL(r.request().url())
    const json = (status: number, body: unknown) => r.fulfill({ status, headers: H, body: JSON.stringify(body) })
    if (u.pathname.startsWith('/api/names/')) {
      const x = fromData(u)
      return json(x.status, x.body)
    }
    const p = u.pathname.match(/^\/api\/passage\/([^/?]+)$/)
    if (p && HAVE_ROWS) {
      const b = passageOut(decodeURIComponent(p[1]), { katheer: (u.searchParams.get('with') ?? '').split(',').includes('katheer') })
      return b ? json(200, b) : json(404, { error: 'not_found' })
    }
    const h = u.pathname.match(/^\/api\/hadith\/([^/?]+)$/)
    if (h && HAVE_ROWS) {
      const b = hadithPair(h[1], u.searchParams.get('lang') ?? 'ar')
      return b ? json(200, b) : json(404, { error: 'not_found' })
    }
    return json(503, { error: 'offline' })
  })
}

async function open(page: Page, look: string, time: keyof typeof TIMES, top: number) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top, bottom: top > 20 ? 34 : 0, left: 0, right: 0 } } as never)
  await page.clock.install({ time: new Date(TIMES[time]) })
  await data(page)
  await page.addInitScript(
    ([look, cards]) => {
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }))
      localStorage.setItem('muslim.sources.v1', JSON.stringify({ tipSeen: true }))
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: 'ar', content: 'ar', fontSize: 'md', simple: false, look }))
      localStorage.setItem('muslim.home.cards.v1', JSON.stringify({ cards: (cards as string[]).map((id) => ({ id, on: true, size: 'compact' })), tilesOff: [], v: 3 }))
    },
    [look, ALL_CARDS] as const,
  )
  await page.goto('/?lang=ar')
  await page.locator('#q').first().waitFor({ state: 'attached', timeout: 20000 })
  await page.clock.runFor(3000)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(600)
}

const scrollTo = (page: Page, y: number) =>
  page.evaluate((y) => {
    const s = document.querySelector<HTMLElement>('main.scroll')
    if (s) s.scrollTop = y
    else window.scrollTo(0, y)
  }, y)

/** Each 1 pt band of the status area on the two side margins: its mean colour and its grain. */
async function bands(page: Page, png: Buffer, dpr: number, margin: number) {
  return page.evaluate(
    async ([src, dpr, margin]) => {
      const im = await new Promise<HTMLImageElement>((ok, ko) => Object.assign(new Image(), { onload() { ok(this as HTMLImageElement) }, onerror: ko, src }))
      const c = Object.assign(document.createElement('canvas'), { width: im.naturalWidth, height: im.naturalHeight })
      const g = c.getContext('2d', { colorSpace: 'srgb' })!
      g.drawImage(im, 0, 0)
      const W = c.width
      const d = g.getImageData(0, 0, W, c.height).data
      const m = Math.round(margin * dpr)
      const xs = [...Array(m).keys(), ...Array.from({ length: m }, (_, i) => W - m + i)]
      const out: { y: number; rgb: number[]; grain: number }[] = []
      const k = Math.round(dpr)
      for (let y0 = 0; y0 + k <= c.height; y0 += k) {
        const s = [0, 0, 0]
        let gr = 0
        let n = 0
        let gn = 0
        for (let y = y0; y < y0 + k; y++)
          for (const x of xs) {
            const i = (y * W + x) * 4
            s[0] += d[i]
            s[1] += d[i + 1]
            s[2] += d[i + 2]
            n++
            if (x > 0 && xs.includes(x - 1)) {
              gr += (Math.abs(d[i] - d[i - 4]) + Math.abs(d[i + 1] - d[i - 3]) + Math.abs(d[i + 2] - d[i - 2])) / 3
              gn++
            }
          }
        out.push({ y: y0 / dpr, rgb: s.map((v) => v / n), grain: gr / Math.max(1, gn) })
      }
      return out
    },
    [`data:image/png;base64,${png.toString('base64')}`, dpr, margin] as const,
  )
}

for (const sz of SIZES)
  for (const time of Object.keys(TIMES) as (keyof typeof TIMES)[])
    test(`rule 4: the status area of every look, ${sz.name}, ${time}`, async ({ browser }) => {
      test.setTimeout(60_000 + HOME_LOOKS.length * 40_000)
      const bad: string[] = []
      for (const look of HOME_LOOKS) {
        const ctx = await browser.newContext({ viewport: { width: sz.w, height: sz.h }, deviceScaleFactor: sz.dpr, isMobile: true, hasTouch: true, locale: 'ar' })
        const page = await ctx.newPage()
        await open(page, look, time, sz.top)
        const section = await page.locator('[data-testid=mihrab-home]').count()
        for (const y of MOVES) {
          await scrollTo(page, y)
          await page.clock.runFor(400)
          await page.waitForTimeout(250)
          const at = `${look} @${y}`
          if (section) {
            // nothing drawn over the area from outside the scroll but the page's own ground under it
            const over = await page.evaluate((top) => {
              const out: string[] = []
              for (const e of document.querySelectorAll<HTMLElement>('body *')) {
                if (e.closest('main, .mh-ground, nav, [role=dialog]')) continue
                const st = getComputedStyle(e)
                if (!['fixed', 'absolute', 'sticky'].includes(st.position) || st.display === 'none' || st.visibility === 'hidden') continue
                const r = e.getBoundingClientRect()
                if (r.height < 1 || r.top > 1 || r.bottom < top / 2) continue
                const painted = st.backgroundImage !== 'none' || !/rgba\(.*,\s*0\)$|transparent/.test(st.backgroundColor)
                if (painted && parseFloat(st.opacity) > 0.05) out.push(`${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]}`)
              }
              // inside the scroll: a veil fixed at the top (add263's) is gone
              for (const e of document.querySelectorAll<HTMLElement>('main [data-cover]')) if (getComputedStyle(e).display !== 'none') out.push(`[data-cover] ${e.className}`)
              return out
            }, sz.top)
            if (over.length) bad.push(`${at}: drawn over the status area: ${over.join(', ')}`)
            const mask = await page.evaluate(() => {
              const s = document.querySelector<HTMLElement>('main.scroll')
              if (!s) return 'none'
              const st = getComputedStyle(s)
              return (st.maskImage || (st as unknown as { webkitMaskImage: string }).webkitMaskImage || 'none') as string
            })
            if (y > 0 && !/gradient/.test(mask)) bad.push(`${at}: the page moved but its top is not faded (mask ${mask})`)
            if (y === 0 && mask !== 'none') bad.push(`${at}: at rest the scroll is masked (${mask})`)
          }
          // what is measured is the area and 8 pt under it (where a veil or a strip ends). Moving, the page's own texts,
          // cards and ornaments are set aside (they fade under the clock by design), so what is left is the page's
          // ground (data-ground: its paper, its sky, the hero's lapis), the copy of it under the scroll, and whatever
          // else is drawn there (a veil, a cap); through the CSSOM (the app's CSP refuses a <style> written into the page)
          if (y > 0) {
            if (section && !(await page.locator('main [data-ground]').count())) bad.push(`${at}: the page's ground is not marked (data-ground)`)
            await page.evaluate(() => {
              const sh = new CSSStyleSheet()
              sh.replaceSync('main.scroll *:not([data-ground], [data-ground] *, :has([data-ground])) { visibility: hidden !important }')
              document.adoptedStyleSheets = [...document.adoptedStyleSheets, sh]
            })
          }
          const shot = await page.screenshot({ clip: { x: 0, y: 0, width: sz.w, height: sz.top + 8 }, animations: 'disabled', caret: 'hide' })
          if (y > 0) await page.evaluate(() => (document.adoptedStyleSheets = document.adoptedStyleSheets.slice(0, -1)))
          if (SHOTS) {
            fs.mkdirSync(SHOTS, { recursive: true })
            fs.writeFileSync(path.join(SHOTS, `top-${sz.name}-${time}-${look}-${y}.png`), shot)
          }
          const b = await bands(page, shot, sz.dpr, 8)
          const most = (a: number[], b: number[]) => Math.max(...[0, 1, 2].map((c) => Math.abs(a[c] - b[c])))
          const mean = (xs: typeof b) => [0, 1, 2].map((c) => xs.reduce((t, x) => t + x.rgb[c], 0) / xs.length)
          let worst = { ratio: 0, step: 0, y: 0 }
          for (let k = W; k + W <= b.length; k++) {
            const up = b.slice(k - W, k)
            const dn = b.slice(k, k + W)
            const step = most(mean(up), mean(dn))
            const inside = Math.max(...[up, dn].flatMap((xs) => xs.slice(1).map((x, i) => most(x.rgb, xs[i].rgb))))
            const ratio = step / (inside + 0.5)
            if (ratio > worst.ratio) worst = { ratio, step, y: b[k].y }
            if (step > 2.5 && ratio > STEP_RATIO) bad.push(`${at}: an edge at ${b[k].y} pt (a step of ${step.toFixed(1)}, ${ratio.toFixed(1)} times the change inside)`)
            const ga = up.map((x) => x.grain)
            const gb = dn.map((x) => x.grain)
            if (grainJump(ga, gb)) bad.push(`${at}: the grain jumps at ${b[k].y} pt (${ga.map((g) => g.toFixed(2)).join(' ')} → ${gb.map((g) => g.toFixed(2)).join(' ')})`)
          }
          test.info().annotations.push({ type: 'step', description: `${at}: sharpest change at ${worst.y} pt, ${worst.step.toFixed(1)} (${worst.ratio.toFixed(1)} times the change inside)` })
        }
        await ctx.close()
      }
      expect(bad, bad.join('\n')).toEqual([])
    })

/** Ornaments drawn as frames on purpose, named (not a card): a button or a pill, the tiles' glow, the prayer table's
 *  ruled cells (the table's own rules inside its frame), the qibla's medal, the shamsa. */
const ORNAMENTS = ['button', '.wc-pill', '.mh-btn', '.wc-fold', '.wc-shamsa', '.nc-btn', '.yd-add', '.sc-arrange', '.tile-glow', '.mh-cells']
/** What other sections still draw (§7 rule 2 over the whole home), each with what owns it; a finding listed here that
 *  no longer occurs fails the run, so the list is taken off as each is mended. */
const OUTSIDE_5 = 'talal-1216 §7 rule 2, outside §5 (the Name): the sky looks\' «الصلاة القادمة», the glass card with its label holding the paper card (the board\'s «glass with the paper inside»); for the coordinator'
const KNOWN: Record<string, string> = {
  'sky1 section[mihrab-card-nextPrayer].g1-glass.g1-card > a[yd-nextPrayer].wc.wc-prayer': OUTSIDE_5,
  'sky2 div.g2-glass.g2-card > a[yd-nextPrayer].wc.wc-prayer': OUTSIDE_5,
  'sky3 div.g2-glass.g2-card > a[yd-nextPrayer].wc.wc-prayer': OUTSIDE_5,
}

type Pair = { look: string; state: string; outer: string; inner: string; name: boolean }
async function cardInCard(page: Page, look: string, state: string): Promise<Pair[]> {
  const found = await page.evaluate((orn) => {
    const clear = (c: string) => c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c)
    const line = (st: CSSStyleDeclaration, s: string) => st.getPropertyValue(`border-${s}-style`) !== 'none' && parseFloat(st.getPropertyValue(`border-${s}-width`)) >= 0.5 && !clear(st.getPropertyValue(`border-${s}-color`))
    const ring = (st: CSSStyleDeclaration) => ['top', 'right', 'bottom', 'left'].filter((s) => line(st, s)).length >= 3 || (st.boxShadow !== 'none' && /inset/.test(st.boxShadow))
    const framed = (e: Element) => {
      const st = getComputedStyle(e)
      if (st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity) < 0.05) return false
      if (ring(st) || (st.boxShadow !== 'none' && !/^none$/.test(st.boxShadow))) return true
      for (const p of ['::before', '::after']) {
        const ps = getComputedStyle(e, p)
        if (ps.content !== 'none' && ps.display !== 'none' && ring(ps)) return true
      }
      return (st.backgroundImage !== 'none' || !clear(st.backgroundColor)) && parseFloat(st.borderTopLeftRadius) > 0
    }
    const name = (e: Element) => `${e.tagName.toLowerCase()}${e.getAttribute('data-testid') ? `[${e.getAttribute('data-testid')}]` : ''}.${String((e as HTMLElement).className?.baseVal ?? (e as HTMLElement).className).trim().split(/\s+/).slice(0, 2).join('.')}`
    const main = document.querySelector('main')
    if (!main) return []
    const all = [...main.querySelectorAll('*')].filter((e) => {
      if (e.closest(orn.join(','))) return false
      const r = e.getBoundingClientRect()
      return r.width >= 120 && r.height >= 60 && framed(e)
    })
    const out: { outer: string; inner: string; name: boolean }[] = []
    for (const o of all) {
      const R = o.getBoundingClientRect()
      for (const i of all) {
        if (i === o || !o.contains(i)) continue
        const r = i.getBoundingClientRect()
        if (r.width * r.height < 0.6 * R.width * R.height) continue
        const inset = Math.max(r.left - R.left, R.right - r.right, r.top - R.top, R.bottom - r.bottom)
        if (inset <= 2) continue
        out.push({ outer: name(o), inner: name(i), name: !!o.closest('[data-testid=mihrab-name], .mh-dome, [data-card=name]') })
      }
    }
    return out
  }, ORNAMENTS)
  return found.map((f) => ({ look, state, ...f }))
}

for (const time of Object.keys(TIMES) as (keyof typeof TIMES)[])
  test(`rule 2: no card in a card, every look, ${time} (the Name folded and open)`, async ({ browser }) => {
    test.setTimeout(60_000 + HOME_LOOKS.length * 40_000)
    const found: Pair[] = []
    for (const look of HOME_LOOKS) {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ar' })
      const page = await ctx.newPage()
      await open(page, look, time, 47)
      // the sections below the first screen are drawn as they come near: down the page until the Name is there
      const card = page.locator('.yd-frame[data-card=name]:has(> *):visible').first()
      for (let i = 0; i < 16 && !(await card.count()); i++) {
        await page.evaluate(() => document.querySelector('main.scroll')?.scrollBy(0, 500))
        await page.clock.runFor(500)
        await page.waitForTimeout(150)
      }
      await expect(card, `${look}: the Name of the day drawn`).toBeAttached({ timeout: 15000 })
      // the section that holds it: the look's frame (Framed), the dome, or the card itself (its frame is display: contents)
      const framed = page.locator(':is([data-testid=mihrab-name], .mh-dome):has(.yd-frame[data-card=name] > *):visible').first()
      const nameSec = (await framed.count()) ? framed : card.locator('> *').first()
      await nameSec.scrollIntoViewIfNeeded()
      found.push(...(await cardInCard(page, look, 'folded')))
      if (SHOTS) {
        await nameSec.screenshot({ path: path.join(SHOTS, `name-${time}-${look}-folded.png`) })
      }
      const fold = nameSec.locator('button[aria-expanded="false"]').first()
      if (await fold.count()) {
        await fold.click()
        await page.clock.runFor(800)
        await page.waitForTimeout(300)
        found.push(...(await cardInCard(page, look, 'open')).filter((f) => f.name))
        if (SHOTS) await nameSec.screenshot({ path: path.join(SHOTS, `name-${time}-${look}-open.png`) })
      }
      await ctx.close()
    }
    const key = (f: Pair) => `${f.look} ${f.outer} > ${f.inner}`
    for (const f of found) test.info().annotations.push({ type: f.name ? 'name' : 'section', description: `${f.state} ${key(f)}` })
    const named = found.filter((f) => f.name)
    expect(named.map((f) => `${f.state} ${key(f)}`), 'the Name: one card in every look, folded and open').toEqual([])
    const other = [...new Set(found.filter((f) => !f.name).map(key))]
    expect(other.filter((k) => !(k in KNOWN)), 'a card in a card not listed in KNOWN').toEqual([])
    const live = Object.keys(KNOWN).filter((k) => (HOME_LOOKS as readonly string[]).includes(k.split(' ')[0]))
    expect(live.filter((k) => !other.includes(k)), 'listed in KNOWN but no longer found').toEqual([])
  })
