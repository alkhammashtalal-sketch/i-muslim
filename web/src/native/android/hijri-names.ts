// Made by web/scripts/android-hijri-names.mjs from CLDR 48.0 (ICU 78.3, Node 24.21.0): the Umm al-Qura month
// names (long and short) and the era of each language but Arabic, as CLDR writes them for the iPhone and the browsers.
import { withPacks } from '../../i18n/pack-core'
import type { BaseLang } from '../../../../shared/langs'
// Arabic has none here (its names come from Intl); the later languages from their packs, English where they have none.
const HIJRI_NAMES_BASE: Record<Exclude<BaseLang, 'ar'>, { long: string[]; short: string[]; era: string }> = {
  en: {
    long: ['Muharram', 'Safar', 'Rabiʻ I', 'Rabiʻ II', 'Jumada I', 'Jumada II', 'Rajab', 'Shaʻban', 'Ramadan', 'Shawwal', 'Dhuʻl-Qiʻdah', 'Dhuʻl-Hijjah'],
    short: ['Muh.', 'Saf.', 'Rab. I', 'Rab. II', 'Jum. I', 'Jum. II', 'Raj.', 'Sha.', 'Ram.', 'Shaw.', 'Dhuʻl-Q.', 'Dhuʻl-H.'],
    era: 'AH',
  },
  ur: {
    long: ['محرم', 'صفر', 'ر بیع الاول', 'ر بیع الثانی', 'جمادی الاول', 'جمادی الثانی', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذوالقعدۃ', 'ذوالحجۃ'],
    short: ['محرم', 'صفر', 'ربیع الاوّل', 'ربیع الثانی', 'جمادی الاوّل', 'جمادی الثانی', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذوالقعدۃ', 'ذوالحجۃ'],
    era: 'ہجری',
  },
  id: {
    long: ['Muharam', 'Safar', 'Rabiulawal', 'Rabiulakhir', 'Jumadilawal', 'Jumadilakhir', 'Rajab', 'Syakban', 'Ramadan', 'Syawal', 'Zulkaidah', 'Zulhijah'],
    short: ['Muh.', 'Saf.', 'Rab. Awal', 'Rab. Akhir', 'Jum. Awal', 'Jum. Akhir', 'Raj.', 'Sya.', 'Ram.', 'Syaw.', 'Zulka.', 'Zulhi.'],
    era: 'H',
  },
  ms: {
    long: ['Muharam', 'Safar', 'Rabiulawal', 'Rabiulakhir', 'Jamadilawal', 'Jamadilakhir', 'Rejab', 'Syaaban', 'Ramadan', 'Syawal', 'Zulkaedah', 'Zulhijah'],
    short: ['Muh.', 'Saf.', 'Rab. I', 'Rab. II', 'Jam. I', 'Jam. II', 'Rej.', 'Syaa.', 'Ram.', 'Syaw.', 'Zulk.', 'Zulh.'],
    era: 'H',
  },
  tr: {
    long: ['Muharrem', 'Safer', 'Rebiülevvel', 'Rebiülahir', 'Cemaziyelevvel', 'Cemaziyelahir', 'Recep', 'Şaban', 'Ramazan', 'Şevval', 'Zilkade', 'Zilhicce'],
    short: ['Muhar.', 'Safer', 'R.evvel', 'R.ahir', 'C.evvel', 'C.ahir', 'Recep', 'Şaban', 'Ram.', 'Şevval', 'Zilkade', 'Zilhicce'],
    era: 'Hicri',
  },
  fr: {
    long: ['mouharram', 'safar', 'rabia al awal', 'rabia ath-thani', 'joumada al oula', 'joumada ath-thania', 'rajab', 'chaabane', 'ramadan', 'chawwal', 'dhou al qi`da', 'dhou al-hijja'],
    short: ['mouh.', 'saf.', 'rab. aw.', 'rab. th.', 'joum. oul.', 'joum. tha.', 'raj.', 'chaa.', 'ram.', 'chaw.', 'dhou. q.', 'dhou. h.'],
    era: 'AH',
  },
  es: {
    long: ['muharram', 'safar', 'rabiʻ I', 'rabiʻ II', 'jumada I', 'jumada II', 'rajab', 'shaʻban', 'ramadán', 'shawwal', 'dhuʻl-qiʻdah', 'dhuʻl-hijjah'],
    short: ['muh.', 'saf.', 'rab. I', 'rab. II', 'jum. I', 'jum. II', 'raj.', 'sha.', 'ram.', 'shaw.', 'dhuʻl-q.', 'dhuʻl-h.'],
    era: 'AH',
  },
  bn: {
    long: ['মুহররম', 'সফর', 'রবিউল আউয়াল', 'রবিউস সানি', 'জমাদিউল আউয়াল', 'জমাদিউস সানি', 'রজব', 'শা‘বান', 'রমজান', 'শাওয়াল', 'জ্বিলকদ', 'জ্বিলহজ্জ'],
    short: ['মুহররম', 'সফর', 'রবিউল আউয়াল', 'রবিউস সানি', 'জমাদিউল আউয়াল', 'জমাদিউস সানি', 'রজব', 'শা‘বান', 'রমজান', 'শাওয়াল', 'জ্বিলকদ', 'জ্বিলহজ্জ'],
    era: 'যুগ',
  },
  hi: {
    long: ['मुहर्रम', 'सफर', 'राबी प्रथम', 'राबी द्वितीय', 'जुम्डा प्रथम', 'जुम्डा द्वितीय', 'रजब', 'शावन', 'रमजान', 'शव्व्ल', 'जिल-क्दाह', 'जिल्-हिज्जाह'],
    short: ['Muh.', 'Saf.', 'Rab. I', 'Rab. II', 'Jum. I', 'Jum. II', 'Raj.', 'Sha.', 'Ram.', 'Shaw.', 'Dhuʻl-Q.', 'Dhuʻl-H.'],
    era: 'AH',
  },
}
export const HIJRI_NAMES: Record<string, { long: string[]; short: string[]; era: string }> = withPacks<{ long: string[]; short: string[]; era: string }>(
  'web/src/native/android/hijri-names.ts#HIJRI_NAMES',
  HIJRI_NAMES_BASE as Record<BaseLang, { long: string[]; short: string[]; era: string }>,
)
