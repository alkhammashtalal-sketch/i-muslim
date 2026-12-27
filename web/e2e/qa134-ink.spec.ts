// QA gate (د) before 1.3.4 (40): the new surfaces of add-ons 0072-add284 and 0072-add280 centred by their ink (CLAUDE.md
// §8, Talal 3 Dec 09:43: the gap above and under the ink within 1.5 px or 4 % of the frame's height; the centred ones the
// same at their start and end), in ar, en, a third right-to-left (ur) and left-to-right (fr) language, at 390 px:
//   «الأذان يُسمع دائمًا» in the settings: the per-prayer choices, «اسمح بالمنبّه», «جرّب الآن», «فحص الأذان» (its marks
//   and its buttons);
//   «أهدافي»: the list (the tick, «أضف تذكيرًا» under each goal (add286 §5, was the bell), «أضف هدفًا», «تعديل»), and a goal's reminder sheet with two times (the
//   segments, the times, «أضف وقتًا», the remove buttons) and its sounds row.
// The iPhone app as e2e/v2-0072-adhan-settings.spec.ts shows it (Capacitor's platform «ios», the plugins answered here).
// The measure is names283-time-light.spec.ts's inkCentred (each frame shot with and without its text; the pixels that
// differ are the ink). Read only: nothing of the app changes. On ff41753b6 the hard tests fail in the four languages
// (the numbers in relay/w1/0072-review-queue/r134/qa.md); the report-only test gives the same kinds of frames of 1.3.3.
//   BASE_URL=http://localhost:4173 npx playwright test e2e/qa134-ink.spec.ts --project mobile
import { expect, test, type Locator, type Page } from '@playwright/test'
import { pastWelcome } from './past-welcome'
import { openSettings } from './helpers/look'

test.skip(({ isMobile }) => !isMobile, 'phone width: the mobile project')
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
// the preview carries the app's CSP (style-src 'self'): the measure's one style tag needs it bypassed
// the page is told the browser's own language, as on a phone: a time field is drawn in it, and centred by it (goals-286.spec.ts)
test.use({ locale: process.env.CI ? 'en-US' : 'ar', serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })

const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }

async function asIosApp(page: Page, lang: string, goals: unknown[] = []) {
  await pastWelcome(page)
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.addInitScript(
    ([l, place, goals]) => {
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: l, content: l, fontSize: 'md', simple: false }))
      localStorage.setItem('muslim.place.v1', JSON.stringify(place))
      if ((goals as unknown[]).length) localStorage.setItem('muslim.goals.v1', JSON.stringify(goals))
      const answers: Record<string, Record<string, (o: unknown) => unknown>> = {
        AlertSounds: {
          status: () => ({ ready: {} }),
          prepare: () => ({ ok: true }),
          channels: () => ({ ready: {} }),
          timeSensitive: () => ({ setting: 'disabled' }),
          diagnose: () => ({ sound: 'enabled' }),
          voices: () => ({ voices: [] }),
          preview: () => ({ ok: true }),
          stopPreview: () => ({}),
          openSettings: () => ({}),
        },
        // iOS 26 with AlarmKit not yet allowed: «اسمح بالمنبّه» shows, and «فحص الأذان» has ✓, ✗ and – rows with buttons.
        AdhanAlarm: {
          available: () => ({ supported: true, auth: 'notDetermined', scheduled: 0 }),
          configure: () => ({ ok: true, scheduled: 0 }),
          check: () => ({ items: [] }),
        },
        FajrAlarm: { available: () => ({ supported: false, auth: 'notDetermined', on: false, scheduled: 0 }) },
        GoalReminders: {
          configure: () => ({}),
          store: () => ({ scheduled: 0 }),
          setAlarms: () => ({ ids: [] }),
          alarmStatus: () => ({ supported: true, auth: 'authorized' }),
          exactStatus: () => ({ exact: true }),
        },
        LocalNotifications: {
          checkPermissions: () => ({ display: 'granted' }),
          requestPermissions: () => ({ display: 'granted' }),
          getPending: () => ({ notifications: [] }),
          cancel: () => ({}),
          schedule: (o) => ({ notifications: (o as { notifications: { id: number }[] }).notifications.map((n) => ({ id: n.id })) }),
          checkExactNotificationSetting: () => ({ exact_alarm: 'granted' }),
        },
        WidgetBridge: { read: () => ({ json: null }), write: () => ({}) },
      }
      const w = window as unknown as Record<string, unknown>
      w.CapacitorCustomPlatform = { name: 'ios', plugins: {} }
      w.Capacitor = {
        PluginHeaders: Object.entries(answers).map(([name, m]) => ({ name, methods: [...Object.keys(m).map((x) => ({ name: x, rtype: 'promise' })), { name: 'addListener', rtype: 'callback' }] })),
        nativePromise: async (plugin: string, method: string, options: unknown) => answers[plugin]?.[method]?.(options) ?? {},
        nativeCallback: () => 'cb',
      }
    },
    [lang, RIYADH, goals] as const,
  )
}

/** names283-time-light.spec.ts inkCentred, as it is (a spec file cannot be imported without its tests). */
type Ink = { label: string; above: number; under: number; start: number; end: number; h: number; w: number; off: boolean }
async function inkCentred(page: Page, frames: Locator, axes: 'y' | 'both' = 'y') {
  const bad: string[] = []
  const all: Ink[] = []
  for (const f of await frames.all()) {
    if (!(await f.isVisible())) continue
    await f.evaluate((x) => x.scrollIntoView({ block: 'center' }))
    await page.waitForTimeout(80)
    const bb = await f.boundingBox()
    if (!bb || bb.height < 8) continue
    const clip = { x: Math.floor(bb.x) - 2, y: Math.floor(bb.y) - 2, width: Math.ceil(bb.x + bb.width) - Math.floor(bb.x) + 4, height: Math.ceil(bb.y + bb.height) - Math.floor(bb.y) + 4 }
    const a = await page.screenshot({ clip, animations: 'disabled' })
    await f.evaluate((x) => x.setAttribute('data-ink-off', ''))
    const tag = await page.addStyleTag({ content: '[data-ink-off], [data-ink-off] * { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important; caret-color: transparent !important }' })
    const b = await page.screenshot({ clip, animations: 'disabled' })
    await tag.evaluate((x) => x.remove())
    await f.evaluate((x) => x.removeAttribute('data-ink-off'))
    const r = await page.evaluate(
      async ([a, b]) => {
        const load = (src: string) => new Promise<HTMLImageElement>((ok) => Object.assign(new Image(), { onload() { ok(this as HTMLImageElement) }, src }))
        const [ia, ib] = await Promise.all([load(a), load(b)])
        const px = (im: HTMLImageElement) => {
          const c = Object.assign(document.createElement('canvas'), { width: im.naturalWidth, height: im.naturalHeight })
          const g = c.getContext('2d')!
          g.drawImage(im, 0, 0)
          return g.getImageData(0, 0, c.width, c.height)
        }
        const da = px(ia)
        const db = px(ib)
        const diff = new Float32Array(da.width * da.height)
        let max = 0
        for (let k = 0; k < diff.length; k++) {
          const i = k * 4
          diff[k] = Math.abs(da.data[i] - db.data[i]) + Math.abs(da.data[i + 1] - db.data[i + 1]) + Math.abs(da.data[i + 2] - db.data[i + 2])
          max = Math.max(max, diff[k])
        }
        const th = Math.max(60, max / 3)
        let first = -1
        let last = -1
        let left = da.width
        let right = -1
        for (let y = 0; y < da.height; y++)
          for (let x = 0; x < da.width; x++)
            if (diff[y * da.width + x] > th) {
              if (first < 0) first = y
              last = y
              left = Math.min(left, x)
              right = Math.max(right, x)
            }
        return { w: da.width, first, last, left, right }
      },
      [`data:image/png;base64,${a.toString('base64')}`, `data:image/png;base64,${b.toString('base64')}`] as const,
    )
    if (r.first < 0) continue
    const s = r.w / clip.width
    const above = r.first / s - (bb.y - clip.y)
    const under = bb.y + bb.height - (clip.y + (r.last + 1) / s)
    const start = r.left / s - (bb.x - clip.x)
    const end = bb.x + bb.width - (clip.x + (r.right + 1) / s)
    const tol = Math.max(1.5, 0.04 * bb.height)
    const label = ((await f.innerText().catch(() => '')) || (await f.inputValue().catch(() => '')) || (await f.getAttribute('aria-label')) || (await f.getAttribute('class')) || '').trim().replace(/\s+/g, ' ').slice(0, 24)
    const offY = Math.abs(above - under) > tol + 1e-6
    const offX = axes === 'both' && Math.abs(start - end) > Math.max(1.5, 0.04 * bb.width) + 1e-6
    all.push({ label, above, under, start, end, h: Math.round(bb.height), w: Math.round(bb.width), off: offY || offX })
    if (offY) bad.push(`${label}: above/under ${above.toFixed(1)}/${under.toFixed(1)} px in ${Math.round(bb.height)}`)
    if (offX) bad.push(`${label}: start/end ${start.toFixed(1)}/${end.toFixed(1)} px in ${Math.round(bb.width)}`)
  }
  return { bad, all }
}

/** Measures each group, prints one line per frame (the gate's numbers), and gathers what is off. */
async function measure(page: Page, what: string, groups: [string, Locator, 'y' | 'both'][]) {
  const bad: string[] = []
  let n = 0
  let worst = 0
  for (const [name, loc, axes] of groups) {
    const r = await inkCentred(page, loc, axes)
    n += r.all.length
    for (const x of r.all) {
      worst = Math.max(worst, Math.abs(x.above - x.under))
      console.log(`INK ${what} ${name} «${x.label}» y ${x.above.toFixed(2)}/${x.under.toFixed(2)} x ${x.start.toFixed(2)}/${x.end.toFixed(2)} in ${x.w}×${x.h}${x.off ? ' OFF' : ''}`)
    }
    bad.push(...r.bad.map((b) => `${name}: ${b}`))
  }
  console.log(`INK ${what}: ${n} frames, worst |above−under| ${worst.toFixed(2)} px, ${bad.length} off`)
  return { n, bad }
}

const LANGS = ['ar', 'en', 'ur', 'fr'] as const
const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

for (const lang of LANGS) {
  test(`qa134 ink: «الأذان يُسمع دائمًا» and «فحص الأذان» (${lang}, 390)`, async ({ page }) => {
    test.skip(process.platform === 'linux', 'the ink is measured with the Mac\'s font engine (Linux draws it 1.5–2 px off)')
    await asIosApp(page, lang)
    await page.goto('/')
    await openSettings(page)
    const sec = page.getByTestId('adhan-settings')
    await expect(sec).toBeVisible()
    await expect(sec.getByTestId('adhan-always-allow')).toBeVisible()
    const check = sec.getByTestId('adhan-check')
    await expect(check.locator('.adhan-check-row').first()).toBeVisible()
    const r = await measure(page, `${lang} adhan`, [
      ['per-prayer', sec.locator('[data-testid^="adhan-simple-"] .segmented button'), 'both'],
      ['allow', sec.getByTestId('adhan-always-allow'), 'both'],
      ['try', sec.getByTestId('adhan-try'), 'y'],
      ['check-again', check.getByTestId('adhan-check-again'), 'y'],
      ['check-mark', check.locator('.adhan-check-mark'), 'both'],
      ['check-fix', check.locator('.adhan-check-fix'), 'y'],
    ])
    expect(r.n).toBeGreaterThan(10)
    expect(r.bad, `${lang}: off the middle by their ink`).toEqual([])
  })

  test(`qa134 ink: «أهدافي», a reminder with two times and its sounds (${lang}, 390)`, async ({ page }) => {
    test.skip(process.platform === 'linux', 'the ink is measured with the Mac\'s font engine (Linux draws it 1.5–2 px off)')
    const d = today()
    const goals = [
      { id: 'gqa1', title: lang === 'ar' || lang === 'ur' ? 'قراءة جزء' : 'Read a juz', createdAt: d, doneDays: [], target: 40, reminder: { on: true, times: ['10:00', '11:00'], repeat: 'daily', weekdays: [], start: d, span: { kind: 'none' }, style: 'notification', sound: 'calm', message: '', slot: 0 } },
      { id: 'gqa2', title: lang === 'ar' || lang === 'ur' ? 'الصدقة' : 'Charity', createdAt: d, doneDays: [d], target: 30 },
    ]
    await asIosApp(page, lang, goals)
    await page.goto('/today/goals')
    const list = page.locator('.dt-goals')
    await expect(list.locator('.dt-goal')).toHaveCount(2)
    // add286 §5: «أضف تذكيرًا» (or the reminder's times once on) written under each goal, in place of the bell
    await expect(list.getByTestId('goal-remind')).toHaveCount(2)
    const a = await measure(page, `${lang} goals`, [
      ['tick', list.locator('.dt-goal-tick'), 'both'],
      ['remind', list.getByTestId('goal-remind'), 'both'],
      ['add-goal', page.locator('.dt-btn-wide'), 'both'],
      ['edit', page.locator('.dt-textbtn'), 'y'],
    ])
    await list.getByTestId('goal-remind').first().click()
    const sheet = page.getByTestId('goal-reminder')
    await expect(sheet).toBeVisible()
    await expect(sheet.getByTestId('goal-reminder-time-1')).toBeVisible()
    await page.waitForTimeout(400)
    const b = await measure(page, `${lang} sheet`, [
      ['segments', sheet.locator('.segmented button'), 'both'],
      ['time', sheet.locator('input.gr-field[type=time]'), 'y'],
      ['remove-time', sheet.locator('.gr-remove'), 'both'],
      ['add-time', sheet.getByTestId('goal-time-add'), 'y'],
      ['sound', sheet.locator('.sound-pick'), 'y'],
      ['sound-listen', sheet.locator('.sound-listen'), 'y'],
    ])
    expect(a.n + b.n).toBeGreaterThan(12)
    expect([...a.bad, ...b.bad], `${lang}: off the middle by their ink`).toEqual([])
  })
}

// The same kinds of frames that were there before 1.3.4, measured the same way and only reported (the gate's line between
// a new failure and an old one): the settings' other segmented choices and sound rows (AlertSettings, StorySettings,
// SoundRows), and «أهدافي»'s «أضف هدفًا» and «عدّل الأهداف». Run against the 1.3.3 preview too.
for (const lang of LANGS) {
  test(`qa134 ink, report only: the frames of the same kinds before 1.3.4 (${lang}, 390)`, async ({ page }) => {
    const d = today()
    await asIosApp(page, lang, [{ id: 'gqa2', title: 'x', createdAt: d, doneDays: [d], target: 30 }])
    await page.goto('/')
    await openSettings(page)
    const dlg = page.getByRole('dialog').last()
    await expect(dlg).toBeVisible()
    await page.waitForTimeout(800)
    await measure(page, `${lang} base-settings`, [
      ['segments', dlg.locator('.segmented button:not([data-testid^="adhan-simple-"])'), 'both'],
      ['sound', dlg.locator('.sound-pick'), 'y'],
      ['sound-listen', dlg.locator('.sound-listen'), 'y'],
    ])
    await page.goto('/today/goals')
    await expect(page.locator('.dt-btn-wide').first()).toBeVisible()
    await measure(page, `${lang} base-goals`, [
      ['add-goal', page.locator('.dt-btn-wide'), 'both'],
      ['edit', page.locator('.dt-textbtn'), 'y'],
    ])
  })
}
