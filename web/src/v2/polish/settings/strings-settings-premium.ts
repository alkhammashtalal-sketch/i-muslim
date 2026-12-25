// «الإعدادات» in the premium design with its search (relay/w1/topics/settings-premium.md B21 and its addendum 15 Dec
// 02:40, approved by Talal 01:55), behind VITE_POLISH_SETTINGS: its new interface words, no more. Every other word of
// the page is its own as before (the language, «مظهر يومك», the sources, the alerts, the reciter, the data, the links,
// the version line …: each from its current table). Arabic and English written for them, short and calm (CLAUDE.md §11:
// no exclamation, no reproach); the other eight here and the later languages in their packs (web/src/i18n/packs/<code>
// .json, their own block after «المواقيت»'s), machine-translated like the rest of the interface, in the same work
// (CLAUDE.md §4).
//   - `suggest`: the words offered when nothing is found («الخط»، «الفجر»، «القارئ»، «نسخة»). Each is a piece of the title
//     of its row in the same language (the font size, the Fajr alarm, the reciter, the backup), so each finds its row
//     (worker/test/settings-premium-140.test.ts checks it in all 32); only those with a row on this device are offered.
//   - `count`: the results' count by the language's plural forms (Arabic: «نتيجة واحدة»، «نتيجتان»، «٣ نتائج»، «١١ نتيجة»).
//   - `aboutGroup`: {app} is the app's own name in the language (STRINGS.appName).
import type { Lang } from '../../../../../shared/api'
import { withPacks } from '../../../i18n/pack-core'
import type { Plural } from '../../daily/strings-today'

const ar = {
  /** the search field's placeholder and its name */
  search: 'ابحث في الإعدادات',
  /** the «×» in the field */
  clear: 'امسح البحث',
  /** over the results */
  count: { zero: 'لا نتيجة', one: 'نتيجة واحدة', two: 'نتيجتان', few: '{n} نتائج', many: '{n} نتيجة', other: '{n} نتيجة' } as Plural,
  /** nothing found */
  none: 'لا نتيجة',
  /** before the suggested words */
  tryWords: 'جرّب:',
  suggest: ['الخط', 'الفجر', 'القارئ', 'نسخة'],
  /** the first group, the language first in it */
  general: 'عام',
  /** the reminders' group, after the alerts' */
  reminders: 'التذكيرات',
  /** the last group: the sources, the privacy, contact, about … */
  aboutGroup: 'عن {app}',
  /** «مظهر يومك»'s link to its whole page */
  allLooks: 'كل التصاميم',
  /** under «صمّم صفحتك» on its preview */
  buildSub: 'اختر كل جزء بنفسك',
  /** the font size card's tag over its sample line */
  preview: 'معاينة',
}
export type SettingsPremiumStrings = typeof ar

const en: SettingsPremiumStrings = {
  search: 'Search settings',
  clear: 'Clear the search',
  count: { one: '{n} result', other: '{n} results' },
  none: 'No result',
  tryWords: 'Try:',
  suggest: ['Text', 'Fajr', 'Reciter', 'Back up'],
  general: 'General',
  reminders: 'Reminders',
  aboutGroup: 'About {app}',
  allLooks: 'All designs',
  buildSub: 'Choose each part yourself',
  preview: 'Preview',
}

const ur: SettingsPremiumStrings = {
  search: 'ترتیبات میں تلاش کریں',
  clear: 'تلاش صاف کریں',
  count: { one: '{n} نتیجہ', other: '{n} نتائج' },
  none: 'کوئی نتیجہ نہیں',
  tryWords: 'آزمائیں:',
  suggest: ['سائز', 'فجر', 'قاری', 'بیک اپ'],
  general: 'عام',
  reminders: 'یاد دہانیاں',
  aboutGroup: '{app} کے بارے میں',
  allLooks: 'تمام ڈیزائن',
  buildSub: 'ہر حصہ خود منتخب کریں',
  preview: 'جھلک',
}

const id: SettingsPremiumStrings = {
  search: 'Cari di pengaturan',
  clear: 'Hapus pencarian',
  count: { other: '{n} hasil' },
  none: 'Tidak ada hasil',
  tryWords: 'Coba:',
  suggest: ['teks', 'Subuh', 'Qari', 'Cadangkan'],
  general: 'Umum',
  reminders: 'Pengingat',
  aboutGroup: 'Tentang {app}',
  allLooks: 'Semua desain',
  buildSub: 'Pilih setiap bagian sendiri',
  preview: 'Pratinjau',
}

const ms: SettingsPremiumStrings = {
  search: 'Cari dalam tetapan',
  clear: 'Kosongkan carian',
  count: { other: '{n} hasil' },
  none: 'Tiada hasil',
  tryWords: 'Cuba:',
  suggest: ['teks', 'Subuh', 'Qari', 'Sandarkan'],
  general: 'Umum',
  reminders: 'Peringatan',
  aboutGroup: 'Tentang {app}',
  allLooks: 'Semua reka bentuk',
  buildSub: 'Pilih setiap bahagian sendiri',
  preview: 'Pratonton',
}

const tr: SettingsPremiumStrings = {
  search: 'Ayarlarda ara',
  clear: 'Aramayı temizle',
  count: { one: '{n} sonuç', other: '{n} sonuç' },
  none: 'Sonuç yok',
  tryWords: 'Deneyin:',
  suggest: ['Yazı', 'İmsak', 'Kâri', 'yedekle'],
  general: 'Genel',
  reminders: 'Hatırlatmalar',
  aboutGroup: '{app} hakkında',
  allLooks: 'Tüm tasarımlar',
  buildSub: 'Her parçayı kendiniz seçin',
  preview: 'Önizleme',
}

const fr: SettingsPremiumStrings = {
  search: 'Rechercher dans les réglages',
  clear: 'Effacer la recherche',
  count: { one: '{n} résultat', other: '{n} résultats' },
  none: 'Aucun résultat',
  tryWords: 'Essayez :',
  suggest: ['Taille', 'Fajr', 'Récitateur', 'Sauvegarder'],
  general: 'Général',
  reminders: 'Rappels',
  aboutGroup: 'À propos de {app}',
  allLooks: 'Tous les modèles',
  buildSub: 'Choisissez chaque partie vous-même',
  preview: 'Aperçu',
}

const es: SettingsPremiumStrings = {
  search: 'Buscar en los ajustes',
  clear: 'Borrar la búsqueda',
  count: { one: '{n} resultado', other: '{n} resultados' },
  none: 'Ningún resultado',
  tryWords: 'Prueba:',
  suggest: ['Tamaño', 'Fayr', 'Recitador', 'Copia'],
  general: 'General',
  reminders: 'Recordatorios',
  aboutGroup: 'Acerca de {app}',
  allLooks: 'Todos los diseños',
  buildSub: 'Elige cada parte tú mismo',
  preview: 'Vista previa',
}

const bn: SettingsPremiumStrings = {
  search: 'সেটিংসে খুঁজুন',
  clear: 'খোঁজা মুছুন',
  count: { one: '{n}টি ফলাফল', other: '{n}টি ফলাফল' },
  none: 'কোনো ফলাফল নেই',
  tryWords: 'চেষ্টা করুন:',
  suggest: ['আকার', 'ফজর', 'ক্বারী', 'ব্যাকআপ'],
  general: 'সাধারণ',
  reminders: 'রিমাইন্ডার',
  aboutGroup: '{app} সম্পর্কে',
  allLooks: 'সব ডিজাইন',
  buildSub: 'প্রতিটি অংশ নিজে বেছে নিন',
  preview: 'পূর্বরূপ',
}

const hi: SettingsPremiumStrings = {
  search: 'सेटिंग्स में खोजें',
  clear: 'खोज साफ़ करें',
  count: { one: '{n} परिणाम', other: '{n} परिणाम' },
  none: 'कोई परिणाम नहीं',
  tryWords: 'आज़माएँ:',
  suggest: ['आकार', 'फ़ज्र', 'क़ारी', 'बैकअप'],
  general: 'सामान्य',
  reminders: 'रिमाइंडर',
  aboutGroup: '{app} के बारे में',
  allLooks: 'सभी डिज़ाइन',
  buildSub: 'हर हिस्सा ख़ुद चुनें',
  preview: 'पूर्वावलोकन',
}

export const SETTINGS_PREMIUM_TEXT: Record<Lang, SettingsPremiumStrings> = withPacks<SettingsPremiumStrings>('web/src/v2/polish/settings/strings-settings-premium.ts#SETTINGS_PREMIUM_TEXT', {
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
