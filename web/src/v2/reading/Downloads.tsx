import { createContext, useContext, useState, type ReactNode } from 'react'
import { numberLocale, useI18n } from '../../i18n'
import { fmt, numFmt } from '../../quran/format'
import {
  cancelAll,
  connection,
  deleteReciter,
  deleteSura,
  downloadAll,
  downloadRange,
  downloadedBytes,
  downloadedReciters,
  downloadedSuras,
  downloadSura,
  formatBytes,
  isDownloaded,
  pauseAll,
  rangeLeft,
  readSizes,
  reciterBytes,
  resumeAll,
  sizesHere,
  suraBytes,
  useDownloads,
  useSizes,
} from '../../quran/downloads'
import { DOWNLOADS } from '../../quran/download-strings'
import { surasHere } from '../../quran/suras-here'
import { allReciters, isAddedReciter, reciterLabel, useOnline, useReciter } from '../../quran/recitation'
import { QF_NO_OFFLINE } from '../../quran/qf-strings'
import { navigate } from '../../quran/route'
import { ReciterAvatar } from './ReciterAvatar'
import { PageHead } from './ui'
import { isolate, useSuras } from './useSuraNames'
import { DISPLAY } from './display-strings'
import { countSepOf } from '../../i18n/digits'
import './downloads.css'
import './display.css'

const pct = (bytes: number, total: number, lang: string) =>
  new Intl.NumberFormat(numberLocale(lang), { style: 'percent', maximumFractionDigits: 0 }).format(total ? Math.min(1, bytes / total) : 0)

/** «السورة على جهازك» in a sura's options (reply 0056 أ): the size, then the progress, then «جاهزة ✓». */
export function SuraDownload({ sura }: { sura: number }) {
  const { lang } = useI18n()
  const t = DOWNLOADS[lang]
  const reciter = useReciter()
  const d = useDownloads()
  useSizes()
  const online = useOnline()
  const here = isDownloaded(reciter.read, sura)
  const mine = d.job && d.job.read === reciter.read && d.job.sura === sura ? d.job : null
  const failed = d.failed?.read === reciter.read && d.failed.sura === sura
  // A reciter added in 1.3 (add-on 0072-add160 §ب3) is heard by streaming only for now: no download offered.
  if (isAddedReciter(reciter)) return null
  // A Quran Foundation reciter while Content Sync is not open to us: said plainly, and no button (add-on 0072-add71 §1).
  if (reciter.qf && !reciter.offline && !here)
    return (
      <p className="small listen-note" data-testid="qf-no-offline">
        {QF_NO_OFFLINE[lang]}
      </p>
    )
  if (here)
    return (
      <p className="dl-done small" data-testid="sura-downloaded">
        {t.downloaded}
      </p>
    )
  if (mine)
    return (
      <div className="dl-progress" role="status" data-testid="sura-downloading">
        <span>{fmt(t.downloading, { pct: pct(mine.bytes, mine.total, lang) })}</span>
        <span className="dl-bar" aria-hidden="true">
          <span style={{ inlineSize: `${mine.total ? Math.min(100, (100 * mine.bytes) / mine.total) : 0}%` }} />
        </span>
      </div>
    )
  const size = suraBytes(reciter.read, sura)
  return (
    <>
      <button
        type="button"
        className="text-link dl-button"
        disabled={!online || !!d.job}
        onClick={() => downloadSura(reciter.read, sura).catch(() => undefined)}
        data-testid="sura-download"
      >
        {size ? fmt(t.downloadSize, { size: formatBytes(size, lang) }) : t.download}
      </button>
      {failed && (
        <p className="small listen-note" role="status">
          {t.failed}
        </p>
      )}
    </>
  )
}

/** «القرّاء» in the premium design (B22, relay/w1/topics/reciters-premium.md item 7), in a build with
 *  VITE_POLISH_RECITERS=on only: what the premium page hands MushafDownload while «التنزيل على الواي فاي فقط» is on, a
 *  note in place of the mobile-data warning and the line of a queue waiting for Wi-Fi. Off, null, never read: the card
 *  renders as before, and the bundler drops every use. */
export const RecitersSlot = import.meta.env.VITE_POLISH_RECITERS === 'on' ? createContext<{ cellular?: ReactNode; waiting?: ReactNode } | null>(null) : null

/** «تنزيل المصحف كاملًا بصوته» on the reciters page, for the chosen reciter: the whole size, a confirmation (with a
 *  warning on mobile data) before it starts, then sura after sura with pause and resume. Under it, «من سورة … إلى سورة …»
 *  (add-on 0072-add60 §6): the same for a range of suras, its size shown before anything starts. */
export function MushafDownload() {
  const { lang } = useI18n()
  const t = DOWNLOADS[lang]
  const s = DISPLAY[lang]
  const num = numFmt(lang)
  const reciter = useReciter()
  const d = useDownloads()
  useSizes()
  const online = useOnline()
  const suras = useSuras()
  const [confirm, setConfirm] = useState<null | { cellular: boolean; range?: { from: number; to: number } }>(null)
  const [from, setFrom] = useState(1)
  const [to, setTo] = useState(114)
  const [rangeOpen, setRangeOpen] = useState(false)
  const [noSizes, setNoSizes] = useState(false)
  // B22 only (the switch is a build constant, so the hooks' order never changes)
  const P = import.meta.env.VITE_POLISH_RECITERS === 'on' && RecitersSlot ? useContext(RecitersSlot) : null
  const name = reciterLabel(reciter, lang)
  const have = downloadedSuras(reciter.read).length
  const total = reciterBytes(reciter.read)
  const left = Math.max(0, total - downloadedBytes(reciter.read))
  const q = d.queue?.read === reciter.read ? d.queue : null
  const range = rangeLeft(reciter.read, from, to)
  const rangeHave = q?.all ? q.all.filter((x) => isDownloaded(reciter.read, x)).length : 0
  const suraName = (n: number) => suras?.find((x) => x.n === n)?.name ?? num(n)
  const busy = !online || !!d.job
  if (isAddedReciter(reciter)) return null // streaming only for now (add-on 0072-add160 §ب3)
  if (reciter.qf && !reciter.offline && !have)
    return (
      <section className="rd-card dl-card" data-testid="mushaf-download">
        <p className="small listen-note" data-testid="qf-no-offline">
          {QF_NO_OFFLINE[lang]}
        </p>
      </section>
    )
  if (have === 114)
    return (
      <section className="rd-card dl-card" data-testid="mushaf-download">
        <p className="dl-done">{t.mushafDone}</p>
      </section>
    )
  // the confirmation names the size: with the table read, however soon after the page's opening it is asked for
  const ask = async (r?: { from: number; to: number }) => {
    await readSizes()
    // the table did not come (the web, a connection that dropped): said plainly, never a question about «0 MB»
    const known = sizesHere(reciter.read)
    setNoSizes(!known)
    if (known) setConfirm({ cellular: (await connection()) === 'cellular', range: r })
  }
  const options = Array.from({ length: 114 }, (_, i) => i + 1).map((n) => (
    <option key={n} value={n}>
      {`${num(n)}${countSepOf(lang)}${suraName(n)}`}
    </option>
  ))
  return (
    <section className="rd-card dl-card" aria-labelledby="dl-mushaf-h" data-testid="mushaf-download">
      <h2 className="rd-group-title" id="dl-mushaf-h">
        {t.mushafTitle}
      </h2>
      {/* its line kept while the table of sizes is read (a moment after the page's opening) */}
      <p className="rd-row-sub">{sizesHere(reciter.read) ? fmt(t.mushafSize, { size: formatBytes(total, lang) }) : '\u00a0'}</p>
      {q || (d.job && d.job.read === reciter.read && d.queue) ? (
        <>
          <div className="dl-progress" role="status" data-testid={q?.all ? 'range-progress' : undefined}>
            <span>{q?.all ? fmt(s.rangeProgress, { n: num(rangeHave), m: num(q.all.length) }) : fmt(t.progress, { n: num(have), m: num(114) })}</span>
            <span className="dl-bar" aria-hidden="true">
              <span style={{ inlineSize: `${q?.all ? (100 * rangeHave) / q.all.length : (100 * have) / 114}%` }} />
            </span>
            {q?.paused &&
              (import.meta.env.VITE_POLISH_RECITERS === 'on' && P?.waiting ? (
                <>
                  <span className="small">{t.paused}</span>
                  {P.waiting}
                </>
              ) : (
                <span className="small">{t.paused}</span>
              ))}
          </div>
          <div className="dl-actions">
            {q?.paused ? (
              <button type="button" className="rd-primary" onClick={resumeAll} disabled={!online} data-testid="mushaf-resume">
                {t.resume}
              </button>
            ) : (
              <button type="button" className="rd-secondary" onClick={pauseAll} data-testid="mushaf-pause">
                {t.pause}
              </button>
            )}
            {q?.paused && (
              <button type="button" className="rd-secondary" onClick={cancelAll}>
                {t.cancel}
              </button>
            )}
          </div>
        </>
      ) : confirm ? (
        <div className="dl-confirm" role="group" {...(confirm.range ? { 'aria-label': s.rangeTitle } : { 'aria-labelledby': 'dl-mushaf-h' })}>
          <p>
            {confirm.range
              ? fmt(s.rangeConfirm, {
                  from: isolate(suraName(Math.min(confirm.range.from, confirm.range.to))),
                  to: isolate(suraName(Math.max(confirm.range.from, confirm.range.to))),
                  name,
                  size: formatBytes(range.bytes, lang),
                })
              : fmt(t.mushafConfirm, { name, size: formatBytes(left, lang) })}
          </p>
          {confirm.cellular &&
            (import.meta.env.VITE_POLISH_RECITERS === 'on' && P?.cellular ? (
              P.cellular
            ) : (
              <p className="dl-warn" role="alert">
                {fmt(t.cellular, { size: formatBytes(confirm.range ? range.bytes : left, lang) })}
              </p>
            ))}
          <div className="dl-actions">
            <button
              type="button"
              className="rd-primary"
              onClick={() => {
                const r = confirm.range
                setConfirm(null)
                if (r) downloadRange(reciter.read, r.from, r.to)
                else downloadAll(reciter.read)
              }}
              data-testid={confirm.range ? 'range-start' : 'mushaf-start'}
            >
              {t.start}
            </button>
            <button type="button" className="rd-secondary" onClick={() => setConfirm(null)}>
              {t.cancel}
            </button>
          </div>
        </div>
      ) : (
        <>
          <button type="button" className="rd-secondary" disabled={busy} onClick={() => void ask()} data-testid="mushaf-ask">
            {t.mushafTitle}
          </button>
          {/* «من سورة … إلى سورة …» (add-on 0072-add60 §6), folded under its button so the card stays short. */}
          <button type="button" className="rd-secondary dl-range-open" aria-expanded={rangeOpen} aria-controls="dl-range" onClick={() => setRangeOpen((v) => !v)} data-testid="range-open">
            <span id="dl-range-h">{s.rangeTitle}</span>
          </button>
          {noSizes && !sizesHere(reciter.read) && (
            <p className="small listen-note" role="status" data-testid="no-sizes">
              {t.failed}
            </p>
          )}
          {rangeOpen && (
            <div id="dl-range">
              <div className="dl-range">
                <label>
                  {s.rangeFrom}
                  <select value={from} onChange={(e) => setFrom(Number(e.target.value))} data-testid="range-from">
                    {options}
                  </select>
                </label>
                <label>
                  {s.rangeTo}
                  <select value={to} onChange={(e) => setTo(Number(e.target.value))} data-testid="range-to">
                    {options}
                  </select>
                </label>
              </div>
              {range.suras.length ? (
                <>
                  <p className="rd-row-sub" data-testid="range-size">
                    {sizesHere(reciter.read) ? fmt(s.rangeSize, { n: num(range.suras.length), size: formatBytes(range.bytes, lang) }) : '\u00a0'}
                  </p>
                  <button type="button" className="rd-secondary" disabled={busy} onClick={() => void ask({ from, to })} data-testid="range-ask">
                    {s.rangeAsk}
                  </button>
                </>
              ) : (
                <p className="dl-done small" data-testid="range-done">
                  {s.rangeDone}
                </p>
              )}
            </div>
          )}
        </>
      )}
    </section>
  )
}

/** «التنزيلات» (from the settings): the reciters downloaded, each one's size, the total, and deleting a sura or a
 *  reciter. */
export function DownloadsPage() {
  const { lang } = useI18n()
  const t = DOWNLOADS[lang]
  const num = numFmt(lang)
  useDownloads()
  useSizes()
  const suras = useSuras()
  const [ask, setAsk] = useState<number | null>(null)
  const [open, setOpen] = useState<number | null>(null)
  const reads = downloadedReciters()
  const suraName = (n: number) => suras?.find((s) => s.n === n)?.name ?? num(n)
  return (
    <div className="rd-page">
      <PageHead title={t.title} onBack={() => (history.state?.muslimToday ? history.back() : navigate('/quran'))} />
      {reads.length === 0 ? (
        <p className="rd-empty">{t.empty}</p>
      ) : (
        <>
          <p className="rd-note" data-testid="downloads-total">
            {fmt(t.total, { size: formatBytes(downloadedBytes(), lang) })}
          </p>
          {reads.map((read) => {
            const r = allReciters().find((x) => x.read === read)
            if (!r) return null
            const name = reciterLabel(r, lang)
            const list = downloadedSuras(read)
            return (
              <section key={read} className="rd-card dl-card" aria-labelledby={`dl-r-${read}`} data-testid={`downloads-${read}`}>
                <button type="button" className="rd-row" aria-expanded={open === read} onClick={() => setOpen(open === read ? null : read)}>
                  <ReciterAvatar reciter={r} />
                  <span className="rd-row-main">
                    <span className="rd-row-title" id={`dl-r-${read}`}>
                      {name}
                    </span>
                    <span className="rd-row-sub">{surasHere(t, list.length, formatBytes(downloadedBytes(read), lang), lang)}</span>
                  </span>
                </button>
                {open === read && (
                  <ul className="dl-suras">
                    {list.map((s) => (
                      <li key={s}>
                        <span>{isolate(suraName(s))}</span>
                        <span className="rd-row-sub">{formatBytes(suraBytes(read, s), lang)}</span>
                        <button type="button" className="text-link dl-remove" onClick={() => void deleteSura(read, s)} aria-label={fmt(t.removeSura, { name: suraName(s) })}>
                          {t.remove}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {ask === read ? (
                  <div className="dl-confirm">
                    <p>{fmt(t.removeReciterConfirm, { n: num(list.length), name, size: formatBytes(downloadedBytes(read), lang) })}</p>
                    <div className="dl-actions">
                      <button
                        type="button"
                        className="rd-secondary dl-danger-btn"
                        onClick={() => {
                          setAsk(null)
                          void deleteReciter(read)
                        }}
                        data-testid={`downloads-delete-${read}`}
                      >
                        {t.remove}
                      </button>
                      <button type="button" className="rd-secondary" onClick={() => setAsk(null)}>
                        {t.cancel}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button type="button" className="rd-danger" onClick={() => setAsk(read)}>
                    {t.removeReciter}
                  </button>
                )}
              </section>
            )
          })}
        </>
      )}
    </div>
  )
}
