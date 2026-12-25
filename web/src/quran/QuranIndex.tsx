import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { SuraSummary } from '../../../shared/api'
import { useI18n } from '../i18n'
import { getSuras } from './api'
import { arabicDigits, fmt, foldArabic, numFmt } from './format'
import { Mkp } from '../components/Ornaments'
import { loadPrefs } from './prefs'
import { navigate, quranPath } from './route'
import { openPlace } from './read/open-place'
import { lastPlace } from './read/places'
import { LibraryTabs } from '../library/LibraryTabs'
import { IcBook, IcBookmark, IcChevron, IcMic } from '../v2/reading/icons'
import { JuzIndex } from '../v2/reading/JuzIndex'
import { juzOf, pageOf } from '../v2/reading/meta'
import { Tabs, useReadingStrings } from '../v2/reading/ui'
import { WardReminderLine } from '../v2/reading/Ward'
import { DISPLAY } from '../v2/reading/display-strings'
import { IcTextSize } from '../v2/reading/ReaderDisplay'
import '../v2/reading/display.css'
import './quran-ink.css'
import { TajweedLessonsLink } from '../lessons/TajweedLessonsLink'
import { countSepOf, toWesternDigits } from '../i18n/digits'
import { PremiumIndex } from '../library/premium/premium-index'
import { ArtDivider } from '../v2/ornament/ArtKit'
import { fitIndex } from './index-fit'
import { QURAN_INK } from '../v2/ink-frames-rules8'
import { InkDraw } from '../v2/in-style'

/** Internal link that navigates without a reload (and still works as a normal link). */
export function ReaderLink({
  to,
  place,
  className,
  children,
  label,
  current,
}: {
  to: string
  /** The ayah `to` names, when it is a place to read from (a quarter, a bookmark): opened with no ayah's panel over it. */
  place?: [sura: number, aya: number]
  className?: string
  children: ReactNode
  label?: string
  current?: boolean
}) {
  const { lang } = useI18n()
  return (
    <a
      href={to}
      className={className}
      aria-label={label}
      aria-current={current ? 'page' : undefined}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
        e.preventDefault()
        if (place) openPlace(lang, ...place)
        else navigate(to)
      }}
    >
      {children}
    </a>
  )
}

/** "2:255", "2 255", "٢:٢٥٥" → {sura, aya} */
function parseRef(q: string): { sura: number; aya?: number } | null {
  const western = toWesternDigits(q)
  const m = western.trim().match(/^(\d{1,3})(?:\s*[:：.\s]\s*(\d{1,3}))?$/)
  if (!m) return null
  return { sura: Number(m[1]), aya: m[2] ? Number(m[2]) : undefined }
}

/** What the index holds and does, for another drawing of it («حبر», theme/library/IndexInk.tsx): its state and its moves, every
 *  one the index's own. */
export type QuranIndexView = {
  suras: SuraSummary[] | null
  failed: boolean
  /** The suras that the search leaves, in their order; the ayah a reference names («٢:٢٥٥»), with its sura. */
  shown: SuraSummary[]
  jump: { sura: SuraSummary; aya: number } | null
  q: string
  setQ: (q: string) => void
  submit: () => void
  by: 'suras' | 'juz'
  setBy: (by: 'suras' | 'juz') => void
  last: { sura: number; aya: number } | null
  lastSura: SuraSummary | null
  badLink: boolean
}

export function QuranIndex() {
  const { t, lang } = useI18n()
  // «المكتبة» in the premium design (B13, library/premium/LibraryPremium.tsx), in a build with VITE_POLISH_LIBRARY=on
  // only and inside the premium page (premium-index.ts): the switch above is the page's, each shortcut's icon sits in a
  // lapis circle, and «دروس التجويد» is its lapis card. Off, the literal false: every branch below is dead code, the
  // context's module is dropped, and the index compiles as it was.
  const P = import.meta.env.VITE_POLISH_LIBRARY === 'on' ? useContext(PremiumIndex) : false
  const num = numFmt(lang)
  const [suras, setSuras] = useState<SuraSummary[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [q, setQ] = useState('')
  const r = useReadingStrings()
  // the shortcuts' icon and words centred together in each tile by their ink (CLAUDE.md §8; ink-frames-rules8.ts), the
  // measure read lazily once the row is there
  const [tiles, setTiles] = useState<HTMLElement | null>(null)
  useEffect(() => {
    if (!tiles) return
    let off: (() => void) | undefined
    let alive = true
    import('../v2/ink-centre').then(
      (m) => {
        if (alive) off = m.watchInk(tiles, QURAN_INK)
      },
      () => undefined,
    )
    return () => {
      alive = false
      off?.()
    }
  }, [tiles])
  // Suras or juz and quarters (reply 0032 C-1); the choice lasts for the visit.
  const [by, setBy] = useState<'suras' | 'juz'>(() => (sessionStorage.getItem('muslim.index.by') === 'juz' ? 'juz' : 'suras'))
  const last = loadPrefs().last
  // at a large text: the search's hint whole in its field, the premium tiles' words whole (index-fit.ts)
  const root = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => (root.current ? fitIndex(root.current) : undefined), [by, lang, P])

  useEffect(() => {
    let alive = true
    getSuras().then(
      (s) => alive && setSuras(s),
      () => alive && setFailed(true),
    )
    return () => {
      alive = false
    }
  }, [])

  const ref = parseRef(q)
  const jump = ref && suras ? suras.find((s) => s.n === ref.sura && (!ref.aya || ref.aya <= s.ayat)) : undefined
  const shown = useMemo(() => {
    if (!suras) return []
    const needle = q.trim()
    if (!needle) return suras
    if (ref) return suras.filter((s) => s.n === ref.sura)
    const fq = foldArabic(needle)
    return suras.filter((s) => foldArabic(s.name).includes(fq))
  }, [suras, q, ref])

  const lastSura = last && suras?.find((s) => s.n === last.sura)
  // The router sends /quran/<n> with an n outside 1–114 here; say so instead of showing the index silently.
  const badLink = /^\/quran\/\d/.test(location.pathname)

  // «حبر»: the same index in its own drawing (v2/in-style.tsx)
  const draw = import.meta.env.VITE_THEME_INK === 'on' ? useContext(InkDraw).suras : undefined
  if (import.meta.env.VITE_THEME_INK === 'on' && draw)
    return draw({
      suras,
      failed,
      shown,
      jump: jump && ref?.aya ? { sura: jump, aya: ref.aya } : null,
      q,
      setQ,
      submit: () => {
        if (jump) navigate(quranPath(jump.n, ref?.aya))
        else if (shown.length === 1) navigate(quranPath(shown[0].n))
      },
      by,
      setBy: (v) => {
        setBy(v)
        try {
          sessionStorage.setItem('muslim.index.by', v)
        } catch {
          // storage unavailable
        }
      },
      last: last ?? null,
      lastSura: lastSura || null,
      badLink,
    })

  return (
    <div className="reader-index" ref={root}>
      {import.meta.env.VITE_ART_KIT === 'on' && !P && <ArtDivider />}
      {!P && <LibraryTabs current="quran" />}
      {badLink && (
        <p className="card-body" role="status">
          {t.readerNotFound}
        </p>
      )}
      {last && (
        <section className="rd-card">
          {/* The sura opens at its last place by itself (read/places.ts), with no ayah's panel over the reading; one read to
              its end opens from its start, so its last ayah is named. */}
          <ReaderLink to={quranPath(last.sura, lastPlace(last.sura) === last.aya ? undefined : last.aya)} className="rd-row continue-card">
            <span className="rd-tile">
              <IcBook />
            </span>
            <span className="rd-row-main">
              <span className="rd-row-label continue-label">{r.continueFrom}</span>
              <span className="rd-row-title continue-ref">
                {lastSura && (
                  <span className="sura-name-inline" lang="ar" dir="rtl">
                    {lastSura.name}
                  </span>
                )}
                {countSepOf(lang)}
                {lang === 'ar' ? arabicDigits(last.aya) : fmt(t.ayahButton, { n: num(last.aya) })}
                {countSepOf(lang)}
                {fmt(r.page, { n: lang === 'ar' ? arabicDigits(pageOf(last.sura, last.aya)) : num(pageOf(last.sura, last.aya)) })}
              </span>
            </span>
            <span className="rd-chev">
              <IcChevron />
            </span>
          </ReaderLink>
        </section>
      )}
      <WardReminderLine />
      <nav className="rd-shortcuts" aria-label={r.myReading} ref={setTiles}>
        <ReaderLink to="/quran/saved" className="rd-shortcut">
          {P ? (
            <span className="lbp-rd">
              <IcBookmark />
            </span>
          ) : (
            <IcBookmark />
          )}
          {r.savedTitle}
        </ReaderLink>
        <ReaderLink to="/quran/ward" className="rd-shortcut">
          {P ? (
            <span className="lbp-rd">
              <IcBook />
            </span>
          ) : (
            <IcBook />
          )}
          {r.wardTitle}
        </ReaderLink>
        <ReaderLink to="/quran/reciters" className="rd-shortcut">
          {P ? (
            <span className="lbp-rd">
              <IcMic />
            </span>
          ) : (
            <IcMic />
          )}
          {r.recitersTitle}
        </ReaderLink>
        {/* «الخط والحجم» (add-on 0072-add60 §5). */}
        <ReaderLink to="/quran/display" className="rd-shortcut">
          {P ? (
            <span className="lbp-rd">
              <IcTextSize />
            </span>
          ) : (
            <IcTextSize />
          )}
          {DISPLAY[lang].open}
        </ReaderLink>
      </nav>
      <TajweedLessonsLink lang={lang} />

      <form
        className="reader-search"
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          if (jump) navigate(quranPath(jump.n, ref?.aya))
          else if (shown.length === 1) navigate(quranPath(shown[0].n))
        }}
      >
        <label htmlFor="sura-q" className="sr-only">
          {t.suraSearchLabel}
        </label>
        <input
          id="sura-q"
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={by === 'juz' ? r.searchSuraJuz : t.suraSearchPlaceholder}
          autoComplete="off"
          enterKeyHint="go"
        />
      </form>

      <Tabs
        value={by}
        onChange={(v) => {
          setBy(v)
          try {
            sessionStorage.setItem('muslim.index.by', v)
          } catch {
            // storage unavailable
          }
        }}
        options={[
          { value: 'suras', label: r.tabSuras },
          { value: 'juz', label: r.tabJuz },
        ]}
      />

      {jump && ref?.aya && (
        <ReaderLink to={quranPath(jump.n, ref.aya)} className="jump-link">
          {fmt(t.goToAyah, { ref: `${jump.name}: ${lang === 'ar' ? arabicDigits(ref.aya) : num(ref.aya)}` })}
        </ReaderLink>
      )}

      {by === 'juz' && <JuzIndex query={q} initialOpen={last ? juzOf(last.sura, last.aya) : 1} />}
      {by === 'suras' && failed && (
        <p className="card-body" role="alert">
          {t.errConnection}
        </p>
      )}
      {by === 'suras' && !suras && !failed && (
        <p className="small" role="status">
          {t.readerLoading}
        </p>
      )}
      {by === 'suras' && suras && shown.length === 0 && <p className="card-body">{t.suraNoResults}</p>}

      <h2 className="sr-only">{t.quranIndexTitle}</h2>
      <ol className="sura-list" hidden={by !== 'suras'}>
        {shown.map((s) => (
          <li key={s.n}>
            <ReaderLink to={quranPath(s.n)} className="sura-row">
              <span className="sura-num">
                  <Mkp n={num(s.n)} size={36} />
                </span>
              <span className="sura-row-main">
                <span className="sura-row-name" lang="ar">
                  {s.name}
                </span>
                {lang !== 'ar' && <span className="small">{fmt(t.suraNum, { n: num(s.n) })}</span>}
              </span>
              <span className="small">{fmt(t.ayatCount, { n: num(s.ayat) })}</span>
            </ReaderLink>
          </li>
        ))}
      </ol>
      <p className="small reader-source">{t.readerSourceNote}</p>
    </div>
  )
}
