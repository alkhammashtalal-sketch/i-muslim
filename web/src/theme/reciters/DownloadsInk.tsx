// «التنزيلات» in «حبر» (reciters/ink/ink-2-downloads.png and its addendum), read only in a build with VITE_THEME_INK=on and
// VITE_POLISH_RECITERS=on, and only when the reader's style is «حبر». Every action of the ornate page
// (polish/reciters/DownloadsPremium.tsx) stays, over the same store (quran/downloads.ts, wifi-only.ts):
//   1 the whole size first, and the suras on the device in a thin ring whose gold arc is their share of one Mushaf;
//     or, with nothing here, the two ways to begin;
//   2 the download in progress: his photo, his name, how much is done, hold or go on, and cancel when it is held;
//   3 «التنزيل على الواي فاي فقط»;
//   4 by reciter: each opens his suras, a sura deleted, and all of his after the same confirmation.
import { useEffect, useState } from 'react'
import { numberLocale, useI18n } from '../../i18n'
import { countSepOf, countsApart } from '../../i18n/digits'
import {
  cancelAll,
  deleteReciter,
  deleteSura,
  downloadedBytes,
  downloadedReciters,
  downloadedSuras,
  formatBytes,
  isDownloaded,
  pauseAll,
  resumeAll,
  suraBytes,
  useDownloads,
} from '../../quran/downloads'
import { DOWNLOADS } from '../../quran/download-strings'
import { fmt, numFmt } from '../../quran/format'
import { allReciters, reciterLabel, useOnline } from '../../quran/recitation'
import { navigate } from '../../quran/route'
import { sepOf } from '../../v2/daily/arabic-marks'
import { openToday } from '../../v2/daily/Screen'
import { askMushafFocus, IcTrash, IcWifi } from '../../v2/polish/reciters/parts'
import { stopSample } from '../../v2/polish/reciters/sample'
import { RECITERS_PREMIUM_TEXT, totalLabel } from '../../v2/polish/reciters/strings-reciters-premium'
import { setWifiOnly, useWifiPref } from '../../v2/polish/reciters/wifi-only'
import { DISPLAY } from '../../v2/reading/display-strings'
import { IcDownload } from '../../v2/reading/icons'
import { ReciterAvatar } from '../../v2/reading/ReciterAvatar'
import { isolate, useSuras } from '../../v2/reading/useSuraNames'
import { InkBar, InkButton, InkChevron, InkDivider, InkIconButton, InkList, InkPage, InkPause, InkRow, InkSection, InkSub, InkSwitch, useInitials, useWholeShell } from '../kit'
import { DOWNLOADS_FRAMES } from './frames'
import './downloads-ink.css'

const back = () => (history.state?.muslimToday ? history.back() : navigate('/quran'))

export default function DownloadsInk() {
  const { lang } = useI18n()
  const t = DOWNLOADS[lang]
  const P = RECITERS_PREMIUM_TEXT[lang]
  const num = numFmt(lang)
  useDownloads()
  useWholeShell()
  useInitials()
  const suras = useSuras()
  const wifi = useWifiPref()
  const [ask, setAsk] = useState<number | null>(null)
  const [open, setOpen] = useState<number | null>(null)
  const reads = downloadedReciters()
  const suraName = (n: number) => suras?.find((s) => s.n === n)?.name ?? num(n)
  useEffect(() => () => stopSample(), [])
  // a reciter deleted: his list closes
  useEffect(() => {
    if (open !== null && !reads.includes(open)) setOpen(null)
  }, [open, reads])
  const count = reads.reduce((a, r) => a + downloadedSuras(r).length, 0)
  const opened = open !== null ? allReciters().find((x) => x.read === open) : undefined

  return (
    <InkPage title={t.title} testId="downloads-ink" className="dli" inMain onBack={back} frames={DOWNLOADS_FRAMES}>
      <InkDivider />
      {reads.length === 0 ? (
        <section className="dli-empty" aria-labelledby="dli-empty-h" data-testid="rcp-empty">
          <span className="dli-none" aria-hidden="true">
            <IcDownload size={26} />
          </span>
          <h2 className="dli-empty-t" id="dli-empty-h">
            {P.emptyTitle}
          </h2>
          <p className="dli-empty-s">{P.emptyBody}</p>
          <InkButton
            onClick={() => {
              askMushafFocus()
              openToday('/quran/reciters')
            }}
            testId="rcp-empty-mushaf"
          >
            {P.emptyMushaf}
          </InkButton>
          <InkButton kind="line" onClick={() => openToday('/quran/reciters')} testId="rcp-empty-pick">
            {P.emptyPick}
          </InkButton>
        </section>
      ) : (
        <section className="dli-total" aria-labelledby="dli-total-k" data-testid="downloads-total">
          <div className="dli-total-t">
            <p className="dli-total-k" id="dli-total-k">
              {totalLabel(t.total)}
            </p>
            <p className="dli-total-b" data-testid="rcp-total-size">
              {formatBytes(downloadedBytes(), lang)}
            </p>
            <p className="dli-total-s">{P.offline}</p>
          </div>
          <Ring n={count} label={P.ringLabel} lang={lang} />
        </section>
      )}
      <Active />
      <div className="ik-row dli-wifi" data-testid="rcp-wifi">
        <span className="dli-wifi-i" aria-hidden="true">
          <IcWifi />
        </span>
        <span className="ik-row-text">
          <span className="ik-row-t" id="dli-wifi-t">
            {P.wifiTitle}
          </span>
          <span className="ik-row-s">{P.wifiSub}</span>
        </span>
        <InkSwitch on={wifi.on} onChange={setWifiOnly} labelledBy="dli-wifi-t" testId="rcp-wifi-switch" />
      </div>
      {reads.length > 0 && (
        <>
          <InkSection id="dli-by">{P.byReciter}</InkSection>
          <div className="ik-list" role="group" aria-labelledby="dli-by">
            {reads.map((read) => {
              const r = allReciters().find((x) => x.read === read)
              if (!r) return null
              return (
                <button
                  key={read}
                  type="button"
                  className="ik-row is-link dli-who"
                  aria-expanded={open === read}
                  aria-controls={open === read ? 'dli-open' : undefined}
                  onClick={() => {
                    setAsk(null)
                    setOpen(open === read ? null : read)
                  }}
                  data-testid={`downloads-${read}`}
                >
                  <ReciterAvatar reciter={r} />
                  <span className="ik-row-text">
                    <span className="ik-row-t dli-name">{reciterLabel(r, lang)}</span>
                    <span className="ik-row-s">{countsApart(fmt(t.suras, { n: num(downloadedSuras(read).length), size: formatBytes(downloadedBytes(read), lang) }), lang)}</span>
                  </span>
                  <InkChevron />
                </button>
              )
            })}
          </div>
          {opened && (
            <section id="dli-open" aria-labelledby="dli-open-h" data-testid={`downloads-open-${opened.read}`}>
              <InkSection id="dli-open-h">{reciterLabel(opened, lang)}</InkSection>
              <InkList>
                {downloadedSuras(opened.read).map((s) => (
                  <InkRow
                    key={s}
                    lead={
                      <span className="ik-disc dli-n" aria-hidden="true">
                        {num(s)}
                      </span>
                    }
                    title={isolate(suraName(s))}
                    sub={<InkSub>{formatBytes(suraBytes(opened.read, s), lang)}</InkSub>}
                    end={
                      <InkIconButton className="dli-del" label={fmt(t.removeSura, { name: suraName(s) })} onClick={() => void deleteSura(opened.read, s)} testId={`downloads-sura-${s}`}>
                        <IcTrash size={19} />
                      </InkIconButton>
                    }
                  />
                ))}
              </InkList>
              {ask === opened.read ? (
                <div className="dli-ask" role="group" aria-labelledby="dli-open-h">
                  <p>
                    {fmt(t.removeReciterConfirm, {
                      n: num(downloadedSuras(opened.read).length),
                      name: reciterLabel(opened, lang),
                      size: formatBytes(downloadedBytes(opened.read), lang),
                    })}
                  </p>
                  <InkButton
                    kind="line"
                    className="dli-gone"
                    onClick={() => {
                      const read = opened.read
                      setAsk(null)
                      setOpen(null)
                      void deleteReciter(read)
                    }}
                    testId={`downloads-delete-${opened.read}`}
                  >
                    {t.remove}
                  </InkButton>
                  <InkButton kind="line" onClick={() => setAsk(null)}>
                    {t.cancel}
                  </InkButton>
                </div>
              ) : (
                <p className="dli-end">
                  <button type="button" className="ik-link dli-all ik-tap" onClick={() => setAsk(opened.read)} data-testid={`downloads-ask-delete-${opened.read}`}>
                    <IcTrash size={17} />
                    <span className="ik-link-t">{t.removeReciter}</span>
                  </button>
                </p>
              )}
            </section>
          )}
        </>
      )}
    </InkPage>
  )
}

/** The suras on the device in a thin ring; its gold arc their share of one Mushaf (whole past 114). */
function Ring({ n, label, lang }: { n: number; label: string; lang: string }) {
  const C = 2 * Math.PI * 42
  // «سورة منزّلة» in the ring as on the board; a word longer than the ring is wide (German's, English's) under it
  const under = label.split(/\s+/).some((w) => [...w].length > 8)
  return (
    <div className="dli-ring-w" data-testid="rcp-ring">
      <div className="dli-ring">
        <svg viewBox="0 0 88 88" aria-hidden="true" focusable="false">
          <circle className="dli-ring-l" cx="44" cy="44" r="42" />
          <circle className="dli-ring-a" cx="44" cy="44" r="42" strokeDasharray={C} strokeDashoffset={C * (1 - Math.min(1, n / 114))} transform="rotate(-90 44 44)" />
        </svg>
        <span className="dli-ring-v">
          <b>{new Intl.NumberFormat(numberLocale(lang)).format(n)}</b>
          {!under && <span>{label}</span>}
        </span>
      </div>
      {under && <span className="dli-ring-o">{label}</span>}
    </div>
  )
}

/** The download in progress; a single sura from its page shows its own share. */
function Active() {
  const { lang } = useI18n()
  const t = DOWNLOADS[lang]
  const s = DISPLAY[lang]
  const P = RECITERS_PREMIUM_TEXT[lang]
  const num = numFmt(lang)
  const { queue: q, job } = useDownloads()
  const online = useOnline()
  const wifi = useWifiPref()
  const read = q?.read ?? job?.read
  const r = read === undefined ? undefined : allReciters().find((x) => x.read === read)
  if (!r) return null
  const pct = (a: number, b: number) => new Intl.NumberFormat(numberLocale(lang), { style: 'percent', maximumFractionDigits: 0 }).format(b ? Math.min(1, a / b) : 0)
  let share = 0
  let line = ''
  if (q) {
    const have = q.all ? q.all.filter((x) => isDownloaded(q.read, x)).length : downloadedSuras(q.read).length
    const all = q.all ? q.all.length : 114
    share = have / all
    const done = q.all ? fmt(s.rangeProgress, { n: num(have), m: num(all) }) : fmt(t.progress, { n: num(have), m: num(114) })
    // «جارٍ التنزيل ٣١٪، على جهازك ٣٦ …»: no dot beside a number whose zero is a dot (Urdu's and Persian's held line opens with one)
    line = q.paused ? `${t.paused}${sepOf(t.paused, done)}${done}` : `${fmt(t.downloading, { pct: pct(have, all) })}${countSepOf(lang)}${done}`
  } else if (job) {
    share = job.total ? Math.min(1, job.bytes / job.total) : 0
    line = fmt(t.downloading, { pct: pct(job.bytes, job.total) })
  }
  return (
    <section className="dli-now" aria-labelledby="dli-now-h" data-testid="rcp-active">
      <h2 className="sr-only" id="dli-now-h">
        {P.active}
      </h2>
      <ReciterAvatar reciter={r} />
      <div className="dli-now-t">
        <span role="status">
          <span className="ik-row-t dli-name">{reciterLabel(r, lang)}</span>
          <span className="ik-row-s" data-testid="rcp-active-line">
            {line}
          </span>
          {!!q?.paused && wifi.wait === q.read && (
            <span className="ik-row-s" data-testid="rcp-wifi-waiting">
              {P.wifiWaiting}
            </span>
          )}
        </span>
        <InkBar value={share} />
        {q?.paused && (
          <button type="button" className="ik-link dli-x ik-tap" onClick={cancelAll} data-testid="rcp-cancel">
            <span className="ik-link-t">{t.cancel}</span>
          </button>
        )}
      </div>
      {/* held: the word itself, for a «▷» beside a reciter reads as his recitation (the council's third round, 18) */}
      {q?.paused && (
        <InkButton kind="line" className="dli-on" onClick={resumeAll} disabled={!online} testId="rcp-resume">
          {t.resume}
        </InkButton>
      )}
      {q && !q.paused && (
        <button type="button" className="dli-hold ik-tap" onClick={pauseAll} aria-label={t.pause} data-testid="rcp-pause">
          <InkPause size={17} />
        </button>
      )}
    </section>
  )
}
