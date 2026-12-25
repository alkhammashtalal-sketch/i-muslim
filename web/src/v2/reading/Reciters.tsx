import { useState } from 'react'
import { useI18n } from '../../i18n'
import { foldArabic } from '../../quran/format'
import { navigate } from '../../quran/route'
import { reciterLabel, setReciter, useAllReciters, useReciter, type Reciter } from '../../quran/recitation'
import { QF_RECITERS_NOTE } from '../../quran/qf-strings'
import { RECITATION } from '../../quran/recitation-strings'
import { IcSearch, IcStar } from './icons'
import { RIWAYA } from './meta'
import { ReciterAvatar } from './ReciterAvatar'
import { MushafDownload } from './Downloads'
import { toggleFavReciter, useReading } from './store'
import { Chips, PageHead, useReadingStrings } from './ui'

/** «القرّاء» (reply 0032 C-6, board RecitersFav): the reciters with checked timings, each with his riwaya from
 *  mp3quran's reads.json, a favourite star, a filter by riwaya, and the choice of reciter. Favourites stay on this
 *  device. His photo where it has a known licence (reply 0047 §1), else the initial of his name. Opened from the
 *  settings too, and «back» returns there. */
export function Reciters() {
  const { lang } = useI18n()
  const r = useReadingStrings()
  const chosen = useReciter()
  const { favReciters } = useReading()
  // mp3quran's reciters, then Quran Foundation's while our server lists them (add-on 0072-add71 §1).
  const RECITERS = useAllReciters()
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<string>('all')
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

  const row = (x: Reciter) => {
    const fav = favReciters.includes(x.read)
    const name = reciterLabel(x, lang)
    const isChosen = x.read === chosen.read
    return (
      <div key={x.read} className="rd-reciter">
        {/* Named by what the row shows (WCAG 2.5.3 «Label in Name»: Voice Control says the name it sees), the choice
            by aria-pressed, and «القارئ المختار» before the chosen one's name for screen readers. */}
        <button type="button" className="rd-reciter-pick" aria-pressed={isChosen} onClick={() => setReciter(x.read)}>
          <ReciterAvatar reciter={x} />
          <span>
            {isChosen && <span className="sr-only">{r.chosenReciter}: </span>}
            <span className="rd-reciter-name">{name}</span>
            {RIWAYA[x.read] && (
              <span className="rd-row-sub" lang="ar">
                {RIWAYA[x.read]}
                {x.style && x.style !== 'مرتل' && ` · ${x.style}`}
              </span>
            )}
            {isWhole(x) && (
              // A long word at large text sizes breaks rather than overflow (the fit check, quran-reader-add60.spec.ts).
              <span className="rd-row-sub" style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                {RECITATION[lang].wholeOnly}
              </span>
            )}
          </span>
        </button>
        <button type="button" className="rd-star" aria-pressed={fav} aria-label={`${fav ? r.removeFav : r.addFav}: ${name}`} onClick={() => toggleFavReciter(x.read)}>
          <IcStar filled={fav} />
        </button>
        <span className="rd-check" aria-hidden="true">
          {isChosen ? '✓' : ''}
        </span>
      </div>
    )
  }

  return (
    <div className="rd-page">
      <PageHead title={r.recitersTitle} onBack={() => (history.state?.muslimToday ? history.back() : navigate('/quran'))} />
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
      {favs.length > 0 && (
        <section className="rd-card" style={{ padding: '0 14px 4px' }} aria-labelledby="rec-fav">
          <h2 className="rd-group-title" id="rec-fav">
            {r.favourites}
          </h2>
          {favs.map(row)}
        </section>
      )}
      {/* The chosen reciter's whole Mushaf or a range of it, to keep on the device (reply 0056 أ; add-on 0072-add60 §6):
          above the whole list since the list is long. */}
      <MushafDownload />
      {rest.length > 0 && (
        <section className="rd-card" style={{ padding: '0 14px 4px' }} aria-labelledby="rec-all">
          <h2 className="rd-group-title" id="rec-all">
            {r.allReciters}
          </h2>
          {rest.map(row)}
        </section>
      )}
      {wholes.length > 0 && (
        <section className="rd-card" style={{ padding: '0 14px 4px' }} aria-labelledby="rec-whole" data-testid="reciters-whole">
          <h2 className="rd-group-title" id="rec-whole">
            {RECITATION[lang].wholeGroup}
          </h2>
          {wholes.map(row)}
        </section>
      )}
      {shown.length === 0 && <p className="rd-empty">{r.noReciters}</p>}
      <p className="rd-note">{r.recitersNote}</p>
      {RECITERS.some((x) => x.qf) && (
        // The source of the Quran Foundation reciters, in the reciters' sheet (add-on 0072-add71 §1).
        <p className="rd-note" data-testid="qf-reciters-credit">
          {QF_RECITERS_NOTE[lang]}{' '}
          <a className="text-link" href="https://quran.foundation" target="_blank" rel="noopener noreferrer" lang="en" dir="ltr">
            Quran Foundation
          </a>
        </p>
      )}
    </div>
  )
}
