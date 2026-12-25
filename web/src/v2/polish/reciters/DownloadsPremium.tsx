// «التنزيلات» in the premium design (relay/w1/topics/reciters-premium.md B22 items 5–9, with its addendum 03:05; boards
// reciters-board-v2.jpg, final-v2-downloads.png and final-downloads-empty.png), read only in a build with
// VITE_POLISH_RECITERS=on (quran/Quran.tsx loads it lazily behind the switch; off, v2/reading/Downloads.tsx DownloadsPage
// as it was). Every action of the page stays: a reciter's suras opened, a sura deleted, all his recitations deleted after
// the same confirmation; and the download in progress shows here with pause, resume and cancel as MushafDownload has them.
// New: the total in a gold ring; the download in progress on a lapis card; «التنزيل على الواي فاي فقط» (wifi-only.ts);
// the empty page with art/rc_empty.jpg (Gemini), shown whole at its own proportions, never cropped.
import { useEffect, useState } from 'react'
import { numberLocale, useI18n } from '../../../i18n'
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
  useSizes,
} from '../../../quran/downloads'
import { DOWNLOADS } from '../../../quran/download-strings'
import { surasHere } from '../../../quran/suras-here'
import { fmt, numFmt } from '../../../quran/format'
import { allReciters, reciterLabel, useOnline } from '../../../quran/recitation'
import { navigate } from '../../../quran/route'
import { openToday } from '../../daily/Screen'
import { DISPLAY } from '../../reading/display-strings'
import { IcChevron, IcDownload, IcMic, IcPause } from '../../reading/icons'
import { ReciterAvatar } from '../../reading/ReciterAvatar'
import { isolate, useSuras } from '../../reading/useSuraNames'
import { PremiumPage } from '../empty/PremiumPage'
import { askMushafFocus, IcTrash, IcWifi, RCP_FRAMES, RCP_WHOLE } from './parts'
import { stopSample } from './sample'
import { RECITERS_PREMIUM_TEXT, totalLabel } from './strings-reciters-premium'
import { setWifiOnly, useWifiPref } from './wifi-only'
import empty from './art/rc_empty.jpg'
import { countSepOf } from '../../../i18n/digits'
import { sepOf } from '../../daily/arabic-marks'
import '../../reading/downloads.css'
import './reciters-premium.css'

const back = () => (history.state?.muslimToday ? history.back() : navigate('/quran'))

export default function DownloadsPremium() {
  const { lang } = useI18n()
  const t = DOWNLOADS[lang]
  const P = RECITERS_PREMIUM_TEXT[lang]
  const num = numFmt(lang)
  // the page follows the downloads' list (its own reads below)
  useDownloads()
  useSizes()
  const suras = useSuras()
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
    <PremiumPage title={t.title} titleLang={lang} testId="downloads-premium" className="rcp rcp-dls" frames={RCP_FRAMES} whole={RCP_WHOLE} onBack={back}>
      {reads.length === 0 ? (
        <section className="rcp-emp" aria-labelledby="rcp-emp-h" data-testid="rcp-empty">
          <img className="rcp-emp-img" src={empty} alt="" aria-hidden="true" width={1500} height={750} decoding="async" data-testid="rcp-empty-art" />
          <h2 className="rcp-emp-t" id="rcp-emp-h">
            {P.emptyTitle}
          </h2>
          <p className="rcp-emp-s">{P.emptyBody}</p>
          <button
            type="button"
            className="rcp-btn rcp-btn1"
            onClick={() => {
              askMushafFocus()
              openToday('/quran/reciters')
            }}
            data-testid="rcp-empty-mushaf"
          >
            <IcDownload size={17} />
            <span>{P.emptyMushaf}</span>
          </button>
          <button type="button" className="rcp-btn rcp-btn2" onClick={() => openToday('/quran/reciters')} data-testid="rcp-empty-pick">
            <IcMic size={17} />
            <span>{P.emptyPick}</span>
          </button>
        </section>
      ) : (
        <section className="rcp-tot" aria-labelledby="rcp-tot-k" data-testid="downloads-total">
          <Ring n={count} label={P.ringLabel} lang={lang} />
          <div className="rcp-tot-t">
            <p className="rcp-tot-k" id="rcp-tot-k">
              {totalLabel(t.total)}
            </p>
            <p className="rcp-tot-b" data-testid="rcp-total-size">
              {formatBytes(downloadedBytes(), lang)}
            </p>
            <p className="rcp-tot-i">{P.offline}</p>
          </div>
        </section>
      )}
      <Active />
      <WifiSwitch />
      {reads.length > 0 && (
        <>
          <h2 className="rcp-sgt" id="rcp-by">
            {P.byReciter}
          </h2>
          <div className="rcp-card" role="group" aria-labelledby="rcp-by">
            {reads.map((read) => {
              const r = allReciters().find((x) => x.read === read)
              if (!r) return null
              const name = reciterLabel(r, lang)
              const list = downloadedSuras(read)
              return (
                <button
                  key={read}
                  type="button"
                  className="rd-row rcp-dr"
                  aria-expanded={open === read}
                  aria-controls={open === read ? 'rcp-open' : undefined}
                  onClick={() => {
                    setAsk(null)
                    setOpen(open === read ? null : read)
                  }}
                  data-testid={`downloads-${read}`}
                >
                  <ReciterAvatar reciter={r} />
                  <span className="rcp-rt">
                    <span className="rd-reciter-name" id={`dl-r-${read}`}>
                      {name}
                    </span>
                    <span className="rd-row-sub">{surasHere(t, list.length, formatBytes(downloadedBytes(read), lang), lang)}</span>
                  </span>
                  <span className="rcp-se" aria-hidden="true">
                    <IcChevron size={16} />
                  </span>
                </button>
              )
            })}
          </div>
          {opened && (
            <section id="rcp-open" aria-labelledby="rcp-open-h" data-testid={`downloads-open-${opened.read}`}>
              <h2 className="rcp-sgt" id="rcp-open-h">
                {reciterLabel(opened, lang)}
              </h2>
              <ul className="rcp-card rcp-suras">
                {downloadedSuras(opened.read).map((s) => (
                  <li key={s} className="rcp-sr">
                    <span className="rcp-snum" aria-hidden="true">
                      {num(s)}
                    </span>
                    <span className="rcp-rt">
                      <span className="rd-reciter-name">{isolate(suraName(s))}</span>
                      <span className="rd-row-sub">{formatBytes(suraBytes(opened.read, s), lang)}</span>
                    </span>
                    <button type="button" className="rcp-del" onClick={() => void deleteSura(opened.read, s)} aria-label={fmt(t.removeSura, { name: suraName(s) })} data-testid={`downloads-sura-${s}`}>
                      <IcTrash />
                    </button>
                  </li>
                ))}
              </ul>
              {ask === opened.read ? (
                <div className="dl-confirm rcp-confirm" role="group" aria-labelledby="rcp-open-h">
                  <p>
                    {fmt(t.removeReciterConfirm, {
                      n: num(downloadedSuras(opened.read).length),
                      name: reciterLabel(opened, lang),
                      size: formatBytes(downloadedBytes(opened.read), lang),
                    })}
                  </p>
                  <div className="dl-actions">
                    <button
                      type="button"
                      className="rd-secondary dl-danger-btn"
                      onClick={() => {
                        const read = opened.read
                        setAsk(null)
                        setOpen(null)
                        void deleteReciter(read)
                      }}
                      data-testid={`downloads-delete-${opened.read}`}
                    >
                      {t.remove}
                    </button>
                    <button type="button" className="rd-secondary" onClick={() => setAsk(null)}>
                      {t.cancel}
                    </button>
                  </div>
                </div>
              ) : (
                <button type="button" className="rcp-danger" onClick={() => setAsk(opened.read)} data-testid={`downloads-ask-delete-${opened.read}`}>
                  <IcTrash size={17} />
                  <span>{t.removeReciter}</span>
                </button>
              )}
            </section>
          )}
        </>
      )}
    </PremiumPage>
  )
}

/** The gold ring: the suras on the device, the ring filled by their share of one Mushaf (full past 114). */
function Ring({ n, label, lang }: { n: number; label: string; lang: string }) {
  const share = Math.min(1, n / 114)
  const C = 2 * Math.PI * 50
  return (
    <div className="rcp-ring" data-testid="rcp-ring">
      <svg viewBox="0 0 120 120" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="rcp-rg" x1="0" x2="1">
            <stop offset="0" stopColor="#f6dc95" />
            <stop offset="1" stopColor="#c9a24a" />
          </linearGradient>
        </defs>
        <circle cx="60" cy="60" r="50" fill="none" stroke="rgba(201,162,74,.25)" strokeWidth="10" />
        <circle cx="60" cy="60" r="50" fill="none" stroke="url(#rcp-rg)" strokeWidth="10" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - share)} transform="rotate(-90 60 60)" />
      </svg>
      <span className="rcp-ring-v">
        <b>{new Intl.NumberFormat(numberLocale(lang)).format(n)}</b>
        <i>{label}</i>
      </span>
    </div>
  )
}

/** The download in progress: his photo and name, the share done, pause or resume in gold, cancel when paused; a single
 *  sura from its page shows its own share. */
function Active() {
  const { lang } = useI18n()
  const t = DOWNLOADS[lang]
  const s = DISPLAY[lang]
  const P = RECITERS_PREMIUM_TEXT[lang]
  const num = numFmt(lang)
  const d = useDownloads()
  const online = useOnline()
  const wifi = useWifiPref()
  const q = d.queue
  const job = d.job
  const read = q?.read ?? job?.read
  if (read === undefined) return null
  const r = allReciters().find((x) => x.read === read)
  if (!r) return null
  const pctOf = (a: number, b: number) => new Intl.NumberFormat(numberLocale(lang), { style: 'percent', maximumFractionDigits: 0 }).format(b ? Math.min(1, a / b) : 0)
  let share = 0
  let line = ''
  if (q) {
    const have = q.all ? q.all.filter((x) => isDownloaded(q.read, x)).length : downloadedSuras(q.read).length
    const all = q.all ? q.all.length : 114
    share = have / all
    line = `${fmt(t.downloading, { pct: pctOf(have, all) })}${countSepOf(lang)}${q.all ? fmt(s.rangeProgress, { n: num(have), m: num(all) }) : fmt(t.progress, { n: num(have), m: num(114) })}`
    if (q.paused) {
      const done = q.all ? fmt(s.rangeProgress, { n: num(have), m: num(all) }) : fmt(t.progress, { n: num(have), m: num(114) })
      line = `${t.paused}${sepOf(t.paused, done)}${done}`
    }
  } else if (job) {
    share = job.total ? Math.min(1, job.bytes / job.total) : 0
    line = fmt(t.downloading, { pct: pctOf(job.bytes, job.total) })
  }
  const waiting = !!q?.paused && wifi.wait === q.read
  return (
    <section className="rcp-act" aria-labelledby="rcp-act-h" data-testid="rcp-active">
      <h2 className="sr-only" id="rcp-act-h">
        {P.active}
      </h2>
      <div className="rcp-act-h">
        <ReciterAvatar reciter={r} />
        <span className="rcp-rt" role="status">
          <span className="rd-reciter-name">{reciterLabel(r, lang)}</span>
          <span className="rd-row-sub" data-testid="rcp-active-line">
            {line}
          </span>
          {waiting && (
            <span className="rd-row-sub rcp-act-wait" data-testid="rcp-wifi-waiting">
              {P.wifiWaiting}
            </span>
          )}
        </span>
        {q &&
          (q.paused ? (
            // in its word: «▷» beside a reciter plays him everywhere else (the council of 25 December 2026, item 22)
            <button type="button" className="rcp-pz rcp-on" onClick={resumeAll} disabled={!online} data-testid="rcp-resume">
              {t.resume}
            </button>
          ) : (
            <button type="button" className="rcp-pz" onClick={pauseAll} aria-label={t.pause} data-testid="rcp-pause">
              <IcPause size={17} />
            </button>
          ))}
      </div>
      <span className="rcp-bar" aria-hidden="true">
        <span style={{ inlineSize: `${Math.round(share * 1000) / 10}%` }} />
      </span>
      {q?.paused && (
        <button type="button" className="rcp-act-x" onClick={cancelAll} data-testid="rcp-cancel">
          {t.cancel}
        </button>
      )}
    </section>
  )
}

/** «التنزيل على الواي فاي فقط»: on by default; the setting kept on this device (wifi-only.ts). */
function WifiSwitch() {
  const { lang } = useI18n()
  const P = RECITERS_PREMIUM_TEXT[lang]
  const wifi = useWifiPref()
  return (
    <div className="rcp-wf" data-testid="rcp-wifi">
      <span className="rcp-wf-i" aria-hidden="true">
        <IcWifi />
      </span>
      <span className="rcp-rt">
        <span className="rcp-wf-t" id="rcp-wf-t">
          {P.wifiTitle}
        </span>
        <span className="rd-row-sub" id="rcp-wf-s">
          {P.wifiSub}
        </span>
      </span>
      <button
        type="button"
        role="switch"
        className="rcp-sw"
        aria-checked={wifi.on}
        aria-labelledby="rcp-wf-t"
        aria-describedby="rcp-wf-s"
        onClick={() => setWifiOnly(!wifi.on)}
        data-testid="rcp-wifi-switch"
      >
        <i />
      </button>
    </div>
  )
}
