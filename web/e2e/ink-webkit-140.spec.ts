// The shared ink measure under WebKit, the iPhone's engine (item ink-webkit-140; CLAUDE.md §8 «التوسيط البصري», Talal
// 3 Dec 09:43: each framed text centred by its ink within 1.5 px, or 4 % of the frame). WebKit's canvas
// actualBoundingBoxAscent leaves out the marks the font's GPOS table places (relay/w1/0072-review-queue/welcome/ink-fix/
// report.md): «الحديث كاملًا» measured 11.25 px up against 16.75 drawn, so ink-centre.ts moved it 2–3 px too low; the
// tool now reads the letters as drawn (lettersOf). Measured here, in Chrome and WebKit, in ar, ur and en, at 390 and
// 320 px (and ur at 320 with the text at 135 %, where a badge wraps):
//   - the adhkar list: the chips (Adhkar.tsx watches them), «الحديث كاملًا», the grade badges and the counter;
//   - the reading mode's first screen and its sheet («الحديث كاملًا», AdhkarFocus.tsx watches them);
//   - the prayer times: «الآن» and the chips;
//   - the settings and «أهدافي» (NUDGE_FRAMES, use-ink.ts).
// The frames no page of this build watches yet («الحديث كاملًا» in the list, «الآن», the badges, the counter: the frames
// G2's surface watches, leaf-140 LEAF_FRAMES) are watched here with the tool of INK_SRC (default: this tree's
// src/v2), bundled and put on the page, so the measure is the tool's own in both engines.
//   cd web && VITE_ADHKAR_FOCUS=1 npx vite build --outDir <dir> && npx vite preview --outDir <dir> --port <slot port>
//   BASE_URL=http://localhost:<port> [PW_WEBKIT=1] [SHOTS=<dir>] npx playwright test e2e/ink-webkit-140.spec.ts --project=mobile
// INK_SOFT=1 measures and writes without failing (the «before», on ramadan-148's build and tool).
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { inkCentred, type Ink } from './helpers/ink'
import { HAVE_ROWS, workerRoutes } from './helpers/worker-data'
import { openSettings } from './helpers/look'

test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.skip(!HAVE_ROWS, 'data/processed (the rows the adhkar come from) is not in this tree')
test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'phone sizes: the mobile project'))
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
if (process.env.PW_WEBKIT === '1') test.use({ browserName: 'webkit', channel: '', isMobile: false })

const ENGINE = process.env.PW_WEBKIT === '1' ? 'webkit' : 'chrome'
const TAG = process.env.INK_TAG ?? 'after'
const SHOTS = process.env.SHOTS ?? ''
const SOFT = process.env.INK_SOFT === '1'
const SRC = path.resolve(import.meta.dirname, '..', process.env.INK_SRC ?? 'src/v2')
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city', country: 'SA' }
// Asr's time: «الآن» on its row
const AT = '2026-12-13T16:00:00+03:00'
const LANGS = ['ar', 'ur', 'en'] as const
type Lang = (typeof LANGS)[number]
const SCENES: { lang: Lang; width: number; height: number; scale: number }[] = [
  ...LANGS.flatMap((lang) => [
    { lang, width: 390, height: 844, scale: 1 },
    { lang, width: 320, height: 640, scale: 1 },
  ]),
  { lang: 'ur', width: 320, height: 640, scale: 1.35 },
]
// test data only (a goal is the reader's own words)
const GOAL: Record<Lang, [string, string]> = { ar: ['ورد القرآن', 'صلاة الضحى'], en: ['Quran reading', 'Duha prayer'], ur: ['قرآن کی تلاوت', 'چاشت کی نماز'] }
/** leaf-140 LEAF_FRAMES without the surface's mark: the frames no page of this build watches. */
const EXTRA: Record<string, 'y' | 'both'> = { '.dt-now-tag': 'both', '.tool-badge': 'both', '.tool-badge-tr': 'both', '.dhikr-more:not(.fx-full)': 'y', '.tool-count button': 'both', '.dt-chip': 'both' }

let tool = ''
test.beforeAll(async () => {
  // the tool under test, as one script (rolldown is vite's own bundler)
  const { rolldown } = await import('rolldown')
  const b = await rolldown({ input: path.join(SRC, 'ink-nudge.ts'), platform: 'browser', logLevel: 'silent' })
  const { output } = await b.generate({ format: 'iife', name: '__inkTool' })
  tool = output[0].code
})

const LINES: string[] = []
test.afterAll(() => {
  if (!SHOTS || !LINES.length) return
  fs.mkdirSync(SHOTS, { recursive: true })
  fs.appendFileSync(path.join(SHOTS, 'ink.txt'), `${LINES.join('\n')}\n`)
})

async function app(page: Page, s: (typeof SCENES)[number]) {
  await page.setViewportSize({ width: s.width, height: s.height })
  await page.clock.setFixedTime(new Date(AT))
  await workerRoutes(page)
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  const goals = [
    { id: 'g1', title: GOAL[s.lang][0], createdAt: '2026-11-20', doneDays: Array.from({ length: 12 }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`), target: 30 },
    { id: 'g2', title: GOAL[s.lang][1], createdAt: '2026-11-20', doneDays: [], target: 40 },
  ]
  await page.addInitScript(
    ([l, place, goals, scale, tool, extra]) => {
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: l, content: l, fontSize: 'md', simple: false }))
      localStorage.setItem('muslim.place.v1', JSON.stringify(place))
      localStorage.setItem('muslim.goals.v1', JSON.stringify(goals))
      const start = () => {
        if (scale !== 1) {
          const st = document.createElement('style')
          st.textContent = `:root { --phone-scale: ${scale} !important; }`
          document.head.appendChild(st)
        }
        ;(0, eval)(tool)
        ;(window as unknown as { __inkTool: { watchNudge: (r: HTMLElement, f: unknown) => void } }).__inkTool.watchNudge(document.body, extra)
      }
      if (document.body) start()
      else document.addEventListener('DOMContentLoaded', start)
    },
    [s.lang, RIYADH, goals, s.scale, tool, EXTRA] as const,
  )
}

async function settle(page: Page, ms = 900) {
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(ms)
}

/** Measures each group's frames (the first `max` shown of each), writes a line each, and keeps a crop of the first. */
async function measure(page: Page, scene: string, groups: [string, Locator, 'y' | 'both', number?][]) {
  const off: string[] = []
  for (const [name, loc, axes, max = 4] of groups) {
    const shown: Locator[] = []
    for (const f of await loc.all()) {
      if (shown.length >= max) break
      if (await f.isVisible()) shown.push(f)
    }
    if (!shown.length) {
      LINES.push(`${ENGINE} ${TAG} ${scene} ${name} none`)
      continue
    }
    if (SHOTS) {
      const f = shown[0]
      await f.evaluate((x) => x.scrollIntoView({ block: 'center' }))
      await page.waitForTimeout(80)
      const bb = await f.boundingBox()
      if (bb) {
        const dir = path.join(SHOTS, 'crops')
        fs.mkdirSync(dir, { recursive: true })
        const clip = { x: Math.max(0, Math.floor(bb.x) - 6), y: Math.max(0, Math.floor(bb.y) - 6), width: Math.ceil(bb.width) + 12, height: Math.ceil(bb.height) + 12 }
        await page.screenshot({ path: path.join(dir, `${ENGINE}-${TAG}-${scene.replace(/ /g, '-')}-${name}.png`), clip, animations: 'disabled' })
      }
    }
    let all: Ink[] = []
    for (const f of shown) all = all.concat((await inkCentred(page, f, axes)).all)
    for (const x of all) {
      const tolY = Math.max(1.5, 0.04 * x.h)
      const dy = Math.abs(x.above - x.under)
      const dx = axes === 'both' ? Math.abs(x.start - x.end) : 0
      const bad = dy > tolY + 1e-6 || dx > 1.5 + 1e-6
      LINES.push(`${ENGINE} ${TAG} ${scene} ${name} «${x.label}» y ${x.above.toFixed(2)}/${x.under.toFixed(2)} x ${x.start.toFixed(2)}/${x.end.toFixed(2)} h ${x.h}${bad ? ' OFF' : ''}`)
      if (bad) off.push(`${scene} ${name} «${x.label}» dy ${dy.toFixed(2)} dx ${dx.toFixed(2)} in ${x.h}`)
    }
  }
  return off
}

for (const s of SCENES) {
  const scene = `${s.lang}-${s.width}${s.scale !== 1 ? `-${Math.round(s.scale * 100)}` : ''}`
  test(`ink ${ENGINE} ${scene}`, async ({ page }) => {
    test.setTimeout(240_000)
    await app(page, s)
    const off: string[] = []
    // the adhkar list
    await page.goto(`/today/adhkar?lang=${s.lang}&part=morning&view=list`)
    await page.locator('main .tool-card').first().waitFor()
    await settle(page, 1200)
    off.push(
      ...(await measure(page, `${scene} list`, [
        ['chip', page.locator('main .tool-chip'), 'both', 6],
        ['more', page.locator('main .dhikr-more'), 'y'],
        ['badge', page.locator('main .tool-badge'), 'both'],
        ['count', page.locator('main .tool-count button'), 'both', 2],
      ])),
    )
    // the reading mode and its sheet (VITE_ADHKAR_FOCUS=1)
    await page.goto(`/today/adhkar?lang=${s.lang}&part=morning`)
    const more = page.getByTestId('focus-more')
    if (await more.waitFor({ timeout: 10_000 }).then(() => true, () => false)) {
      await settle(page, 600)
      off.push(...(await measure(page, `${scene} focus`, [['focus-more', page.locator('.fx-more'), 'y']])))
      await more.click()
      await expect(page.getByTestId('focus-sheet')).toBeVisible()
      await settle(page, 700)
      off.push(...(await measure(page, `${scene} sheet`, [['sheet-full', page.locator('.fx-full'), 'y']])))
    } else LINES.push(`${ENGINE} ${TAG} ${scene} focus none (a build without VITE_ADHKAR_FOCUS=1)`)
    // the prayer times
    await page.goto(`/today/times?lang=${s.lang}`)
    await page.locator('.dt-rows .dt-time').first().waitFor()
    await settle(page)
    off.push(
      ...(await measure(page, `${scene} times`, [
        ['now', page.locator('main .dt-now-tag'), 'both'],
        ['times-chip', page.locator('main .dt-chip'), 'both'],
      ])),
    )
    // «أهدافي»
    await page.goto(`/today/goals?lang=${s.lang}`)
    await page.locator('.dt-goals .dt-goal').first().waitFor()
    await settle(page)
    off.push(
      ...(await measure(page, `${scene} goals`, [
        ['goal-tick', page.locator('.dt-goal-tick'), 'both'],
        ['goal-remind', page.locator('.dt-goal-remind'), 'both'],
        ['goal-wide', page.locator('.dt-btn-wide'), 'both'],
        ['goal-text', page.locator('.dt-textbtn'), 'y'],
      ])),
    )
    // the settings
    await page.goto(`/?lang=${s.lang}`)
    await openSettings(page)
    await settle(page, 700)
    off.push(
      ...(await measure(page, `${scene} settings`, [
        ['segmented', page.locator('.segmented button'), 'both', 8],
        ['text-link', page.locator('.v2-set-section .text-link, .adhan-settings .text-link'), 'y'],
      ])),
    )
    if (!SOFT) expect(off, 'every framed text centred by its ink within 1.5 px (or 4 % of the frame)').toEqual([])
  })
}
