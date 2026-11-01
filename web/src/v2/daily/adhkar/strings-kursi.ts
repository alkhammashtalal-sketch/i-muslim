// Add-on 0072-add76 §3: the new words of ayat al-kursi's card and its «في المسألة خلاف» box, in the ten UI languages
// (CLAUDE.md §4: Arabic and English reviewed, the other eight machine-translated as the UI is). The fixed sentence of
// rule 11, the referral and the fatwa link are the app's own (i18n: disputedText, referralBody, referralButton,
// referralFatwaLink), and «الدرر السنية» is the hadith screen's (v2/hadith/strings.ts dorarName).
import type { Lang } from '../../../../../shared/api'

export type KursiStrings = {
  /** The card's name for screen readers. */
  name: string
  /** The box's title, as Talal wrote it (add-on 0072-add76 §3). */
  badge: string
  /** The labels of a text's fields when a source gives them apart (sunnah.com). */
  narrator: string
  takhrij: string
  grade: string
  /** The design check's stand-in for a value not yet gathered (VITE_KURSI_PREVIEW=stub builds only). */
  pendingValue: string
}

const ar: KursiStrings = { name: 'آية الكرسي', badge: 'في المسألة خلاف', narrator: 'الراوي', takhrij: 'المخرّج والرقم', grade: 'الدرجة ومن حكم', pendingValue: '—' }
const en: KursiStrings = { name: 'Ayat al-Kursi', badge: 'A disputed matter', narrator: 'Narrator', takhrij: 'Source and number', grade: 'Grade and who graded', pendingValue: '—' }
const ur: KursiStrings = { name: 'آیت الکرسی', badge: 'اس مسئلے میں اختلاف ہے', narrator: 'راوی', takhrij: 'تخریج اور نمبر', grade: 'درجہ اور حکم لگانے والے', pendingValue: '—' }
const id: KursiStrings = { name: 'Ayat Kursi', badge: 'Masalah yang diperselisihkan', narrator: 'Perawi', takhrij: 'Sumber dan nomor', grade: 'Derajat dan yang menilainya', pendingValue: '—' }
const ms: KursiStrings = { name: 'Ayat Kursi', badge: 'Perkara yang diperselisihkan', narrator: 'Perawi', takhrij: 'Sumber dan nombor', grade: 'Darjat dan yang menilainya', pendingValue: '—' }
const tr: KursiStrings = { name: 'Âyetü’l-Kürsî', badge: 'İhtilaflı bir mesele', narrator: 'Ravi', takhrij: 'Kaynak ve numara', grade: 'Derece ve hükmü veren', pendingValue: '—' }
const fr: KursiStrings = { name: 'Le verset du Trône', badge: 'Une question débattue', narrator: 'Rapporteur', takhrij: 'Source et numéro', grade: 'Degré et qui l’a jugé', pendingValue: '—' }
const es: KursiStrings = { name: 'La aleya del Trono', badge: 'Una cuestión debatida', narrator: 'Narrador', takhrij: 'Fuente y número', grade: 'Grado y quién lo juzgó', pendingValue: '—' }
const bn: KursiStrings = { name: 'আয়াতুল কুরসি', badge: 'মতভেদপূর্ণ বিষয়', narrator: 'বর্ণনাকারী', takhrij: 'উৎস ও নম্বর', grade: 'মান ও যিনি নির্ধারণ করেছেন', pendingValue: '—' }
const hi: KursiStrings = { name: 'आयतुल कुर्सी', badge: 'मतभेद वाला मसला', narrator: 'रावी', takhrij: 'स्रोत और संख्या', grade: 'दर्जा और जिसने तय किया', pendingValue: '—' }

export const KURSI_S: Record<Lang, KursiStrings> = { ar, en, ur, id, ms, tr, fr, es, bn, hi }
