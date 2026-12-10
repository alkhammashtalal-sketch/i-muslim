// The words of «منبّه السحور» that the alarm and its notification carry (Ramadan 1.4.0, relay/w1/0072-review-queue/r140/
// spec.md §2): the alarm's name, its title and line, the notification's text where AlarmKit is not there, and «غفوة».
// Arabic and English reviewed in the spec; the other thirty machine translation like the rest of the interface
// (CLAUDE.md §4), the later languages in their packs (web/src/i18n/packs/<code>.json). No sacred text. The settings'
// own words come with the settings' screen, after Talal's answers (spec §13).
import { withPacks } from '../i18n/pack-core'
import type { BaseLang } from '../../../shared/langs'

export type SuhoorText = {
  /** «منبّه السحور»: the setting's name, and the Android channel's. */
  name: string
  /** The alarm's title. */
  alarmTitle: string
  /** Under the title: «أذان الفجر {time}». */
  alarmSub: string
  /** The notification before iOS 26: «أذان الفجر {time}، بعد {d}.» ({d} the minutes, written by Intl). */
  notifBody: string
  snooze: string
}

const SUHOOR_TEXT_BASE: Record<BaseLang, SuhoorText> = {
  ar: { name: 'منبّه السحور', alarmTitle: 'السحور', alarmSub: 'أذان الفجر {time}', notifBody: 'أذان الفجر {time}، بعد {d}.', snooze: 'غفوة' },
  en: { name: 'Suhoor alarm', alarmTitle: 'Suhoor', alarmSub: 'Fajr adhan at {time}', notifBody: 'The Fajr adhan is at {time}, in {d}.', snooze: 'Snooze' },
  ur: { name: 'سحری کا الارم', alarmTitle: 'سحری', alarmSub: 'فجر کی اذان {time}', notifBody: 'فجر کی اذان {time} پر ہے، {d} بعد۔', snooze: 'اسنوز' },
  id: { name: 'Alarm sahur', alarmTitle: 'Sahur', alarmSub: 'Azan Subuh pukul {time}', notifBody: 'Azan Subuh pukul {time}, {d} lagi.', snooze: 'Tunda' },
  ms: { name: 'Penggera sahur', alarmTitle: 'Sahur', alarmSub: 'Azan Subuh pada {time}', notifBody: 'Azan Subuh pada {time}, dalam {d}.', snooze: 'Tunda' },
  tr: { name: 'Sahur alarmı', alarmTitle: 'Sahur', alarmSub: 'Sabah ezanı {time}', notifBody: 'Sabah ezanı {time}, {d} sonra.', snooze: 'Ertele' },
  fr: { name: 'Alarme du suhour', alarmTitle: 'Suhour', alarmSub: 'Adhan du Fajr à {time}', notifBody: 'L’adhan du Fajr est à {time}, dans {d}.', snooze: 'Répéter' },
  es: { name: 'Alarma del suhur', alarmTitle: 'Suhur', alarmSub: 'Adán del Fajr a las {time}', notifBody: 'El adán del Fajr es a las {time}, dentro de {d}.', snooze: 'Posponer' },
  bn: { name: 'সাহরির অ্যালার্ম', alarmTitle: 'সাহরি', alarmSub: 'ফজরের আযান {time}', notifBody: 'ফজরের আযান {time}-এ, {d} পরে।', snooze: 'স্নুজ' },
  hi: { name: 'सहरी का अलार्म', alarmTitle: 'सहरी', alarmSub: 'फ़ज्र की अज़ान {time}', notifBody: 'फ़ज्र की अज़ान {time} पर है, {d} बाद।', snooze: 'स्नूज़' },
}
export const SUHOOR_TEXT: Record<string, SuhoorText> = withPacks<SuhoorText>('web/src/native/suhoor-strings.ts#SUHOOR_TEXT', SUHOOR_TEXT_BASE)
