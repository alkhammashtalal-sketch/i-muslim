// «اسأل» in the premium design (relay/w1/topics/ask-premium.md B19, addenda 14 Dec 19:05 and 19:15; web/src/v2/polish/ask),
// on a build with VITE_POLISH_ASK=on, in Chrome at the iPhone 17 Pro Max's and the SE's sizes (Playwright, not the
// simulator: so named in the shots, «ليس محاكي»), by day (14:00) and by night (22:00), with /api/ask answered here:
//   1 the start screen (19:15): the rose between two lines, the title on one line, the sub, «أسئلة مقترحة», «أسئلتك
//     الأخيرة» with «امسحها» and its line, the box; no image, no frame over it; nothing under the clock;
//   2 an answer (level ب, the Kaaba's case as the Worker sends it): the bubble, «مسلم», the card in its frame, «احفظ» kept
//     exactly as received (the stored string is the reply's JSON), the search's two steps while it waits;
//   3 a referral (ج) and the apology: their cards as they are, no «احفظ», not kept;
//   4 offline: the paper line, the connection's card, «أعد السؤال تلقائيًا» (on), «إجاباتك المحفوظة» → «محفوظاتي» on
//     «الإجابات» → the saved answer opened with no connection, «إجابة محفوظة» on it; back online the question left
//     without a reply is asked again once;
//   5 «أسئلتك الأخيرة»: the questions asked, an answer opened from the list with no request, «امسحها»;
//   6 widths 320 and 390 in ar, en and ur: nothing wider than the screen; ink; text ≥ 13 px; targets ≥ 44;
//   7 Android's back button on an answer (native/android/back.ts, 24 Dec): the answer is cleared and the page under it
//     shows, the start screen on /ask and the home page on /, never the app closed from an answer.
// SHOTS=<dir> saves each scene; the ink measures go to <dir>/ink.txt.
//   cd web && VITE_POLISH_ASK=on npx vite build --mode native --outDir <on> && npx vite preview --mode native --outDir <on> --port 5429
//   BASE_URL=http://localhost:5429 SHOTS=<dir> npx playwright test e2e/ask-premium-140.spec.ts --project=mobile
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page, type Route } from '@playwright/test'
import kaaba from './fixtures/answer-kaaba.json' with { type: 'json' }
import { inkCentred, type Ink } from './helpers/ink'
import { pastWelcome } from './past-welcome'
import { ORNATE } from '../playwright.config'

test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'phone widths: the mobile project'))
test.use({ storageState: ORNATE, serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
test.setTimeout(300_000)

const SHOTS = process.env.SHOTS ?? ''
type Device = { key: string; w: number; h: number; safe: number; bottom: number }
const DEVICES: Device[] = [
  { key: 'iphone-17-pro-max', w: 440, h: 956, safe: 62, bottom: 34 },
  { key: 'iphone-se', w: 375, h: 667, safe: 20, bottom: 0 },
]
const TIMES = { day: '2026-12-14T14:00:00+03:00', night: '2026-12-14T22:00:00+03:00' } as const
const PLACE = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }

const Q = { ar: 'لماذا يعبد المسلمون الكعبة؟', en: 'Why do Muslims worship the Kaaba?', ur: 'مسلمان کعبہ کی عبادت کیوں کرتے ہیں؟' } as const
const QC = { ar: 'هل يجوز لي أن أجمع الصلاة في عملي؟', en: 'May I join my prayers at my work?', ur: 'کیا میں کام پر نمازیں جمع کر سکتا ہوں؟' } as const
const QX = { ar: 'ما لون السماء يوم القيامة بالتفصيل؟', en: 'What colour is the sky on the Last Day exactly?', ur: 'قیامت کے دن آسمان کا رنگ کیا ہوگا؟' } as const
const REFERRAL = { type: 'referral', level: 'C', message: 'هذا السؤال يحتاج فتوى من جهة مختصة', link: 'https://www.alifta.gov.sa' }
const ABSTAIN = { type: 'abstain', message: 'لم أجد نصًا في المصادر المعتمدة يطابق سؤالك، ولا أُنشئ نصوصًا من عندي.', link: 'https://www.alifta.gov.sa' }
const answerFor = (lang: string) => ({ ...kaaba, answer_lang: lang })

const INK: string[] = []
test.afterAll(() => {
  if (!SHOTS || !INK.length) return
  fs.mkdirSync(SHOTS, { recursive: true })
  fs.appendFileSync(path.join(SHOTS, 'ink.txt'), `${INK.join('\n')}\n`)
})

type Seed = { recent?: { q: string; raw?: string }[]; saved?: { q: string; raw: string }[] }
type Api = { asked: string[]; bodies: string[]; reply: (q: string) => unknown; hold?: Promise<void>; down?: boolean }
async function open(page: Page, d: Device, lang: string, at: keyof typeof TIMES, seed: Seed = {}, api?: Partial<Api>) {
  const A: Api = { asked: [], bodies: [], reply: (q) => (Object.values(QC).includes(q as never) ? REFERRAL : Object.values(QX).includes(q as never) ? ABSTAIN : answerFor(lang)), ...api }
  await page.setViewportSize({ width: d.w, height: d.h })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: d.safe, bottom: d.bottom, left: 0, right: 0 } } as never)
  await page.clock.setFixedTime(new Date(TIMES[at]))
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route('**/api/ask', async (r: Route) => {
    // no connection: the request fails at once, as on the phone (context.setOffline alone leaves it waiting here)
    if (A.down) return r.abort('internetdisconnected')
    const body = r.request().postData() ?? ''
    A.bodies.push(body)
    const q = (JSON.parse(body) as { q: string }).q
    A.asked.push(q)
    if (A.hold) await A.hold
    await r.fulfill({ json: A.reply(q) })
  })
  const now = Date.parse(TIMES[at])
  const store: Record<string, string> = {
    'muslim.welcome.v1': '1',
    'imuslim.settings.v1': JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false }),
    'muslim.place.v1': JSON.stringify(PLACE),
  }
  if (seed.recent) store['muslim.ask.recent.v1'] = JSON.stringify(seed.recent.map((x, i) => ({ id: `r${i}`, q: x.q, at: now - i * 30 * 3600_000, lang, ...(x.raw ? { raw: x.raw } : {}) })))
  if (seed.saved) store['muslim.ask.saved.v1'] = JSON.stringify(seed.saved.map((x, i) => ({ id: `s${i}`, q: x.q, at: now - i * 3600_000, lang, raw: x.raw })))
  await page.addInitScript((s) => {
    if (sessionStorage.getItem('ak-seeded')) return
    sessionStorage.setItem('ak-seeded', '1')
    for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v)
  }, store)
  await pastWelcome(page)
  await page.goto('/ask')
  await expect(page.getByTestId('ask-premium')).toBeVisible({ timeout: 90_000 })
  await expect(page.getByTestId('ask-premium')).toHaveAttribute('data-light', at === 'night' ? 'night' : /^(?!night)/)
  await settle(page)
  return A
}
async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(600)
}
async function ink(page: Page, name: string, sel: string, axes: 'y' | 'both') {
  if (!(await page.locator(sel).count())) return []
  const r = await inkCentred(page, page.locator(sel), axes)
  for (const x of r.all as Ink[])
    INK.push(`${name} ${sel} «${x.label}» above/under ${x.above.toFixed(2)}/${x.under.toFixed(2)} start/end ${x.start.toFixed(2)}/${x.end.toFixed(2)} h ${x.h}${x.off ? ' OFF' : ''}`)
  return r.bad
}
async function shot(page: Page, name: string) {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}-playwright.png`) })
}
async function toView(page: Page, sel: string) {
  await expect(page.locator(sel).first(), sel).toBeAttached({ timeout: 10_000 })
  await page.locator(sel).first().evaluate((x) => x.scrollIntoView({ block: 'center' }))
}

/** The header clear of the clock and the island. */
async function clearOfTop(page: Page, d: { safe: number }) {
  for (const sel of ['.ph-title', '[data-testid="ak-lang"]', '[data-testid="ak-settings"]']) {
    const b = await page.locator(sel).first().boundingBox()
    expect(b!.y, `${sel} under the status bar`).toBeGreaterThanOrEqual(d.safe)
  }
}
/** Every text at least 13 px; every target at least 44. */
async function sizes(page: Page) {
  const small = await page.locator('.ak').evaluate((root) => {
    const out: string[] = []
    for (const el of root.querySelectorAll<HTMLElement>('.pe-main *, .ph-bar *')) {
      // the ayah's number inside its end ornament (AyahMushaf's .mkp-n, the card's own, unchanged by this page)
      if (el.closest('svg') || el.closest('.sr-only') || el.closest('.mkp-n') || !el.getClientRects().length) continue
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())) continue
      const st = getComputedStyle(el)
      if (st.visibility === 'hidden') continue
      if (parseFloat(st.fontSize) < 12.99) out.push(`${el.className} ${st.fontSize} «${el.textContent!.trim().slice(0, 20)}»`)
    }
    return out
  })
  expect(small, 'text under 13 px').toEqual([])
  const tiny = await page
    .locator('.ak-pill, .ak-hbtn, .ak-sg, .ak-clr, .ak-rc, .ak-save, .ak-sw, .ak-svd, .ak .send, .ak .v2-act, .ak .how-found-link, .ak .cd-make, .ak .v2-chip, .ak .v2-ayat-seg [role="tab"]')
    .evaluateAll((els) => els.filter((e) => e.getClientRects().length).map((e) => [e.className, e.getBoundingClientRect()]).filter(([, r]) => (r as DOMRect).height < 43.5 || (r as DOMRect).width < 43.5).map(([c, r]) => `${c} ${(r as DOMRect).width}×${(r as DOMRect).height}`))
  expect(tiny, 'targets under 44').toEqual([])
}
/** Nothing wider than the screen. */
async function fits(page: Page) {
  const r = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth
    const wide: string[] = []
    for (const el of document.querySelectorAll<HTMLElement>('.ak .pe-main *')) {
      if (el.closest('svg') || el.closest('.sr-only') || !el.getClientRects().length) continue
      // a horizontal scroller's own children (the ayat's strip) may run past it
      if (el.parentElement && getComputedStyle(el.parentElement).overflowX !== 'visible' && el.parentElement !== document.body) continue
      const b = el.getBoundingClientRect()
      if (b.right > vw + 0.5 || b.left < -0.5) wide.push(`${el.className} ${b.left.toFixed(1)}–${b.right.toFixed(1)}`)
    }
    return wide.slice(0, 12)
  })
  expect(r, 'wider than the screen').toEqual([])
}
async function inkAll(page: Page, tag: string) {
  return [
    ...(await ink(page, tag, '.ak-pill', 'both')),
    ...(await ink(page, tag, '.ak-save', 'both')),
    ...(await ink(page, tag, '.ak-clr', 'both')),
    ...(await ink(page, tag, '.ak .v2-ayat-seg [role="tab"]', 'both')),
    ...(await ink(page, tag, '.ak .v2-chip', 'both')),
    ...(await ink(page, tag, '.ak .how-found-link', 'both')),
    ...(await ink(page, tag, '.ak-offbar', 'both')),
  ]
}
// the page's own field: ThumbFactory (the home's design thumbnails, v2/home/builder/Thumbs.tsx) portals a second textarea#q
const ask = async (page: Page, q: string) => {
  await page.locator('.ak textarea#q').fill(q)
  await page.locator('.ak .send').click()
}

for (const d of DEVICES)
  for (const lang of ['ar', 'en'] as const)
    for (const at of ['day', 'night'] as const) {
      const tag = `${d.key}-${lang}-${at}`

      test(`1 the start screen ${tag}: the rose, one line, the suggestions, the recent, the box`, async ({ page }) => {
        await open(page, d, lang, at, { recent: [{ q: Q[lang], raw: JSON.stringify(answerFor(lang)) }, { q: QC[lang] }, { q: QX[lang] }] })
        await clearOfTop(page, d)
        await expect(page.getByTestId('ak-start')).toBeVisible()
        // no image and no frame over the title (19:15)
        expect(await page.locator('.ak-hero img, .ak-hero .pe-frame').count()).toBe(0)
        // one line (Arabic in every width; another language down to 15 px, past which it wraps balanced)
        const lines = await page.locator('.ak-wt').evaluate((el) => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)))
        if (lang === 'ar') expect(lines, 'the title on one line').toBe(1)
        else expect(lines, 'the title on one or two lines').toBeLessThanOrEqual(2)
        await expect(page.locator('.ak-sg')).toHaveCount(4)
        await expect(page.getByTestId('ak-recent').locator('li')).toHaveCount(3)
        await expect(page.locator('.ak-priv')).toBeVisible()
        await shot(page, `start-${tag}-1-top`)
        await toView(page, '[data-testid="ak-composer"]')
        await settle(page)
        await shot(page, `start-${tag}-2-recent`)
        await sizes(page)
        await fits(page)
        expect(await inkAll(page, `start-${tag}`), 'ink off centre').toEqual([])
      })

      test(`2 an answer ${tag}: the bubble, «مسلم», the frame, «احفظ» exactly as received, the two steps`, async ({ page }) => {
        let release!: () => void
        const A = await open(page, d, lang, at, {}, { hold: new Promise<void>((r) => (release = r)) })
        await ask(page, Q[lang])
        await expect(page.getByTestId('ak-loading')).toBeVisible()
        // §11: the star stands still in the search (no endless turn), its one 45° step at the review in 160 ms
        const star = await page.locator('.ak-star').evaluate((e) => {
          const c = getComputedStyle(e)
          return { anim: c.animationName, iter: c.animationIterationCount, tr: c.transform, dur: c.transitionDuration }
        })
        expect(star).toEqual({ anim: 'none', iter: '1', tr: 'none', dur: '0.16s' })
        await settle(page)
        await shot(page, `answer-${tag}-0-loading`)
        release()
        await expect(page.locator('.ak .card.v2-answer')).toBeVisible({ timeout: 30_000 })
        await settle(page)
        await clearOfTop(page, d)
        await expect(page.locator('.ak-qb')).toContainText(Q[lang])
        await expect(page.locator('.ak-who')).toBeVisible()
        await shot(page, `answer-${tag}-1-top`)
        await toView(page, '.ak .v2-quote .quote-meta')
        await settle(page)
        await shot(page, `answer-${tag}-2-tafsir`)
        await toView(page, '.ak .v2-actions-row')
        await settle(page)
        const save = page.getByTestId('ak-save')
        await expect(save).toHaveAttribute('aria-pressed', 'false')
        await save.click()
        await expect(save).toHaveAttribute('aria-pressed', 'true')
        await shot(page, `answer-${tag}-3-actions`)
        const kept = JSON.parse((await page.evaluate(() => localStorage.getItem('muslim.ask.saved.v1')))!)
        expect(kept).toHaveLength(1)
        expect(kept[0].raw, 'kept exactly as received').toBe(JSON.stringify(answerFor(lang)))
        // the recent list beside it, never sent
        const recent = JSON.parse((await page.evaluate(() => localStorage.getItem('muslim.ask.recent.v1')))!)
        expect(recent[0].q).toBe(Q[lang])
        for (const b of A.bodies) expect(Object.keys(JSON.parse(b)).sort()).toEqual(['canWait', 'lang', 'q', 'simple', 'v'])
        await sizes(page)
        await fits(page)
        expect(await inkAll(page, `answer-${tag}`), 'ink off centre').toEqual([])
      })

      test(`3 the referral and the apology ${tag}: as they are, no «احفظ», not kept`, async ({ page }) => {
        await open(page, d, lang, at)
        await ask(page, QC[lang])
        await expect(page.locator('.ak-turn').first().locator('article.card')).toBeVisible({ timeout: 30_000 })
        await settle(page)
        await expect(page.getByTestId('ak-save')).toHaveCount(0)
        await shot(page, `referral-${tag}`)
        await ask(page, QX[lang])
        await expect(page.locator('.ak-turn').nth(1).locator('.card')).toBeVisible({ timeout: 30_000 })
        await settle(page)
        await expect(page.getByTestId('ak-save')).toHaveCount(0)
        await shot(page, `apology-${tag}`)
        expect(await page.evaluate(() => localStorage.getItem('muslim.ask.saved.v1'))).toBeNull()
        const recent = JSON.parse((await page.evaluate(() => localStorage.getItem('muslim.ask.recent.v1')))!)
        expect(recent.map((x: { q: string }) => x.q)).toEqual([QX[lang], QC[lang]])
        expect(recent.every((x: { raw?: string }) => x.raw === undefined), 'ج and the apology never kept').toBe(true)
        await sizes(page)
        await fits(page)
      })

      test(`4 offline ${tag}: the line, «أعد السؤال تلقائيًا», the saved answers opened, asked again once`, async ({ page, context }) => {
        const raw = JSON.stringify(answerFor(lang))
        const A = await open(page, d, lang, at, { saved: [{ q: Q[lang], raw }], recent: [{ q: Q[lang], raw }] }) // the recent list's frame loads its art before the connection goes
        // the pages' code loaded once while online, as the app on the phone carries it (here the service worker is
        // blocked, so a page first opened offline could not load its part): «محفوظاتي» and back, in the page
        const spa = (to: string) => page.evaluate((u) => (history.pushState({}, '', u), dispatchEvent(new PopStateEvent('popstate'))), to)
        await spa('/quran/saved')
        await expect(page.getByTestId('ak-saved-tab').or(page.getByRole('tab').first())).toBeVisible({ timeout: 30_000 })
        await spa('/ask')
        await expect(page.getByTestId('ak-start')).toBeVisible()
        A.down = true
        await context.setOffline(true)
        await expect(page.getByTestId('ak-offbar')).toBeVisible()
        await ask(page, QX[lang])
        await expect(page.getByTestId('ak-offline-extras')).toBeVisible({ timeout: 30_000 })
        await expect(page.getByTestId('ak-auto-retry')).toHaveAttribute('aria-checked', 'true')
        await settle(page)
        await clearOfTop(page, d)
        await shot(page, `offline-${tag}-1-card`)
        await sizes(page)
        expect(await inkAll(page, `offline-${tag}`), 'ink off centre').toEqual([])
        expect(A.asked).toEqual([])
        // back online: asked again once, by itself
        A.down = false
        await context.setOffline(false)
        await expect.poll(() => A.asked.length, { timeout: 30_000 }).toBe(1)
        await expect(page.getByTestId('ak-offline-extras')).toHaveCount(0)
        await page.evaluate(() => window.dispatchEvent(new Event('online')))
        await page.waitForTimeout(500)
        expect(A.asked, 'once').toEqual([QX[lang]])
        // offline again: «إجاباتك المحفوظة» → «محفوظاتي» on «الإجابات» → the answer, with no request
        A.down = true
        await context.setOffline(true)
        await page.getByTestId('ak-new').click()
        await ask(page, QX[lang])
        await page.getByTestId('ak-saved-link').click()
        await expect(page.getByTestId('ak-saved-tab')).toBeVisible()
        await settle(page)
        await shot(page, `offline-${tag}-2-saved-tab`)
        await page.getByTestId('ak-saved-open').first().click()
        await expect(page.locator('.ak .card.v2-answer')).toBeVisible({ timeout: 30_000 })
        await expect(page.locator('.ak .card.v2-answer')).toContainText(lang === 'ar' ? 'إجابة محفوظة' : 'Saved answer')
        await settle(page)
        await shot(page, `offline-${tag}-3-opened`)
        expect(A.asked).toEqual([QX[lang]])
        await context.setOffline(false)
      })
    }

test('5 «أسئلتك الأخيرة»: asked, opened from the list with no request, «امسحها»', async ({ page }) => {
  const d = DEVICES[0]
  const A = await open(page, d, 'ar', 'day')
  await page.locator('.ak-sg').first().click()
  await expect(page.locator('.ak .card').first()).toBeVisible({ timeout: 30_000 })
  await page.getByTestId('ak-new').click()
  await expect(page.getByTestId('ak-start')).toBeVisible()
  await expect(page.getByTestId('ak-recent').locator('li')).toHaveCount(1)
  const n = A.asked.length
  await page.locator('.ak-rc').first().click()
  await expect(page.locator('.ak .card.v2-answer')).toContainText('إجابة محفوظة')
  expect(A.asked.length, 'opened from the device').toBe(n)
  await page.getByTestId('ak-new').click()
  await page.getByTestId('ak-clear').click()
  await expect(page.getByTestId('ak-recent')).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('muslim.ask.recent.v1'))).toBeNull()
  // the settings' switch: off, nothing kept
  await page.getByTestId('ak-settings').click()
  await page.getByTestId('ak-set-keep').click()
  await page.keyboard.press('Escape')
  await ask(page, Q.ar)
  await expect(page.locator('.ak .card').first()).toBeVisible({ timeout: 30_000 })
  expect(await page.evaluate(() => localStorage.getItem('muslim.ask.recent.v1'))).toBeNull()
})

for (const w of [320, 390])
  for (const lang of ['ar', 'en', 'ur'] as const)
    test(`6 width ${w} ${lang}: the start and the answer fit; text ≥ 13; targets ≥ 44`, async ({ page }) => {
      const d = { key: `w${w}`, w, h: 800, safe: 47, bottom: 34 }
      await open(page, d, lang, 'day', { recent: [{ q: Q[lang], raw: JSON.stringify(answerFor(lang)) }] })
      await clearOfTop(page, d)
      await fits(page)
      await sizes(page)
      await shot(page, `width-${w}-${lang}-start`)
      await ask(page, Q[lang])
      await expect(page.locator('.ak .card.v2-answer')).toBeVisible({ timeout: 30_000 })
      await settle(page)
      await fits(page)
      await sizes(page)
      await shot(page, `width-${w}-${lang}-answer`)
    })

test('7 Android’s back button on an answer: the start screen on /ask, the home page on /', async ({ page }) => {
  await open(page, DEVICES[0], 'ar', 'day')
  // what back.ts does when the shell carries the mark (its own rules: worker/test/android-back-1210.test.ts)
  const back = () =>
    page.evaluate(() => {
      const answer = document.querySelector('.shell[data-answer]') !== null
      if (answer) window.dispatchEvent(new Event('muslim:answer-back'))
      return answer
    })
  const ask = async () => {
    await page.locator('textarea#q:visible').fill(Q.ar)
    await page.keyboard.press('Enter')
    await expect(page.locator('.ak-turn')).toHaveCount(1)
    await expect(page.locator('.shell')).toHaveAttribute('data-answer', 'true')
  }
  expect(await back(), 'the start screen carries no mark').toBe(false)
  await ask()
  expect(await back()).toBe(true)
  await expect(page.locator('.ak-turn')).toHaveCount(0)
  await expect(page.getByTestId('ask-premium')).toHaveClass(/is-start/)
  expect(await back(), 'the next press leaves the page').toBe(false)
  await page.goto('/')
  await expect(page.locator('textarea#q:visible')).toBeVisible({ timeout: 30_000 })
  await ask()
  expect(new URL(page.url()).pathname).toBe('/')
  expect(await back()).toBe(true)
  await expect(page.getByTestId('ask-premium')).toHaveCount(0)
  await expect(page.locator('main.is-home')).toBeVisible()
  expect(await back(), 'the home page: the app may go to the background').toBe(false)
})
