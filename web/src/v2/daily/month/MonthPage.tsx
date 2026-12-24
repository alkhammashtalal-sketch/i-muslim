// «جدول مواقيت الشهر» at /today/month (ROADMAP 1.2 from add-on 0072-add68 §2: «الجدول الشهري للمواقيت مع المشاركة»;
// scope-1.3.2 row 2.5), opened from the times screen. A civil month at a time, with the previous and next months; each
// day's Gregorian and Hijri date (Umm al-Qura with the calendar's offset) and its six times from the times screen's own
// engine and settings (month-model.ts); today's row marked. «شارك الجدول» draws the month as an image on the device
// (month-image.ts) and hands it to the browser's share sheet, or saves it where there is none (on the web for now; see
// MonthShareSheet). Nothing here needs the network.
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Lang } from '../../../../../shared/api'
import { Sheet } from '../../../components/Sheet'
import { ymdIn, type DayTimes } from '../../../daily/prayer'
import { langMeta, useI18n } from '../../../i18n'
import { isNative } from '../../../native/platform'
import { InStyle } from '../../in-style'
import { toBlob } from '../../reading/share-image'
import { storeMark } from '../../reading/store-mark'
import { useReadingStrings } from '../../reading/ui'
import { fill, gregorianText, hijriWritten, timeOf } from '../format'
import { useHijriOffset } from '../hijri-offset'
import { IcPin } from '../icons'
import { PlaceSheet, usePlace, usePlaceName } from '../place'
import { useNow } from '../prayer-state'
import { RAMADAN } from '../ramadan/strings-ramadan'
import { Privacy, Screen } from '../Screen'
import { loadPrayerChoices, prayerOptions, resolvePrayer } from '../store'
import { TODAY } from '../strings-today'
import { civilNoon, hijriSpan, monthRows, namesHijriMonth, shiftMonth, type MonthRow } from './month-model'
import { drawMonthImage, type MonthImageInput } from './month-image'
import { MONTH } from './strings-month'
import '../ramadan/ramadan.css'
import './month.css'

const SIX = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const satisfies readonly (keyof DayTimes)[]
// B12 (relay/w1/topics/times-premium.md item 3): the premium table, in a build with VITE_POLISH_TIMES=on only; off, the
// literal null, the branch is dead code and its chunk is not in the build. It draws this page's own rows and words.
const MonthPremium = import.meta.env.VITE_POLISH_TIMES === 'on' ? lazy(() => import('../../polish/times/MonthPremium')) : null
// «حبر» (relay/w1/topics/design-system-ink.md; times/ink/addendum.md 4): the same rows in the reader's other style, in a
// build with VITE_THEME_INK=on beside it; off, null as above.
const MonthInk = import.meta.env.VITE_THEME_INK === 'on' && import.meta.env.VITE_POLISH_TIMES === 'on' ? lazy(() => import('../../../theme/times/MonthInk')) : null

/** What the premium table (polish/times/MonthPremium.tsx) draws: this page's own rows, titles and handlers. */
export type MonthView = {
  rows: MonthRow[] | null
  hasPlace: boolean
  title: string
  hijriTitle: string
  placeLine: string
  shift: number
  setShift: (n: number) => void
  isToday: (r: MonthRow) => boolean
  hijriAt: (r: MonthRow) => Date
  tz: string
  openPlace: () => void
  share: (() => void) | null
  sheets: ReactNode
}
const DAY = 86_400_000
const RTL = (lang: Lang) => langMeta(lang).dir === 'rtl'

/** The Hijri date of a row as the calendar writes it: the civil noon moved by the offset, in UTC. */
const hijriAt = (r: MonthRow, offset: number) => new Date(civilNoon(r.day).getTime() + offset * DAY)

export function MonthPage() {
  const { lang } = useI18n()
  const M = MONTH[lang]
  const s = TODAY[lang]
  const [place, setPlace] = usePlace()
  const placeName = usePlaceName(place)
  const [placeSheet, setPlaceSheet] = useState(false)
  const offset = useHijriOffset()
  const now = useNow(60_000)
  const tz = place?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone
  const today = ymdIn(now, tz)
  const [shift, setShift] = useState(0)
  const { y, m } = shiftMonth(today.y, today.m, shift)
  const prefs = useMemo(() => resolvePrayer(loadPrayerChoices(), place), [place])
  const opts = useMemo(() => prayerOptions(prefs), [prefs])
  const rows = useMemo(() => (place ? monthRows(place, y, m, opts, offset) : null), [place, y, m, opts, offset])

  const title = gregorianText(civilNoon({ y, m, d: 1 }), lang, { month: 'long', year: 'numeric' }, 'UTC')
  const span = rows ? hijriSpan(rows) : []
  const hijriTitle = useMemo(() => {
    if (!rows?.length || !span.length) return ''
    const first = rows.find((r) => r.hijri)!
    const last = [...rows].reverse().find((r) => r.hijri)!
    const a = hijriWritten(hijriAt(first, offset), lang, { month: 'long', year: 'numeric' }, 'UTC') ?? ''
    const b = hijriWritten(hijriAt(last, offset), lang, { month: 'long', year: 'numeric' }, 'UTC') ?? ''
    return a === b ? a : `${a} – ${b}`
  }, [rows, offset, lang])
  const placeLine = `${placeName ? `${placeName} · ` : ''}${fill(s.methodLine, { m: s.methods[prefs.method] })}`

  const t = (d: Date) => timeOf(d, lang, tz)
  const dateCell = (r: MonthRow) => gregorianText(civilNoon(r.day), lang, { weekday: 'short', day: 'numeric' }, 'UTC')
  // the month named on its first row; Arabic by its full name (the engine's short Arabic name is «جما٢»)
  const hijriCell = (r: MonthRow, i: number) =>
    !r.hijri ? '' : (hijriWritten(hijriAt(r, offset), lang, namesHijriMonth(rows!, i) ? { day: 'numeric', month: lang === 'ar' ? 'long' : 'short' } : { day: 'numeric' }, 'UTC') ?? '')
  const isToday = (r: MonthRow) => r.day.y === today.y && r.day.m === today.m && r.day.d === today.d

  // Today's row in view once, when the month opens on it: by its date cell, the column that stays in place, so the
  // table is not scrolled sideways (the row itself is wider than the phone, and scrolling to it moved the times under
  // the date column).
  const todayRef = useRef<HTMLTableRowElement>(null)
  useEffect(() => {
    if (shift === 0) todayRef.current?.querySelector('th')?.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'auto' })
  }, [!!rows])

  const [shareOpen, setShareOpen] = useState(false)
  const image: MonthImageInput | null = rows
    ? {
        rtl: RTL(lang),
        title: fill(M.shareTitle, { m: title }),
        hijri: hijriTitle,
        placeLine,
        heads: [M.colDate, M.colHijri, ...SIX.map((k) => s.prayers[k])],
        rows: rows.map((r, i) => [dateCell(r), hijriCell(r, i), ...SIX.map((k) => t(r[k]))]),
        note: RAMADAN[lang].tableNote,
        store: storeMark(lang),
      }
    : null

  // The place's and the image's sheets: the same in both designs.
  const sheets = (
    <>
      <PlaceSheet
        open={placeSheet}
        onClose={() => setPlaceSheet(false)}
        onPick={(p) => {
          setPlace(p)
          setPlaceSheet(false)
        }}
      />
      {image && <MonthShareSheet open={shareOpen} onClose={() => setShareOpen(false)} input={image} fileBase={`prayer-times-${y}-${String(m).padStart(2, '0')}`} />}
    </>
  )
  if (MonthPremium) {
    const v: MonthView = {
      rows,
      hasPlace: !!place,
      title,
      hijriTitle,
      placeLine,
      shift,
      setShift,
      isToday,
      hijriAt: (r) => hijriAt(r, offset),
      tz,
      openPlace: () => setPlaceSheet(true),
      share: !isNative() && rows ? () => setShareOpen(true) : null,
      sheets,
    }
    const ornate = (
      <Suspense fallback={null}>
        <MonthPremium v={v} />
      </Suspense>
    )
    return MonthInk ? <InStyle ink={<MonthInk v={v} />} ornate={ornate} /> : ornate
  }

  return (
    <Screen title={M.title}>
      <section className="dt-card dt-pad mt-head" data-testid="month-head">
        <div className="mt-nav">
          <button type="button" className="dt-chip mt-arrow" onClick={() => setShift(shift - 1)} aria-label={M.prev} data-testid="month-prev">
            <span aria-hidden="true">{RTL(lang) ? '›' : '‹'}</span>
          </button>
          <div className="mt-titles">
            <h2 data-testid="month-title">{title}</h2>
            {hijriTitle && <p className="mt-hijri" data-testid="month-hijri">{hijriTitle}</p>}
          </div>
          <button type="button" className="dt-chip mt-arrow" onClick={() => setShift(shift + 1)} aria-label={M.next} data-testid="month-next">
            <span aria-hidden="true">{RTL(lang) ? '‹' : '›'}</span>
          </button>
        </div>
        {shift !== 0 && (
          <button type="button" className="dt-textbtn" onClick={() => setShift(0)} data-testid="month-this">
            {M.thisMonth}
          </button>
        )}
      </section>

      {!place || !rows ? (
        <section className="dt-card dt-pad">
          <p className="dt-lead">{s.setCity}</p>
          <button type="button" className="dt-btn dt-btn-primary" onClick={() => setPlaceSheet(true)}>
            <IcPin />
            {s.placeTitle}
          </button>
        </section>
      ) : (
        <section className="dt-card dt-pad rm-table-card" aria-labelledby="mt-table-h">
          <h2 id="mt-table-h" className="sr-only">
            {fill(M.shareTitle, { m: title })}
          </h2>
          <p className="dt-note">{placeLine}</p>
          <div className="rm-scroll mt-scroll" tabIndex={0} role="region" aria-labelledby="mt-table-h">
            <table className="rm-table mt-table" data-testid="month-table">
              <thead>
                <tr>
                  <th scope="col" className="mt-stick">
                    {M.colDate}
                  </th>
                  <th scope="col">{M.colHijri}</th>
                  {SIX.map((k) => (
                    <th scope="col" key={k}>
                      {s.prayers[k]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => {
                  const on = isToday(r)
                  return (
                    <tr key={r.day.d} ref={on ? todayRef : undefined} className={`${on ? 'is-today' : ''}${r.weekday === 5 ? ' is-friday' : ''}`.trim() || undefined} aria-current={on ? 'date' : undefined}>
                      <th scope="row" className="mt-stick">
                        {dateCell(r)}
                      </th>
                      <td className={namesHijriMonth(rows, i) ? 'mt-hmonth' : undefined}>{hijriCell(r, i)}</td>
                      {SIX.map((k) => (
                        <td key={k} className={k === 'sunrise' ? 'mt-faint' : undefined}>
                          {t(r[k])}
                        </td>
                      ))}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <p className="dt-note">{RAMADAN[lang].tableNote}</p>
          {!isNative() && (
            <div className="dt-btn-row">
              <button type="button" className="dt-btn dt-btn-primary" onClick={() => setShareOpen(true)} data-testid="month-share">
                {M.share}
              </button>
            </div>
          )}
        </section>
      )}
      <Privacy>{s.privacyTimes}</Privacy>

      {sheets}
    </Screen>
  )
}

/** The image, «شارك» and «احفظ» (the reading's own words), as the other share sheets. */
function MonthShareSheet({ open, onClose, input, fileBase }: { open: boolean; onClose: () => void; input: MonthImageInput; fileBase: string }) {
  const { t } = useI18n()
  const r = useReadingStrings()
  const [got, setGot] = useState<{ url: string; canvas: HTMLCanvasElement } | null>(null)
  const key = JSON.stringify(input)
  useEffect(() => {
    if (!open) return
    let alive = true
    setGot(null)
    void drawMonthImage(JSON.parse(key) as MonthImageInput).then((canvas) => alive && setGot({ url: canvas.toDataURL('image/png'), canvas }))
    return () => {
      alive = false
    }
  }, [open, key])
  const fileName = `${fileBase}.png`
  const text = `${input.title}\n${input.placeLine}`
  const save = async () => {
    if (!got) return
    const blob = await toBlob(got.canvas)
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = fileName
    document.body.appendChild(a)
    a.click()
    a.remove()
  }
  // The browser's share sheet with the image, else a download. Inside the iPhone and Android apps the image is not
  // offered yet: the system sheet's «Save Image» asks for Photos with a purpose text that names the ayah's image and
  // «شارك العلم» only (ios/App/App/*.lproj/InfoPlist.strings, worker/test/native-shell.test.ts, add-on 0072-add223);
  // naming this table there is the coordinator's call (add-on 0072-add287 §1 report).
  const share = async () => {
    if (!got) return
    try {
      const file = new File([await toBlob(got.canvas)], fileName, { type: 'image/png' })
      const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean }
      if (nav.share && nav.canShare?.({ files: [file] })) return void (await nav.share({ files: [file], title: input.title, text }).catch(() => undefined))
    } catch {
      // handed over by download instead
    }
    await save()
  }
  return (
    <Sheet open={open} onClose={onClose} title={input.title}>
      {got ? (
        <img className="rd-share-preview mt-preview" src={got.url} alt={input.title} data-testid="month-share-image" />
      ) : (
        <p className="small" role="status">
          {t.readerLoading}
        </p>
      )}
      <div className="rd-share-buttons">
        <button type="button" className="rd-primary" onClick={share} disabled={!got} data-testid="month-share-go">
          {r.shareImage}
        </button>
        <button type="button" className="rd-secondary" onClick={save} disabled={!got}>
          {r.saveImage}
        </button>
      </div>
    </Sheet>
  )
}
