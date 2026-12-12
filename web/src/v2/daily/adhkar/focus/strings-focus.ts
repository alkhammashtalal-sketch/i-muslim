// The adhkar's reading mode (relay/w1/topics/adhkar-focus.md G3; AdhkarFocus.tsx) and its vibration switch in the
// settings (G4.4; HapticsSetting.tsx): our interface words only, in every built language in the same commit (CLAUDE.md
// §4). Arabic and English reviewed; the other eight and the later languages (their packs, web/src/i18n/packs) machine
// translations of the interface (CLAUDE.md §4). No sacred text here: every dhikr, its count, grade and virtue come from
// the data, as the list shows them. The rest of the screen's words are the list's own (strings-tools.ts: «تمّ»,
// «اضغط مع كل مرة.», «عددت مرة: …», the lists' names), so the two say the same thing in the same words.
import type { Lang } from '../../../../../../shared/api'
import { withPacks } from '../../../../i18n/pack-core'

export type FocusStrings = {
  /** The header's button to the whole page as it is (G3.6). */
  list: string
  /** Under the progress: «٤ من ٨» ({n} the dhikr, {of} the list's number). */
  ofN: string
  /** Under the words: the button that opens the sheet with the virtue, the source line, the explanation and the hadith. */
  more: string
  /** The arrows' names for a screen reader. */
  prev: string
  next: string
  /** A dhikr whose hadith states no number (G3.4): the circle reads «تمّ», this line under it, and its name. */
  markHint: string
  markAria: string
  /** The closing screen (G3.7) of each list. */
  closing: Record<'morning' | 'evening' | 'night', string>
  back: string
  again: string
  /** The settings' switch (G4.4): its section, its name, and what it does. */
  hapticsTitle: string
  haptics: string
  hapticsHint: string
}

const ar: FocusStrings = {
  list: 'القائمة',
  ofN: '{n} من {of}',
  more: 'فضله وشرحه',
  prev: 'الذكر السابق',
  next: 'الذكر التالي',
  markHint: 'اضغط بعد أن تقوله.',
  markAria: 'قلتُه، إلى الذكر التالي',
  closing: { morning: 'تمّت أذكار الصباح', evening: 'تمّت أذكار المساء', night: 'تمّت أذكار الليل' },
  back: 'رجوع',
  again: 'من البداية',
  hapticsTitle: 'الاهتزاز',
  haptics: 'اهتزاز الأذكار',
  hapticsHint: 'لمسة خفيفة مع كل ضغطة على العدّاد، وعند تمام العدد، وعند ختام الأذكار.',
}

const en: FocusStrings = {
  list: 'List',
  ofN: '{n} of {of}',
  more: 'Virtue and explanation',
  prev: 'Previous dhikr',
  next: 'Next dhikr',
  markHint: 'Tap once you have said it.',
  markAria: 'Said it, on to the next dhikr',
  closing: { morning: 'Morning adhkar complete', evening: 'Evening adhkar complete', night: 'Night adhkar complete' },
  back: 'Back',
  again: 'From the start',
  hapticsTitle: 'Vibration',
  haptics: 'Adhkar vibration',
  hapticsHint: 'A light tap with each count, when the count is complete, and at the end of the adhkar.',
}

const ur: FocusStrings = {
  list: 'فہرست',
  ofN: '{of} میں سے {n}',
  more: 'فضیلت اور شرح',
  prev: 'پچھلا ذکر',
  next: 'اگلا ذکر',
  markHint: 'پڑھ لینے کے بعد دبائیں۔',
  markAria: 'پڑھ لیا، اگلا ذکر',
  closing: { morning: 'صبح کے اذکار مکمل ہوئے', evening: 'شام کے اذکار مکمل ہوئے', night: 'رات کے اذکار مکمل ہوئے' },
  back: 'واپس',
  again: 'شروع سے',
  hapticsTitle: 'ارتعاش',
  haptics: 'اذکار کا ارتعاش',
  hapticsHint: 'گنتی کے ہر دباؤ پر، تعداد مکمل ہونے پر اور اذکار کے اختتام پر ہلکا ارتعاش۔',
}

const id: FocusStrings = {
  list: 'Daftar',
  ofN: '{n} dari {of}',
  more: 'Keutamaan dan penjelasan',
  prev: 'Zikir sebelumnya',
  next: 'Zikir berikutnya',
  markHint: 'Tekan setelah Anda mengucapkannya.',
  markAria: 'Sudah diucapkan, ke zikir berikutnya',
  closing: { morning: 'Zikir pagi selesai', evening: 'Zikir petang selesai', night: 'Zikir malam selesai' },
  back: 'Kembali',
  again: 'Dari awal',
  hapticsTitle: 'Getaran',
  haptics: 'Getaran zikir',
  hapticsHint: 'Getaran ringan setiap hitungan, saat jumlahnya tercapai, dan di akhir zikir.',
}

const ms: FocusStrings = {
  list: 'Senarai',
  ofN: '{n} daripada {of}',
  more: 'Kelebihan dan penjelasan',
  prev: 'Zikir sebelumnya',
  next: 'Zikir seterusnya',
  markHint: 'Tekan selepas anda membacanya.',
  markAria: 'Sudah dibaca, ke zikir seterusnya',
  closing: { morning: 'Zikir pagi selesai', evening: 'Zikir petang selesai', night: 'Zikir malam selesai' },
  back: 'Kembali',
  again: 'Dari awal',
  hapticsTitle: 'Getaran',
  haptics: 'Getaran zikir',
  hapticsHint: 'Getaran ringan setiap kiraan, apabila bilangan cukup, dan di akhir zikir.',
}

const tr: FocusStrings = {
  list: 'Liste',
  ofN: '{n} / {of}',
  more: 'Fazileti ve açıklaması',
  prev: 'Önceki zikir',
  next: 'Sonraki zikir',
  markHint: 'Söyledikten sonra dokunun.',
  markAria: 'Söyledim, sonraki zikre geç',
  closing: { morning: 'Sabah zikirleri tamamlandı', evening: 'Akşam zikirleri tamamlandı', night: 'Gece zikirleri tamamlandı' },
  back: 'Geri',
  again: 'Baştan',
  hapticsTitle: 'Titreşim',
  haptics: 'Zikir titreşimi',
  hapticsHint: 'Her sayımda, sayı tamamlanınca ve zikirlerin sonunda hafif bir titreşim.',
}

const fr: FocusStrings = {
  list: 'Liste',
  ofN: '{n} sur {of}',
  more: 'Mérite et explication',
  prev: 'Dhikr précédent',
  next: 'Dhikr suivant',
  markHint: 'Touchez une fois que vous l’avez dit.',
  markAria: 'Dit, passer au dhikr suivant',
  closing: { morning: 'Adhkar du matin terminés', evening: 'Adhkar du soir terminés', night: 'Adhkar de la nuit terminés' },
  back: 'Retour',
  again: 'Depuis le début',
  hapticsTitle: 'Vibration',
  haptics: 'Vibration des adhkar',
  hapticsHint: 'Une légère vibration à chaque compte, quand le nombre est atteint et à la fin des adhkar.',
}

const es: FocusStrings = {
  list: 'Lista',
  ofN: '{n} de {of}',
  more: 'Mérito y explicación',
  prev: 'Dhikr anterior',
  next: 'Dhikr siguiente',
  markHint: 'Toca cuando lo hayas dicho.',
  markAria: 'Dicho, pasar al siguiente dhikr',
  closing: { morning: 'Adhkar de la mañana completados', evening: 'Adhkar de la tarde completados', night: 'Adhkar de la noche completados' },
  back: 'Volver',
  again: 'Desde el principio',
  hapticsTitle: 'Vibración',
  haptics: 'Vibración de los adhkar',
  hapticsHint: 'Una vibración suave en cada cuenta, al completar el número y al terminar los adhkar.',
}

const bn: FocusStrings = {
  list: 'তালিকা',
  ofN: '{of}-এর মধ্যে {n}',
  more: 'ফজিলত ও ব্যাখ্যা',
  prev: 'আগের যিকির',
  next: 'পরের যিকির',
  markHint: 'বলা হলে চাপুন।',
  markAria: 'বলা হয়েছে, পরের যিকিরে যান',
  closing: { morning: 'সকালের যিকির সম্পন্ন', evening: 'সন্ধ্যার যিকির সম্পন্ন', night: 'রাতের যিকির সম্পন্ন' },
  back: 'ফিরে যান',
  again: 'শুরু থেকে',
  hapticsTitle: 'কম্পন',
  haptics: 'যিকিরের কম্পন',
  hapticsHint: 'প্রতিটি গণনায়, সংখ্যা পূর্ণ হলে এবং যিকির শেষে হালকা কম্পন।',
}

const hi: FocusStrings = {
  list: 'सूची',
  ofN: '{of} में से {n}',
  more: 'फ़ज़ीलत और व्याख्या',
  prev: 'पिछला ज़िक्र',
  next: 'अगला ज़िक्र',
  markHint: 'पढ़ लेने के बाद दबाएँ।',
  markAria: 'पढ़ लिया, अगले ज़िक्र पर जाएँ',
  closing: { morning: 'सुबह के अज़कार पूरे हुए', evening: 'शाम के अज़कार पूरे हुए', night: 'रात के अज़कार पूरे हुए' },
  back: 'वापस',
  again: 'शुरू से',
  hapticsTitle: 'कंपन',
  haptics: 'अज़कार का कंपन',
  hapticsHint: 'हर गिनती पर, संख्या पूरी होने पर और अज़कार के अंत में हल्का कंपन।',
}

export const FOCUS_TEXT: Record<Lang, FocusStrings> = withPacks<FocusStrings>('web/src/v2/daily/adhkar/focus/strings-focus.ts#FOCUS_TEXT', { ar, en, ur, id, ms, tr, fr, es, bn, hi })
