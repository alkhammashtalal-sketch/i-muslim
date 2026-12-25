// «أرسل جدول رمضان» (the council, 24 December, item 21): the month's times as a picture, by the maker of «جدول مواقيت الشهر»
// (month/month-image.ts), handed to the system's share sheet. The page's own rows (ramadan-model.ts monthTable): the end of
// suhoor in it is the Fajr adhan, as on the page, and no «إمساك».
import { lazy, Suspense, useState } from 'react'
import type { Lang } from '../../../../../shared/api'
import { langMeta } from '../../../i18n'
import { storeMark } from '../../reading/store-mark'
import { clockText, fill, gregorianText, num } from '../format'
import type { MonthImageInput } from '../month/month-image'
import { TODAY } from '../strings-today'
import type { TableRow } from './ramadan-model'
import { RAMADAN } from './strings-ramadan'

const Sheet = lazy(() => import('../month/MonthShareSheet'))
const SIX = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const

/** The picture's words and rows. Pure but for the store's address. */
export function timetableImage(rows: readonly TableRow[], year: number, placeLine: string, lang: Lang, tz: string): Omit<MonthImageInput, 'store'> {
  const R = RAMADAN[lang]
  const s = TODAY[lang]
  const noon = (d: TableRow['day']) => new Date(Date.UTC(d.y, d.m - 1, d.d, 12))
  const at = (d: TableRow['day'], o: Intl.DateTimeFormatOptions) => gregorianText(noon(d), lang, o, 'UTC')
  const sub: Partial<Record<(typeof SIX)[number], string>> = { fajr: R.fajrSub, maghrib: s.iftar }
  return {
    rtl: langMeta(lang).dir === 'rtl',
    title: fill(R.yearTitle, { y: num(year, lang) }),
    hijri: rows.length ? `${at(rows[0].day, { day: 'numeric', month: 'long' })} – ${at(rows[rows.length - 1].day, { day: 'numeric', month: 'long', year: 'numeric' })}` : '',
    placeLine,
    heads: [R.colDate, R.colDay, ...SIX.map((k) => (sub[k] ? `${s.prayers[k]}\n${sub[k]}` : s.prayers[k]))],
    rows: rows.map((r) => [at(r.day, { weekday: 'short', day: 'numeric', month: 'short' }), num(r.n, lang), ...SIX.map((k) => clockText(r[k], lang, tz))]),
    note: R.tableNote,
  }
}

export function SendTimetable({ rows, year, placeLine, lang, tz, className }: { rows: readonly TableRow[]; year: number; placeLine: string; lang: Lang; tz: string; className: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)} aria-haspopup="dialog" data-testid="ramadan-send">
        {RAMADAN[lang].sendTable}
      </button>
      {open && (
        <Suspense fallback={null}>
          <Sheet open onClose={() => setOpen(false)} input={{ ...timetableImage(rows, year, placeLine, lang, tz), store: storeMark(lang) }} fileBase={`ramadan-${year}`} />
        </Suspense>
      )}
    </>
  )
}
