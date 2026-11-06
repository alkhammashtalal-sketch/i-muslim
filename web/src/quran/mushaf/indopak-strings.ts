import type { Lang } from '../../../../shared/api'
import { withPacks } from '../../i18n/pack-core'
import type { BaseLang } from '../../../../shared/langs'

// The Indo-Pak mushaf's card and page (add-on 0072-add147 §4). The line under its name is Talal's, as he wrote it
// (add122 §1): «الرسم الهندي/الباكستاني — رواية حفص عن عاصم». The name is the Complex's own for this text («حفص
// نستعليق», the Word file's footer and its page «رواية حفص نستعليق»). Arabic and English written for this add-on; the
// eight others machine-translated like the rest of the interface. No Quranic text, no person's name, and no Latin
// letters inside the Arabic.

export type IpStrings = { name: string; line: string; layout: string; failed: string }

const IP_STRINGS_BASE: Record<BaseLang, IpStrings> = {
  ar: {
    name: 'مصحف «حفص نستعليق» من مجمع الملك فهد',
    line: 'الرسم الهندي/الباكستاني — رواية حفص عن عاصم',
    layout: '٦١٠ صفحات، في كل صفحة ١٥ سطرًا، على صفحات ملف المجمع.',
    failed: 'تعذّر فتح هذا المصحف على جهازك. نزّله من جديد من «المصاحف».',
  },
  en: {
    name: '«Hafs Nastaleeq» mushaf from the King Fahd Complex',
    line: 'Indo-Pak script — Hafs ‘an ‘Asim',
    layout: '610 pages of 15 lines, on the pages of the Complex’s file.',
    failed: 'This mushaf could not be opened on your device. Download it again from «Mushafs».',
  },
  ur: {
    name: 'مجمع ملک فہد کا مصحف «حفص نستعلیق»',
    line: 'ہندی/پاکستانی رسم — روایت حفص عن عاصم',
    layout: '۶۱۰ صفحات، ہر صفحے پر ۱۵ سطریں، مجمع کی فائل کے صفحات کے مطابق۔',
    failed: 'یہ مصحف آپ کے آلے پر نہیں کھل سکا۔ «مصاحف» سے اسے دوبارہ ڈاؤن لوڈ کریں۔',
  },
  id: {
    name: 'Mushaf «Hafs Nastaleeq» dari Kompleks Raja Fahd',
    line: 'Rasm India/Pakistan — Hafs dari ‘Ashim',
    layout: '610 halaman, 15 baris per halaman, mengikuti halaman berkas Kompleks.',
    failed: 'Mushaf ini tidak dapat dibuka di perangkat Anda. Unduh lagi dari «Mushaf».',
  },
  ms: {
    name: 'Mushaf «Hafs Nastaleeq» daripada Kompleks Raja Fahd',
    line: 'Rasm India/Pakistan — Hafs daripada ‘Asim',
    layout: '610 halaman, 15 baris setiap halaman, mengikut halaman fail Kompleks.',
    failed: 'Mushaf ini tidak dapat dibuka pada peranti anda. Muat turun semula daripada «Mushaf».',
  },
  tr: {
    name: 'Kral Fahd Kompleksi’nin «Hafs Nesta‘lik» mushafı',
    line: 'Hint/Pakistan hattı — Hafs an Âsım',
    layout: '610 sayfa, her sayfada 15 satır, Kompleksin dosyasının sayfalarına göre.',
    failed: 'Bu mushaf cihazınızda açılamadı. «Mushaflar»dan yeniden indirin.',
  },
  fr: {
    name: 'Mushaf « Hafs Nastaliq » du Complexe du Roi Fahd',
    line: 'Graphie indo-pakistanaise — Hafs ‘an ‘Asim',
    layout: '610 pages de 15 lignes, selon les pages du fichier du Complexe.',
    failed: 'Ce Mushaf n’a pas pu s’ouvrir sur votre appareil. Téléchargez-le de nouveau depuis «Mushafs».',
  },
  es: {
    name: 'Mushaf «Hafs Nastaliq» del Complejo del Rey Fahd',
    line: 'Grafía indopakistaní — Hafs ‘an ‘Asim',
    layout: '610 páginas de 15 líneas, según las páginas del archivo del Complejo.',
    failed: 'Este Mushaf no se pudo abrir en tu dispositivo. Descárgalo de nuevo desde «Mushafs».',
  },
  bn: {
    name: 'বাদশাহ ফাহাদ কমপ্লেক্সের «হাফস নাস্তালিক» মুসহাফ',
    line: 'ভারতীয়/পাকিস্তানি লিপি — হাফস আন আসিম',
    layout: '৬১০ পৃষ্ঠা, প্রতি পৃষ্ঠায় ১৫ লাইন, কমপ্লেক্সের ফাইলের পৃষ্ঠা অনুসারে।',
    failed: 'এই মুসহাফ আপনার ডিভাইসে খোলা গেল না। «মুসহাফসমূহ» থেকে আবার ডাউনলোড করুন।',
  },
  hi: {
    name: 'किंग फ़हद कॉम्प्लेक्स का «हफ़्स नस्तालीक़» मुसहफ़',
    line: 'भारतीय/पाकिस्तानी लिपि — हफ़्स अन आसिम',
    layout: '610 पृष्ठ, हर पृष्ठ पर 15 पंक्तियाँ, कॉम्प्लेक्स की फ़ाइल के पृष्ठों के अनुसार।',
    failed: 'यह मुसहफ़ आपके डिवाइस पर नहीं खुल सका। «मुसहफ़» से इसे फिर डाउनलोड करें।',
  },
}
export const IP_STRINGS: Record<Lang, IpStrings> = withPacks<IpStrings>('web/src/quran/mushaf/indopak-strings.ts#IP_STRINGS', IP_STRINGS_BASE)
