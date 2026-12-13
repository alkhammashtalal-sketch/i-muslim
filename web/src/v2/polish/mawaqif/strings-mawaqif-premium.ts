// The adhkar and situations screen in the premium design (relay/w1/topics/mawaqif-premium.md B10), behind
// VITE_POLISH_EMPTY: its new interface words, labels only. Arabic and English written for it, short and calm
// (CLAUDE.md §11); the other eight here and the later languages in their packs (web/src/i18n/packs/<code>.json)
// machine-translated like the rest of the interface, in the same work (CLAUDE.md §4). No dhikr, hadith or name of a
// situation is here: those are data/mawaqif.json's and HadeethEnc's, and the sections keep their names (strings-tools.ts).
import type { Lang } from '../../../../../shared/api'
import { withPacks } from '../../../i18n/pack-core'

const ar = {
  /** the mark on the card of the list the time asks for (adhkar-model.ts partNow) */
  now: 'الآن',
  /** the three time cards' group, for the screen reader */
  times: 'أذكار الوقت',
  tabMawaqif: 'أذكار المواقف',
  tabDuas: 'أذكار وأدعية',
  groupDay: 'يومك',
  groupSky: 'السفر والسماء',
  groupFasting: 'الصيام',
  groupStates: 'أحوالك',
  groupPeople: 'مع الناس',
  fromEnc: 'من موسوعة الأحاديث',
  moreInTopic: 'أذكار أخرى في الموضوع',
}
export type MqPremiumStrings = typeof ar

const en: MqPremiumStrings = {
  now: 'Now',
  times: 'Adhkar of the time of day',
  tabMawaqif: 'Adhkar for moments',
  tabDuas: 'Adhkar and supplications',
  groupDay: 'Your day',
  groupSky: 'Travel and the sky',
  groupFasting: 'Fasting',
  groupStates: 'How you are',
  groupPeople: 'With people',
  fromEnc: 'From the Hadith Encyclopedia',
  moreInTopic: 'More adhkar on this topic',
}

const ur: MqPremiumStrings = {
  now: 'ابھی',
  times: 'وقت کے اذکار',
  tabMawaqif: 'مواقع کے اذکار',
  tabDuas: 'اذکار اور دعائیں',
  groupDay: 'آپ کا دن',
  groupSky: 'سفر اور آسمان',
  groupFasting: 'روزہ',
  groupStates: 'آپ کے حالات',
  groupPeople: 'لوگوں کے ساتھ',
  fromEnc: 'احادیث کے انسائیکلوپیڈیا سے',
  moreInTopic: 'اس موضوع کے مزید اذکار',
}

const id: MqPremiumStrings = {
  now: 'Sekarang',
  times: 'Zikir sesuai waktu',
  tabMawaqif: 'Zikir situasi',
  tabDuas: 'Zikir dan doa',
  groupDay: 'Harimu',
  groupSky: 'Perjalanan dan langit',
  groupFasting: 'Puasa',
  groupStates: 'Keadaanmu',
  groupPeople: 'Bersama orang lain',
  fromEnc: 'Dari Ensiklopedia Hadis',
  moreInTopic: 'Zikir lain dalam topik ini',
}

const ms: MqPremiumStrings = {
  now: 'Sekarang',
  times: 'Zikir mengikut waktu',
  tabMawaqif: 'Zikir keadaan',
  tabDuas: 'Zikir dan doa',
  groupDay: 'Harimu',
  groupSky: 'Perjalanan dan langit',
  groupFasting: 'Puasa',
  groupStates: 'Keadaanmu',
  groupPeople: 'Bersama orang lain',
  fromEnc: 'Daripada Ensiklopedia Hadis',
  moreInTopic: 'Zikir lain dalam topik ini',
}

const tr: MqPremiumStrings = {
  now: 'Şimdi',
  times: 'Vaktin zikirleri',
  tabMawaqif: 'Durumların zikirleri',
  tabDuas: 'Zikirler ve dualar',
  groupDay: 'Günün',
  groupSky: 'Yolculuk ve gökyüzü',
  groupFasting: 'Oruç',
  groupStates: 'Hâllerin',
  groupPeople: 'İnsanlarla',
  fromEnc: 'Hadis Ansiklopedisinden',
  moreInTopic: 'Bu konudaki diğer zikirler',
}

const fr: MqPremiumStrings = {
  now: 'Maintenant',
  times: 'Adhkar du moment de la journée',
  tabMawaqif: 'Adhkar des moments',
  tabDuas: 'Adhkar et invocations',
  groupDay: 'Votre journée',
  groupSky: 'Le voyage et le ciel',
  groupFasting: 'Le jeûne',
  groupStates: 'Vos états',
  groupPeople: 'Avec les autres',
  fromEnc: 'De l’Encyclopédie des hadiths',
  moreInTopic: 'Autres adhkar sur ce sujet',
}

const es: MqPremiumStrings = {
  now: 'Ahora',
  times: 'Adhkar del momento del día',
  tabMawaqif: 'Adhkar de los momentos',
  tabDuas: 'Adhkar y súplicas',
  groupDay: 'Tu día',
  groupSky: 'El viaje y el cielo',
  groupFasting: 'El ayuno',
  groupStates: 'Tus estados',
  groupPeople: 'Con los demás',
  fromEnc: 'De la Enciclopedia de hadices',
  moreInTopic: 'Más adhkar sobre este tema',
}

const bn: MqPremiumStrings = {
  now: 'এখন',
  times: 'সময়ের যিকির',
  tabMawaqif: 'মুহূর্তের যিকির',
  tabDuas: 'যিকির ও দোয়া',
  groupDay: 'আপনার দিন',
  groupSky: 'সফর ও আকাশ',
  groupFasting: 'রোজা',
  groupStates: 'আপনার অবস্থা',
  groupPeople: 'মানুষের সাথে',
  fromEnc: 'হাদিস বিশ্বকোষ থেকে',
  moreInTopic: 'এই বিষয়ে আরও যিকির',
}

const hi: MqPremiumStrings = {
  now: 'अभी',
  times: 'समय के अज़कार',
  tabMawaqif: 'मौक़ों के अज़कार',
  tabDuas: 'अज़कार और दुआएँ',
  groupDay: 'आपका दिन',
  groupSky: 'सफ़र और आसमान',
  groupFasting: 'रोज़ा',
  groupStates: 'आपके हालात',
  groupPeople: 'लोगों के साथ',
  fromEnc: 'हदीस विश्वकोश से',
  moreInTopic: 'इस विषय पर और अज़कार',
}

export const MQ_PREMIUM_TEXT: Record<Lang, MqPremiumStrings> = withPacks<MqPremiumStrings>('web/src/v2/polish/mawaqif/strings-mawaqif-premium.ts#MQ_PREMIUM_TEXT', {
  ar,
  en,
  ur,
  id,
  ms,
  tr,
  fr,
  es,
  bn,
  hi,
})
