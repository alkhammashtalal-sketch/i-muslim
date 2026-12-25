// The lessons in the premium design (relay/w1/topics/lessons-premium.md B14; web/src/v2/polish/lessons), on a build with
// VITE_POLISH_LESSONS=on, in Chrome at the iPhone 17 Pro Max's and the SE's sizes (Playwright, not the simulator: so named
// in the shots), in Arabic and English, by day (12:30) and by night (22:00), for «علّمني الوضوء», «علّمني الصلاة» (its
// choice and three steps), the Hajj and the tajweed book's title page:
//   - the painted header; no text under 13 px; every button and standalone link 44 px at least; the framed words (the
//     stage's labels, the step bar, «استمع») centred by their ink (CLAUDE.md §8); nothing wider than the screen;
//   - the prayer scene (add-on 00:40, approved in 00:15): through the companion's own camera the hidden rug's corners on
//     the painted rug's within 12 px; in standing, rukuʿ and sitting the feet's axis the painted rug's ±3°, the feet on
//     the rug a quarter of its length from its end; in sujud the forehead on the rug; the figure a little taller than
//     the rug is long; the painting behind on the camera's window;
//   - between two poses (1.5 s): the camera and the painting do not move, frame by frame.
// SHOTS=<dir> saves each scene (named «ليس محاكي» in the report: Playwright).
//   cd web && VITE_POLISH_LESSONS=on npx vite --port 5591
//   BASE_URL=http://127.0.0.1:5591 SHOTS=<dir> npx playwright test e2e/lessons-premium-140.spec.ts --project=mobile
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { inkCentred } from './helpers/ink'
import { HAVE_DATA, noSideScroll, openLesson } from './lesson-helpers'
import wudu from '../src/lessons/wudu-data.json' with { type: 'json' }
import prayer from '../src/lessons/prayer-data.json' with { type: 'json' }
import hajj from '../src/lessons/hajj-data.json' with { type: 'json' }
import { backgroundFor, COURT, project, rugWorld } from '../src/lessons/prayer/court.js'
import { ORNATE } from '../playwright.config'

test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.skip(!HAVE_DATA, 'the hadith and ayah rows (data/processed) are not on this machine')
test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'phone widths: the mobile project'))
test.use({ storageState: ORNATE, serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
test.setTimeout(300_000)

const SHOTS = process.env.SHOTS ?? ''
const DEVICES = [
  { key: 'iphone-17-pro-max', w: 440, h: 956, safe: 62 },
  { key: 'iphone-se', w: 375, h: 667, safe: 20 },
] as const
const TIMES = { day: '2026-12-13T12:30:00+03:00', night: '2026-12-13T22:00:00+03:00' } as const
const DATA = { wudu, prayer, hajj } as const
type Dev = (typeof DEVICES)[number]

async function open(page: Page, d: Dev, lang: string, at: keyof typeof TIMES, id: string, step: number, o: { prayer?: string; probe?: boolean; still?: boolean } = {}) {
  await page.clock.setFixedTime(new Date(TIMES[at]))
  const w = await openLesson(page, id, {
    lang,
    width: d.w,
    step,
    still: o.still ?? true,
    data: id in DATA ? (DATA[id as keyof typeof DATA] as never) : undefined,
    prayer: o.prayer,
    query: o.probe ? 'probe=1' : undefined,
    place: { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', source: 'city' },
  })
  await page.setViewportSize({ width: d.w, height: d.h })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: d.safe, bottom: d.safe > 20 ? 34 : 0, left: 0, right: 0 } } as never)
  await expect(page.getByTestId('lessons-premium')).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('.lp')).toHaveAttribute('data-light', at === 'night' ? 'night' : /^(?!night)/)
  await page.waitForTimeout(900)
  return w
}

/** No text under 13 px in the page's body; every button and standalone link at least 44 × 44 (a link inside a sentence
 *  is the sentence's, WCAG 2.5.8). */
async function sizes(page: Page) {
  return page.evaluate(() => {
    const main = document.querySelector('.lp #main')!
    const small: string[] = []
    const tw = document.createTreeWalker(main, NodeFilter.SHOW_TEXT)
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      const t = (n.textContent ?? '').trim()
      const el = n.parentElement
      if (!t || !el) continue
      const r = el.getBoundingClientRect()
      const cs = getComputedStyle(el)
      if (!r.width || !r.height || cs.visibility === 'hidden' || cs.opacity === '0' || el.closest('[aria-hidden="true"], .sr-only, .visually-hidden')) continue
      // a closed <details> shows its summary only; a figure inside an SVG ornament (the ayah's end) is drawn at its scale
      if (el.closest('svg') || (el.closest('details:not([open])') && !el.closest('summary'))) continue
      if (cs.clip === 'rect(0px, 0px, 0px, 0px)' || cs.clipPath === 'inset(50%)') continue
      if (parseFloat(cs.fontSize) < 13 - 0.01) small.push(`${t.slice(0, 30)} ${cs.fontSize}`)
    }
    const tiny: string[] = []
    for (const el of main.querySelectorAll<HTMLElement>('button, a[href], [role="button"], select, input')) {
      const r = el.getBoundingClientRect()
      if (!r.width || !r.height || getComputedStyle(el).visibility === 'hidden') continue
      const cs = getComputedStyle(el)
      const inline = el.tagName === 'A' && cs.display === 'inline' && (el.parentElement?.textContent ?? '').trim().length > (el.textContent ?? '').trim().length
      if (inline) continue
      if (r.width < 44 - 0.5 || r.height < 44 - 0.5) tiny.push(`${(el.textContent ?? el.className).trim().slice(0, 24)} ${Math.round(r.width)}×${Math.round(r.height)}`)
    }
    // the stage, the step bar and its buttons, the card: whole inside the screen (a row too wide is clipped, not scrolled)
    const cut: string[] = []
    for (const el of main.querySelectorAll<HTMLElement>('.stage, .stepper, .stepper > .btn, .card, .tj-title, .tj-card')) {
      const r = el.getBoundingClientRect()
      if (r.width && (r.left < -0.5 || r.right > innerWidth + 0.5)) cut.push(`${el.className} ${r.left.toFixed(1)}..${r.right.toFixed(1)}`)
    }
    return { small, tiny, cut }
  })
}

async function shot(page: Page, name: string) {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) })
}

const SCENES = [
  { id: 'wudu', step: 1 },
  { id: 'wudu', step: 6 },
  { id: 'wudu', step: 10 },
  { id: 'prayer', step: 0 },
  { id: 'prayer', step: 2, prayer: 'fajr' },
  { id: 'prayer', step: 6, prayer: 'fajr' },
  { id: 'prayer', step: 8, prayer: 'fajr' },
  { id: 'hajj', step: 9 },
  { id: 'tajweed', step: 0 },
] as const
const FRAMES = '.lp .stage .cap, .lp .stage .noface, .lp .stepper .btn, .lp .hear-btn'

for (const d of DEVICES)
  for (const lang of ['ar', 'en'] as const)
    for (const at of ['day', 'night'] as const)
      test(`${d.key} ${lang} ${at}: the lessons in the frame, text ≥ 13, targets ≥ 44, ink centred`, async ({ page }) => {
        const notes: string[] = []
        for (const s of SCENES) {
          const w = await open(page, d, lang, at, s.id, s.step, { prayer: 'prayer' in s ? s.prayer : undefined })
          const tag = `${s.id}-${s.step}`
          await noSideScroll(page)
          const z = await sizes(page)
          expect(z.small, `${tag}: text under 13 px`).toEqual([])
          expect(z.tiny, `${tag}: targets under 44 px`).toEqual([])
          expect(z.cut, `${tag}: inside the screen`).toEqual([])
          if (s.id !== 'tajweed' && s.step) {
            const ink = await inkCentred(page, page.locator(FRAMES), 'both')
            expect(ink.bad, `${tag}: ink`).toEqual([])
            notes.push(`${tag} ink ${ink.n}`)
          }
          await page.evaluate(() => document.querySelector('.dt-screen')?.scrollTo(0, 0))
          await page.waitForTimeout(200)
          await shot(page, `${d.key}-${lang}-${at}-${tag}`)
          // a dev server's own socket aside (vite's HMR), no error on the page
          expect(w.errors.filter((e) => !/status of (404|503)|\[vite\]|ws:\/\/|Vite server/.test(e)), `${tag}: errors`).toEqual([])
        }
        if (SHOTS) fs.appendFileSync(path.join(SHOTS, 'ink.txt'), `${d.key} ${lang} ${at}: ${notes.join(', ')}\n`)
      })

// ── the prayer scene against the calibration ────────────────────────────────────────────────────────────────────

type Probe = {
  win: { x0: number; y0: number; w: number; h: number }
  stage: { w: number; h: number; bgSize: string; bgPos: string; dx: number; dy: number; dw: number; dh: number }
  corners: number[][]
  feet: Record<'R' | 'L', { heel: number[]; ball: number[] }>
  feetPx: Record<'R' | 'L', { heel: number[]; ball: number[] }>
  headLow: number[]
  headTopPx: number[]
  feetLowPx: number[]
}

/** The figure and the camera now, read through ?probe=1: world points, and points on the painting through the
 *  companion's own camera (the stage's pixels back to the painting's by the window). */
async function probe(page: Page, rug: number[][]): Promise<Probe> {
  return page.evaluate((rug) => {
    type V3 = { x: number; y: number; z: number; clone(): V3; project(c: unknown): V3; set(x: number, y: number, z: number): V3 }
    const P = (window as unknown as { __lessonProbe: { companion(): Record<string, unknown> & { renderNow(): void; measure(): Record<string, unknown>; camera: { updateMatrixWorld(f: boolean): void } }; court(): { window: Probe['win'] } } }).__lessonProbe
    const c = P.companion()
    c.renderNow()
    c.camera.updateMatrixWorld(true)
    const win = P.court().window
    const m = c.measure() as { feet: Record<'R' | 'L', { heel: V3; B: V3 }>; headLow: V3; head: V3[] }
    const any = m.feet.R.heel
    const toPx = (x: number, y: number, z: number) => {
      const v = any.clone().set(x, y, z).project(c.camera)
      return [win.x0 + ((v.x + 1) / 2) * win.w, win.y0 + ((1 - v.y) / 2) * win.h]
    }
    const arr = (v: V3) => [v.x, v.y, v.z]
    const ground = (v: V3) => toPx(v.x, 0, v.z)
    const stage = document.querySelector('#lsn-prayer .stage') as HTMLElement
    const cv = document.querySelector('#lsn-prayer .stage canvas') as HTMLElement
    const sr = stage.getBoundingClientRect(), cr = cv.getBoundingClientRect()
    const cs = getComputedStyle(stage)
    const top = m.head.reduce((a, b) => (b.y > a.y ? b : a))
    const lowFoot = [m.feet.R.heel, m.feet.L.heel, m.feet.R.B, m.feet.L.B].reduce((a, b) => (b.y < a.y ? b : a))
    return {
      win,
      stage: { w: stage.clientWidth, h: stage.clientHeight, bgSize: cs.backgroundSize, bgPos: cs.backgroundPosition, dx: cr.left - sr.left - stage.clientLeft, dy: cr.top - sr.top - stage.clientTop, dw: cr.width - stage.clientWidth, dh: cr.height - stage.clientHeight },
      corners: rug.map(([x, y, z]) => toPx(x, y, z)),
      feet: { R: { heel: arr(m.feet.R.heel), ball: arr(m.feet.R.B) }, L: { heel: arr(m.feet.L.heel), ball: arr(m.feet.L.B) } },
      feetPx: { R: { heel: ground(m.feet.R.heel), ball: ground(m.feet.R.B) }, L: { heel: ground(m.feet.L.heel), ball: ground(m.feet.L.B) } },
      headLow: arr(m.headLow),
      headTopPx: toPx(top.x, top.y, top.z),
      feetLowPx: toPx(lowFoot.x, lowFoot.y, lowFoot.z),
    }
  }, rug)
}

const deg = (a: number[], b: number[]) => (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI
const diff180 = (a: number, b: number) => {
  const x = Math.abs(((a - b) % 180) + 180) % 180
  return Math.min(x, 180 - x)
}
const mid = (a: number[], b: number[]) => a.map((v, i) => (v + b[i]) / 2)
const RUG_AXIS = deg(mid(COURT.rugPx[0], COURT.rugPx[1]), mid(COURT.rugPx[2], COURT.rugPx[3]))
const RUG_LEN = Math.hypot(...mid(COURT.rugPx[2], COURT.rugPx[3]).map((v, i) => v - mid(COURT.rugPx[0], COURT.rugPx[1])[i]))

for (const d of DEVICES)
  test(`${d.key}: the prayer figure on the painted rug, through the calibrated camera`, async ({ page }) => {
    test.skip(process.env.PAINTED === '1', 'the approved scene: a build without VITE_LESSONS_PAINTED')
    const rug = rugWorld()
    const zs = [rug[0][2], rug[2][2]], xs = [rug[0][0], rug[1][0]]
    const inRug = (p: number[]) => p[0] >= Math.min(...xs) && p[0] <= Math.max(...xs) && p[2] >= zs[0] && p[2] <= zs[1]
    const lines: string[] = []
    for (const [step, pose] of [[4, 'stand'], [6, 'ruku'], [8, 'sujud'], [9, 'sit']] as const) {
      await open(page, d, 'ar', 'day', 'prayer', step, { prayer: 'fajr', probe: true })
      await page.waitForTimeout(400)
      const r = await probe(page, rug)
      // the canvas is the stage's box: its pixels are the window's
      expect(Math.abs(r.stage.dx) + Math.abs(r.stage.dy) + Math.abs(r.stage.dw) + Math.abs(r.stage.dh), `${pose}: canvas on the stage`).toBeLessThan(1.5)
      // the rug's corners through the companion's camera
      const errs = r.corners.map((c, i) => Math.hypot(c[0] - COURT.rugPx[i][0], c[1] - COURT.rugPx[i][1]))
      for (const e of errs) expect(e, `${pose}: rug corner`).toBeLessThanOrEqual(12)
      // the painting behind on the same window
      const bg = backgroundFor(r.win, r.stage.w)
      expect(r.stage.bgSize.split(' ').map(parseFloat)).toEqual(bg.size.split(' ').map((v) => expect.closeTo(parseFloat(v), 1)))
      expect(r.stage.bgPos.split(' ').map(parseFloat)).toEqual(bg.position.split(' ').map((v) => expect.closeTo(parseFloat(v), 1)))
      // «اتجاه القدمين» (add-on 00:40 §4): the feet's direction, the two feet's heel-to-ball lines together on the ground
      // (each turned toward the qibla, +z); each foot's own line is reported beside it (in sitting the left foot lies
      // turned under the seat, iftirash, as the pose has it: unchanged, item 2)
      const fwd = (s: 'R' | 'L') => {
        const v = [r.feet[s].ball[0] - r.feet[s].heel[0], r.feet[s].ball[2] - r.feet[s].heel[2]]
        const n = Math.hypot(v[0], v[1]) || 1
        return v[1] < 0 ? [-v[0] / n, -v[1] / n] : [v[0] / n, v[1] / n]
      }
      const dir = [fwd('R')[0] + fwd('L')[0], fwd('R')[1] + fwd('L')[1]]
      const base = [(r.feet.R.heel[0] + r.feet.L.heel[0]) / 2, 0, (r.feet.R.heel[2] + r.feet.L.heel[2]) / 2]
      const feetAxis = deg(...([base, [base[0] + dir[0] * 0.3, 0, base[2] + dir[1] * 0.3]].map((p) => project(p)) as [number[], number[]]))
      const axes = (['R', 'L'] as const).map((s) => deg(r.feetPx[s].heel, r.feetPx[s].ball))
      const off = axes.map((a) => diff180(a, RUG_AXIS))
      const offFeet = diff180(feetAxis, RUG_AXIS)
      let note = `${pose}: corners ${errs.map((e) => e.toFixed(2)).join('/')} px; rug axis ${RUG_AXIS.toFixed(2)}°`
      if (pose !== 'sujud') {
        // standing and bowing: both feet together; sitting (iftirash): the upright right foot, its toes toward the qibla,
        // as the left lies turned under the seat by the pose itself (reported, unchanged)
        if (pose === 'sit') expect(off[0], 'sit: the upright right foot').toBeLessThanOrEqual(3)
        else expect(offFeet, `${pose}: the feet's direction`).toBeLessThanOrEqual(3)
        note += `, feet's direction ${feetAxis.toFixed(2)}° (off ${offFeet.toFixed(2)})`
        for (const s of ['R', 'L'] as const) for (const p of [r.feet[s].heel, r.feet[s].ball]) expect(inRug(p), `${pose}: ${s} foot on the rug`).toBe(true)
        note += `; each foot R/L ${axes.map((a) => a.toFixed(2)).join('/')}° (off ${off.map((o) => o.toFixed(2)).join('/')})`
      }
      if (pose === 'stand') {
        const fz = (r.feet.R.heel[2] + r.feet.R.ball[2] + r.feet.L.heel[2] + r.feet.L.ball[2]) / 4
        const t = (fz - zs[0]) / (zs[1] - zs[0])
        expect(t, 'the feet a quarter of the rug from its end').toBeGreaterThan(0.18)
        expect(t).toBeLessThan(0.32)
        const tall = Math.hypot(r.headTopPx[0] - r.feetLowPx[0], r.headTopPx[1] - r.feetLowPx[1])
        expect(tall / RUG_LEN, 'a little taller than the rug is long').toBeGreaterThan(1)
        expect(tall / RUG_LEN).toBeLessThan(1.3)
        note += `, feet at ${(t * 100).toFixed(1)} % of the rug, height ${tall.toFixed(0)} px for a rug of ${RUG_LEN.toFixed(0)}`
      }
      if (pose === 'sujud') {
        expect(inRug(r.headLow), 'the forehead on the rug').toBe(true)
        note += `, forehead at z ${r.headLow[2].toFixed(3)} in [${zs.map((z) => z.toFixed(3)).join(', ')}]`
      }
      lines.push(note)
      await shot(page, `${d.key}-ar-day-pose-${pose}`)
    }
    if (SHOTS) fs.appendFileSync(path.join(SHOTS, 'calibration.txt'), `${d.key} (${d.w}×${d.h})\n  ${lines.join('\n  ')}\n`)
  })

test('between two poses: the camera and the painting do not move, frame by frame (1.5 s)', async ({ page }) => {
  test.skip(process.env.PAINTED === '1', 'the approved scene: a build without VITE_LESSONS_PAINTED (the painted one zooms)')
  const d = DEVICES[0]
  await open(page, d, 'ar', 'day', 'prayer', 4, { prayer: 'fajr', probe: true, still: false })
  await page.waitForTimeout(1800)
  // every animation frame from the tap to after the pose: the camera's matrices, the painting's size and place
  await page.evaluate(() => {
    const P = (window as unknown as { __lessonProbe: { companion(): { camera: { matrixWorld: { elements: number[] }; projectionMatrix: { elements: number[] } } } } }).__lessonProbe
    const w = window as unknown as { __frames: string[] }
    w.__frames = []
    const t0 = performance.now()
    const tick = () => {
      const cam = P.companion().camera
      const st = document.querySelector('#lsn-prayer .stage') as HTMLElement | null
      const cs = st ? getComputedStyle(st) : null
      w.__frames.push(JSON.stringify([cam.matrixWorld.elements.map((v) => v.toFixed(6)), cam.projectionMatrix.elements.map((v) => v.toFixed(6)), cs?.backgroundSize, cs?.backgroundPosition]))
      if (performance.now() - t0 < 2000) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
  const box = (await page.locator('#lsn-prayer .stage').boundingBox())!
  // a patch of the painting the figure never covers (the arcade on the far side), shot during the move
  const clip = { x: Math.round(box.x + box.width * 0.72), y: Math.round(box.y + box.height * 0.3), width: Math.round(box.width * 0.2), height: Math.round(box.height * 0.2) }
  const before = await page.screenshot({ clip })
  await page.locator('#lsn-prayer nav.stepper > .btn.primary').click()
  const during: Buffer[] = []
  for (const ms of [250, 500, 750, 1000]) {
    await page.waitForTimeout(250)
    during.push(await page.screenshot({ clip }))
    expect(ms).toBeGreaterThan(0)
  }
  await page.waitForTimeout(1200)
  const frames = await page.evaluate(() => (window as unknown as { __frames: string[] }).__frames)
  expect(frames.length, 'frames sampled').toBeGreaterThan(30)
  expect(new Set(frames).size, 'one camera and one painting placing in every frame').toBe(1)
  for (const b of during) expect(b.equals(before), 'the painting’s patch unchanged mid-move').toBe(true)
  await expect(page.locator('#lsn-prayer .stage .cap')).toBeVisible()
  if (SHOTS) fs.appendFileSync(path.join(SHOTS, 'calibration.txt'), `mid-move (stand → ruku): ${frames.length} frames, ${new Set(frames).size} camera/painting placing; ${during.length} patches identical\n`)
})

// ── the painted figure (add-on 00:40ب, awaiting Talal's approval): a build with VITE_LESSONS_PAINTED=on as well ────────
// (a) standing and prostration at the approved model's stage size (406 × 351) against its shots (painted/shot-stand.png,
//     shot-sujud.png): the figure's box found the same way in both, the shot against the same stage with the figure
//     hidden, within 12 px; and rukuʿ, sitting, the tashahhud and the taslim drawn on the rug;
// (b) every frame of a move (stand → rukuʿ → sujud): the painting behind on the camera's own window (the painted rug
//     where the hidden rug is, ≤ 1 px), the window moving smoothly, the feet on the rug;
// (c) in sujud the forehead inside the painted rug.
// (d) 60 frames a second on an iPhone 12 waits for Talal's device.
//   VITE_POLISH_LESSONS=on VITE_LESSONS_PAINTED=on npx vite --port 5593; PAINTED=1 BASE_URL=… npx playwright test …
// the approved model's folder: in this checkout, or in the main one when this runs from a worktree (.claude/worktrees/…)
const REF = [import.meta.dirname, '../..', '../../../../..'].map((up, i) => (i ? path.resolve(import.meta.dirname, up, 'relay/w1/0072-review-queue/design-audit/lessons/painted') : '')).find((d) => d && fs.existsSync(d)) ?? ''
test.describe('the painted figure', () => {
  test.skip(process.env.PAINTED !== '1', 'a build with VITE_LESSONS_PAINTED=on (PAINTED=1)')

  /** The figure's box on a shot of the stage at twice its size: where the shot differs from the same stage with the
   *  figure hidden (rows and columns with at least 4 such pixels; the frame's rounded corners and the band of the model's
   *  caption, its darkened lower sixth, left out). Drawn at their own size, unscaled. */
  async function figureBox(page: Page, shot: Buffer, bare: Buffer, skip: number[][]) {
    return page.evaluate(
      async ([a, b, skip]) => {
        const load = (src: string) => new Promise<HTMLImageElement>((ok) => Object.assign(new Image(), { onload() { ok(this as HTMLImageElement) }, src }))
        const [ia, ib] = await Promise.all([load(a), load(b)])
        const W = Math.min(ia.naturalWidth, ib.naturalWidth), H = Math.min(ia.naturalHeight, ib.naturalHeight), M = 44
        const px = (im: HTMLImageElement) => {
          const c = Object.assign(document.createElement('canvas'), { width: W, height: H })
          const g = c.getContext('2d')!
          g.drawImage(im, 0, 0)
          return g.getImageData(0, 0, W, H).data
        }
        const da = px(ia), db = px(ib)
        const cols = new Array(W).fill(0), rows = new Array(H).fill(0)
        for (let y = M; y < H - M; y++)
          for (let x = M; x < W - M; x++) {
            if (skip.some(([l, t, r, bt]) => x >= l && x <= r && y >= t && y <= bt)) continue
            const i = (y * W + x) * 4
            if (Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]) > 120) {
              cols[x]++
              rows[y]++
            }
          }
        const x0 = cols.findIndex((n) => n >= 4), x1 = W - 1 - [...cols].reverse().findIndex((n) => n >= 4)
        const y0 = rows.findIndex((n) => n >= 4), y1 = H - 1 - [...rows].reverse().findIndex((n) => n >= 4)
        return [x0, y0, x1, y1]
      },
      [`data:image/png;base64,${shot.toString('base64')}`, `data:image/png;base64,${bare.toString('base64')}`, skip] as const,
    )
  }

  async function openPainted(page: Page, step: number, still = true) {
    await page.addInitScript(() => ((window as unknown as { __snap: boolean }).__snap = true))
    await open(page, DEVICES[0], 'ar', 'day', 'prayer', step, { prayer: 'fajr', probe: true, still })
    expect(await page.evaluate(() => !!(window as unknown as { __lessonProbe: { court(): { Outline?: unknown } } }).__lessonProbe.court().Outline), 'the painted figure is on').toBe(true)
  }

  test('(a) standing and sujud at the model’s stage size (406 × 350): the figure where the approved shots have it (±12 px)', async ({ page }) => {
    test.skip(!REF, 'the approved model’s shots (relay/…/lessons/painted) are not on this machine')
    const lines: string[] = []
    for (const [step, pose, ref] of [[4, 'stand', 'shot-stand.png'], [8, 'sujud', 'shot-sujud.png']] as const) {
      await openPainted(page, step)
      await page.addStyleTag({ content: '.lp #main .lsn .stage { width: 406px !important; height: 350px !important; margin: 0 auto !important; border-radius: 0 !important } .lp #main .lsn .stage::before, .lp #main .lsn .stage::after, .lp #main .lsn .stage > :not(.stage-canvas) { display: none !important }' })
      await page.waitForTimeout(700)
      const stage = page.locator('#lsn-prayer .stage')
      await stage.evaluate((x) => x.scrollIntoView({ block: 'center' }))
      await page.waitForTimeout(300)
      const ours = await stage.screenshot()
      await page.addStyleTag({ content: '#lsn-prayer .stage canvas { visibility: hidden !important }' })
      await page.waitForTimeout(100)
      const bare = await stage.screenshot()
      if (SHOTS) fs.writeFileSync(path.join(SHOTS, `painted-${pose}-bare.png`), bare)
      const want = await figureBox(page, fs.readFileSync(path.join(REF, ref)), bare, [[0, 576, 812, 702]])
      const got = await figureBox(page, ours, bare, [[0, 576, 812, 702]])
      // in the stage's CSS pixels (the shots are at twice the size)
      const d = want.map((v, i) => Math.abs(v - got[i]) / 2)
      lines.push(`(a) ${pose}: the model's box ${want.map((v) => v / 2).join(',')} ours ${got.map((v) => v / 2).join(',')} (css px), off ${d.map((v) => v.toFixed(1)).join('/')}`)
      for (const v of d) expect(v, `${pose}: the figure's box against ${ref}`).toBeLessThanOrEqual(12)
      if (SHOTS) fs.writeFileSync(path.join(SHOTS, `painted-${pose}-406x351.png`), ours)
    }
    if (SHOTS) fs.appendFileSync(path.join(SHOTS, 'painted.txt'), `${lines.join('\n')}\n`)
  })

  test('(a) the other poses on the rug, (c) the forehead inside the painted rug', async ({ page }) => {
    const rug = rugWorld(1.44, 0.26)
    const zs = [rug[0][2], rug[2][2]], xs = [rug[0][0], rug[1][0]]
    const inRug = (p: number[]) => p[0] >= Math.min(...xs) && p[0] <= Math.max(...xs) && p[2] >= zs[0] && p[2] <= zs[1]
    const lines: string[] = []
    for (const [step, pose] of [[4, 'stand'], [6, 'ruku'], [8, 'sujud'], [9, 'sit'], [13, 'tashahhud'], [16, 'taslim']] as const) {
      await openPainted(page, step)
      await page.waitForTimeout(400)
      const r = await probe(page, rug)
      const errs = r.corners.map((c, i) => Math.hypot(c[0] - COURT.rugPx[i][0], c[1] - COURT.rugPx[i][1]))
      for (const e of errs) expect(e, `${pose}: rug corner`).toBeLessThanOrEqual(12)
      const bg = backgroundFor(r.win, r.stage.w)
      expect(r.stage.bgPos.split(' ').map(parseFloat)).toEqual(bg.position.split(' ').map((v) => expect.closeTo(parseFloat(v), 1)))
      for (const s of ['R', 'L'] as const) expect(inRug(r.feet[s].ball), `${pose}: ${s} foot on the rug`).toBe(true)
      if (pose === 'sujud') expect(inRug(r.headLow), '(c) the forehead inside the painted rug').toBe(true)
      lines.push(`${pose}: corners ${errs.map((e) => e.toFixed(2)).join('/')} px, window ${Math.round(r.win.x0)},${Math.round(r.win.y0)} ${Math.round(r.win.w)}×${Math.round(r.win.h)}${pose === 'sujud' ? `, forehead z ${r.headLow[2].toFixed(3)} in [${zs.map((z) => z.toFixed(3)).join(', ')}]` : ''}`)
      await shot(page, `painted-${DEVICES[0].key}-ar-day-${pose}`)
    }
    if (SHOTS) fs.appendFileSync(path.join(SHOTS, 'painted.txt'), `(a, c) ${lines.join('\n  ')}\n`)
  })

  test('(b) every frame of a move: the painting on the camera’s window, moving smoothly, the feet on the rug', async ({ page }) => {
    await page.addInitScript(() => ((window as unknown as { __snap: boolean }).__snap = false))
    await open(page, DEVICES[0], 'ar', 'day', 'prayer', 4, { prayer: 'fajr', probe: true, still: false })
    await page.waitForTimeout(1500)
    const rug = rugWorld(1.44, 0.26)
    await page.evaluate(() => {
      type Cam = { view: { offsetX: number; offsetY: number; width: number; height: number } | null }
      const P = (window as unknown as { __lessonProbe: { companion(): { camera: Cam; measure(): { feet: Record<'R' | 'L', { B: { x: number; z: number } }> } } } }).__lessonProbe
      const w = window as unknown as { __frames: number[][] }
      w.__frames = []
      const t0 = performance.now()
      const tick = () => {
        const c = P.companion()
        const v = c.camera.view!
        const st = document.querySelector('#lsn-prayer .stage') as HTMLElement
        const cs = getComputedStyle(st)
        const [bw] = cs.backgroundSize.split(' ').map(parseFloat)
        const [bx, by] = cs.backgroundPosition.split(' ').map(parseFloat)
        // the painting's window read back from its CSS alone (its scale from its drawn width), beside the camera's
        const kb = bw / 2336
        const m = c.measure()
        w.__frames.push([v.offsetX, v.offsetY, v.width, -bx / kb, -by / kb, st.clientWidth / kb, m.feet.R.B.x, m.feet.R.B.z, m.feet.L.B.x, m.feet.L.B.z])
        if (performance.now() - t0 < 4200) requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
    await page.locator('#lsn-prayer nav.stepper > .btn.primary').click()
    await page.waitForTimeout(1800)
    await page.locator('#lsn-prayer nav.stepper > .btn.primary').click() // rukuʿ → its rising
    await page.waitForTimeout(2600)
    const frames = await page.evaluate(() => (window as unknown as { __frames: number[][] }).__frames)
    expect(frames.length).toBeGreaterThan(60)
    const zs = [rug[0][2], rug[2][2]], xs = [rug[0][0], rug[1][0]]
    let worstBg = 0, worstStep = 0
    for (let i = 0; i < frames.length; i++) {
      const [ox, oy, ow, bx0, by0, bw0, rx, rz, lx, lz] = frames[i]
      worstBg = Math.max(worstBg, Math.abs(ox - bx0), Math.abs(oy - by0), Math.abs(ow - bw0))
      for (const [x, z] of [[rx, rz], [lx, lz]]) expect(x >= Math.min(...xs) && x <= Math.max(...xs) && z >= zs[0] && z <= zs[1], `frame ${i}: a foot off the rug`).toBe(true)
      if (i) worstStep = Math.max(worstStep, Math.abs(ox - frames[i - 1][0]), Math.abs(oy - frames[i - 1][1]), Math.abs(frames[i][2] - frames[i - 1][2]))
    }
    // the painting where the camera looks, to a pixel of the painting (about a third of a screen pixel)
    expect(worstBg, 'the painting on the camera’s window').toBeLessThanOrEqual(1.5)
    // smooth: no frame moves the window by more than 40 of the painting's pixels (about 12 on the screen)
    expect(worstStep, 'the window’s largest step between two frames').toBeLessThanOrEqual(40)
    if (SHOTS) fs.appendFileSync(path.join(SHOTS, 'painted.txt'), `(b) ${frames.length} frames: painting vs camera window ≤ ${worstBg.toFixed(2)} px of the painting, largest step ${worstStep.toFixed(1)}, feet on the rug in every frame\n`)
  })
})
