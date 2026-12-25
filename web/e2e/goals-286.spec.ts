// «أهدافي»: the way to a reminder from home (add-on 0072-add286 §5; Talal on build 40: «أهدافي … ما تغير فيها شيء»): add280
// was in build 40, but its one way in was a bare bell beside a goal that already existed. Now, as the iPhone app shows it
// (Capacitor's platform «ios», the plugins answered here, as e2e/qa134-ink.spec.ts does), in ar, en, ur and fr at 390:
//   home → the «أهدافي» card of «يومك» (app only) → «أضف تذكيرًا» → a goal of any name → its reminder opens, on → a second time → four weeks
//   → the alert's name and the goal's details → back on the page: the reminder's times and end under the goal, its
//   details under its name; and the notifications handed to the system carry the name as title and the details as body.
// Every new frame is centred by its ink (CLAUDE.md §8): «أضف تذكيرًا» at the head and under the goal, the save
// buttons, the weeks' choice and its number. The measure is qa134-ink.spec.ts's inkCentred, as it is.
//   BASE_URL=http://localhost:4173 npx playwright test e2e/goals-286.spec.ts --project mobile
import { expect, test, type Locator, type Page } from '@playwright/test'
import { pastWelcome } from './past-welcome'

test.skip(({ isMobile }) => !isMobile, 'phone width: the mobile project')
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true, viewport: { width: 390, height: 844 } })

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
          schedule: () => {
            throw new Error('the iPhone hands its plan to AlertPlan, never to the plugin')
          },
          checkExactNotificationSetting: () => ({ exact_alarm: 'granted' }),
        },
        // The iPhone's plan (alert-plan-ios.ts, AlertPlan.swift; b76322bcd, Talal 7 Dec): the whole set in one apply, in
        // place of the one before. Refused as AlertPlan.swift's `wanted` refuses: no whole, non-negative id or no numeric
        // extra.at. What reaches the system is kept for the test to read.
        AlertPlan: {
          apply: (o) => {
            const ns = (o as { notifications: { id?: unknown; title: string; body: string; extra?: { at?: unknown; kind?: string } }[] }).notifications
            const ok = ns.filter((n) => Number.isInteger(n.id) && (n.id as number) >= 0 && Number.isFinite(n.extra?.at))
            if (ok.length !== ns.length) throw new Error(`AlertPlan would refuse ${ns.length - ok.length}`)
            ;(window as unknown as { __scheduled?: unknown[] }).__scheduled = ns.map((x) => ({ title: x.title, body: x.body, kind: x.extra?.kind }))
            return { added: ok.length, removed: 0, kept: 0, dropped: 0, migrated: 0, silenced: 0, refused: 0 }
          },
          log: () => ({ text: '', count: 0 }),
          late: () => ({ count: 0, maxSec: 0 }),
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

async function measure(page: Page, what: string, groups: [string, Locator, 'y' | 'both'][]) {
  const bad: string[] = []
  let n = 0
  for (const [name, loc, axes] of groups) {
    const r = await inkCentred(page, loc, axes)
    n += r.all.length
    for (const x of r.all) console.log(`INK ${what} ${name} «${x.label}» y ${x.above.toFixed(2)}/${x.under.toFixed(2)} x ${x.start.toFixed(2)}/${x.end.toFixed(2)} in ${x.w}×${x.h}${x.off ? ' OFF' : ''}`)
    bad.push(...r.bad.map((b) => `${name}: ${b}`))
  }
  return { n, bad }
}

const WORDS = {
  ar: { name: 'اتصل بأمي', note: 'اسألها عن موعد الطبيب', alert: 'مكالمة أمي' },
  en: { name: 'Call my mother', note: 'Ask about the doctor’s appointment', alert: 'Call mum' },
  ur: { name: 'امی کو فون کریں', note: 'ڈاکٹر کی ملاقات کا پوچھیں', alert: 'امی کا فون' },
  fr: { name: 'Appeler ma mère', note: 'Demander l’heure du médecin', alert: 'Appel maman' },
} as const

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { hist: unknown[] }
    w.hist = []
    const real = CSSStyleDeclaration.prototype.setProperty
    CSSStyleDeclaration.prototype.setProperty = function (n: string, v: string | null, i?: string) {
      const el = document.querySelector<HTMLInputElement>('input.gr-field[type=time]')
      if (el && el.style === this && n === 'padding-top') {
        const cs = getComputedStyle(el)
        const g = document.createElement('canvas').getContext('2d')!
        g.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
        const text = new Intl.DateTimeFormat(`${navigator.language}-u-nu-latn`, { hour: 'numeric', minute: '2-digit' }).format(new Date(2000, 0, 1, 8, 30))
        const m = g.measureText(text)
        const r = el.getBoundingClientRect()
        w.hist.push({ at: Math.round(performance.now()), v, before: [cs.paddingTop, cs.paddingBottom], top: r.top, h: r.height, lh: cs.lineHeight, text, w: m.width, fa: m.fontBoundingBoxAscent, fd: m.fontBoundingBoxDescent, aa: m.actualBoundingBoxAscent, ad: m.actualBoundingBoxDescent, fonts: document.fonts.status, has: document.fonts.check(g.font, text), n: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family} ${f.weight} ${f.unicodeRange.slice(0, 12)}`) })
      }
      return real.call(this, n, v, i)
    }
  })
})
for (const lang of ['ar', 'en', 'ur', 'fr'] as const) {
  test(`goals286: from home to a free goal with two reminders and its details (${lang}, 390)`, async ({ page }) => {
    test.setTimeout(180_000)
    const w = WORDS[lang]
    await asIosApp(page, lang)
    await page.goto('/')
    // home: «أهدافي» as a card of «يومك» in the app, its line saying the reminders are there (its tile stays folded
    // behind «كل الاختصارات», in the locked first screen)
    const card = page.getByTestId('yd-goals')
    await card.scrollIntoViewIfNeeded()
    await expect(card).toContainText(lang === 'ar' ? 'تذكيرات' : lang === 'en' ? 'Reminders' : lang === 'fr' ? 'rappels' : 'یاد دہانیاں')
    await card.click()
    await expect(page).toHaveURL(/\/today\/goals/)
    // the head of «أهدافي»: «أضف تذكيرًا», with its line, before any goal exists
    const start = page.getByTestId('goal-remind-new')
    await expect(start).toBeVisible()
    const a = await measure(page, `${lang} head`, [['remind-new', start, 'y']])
    await start.click()
    // a goal of any name, named here, then its reminder
    await page.getByTestId('goal-name').fill(w.name)
    const save = page.getByTestId('goal-save')
    await expect(page.getByTestId('goal-save-remind')).toHaveCount(0)
    // the sheet up and still before its frames are shot (a frame shot while it slides is not its ink)
    await page.waitForTimeout(800)
    const b = await measure(page, `${lang} name`, [['save', save, 'y']])
    await save.click()
    const sheet = page.getByTestId('goal-reminder')
    await expect(sheet).toBeVisible()
    // on from the start: the person asked for a reminder
    await expect(sheet.getByTestId('goal-reminder-on')).toHaveAttribute('aria-checked', 'true')
    await sheet.getByTestId('goal-reminder-time-0').fill('08:30')
    await sheet.getByTestId('goal-time-add').click()
    await sheet.getByTestId('goal-reminder-time-1').fill('20:15')
    await sheet.getByTestId('goal-span-days').click()
    await sheet.getByTestId('goal-unit-weeks').click()
    await sheet.getByTestId('goal-span-count').fill('4')
    await sheet.getByTestId('goal-style-alarm').click()
    await sheet.getByTestId('goal-reminder-message').fill(w.alert)
    await sheet.getByTestId('goal-reminder-note').fill(w.note)
    await page.waitForTimeout(800)
    const c = await measure(page, `${lang} sheet`, [
      ['segments', sheet.locator('.segmented button'), 'both'],
      ['count', sheet.getByTestId('goal-span-count'), 'y'],
      ['time', sheet.locator('input.gr-field[type=time]'), 'y'],
      ['add-time', sheet.getByTestId('goal-time-add'), 'y'],
    ])
    // PROBE: what the time field holds and what the app wrote on it
    console.log(`PROBE ${lang} history ${JSON.stringify(await page.evaluate(() => (window as unknown as { hist: unknown[] }).hist))}`)
    const probe = async (label: string) => {
      const f = sheet.getByTestId('goal-reminder-time-0')
      const o = await f.evaluate((el: HTMLInputElement) => {
        const cs = getComputedStyle(el)
        const g = document.createElement('canvas').getContext('2d')!
        g.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
        const m = g.measureText('8:30 AM')
        const r = el.getBoundingClientRect()
        return { inline: el.getAttribute('style'), pad: [cs.paddingTop, cs.paddingBottom], lh: cs.lineHeight, fs: cs.fontSize, ff: cs.fontFamily, disp: cs.display, ai: cs.alignItems, h: r.height, top: r.top, dpr: devicePixelRatio, fa: m.fontBoundingBoxAscent, fd: m.fontBoundingBoxDescent, aa: m.actualBoundingBoxAscent, ad: m.actualBoundingBoxDescent, lang: navigator.language, box: cs.boxSizing, minh: cs.minHeight }
      })
      console.log(`PROBE ${lang} ${label} ${JSON.stringify(o)}`)
      const ink = await inkCentred(page, f, 'y')
      console.log(`PROBE ${lang} ${label} ink ${JSON.stringify(ink.all)}`)
      if (process.env.SHOTS) await f.screenshot({ path: `${process.env.SHOTS}/time-${lang}-${label}.png` })
    }
    await probe('as it is')
    await sheet.getByTestId('goal-reminder-time-0').evaluate((el: HTMLElement) => { for (const p of ['padding-top', 'padding-right', 'padding-bottom', 'padding-left']) el.style.removeProperty(p) })
    await probe('no nudge')
    await sheet.getByTestId('goal-reminder-time-0').evaluate((el: HTMLElement) => el.style.setProperty('line-height', '32px', 'important'))
    await probe('line 32')
    // kept with the goal: two times, four weeks (as 28 days), an alarm, the name, the details
    const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('muslim.goals.v1') ?? '[]'))
    expect(kept).toHaveLength(1)
    expect(kept[0]).toMatchObject({ title: w.name, note: w.note, reminder: { on: true, times: ['08:30', '20:15'], span: { kind: 'days', n: 28, weeks: true }, style: 'alarm', message: w.alert } })
    await page.getByRole('dialog').last().getByRole('button').first().click()
    await expect(sheet).toBeHidden()
    // the page: the details under the name, the times and the end under the goal
    const row = page.locator('.dt-goal').first()
    await expect(row.locator('.dt-goal-note')).toHaveText(w.note)
    const remind = row.getByTestId('goal-remind')
    await expect(remind).toContainText('·')
    const d = await measure(page, `${lang} list`, [['remind', remind, 'both']])
    // the alerts handed to the system in the plan's last set: the name the person wrote above, the details as the body
    await expect
      .poll(() =>
        page.evaluate(() => {
          const sent = ((window as unknown as { __scheduled?: { title: string; body: string; kind?: string }[] }).__scheduled ?? []).filter((x) => x.kind === 'goal')
          return [...new Set(sent.map((x) => `${x.title} | ${x.body}`))]
        }),
      )
      .toEqual([`${w.alert} | ${w.note}`])
    const all = [...a.bad, ...b.bad, ...c.bad, ...d.bad]
    expect(a.n + b.n + c.n + d.n).toBeGreaterThan(8)
    expect(all, `${lang}: off the middle by their ink`).toEqual([])
  })

  test(`goals286: «احفظ وأضف تذكيرًا» beside «أضف», and «أضف تذكيرًا» under a goal without one (${lang}, 390)`, async ({ page }) => {
    const d = new Date()
    const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    await asIosApp(page, lang, [{ id: 'g1', title: WORDS[lang].name, createdAt: day, doneDays: [], target: 40 }])
    await page.goto('/today/goals')
    const remind = page.getByTestId('goal-remind')
    await expect(remind).toHaveCount(1)
    await page.getByTestId('goal-add').click()
    const both = page.getByTestId('goal-save-remind')
    await page.getByTestId('goal-name').fill('x')
    await page.waitForTimeout(800)
    const r = await measure(page, `${lang} add`, [
      ['save', page.getByTestId('goal-save'), 'y'],
      ['save-remind', both, 'y'],
    ])
    await both.click()
    await expect(page.getByTestId('goal-reminder')).toBeVisible()
    await expect(page.getByTestId('goal-reminder-on')).toHaveAttribute('aria-checked', 'true')
    expect(r.bad, `${lang}: off the middle by their ink`).toEqual([])
  })
}
