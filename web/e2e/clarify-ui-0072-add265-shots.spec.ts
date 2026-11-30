import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import salahAr from './fixtures/clarify-salah-ar.json' with { type: 'json' }
import prayerEn from './fixtures/clarify-prayer-en.json' with { type: 'json' }
import { noTip } from './helpers/no-tip'

// The unclear question's card for Talal's board (add-ons 0072-add262, 0072-add265), and one live smoke against next.
//   1. LIVE_NEXT=1: a few synthetic questions of eval/unclear.v1.jsonl asked through the app, /api/ask forwarded to
//      the next worker (read-only POSTs; no `canWait`, so the reply comes whole and nothing is polled); the replies
//      kept in $CLARIFY_SHOTS/live/ and counted. The card must draw what came, letter for letter.
//   2. CLARIFY_SHOTS=<dir>: before (today's abstain: the same reply without `clarify`) and after, 390×844 and 375×667,
//      ar and en, day and night (the phone in dark: the app keeps its day page, reply 0043-add7): the first frame, and the
//      whole card in a frame made as tall as the conversation.
//   LIVE_NEXT=1 CLARIFY_SHOTS=… BASE_URL=http://127.0.0.1:5241 npx playwright test e2e/clarify-ui-0072-add265-shots.spec.ts --project=mobile
const NEXT = 'https://i-muslim-next.alkhammashtalal.workers.dev'
const OUT = process.env.CLARIFY_SHOTS ?? ''
const LIVE = [
  { name: 'ar-haya', lang: 'ar', q: 'عطني شي عن الحيا' },
  { name: 'ar-jumua', lang: 'ar', q: 'صلاة الجمعة ركعات؟' },
  { name: 'en-zakat', lang: 'en', q: 'zakaat how much' },
  { name: 'en-wudu', lang: 'en', q: 'wudu breaks?' },
] as const

test.beforeEach(({ page }) => noTip(page))
test.use({ serviceWorkers: 'block' })
test.describe.configure({ mode: 'serial' })

async function ask(page: Page, lang: string, q: string) {
  await page.goto(`/?lang=${lang}`)
  await page.locator('#q').fill(q)
  await page.locator('button.send').click()
  const card = page.locator('.turn').last().locator('article.card')
  await expect(card).toBeVisible({ timeout: 60_000 })
  return card
}

test.describe('live smoke against next', () => {
  test.skip(!process.env.LIVE_NEXT || !OUT, 'LIVE_NEXT=1 and CLARIFY_SHOTS=<dir> to ask next')
  let calls = 0
  for (const x of LIVE) {
    test(`next: «${x.q}» (${x.lang}) draws what came`, async ({ page }) => {
      let reply: Record<string, unknown> | null = null
      await page.route('**/api/ask', async (r) => {
        const body = JSON.parse(r.request().postData() ?? '{}') as Record<string, unknown>
        delete body.canWait
        calls++
        const res = await r.fetch({ url: `${NEXT}/api/ask`, method: 'POST', headers: { 'content-type': 'application/json' }, postData: JSON.stringify(body) })
        reply = (await res.json()) as Record<string, unknown>
        await r.fulfill({ status: res.status(), json: reply })
      })
      const card = await ask(page, x.lang, x.q)
      expect(reply).not.toBeNull()
      const rep = reply as unknown as { type: string; clarify?: { choices: { text: string }[]; near?: { text: string }[] } }
      fs.mkdirSync(path.join(OUT, 'live'), { recursive: true })
      fs.writeFileSync(path.join(OUT, 'live', `${x.name}.json`), JSON.stringify(rep, null, 1))
      if (rep.type === 'abstain' && rep.clarify) {
        const clr = card.getByTestId('clarify')
        await expect(clr).toBeVisible()
        await expect(clr.locator('[data-part=choices] .clr-chip')).toHaveText(rep.clarify.choices.map((c) => c.text))
        for (const [i, n] of (rep.clarify.near ?? []).entries()) await expect(clr.locator('.clr-near').nth(i).locator('.sacred').first()).toHaveText(n.text)
      } else if (rep.type === 'abstain') {
        await expect(card.getByTestId('clarify')).toHaveCount(0)
      }
      console.log(`live ${x.name}: ${rep.type}${rep.clarify ? ' + clarify' : ''}; calls so far ${calls}`)
    })
  }
})

type Case = { name: string; lang: 'ar' | 'en'; q: string; reply: Record<string, unknown>; note: string }
function cases(): Case[] {
  const live = (name: string) => {
    const f = path.join(OUT, 'live', `${name}.json`)
    return fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, 'utf8')) as Record<string, unknown>) : null
  }
  const out: Case[] = [
    { name: 'ar-salah', lang: 'ar', q: 'الصلاة', reply: salahAr, note: 'mock' },
    { name: 'en-prayer', lang: 'en', q: 'prayer', reply: prayerEn, note: 'mock' },
  ]
  for (const x of LIVE) {
    const r = live(x.name)
    if (r) out.push({ name: x.name, lang: x.lang, q: x.q, reply: r, note: 'next' })
  }
  return out
}

test.describe('before and after, for the board', () => {
  test.skip(!OUT, 'CLARIFY_SHOTS=<dir> for the board')
  for (const [w, h] of [
    [390, 844],
    [375, 667],
  ] as const) {
    for (const theme of ['day', 'night'] as const) {
      test(`shots ${w}×${h} ${theme}`, async ({ page }) => {
        test.setTimeout(300_000)
        await page.setViewportSize({ width: w, height: h })
        if (theme === 'night') {
          await page.emulateMedia({ colorScheme: 'dark' })
          await page.clock.setFixedTime(new Date('2026-11-30T21:30:00+03:00'))
        } else {
          await page.clock.setFixedTime(new Date('2026-11-30T10:30:00+03:00'))
        }
        let current: Record<string, unknown> = {}
        await page.route('**/api/ask', (r) => r.fulfill({ json: current }))
        for (const c of cases()) {
          for (const when of ['before', 'after'] as const) {
            const { clarify: _drop, ...plain } = c.reply
            current = when === 'before' ? plain : c.reply
            await ask(page, c.lang, c.q)
            await page.waitForTimeout(400)
            const dir = path.join(OUT, when)
            fs.mkdirSync(dir, { recursive: true })
            // the frame as the reader first sees it
            await page.screenshot({ path: path.join(dir, `${when}-${c.name}-${w}x${h}-${theme}.png`) })
            // and the whole card: the conversation scrolls inside the page, so the frame is made as tall as it
            const extra = await page.evaluate(() =>
              Math.max(0, ...[...document.querySelectorAll<HTMLElement>('*')].filter((e) => /auto|scroll/.test(getComputedStyle(e).overflowY)).map((e) => e.scrollHeight - e.clientHeight)),
            )
            if (extra > 0) {
              await page.setViewportSize({ width: w, height: h + extra })
              await page.waitForTimeout(300)
              await page.locator('.turn').last().scrollIntoViewIfNeeded()
              await page.screenshot({ path: path.join(dir, `${when}-${c.name}-${w}x${h}-${theme}-full.png`) })
              await page.setViewportSize({ width: w, height: h })
            }
          }
        }
      })
    }
  }
})
