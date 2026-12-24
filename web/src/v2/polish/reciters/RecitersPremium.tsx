// «القرّاء» in the premium design (relay/w1/topics/reciters-premium.md B22, with its addendum 03:05: the reciters' real
// photos in gold rings; boards reciters-board-v2.jpg and final-v2-reciters.png), read only in a build with
// VITE_POLISH_RECITERS=on (quran/Quran.tsx loads it lazily behind the switch; off, v2/reading/Reciters.tsx as it was).
// Nothing of the page goes: the search, the chips (all, favourites, the riwayat), the favourites' group, the star, the
// chosen mark, the group of those heard by whole suras, MushafDownload in every state with «تنزيل من سورة إلى سورة»,
// the notes and the Quran Foundation credit; ReciterAvatar with its photos as it is (the initial where there is none).
// New:
//   1 «قارئك الآن» on top: the waves (art/rc_wave.jpg, Gemini, as the board places it) under a dark lapis that keeps the
//     name readable and fades to the paper; his photo large in a gold ring; then MushafDownload inside the card;
//   2 «استمع لنموذج: الفاتحة»: his own recitation of al-Fatiha (sample.ts), stopped when the page is left;
//   4 in each row «منزّلة N» in green when he has suras on the device, and ▷ for his al-Fatiha.
// The look is all under one root class, .rcp (reciters-premium.css), so a sibling style can sit beside it later.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useI18n } from '../../../i18n'
import { downloadedSuras, useDownloads } from '../../../quran/downloads'
import { DOWNLOADS } from '../../../quran/download-strings'
import { foldArabic, numFmt } from '../../../quran/format'
import { QF_RECITERS_NOTE } from '../../../quran/qf-strings'
import { RECITATION } from '../../../quran/recitation-strings'
import { isAddedReciter, reciterLabel, setReciter, useAllReciters, useOnline, useReciter, type Reciter } from '../../../quran/recitation'
import { navigate } from '../../../quran/route'
import { MushafDownload, RecitersSlot } from '../../reading/Downloads'
import { IcDownload, IcPause, IcPlay, IcSearch, IcStar } from '../../reading/icons'
import { RIWAYA } from '../../reading/meta'
import { ReciterAvatar } from '../../reading/ReciterAvatar'
import { toggleFavReciter, useReading } from '../../reading/store'
import { Chips, useReadingStrings } from '../../reading/ui'
import { wholeWords } from '../../longest-word'
import { PremiumPage } from '../empty/PremiumPage'
import { IcCheck, RCP_FRAMES, RCP_WHOLE, takeMushafFocus } from './parts'
import { canSample, prepareSample, sampleHere, stopSample, toggleSample, useSample } from './sample'
import { fill, RECITERS_PREMIUM_TEXT } from './strings-reciters-premium'
import { useWifiPref } from './wifi-only'
import './reciters-premium.css'

/** Back as the page did before: to where it was opened from, else the reader. */
const back = () => (history.state?.muslimToday ? history.back() : navigate('/quran'))

export default function RecitersPremium() {
  const { lang } = useI18n()
  const r = useReadingStrings()
  const P = RECITERS_PREMIUM_TEXT[lang]
  const t = DOWNLOADS[lang]
  const num = numFmt(lang)
  const chosen = useReciter()
  const { favReciters } = useReading()
  const d = useDownloads()
  const online = useOnline()
  const sample = useSample()
  const wifi = useWifiPref()
  // mp3quran's reciters, then Quran Foundation's while our server lists them (add-on 0072-add71 §1).
  const RECITERS = useAllReciters()
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<string>('all')
  const card = useRef<HTMLElement>(null)

  // the sample stops when the page is left
  useEffect(() => () => stopSample(), [])
  // the downloaded al-Fatiha made ready before a press (iOS plays only inside the press itself)
  useEffect(() => {
    for (const x of RECITERS) if (sampleHere(x)) void prepareSample(x)
  }, [RECITERS, d.index])
  // opened from the empty downloads page's «تنزيل المصحف كاملًا»: on MushafDownload
  useEffect(() => {
    if (!takeMushafFocus()) return
    const el = card.current?.querySelector<HTMLElement>('[data-testid="mushaf-download"]')
    el?.scrollIntoView({ block: 'center' })
    el?.querySelector<HTMLElement>('button:not([disabled])')?.focus({ preventScroll: true })
  }, [])

  const riwayat = [...new Set(RECITERS.map((x) => RIWAYA[x.read]).filter((x): x is string => !!x))]
  const match = (x: Reciter) => {
    const f = foldArabic(q.trim().toLowerCase())
    const okQ = !f || foldArabic(x.name.ar).includes(f) || (x.name.en ?? '').toLowerCase().includes(f)
    const okF = filter === 'all' || (filter === 'fav' ? favReciters.includes(x.read) : RIWAYA[x.read] === filter)
    return okQ && okF
  }
  const shown = RECITERS.filter(match)
  const favs = shown.filter((x) => favReciters.includes(x.read))
  // Those heard by whole suras only (add-on 0072-add160 §ب3) in a group of their own after the others, labelled.
  const isWhole = (x: Reciter) => !x.suras.length && !!x.whole?.length
  const others = filter === 'fav' ? [] : shown.filter((x) => !favReciters.includes(x.read))
  const rest = others.filter((x) => !isWhole(x))
  const wholes = others.filter(isWhole)

  const chosenName = reciterLabel(chosen, lang)
  // his name's words whole on a small screen at the phone's largest text («Abdulrahman», longest-word.ts)
  const nameRef = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => (nameRef.current ? wholeWords(nameRef.current) : undefined), [chosenName])
  const playing = (x: Reciter) => !!sample && sample.read === x.read && sample.status !== 'failed'
  // with no connection, only a downloaded al-Fatiha plays
  const sampleOff = (x: Reciter) => !canSample(x) || (!online && !sampleHere(x))
  const failedNote = (!online && !sampleHere(chosen)) || (sample?.read === chosen.read && sample.status === 'failed')
  // the rows' ▷ that cannot play (no connection and his al-Fatiha not downloaded, or a sample that failed) say why,
  // with the same words, in one line above the list
  const rowFailed = (x: Reciter) => (!online && canSample(x) && !sampleHere(x)) || (sample?.read === x.read && sample.status === 'failed')
  const listNote = !online || (!!sample && sample.read !== chosen.read && sample.status === 'failed')
  // MushafDownload with no connection: its buttons are disabled (Downloads.tsx busy); the same words say why, unless
  // there is nothing left to download or it shows its own note
  const chosenHave = downloadedSuras(chosen.read).length
  const dlNote = !online && chosenHave < 114 && !isAddedReciter(chosen) && !(chosen.qf && !chosen.offline && !chosenHave)

  const row = (x: Reciter) => {
    const fav = favReciters.includes(x.read)
    const name = reciterLabel(x, lang)
    const isChosen = x.read === chosen.read
    const have = downloadedSuras(x.read).length
    return (
      <div key={x.read} className={`rd-reciter rcp-row${isChosen ? ' is-sel' : ''}`} data-testid="rcp-row" data-read={x.read}>
        {/* Named by what the row shows (WCAG 2.5.3), the choice by aria-pressed, «القارئ المختار» before the chosen one's
            name for screen readers, as on the page before. */}
        <button type="button" className="rd-reciter-pick rcp-pick" aria-pressed={isChosen} onClick={() => setReciter(x.read)}>
          <ReciterAvatar reciter={x} />
          <span className="rcp-rt">
            {isChosen && <span className="sr-only">{r.chosenReciter}: </span>}
            <span className="rd-reciter-name">{name}</span>
            {(RIWAYA[x.read] || have > 0) && (
              <span className="rd-row-sub rcp-sub">
                {RIWAYA[x.read] && (
                  <span lang="ar">
                    {RIWAYA[x.read]}
                    {x.style && x.style !== 'مرتل' && ` · ${x.style}`}
                  </span>
                )}
                {have > 0 && (
                  <span className="rcp-dl" data-testid="rcp-downloaded">
                    <IcDownload size={13} />
                    {fill(P.downloadedN, { n: num(have) })}
                  </span>
                )}
              </span>
            )}
            {isWhole(x) && (
              <span className="rd-row-sub">
                {RECITATION[lang].wholeOnly}
              </span>
            )}
          </span>
        </button>
        <span className="rcp-ctl">
          <button
            type="button"
            className="rcp-pv"
            aria-pressed={playing(x)}
            aria-label={fill(P.sampleOf, { name })}
            aria-describedby={rowFailed(x) && listNote ? 'rcp-list-note' : undefined}
            disabled={sampleOff(x)}
            onClick={() => toggleSample(x)}
            data-testid="rcp-sample-row"
          >
            {playing(x) ? <IcPause size={15} /> : <IcPlay size={15} />}
          </button>
          <button type="button" className="rd-star" aria-pressed={fav} aria-label={`${fav ? r.removeFav : r.addFav}: ${name}`} onClick={() => toggleFavReciter(x.read)}>
            <IcStar filled={fav} />
          </button>
          <span className={`rd-check rcp-ck${isChosen ? ' is-on' : ''}`} aria-hidden="true">
            {isChosen ? <IcCheck /> : ''}
          </span>
        </span>
      </div>
    )
  }

  return (
    <PremiumPage title={r.recitersTitle} titleLang={lang} testId="reciters-premium" className="rcp" frames={RCP_FRAMES} whole={RCP_WHOLE} onBack={back}>
      <section ref={card} className="rcp-cur" aria-labelledby="rcp-cur-name" data-testid="rcp-current">
        <div className="rcp-cur-in">
          <div className="rcp-cur-bg" aria-hidden="true" />
          <ReciterAvatar reciter={chosen} large />
          <p className="rcp-cur-k">{P.now}</p>
          <h2 className="rcp-cur-n" id="rcp-cur-name" ref={nameRef}>
            {chosenName}
          </h2>
          {RIWAYA[chosen.read] && (
            <p className="rcp-cur-w" lang="ar">
              {RIWAYA[chosen.read]}
            </p>
          )}
          {canSample(chosen) && (
            <button
              type="button"
              className="rcp-smp"
              aria-pressed={playing(chosen)}
              disabled={sampleOff(chosen)}
              aria-describedby={failedNote ? 'rcp-smp-note' : undefined}
              onClick={() => toggleSample(chosen)}
              data-testid="rcp-sample"
            >
              {playing(chosen) ? <IcPause size={15} /> : <IcPlay size={15} />}
              <span>{playing(chosen) ? P.sampleStop : P.sample}</span>
            </button>
          )}
          {failedNote && (
            <p className="rcp-note" id="rcp-smp-note" role="status" data-testid="rcp-sample-failed">
              {t.failed}
            </p>
          )}
        </div>
        <div className="rcp-cur-dl">
          {/* MushafDownload as it is; with «الواي فاي فقط» on, a note in place of the mobile-data warning, and the line of
              a queue that waits for Wi-Fi (Downloads.tsx RecitersSlot). */}
          {RecitersSlot && (
            <RecitersSlot.Provider
              value={{
                cellular: wifi.on ? (
                  <p className="rcp-wait" role="status" data-testid="rcp-wifi-confirm">
                    {P.wifiConfirm}
                  </p>
                ) : undefined,
                waiting:
                  wifi.wait === chosen.read ? (
                    <span className="small rcp-wait" data-testid="rcp-wifi-waiting">
                      {P.wifiWaiting}
                    </span>
                  ) : undefined,
              }}
            >
              <MushafDownload />
            </RecitersSlot.Provider>
          )}
          {dlNote && (
            <p className="rcp-note" role="status" data-testid="rcp-download-failed">
              {t.failed}
            </p>
          )}
        </div>
      </section>

      <div className="rd-search" role="search">
        <IcSearch />
        <label htmlFor="reciter-q" className="sr-only">
          {r.searchReciter}
        </label>
        <input id="reciter-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={r.searchReciter} autoComplete="off" />
      </div>
      <Chips<string>
        label={r.filterLabel}
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: r.filterAll },
          {
            value: 'fav',
            label: (
              <>
                <IcStar size={16} filled={filter === 'fav'} />
                {r.favourites}
              </>
            ),
          },
          ...riwayat.map((x) => ({ value: x, label: <span lang="ar">{x}</span> })),
        ]}
      />
      {listNote && (
        <p className="rcp-note rcp-list-note" id="rcp-list-note" role="status" data-testid="rcp-list-failed">
          {t.failed}
        </p>
      )}
      {favs.length > 0 && (
        <section aria-labelledby="rec-fav">
          <h2 className="rcp-sgt" id="rec-fav">
            {r.favourites}
          </h2>
          <div className="rcp-card">{favs.map(row)}</div>
        </section>
      )}
      {rest.length > 0 && (
        <section aria-labelledby="rec-all">
          <h2 className="rcp-sgt" id="rec-all">
            {r.allReciters}
          </h2>
          <div className="rcp-card">{rest.map(row)}</div>
        </section>
      )}
      {wholes.length > 0 && (
        <section aria-labelledby="rec-whole" data-testid="reciters-whole">
          <h2 className="rcp-sgt" id="rec-whole">
            {RECITATION[lang].wholeGroup}
          </h2>
          <div className="rcp-card">{wholes.map(row)}</div>
        </section>
      )}
      {shown.length === 0 && <p className="rd-empty">{r.noReciters}</p>}
      <p className="rd-note">{r.recitersNote}</p>
      {RECITERS.some((x) => x.qf) && (
        <p className="rd-note" data-testid="qf-reciters-credit">
          {QF_RECITERS_NOTE[lang]}{' '}
          <a className="text-link" href="https://quran.foundation" target="_blank" rel="noopener noreferrer" lang="en" dir="ltr">
            Quran Foundation
          </a>
        </p>
      )}
    </PremiumPage>
  )
}
