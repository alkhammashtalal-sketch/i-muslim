// The Hijri date on the day card's disc (Umm al-Qura through Intl), shared with the iOS widgets (reply 0046), so the
// widget's date is the card's own: the day, the month, the year (with «هـ» in Arabic), and the full date. The card and
// the widgets' file (native/widget-data.ts) both pass the same Hijri offset (add-on 0071-add15 §3).
import { hijriFormatParts, umalquraSupported } from '../../daily/hijri'
import { numberLocale } from '../../i18n/digits'

export type HijriDisc = { day: string; month: string; year: string; full: string }

/** `offsetDays`: the Hijri offset in days (the user's and the global one, web/src/daily/hijri.ts totalOffset), applied
 *  as hijriParts applies it, so the card's disc and its occasion line name the same day (add-on 0071-add15 §3). */
export function hijriDisc(lang: string, at: Date, timeZone?: string, offsetDays = 0): HijriDisc | null {
  if (!umalquraSupported()) return null
  const tag = numberLocale(lang, { ca: 'islamic-umalqura' })
  const opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric', ...(timeZone ? { timeZone } : {}) }
  const p = hijriFormatParts(new Intl.DateTimeFormat(tag, opts), at, opts.month, offsetDays)
  const v = (t: string) => p.find((x) => x.type === t)?.value ?? ''
  // The era «هـ» as on the board, in Arabic; other languages write it as a word (ہجری, AH…) that does not fit the
  // disc, so there the disc shows the year alone and the card's label carries the full date with its era.
  // Android 10's web view (74) names no era among an Arabic date's parts: its home said «رجب ١٤٤٨» where the iPhone's has «هـ».
  const year = lang === 'ar' ? `${v('year')}${v('era').trim() || 'هـ'}` : v('year')
  return { day: v('day'), month: v('month'), year, full: p.map((x) => x.value).join('') }
}
