// The resting sit's motion (relay/w1/topics/lessons-premium.md, add-on 16:55 «جلسة الاستراحة: خفيفة ثم القيام مباشرة»):
// on the istiraha step the figure goes from the prostration to the sitting (900 ms), holds it (400 ms), then rises to the
// standing (1500 ms), by «التالي» and again by the replay button; the next step keeps it standing; and every other step's
// pose is the one its data names (the unit test holds those to ramadan-148's). In the three renderings:
//   - the default figure (no opts): createCompanion imported in the page, as the lessons make it without the frame;
//   - the premium scene (VITE_POLISH_LESSONS=on) and the painted figure (VITE_LESSONS_PAINTED=on too, PAINTED=1): the
//     lesson itself, read through ?probe=1 (lesson.js; the frame's builds only).
// The figure is read by its pelvis's height (companion.measure()), against the same figure set at once to the sitting
// and the standing. Chrome at 440 (Playwright, not the simulator). A dev server (the default test imports the module):
//   cd web && VITE_POLISH_LESSONS=on npx vite --port 5741
//   BASE_URL=http://127.0.0.1:5741 npx playwright test e2e/lessons-istiraha-140.spec.ts --project=mobile
//   cd web && VITE_POLISH_LESSONS=on VITE_LESSONS_PAINTED=on npx vite --port 5742
//   PAINTED=1 BASE_URL=http://127.0.0.1:5742 npx playwright test e2e/lessons-istiraha-140.spec.ts --project=mobile
import { expect, test, type Page } from '@playwright/test'
import data from '../src/lessons/prayer-data.json' with { type: 'json' }
import batch1 from '../src/lessons/prayer/prayers-batch-1.json' with { type: 'json' }
import { buildSteps } from '../src/lessons/prayer/prayers.js'
import { HAVE_DATA, openLesson } from './lesson-helpers'
import { ORNATE } from '../playwright.config'

test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.skip(!HAVE_DATA, 'the hadith and ayah rows (data/processed) are not on this machine')
test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'phone widths: the mobile project'))
test.use({ storageState: ORNATE, serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
test.setTimeout(300_000)

type Def = Parameters<typeof buildSteps>[0]
const SET = batch1 as unknown as Parameters<typeof buildSteps>[1] & { prayers: Def[] }
const ALL = [...data.steps, ...((SET as unknown as { steps: unknown[] }).steps ?? [])]
const steps = (id: string, mode: 'solo' | 'follower' = 'solo') => buildSteps(SET.prayers.find((p) => p.id === id)!, SET, ALL, mode) as unknown as { key: string; pose: string; at: { r: number | null } }[]
const MS = { sit: 900, hold: 400, rise: 1500 }

type Sample = [number, number]
type Ref = { sujud: number; sit: number; stand: number }

/** The motion as the pelvis's height (m) every frame for `ms` after `start` runs, and the three postures' heights. */
async function motion(page: Page, get: string, start: string, ms = 3600): Promise<{ s: Sample[]; ref: Ref }> {
  return page.evaluate(
    ([get, start, ms]) =>
      new Promise<{ s: [number, number][]; ref: { sujud: number; sit: number; stand: number } }>((done) => {
        type C = { setPose(n: string, o?: { instant?: boolean }): void; renderNow(): void; measure(): { j: { pelvis: { y: number } } } }
        // eslint-disable-next-line no-new-func
        const c = new Function(`return (${get})`)() as C
        const at = (name: string) => {
          c.setPose(name, { instant: true })
          c.renderNow()
          return c.measure().j.pelvis.y
        }
        const ref = { sujud: at('sujud'), sit: at('sit'), stand: at('stand') }
        c.setPose('stand', { instant: true })
        c.renderNow()
        const s: [number, number][] = []
        const t0 = performance.now()
        // eslint-disable-next-line no-new-func
        new Function('c', start)(c)
        const tick = () => {
          const t = performance.now() - t0
          s.push([t, c.measure().j.pelvis.y])
          if (t < ms) requestAnimationFrame(tick)
          else done({ s, ref })
        }
        requestAnimationFrame(tick)
      }),
    [get, start, ms] as const,
  )
}

/** sit → (held) → stand, at the add-on's times (a frame or two of slack), from the prostration. */
function expectIstiraha({ s, ref }: { s: Sample[]; ref: Ref }, tag: string) {
  expect(Math.abs(ref.sujud - ref.sit), `${tag}: prostration and sitting apart`).toBeGreaterThan(0.05)
  expect(ref.stand - ref.sit, `${tag}: standing above sitting`).toBeGreaterThan(0.3)
  const near = (y: number, to: number) => Math.abs(y - to) < 0.004
  const first = (to: number, from = 0) => s.find(([t, y]) => t >= from && near(y, to))?.[0] ?? Infinity
  // the first move: not sat before ~¾ of its 900 ms, sat by its end
  const sat = first(ref.sit)
  expect(sat, `${tag}: reaches the sitting near ${MS.sit} ms (${sat.toFixed(0)})`).toBeGreaterThan(MS.sit * 0.7)
  expect(sat, `${tag}: reaches the sitting near ${MS.sit} ms (${sat.toFixed(0)})`).toBeLessThan(MS.sit + 150)
  expect(s.some(([t, y]) => t > 200 && t < 600 && !near(y, ref.sit) && !near(y, ref.sujud)), `${tag}: moving between 200 and 600 ms`).toBe(true)
  // held: the sitting from the end of the first move to the end of the hold
  const held = s.filter(([t]) => t >= MS.sit + 150 && t <= MS.sit + MS.hold - 20) // 150: the replay button starts the move 60 ms late (companion.js), and reaching the sitting is allowed up to +150 above
  expect(held.length, `${tag}: frames in the hold`).toBeGreaterThan(3)
  for (const [t, y] of held) expect(near(y, ref.sit), `${tag}: sitting at ${t.toFixed(0)} ms (${y.toFixed(4)} vs ${ref.sit.toFixed(4)})`).toBe(true)
  // then up: between the two halfway through, standing at the end of the 1500 ms
  const end = MS.sit + MS.hold + MS.rise
  expect(s.some(([t, y]) => t > MS.sit + MS.hold + 500 && t < end - 500 && y > ref.sit + 0.05 && y < ref.stand - 0.05), `${tag}: rising`).toBe(true)
  const stood = first(ref.stand, MS.sit + MS.hold)
  expect(stood, `${tag}: standing near ${end} ms (${stood.toFixed(0)})`).toBeGreaterThan(end - 450)
  expect(stood, `${tag}: standing near ${end} ms (${stood.toFixed(0)})`).toBeLessThan(end + 150)
  for (const [t, y] of s.filter(([t]) => t > end + 150)) expect(near(y, ref.stand), `${tag}: still standing at ${t.toFixed(0)} ms`).toBe(true)
}

const PAINTED = process.env.PAINTED === '1'
const RENDER = PAINTED ? 'painted' : 'premium'
const PROBE = 'window.__lessonProbe.companion()'
const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', source: 'city' as const }

async function open(page: Page, prayer: string, step: number, o: { still?: boolean; as?: 'follower' } = {}) {
  await openLesson(page, 'prayer', { data, prayer, step, width: 440, still: o.still ?? false, query: ['probe=1', o.as ? `as=${o.as}` : ''].filter(Boolean).join('&'), place: RIYADH })
  await expect(page.getByTestId('lessons-premium')).toBeVisible({ timeout: 30_000 })
  await page.waitForFunction(() => !!(window as unknown as { __lessonProbe?: { companion(): unknown } }).__lessonProbe?.companion(), null, { timeout: 30_000 })
  await page.waitForTimeout(1800)
}

test('the default figure (no opts): sujud → sitting 900 ms → held 400 ms → standing 1500 ms', async ({ page }) => {
  test.skip(PAINTED, 'once, on the premium server')
  await page.goto('/')
  await page.evaluate(async () => {
    const cv = document.createElement('canvas')
    cv.width = 406
    cv.height = 350
    cv.style.cssText = 'position:fixed;left:0;top:0;width:406px;height:350px;z-index:99999'
    document.body.append(cv)
    const m = await import(/* @vite-ignore */ '/src/lessons/prayer/companion.js')
    ;(window as unknown as { __c: unknown }).__c = await m.createCompanion(cv, { theme: 'day' })
  })
  const r = await motion(page, 'window.__c', "c.setPose('sujud', { instant: true }); c.setPose('istiraha')")
  expectIstiraha(r, 'default')
  // the sitting between the prostrations is still «sit»: 1.5 s, no hold, no rising
  const j = await motion(page, 'window.__c', "c.setPose('sujud', { instant: true }); c.setPose('sit')", 2400)
  for (const [t, y] of j.s.filter(([t]) => t > 1550)) expect(Math.abs(y - j.ref.sit), `jalsa still sitting at ${t.toFixed(0)}`).toBeLessThan(0.004)
})

test(`${RENDER}: «التالي» from the second prostration to the resting sit, its replay, then the standing of rakah 2`, async ({ page }) => {
  const fajr = steps('fajr')
  const i = fajr.findIndex((s) => s.key === 'istiraha')
  expect([fajr[i - 1].key, fajr[i].pose, fajr[i + 1].key, fajr[i + 1].pose]).toEqual(['sujud2', 'istiraha', 'rakah2', 'stand'])
  await open(page, 'fajr', i) // 1-based: the step before the resting sit (the second prostration)
  expect(await page.evaluate(`${PROBE}.pose`)).toBe('sujud')
  const next = page.locator('#lsn-prayer nav.stepper > .btn.primary')
  const byNext = await motion(page, PROBE, "c.setPose('sujud', { instant: true }); document.querySelector('#lsn-prayer nav.stepper > .btn.primary').click()")
  expect(await page.evaluate(`${PROBE}.pose`)).toBe('istiraha')
  expectIstiraha(byNext, `${RENDER} next`)
  const byReplay = await motion(page, PROBE, "document.querySelector('#lsn-prayer .stage .replay button').click()")
  expectIstiraha(byReplay, `${RENDER} replay`)
  // rakah 2: standing, and it stays so
  await next.click()
  expect(await page.evaluate(`${PROBE}.pose`)).toBe('stand')
  const after = await page.evaluate(`(() => { const c = ${PROBE}; return c.measure().j.pelvis.y })()`)
  expect(Math.abs((after as number) - byNext.ref.stand)).toBeLessThan(0.004)
})

for (const [id, mode] of [['fajr', 'solo'], ['dhuhr', 'solo'], ['dhuhr', 'follower'], ['maghrib', 'solo']] as const)
  test(`${RENDER}: ${id} ${mode}, step by step: each step's pose is its data's, the resting sit's alone «istiraha»`, async ({ page }) => {
    const want = steps(id, mode)
    await open(page, id, 1, { still: true, as: mode === 'follower' ? 'follower' : undefined })
    const got: string[] = []
    for (let n = 0; n < want.length; n++) {
      got.push((await page.evaluate(`${PROBE}.pose`)) as string)
      if (n < want.length - 1) await page.locator('#lsn-prayer nav.stepper > .btn.primary').click()
    }
    expect(got).toEqual(want.map((s) => s.pose))
    expect(want.filter((s) => s.pose === 'istiraha').map((s) => s.key)).toEqual(want.filter((s) => s.key === 'istiraha').map((s) => s.key))
    expect(want.filter((s) => s.key === 'jalsa').every((s) => s.pose === 'sit')).toBe(true)
  })
