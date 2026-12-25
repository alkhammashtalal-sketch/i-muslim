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
  /** In the place of the line under the title on the thirtieth of Ramadan, while no word of the Eid has reached the phone
   *  (suhoor.ts ramadanFast): what to do either way, in two lines of a phone at the most (the coordinator and the council's
   *  Sharia critic, 24 December). Whole: no part of it is said without the other. */
  doubt: string
  /** In the same place on a day the person intended near Ramadan, for the app does not know why (suhoor.ts eveOf; the critic's words,
   *  25 December): the thirtieth of Sha'ban while nobody has said which it is, whole as `doubt` is… */
  thirtieth: string
  /** …and a day or two before Ramadan without a doubt. */
  before: string
}

const SUHOOR_TEXT_BASE: Record<BaseLang, SuhoorText> = {
  ar: { name: 'منبّه السحور', alarmTitle: 'السحور', alarmSub: 'أذان الفجر {time}', notifBody: 'أذان الفجر {time}، بعد {d}.', snooze: 'غفوة', doubt: 'إن أُعلن العيد فلا صيام اليوم، وإلا فأكمل الثلاثين', thirtieth: 'إن أُعلن رمضان فهو أوله، وإلا فلا يُصام إلا لعادة أو قضاء أو نذر.', before: 'لا يُصام إلا لعادة أو قضاء أو نذر.' },
  en: { name: 'Suhoor alarm', alarmTitle: 'Suhoor', alarmSub: 'Fajr adhan at {time}', notifBody: 'The Fajr adhan is at {time}, in {d}.', snooze: 'Snooze', doubt: 'If Eid was announced, do not fast today. Otherwise complete the thirty.', thirtieth: 'If Ramadan was announced, it begins today. If not, today is fasted only by habit, as a make-up or for a vow.', before: 'Today is fasted only by habit, as a make-up or for a vow.' },
  ur: { name: 'سحری کا الارم', alarmTitle: 'سحری', alarmSub: 'فجر کی اذان {time}', notifBody: 'فجر کی اذان {time} پر ہے، {d} بعد۔', snooze: 'اسنوز', doubt: 'اگر عید کا اعلان ہو چکا ہو تو آج روزہ نہ رکھیں، ورنہ تیس روزے پورے کریں۔', thirtieth: 'اگر رمضان کا اعلان ہو چکا ہو تو آج اس کا پہلا دن ہے، ورنہ آج معمول، قضا یا نذر کے سوا روزہ نہیں رکھا جاتا۔', before: 'آج معمول، قضا یا نذر کے سوا روزہ نہیں رکھا جاتا۔' },
  id: { name: 'Alarm sahur', alarmTitle: 'Sahur', alarmSub: 'Azan Subuh pukul {time}', notifBody: 'Azan Subuh pukul {time}, {d} lagi.', snooze: 'Tunda', doubt: 'Jika Idulfitri diumumkan, hari ini tidak berpuasa. Jika tidak, genapkan tiga puluh.', thirtieth: 'Jika Ramadan sudah diumumkan, hari ini hari pertamanya. Jika tidak, hanya untuk puasa kebiasaan, qada, atau nazar.', before: 'Hari ini hanya untuk puasa kebiasaan, qada, atau nazar.' },
  ms: { name: 'Penggera sahur', alarmTitle: 'Sahur', alarmSub: 'Azan Subuh pada {time}', notifBody: 'Azan Subuh pada {time}, dalam {d}.', snooze: 'Tunda', doubt: 'Jika Aidilfitri diumumkan, hari ini tidak berpuasa. Jika tidak, cukupkan tiga puluh.', thirtieth: 'Jika Ramadan sudah diumumkan, hari ini hari pertamanya. Jika tidak, hanya untuk puasa kebiasaan, qada atau nazar.', before: 'Hari ini hanya untuk puasa kebiasaan, qada atau nazar.' },
  tr: { name: 'Sahur alarmı', alarmTitle: 'Sahur', alarmSub: 'Sabah ezanı {time}', notifBody: 'Sabah ezanı {time}, {d} sonra.', snooze: 'Ertele', doubt: 'Bayram ilan edildiyse bugün oruç tutmayın; değilse otuzu tamamlayın.', thirtieth: 'Ramazan ilan edildiyse bugün ilk günüdür; değilse yalnız alışılagelen, kaza veya adak orucu tutulur.', before: 'Bugün yalnız alışılagelen, kaza veya adak orucu tutulur.' },
  fr: { name: 'Alarme du suhour', alarmTitle: 'Suhour', alarmSub: 'Adhan du Fajr à {time}', notifBody: 'L’adhan du Fajr est à {time}, dans {d}.', snooze: 'Répéter', doubt: 'Si l’Aïd est annoncé, ne jeûnez pas aujourd’hui. Sinon, complétez les trente.', thirtieth: 'Si le Ramadan est annoncé, il commence aujourd’hui. Sinon, on ne jeûne ce jour que par habitude, rattrapage ou vœu.', before: 'On ne jeûne ce jour que par habitude, rattrapage ou vœu.' },
  es: { name: 'Alarma del suhur', alarmTitle: 'Suhur', alarmSub: 'Adán del Fajr a las {time}', notifBody: 'El adán del Fajr es a las {time}, dentro de {d}.', snooze: 'Posponer', doubt: 'Si se anunció el Eid, hoy no se ayuna. Si no, se completan los treinta.', thirtieth: 'Si se anunció Ramadán, hoy es su primer día. Si no, hoy solo se ayuna por costumbre, recuperación o voto.', before: 'Hoy solo se ayuna por costumbre, recuperación o voto.' },
  bn: { name: 'সাহরির অ্যালার্ম', alarmTitle: 'সাহরি', alarmSub: 'ফজরের আযান {time}', notifBody: 'ফজরের আযান {time}-এ, {d} পরে।', snooze: 'স্নুজ', doubt: 'ঈদের ঘোষণা হয়ে থাকলে আজ রোজা রাখবেন না; নইলে ত্রিশ রোজা পূর্ণ করুন।', thirtieth: 'রমজানের ঘোষণা হয়ে থাকলে আজ তার প্রথম দিন; নইলে আজ কেবল নিয়মিত, কাযা বা মানতের রোজা রাখা হয়।', before: 'আজ কেবল নিয়মিত, কাযা বা মানতের রোজা রাখা হয়।' },
  hi: { name: 'सहरी का अलार्म', alarmTitle: 'सहरी', alarmSub: 'फ़ज्र की अज़ान {time}', notifBody: 'फ़ज्र की अज़ान {time} पर है, {d} बाद।', snooze: 'स्नूज़', doubt: 'ईद की घोषणा हो चुकी हो तो आज रोज़ा न रखें; वरना तीस रोज़े पूरे करें।', thirtieth: 'रमज़ान की घोषणा हो चुकी हो तो आज उसका पहला दिन है; वरना आज केवल नियमित, क़ज़ा या मन्नत का रोज़ा रखा जाता है।', before: 'आज केवल नियमित, क़ज़ा या मन्नत का रोज़ा रखा जाता है।' },
}
export const SUHOOR_TEXT: Record<string, SuhoorText> = withPacks<SuhoorText>('web/src/native/suhoor-strings.ts#SUHOOR_TEXT', SUHOOR_TEXT_BASE)
