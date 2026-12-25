// «القرّاء» in «حبر» (the approved board all-pages-1224/screens/reciters.png; reciters/ink/addendum.md), read only in a build
// with VITE_THEME_INK=on and VITE_POLISH_RECITERS=on, and only when the reader's style is «حبر». Nothing of the ornate page
// (polish/reciters/RecitersPremium.tsx) goes, and its state is the same stores' (the reciter chosen, the favourites, the
// downloads, his sample):
//   1 «قارئك الآن»: his photo as it is, its thin ring in the lapis ring, his name, his riwaya, «استمع لنموذج: الفاتحة», and
//     why it cannot play where it cannot;
//   2 «تنزيل المصحف كاملًا بصوته»: MushafDownload as it is in every state, dressed here, its one filled button the page's;
//   3 the search, the chips (all, the favourites, each riwaya), the favourites, all, those heard by whole suras: in each row
//     his photo, his name, his riwaya, how many suras are here; the star; ▷ for his al-Fatiha, before he is chosen; the tick
//     on the chosen one;
//   4 the notes, and Quran Foundation's credit.
import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../../i18n'
import { downloadedSuras, useDownloads } from '../../quran/downloads'
import { DOWNLOADS } from '../../quran/download-strings'
import { foldArabic, numFmt } from '../../quran/format'
import { QF_RECITERS_NOTE } from '../../quran/qf-strings'
import { isAddedReciter, reciterLabel, setReciter, useAllReciters, useOnline, useReciter, type Reciter } from '../../quran/recitation'
import { RECITATION } from '../../quran/recitation-strings'
import { navigate } from '../../quran/route'
import { takeMushafFocus } from '../../v2/polish/reciters/parts'
import { canSample, prepareSample, sampleHere, stopSample, toggleSample, useSample } from '../../v2/polish/reciters/sample'
import { fill, RECITERS_PREMIUM_TEXT } from '../../v2/polish/reciters/strings-reciters-premium'
import { useWifiPref } from '../../v2/polish/reciters/wifi-only'
import { MushafDownload, RecitersSlot } from '../../v2/reading/Downloads'
import { IcDownload, IcStar } from '../../v2/reading/icons'
import { RIWAYA } from '../../v2/reading/meta'
import { ReciterAvatar } from '../../v2/reading/ReciterAvatar'
import { toggleFavReciter, useReading } from '../../v2/reading/store'
import { useReadingStrings } from '../../v2/reading/ui'
import { InkButton, InkChip, InkChips, InkIconButton, InkList, InkPage, InkPause, InkPlay, InkRing, InkSearch, InkSection, InkTick, useInitials, useWholeShell } from '../kit'
import { RECITERS_FRAMES } from './frames'
import './reciters-ink.css'

/** Back as the page did before: to where it was opened from, else the reader. */
const back = () => (history.state?.muslimToday ? history.back() : navigate('/quran'))

export default function RecitersInk() {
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
  const all = useAllReciters()
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState('all')
  const card = useRef<HTMLDivElement>(null)
  useWholeShell()
  useInitials()

  // the sample stops when the page is left; a downloaded one is made ready before a press (iOS plays only inside the press)
  useEffect(() => () => stopSample(), [])
  useEffect(() => {
    for (const x of all) if (sampleHere(x)) void prepareSample(x)
  }, [all, d.index])
  // opened from the empty downloads page's «تنزيل المصحف كاملًا»: on MushafDownload
  useEffect(() => {
    if (!takeMushafFocus()) return
    const el = card.current?.querySelector<HTMLElement>('[data-testid="mushaf-download"]')
    el?.scrollIntoView({ block: 'center' })
    el?.querySelector<HTMLElement>('button:not([disabled])')?.focus({ preventScroll: true })
  }, [])

  const riwayat = [...new Set(all.map((x) => RIWAYA[x.read]).filter((x): x is string => !!x))]
  const match = (x: Reciter) => {
    const f = foldArabic(q.trim().toLowerCase())
    const named = !f || foldArabic(x.name.ar).includes(f) || (x.name.en ?? '').toLowerCase().includes(f)
    return named && (filter === 'all' || (filter === 'fav' ? favReciters.includes(x.read) : RIWAYA[x.read] === filter))
  }
  const shown = all.filter(match)
  const favs = shown.filter((x) => favReciters.includes(x.read))
  const others = filter === 'fav' ? [] : shown.filter((x) => !favReciters.includes(x.read))
  const isWhole = (x: Reciter) => !x.suras.length && !!x.whole?.length
  const rest = others.filter((x) => !isWhole(x))
  const wholes = others.filter(isWhole)

  const playing = (x: Reciter) => !!sample && sample.read === x.read && sample.status !== 'failed'
  // with no connection, only a downloaded al-Fatiha plays
  const off = (x: Reciter) => !canSample(x) || (!online && !sampleHere(x))
  const failed = (!online && !sampleHere(chosen)) || (sample?.read === chosen.read && sample.status === 'failed')
  // a row's ▷ that cannot play says why in one line above the list
  const rowFailed = (x: Reciter) => (!online && canSample(x) && !sampleHere(x)) || (sample?.read === x.read && sample.status === 'failed')
  const listNote = !online || (!!sample && sample.read !== chosen.read && sample.status === 'failed')
  // MushafDownload with no connection has its buttons disabled: the same words say why, unless it has a note of its own
  const have = downloadedSuras(chosen.read).length
  const downloadNote = !online && have < 114 && !isAddedReciter(chosen) && !(chosen.qf && !chosen.offline && !have)

  const row = (x: Reciter) => {
    const fav = favReciters.includes(x.read)
    const name = reciterLabel(x, lang)
    const on = x.read === chosen.read
    const here = downloadedSuras(x.read).length
    return (
      <div key={x.read} className={`rci-row${on ? ' is-on' : ''}`} data-testid="rcp-row" data-read={x.read}>
        <button type="button" className="rci-pick ik-tap" aria-pressed={on} onClick={() => setReciter(x.read)}>
          <ReciterAvatar reciter={x} />
          <span className="ik-row-text">
            {on && <span className="sr-only">{r.chosenReciter}: </span>}
            <span className="ik-row-t rci-n">{name}</span>
            {(RIWAYA[x.read] || here > 0) && (
              <span className="ik-row-s rci-s">
                {RIWAYA[x.read] && (
                  <span lang="ar">
                    {RIWAYA[x.read]}
                    {x.style && x.style !== 'مرتل' && ` · ${x.style}`}
                  </span>
                )}
                {here > 0 && (
                  <span className="rci-here" data-testid="rcp-downloaded">
                    <IcDownload size={14} />
                    {fill(P.downloadedN, { n: num(here) })}
                  </span>
                )}
              </span>
            )}
            {isWhole(x) && <span className="ik-row-s rci-s">{RECITATION[lang].wholeOnly}</span>}
          </span>
        </button>
        <InkIconButton className={`rci-star${fav ? ' is-fav' : ''}`} label={`${fav ? r.removeFav : r.addFav}: ${name}`} aria-pressed={fav} onClick={() => toggleFavReciter(x.read)}>
          <IcStar size={18} filled={fav} />
        </InkIconButton>
        <button
          type="button"
          className="rci-play ik-tap"
          aria-pressed={playing(x)}
          aria-label={fill(P.sampleOf, { name })}
          aria-describedby={rowFailed(x) && listNote ? 'rci-list-note' : undefined}
          disabled={off(x)}
          onClick={() => toggleSample(x)}
          data-testid="rcp-sample-row"
        >
          {playing(x) ? <InkPause /> : <InkPlay />}
        </button>
        <span className="rci-tick" aria-hidden="true">
          {on && (
            <span className="rci-on">
              <InkTick size={13} w={2.4} />
            </span>
          )}
        </span>
      </div>
    )
  }
  const group = (id: string, title: string, rows: Reciter[], testId?: string) =>
    rows.length > 0 && (
      <section aria-labelledby={id} data-testid={testId}>
        <InkSection id={id}>{title}</InkSection>
        <InkList>{rows.map(row)}</InkList>
      </section>
    )

  return (
    <InkPage title={r.recitersTitle} testId="reciters-ink" className="rci" inMain onBack={back} frames={RECITERS_FRAMES}>
      <section className="rci-now" aria-labelledby="rci-now-n" data-testid="rcp-current">
        <p className="rci-now-k">{P.now}</p>
        <InkRing size="151px">
          <ReciterAvatar reciter={chosen} large />
        </InkRing>
        <h2 className="rci-now-n" id="rci-now-n">
          {reciterLabel(chosen, lang)}
        </h2>
        {RIWAYA[chosen.read] && (
          <p className="rci-now-w" lang="ar">
            {RIWAYA[chosen.read]}
          </p>
        )}
        {canSample(chosen) && (
          <InkButton
            kind="line"
            className="rci-sample"
            aria-pressed={playing(chosen)}
            disabled={off(chosen)}
            aria-describedby={failed ? 'rci-now-note' : undefined}
            onClick={() => toggleSample(chosen)}
            testId="rcp-sample"
          >
            {playing(chosen) ? <InkPause /> : <InkPlay />}
            <span>{playing(chosen) ? P.sampleStop : P.sample}</span>
          </InkButton>
        )}
        {failed && (
          <p className="rci-note" id="rci-now-note" role="status" data-testid="rcp-sample-failed">
            {t.failed}
          </p>
        )}
      </section>
      <div ref={card} className="rci-dl">
        {/* with «الواي فاي فقط» on, a note in place of the mobile-data warning, and the line of a queue that waits for Wi-Fi */}
        {RecitersSlot && (
          <RecitersSlot.Provider
            value={{
              cellular: wifi.on ? (
                <p className="rci-wait" role="status" data-testid="rcp-wifi-confirm">
                  {P.wifiConfirm}
                </p>
              ) : undefined,
              waiting:
                wifi.wait === chosen.read ? (
                  <span className="small rci-wait" data-testid="rcp-wifi-waiting">
                    {P.wifiWaiting}
                  </span>
                ) : undefined,
            }}
          >
            <MushafDownload />
          </RecitersSlot.Provider>
        )}
        {downloadNote && (
          <p className="rci-note" role="status" data-testid="rcp-download-failed">
            {t.failed}
          </p>
        )}
      </div>

      <div className="rci-find" role="search">
        <InkSearch label={r.searchReciter} placeholder={r.searchReciter} value={q} onChange={setQ} testId="reciter-q" />
      </div>
      <InkChips label={r.filterLabel}>
        <InkChip on={filter === 'all'} onClick={() => setFilter('all')}>
          {r.filterAll}
        </InkChip>
        <InkChip on={filter === 'fav'} onClick={() => setFilter('fav')}>
          <span className="rci-fav">
            <IcStar size={16} filled={filter === 'fav'} />
            {r.favourites}
          </span>
        </InkChip>
        {riwayat.map((x) => (
          <InkChip key={x} on={filter === x} onClick={() => setFilter(x)}>
            <span lang="ar">{x}</span>
          </InkChip>
        ))}
      </InkChips>
      {listNote && (
        <p className="rci-note" id="rci-list-note" role="status" data-testid="rcp-list-failed">
          {t.failed}
        </p>
      )}
      {group('rci-g-fav', r.favourites, favs)}
      {group('rci-g-all', r.allReciters, rest)}
      {group('rci-g-whole', RECITATION[lang].wholeGroup, wholes, 'reciters-whole')}
      {shown.length === 0 && <p className="rci-nothing">{r.noReciters}</p>}
      <p className="rci-foot">{r.recitersNote}</p>
      {all.some((x) => x.qf) && (
        <p className="rci-foot" data-testid="qf-reciters-credit">
          {QF_RECITERS_NOTE[lang]}{' '}
          <a href="https://quran.foundation" target="_blank" rel="noopener noreferrer" lang="en" dir="ltr">
            Quran Foundation
          </a>
        </p>
      )}
    </InkPage>
  )
}
