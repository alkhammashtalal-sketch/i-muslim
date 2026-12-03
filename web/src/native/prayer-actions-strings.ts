// The two buttons under a prayer's entry notification on the iPhone and, when it reaches it, the Apple Watch (add-on
// 0072-add278 §1): «صليت» (marks the prayer in «صليت» on this phone) and «ذكّرني بعد ١٠ دقائق» (one calm reminder ten
// minutes later). Talal (3 Dec 09:43): «صليت» stays on the notification even when its card is hidden in «أهدافي».
// The Arabic as written here and English reviewed; the thirty others are our machine translation (method 2), marked
// «ترجمة آلية» like every interface string. All 32 here, with PUSH_TEXT's languages (notify-text.ts), not in the
// packs: the buttons are registered with the system at every launch, before any pack may have loaded, and a pack
// missing then would leave the system with the English words until the next launch. Each language says what the button
// does in a word or a short line, no exhortation, no exclamation (CLAUDE.md §11). `{n}` is the minutes in the
// language's own digits (i18n/digits.ts).
import { numberLocale } from '../i18n/digits'

export type PrayerActionText = { prayed: string; snooze: string }

export const PRAYER_ACTION_TEXT: Record<string, PrayerActionText> = {
  ar: { prayed: 'صليت', snooze: 'ذكّرني بعد {n} دقائق' },
  en: { prayed: 'Prayed', snooze: 'Remind me in {n} minutes' },
  ur: { prayed: 'نماز پڑھ لی', snooze: '{n} منٹ بعد یاد دلائیں' },
  id: { prayed: 'Sudah salat', snooze: 'Ingatkan {n} menit lagi' },
  ms: { prayed: 'Sudah solat', snooze: 'Ingatkan dalam {n} minit' },
  tr: { prayed: 'Kıldım', snooze: '{n} dakika sonra hatırlat' },
  fr: { prayed: 'J’ai prié', snooze: 'Me le rappeler dans {n} minutes' },
  es: { prayed: 'Ya recé', snooze: 'Recordármelo en {n} minutos' },
  bn: { prayed: 'নামাজ পড়েছি', snooze: '{n} মিনিট পরে মনে করিয়ে দিন' },
  hi: { prayed: 'नमाज़ पढ़ ली', snooze: '{n} मिनट बाद याद दिलाएँ' },
  // wave 1 (shared/langs.ts)
  fa: { prayed: 'نماز خواندم', snooze: '{n} دقیقهٔ دیگر یادآوری کن' },
  ru: { prayed: 'Намаз совершён', snooze: 'Напомнить через {n} минут' },
  zh: { prayed: '已礼拜', snooze: '{n}分钟后提醒我' },
  sw: { prayed: 'Nimeswali', snooze: 'Nikumbushe baada ya dakika {n}' },
  ha: { prayed: 'Na yi salla', snooze: 'Tunatar da ni bayan minti {n}' },
  de: { prayed: 'Gebetet', snooze: 'In {n} Minuten erinnern' },
  ps: { prayed: 'لمونځ مې وکړ', snooze: '{n} دقیقې وروسته مې را په یاد کړه' },
  uz: { prayed: 'Ўқидим', snooze: '{n} дақиқадан кейин эслатинг' },
  bs: { prayed: 'Namaz klanjan', snooze: 'Podsjeti me za {n} minuta' },
  so: { prayed: 'Waan tukaday', snooze: 'I xasuusi {n} daqiiqo kadib' },
  // wave 2
  am: { prayed: 'ሰግጃለሁ', snooze: 'ከ{n} ደቂቃ በኋላ አስታውሰኝ' },
  yo: { prayed: 'Mo ti kírun', snooze: 'Rán mi létí lẹ́yìn ìṣẹ́jú {n}' },
  tl: { prayed: 'Nakapag-ṣalāh na', snooze: 'Paalalahanan ako pagkalipas ng {n} minuto' },
  ta: { prayed: 'தொழுதுவிட்டேன்', snooze: '{n} நிமிடங்களில் நினைவூட்டு' },
  ml: { prayed: 'നമസ്കരിച്ചു', snooze: '{n} മിനിറ്റ് കഴിഞ്ഞ് ഓർമ്മിപ്പിക്കുക' },
  ku: { prayed: 'نوێژم کرد', snooze: 'دوای {n} خولەک بیرم بخەرەوە' },
  th: { prayed: 'ละหมาดแล้ว', snooze: 'เตือนอีกครั้งใน {n} นาที' },
  vi: { prayed: 'Đã hành lễ Salah', snooze: 'Nhắc lại sau {n} phút' },
  ja: { prayed: '礼拝しました', snooze: '{n}分後に知らせる' },
  pt: { prayed: 'Já orei', snooze: 'Lembrar-me em {n} minutos' },
  it: { prayed: 'Ho pregato', snooze: 'Ricordamelo tra {n} minuti' },
  az: { prayed: 'Qıldım', snooze: '{n} dəqiqə sonra xatırlat' },
}

/** The minutes of «ذكّرني» (add-on 0072-add278 §1). */
export const SNOOZE_MINUTES = 10

/** The two buttons' words in the language (Arabic for one the app does not have), the minutes in its digits. */
export function prayerActionWords(lang: string): PrayerActionText {
  const key = PRAYER_ACTION_TEXT[lang] ? lang : 'ar'
  const t = PRAYER_ACTION_TEXT[key]
  const n = new Intl.NumberFormat(numberLocale(key), { useGrouping: false }).format(SNOOZE_MINUTES)
  return { prayed: t.prayed, snooze: t.snooze.replace('{n}', n) }
}
