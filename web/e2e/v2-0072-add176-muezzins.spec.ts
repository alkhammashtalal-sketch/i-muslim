// Add-on 0072-add176 §٢, with add-on 0072-add178 §١ (1.3 is released with one complete muezzin, Doha; the second and
// third wait for 1.3.1): every complete muezzin × each of the five prayers, as the iPhone app does it (the web app with
// Capacitor's platform set to «ios» and the app's plugins answered here, as e2e/v2-0072-adhan-settings.spec.ts does):
//   - the right file is fetched: Fajr the muezzin's own Fajr recording (with «الصلاة خير من النوم»), the four his ordinary
//     one; «مطلع الأذان» its clip, «الأذان كاملًا» also its alarm file;
//   - its fingerprint is the manifest's (the SHA-256 handed to AlertSounds.prepare, and the hash in the local name), and
//     the file the app serves at that path has that SHA-256;
//   - the prayer's notification carries that file and the prayer's own name;
//   - and every other prayer's carries its own: Fajr never the four's file, the four never Fajr's;
//   - Egypt stays hidden (`approved: false`, add-on 0072-add178 §١): never offered, never fetched.
// Since (read again 24 Dec 2026, the gate's run 51572378105): decision 425 (Talal 1 Dec) offers the muezzins of the Two
// Holy Mosques by name; add-on 0072-add275 (2 Dec) makes Fajr's clip «الصلاة خير من النوم» alone, its own file; add-on
// 0072-add284 (4 Dec) rings the adhan for a prayer with no choice of its own, so the five fetch their clips together.
// A complete muezzin is read from the server's manifest: approved clips and full files for all five prayers. Heavy (one
// app load per pair): runs in the heavy slot, not by the light agents.
//   BASE_URL=http://localhost:4141 npx playwright test e2e/v2-0072-add176-muezzins.spec.ts --project mobile
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { MUEZZIN_INFO } from '../src/native/muezzins'
import type { Muezzin } from '../src/native/adhan-prefs'
import { pastWelcome } from './past-welcome'
import { openSettings } from './helpers/look'

type File = { path: string; sha256: string; seconds: number }
type Entry = { id: string; approved: boolean; files: { ios?: File; android?: File } }
const MANIFEST = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../public/sounds/manifest.json'), 'utf8')) as { v: 1; sounds: Entry[] }

const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
type Prayer = (typeof PRAYERS)[number]
const NAME_AR: Record<Prayer, string> = { fajr: 'الفجر', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' }
const PLACE_AR: Record<string, string> = { doha: 'الدوحة', egypt: 'مصر' }
const nameOf = (z: string) => PLACE_AR[z] ?? MUEZZIN_INFO[z as Muezzin]!.ar

// The ids as web/src/native/adhan-sound.ts names them (Doha's those of 1.1–1.2; another muezzin's after two hyphens).
const fajrPart = (p: Prayer) => (p === 'fajr' ? 'fajr-' : '')
const shortId = (p: Prayer, z: string) => (z === 'doha' ? `adhan-${fajrPart(p)}short` : `adhan-${fajrPart(p)}short--${z}`)
const fullId = (p: Prayer, z: string) => (z === 'doha' ? `adhan-full-${p}` : `adhan-${fajrPart(p)}full--${z}`)
const alarmId = (p: Prayer, z: string) => (z === 'doha' ? `adhan-alarm-${p}` : `adhan-${fajrPart(p)}alarm--${z}`)
const entry = (id: string) => MANIFEST.sounds.find((s) => s.id === id && s.approved && s.files.ios)
const complete = (z: string) => PRAYERS.every((p) => entry(shortId(p, z)) && entry(fullId(p, z)) && entry(alarmId(p, z)))
const MUEZZINS = ['doha', ...new Set(MANIFEST.sounds.map((s) => /--([a-z]{3,12})$/.exec(s.id)?.[1]).filter((x): x is string => !!x))].filter(complete)
const localName = (id: string, f: File) => `muslim-${id}-${f.sha256.slice(0, 12)}${f.path.slice(f.path.lastIndexOf('.'))}`

type Call = { plugin: string; method: string; options: { id?: string; url?: string; sha256?: string; name?: string; notifications?: { title: string; body: string; sound?: string; extra: { kind: string } }[] } }

async function asIosApp(page: Page) {
  await pastWelcome(page)
  await page.addInitScript(() => {
    localStorage.setItem('muslim.welcome.v1', '1')
    localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: 'ar', content: 'ar', fontSize: 'md', simple: false }))
    localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }))
    // The five bells on, and the sound sheet already answered (add-on 0072-add172 §٣), so the settings open directly.
    localStorage.setItem('muslim.push.v1', JSON.stringify({ bells: ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'], ward: false }))
    localStorage.setItem('muslim.alertSound.v1', JSON.stringify({ prayer: 'system', asked: true }))
    const calls: unknown[] = []
    ;(window as unknown as { __calls: unknown[] }).__calls = calls
    const answers: Record<string, Record<string, (o: unknown) => unknown>> = {
      AlertSounds: {
        status: () => ({ ready: {} }),
        prepare: () => ({ ok: true }),
        channels: () => ({ ready: {} }),
        timeSensitive: () => ({ setting: 'notSupported' }),
        voices: () => ({ voices: [] }),
        preview: () => ({ ok: true }),
        stopPreview: () => ({}),
      },
      AdhanAlarm: { available: () => ({ supported: false, auth: 'notDetermined', scheduled: 0 }), configure: () => ({ ok: false, error: 'unsupported', scheduled: 0 }) },
      FajrAlarm: { available: () => ({ supported: false, auth: 'notDetermined', on: false, scheduled: 0 }) },
      LocalNotifications: {
        checkPermissions: () => ({ display: 'granted' }),
        requestPermissions: () => ({ display: 'granted' }),
        getPending: () => ({ notifications: [] }),
        cancel: () => ({}),
        schedule: (o) => ({ notifications: (o as { notifications: { id: number }[] }).notifications.map((n) => ({ id: n.id })) }),
        checkExactNotificationSetting: () => ({ exact_alarm: 'denied' }),
      },
      // The iPhone's plan (alert-plan-ios.ts, AlertPlan.swift; b76322bcd, 7 Dec): the whole set in one apply, never the
      // plugin's schedule. Refused as AlertPlan.swift's `wanted` refuses: no whole, non-negative id or no numeric extra.at.
      AlertPlan: {
        apply: (o) => {
          const ns = (o as { notifications: { id?: unknown; extra?: { at?: unknown } }[] }).notifications
          const ok = ns.filter((n) => Number.isInteger(n.id) && (n.id as number) >= 0 && Number.isFinite(n.extra?.at))
          if (ok.length !== ns.length) throw new Error(`AlertPlan would refuse ${ns.length - ok.length}`)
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
      nativePromise: async (plugin: string, method: string, options: unknown) => {
        // kept once it is answered: what the phone would refuse was never set
        const answer = answers[plugin]?.[method]?.(options) ?? {}
        calls.push({ plugin, method, options })
        return answer
      },
      nativeCallback: () => 'cb',
    }
  })
  await page.route('**/sounds/manifest.json', (r) => r.fulfill({ json: MANIFEST }))
}

const calls = (page: Page) => page.evaluate(() => (window as unknown as { __calls: unknown[] }).__calls) as Promise<Call[]>

// add-on 0072-add176 §٢ asked for two; add-on 0072-add178 §١ releases 1.3 with Doha alone
test('one complete muezzin at least, Doha (add-on 0072-add178 §١)', () => {
  expect(MUEZZINS.length).toBeGreaterThanOrEqual(1)
  expect(MUEZZINS).toContain('doha')
})

// Doha's Fajr: its own recording with «الصلاة خير من النوم» twice after the second «حي على الفلاح» (117.9–140.4 s,
// relay/w1/0072-review-queue/adhan-voices-1.3/report.md), the joined file kept as it is (add-on 0072-add178 §١): never
// one of the four's files, and longer than each by the tathwib's two sentences. Fajr's clip is that tathwib alone, cut
// from it (add-on 0072-add275), so never the opening takbirs the four share.
test("Doha's Fajr full adhan and alarm are Fajr's own file, with the tathwib's length; its clip its own, the four's one opening", () => {
  for (const kind of [fullId, alarmId]) {
    const fajr = entry(kind('fajr', 'doha'))!.files.ios!
    for (const p of PRAYERS.filter((x) => x !== 'fajr')) {
      const other = entry(kind(p, 'doha'))!.files.ios!
      expect(fajr.sha256, `${kind('fajr', 'doha')} ≠ ${kind(p, 'doha')}`).not.toBe(other.sha256)
      expect(fajr.seconds - other.seconds, `${kind('fajr', 'doha')} − ${kind(p, 'doha')}`).toBeGreaterThan(20)
    }
  }
  expect(new Set(PRAYERS.filter((x) => x !== 'fajr').map((p) => entry(shortId(p, 'doha'))!.files.ios!.sha256)).size).toBe(1)
})

test('every complete muezzin: his Fajr clip, full adhan and alarm are his Fajr recording’s own, under 30 s the clip', () => {
  for (const z of MUEZZINS)
    for (const kind of [shortId, fullId, alarmId]) {
      const fajr = entry(kind('fajr', z))!.files.ios!
      for (const p of PRAYERS.filter((x) => x !== 'fajr')) expect(fajr.sha256, `${kind('fajr', z)} ≠ ${kind(p, z)}`).not.toBe(entry(kind(p, z))!.files.ios!.sha256)
      if (kind === shortId) for (const p of PRAYERS) expect(entry(kind(p, z))!.files.ios!.seconds, kind(p, z)).toBeLessThan(30)
    }
})

test('Egypt stays hidden: every one of its files unapproved, so it is no complete muezzin (add-on 0072-add178 §١)', () => {
  const egypt = MANIFEST.sounds.filter((s) => s.id.endsWith('--egypt'))
  expect(egypt.length).toBeGreaterThan(0)
  expect(egypt.filter((s) => s.approved).map((s) => s.id)).toEqual([])
  expect(MUEZZINS).not.toContain('egypt')
})

for (const p of PRAYERS)
  test(`${p}: Egypt is not offered, and none of its files is fetched`, async ({ page }) => {
    await asIosApp(page)
    await page.goto('/')
    await openSettings(page)
    const sec = page.getByTestId('adhan-settings')
    await sec.getByTestId(`adhan-${p}`).click()
    const panel = sec.getByTestId(`adhan-${p}-panel`)
    for (const mode of ['short', 'full'] as const) {
      await panel.getByTestId(`adhan-${p}-mode-${mode}`).click()
      await expect(panel.getByTestId(`adhan-${p}-muezzin-doha`)).toBeVisible()
      await expect(panel.getByTestId(`adhan-${p}-muezzin-egypt`)).toHaveCount(0)
      await expect(panel.getByText(PLACE_AR.egypt, { exact: true })).toHaveCount(0)
    }
    const fetched = (await calls(page)).filter((c) => c.plugin === 'AlertSounds' && c.method === 'prepare').map((c) => c.options.id ?? '')
    expect(fetched.filter((id) => id.endsWith('--egypt'))).toEqual([])
  })

for (const z of MUEZZINS) {
  for (const p of PRAYERS) {
    for (const mode of ['short', 'full'] as const) {
      test(`${z} × ${p} (${mode}): the right file, its fingerprint, the notification`, async ({ page }) => {
        await asIosApp(page)
        await page.goto('/')
        await openSettings(page)
        const sec = page.getByTestId('adhan-settings')
        await sec.getByTestId(`adhan-${p}`).click()
        const panel = sec.getByTestId(`adhan-${p}-panel`)
        await panel.getByTestId(`adhan-${p}-mode-${mode}`).click()
        const pick = panel.getByTestId(`adhan-${p}-muezzin-${z}`)
        await expect(z === 'doha' ? pick : pick.locator('.muezzin-name')).toHaveText(nameOf(z))
        await pick.click()
        await expect(pick).toHaveAttribute('aria-checked', 'true')

        // Fetched: the clip, and for the full adhan the alarm file; Fajr's are the muezzin's own Fajr recording.
        const want = [shortId(p, z), ...(mode === 'full' ? [alarmId(p, z)] : [])]
        for (const id of want) {
          const f = entry(id)!.files.ios!
          await expect
            .poll(async () => (await calls(page)).filter((c) => c.plugin === 'AlertSounds' && c.method === 'prepare' && c.options.id === id).map((c) => [c.options.url?.endsWith(f.path), c.options.sha256, c.options.name]))
            .toContainEqual([true, f.sha256, localName(id, f)])
          // the file served at that path is the one the manifest fingerprints
          const served = await page.request.get(f.path)
          expect(served.ok(), f.path).toBe(true)
          expect(createHash('sha256').update(await served.body()).digest('hex'), f.path).toBe(f.sha256)
        }
        // The notifications ring the clips (no alarm here: AlarmKit answers unsupported, so the full adhan falls back to its
        // clip), each titled with its prayer's name: this prayer the chosen muezzin's, the other four Doha's (the default),
        // and Fajr's always a Fajr clip, the four's never one.
        const wanted = Object.fromEntries(PRAYERS.map((q) => {
          const id = shortId(q, q === p ? z : 'doha')
          return [q, { sounds: [localName(id, entry(id)!.files.ios!)], named: true }]
        }))
        await expect
          .poll(async () => {
            const last = (await calls(page)).filter((c) => c.plugin === 'AlertPlan' && c.method === 'apply').pop()
            return Object.fromEntries(PRAYERS.map((q) => {
              const of = (last?.options.notifications ?? []).filter((n) => n.extra.kind === q)
              return [q, { sounds: [...new Set(of.map((n) => n.sound))], named: of.length > 0 && of.every((n) => `${n.title} ${n.body}`.includes(NAME_AR[q])) }]
            }))
          })
          .toEqual(wanted)
        // Fetched: nothing but these clips and this prayer's alarm file (Fajr's never for the four, theirs never for Fajr)
        const allowed = new Set([...PRAYERS.map((q) => shortId(q, 'doha')), ...want])
        const fetched = (await calls(page)).filter((c) => c.plugin === 'AlertSounds' && c.method === 'prepare').map((c) => c.options.id ?? '')
        // the full adhan chosen before the muezzin, Doha's alarm file for this prayer may have been asked for first
        if (mode === 'full') allowed.add(alarmId(p, 'doha'))
        expect([...new Set(fetched)].filter((id) => !allowed.has(id))).toEqual([])
      })
    }
  }
}

// «المصادر والشكر» says what was done to Doha's Fajr (add-on 0072-add178 §١): its row ends with «أُصلح انقطاع في التكبيرة
// الثالثة من تسجيل المؤذن نفسه», in Arabic and English as written, the eight from data/sources.json and the later
// languages from their packs; the row wraps inside the screen.
const SOURCES = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../data/sources.json'), 'utf8')) as { sources: { id: string; take: Record<string, string> }[] }
const DOHA = SOURCES.sources.find((s) => s.id === 'adhan-doha')!.take
const packTake = (l: string) => (JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, `../src/i18n/packs/${l}.json`), 'utf8'))['data/sources.json'] as Record<string, string>)['sources.adhan-doha.take']
const REPAIR: Record<string, string> = { ar: 'أُصلح انقطاع في التكبيرة الثالثة من تسجيل المؤذن نفسه', en: "A gap in the third takbir was repaired from the muezzin's own recording" }
for (const [l, take] of [['ar', DOHA.ar], ['en', DOHA.en], ['ur', DOHA.ur], ['de', packTake('de')]] as const)
  test(`«المصادر والشكر» in ${l}: the Doha row says its Fajr's third takbir was repaired from the muezzin's own recording`, async ({ page }) => {
    if (REPAIR[l]) expect(take.endsWith(REPAIR[l])).toBe(true)
    await page.goto(`/sources?lang=${l}&theme=light`)
    const row = page.locator('.sr-row[data-source="adhan-doha"]')
    await row.scrollIntoViewIfNeeded()
    await expect(row.locator('.sr-row-sub')).toContainText(take)
    const r = await row.evaluate((el) => {
      const sub = el.querySelector('.sr-row-sub') as HTMLElement
      return { over: sub.scrollWidth - sub.clientWidth, right: el.getBoundingClientRect().right, vw: innerWidth, page: document.documentElement.scrollWidth }
    })
    expect(r.over).toBeLessThanOrEqual(1)
    expect(r.right).toBeLessThanOrEqual(r.vw)
    expect(r.page).toBeLessThanOrEqual(r.vw)
  })
