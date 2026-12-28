import type { Page } from '@playwright/test'

// The app's native bridge stood in for (Ramadan 1.4.0): what the phone answers to the parts that ask it (AlarmKit, the exact alarms, the
// notifications), each call kept in window.__calls.
//   e2e/ramadan-screens-1224.spec.ts, e2e/new-screens-langs-1225.spec.ts, e2e/first-open-1227.spec.ts, e2e/occasion-icon-1228.spec.ts
export type Rec = { plugin: string; method: string; options: Record<string, unknown> }
/** What the phone answers, read at each call from window.__phone, so a case can change it: the person back from the
 *  phone's settings (back). `place`: the word on the location; `alarmKit`: the adhan's alarms of iOS 26, not asked yet; `says`: yes to
 *  each prompt, kept for the next opening. `alarm`: AlarmKit's word on iOS 26 and «Alarms & reminders» on Android (`inexact` without it);
 *  `supported` false: an iPhone before iOS 26. `icon`: the alternate icon up on the Home Screen (null: the primary), kept as it is changed. */
export type Phone = { os: 'ios' | 'android'; supported: boolean; alarm: 'authorized' | 'denied' | 'notDetermined' | 'inexact'; notifications: 'granted' | 'denied' | 'prompt'; place?: 'granted' | 'prompt'; alarmKit?: boolean; says?: 'yes'; icon?: string | null }
/** The app's bridge stood in for (as v2-0072-ramadan.spec.ts). */
export async function asPhone(page: Page, o: Partial<Phone> = {}) {
  await page.addInitScript((phone) => {
    const w = window as unknown as Record<string, unknown>
    const calls: Rec[] = []
    w.__calls = calls
    w.__phone = phone
    const yes = (p: string) => sessionStorage.getItem(`phone.${p}`) === 'yes'
    const ask = (p: string, m: string) => {
      if (phone.says && /^(request|authorize)/.test(m)) sessionStorage.setItem(`phone.${p}`, 'yes')
      return yes(p)
    }
    w.CapacitorCustomPlatform = { name: phone.os }
    const method = { name: '*', rtype: 'promise' }
    w.Capacitor = {
      PluginHeaders: { find: () => ({ name: '*', methods: { find: () => method } }) },
      nativePromise: async (plugin: string, m: string, options: Record<string, unknown>) => {
        calls.push({ plugin, method: m, options })
        if (plugin === 'SuhoorAlarm' && m === 'available') return { supported: phone.supported, auth: phone.alarm }
        if (plugin === 'SuhoorAlarm') return { ok: phone.alarm === 'authorized', scheduled: 3 }
        if (plugin === 'AdhanService' && m === 'status') return { exact: phone.alarm === 'authorized', sdk: 36 }
        if (plugin === 'LocalNotifications' && /Permissions$/.test(m)) return { display: ask(plugin, m) ? 'granted' : phone.notifications }
        // (the iPhone's own question for the place: one answer with the plugin's)
        if (plugin === 'PlaceAsk' && phone.place) return { state: ask('Geolocation', 'requestPermissions') ? 'granted' : phone.place }
        if (plugin === 'Geolocation' && phone.place) {
          if (m === 'getCurrentPosition') return { timestamp: Date.now(), coords: { latitude: 24.6877, longitude: 46.7219, accuracy: 100 } }
          if (/Permissions$/.test(m)) return ask(plugin, m) ? { location: 'granted', coarseLocation: 'granted' } : { location: phone.place, coarseLocation: phone.place }
        }
        if (plugin === 'AdhanAlarm' && phone.alarmKit && /^(available|authorize)$/.test(m)) return { supported: true, auth: ask(plugin, m) ? 'authorized' : 'notDetermined', scheduled: 0 }
        if (plugin === 'FajrAlarm' && phone.alarmKit) return { ok: yes('AdhanAlarm'), supported: true, auth: yes('AdhanAlarm') ? 'authorized' : 'notDetermined', on: false, scheduled: 0 }
        if (plugin === 'AppIcon' && 'icon' in phone) {
          if (m === 'set') sessionStorage.setItem('phone.icon', JSON.stringify(options.name ?? null))
          return { supported: true, name: JSON.parse(sessionStorage.getItem('phone.icon') ?? JSON.stringify(phone.icon ?? null)) }
        }
        if (plugin === 'LocalNotifications' && m === 'getPending') return { notifications: [] }
        if (plugin === 'LocalNotifications' && m === 'listChannels') return { channels: [] }
        if (m === 'addListener') return 'cb'
        return {}
      },
      nativeCallback: () => 'cb',
    }
  }, { os: 'ios', supported: true, alarm: 'authorized', notifications: 'granted', ...o } satisfies Phone)
}
