import type { Page } from '@playwright/test'

// The app's native bridge stood in for (Ramadan 1.4.0): what the phone answers to the parts that ask it (AlarmKit, the exact alarms, the
// notifications), each call kept in window.__calls.
//   e2e/ramadan-screens-1224.spec.ts, e2e/new-screens-langs-1225.spec.ts, e2e/first-open-1227.spec.ts
export type Rec = { plugin: string; method: string; options: Record<string, unknown> }
/** What the phone answers, read at each call from window.__phone, so a case can change it: the person back from the
 *  phone's settings (back). `alarm`: AlarmKit's word on iOS 26 and «Alarms & reminders» on Android (`inexact` without it);
 *  `supported` false: an iPhone before iOS 26. */
export type Phone = { os: 'ios' | 'android'; supported: boolean; alarm: 'authorized' | 'denied' | 'notDetermined' | 'inexact'; notifications: 'granted' | 'denied' | 'prompt' }
/** The app's bridge stood in for (as v2-0072-ramadan.spec.ts). */
export async function asPhone(page: Page, o: Partial<Phone> = {}) {
  await page.addInitScript((phone) => {
    const w = window as unknown as Record<string, unknown>
    const calls: Rec[] = []
    w.__calls = calls
    w.__phone = phone
    w.CapacitorCustomPlatform = { name: phone.os }
    const method = { name: '*', rtype: 'promise' }
    w.Capacitor = {
      PluginHeaders: { find: () => ({ name: '*', methods: { find: () => method } }) },
      nativePromise: async (plugin: string, m: string, options: Record<string, unknown>) => {
        calls.push({ plugin, method: m, options })
        if (plugin === 'SuhoorAlarm' && m === 'available') return { supported: phone.supported, auth: phone.alarm }
        if (plugin === 'SuhoorAlarm') return { ok: phone.alarm === 'authorized', scheduled: 3 }
        if (plugin === 'AdhanService' && m === 'status') return { exact: phone.alarm === 'authorized', sdk: 36 }
        if (plugin === 'LocalNotifications' && /Permissions$/.test(m)) return { display: phone.notifications }
        if (plugin === 'LocalNotifications' && m === 'getPending') return { notifications: [] }
        if (plugin === 'LocalNotifications' && m === 'listChannels') return { channels: [] }
        if (m === 'addListener') return 'cb'
        return {}
      },
      nativeCallback: () => 'cb',
    }
  }, { os: 'ios', supported: true, alarm: 'authorized', notifications: 'granted', ...o } satisfies Phone)
}
