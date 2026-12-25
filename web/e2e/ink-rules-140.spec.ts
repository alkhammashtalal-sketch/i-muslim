// CLAUDE.md §8's rules on every screen «حبر» draws (item ink-foundation-140, after the ramadan-148 merge), in Chrome at
// the iPhone 17 Pro Max's and the SE's sizes, in Arabic and English, by day and by night (ليس محاكي). Each rule is
// measured in «حبر» and in «مزخرف» on the same screen: a finding in «حبر» alone is the style's and fails the run; one in
// both styles is the screen's own, older than «حبر», and is listed (INK_RULES_OUT) for the screens' own work.
//   centre   a framed control's text centred by its ink (Talal 3 Dec 09:43): within 1.5 px or 4 % (e2e/helpers/ink.ts),
//            by day (the night moves no box);
//   card     no card in a card (16 Dec §7.2): a painted box with a radius (a border, a shadow, or its own ground) at
//            least 48 high and half its parent card's width, inside another;
//   glue     no two controls less than 8 pt apart (16 Dec §7.3), each by what it paints;
//   spacing  no letter-spacing on Arabic (16 Dec §7.6);
//   latin    no Latin inside an Arabic line of the interface (§8), a link's own address and an element marked
//            dir="ltr" or another language apart.
// The home is not here: it is the same in both styles (ink-foundation-140.spec.ts 1b).
//   cd web && VITE_THEME_INK=on npx vite build --mode native --outDir <on> && npx vite preview --mode native --outDir <on> --port <p>
//   BASE_URL=http://localhost:<p> [INK_RULES_OUT=<dir>] npx playwright test e2e/ink-rules-140.spec.ts --project=mobile
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { inkCentred } from './helpers/ink'

test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'phone widths: the mobile project'))
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
test.setTimeout(1_800_000)

const OUT = process.env.INK_RULES_OUT ?? ''
/** INK_RULES_ONLY=times,month: these screens alone (while one of them is drawn). */
const ONLY = (process.env.INK_RULES_ONLY ?? '').split(',').filter(Boolean)
const DEVICES = [
  { key: 'iphone-17-pro-max', w: 440, h: 956, safe: 62, bottom: 34 },
  { key: 'iphone-se', w: 375, h: 667, safe: 20, bottom: 0 },
]
const TIMES = { day: '2026-12-14T11:00:00+03:00', night: '2026-12-14T22:00:00+03:00' } as const
const PLACE = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }
const SCREENS: [string, string][] = [
  ['settings', '/books'],
  ['library', '/books'],
  ['quran', '/quran'],
  ['sura', '/quran/36'],
  ['times', '/today/times'],
  ['month', '/today/month'],
  ['qibla', '/today/qibla'],
  ['adhkar', '/today/adhkar'],
  ['situation', '/mawaqif/travel'],
  ['sources', '/sources'],
  ['about', '/#about'],
  ['selftest', '/today/selftest'],
  ['step', '/start/salah'],
  ['verify', '/verify'],
]

let seeds = 0
async function open(page: Page, d: (typeof DEVICES)[number], lang: string, at: keyof typeof TIMES, route: string, style: 'ink' | 'ornate') {
  await page.setViewportSize({ width: d.w, height: d.h })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: d.safe, bottom: d.bottom, left: 0, right: 0 } } as never)
  await page.clock.setFixedTime(new Date(TIMES[at]))
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route(/^https?:\/\/[^/]+\/api\//, (r) => r.abort())
  const store: Record<string, string> = {
    'muslim.welcome.v1': '1',
    'imuslim.settings.v1': JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false }),
    'muslim.place.v1': JSON.stringify(PLACE),
    'muslim.style.v1': JSON.stringify({ style, appearance: 'auto' }),
  }
  const n = ++seeds
  await page.addInitScript(
    ([s, n]) => {
      if (Number(sessionStorage.getItem('ink-seeded') ?? 0) >= n) return
      sessionStorage.setItem('ink-seeded', String(n))
      localStorage.clear()
      for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v)
    },
    [store, n] as const,
  )
  await page.goto('about:blank')
  await page.goto(route)
  await page.waitForLoadState('networkidle').catch(() => undefined)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(700)
}
const openSettings = async (page: Page) => {
  await page.locator('[data-testid=mihrab-settings], header .v2-actions button[aria-haspopup="dialog"]').filter({ visible: true }).last().click()
  await page.locator('dialog[open]').first().waitFor()
  await page.waitForTimeout(500)
}

/** The geometric rules (card, glue, spacing, latin) over the whole page, or the open sheet. */
const measure = (page: Page, lang: string) =>
  page.evaluate((lang) => {
    const out: string[] = []
    const dlg = document.querySelector('dialog[open]')
    const scope: Element = dlg ?? document.body
    const AR = /[؀-ۿ]/
    const seen = (e: Element) => {
      const r = e.getBoundingClientRect()
      const s = getComputedStyle(e)
      return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !e.closest('[inert], [aria-hidden="true"], .sr-only')
    }
    const name = (e: Element) => {
      const c = typeof e.className === 'string' && e.className ? `.${e.className.trim().split(/\s+/).slice(0, 2).join('.')}` : ''
      return `${e.tagName.toLowerCase()}${c} «${(e.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 24)}»`
    }
    const clear = (c: string) => c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c)
    // a painted box: a ground of its own, a border on three sides or more, or a shadow (inset hairlines count)
    const painted = (e: Element) => {
      const s = getComputedStyle(e)
      const sides = ['Top', 'Right', 'Bottom', 'Left'].filter((k) => parseFloat(s.getPropertyValue(`border-${k.toLowerCase()}-width`)) > 0 && !clear(s.getPropertyValue(`border-${k.toLowerCase()}-color`))).length
      return !clear(s.backgroundColor) || s.backgroundImage !== 'none' || sides >= 3 || (s.boxShadow !== 'none' && !/^rgba\([^)]*,\s*0\)/.test(s.boxShadow))
    }
    const rounded = (e: Element) => parseFloat(getComputedStyle(e).borderTopLeftRadius) > 0 || parseFloat(getComputedStyle(e).borderTopRightRadius) > 0
    const control = 'a, button, input, select, textarea, summary, label, [role="button"], [role="switch"], [role="radio"], [role="tab"]'
    const DECOR = '.v2-nav, .ink-light, .sheet-backdrop, [data-decor], [data-full-bleed], canvas, svg'
    // card in card
    const card = (e: Element) => !e.matches(control) && !e.closest(DECOR) && seen(e) && rounded(e) && painted(e) && e.getBoundingClientRect().height >= 48
    const cards = [...scope.querySelectorAll('*')].filter(card)
    for (const c of cards) {
      for (let p = c.parentElement; p && p !== scope.parentElement; p = p.parentElement) {
        if (p === dlg) break
        if (cards.includes(p) && c.getBoundingClientRect().width >= p.getBoundingClientRect().width / 2) {
          out.push(`card: ${name(c)} inside ${name(p)}`)
          break
        }
      }
    }
    // glue: what each control paints
    const box = (e: Element) => {
      if (painted(e)) return e.getBoundingClientRect()
      const rs: DOMRect[] = []
      const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT)
      for (let t = w.nextNode(); t; t = w.nextNode()) if (t.textContent?.trim()) {
        const r = document.createRange()
        r.selectNodeContents(t)
        rs.push(...r.getClientRects())
      }
      for (const g of e.querySelectorAll('svg, img')) rs.push(g.getBoundingClientRect())
      const v = rs.filter((r) => r.width > 0 && r.height > 0)
      if (!v.length) return null
      const x = Math.min(...v.map((r) => r.left))
      const y = Math.min(...v.map((r) => r.top))
      return new DOMRect(x, y, Math.max(...v.map((r) => r.right)) - x, Math.max(...v.map((r) => r.bottom)) - y)
    }
    // what the page's own scroller shows of it: a button half gone under the page's foot paints nothing there
    const cut = (e: Element, r: DOMRect | null) => {
      const port = r && e.closest('.ik-scroll')?.getBoundingClientRect()
      if (!r || !port) return r
      const [y, end] = [Math.max(r.top, port.top), Math.min(r.bottom, port.bottom)]
      return end > y ? new DOMRect(r.left, y, r.width, end - y) : null
    }
    const ctl = [...scope.querySelectorAll('a[href], button, [role="button"], [role="switch"], [role="radio"], [role="tab"], summary')]
      .filter((e) => seen(e) && !e.closest('.v2-nav'))
      .filter((e, _, all) => !all.some((o) => o !== e && o.contains(e)))
      .map((e) => ({ e, r: cut(e, box(e)) }))
      .filter((x): x is { e: Element; r: DOMRect } => !!x.r)
    for (let i = 0; i < ctl.length; i++)
      for (let j = i + 1; j < ctl.length; j++) {
        const a = ctl[i].r
        const b = ctl[j].r
        const vy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
        const vx = Math.min(a.right, b.right) - Math.max(a.left, b.left)
        let gap: number | null = null
        if (vy > 0 && vx <= 0) gap = Math.max(a.left, b.left) - Math.min(a.right, b.right)
        else if (vx > 0 && vy <= 0) gap = Math.max(a.top, b.top) - Math.min(a.bottom, b.bottom)
        if (gap !== null && gap < 8 - 0.5) out.push(`glue: ${name(ctl[i].e)} and ${name(ctl[j].e)} ${gap.toFixed(1)} px apart`)
      }
    // letter-spacing on Arabic, and Latin inside an Arabic line
    const w = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT)
    const spaced = new Set<Element>()
    for (let t = w.nextNode(); t; t = w.nextNode()) {
      const p = t.parentElement
      const s = t.textContent ?? ''
      if (!p || !seen(p) || !s.trim()) continue
      if (AR.test(s)) {
        const ls = getComputedStyle(p).letterSpacing
        if (ls !== 'normal' && parseFloat(ls) !== 0 && !spaced.has(p)) {
          spaced.add(p)
          out.push(`spacing: ${name(p)} letter-spacing ${ls}`)
        }
      }
      if (lang === 'ar' && AR.test(s) && /[A-Za-z]{2,}/.test(s) && !p.closest('[dir="ltr"], [lang]:not([lang="ar"])') && !/^(https?:|www\.|[a-z0-9.-]+\.[a-z]{2,})/i.test(s.trim()))
        out.push(`latin: ${name(p)} «${s.trim().slice(0, 40)}»`)
    }
    return out
  }, lang)

const centre = async (page: Page) => {
  const frames = page.locator('dialog[open], body').last().locator('button, a[href], [role="button"], [role="switch"], [role="radio"], [role="tab"], .dt-chip, [class*="badge"]')
  // the framed ones on the first screen: a ground, a border or a shadow, not the bottom bar
  const keep = await frames.evaluateAll((all) =>
    all.map((e, i) => {
      const s = getComputedStyle(e)
      const r = e.getBoundingClientRect()
      const clear = (c: string) => c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c)
      const framed = !clear(s.backgroundColor) || parseFloat(s.borderTopWidth) > 0 || (s.boxShadow !== 'none' && !/^rgba\([^)]*,\s*0\)/.test(s.boxShadow))
      return framed && !e.closest('.v2-nav') && r.height >= 20 && r.height <= 72 && r.top >= 0 && r.bottom <= innerHeight && !!e.textContent?.trim() ? i : -1
    }),
  )
  const idx = keep.filter((i) => i >= 0).slice(0, 24)
  const out: string[] = []
  for (const i of idx) {
    const r = await inkCentred(page, frames.nth(i))
    out.push(...r.bad.map((b) => `centre: ${b}`))
  }
  return out
}

test('§8 on every screen «حبر» draws: a finding in «حبر» alone fails; one in both styles is the screen\'s own', async ({ page }) => {
  const own: string[] = []
  const older: string[] = []
  const rows: string[] = []
  for (const d of DEVICES)
    for (const lang of ['ar', 'en'] as const)
      for (const [key, route] of SCREENS.filter(([k]) => !ONLY.length || ONLY.includes(k)))
        for (const at of ['day', 'night'] as const) {
          const found: Record<string, Set<string>> = {}
          for (const style of ['ornate', 'ink'] as const) {
            await open(page, d, lang, at, route, style)
            if (key === 'settings') await openSettings(page)
            expect(await page.evaluate(() => document.documentElement.dataset.style), `${key} ${style}`).toBe(style)
            const f = await measure(page, lang)
            if (at === 'day') f.push(...(await centre(page)))
            found[style] = new Set(f)
          }
          const name = `${d.key}-${lang}-${key}-${at}`
          // a finding is the same in both styles when its words are (the colours and grounds may differ)
          const plain = (s: string) => s.replace(/-?\d+(\.\d+)?/g, '#')
          const was = new Set([...found.ornate].map(plain))
          for (const f of found.ink) (was.has(plain(f)) ? older : own).push(`${name}: ${f}`)
          rows.push(`${name}: ${found.ink.size} in «حبر», ${found.ornate.size} in «مزخرف»`)
        }
  if (OUT) {
    fs.mkdirSync(OUT, { recursive: true })
    fs.writeFileSync(path.join(OUT, 'ink-rules.txt'), [`«حبر» alone (${own.length}):`, ...own, '', `both styles, the screen's own (${older.length}):`, ...older, '', ...rows, ''].join('\n'))
  }
  expect(own).toEqual([])
})
