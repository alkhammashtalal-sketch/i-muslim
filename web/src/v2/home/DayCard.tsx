import { lazy, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import type { PassageResponse } from '../../../../shared/api'
import { numberLocale, useI18n } from '../../i18n'
import { WIDGET_STRINGS } from '../../native/widget-strings'
import { getAyah } from '../../quran/api'
import { arabicDigits, fmt, numFmt } from '../../quran/format'
import { MushafAyah, SuraFrameHead } from '../../quran/mushaf-ayah/MushafAyah'
import { useUthmaniSura } from '../../quran/uthmani'
import { ListenAyah } from '../../listen/Listen'
import { hadithPath, navigate, quranPath } from '../../quran/route'
import { getToday, splitIntro, type DayPos, type HadithPair } from '../hadith/api'
import { getSharhM2, type SharhFile } from '../hadith/sharh-m2'
import { SharhM2 } from '../hadith/SharhM2'
import { HADITH } from '../hadith/strings'
import { contentDir } from '../lang/served'
import { GradeBadge } from '../hadith/GradeBadge'
import { juzOf, pageOf, SURA_AYAT, SURA_TYPE } from '../reading/meta'
import { useReadingStrings } from '../reading/ui'
import { useDaySky } from '../daily/day-clock'
import { useCornerMode } from './corner-fit'
import { dailyAyah } from './daily-ayah'
import { SkyLayers } from './SkyLayers'
import { totalOffset } from '../../daily/hijri'
import { IcChevron } from '../daily/icons'
import { loadGlobalOffset, loadHijriOffset } from '../daily/store'
import { cardHijri, occasionWhen, SIGHTED } from './occasions'
import { TODAY } from '../daily/strings-today'
import { HOME } from './strings'
import { FAST_TOMORROW_CARD } from './fast-tomorrow-flag'
import { fastDayLocal, type FastDay } from '../daily/fasting-model'
import { tomorrowLine } from '../daily/fasting-line'
import { FastMark } from '../daily/FastMark'
import { OnceOpened, whenOnline } from '../../lazy-screens'
import { FAST } from '../daily/strings-fasting'
import { hijriWritten } from '../daily/format'
import { CompactCard, isCompact, SealBook, SealQuote, useCardView } from './yourday/Card'
import { QUDSI } from './qudsi/strings-qudsi'
import './home.css'

// The fasting day's evidence loads when first opened (its hadiths and method 2 lines; add-on 0072-add160 §ب12).
const FastingSheet = lazy(whenOnline(() => import('../daily/FastingSheet').then((m) => ({ default: m.FastingSheet }))))

// The ayah of the day (reply 0031-add16 §1): data/daily-ayat.json, a list made by a fixed rule (the Beautiful Names'
// Quran evidence and the ayat beginning with «رَبَّنَا»), one a day by the Riyadh date (./daily-ayah.ts).
//
// Reply 0071 §3 (a prototype for Talal's word: «آية اليوم وحديث اليوم … في نفس الكرت مع التاريخ … نفرّقها … كل واحدة
// تكون زي في بطاقة بشكل بسيط»): three cards in this order, each on its own:
//   1. the date: B4's own sky and shamsa, cut at the painting's own gold separator and closed with its own bottom frame
//      (public/art/card-date-B4.webp, lossless, 1200 × 865, out/design-v2/assets/card-date-B4.py), at its natural
//      aspect ratio. The Umm al-Qura date on the shamsa as before; the weekday and the Gregorian date in the sky's two
//      lower corners, the only places of the sky without rays.
//   2. «آية اليوم»: the ayah whole (never clamped, CLAUDE.md §3 rule 4), its reference, «التفسير» and «استمع».
//   3. «حديث اليوم»: the hadith (a part; the whole text on its page), its grade badge and attribution.
// The ayah and hadith cards are plain paper in the painting's colours; a card whose text did not arrive is not shown
// (V2 rule 3). Whether the painting may be cut is CLAUDE.md §8's question, Talal's to answer.

/** The Hijri offset the calendar page applies (the user's, and the global one set after the Supreme Court's
 *  announcement); the card's disc and its occasion line both take it (add-on 0071-add15 §3). */
function useHijriOffset() {
  const [user] = useState(loadHijriOffset)
  const [global, setGlobal] = useState(0)
  useEffect(() => {
    let alive = true
    loadGlobalOffset().then((n) => alive && setGlobal(n))
    return () => {
      alive = false
    }
  }, [])
  return totalOffset(user, global)
}

/** Whether the occasion line and the «غدًا» line name the same day: the Eids, Arafah, Ashura, the white days, the ten
 *  days of Dhul-Hijjah, the first of Ramadan. */
function sameDay(key: string, fast: FastDay | null) {
  if (!fast) return false
  if (key === 'ramadan') return fast.ramadan === 'first'
  return fast.reasons[0] === key
}

function IconBook() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M12 6.5C10 5 7 4.6 4 5v13c3-.4 6 0 8 1.5 2-1.5 5-1.9 8-1.5V5c-3-.4-6 0-8 1.5Z" />
      <path d="M12 6.5V19" />
    </svg>
  )
}

/** The date card and the lines under it (the locked first screen, CLAUDE.md §8). «آية اليوم» and «حديث اليوم» are
 *  AyahOfDay and HadithOfDay below, cards of «يومك» (add-on 0072-add161 §2). Of the day's three cards (reply 0071 §3)
 *  each is an article, not a link. The ayah and its reference open the ayah page, the hadith and its badge open the hadith page; «التفسير» and «استمع»
 *  are separate buttons; no share button (reply 0043 ب: sharing stays in the ayah's panel and on the hadith page). */
/** `afterDate`: what stands right under the date card and its occasion line (the quick-access grid, add-on 0072-add28 §3). */
export function DayCards({ afterDate }: { afterDate?: ReactNode } = {}) {
  const { lang } = useI18n()
  const s = HOME[lang]
  // One date per visit of the page, taken when the cards first render (the day changes rarely while it is open).
  const [now] = useState(() => new Date())
  // The Umm al-Qura date on the disc (reply 0031-add10 §5) and the occasion under the card, with the same offset.
  const offset = useHijriOffset()
  const { disc: hijri, occasion: occ } = useMemo(() => cardHijri(lang, now, offset), [lang, now, offset])
  const dateCard = useRef<HTMLElement>(null)
  // The sky with the time of day (add-on 0071-add16): the same clock and adhan object as the next-prayer line.
  const sky = useDaySky()
  // «غدًا الاثنين: يُستحب صيامه» under the card (add-on 0072-add156 §2), behind FAST_TOMORROW_CARD (fast-tomorrow-flag.ts)
  // until the coordinator approves the first screen with it; tomorrow by the same offset as the disc.
  const tomorrow = useMemo(() => new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 12), [now])
  const fast = useMemo(() => (FAST_TOMORROW_CARD ? fastDayLocal(tomorrow, offset) : null), [tomorrow, offset])
  const fastLine = fast ? tomorrowLine(fast, tomorrow.getDay(), lang) : null
  const [fastOpen, setFastOpen] = useState(false)
  // The occasion line says no more than the «غدًا» line when both name tomorrow's same day: then the «غدًا» line alone.
  const occSaid = !!fastLine && !!occ && occ.days === 1 && sameDay(occ.occasion.key, fast)

  const locale = numberLocale(lang, { ca: 'gregory' })
  // The weekday and the Gregorian date go to the sky's two lower corners: the weekday at the start, the date at the end.
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(now)
  const gDate = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(now)
  const gShort = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' }).format(now)
  // In the corners while the year's longest weekday and date fit there, else one line under the card (corner-fit.ts).
  const corners = useCornerMode(dateCard, locale, now.getFullYear())
  const dateLabel = [weekday, hijri?.full, gDate].filter(Boolean).join(' · ')
  return (
    <>
      <article ref={dateCard} className="day-date" data-sky={sky.state ?? undefined} data-corners={corners} aria-label={fmt(s.cardLabel, { title: WIDGET_STRINGS[lang].names.date.name, date: dateLabel })}>
        <SkyLayers sky={sky} card={dateCard} />
        {hijri && (
          <div className="dc-disc" aria-hidden="true">
            <span className="dc-day">{hijri.day}</span>
            <span className="dc-month">{hijri.month}</span>
            <span className="dc-year">{hijri.year}</span>
          </div>
        )}
        {corners !== 'under' && (
          <>
            <span className="dd-corner dd-start" aria-hidden="true">
              {weekday}
            </span>
            <span className="dd-corner dd-end" aria-hidden="true">
              {corners === 'short' ? gShort : gDate}
            </span>
          </>
        )}
      </article>
      {/* The weekday and the date under the card when they do not fit its corners (corner-fit.ts): first, then the
          occasion's line. */}
      {corners === 'under' && (
        <p className="dd-under" aria-hidden="true">
          {weekday} · {gDate}
        </p>
      )}
      {/* The next occasion (add-on 0071-add13 §3). Not in the sky: its only free places are the two lower corners,
          which the weekday and the date hold, and a line across it would cross the shamsa's rays and its lower
          finial. So it sits under the card, outside the painting, and opens its evidence (the hadith page: the text,
          its grade and takhrij as received, and HadeethEnc's link). */}
      {occ && !occSaid && (
        <a
          className="dc-occasion"
          href={hadithPath(occ.occasion.hadithId)}
          data-occasion={occ.occasion.key}
          onClick={(e) => (e.preventDefault(), navigate(hadithPath(occ.occasion.hadithId)))}
        >
          <span className="sr-only">{s.occ.label}: </span>
          <span className="dc-occ-text">
            {/* A no-break space before «·»: a wrapped line never begins with it. */}
            {s.occ.names[occ.occasion.key]}{' ·'} <span className="dc-occ-when">{occasionWhen(occ.days, s.occ, lang)}</span>
          </span>
          <span className="sr-only">. {s.occ.opens}</span>
          <IcChevron size={16} />
        </a>
      )}
      {/* The Sharia review (add-on 0072-add155 §3.4): a countdown to Ramadan, an Eid or Arafah is the calendar's; the
          sighting's announcement decides, in the calendar page's own words (courtLine). */}
      {occ && SIGHTED.has(occ.occasion.key) && (
        <p className="dc-occ-note" data-testid="occasion-sighting">
          {TODAY[lang].courtLine}
        </p>
      )}
      {fast && fastLine && (
        <>
          <button type="button" className="dc-fast" data-fast={fast.kind ?? 'ramadan'} onClick={() => setFastOpen(true)}>
            <FastMark kind={fast.kind} />
            <span className="dc-fast-text">
              <span className="dc-fast-line">{fastLine.text}</span>
              {fastLine.sighting && <span className="dc-fast-sighting">{fastLine.sighting}</span>}
            </span>
            <span className="sr-only">. {FAST[lang].opens}</span>
            <IcChevron size={16} />
          </button>
          <OnceOpened open={fastOpen}>
            <FastingSheet
              open={fastOpen}
              onClose={() => setFastOpen(false)}
              title={hijriWritten(new Date(tomorrow.getTime() + offset * 86_400_000), lang, { weekday: 'long', day: 'numeric', month: 'long' }) ?? ''}
              day={fast}
            />
          </OnceOpened>
        </>
      )}
      {afterDate}
    </>
  )
}

/** «آية اليوم» (reply 0071 §3), drawn as its page of the Madinah mushaf (add-on 0072-add167, decision 35): the sura's
 *  frame with its order and count, the ayah whole in its page's font (never clamped, CLAUDE.md §3 rule 4; the
 *  Complex's text in its Hafs font where the page font is not on this device), its page and juz, its reference,
 *  «التفسير» and «استمع». In «يومك» compact (add-on 0072-add161 §2): its title and its reference alone, the ayah whole
 *  once opened. */
export function AyahOfDay() {
  const { t, lang, content } = useI18n()
  const r = useReadingStrings()
  const s = HOME[lang]
  const view = useCardView()
  const ayahTitle = useId()
  const [now] = useState(() => new Date())
  const day = useMemo(() => dailyAyah(now.getTime()), [now])
  const [ayah, setAyah] = useState<PassageResponse | null>(null)
  // The Complex's sura (its title and the ayah's Uthmanic words), read once the ayah has come, so nothing of it is read
  // before the first screen: undefined while its file loads (four seconds at most), null where it is not here.
  const complex = useUthmaniSura(day?.sura ?? 1, 'hafs', !!day && !!ayah)
  useEffect(() => {
    let alive = true
    if (day) {
      // Outside Arabic the meaning in the reader's language comes with it, for «استمع للمعنى» (add-on 0072-add14 §4).
      getAyah(day.sura, day.aya, content).then(
        (p) => alive && setAyah(p),
        () => undefined,
      )
    }
    return () => {
      alive = false
    }
  }, [content, day])
  const a = ayah?.ayah
  // The meaning the device voice may read outside Arabic: the reader's own (QuranEnc), else Sahih International.
  const meaning = lang !== 'ar' && ayah ? (ayah.meaning ? { text: ayah.meaning.text, lang: ayah.meaning.lang, ayah: ayah.text } : ayah.text_en ? { text: ayah.text_en, lang: 'en', ayah: ayah.text } : null) : null
  // The reference as on the board and in the ayah's panel: sura · number · Makki/Madani.
  const num = numFmt(lang)
  const type = a ? SURA_TYPE[a.sura] : null
  const refLine = a
    ? [lang === 'ar' ? a.suraName : fmt(t.suraNum, { n: num(a.sura) }), lang === 'ar' ? arabicDigits(a.aya) : num(a.aya), type ? r[type] : null].filter(Boolean).join(' · ')
    : ''
  // The card waits for the Complex's file as it waits for the ayah, so the ayah never shows in one face and then another.
  if (!a || !ayah || complex === undefined) return null
  // Folded (add-on 0072-add177 §0): the title and the ayah's first words in Arabic with «…»; a screen reader hears its
  // reference instead (the ayah's words are not read by the machine voice, CLAUDE.md §11).
  if (isCompact(view)) return <CompactCard seal={<SealBook />} title={s.ayahDayTitle} glimpseOf={ayah.text} lineAr lineSay={refLine} />
  const suraName = lang === 'ar' ? `سورة ${a.suraName.replace(/^سورة /, '')}` : fmt(t.suraNum, { n: num(a.sura) })
  const page = pageOf(a.sura, a.aya)
  return (
    <article className="dc-card dc-ayah-card dc-mushaf" aria-labelledby={ayahTitle}>
      <h2 className="dc-title" id={ayahTitle}>
        {s.ayahDayTitle}
      </h2>
      <SuraFrameHead
        sura={a.sura}
        label={suraName}
        title={complex?.title ?? null}
        order={fmt(s.suraOrder, { n: num(a.sura) })}
        count={fmt(t.ayatCount, { n: num(SURA_AYAT[a.sura] ?? 0) })}
      />
      <a
        className="dc-zone"
        href={quranPath(a.sura, a.aya)}
        aria-label={fmt(s.ayahPage, { ref: refLine })}
        onClick={(e) => (e.preventDefault(), navigate(quranPath(a.sura, a.aya)))}
      >
        {/* The ayah's words are not read by the machine voice (CLAUDE.md §11, add-on 0072-add150 §3): the link is named
            by its reference, the line shown under the ayah (WCAG 2.5.3), and the recitation is under «استمع». */}
        <MushafAyah sura={a.sura} aya={a.aya} id={ayah.id} fallback={ayah.text} srHidden className="dc-ayah" />
        <span className="dc-place">{[fmt(t.pageMark, { n: num(page) }), fmt(r.juzN, { n: num(juzOf(a.sura, a.aya)) })].join(' · ')}</span>
        <span className="dc-ref">{refLine}</span>
      </a>
      {/* The listen button under the ayah, at its lines' start (add-on 0072-add14): the reciter's recording, and
          outside Arabic the meaning in the reader's language beside it; «التفسير» at the other end. */}
      <div className="dc-pills dc-foot" dir="rtl">
        <ListenAyah id={ayah.id} meaning={meaning} className="dc-listen" />
        <button type="button" className="dc-pill" dir={lang === 'ar' || lang === 'ur' ? 'rtl' : 'ltr'} onClick={() => navigate(quranPath(a.sura, a.aya))}>
          <span className="dc-pill-in">
            <IconBook />
            {s.tafsir}
          </span>
        </button>
      </div>
    </article>
  )
}

/** «حديث اليوم» (reply 0071 §3): the hadith (a part; the whole text on its page), its grade badge and attribution, and
 *  its number in its own set, «N من M2» (add-on 0072-add217 §2; the ayah of the day is not numbered). In
 *  «يومك» compact: its title and the hadith's first words (add-on 0072-add177 §0).
 *  Outside Arabic (add-on 0072-add177 §2): the Worker chooses the day's hadith among those the reader can understand in
 *  the content language; the card shows HadeethEnc's own translation under the Arabic, or, where it has none, our
 *  reviewed «معناه» (its explanation, marked «ترجمة آلية»). A hadith with neither is not shown at all: never its
 *  Arabic alone. */
export function HadithOfDay() {
  const { lang, content } = useI18n()
  const s = HOME[lang]
  const view = useCardView()
  const hadithTitle = useId()
  const [hadith, setHadith] = useState<HadithPair | null>(null)
  // «N من M2» (add-on 0072-add217 §2): the day's hadith's place in its own set, from the Worker; absent before it
  const [pos, setPos] = useState<DayPos | null>(null)
  // «معناه» in the content language, read only where HadeethEnc has no row in it: undefined while it is read.
  const [m2, setM2] = useState<{ id: string; file: SharhFile | null } | null>(null)
  useEffect(() => {
    let alive = true
    // HadeethEnc's row in the content language (reply 0033 §أ1); a language it has no rows in reads the Arabic alone.
    getToday(content).then(
      (r) => {
        if (!alive) return
        setHadith(r.hadith)
        setPos(r.pos && r.pos.n > 0 && r.pos.m >= r.pos.n ? r.pos : null)
      },
      () => undefined,
    )
    return () => {
      alive = false
    }
  }, [content])
  const h = hadith?.ar
  const tr = content !== 'ar' && hadith?.tr?.text?.trim() ? hadith.tr : null
  const needM2 = !!h && content !== 'ar' && !tr
  useEffect(() => {
    let alive = true
    if (needM2 && h) void getSharhM2(h.id, content).then((file) => alive && setM2({ id: h.id, file }))
    return () => {
      alive = false
    }
  }, [needM2, h, content])
  const split = h ? splitIntro(h) : null
  if (!h || !split) return null
  const m2File = needM2 ? (m2?.id === h.id ? m2.file : undefined) : null
  const m2Row = m2File?.rows.sharh ?? null
  // outside Arabic: nothing until the meaning is known, and nothing at all without one
  if (needM2 && (m2File === undefined || !m2Row)) return null
  // Folded (add-on 0072-add177 §0): the title and the hadith's first words with «…»: outside Arabic HadeethEnc's own
  // translation where it has one (the lead's decision on the review), else the Arabic.
  if (isCompact(view))
    return tr ? (
      <CompactCard seal={<SealQuote />} title={s.hadithDayTitle} glimpseOf={tr.text} lineLang={tr.lang} />
    ) : (
      <CompactCard seal={<SealQuote />} title={s.hadithDayTitle} glimpseOf={split.body} lineAr />
    )
  return (
    <article className="dc-card dc-hadith-card" aria-labelledby={hadithTitle}>
      <h2 className="dc-title" id={hadithTitle}>
        {s.hadithDayTitle}
      </h2>
      {pos && (
        <p className="dc-place dc-count" data-testid="hadith-count">
          {fmt(QUDSI[lang].of, { n: numFmt(lang)(pos.n), m: numFmt(lang)(pos.m) })}
        </p>
      )}
      {/* Named by what it shows, after «صفحة الحديث» (WCAG 2.5.3): the hadith in Arabic (lang, so the reader's own
          screen reader switches to an Arabic voice), its grade and its attribution. */}
      <a className="dc-zone dc-hadith" href={hadithPath(h.id)} onClick={(e) => (e.preventDefault(), navigate(hadithPath(h.id)))}>
        <span className="sr-only" data-sr="hadith-page">
          {s.hadithPage}:{' '}
        </span>
        {split.intro && (
          <span className="dc-intro" lang="ar" dir="rtl">
            {split.intro}
          </span>
        )}
        <p className="dc-hadith-text" lang="ar" dir="rtl" data-hadith={h.id}>
          {split.body}
        </p>
        <span className="dc-end">
          <GradeBadge h={h} />
          {h.attribution && (
            <span className="dc-attr" lang="ar" dir="rtl">
              {h.attribution}
            </span>
          )}
        </span>
      </a>
      {/* HadeethEnc's own translation in the content language (human), as on the hadith page. */}
      {tr && (
        <div className="dc-hadith-tr" data-testid="day-hadith-tr">
          <p className="dc-tr-label">{HADITH[lang].translation}</p>
          <p className="dc-tr-text" lang={tr.lang} dir={contentDir(tr.lang)}>
            {tr.text}
          </p>
        </div>
      )}
      {/* Where HadeethEnc has none: our reviewed «معناه», its explanation translated and marked. */}
      {!tr && m2File && m2Row && (
        <div className="dc-hadith-tr" data-testid="day-hadith-m2">
          <SharhM2 file={m2File} row={m2Row} field="sharh" withSource />
        </div>
      )}
    </article>
  )
}
