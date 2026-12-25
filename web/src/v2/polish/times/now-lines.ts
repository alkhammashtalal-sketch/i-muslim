// The words the times screen says about now and about the month, for both of its looks (TimesPremium.tsx «مزخرف»;
// theme/times/TimesInk.tsx «حبر»), so the two cannot say two things: the same strings, filled from the same state by the
// same rules as the classic card (PrayerTimes.tsx NextCard, MonthPage.tsx). Nothing is computed here, and no word is new.
import type { Lang } from '../../../../../shared/api'
import { forbiddenNow, forbiddenWindows } from '../../../daily/forbidden'
import { ymdIn } from '../../../daily/prayer'
import type { EndReason } from '../../../daily/prayer-window'
import { WIDGET_STRINGS } from '../../../native/widget-strings'
import { fill, gregorianText, hijriWritten } from '../../daily/format'
import type { Five } from '../../daily/prayer-state'
import type { TimesView } from '../../daily/PrayerTimes'
import { PRAYER_NOW } from '../../daily/strings-prayer-now'
import { TODAY } from '../../daily/strings-today'
import { sunanRowName } from '../../daily/sunan'

const DAY = 86_400_000
const SIX = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const

/** The current prayer's line, from the screen's own strings (PrayerTimes.tsx NextCard): «وقت … قائم — ينتهي …». */
export function currentLine(v: TimesView, lang: Lang): string | null {
  const s = TODAY[lang]
  const pn = PRAYER_NOW[lang]
  const cur = v.state!.now
  if (!cur.current) return null
  const nameOf = (n: Five) => sunanRowName(n, s.prayers[n], lang, v.friday)
  const ends = (r: EndReason) => (r === 'midnight' ? WIDGET_STRINGS[lang].midnight : r === 'sunrise' ? s.prayers.sunrise : nameOf(r))
  return cur.current === 'asr'
    ? fill(pn.asrLine, { p: nameOf('asr'), m: s.prayers.maghrib, t: v.t(cur.currentEndsAt!) })
    : cur.current === 'isha'
      ? fill(pn.ishaLine, { p: nameOf('isha'), r: ends(cur.endReason!), t: v.t(cur.currentEndsAt!) })
      : fill(pn.currentLine, { p: nameOf(cur.current), t: v.t(cur.currentEndsAt!), r: ends(cur.endReason!) })
}

/** «وقت الظهر قائم» alone, for a screen whose row says the end beside the prayer's own name («حتى ٢:٤٧», TimesInk.tsx; the
 *  council of 24 Dec 2026, item 11: one time stood four times on the screen). The words before the dash: in every language
 *  they are a sentence of their own (worker/test/ink-screens-1224.test.ts). */
export function currentNow(v: TimesView, lang: Lang): string | null {
  const cur = v.state!.now.current
  return cur ? fill(PRAYER_NOW[lang].currentLine.split(' — ')[0], { p: sunanRowName(cur, TODAY[lang].prayers[cur], lang, v.friday) }) : null
}

/** The lines beside the rows (PrayerTimes.tsx NextCard): the wait when no prayer is current, or the current line when its
 *  row is not today's; Duha; the forbidden window now; and whether rule 11's question stands. Null when there is none. */
export function nowLines(v: TimesView, lang: Lang) {
  const s = TODAY[lang]
  const pn = PRAYER_NOW[lang]
  const state = v.state!
  const cur = state.now
  const nameOf = (n: Five) => sunanRowName(n, s.prayers[n], lang, v.friday)
  const rowShown = SIX.some(v.isCurrentRow)
  const wait = !cur.current ? fill(cur.period === 'after_midnight' ? pn.afterMidnightLine : pn.afterSunriseLine, { p: cur.period === 'after_midnight' ? s.prayers.isha : nameOf(state.next.name) }) : null
  const line = wait ?? (rowShown ? null : currentLine(v, lang))
  const [afterSunrise, beforeZawal] = forbiddenWindows(state.today)
  const duha = cur.period === 'after_sunrise' && v.now < beforeZawal.from ? fill(pn.duhaLine, { a: v.t(afterSunrise.to), b: v.t(beforeZawal.from) }) : null
  const window = forbiddenNow(state.today, v.now)
  const forbidden = window ? { key: window.key, line: fill(s.forbiddenNowLine, { b: v.t(window.to) }) } : null
  const differ = cur.current === 'isha' || cur.period === 'after_midnight'
  if (!line && !duha && !forbidden && !differ) return null
  return { wait: !!wait, line, duha, forbidden, differ }
}

/** The month the screen opens on: its name, and the Hijri months it spans, as the month's page writes them (MonthPage.tsx:
 *  the civil noon moved by the calendar's offset, in UTC). */
export function monthWords(v: Pick<TimesView, 'now' | 'tz'>, lang: Lang, offset: number) {
  const today = ymdIn(v.now, v.tz)
  const last = new Date(Date.UTC(today.y, today.m, 0)).getUTCDate()
  const at = (d: number) => new Date(Date.UTC(today.y, today.m - 1, d, 12) + offset * DAY)
  const a = hijriWritten(at(1), lang, { month: 'long', year: 'numeric' }, 'UTC') ?? ''
  const b = hijriWritten(at(last), lang, { month: 'long', year: 'numeric' }, 'UTC') ?? ''
  const month = gregorianText(new Date(Date.UTC(today.y, today.m - 1, 15, 12)), lang, { month: 'long' }, 'UTC')
  return { day: today.d, month, hijri: a || b ? (a === b ? a : `${a} – ${b}`) : '' }
}
