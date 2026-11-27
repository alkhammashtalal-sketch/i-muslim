// The full adhan inside the app (add-on 0072-add24 §1) on the times page, as the iPhone app shows it (Capacitor's
// platform «ios», the app's plugins answered in the page, as e2e/v2-0072-alerts.spec.ts): five buttons, each its own
// recording from our server, play and stop on the tap only, one at a time, giving way to a listen button; the source
// line under the times. Shots in ALERT_SHOTS when given.
//   BASE_URL=http://localhost:5199 ALERT_SHOTS=<dir> npx playwright test e2e/v2-0072-adhan-player.spec.ts --project mobile
import { expect, test, type Page } from '@playwright/test'
import { pastWelcome } from './past-welcome'

const SHOTS = process.env.ALERT_SHOTS ?? ''
const RIYADH = JSON.stringify({ lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', source: 'city', name: 'الرياض' })

async function asIosApp(page: Page) {
  await pastWelcome(page)
  await page.addInitScript((place) => {
    localStorage.setItem('muslim.place.v1', place)
    const w = window as unknown as Record<string, unknown>
    w.CapacitorCustomPlatform = { name: 'ios', plugins: {} }
    const answers: Record<string, Record<string, () => unknown>> = {
      // the iPhone's own player since add-on 0072-add248 (adhan-player.ts playNative): each preview asked is kept
      AlertSounds: {
        status: () => ({ ready: {} }),
        prepare: () => ({ ok: true }),
        channels: () => ({ ready: {} }),
        preview: (o?: unknown) => (((w.__previews as unknown[]) ??= []).push(o), { ok: true, seconds: 180 }),
        stopPreview: () => ((w.__stops = ((w.__stops as number) ?? 0) + 1), {}),
      },
      LocalNotifications: { checkPermissions: () => ({ display: 'granted' }), getPending: () => ({ notifications: [] }), cancel: () => ({}), schedule: () => ({ notifications: [] }), checkExactNotificationSetting: () => ({ exact_alarm: 'denied' }) },
      WidgetBridge: { read: () => ({ json: null }), write: () => ({}) },
    }
    w.Capacitor = {
      PluginHeaders: Object.entries(answers).map(([name, m]) => ({ name, methods: [...Object.keys(m).map((x) => ({ name: x, rtype: 'promise' })), { name: 'addListener', rtype: 'callback' }] })),
      nativePromise: async (plugin: string, method: string, o?: unknown) => (answers[plugin]?.[method] as ((o?: unknown) => unknown) | undefined)?.(o) ?? {},
      nativeCallback: () => 'cb',
    }
    // Every audio element the page makes, to read what it plays.
    const A = window.Audio
    const made: HTMLAudioElement[] = []
    w.__audios = made
    w.Audio = function (src?: string) {
      const a = new A(src)
      made.push(a)
      return a
    } as unknown as typeof Audio
  }, RIYADH)
}

/** What the app's native player was last asked to play (a file the app carries, or our server's recording), and how
 *  many times it was stopped. */
const adhanAudio = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __previews?: { name?: string; url?: string }[]; __stops?: number }
    const p = (w.__previews ?? []).at(-1)
    return p ? { src: p.name ?? new URL(p.url!, location.href).pathname, stops: w.__stops ?? 0, count: w.__previews!.length } : null
  })

test('five prayers, each its own adhan from the server, play and stop on the tap, one at a time', async ({ page }) => {
  await asIosApp(page)
  await page.goto('/today/times')
  for (const p of ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']) await expect(page.getByTestId(`adhan-${p}`)).toBeVisible()
  await expect(page.getByTestId('adhan-sunrise')).toHaveCount(0)
  // Arabic (add-on 0072-add160 §أ10): the sentence in Arabic is the link to the collection's page, with no Latin line
  // under it; the collection's name and mark are on the English page (below) and in «عن التطبيق».
  await expect(page.getByTestId('adhan-source').getByRole('link')).toHaveAttribute('href', 'https://archive.org/details/adhan.recordings.from.doha.qatar')
  expect(await page.getByTestId('adhan-source').innerText()).not.toMatch(/[A-Za-z]/)
  // Nothing plays by itself.
  expect(await adhanAudio(page)).toBeNull()
  if (SHOTS) {
    await page.locator('section.dt-rows').screenshot({ path: `${SHOTS}/times-adhan-ar.png` })
    await page.getByTestId('adhan-source').screenshot({ path: `${SHOTS}/times-adhan-source-ar.png` })
    await page.screenshot({ path: `${SHOTS}/times-page-ar.png`, fullPage: true })
  }

  const asr = page.getByTestId('adhan-asr')
  await expect(asr).toHaveAttribute('aria-label', 'استمع إلى أذان العصر')
  await asr.click()
  await expect(asr).toHaveAttribute('aria-pressed', 'true')
  await expect(asr).toHaveAttribute('aria-label', 'أوقف أذان العصر')
  // Asr's own recording (the full Doha adhan the app carries, or the server's file)
  expect((await adhanAudio(page))!.src).toMatch(/asr/)
  if (SHOTS) await page.locator('section.dt-rows').screenshot({ path: `${SHOTS}/times-adhan-playing-ar.png` })

  // Fajr while Asr plays: Asr stops, Fajr (the repaired one) plays.
  await page.getByTestId('adhan-fajr').click()
  await expect(asr).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByTestId('adhan-fajr')).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(async () => (await adhanAudio(page))?.src).toMatch(/fajr/)
  // The same tap again stops it.
  const stops = (await adhanAudio(page))!.stops
  await page.getByTestId('adhan-fajr').click()
  await expect(page.getByTestId('adhan-fajr')).toHaveAttribute('aria-pressed', 'false')
  await expect.poll(async () => (await adhanAudio(page))?.stops ?? 0).toBeGreaterThan(stops)
})

for (const width of [320, 390])
  test(`the source line at ${width} px (English): «Public Domain Mark 1.0» on one line, nothing past the screen`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await asIosApp(page)
    // the Latin line is the English page's (add-on 0072-add160 §أ10)
    await page.goto('/today/times?lang=en')
    await expect(page.getByTestId('adhan-source')).toContainText('Adhan Recordings from Doha, Qatar')
    const mark = page.getByTestId('adhan-source').getByText('Public Domain Mark 1.0', { exact: true })
    await expect(mark).toBeVisible()
    const box = (await mark.boundingBox())!
    const line = await mark.evaluate((el) => parseFloat(getComputedStyle(el).lineHeight) || 24)
    expect(box.height).toBeLessThan(line * 1.5)
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(width)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    if (SHOTS) await page.getByTestId('adhan-source').screenshot({ path: `${SHOTS}/times-adhan-source-${width}-en.png` })
  })

test('another sound started elsewhere (a listen button, a recitation) stops the adhan', async ({ page }) => {
  await asIosApp(page)
  await page.goto('/today/times')
  await page.getByTestId('adhan-dhuhr').click()
  await expect(page.getByTestId('adhan-dhuhr')).toHaveAttribute('aria-pressed', 'true')
  await page.evaluate(() => window.dispatchEvent(new Event('recitation-start')))
  await expect(page.getByTestId('adhan-dhuhr')).toHaveAttribute('aria-pressed', 'false')
  await page.getByTestId('adhan-isha').click()
  await expect(page.getByTestId('adhan-isha')).toHaveAttribute('aria-pressed', 'true')
  await page.evaluate(() => window.dispatchEvent(new Event('listen-start')))
  await expect(page.getByTestId('adhan-isha')).toHaveAttribute('aria-pressed', 'false')
})

test('in a browser (not the app) the times page has no adhan buttons', async ({ page }) => {
  await page.addInitScript((place) => localStorage.setItem('muslim.place.v1', place), RIYADH)
  await page.goto('/today/times')
  await expect(page.locator('.dt-time').first()).toBeVisible()
  await expect(page.getByTestId('adhan-asr')).toHaveCount(0)
})
