// The device side of «فحص الأذان» and «جرّب الآن» (add-on 0072-add284 §1), loaded only inside the app when the adhan
// settings open them (AdhanCheck.tsx). It reads what the system holds and what the scheduler would give now (the same
// entrySound), and fixes from the person's tap only: the system's prompt, the app's settings page, the alarm's
// permission, planning again. The rows themselves: adhan-always.ts adhanChecks.
import { LocalNotifications } from '@capacitor/local-notifications'
import { AlertSounds, prepareSounds, timeSensitiveSetting } from './alert-sounds-device'
import { loadSoundPrefs } from './alert-sounds'
import { loadAdhanPrefs, modeFor, muezzinFor, PRAYERS, type Prayer } from './adhan-prefs'
import { adhanChecks, alarmClip, ALWAYS_MODES, expectedSounds, PENDING_MAX, staleSounds, type CheckRow, type CheckState, type Fix } from './adhan-always'
import { adhanCaps } from './adhan-device'
import { entrySound } from './adhan-sound'
import { anyPrayerBell, TEST_SECONDS } from './adhan-try'
import { ADHAN_TRY_TEXT } from './adhan-try-strings'
import { ADHAN_TEXT } from './adhan-strings'
import { loadPushPrefs } from '../v2/daily/push'
import { isAndroid, platform } from './platform'
import { TEST_ID } from './notify'
import type { Lang } from '../../../shared/api'

const os = (): 'ios' | 'android' | null => {
  const p = platform()
  return p === 'web' ? null : p
}

async function alarmState(): Promise<{ supported: boolean; auth: string } | null> {
  if (platform() !== 'ios') return null
  const { AdhanAlarm } = await import('./adhan-alarm-ios')
  return AdhanAlarm.available().then(
    (r) => ({ supported: r.supported, auth: r.auth }),
    () => null,
  )
}

/** Everything the check reads, once. */
export async function readCheck(lang: string): Promise<{ rows: CheckRow[]; state: CheckState } | null> {
  const p = os()
  if (!p) return null
  const prefs = loadAdhanPrefs()
  const choice = loadSoundPrefs().prayer
  const perm = (await LocalNotifications.checkPermissions().catch(() => ({ display: 'prompt' as const }))).display
  const ready = await prepareSounds(choice, lang).catch(() => ({}) as Record<string, string>)
  const caps = await adhanCaps(prefs, choice, ready).catch(() => ({ alarm: {} }))
  const expected = expectedSounds(prefs, choice, p, ready, caps, lang)
  const pending = (await LocalNotifications.getPending().catch(() => ({ notifications: [] }))).notifications.filter((n) => Number(n.id) !== TEST_ID)
  const items = pending.map((n) => (n.extra && typeof n.extra === 'object' ? (n.extra as { kind?: unknown; sound?: unknown }) : {}))
  const prayers = items.filter((x) => (PRAYERS as readonly unknown[]).includes(x.kind)).length
  // The files the prayers' sounds need: on the iPhone each name where the system finds it, under 30 s (the alarm's
  // clips in the bundle); on Android each prayer's channel made.
  let clipsOk = true
  let soundSetting: string | null = null
  if (p === 'ios') {
    const names = new Set<string>()
    for (const x of PRAYERS) {
      const e = expected[x]
      if (e && e !== 'default') names.add(e)
      if (prefs.always !== false && ALWAYS_MODES.includes(modeFor(prefs, x, choice))) {
        const c = alarmClip(x, prefs)
        if (c) names.add(c)
      }
    }
    const { AdhanAlarm } = await import('./adhan-alarm-ios')
    const checked = await AdhanAlarm.check({ sounds: [...names] }).catch(() => null)
    const status = await AlertSounds.status().catch(() => null)
    const library = new Set(Object.values(status?.ready ?? {}))
    for (const n of names) {
      const c = checked?.items.find((i) => i.name === n)
      // a carried clip: in the bundle and under 30 s; a download (the spoken reminder): kept in Library/Sounds
      if (!(c?.ok || library.has(n))) clipsOk = false
    }
    const d = await AlertSounds.diagnose().catch(() => null)
    soundSetting = d?.sound ?? null
  } else {
    for (const x of PRAYERS) if (modeFor(prefs, x, choice) !== 'silent' && !expected[x]) clipsOk = false
  }
  const state: CheckState = {
    os: p,
    perm: perm === 'granted' ? 'granted' : perm === 'denied' ? 'denied' : 'prompt',
    bellsOn: anyPrayerBell(loadPushPrefs().bells),
    always: prefs.always !== false,
    soundSetting,
    timeSensitive: p === 'ios' ? await timeSensitiveSetting().catch(() => null) : null,
    alarm: await alarmState(),
    dnd: isAndroid() ? await import('./android/adhan-alarm').then((a) => a.dndAllowed()).catch(() => null) : null,
    exact: isAndroid() ? await import('./android/adhan-alarm').then((a) => a.exactAllowed()).catch(() => null) : null,
    closed: isAndroid() ? await import('./android/background').then((b) => b.closedNow()).catch(() => undefined) : undefined,
    clipsOk,
    stale: staleSounds(items, expected),
    // (Android holds the prayers of the days after the plan too, android/far-prayers.ts: the row counts the plan's own)
    count: isAndroid() ? Math.min(pending.length, PENDING_MAX) : pending.length,
    prayers,
  }
  return { rows: adhanChecks(state), state }
}

/** «الأذان القادم» (Talal 20 Dec, adhan-next.ts): the next prayer the iPhone itself holds, to the second, with the method,
 *  the place and the prayer's minutes; null elsewhere (Android's adhan has its own service). Reads only. */
export async function readNext(lang: string, now = Date.now()): Promise<string | null> {
  if (platform() !== 'ios') return null
  const [{ nextScheduled, nextLine }, { checkText }, { prayerName }, { loadPrayerPrefs }, { savedPlace }, { TODAY }] = await Promise.all([
    import('./adhan-next'),
    import('./adhan-check-strings'),
    import('./adhan-strings'),
    import('../v2/daily/store'),
    import('../daily/location'),
    import('../v2/daily/strings-today'),
  ])
  const d = await AlertSounds.diagnose().catch(() => null)
  const { AdhanAlarm } = await import('./adhan-alarm-ios')
  const held = await AdhanAlarm.available().catch(() => null)
  const next = nextScheduled(d?.items ?? [], held?.alarms ?? [], now)
  const place = savedPlace()
  const p = loadPrayerPrefs(place)
  const name = place ? await import('../v2/daily/place').then((m) => m.placeNameIn(place, lang as Lang)).catch(() => place.name ?? null) : null
  const s = (TODAY as Record<string, (typeof TODAY)['en']>)[lang] ?? TODAY.en
  const c = checkText(lang)
  return nextLine({ lang, next, prayerName: (x) => prayerName(lang, x), method: s.methods[p.method], place: name, adjust: p.adjust, words: c, timeZone: place?.timeZone, phoneZone: Intl.DateTimeFormat().resolvedOptions().timeZone, now })
}

/** The tap on a row's button. `go`: opens a page of the app (the prayer times). */
export async function runFix(fix: Fix, lang: string, go: (path: string) => void): Promise<void> {
  const d = await import('./device')
  if (fix === 'ask') {
    await LocalNotifications.requestPermissions().catch(() => undefined)
    await d.rescheduleAlerts(lang)
  } else if (fix === 'settings') {
    if (isAndroid()) await import('./android/adhan-alarm').then((a) => a.AdhanService.openAppSettings()).catch(() => undefined)
    else await AlertSounds.openSettings({ notifications: true }).catch(() => undefined)
  } else if (fix === 'alarm') {
    await allowAlarm(lang)
  } else if (fix === 'dnd') {
    await import('./android/adhan-alarm').then((a) => a.AdhanService.openDndSettings()).catch(() => undefined)
  } else if (fix === 'exact') {
    await import('./android/adhan-alarm').then((a) => a.AdhanService.openExactSettings()).catch(() => undefined)
  } else if (fix === 'background') {
    await import('./android/adhan-alarm').then((a) => a.AdhanService.openBackgroundSettings()).catch(() => undefined)
  } else if (fix === 'reschedule') {
    await d.rescheduleAlerts(lang)
  } else if (fix === 'times') {
    go('/today/times')
  }
}

/** «اسمح بمنبّه الأذان»: the system's prompt from the person's tap, then the alarms set. */
export async function allowAlarm(lang: string): Promise<string> {
  if (platform() !== 'ios') return 'unsupported'
  const { AdhanAlarm } = await import('./adhan-alarm-ios')
  const r = await AdhanAlarm.authorize().catch(() => ({ auth: 'notDetermined' as const }))
  await (await import('./device')).rescheduleAlerts(lang)
  return r.auth
}

export type TryResult = { notified: 'ok' | 'denied' | 'soundOff' | 'error'; alarm: boolean }

/** «جرّب الآن» (add-on 0072-add284 §1): in ten seconds, exactly what the prayer rings now with the app closed: its
 *  notification with the sound the scheduler gives it (entrySound) and, on iOS 26 with «الأذان يُسمع دائمًا» and the
 *  alarm allowed, the alarm with the same carried clip. */
export async function tryAdhan(lang: string, prayer: Prayer = 'dhuhr'): Promise<TryResult> {
  const p = os()
  if (!p) return { notified: 'error', alarm: false }
  try {
    let perm = (await LocalNotifications.checkPermissions()).display
    if (perm !== 'granted' && perm !== 'denied') perm = (await LocalNotifications.requestPermissions()).display
    if (perm !== 'granted') return { notified: 'denied', alarm: false }
    const prefs = loadAdhanPrefs()
    const choice = loadSoundPrefs().prayer
    const ready = await prepareSounds(choice, lang).catch(() => ({}) as Record<string, string>)
    const caps = await adhanCaps(prefs, choice, ready).catch(() => ({ alarm: {} }))
    const mode = modeFor(prefs, prayer, choice)
    const e = entrySound({ prayer, mode, muezzin: muezzinFor(prefs, prayer), lang, os: p, ready, caps, own: prefs.modes[prayer] !== undefined || prefs.muezzin[prayer] !== undefined })
    const t = ADHAN_TRY_TEXT[lang] ?? ADHAN_TRY_TEXT.ar
    // The alarm first: where it rings, the notification beside it comes without a sound, as at a prayer's time
    // (AdhanAlarm.swift syncNotifications: no adhan twice).
    let alarm = false
    if (p === 'ios' && prefs.always !== false && ALWAYS_MODES.includes(mode)) {
      const clip = alarmClip(prayer, prefs)
      const { AdhanAlarm } = await import('./adhan-alarm-ios')
      const a = await AdhanAlarm.available().catch(() => null)
      if (clip && a?.supported) {
        const stop = (ADHAN_TEXT[lang] ?? ADHAN_TEXT.ar).stop
        const r = await AdhanAlarm.test({ sound: clip, seconds: TEST_SECONDS, title: t.testTitle, stop, ask: true }).catch(() => ({ ok: false }))
        alarm = r.ok
      }
    }
    let notified: TryResult['notified'] = 'ok'
    if (p === 'ios') {
      const r = await AlertSounds.testAlert({ seconds: TEST_SECONDS, sound: alarm ? 'none' : (e.sound ?? ''), title: t.testTitle, body: t.testBody, extra: { url: '/today/times', kind: 'test' } })
      notified = !r.ok ? (r.error === 'denied' ? 'denied' : 'error') : r.sound === 'disabled' ? 'soundOff' : 'ok'
    } else {
      await LocalNotifications.schedule({
        notifications: [
          { id: TEST_ID, title: t.testTitle, body: t.testBody, schedule: { at: new Date(Date.now() + TEST_SECONDS * 1000), allowWhileIdle: true }, smallIcon: 'ic_stat_muslim', iconColor: '#1E3A6B', ...(e.channelId ? { channelId: e.channelId } : {}), extra: { url: '/today/times', kind: 'test' } },
        ],
      })
    }
    return { notified, alarm }
  } catch {
    return { notified: 'error', alarm: false }
  }
}
