// Interface strings of «جدول مواقيت الشهر» (scope-1.3.2 row 2.5, add-on 0072-add68 §2). Arabic and English reviewed,
// the others machine translation as the rest of the interface; the later languages from their packs (decision 449).
// The prayers' names, the method line, «اضبط مدينتك» come from strings-today.ts; the note under the table is the Ramadan
// table's (strings-ramadan.ts tableNote); «شارك» and «احفظ» on the image's sheet are the reading's.
import type { Lang } from '../../../../../shared/api'
import { withPacks } from '../../../i18n/pack-core'

/** «جدول مواقيت الشهر» at /today/month. */
export const MONTH_PATH = '/today/month'

const en = {
  title: 'Monthly prayer times',
  prev: 'Previous month',
  next: 'Next month',
  thisMonth: 'This month',
  colDate: 'Date',
  colHijri: 'Hijri',
  share: 'Share the timetable',
  shareTitle: 'Prayer times — {m}',
}
export type MonthStrings = typeof en

const ar: MonthStrings = {
  title: 'جدول مواقيت الشهر',
  prev: 'الشهر السابق',
  next: 'الشهر التالي',
  thisMonth: 'هذا الشهر',
  colDate: 'التاريخ',
  colHijri: 'الهجري',
  share: 'شارك الجدول',
  shareTitle: 'مواقيت الصلاة — {m}',
}

const ur: MonthStrings = {
  title: 'مہینے کے اوقاتِ نماز',
  prev: 'پچھلا مہینہ',
  next: 'اگلا مہینہ',
  thisMonth: 'یہ مہینہ',
  colDate: 'تاریخ',
  colHijri: 'ہجری',
  share: 'جدول شیئر کریں',
  shareTitle: 'اوقاتِ نماز — {m}',
}

const id: MonthStrings = {
  title: 'Jadwal salat bulanan',
  prev: 'Bulan sebelumnya',
  next: 'Bulan berikutnya',
  thisMonth: 'Bulan ini',
  colDate: 'Tanggal',
  colHijri: 'Hijriah',
  share: 'Bagikan jadwal',
  shareTitle: 'Jadwal salat — {m}',
}

const ms: MonthStrings = {
  title: 'Jadual waktu solat bulanan',
  prev: 'Bulan sebelumnya',
  next: 'Bulan seterusnya',
  thisMonth: 'Bulan ini',
  colDate: 'Tarikh',
  colHijri: 'Hijrah',
  share: 'Kongsi jadual',
  shareTitle: 'Waktu solat — {m}',
}

const tr: MonthStrings = {
  title: 'Aylık namaz vakitleri',
  prev: 'Önceki ay',
  next: 'Sonraki ay',
  thisMonth: 'Bu ay',
  colDate: 'Tarih',
  colHijri: 'Hicri',
  share: 'Çizelgeyi paylaş',
  shareTitle: 'Namaz vakitleri — {m}',
}

const fr: MonthStrings = {
  title: 'Horaires de prière du mois',
  prev: 'Mois précédent',
  next: 'Mois suivant',
  thisMonth: 'Ce mois-ci',
  colDate: 'Date',
  colHijri: 'Hégire',
  share: 'Partager les horaires',
  shareTitle: 'Horaires de prière — {m}',
}

const es: MonthStrings = {
  title: 'Horarios de oración del mes',
  prev: 'Mes anterior',
  next: 'Mes siguiente',
  thisMonth: 'Este mes',
  colDate: 'Fecha',
  colHijri: 'Hégira',
  share: 'Compartir los horarios',
  shareTitle: 'Horarios de oración — {m}',
}

const bn: MonthStrings = {
  title: 'মাসিক নামাজের সময়সূচি',
  prev: 'আগের মাস',
  next: 'পরের মাস',
  thisMonth: 'এই মাস',
  colDate: 'তারিখ',
  colHijri: 'হিজরি',
  share: 'সময়সূচি শেয়ার করুন',
  shareTitle: 'নামাজের সময় — {m}',
}

const hi: MonthStrings = {
  title: 'महीने भर के नमाज़ के समय',
  prev: 'पिछला महीना',
  next: 'अगला महीना',
  thisMonth: 'यह महीना',
  colDate: 'तारीख़',
  colHijri: 'हिजरी',
  share: 'समय-सारणी साझा करें',
  shareTitle: 'नमाज़ के समय — {m}',
}

export const MONTH: Record<Lang, MonthStrings> = withPacks<MonthStrings>('web/src/v2/daily/month/strings-month.ts#MONTH', { ar, en, ur, id, ms, tr, fr, es, bn, hi })
