// How «منبّه السحور» comes on this phone as it stands now, and what the person can allow to have it whole (the review of
// ramadan-screens-1224, 24 December, §1). Read from the phone when its row or its controls show, on every return to the
// app and after every tap, never remembered from a tap: a permission taken away in the phone's settings is told as well
// as one refused. The screens promise no ring where this says none.
//   Android   with «Alarms & reminders» it rings to the minute. Without it (refused by default from Android 14 on) the
//             system may hold it back some minutes, and lets no service start from it: it rings as a notification at the
//             alarm's volume (SuhoorStore.java ringAsNotification). With the notifications refused «إيقاف» and «غفوة» are
//             hidden, and without both nothing comes: nothing is promised, and the line says what to allow;
//   iOS 26    AlarmKit allowed: an alarm; refused, or never asked here: a notification, while those are allowed;
//   earlier   a notification, while they are allowed.
// Pure but for readSuhoorWay, allowSuhoor and the hook: worker/test/suhoor-way-1224.test.ts.
import { useEffect, useState } from 'react'
import type { Lang } from '../../../shared/api'
import { GOAL_REMINDER_TEXT } from '../v2/daily/goal-reminder-strings'
import { TODAY } from '../v2/daily/strings-today'
import { ALARM_TEXT } from './alarm-strings'
import { platform } from './platform'
import { SUHOOR_EVENT, suhoorChanged } from './suhoor-state'

export type SuhoorNeed = 'notifications' | 'alarms' | 'exact'
export type SuhoorWay = {
  /** What the screens may promise: an alarm at its volume, a notification in its place, or nothing. */
  as: 'alarm' | 'notification' | 'none'
  /** What to allow first; null: nothing is missing. */
  needs: SuhoorNeed | null
  /** iOS 26 where AlarmKit was never asked: turning it on asks. */
  unasked?: true
  /** An iPhone before iOS 26: it is a notification whatever is allowed. */
  old?: true
}

/** `alarm`: what the plugin says (null: it did not answer); `notifications`: allowed or not. */
export function suhoorWay(os: 'ios' | 'android' | 'web', alarm: { supported: boolean; auth: string } | null, notifications: boolean): SuhoorWay {
  if (os === 'web' || !alarm) return { as: 'none', needs: null }
  if (os === 'android') return notifications ? { as: 'alarm', needs: alarm.auth === 'authorized' ? null : 'exact' } : { as: 'none', needs: 'notifications' }
  if (alarm.supported && alarm.auth === 'authorized') return { as: 'alarm', needs: null }
  const as = notifications ? 'notification' : 'none'
  if (alarm.supported && alarm.auth === 'denied') return { as, needs: 'alarms' }
  return { as, needs: notifications ? null : 'notifications', ...(alarm.supported ? { unasked: true as const } : { old: true as const }) }
}

/** What to allow, in the words the app has for it already. */
export const suhoorNeedText = (need: SuhoorNeed, lang: Lang) =>
  need === 'exact' ? (GOAL_REMINDER_TEXT[lang] ?? GOAL_REMINDER_TEXT.ar).exactWhy : need === 'alarms' ? (ALARM_TEXT[lang] ?? ALARM_TEXT.ar).denied : TODAY[lang].bellDeniedApp

export async function readSuhoorWay(): Promise<SuhoorWay> {
  const os = platform()
  if (os === 'web') return suhoorWay(os, null, false)
  const [{ SuhoorAlarm }, { LocalNotifications }] = await Promise.all([import('./suhoor-device'), import('@capacitor/local-notifications')])
  const [alarm, granted] = await Promise.all([
    SuhoorAlarm.available().catch(() => null),
    LocalNotifications.checkPermissions().then(
      (p) => p.display === 'granted',
      () => false,
    ),
  ])
  return suhoorWay(os, alarm, granted)
}

/** The way now, read again on every return to the app and after every change; null until the phone has answered, and
 *  while nothing asks (`active`). The app itself plans everything again on the return (NativeDevice.tsx). */
export function useSuhoorWay(active: boolean): SuhoorWay | null {
  const [way, set] = useState<SuhoorWay | null>(null)
  useEffect(() => {
    if (!active) return
    let asked = 0
    const read = () => {
      if (document.visibilityState === 'hidden') return
      const mine = ++asked
      // the last question's answer alone, whichever comes first
      void readSuhoorWay().then(
        (w) => mine === asked && set(w),
        () => undefined,
      )
    }
    read()
    document.addEventListener('visibilitychange', read)
    document.addEventListener('resume', read)
    window.addEventListener(SUHOOR_EVENT, read)
    return () => {
      asked = -1
      document.removeEventListener('visibilitychange', read)
      document.removeEventListener('resume', read)
      window.removeEventListener(SUHOOR_EVENT, read)
    }
  }, [active])
  return active ? way : null
}

/** The button beside the line: the system's own question while it may still be asked, else its page in the settings. */
export async function allowSuhoor(need: SuhoorNeed, lang: string): Promise<void> {
  const stay = () => undefined
  const { runFix } = await import('./adhan-check-device')
  if (need === 'exact') await runFix('exact', lang, stay)
  else if (need === 'alarms') await (await import('./alert-sounds-device')).AlertSounds.openSettings({ notifications: false }).catch(stay)
  else {
    const { LocalNotifications } = await import('@capacitor/local-notifications')
    const was = await LocalNotifications.checkPermissions().then(
      (p) => p.display,
      () => 'denied' as const,
    )
    await runFix(was === 'denied' ? 'settings' : 'ask', lang, stay)
  }
  suhoorChanged()
}
