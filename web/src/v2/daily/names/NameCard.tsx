// The luxury name card (add-on 0072-add11 §1; Talal 25 October 00:34: «كرت شكله فاخر على نفس التصميم والتوجه حقنا …
// اسم الله فوق، وتحته البيانات … الآية أو الإثبات على الاسم، وبعده يجي التفسير والإيضاح»). One design for the home
// («يومك», NameOfDay.tsx) and the name's page (/today/name/<n>, NamePage.tsx).
// - The header: the welcome painting's lapis and gold, its frame, and the name large inside the shamsa as «مسلم» is in
//   the welcome's (the widgets' medallion.png, drawn whole: never cut, stretched or recompressed); under it «اسم الله
//   لليوم · <n> من 99 · <the Hijri date>» (another name's page: «اسم من أسماء الله · <n> من 99», no date; <n> the card's
//   place among the 99, «٩١–٩٢» for a pair, none for الستير: add-on 0072-add157 §1). From Isha to
//   Fajr the night painting: the lapis deepened toward indigo and the stars raised, as the home's date card at night.
// - The sections in order, each on the painting's paper under a gold divider and a small ornamented head, each only
//   when there is something in it (present-only: a section the server does not send is absent, never filled):
//   1 الدليل (the ayah in the Mushaf face with its place, or the hadith with its grade and takhrij; the ayah for the
//   meaning with its own label); 2 معنى الاسم عند العلماء and 3 من أقوال السلف في الاسم (quoted letter for letter,
//   «قال» or «يُروى عن», the book, its author, volume and page and the link); 4 أثره في قلبك (the readings, or their
//   rewrite when sent, under «شرح تعليمي أعدّه التطبيق، وليس نقلًا عن العلماء»); 5 ادعُ الله به (the Quranic or
//   prophetic duas of the entry); 6 تفسير الآية (al-Saʿdi, then Ibn Kathir, folded).
// - The footer: «شارك» (the share image's page, /today/name/<n>/share: add-on 0072-add10, another branch), the
//   previous and next names, «كل الأسماء», and the name in «القواعد المثلى».
// - On the home, the card opens in place, with no navigation: the header, the evidence, the first meaning quote and
//   one saying of the Salaf, then «أكمل القراءة» shows the rest in place (the focus goes to the first part it shows).
// - Outside Arabic (add-on 0071-add5 §2.3; add-on 0072-add177 §3د): the name in Arabic as it is, and under it its
//   pronunciation in the reader's script and its meaning in the reader's language once reviewed (NameGloss.tsx); the ayah with its meaning in the reader's language from our sources; the quotes and
//   the readings in Arabic under a line in the reader's language; the tafsir in the reader's language where we have
//   it (Ibn Kathir abridged in English, Quran Foundation), else the Arabic.
// - The listen button (add-on 0072-add14, its own branch) in its two places: under the name, «استمع» to the name in its
//   evidence ayah, and under the evidence ayah, its recitation (name-card-listen.tsx; `data-listen-slot`). Empty, and
//   not drawn, while the button is not in the build or has nothing to say.
import { BookLink } from '../../../library/BookLink'
import { bookIdOfShamela, bookIdOfTitle } from '../../../library/library-path'
import { Fragment, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import type { PassageResponse, TafsirText } from '../../../../../shared/api'
import { Mkp } from '../../../components/Ornaments'
import { placeStars, starPath, STAR_GOLD, STAR_HEART, STAR_HEART_RATIO, type SkyClear, type SkyStar } from './sky-stars'
import { useI18n } from '../../../i18n'
import { AyahEnd } from '../../../quran/AyahEnd'
import { getKatheerEn, type QfTafsir } from '../../../quran/api'
import { arabicBlockLang, arabicDigits, fmt, numFmt } from '../../../quran/format'
import { navigate, quranPath } from '../../../quran/route'
import { hijriDisc } from '../../home/hijri-disc'
import { SURA_TYPE } from '../../reading/meta'
import { IcShare } from '../../reading/icons'
import { SourceLine, useReadingStrings } from '../../reading/ui'
import type { ReportLoc } from '../../sources/place'
import { meaningSource } from '../../sources/meaning-source'
import { useDaySky } from '../day-clock'
import { langDir } from '../../../../../shared/langs'
import { lightOf, PAGE_STAR_SEED, skyLightLayers, type Light } from './time-light'
import { PageStars, PaperLight } from './TimePaper'
import { IcChevron, IcChevronPrev } from '../icons'
import { openToday } from '../Screen'
import { HadithBlock, useTools } from '../ToolParts'
import { fill } from '../strings-tools'
import { loadGlobalOffset, loadHijriOffset } from '../store'
import { totalOffset } from '../../../daily/hijri'
import { getToolHadith, type ToolHadith } from '../api'
import { cardPlan, contextRequired, contextText, heartOf, meaningHadithRef, meaningHadithShown, quoteAttribution, quoteOrigin, quoteSite, quoteSource, riyadhNoon, shownCount, shownQuotes, type SectionKey } from './name-card-model'
import { getNameAyah, NAMES_PATH, namePath, numLabel, type NameEnriched, type NameEntry, type NamePair, type NameQuote, type NameQuoted, type NameReadings, type NameRef, type QuotedItem } from './name-day-api'
import { AyahMeaning, Readings, type Loaded } from './NameEntry'
import { NameKhilafBox } from './NameKhilaf'
import { bookNamesOf, NameSheet, useSuraNames, type Name } from './Names'
import { EvidenceSlot, NameSlot, nameHeard } from './name-card-listen'
import { NAME_CARD } from './strings-name-card'
import { NAME_DAY } from './strings-name-day'
import { NameGloss, useNamesI18n } from './NameGloss'
import { SharhTr, useNamesSharh } from './NameSharh'
import { PendingTranslation } from '../../pending/PendingTranslation'
import { InstantResult } from '../../pending/InstantResult'
import { namesPartStandsIn } from '../../pending/pending-model'
import { isPaidWorldLang } from '../../../../../shared/world-langs'
import { AnyRich } from '../../../anylang/AnyRich'
import { sharhOf, type NamesSharhFile } from './name-sharh'
import { glossOf } from './name-i18n'
import { NameBooks } from './NameBooks'
import { NameMore } from './NameMore'
import { CardsSheet } from '../../cards/LazyCardsSheet'
import { MakeCardsButton } from '../../cards/MakeCardsButton'
import { nameDeck } from '../../cards/decks'
import './name-card.css'

/** The shamsa: the widgets' picture (660 × 660), its light disc 150 px of radius at its centre. */
export const SHAMSA_SRC = '/art/medallion.png'
const DISC = 300 / 660

/** `sunnah`: the hadith `meaningHadith` names, read by its id (NameEntry.tsx loadMeaningHadith), or none. */
export type CardData = { entry: NameEntry; count: number; readings?: NameReadings; quoted?: NameQuoted; pair?: NamePair; prev?: NameRef; next?: NameRef; sunnah?: ToolHadith | null } & NameEnriched

type Props = {
  mode: 'home' | 'page'
  data: CardData
  /** The quoted texts, in the order of partsOf; on the home they may come in two steps (the first, then the rest). */
  parts: Loaded[]
  /** The Riyadh day whose name this is, or null for another name's page (no date then). */
  day: string | null
  /** The home: the rest is still loading («أكمل القراءة» waits for it). */
  pending?: boolean
}

/** The Hijri offset the calendar and the home's date card apply (the user's and the global one): the same date here. */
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

const go = (path: string, home: boolean) => (e: MouseEvent) => {
  e.preventDefault()
  if (home) openToday(path)
  else navigate(path)
  window.scrollTo?.(0, 0)
  document.querySelector('.dt-main')?.scrollTo?.(0, 0)
}

/** The sky's stars (add-on 0072-add53): drawn in code over the painting's starless lapis, placed by sky-stars.ts in the
 *  header's own size, clear of the shamsa, the line and the listen button as they stand; again when the header resizes. */
function SkyStarsLayer() {
  const svg = useRef<SVGSVGElement>(null)
  const [stars, setStars] = useState<{ w: number; h: number; d: string[]; hearts: SkyStar[] } | null>(null)
  useLayoutEffect(() => {
    const head = svg.current?.parentElement
    if (!head) return
    const place = () => {
      const box = head.getBoundingClientRect()
      const w = box.width
      const h = box.height
      if (!(w > 0 && h > 0)) return
      const clear: SkyClear[] = []
      const add = (sel: string, oval = false) => {
        head.querySelectorAll<HTMLElement>(sel).forEach((el) => {
          const r = el.getBoundingClientRect()
          if (r.width > 0 && r.height > 0) clear.push({ x: (r.left - box.left) / w, y: (r.top - box.top) / h, w: r.width / w, h: r.height / h, oval })
        })
      }
      add('.nc-shamsa', true)
      add('.nc-line')
      add('.nc-listen')
      const placed = placeStars(w, h, 1, clear, 31)
      setStars({ w, h, d: placed.map(starPath), hearts: placed })
    }
    place()
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(place) : null
    ro?.observe(head)
    let alive = true
    void document.fonts?.ready.then(() => alive && place())
    return () => {
      alive = false
      ro?.disconnect()
    }
  }, [])
  return (
    <svg ref={svg} className="nc-stars" aria-hidden="true" focusable="false" viewBox={stars ? `0 0 ${stars.w} ${stars.h}` : undefined} data-testid="name-sky-stars" data-count={stars?.hearts.length ?? 0}>
      {stars && (
        <>
          <path d={stars.d.join('')} fill={STAR_GOLD} />
          {stars.hearts.map((s, i) => (
            <circle key={i} cx={s.x.toFixed(2)} cy={s.y.toFixed(2)} r={(s.r * STAR_HEART_RATIO).toFixed(2)} fill={STAR_HEART} />
          ))}
        </>
      )}
    </svg>
  )
}

/** «ضوء الوقت» on the sky (add-on 0072-add283): SkyLight's layers (time-light.ts) over the painting's lapis and its
 *  stars, at the header's own scale (its width over the widget board's 380) and size. Above the shamsa's picture and
 *  under the name and every line; kept off the shamsa's ornament by a mask round it (name-card.css), so the name's disc
 *  keeps its ground in every light, as the board draws the medallion whole over the lit sky. */
function HeadLight({ light, rtl }: { light: Light; rtl: boolean }) {
  const first = useRef<HTMLSpanElement>(null)
  const [box, setBox] = useState<{ w: number; h: number } | null>(null)
  useLayoutEffect(() => {
    const head = first.current?.parentElement
    if (!head) return
    const place = () => {
      const r = head.getBoundingClientRect()
      if (!(r.width > 0 && r.height > 0)) return
      // the shamsa's centre and half side in the header, for the mask that keeps the light off its ornament
      const sh = head.querySelector<HTMLElement>('.nc-shamsa')?.getBoundingClientRect()
      if (sh && sh.width > 0) {
        head.style.setProperty('--nc-shx', `${(sh.left + sh.width / 2 - r.left).toFixed(1)}px`)
        head.style.setProperty('--nc-shy', `${(sh.top + sh.height / 2 - r.top).toFixed(1)}px`)
        head.style.setProperty('--nc-shr', `${(sh.width / 2).toFixed(1)}px`)
      }
      setBox((b) => (b && Math.abs(b.w - r.width) < 0.5 && Math.abs(b.h - r.height) < 0.5 ? b : { w: r.width, h: r.height }))
    }
    place()
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(place) : null
    ro?.observe(head)
    return () => ro?.disconnect()
  }, [])
  const s = box ? box.w / 380 : 1
  const layers = skyLightLayers(light, s, rtl, box ?? undefined)
  return (
    <>
      {layers.map((l, i) => (
        <span key={`${light}${i}`} ref={i === 0 ? first : undefined} className="nc-hl" style={{ background: l.background, mixBlendMode: l.blend }} aria-hidden="true" data-testid="name-head-light" />
      ))}
    </>
  )
}

/** The name inside the shamsa's disc, as large as the disc holds it: one line, or two for a pair («القابض الباسط»). */
function ShamsaName({ name }: { name: string }) {
  const box = useRef<HTMLDivElement>(null)
  const text = useRef<HTMLHeadingElement>(null)
  const [size, setSize] = useState<number | null>(null)
  const words = name.split(/\s+/).filter(Boolean)
  const lines = words.length > 1 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [name]
  useLayoutEffect(() => {
    const b = box.current
    const t = text.current
    if (!b || !t) return
    const fit = () => {
      const d = b.getBoundingClientRect().width * DISC
      if (!(d > 0)) return
      // Inside a circle: the lines' box within the square inscribed in it, with the ink's own margins.
      const maxW = d * (lines.length > 1 ? 0.84 : 0.86)
      const maxH = d * (lines.length > 1 ? 0.8 : 0.66)
      let s = Math.round(d * (lines.length > 1 ? 0.3 : 0.4))
      for (; s > 14; s -= 1) {
        t.style.fontSize = `${s}px`
        if (t.scrollWidth <= maxW && t.getBoundingClientRect().height <= maxH) break
      }
      setSize(s)
    }
    fit()
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null
    ro?.observe(b)
    let alive = true
    void document.fonts?.ready.then(() => alive && fit())
    return () => {
      alive = false
      ro?.disconnect()
    }
  }, [name, lines.length])
  return (
    <div className="nc-shamsa" ref={box}>
      <img className="nc-shamsa-art" src={SHAMSA_SRC} alt="" width={660} height={660} decoding="async" draggable={false} />
      <div className="nc-disc">
        <h2 ref={text} className="nc-name nd-name" lang="ar" dir="rtl" style={size ? { fontSize: `${size}px` } : undefined}>
          {lines.map((l, i) => (
            <span key={i} className="nc-name-line">
              {l}
            </span>
          ))}
        </h2>
      </div>
    </div>
  )
}

/** A small four-pointed star of the board (✦), drawn in gold beside the section heads. Decoration only. */
const Star = () => (
  <svg className="nc-star" width="10" height="10" viewBox="-5 -5 10 10" aria-hidden="true" focusable="false">
    <path d="M0-5Q.9-.9 5 0Q.9.9 0 5Q-.9.9-5 0Q-.9-.9 0-5Z" />
  </svg>
)

/** The separator beside Arabic-Indic digits (add-on 0072-add23 §4.4): a «·» there reads as a zero («هود · ٥٧»), so the
 *  card's star stands between the parts, as in its header; a screen reader hears a comma. */
const Sep = () => (
  <span className="nc-sep" data-sep="star">
    <Star />
    <span className="nc-sep-say">، </span>
  </span>
)

/** The interface writes its numbers in Arabic-Indic digits (Arabic, and any other that does). */
const useEasternDigits = () => {
  const { lang } = useI18n()
  return numFmt(lang)(1) !== '1'
}

/** Parts of a line: the star between them beside Arabic-Indic digits, else « · ». */
function Parts({ parts }: { parts: string[] }) {
  const eastern = useEasternDigits()
  if (!eastern) return <>{parts.join(' · ')}</>
  return (
    <>
      {parts.map((x, i) => (
        <Fragment key={i}>
          {i > 0 && <Sep />}
          {x}
        </Fragment>
      ))}
    </>
  )
}

/** A chevron pointing down: what is folded below (the tafsir's folds, «أكمل القراءة»). */
const IcDown = () => (
  <svg className="nc-down" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="m6 9.5 6 6 6-6" />
  </svg>
)

/** The gold divider between sections: two gold rules and an eight-pointed star between them. */
const Divider = () => (
  <div className="nc-div" aria-hidden="true">
    <span className="nc-div-rule" />
    <svg className="nc-div-star" width="14" height="14" viewBox="-7 -7 14 14" focusable="false">
      <rect x="-4.2" y="-4.2" width="8.4" height="8.4" />
      <rect x="-4.2" y="-4.2" width="8.4" height="8.4" transform="rotate(45)" />
      <circle r="1.6" className="nc-div-heart" />
    </svg>
    <span className="nc-div-rule" />
  </div>
)

function Section({ k, title, children, sub }: { k: SectionKey; title: string; children: ReactNode; sub?: ReactNode }) {
  const id = useId()
  return (
    <section className="nc-sec" data-sec={k} aria-labelledby={id}>
      <Divider />
      <h3 className="nc-h" id={id} tabIndex={-1}>
        <Star />
        <span>{title}</span>
        <Star />
      </h3>
      {sub}
      {children}
    </section>
  )
}

/** The ayah's place, its parts: «هود ✦ ٥٧ ✦ مكية» in Arabic (Parts), as in the reader otherwise. */
function useRefLine() {
  const { t, lang } = useI18n()
  const r = useReadingStrings()
  const num = numFmt(lang)
  return (a: NonNullable<PassageResponse['ayah']>) =>
    [lang === 'ar' ? a.suraName : fmt(t.suraNum, { n: num(a.sura) }), lang === 'ar' ? arabicDigits(a.aya) : num(a.aya), SURA_TYPE[a.sura] ? r[SURA_TYPE[a.sura]!] : null].filter((x): x is string => !!x)
}

/** An ayah, letter for letter from D1 by its id, in the Mushaf face with its marker, its place and its source line; outside
 *  Arabic its meaning in the reader's language. */
function AyahQuote({ part, label }: { part: Extract<Loaded, { kind: 'ayah' }>; label?: string }) {
  const { lang } = useI18n()
  const r = useReadingStrings()
  const refOf = useRefLine()
  const p = part.p
  const a = p.ayah!
  const refParts = refOf(a)
  const refLine = refParts.join(' · ')
  const byKind = lang !== 'ar' ? meaningSource(p.meaning) : undefined
  const loc: ReportLoc = { type: 'ayah', id: `${a.sura}:${a.aya}`, lang, source: 'ksu', label: refLine, ...(byKind ? { byKind } : {}) }
  return (
    <div className="nd-part nc-item" data-part="ayah" data-id={p.id}>
      {label && <p className="nd-label nc-label">{label}</p>}
      <p className="nd-ayah" lang="ar" dir="rtl">
        <AyahEnd text={p.text}>
          <Mkp n={arabicDigits(a.aya)} size={26} />
        </AyahEnd>
      </p>
      <p className="nd-ref">
        <Parts parts={refParts} />
      </p>
      <SourceLine k="mushaf" name={r.srcMushaf} via={r.srcKsu} url={p.url} loc={loc} />
      {lang !== 'ar' && <AyahMeaning p={p} />}
    </div>
  )
}

function HadithQuote({ part, label }: { part: Extract<Loaded, { kind: 'hadith' }>; label?: string }) {
  const eastern = useEasternDigits()
  return (
    <div className="nd-part nc-item" data-part="hadith" data-id={part.h.id}>
      {label && <p className="nd-label nc-label">{label}</p>}
      <HadithBlock h={part.h} sep={eastern ? '✦' : '·'} />
    </div>
  )
}

const Quoted = ({ x, label }: { x: Loaded; label?: string }) => (x.kind === 'ayah' ? <AyahQuote part={x} label={label} /> : <HadithQuote part={x} label={label} />)

/** The reader's page of an ayah id «quran:s:a», or null. */
const ayahPath = (id: string) => {
  const m = id.match(/^quran:(\d{1,3}):(\d{1,3})$/)
  return m ? quranPath(Number(m[1]), Number(m[2])) : null
}

/** A scholar's words, letter for letter: the text, «قال …» or «يُروى عن …», then the book, its author, its place and its
 *  page, which opens outside the app. Arabic in every interface. */
function Quote({ q }: { q: NameQuote }) {
  const { lang } = useI18n()
  const site = quoteSite(q.url)
  const origin = quoteOrigin(q)
  const originSite = origin ? quoteSite(origin.url) : ''
  return (
    <figure className="nc-quote" data-part="quote" lang="ar" dir="rtl" data-context={q.context ? (contextRequired(q) ? 'required' : 'shown') : undefined}>
      <blockquote className="nc-quote-box" cite={q.url}>
        {/* The ayah the scholar is explaining, against his words: for a prophet's words in the ayah it is what says whose
            they are, so it is never apart from them. */}
        {q.context && (
          <p className="nc-context">
            {q.ayah && ayahPath(q.ayah) ? (
              <a className="nc-context-link" href={ayahPath(q.ayah)!} onClick={(ev) => (ev.preventDefault(), navigate(ayahPath(q.ayah!)!))}>
                {contextText(q.context, lang === 'ar')}
              </a>
            ) : (
              contextText(q.context, lang === 'ar')
            )}
          </p>
        )}
        <p className="nc-quote-text">{q.text}</p>
      </blockquote>
      <figcaption>
        <p className="nc-sayer">{quoteAttribution(q)}</p>
        {q.via && <p className="nc-via">{q.via}</p>}
        {/* A second ascription (add-on 0072-add16 §7): under the sayer, in the face of «via», for it says where else the
            saying is carried; its link opens the hadith there, outside the app. */}
        {origin && (
          <p className="nc-origin" data-part="origin">
            <span>{origin.text}</span>
            {originSite && (
              <span className="nc-src-site">
                <Sep />
                <a className="nc-link" href={origin.url} target="_blank" rel="noopener noreferrer">
                  {originSite}
                </a>
              </span>
            )}
          </p>
        )}
        <p className="nc-src">
          {/* The volume and page in Arabic-Indic digits in the Arabic interface (add-on 0072-add23 §4.5), and the star
              before the site: the line is Arabic in every interface (§4.4). */}
          {/* The book in «المكتبة» (Talal 1 Dec 10:33, item 4). */}
          <BookLink id={bookIdOfTitle(q.book) ?? bookIdOfShamela(q.url)}>
            <span>{quoteSource(q, lang === 'ar')}</span>
          </BookLink>
          {site && (
            <span className="nc-src-site">
              <Sep />
              <a className="nc-link" href={q.url} target="_blank" rel="noopener noreferrer">
                {site}
              </a>
            </span>
          )}
        </p>
      </figcaption>
    </figure>
  )
}

/** Add-on 0072-add157 §1.2: an ayah or a hadith of the quoted readings, read by its id from our data as the card's own
 *  parts are (the evidence, or a dua by the name); left out when it does not load. */
function QuotedRef({ it }: { it: Extract<QuotedItem, { kind: 'ayah' | 'hadith' }> }) {
  const { lang, content } = useI18n()
  const d = NAME_DAY[lang] ?? NAME_DAY.ar
  const [x, setX] = useState<Loaded | null>(null)
  useEffect(() => {
    let alive = true
    const label = it.role === 'evidence' ? d.evidence : it.kind === 'ayah' ? d.duaQuran : d.duaSunnah
    ;(it.kind === 'ayah'
      ? getNameAyah(it.id, lang !== 'ar' ? content : 'ar', false).then((p): Loaded | null => (p?.ayah ? { kind: 'ayah', id: it.id, label, tafsir: false, p } : null))
      : getToolHadith(it.id, content).then((h): Loaded => ({ kind: 'hadith', id: it.id, label, tafsir: false, h }))
    ).then(
      (v) => alive && setX(v),
      () => alive && setX(null),
    )
    return () => {
      alive = false
    }
  }, [it, lang, content, d])
  return x ? <Quoted x={x} label={x.label} /> : null
}

/** «يقرنهما السعدي» (add-on 0072-add158 §1.4) on المعطي and on المانع, at the head of «معنى الاسم عند العلماء»: the
 *  label in the reader's language, al-Saʿdi's words that pair the two names letter for letter with his book, page and
 *  link (Arabic in every interface, as every quote), and the way to the other name's card. */
function PairLine({ pair, home }: { pair: NamePair; home: boolean }) {
  const { lang } = useI18n()
  const c = NAME_CARD[lang] ?? NAME_CARD.ar
  const to = namePath(pair.n)
  return (
    <div className="nc-pair" data-part="pair" data-testid="name-pair" data-n={pair.n}>
      <p className="nd-label nc-label" lang={lang}>
        {c.pairedBy}
      </p>
      <Quote q={pair.quote} />
      <p className="nc-pair-go" lang={lang}>
        <a className="nc-link" href={to} onClick={go(to, home)} data-testid="name-pair-link">
          {fill(c.pairOpen, { name: pair.name })}
        </a>
      </p>
    </div>
  )
}

/** The part's Arabic sentences that have no translation, one per line (the «ترجمة فورية» slot's text, add243 §1). */
const untranslatedText = (items: QuotedItem[], translated: (i: number) => boolean) =>
  items
    .flatMap((it, i) => (translated(i) ? [] : it.kind === 'quote' ? it.quotes.map((q) => q.text) : it.kind === 'simple' ? [it.text] : []))
    .join('\n')

/** One part of the quoted readings («المعنى», «قراءة ميسرة», «قراءة أعمق», add-on 0072-add157 §1.2): each sentence a
 *  scholar's words with their source, or a plain sentence of ours with the words it simplifies beside it. */
function QuotedPart({ label, items, part, n, name, sharh }: { label: string; items: QuotedItem[]; part: string; n: number; name: string; sharh: { file: NamesSharhFile | null; lang: string; ready: boolean } }) {
  // The translation of each item in the reader's language, under the Arabic that stays as it is (add-on 0072-add178 §3.4);
  // an item the reviewed file has no entry for keeps the Arabic alone. `i` is the item's place in its part, the file's key.
  const tr = (i: number) => sharhOf(sharh.file, sharh.lang, n, part, i)
  // Add-on 0072-add241 §1: an item of the part stands in Arabic: «الترجمة قيد التنفيذ» once, under the part's label.
  const { world } = useI18n()
  const pending = namesPartStandsIn({ lang: sharh.lang, ready: sharh.ready, paidWorld: isPaidWorldLang(world), kinds: items.map((it) => it.kind), translated: (i) => !!tr(i) })
  return (
    <div className="nc-qpart" data-part={`quoted-${part}`} data-testid={`name-quoted-${part}`}>
      {/* The label is in the reader's language (NAME_DAY[lang]), so it takes the page's direction: forced RTL put
          English's colon first («:Meaning», shots-12). The quoted words under it keep their own lang="ar". */}
      <p className="nd-label nc-label">{label}</p>
      {pending && <PendingTranslation type="names-sharh" id={`${n}.${part}`} askRef={name} text={untranslatedText(items, (i) => !!tr(i))} />}
      {items.map((it, i) =>
        it.kind === 'quote' ? (
          it.quotes.map((q, k) => (
            <Fragment key={`${i}-${k}`}>
              <Quote q={q} />
              {k === 0 && <SharhTr unit={tr(i)} file={sharh.file} lang={sharh.lang} q={q} />}
              {k === 0 && <AnyRich route="names" id={`${n}.${part}.${i}`} />}
            </Fragment>
          ))
        ) : it.kind === 'simple' ? (
          <div key={i} className="nc-simple" data-part="simple">
            <p className="nc-simple-text" lang="ar" dir="rtl">
              {it.text}
            </p>
            <SharhTr unit={tr(i)} file={sharh.file} lang={sharh.lang} />
            <AnyRich route="names" id={`${n}.${part}.${i}`} />
            {it.quotes.map((q, k) => (
              <Fragment key={k}>
                <Quote q={q} />
                {k === 0 && <SharhTr unit={tr(i)?.basis ?? null} file={sharh.file} lang={sharh.lang} q={q} />}
                {k === 0 && <AnyRich route="names" id={`${n}.${part}.${i}.basis`} />}
              </Fragment>
            ))}
          </div>
        ) : (
          <QuotedRef key={`${it.kind}${it.id}${i}`} it={it} />
        ),
      )}
      {/* «ترجمة فورية»'s result under the part's Arabic (add-on 0072-add242 §2.4). */}
      {pending && <InstantResult type="names-sharh" id={`${n}.${part}`} />}
    </div>
  )
}

/** Paragraphs of a tafsir, all of them: the fold is the section's own. */
function TafsirParagraphs({ x }: { x: TafsirText }) {
  const ps = x.paragraphs?.length ? x.paragraphs : [x.text]
  return (
    <>
      {ps.map((p, i) => (
        <p key={i} className={`nd-tafsir${x.empty ? ' is-empty' : ''}`} lang="ar" dir="rtl">
          {p}
        </p>
      ))}
    </>
  )
}

/** «تفسير الآية»: al-Saʿdi, then Ibn Kathir, each folded under its name. In English, Ibn Kathir abridged in English from
 *  Quran Foundation where our server has it (add-on 0071-add14), in the Arabic's place (add-on 0071-add5 §2.3). */
function TafsirFolds({ part }: { part: Extract<Loaded, { kind: 'ayah' }> }) {
  const { lang } = useI18n()
  const r = useReadingStrings()
  const refOf = useRefLine()
  const p = part.p
  const a = p.ayah!
  const saadi = p.tafsir?.find((x) => x.key === 'saadi')
  const katheer = p.tafsir?.find((x) => x.key === 'katheer')
  const [en, setEn] = useState<QfTafsir | null>(null)
  useEffect(() => {
    if (lang !== 'en') return
    let alive = true
    getKatheerEn(a.sura, a.aya).then(
      (t) => alive && setEn(t),
      () => undefined,
    )
    return () => {
      alive = false
    }
  }, [lang, a.sura, a.aya])
  const loc: ReportLoc = { type: 'ayah', id: `${a.sura}:${a.aya}`, lang, source: 'ksu', label: refOf(a).join(' · ') }
  return (
    <>
      <p className="nd-ref nc-of">
        <Parts parts={refOf(a)} />
      </p>
      {saadi && (
        <details className="nc-fold" data-part="tafsir" data-key="saadi">
          <summary>
            <span>{r.srcSaadi}</span>
            <IcDown />
          </summary>
          <TafsirParagraphs x={saadi} />
          <SourceLine k="saadi" name={r.srcSaadi} via={r.srcKsu} url={saadi.url} loc={loc} />
        </details>
      )}
      {en ? (
        <details className="nc-fold" data-part="tafsir" data-key="katheer-en">
          <summary>
            <span>{r.katheerEn}</span>
            <IcDown />
          </summary>
          <div className="nc-qf" lang="en" dir="ltr">
            {en.blocks.map((b, i) =>
              b.type === 'h' ? (
                <h4 key={i} dir="auto" lang={arabicBlockLang(b.text)} className="nc-qf-h">
                  {b.text}
                </h4>
              ) : (
                <p key={i} dir="auto" lang={arabicBlockLang(b.text)} className="nd-tafsir">
                  {b.text}
                </p>
              ),
            )}
          </div>
          <p className="nc-qf-src">
            <a className="nc-link" href={en.source.url} target="_blank" rel="noopener noreferrer" lang="en" dir="ltr">
              {en.resource.name} · {en.source.name}
            </a>
          </p>
        </details>
      ) : (
        katheer && (
          <details className="nc-fold" data-part="tafsir" data-key="katheer">
            <summary>
              <span>{r.srcKatheer}</span>
              <IcDown />
            </summary>
            <TafsirParagraphs x={katheer} />
            <SourceLine k="katheer" name={r.srcKatheer} via={r.srcKsu} url={katheer.url} loc={loc} />
          </details>
        )
      )}
    </>
  )
}

/** The footer: «شارك», the name in «القواعد المثلى», the previous and next names, «كل الأسماء». */
function Footer({ entry, count, prev, next, home, onCards }: { entry: NameEntry; count: number; prev?: NameRef; next?: NameRef; home: boolean; onCards: () => void }) {
  const { lang } = useI18n()
  const { s: tools } = useTools()
  const c = NAME_CARD[lang] ?? NAME_CARD.ar
  const s = NAME_DAY[lang] ?? NAME_DAY.ar
  const num = numFmt(lang)
  const suras = useSuraNames()
  const [book, setBook] = useState<Name | null>(null)
  const inBook = bookNamesOf(entry.name)
  // The share image's page (add-on 0072-add10 §1: imuslim://today/name/<n>/share), the sheet built on its own branch.
  const share = `${namePath(entry.n)}/share`
  return (
    <footer className="nc-foot" data-testid="name-foot">
      <Divider />
      <div className="nc-actions">
        <a className="nc-btn" href={share} onClick={go(share, home)} aria-label={fill(c.shareLabel, { name: entry.name })} data-testid="name-share">
          <IcShare size={18} />
          <span>{c.share}</span>
        </a>
        {/* «اصنع كروت» (add-on 0072-add30 §1): the card's sections as a set of cards. */}
        <MakeCardsButton className="nc-btn" onClick={onCards} testId="name-cards" />
        {inBook.map((n) => (
          <button key={n.name} type="button" className="nc-btn" onClick={() => setBook(n)} aria-haspopup="dialog" data-testid="name-book">
            {fill(s.inBook, { book: tools.bookName })}
            {inBook.length > 1 ? ` · ${n.name}` : ''}
          </button>
        ))}
      </div>
      <nav className="nc-nav" aria-label={c.navLabel} data-testid="name-nav">
        {prev && next && (
          <div className="nd-nav nc-pn">
            {/* «السابق» at the reading's start (the right in Arabic), «التالي» at its end, each with its arrow
                (add-on 0072-add54); a swipe turns them too on the name's page (NamePage.tsx). */}
            <a href={namePath(prev.n)} onClick={go(namePath(prev.n), home)} rel="prev" data-testid="name-prev">
              <span className="nd-nav-k">
                <IcChevronPrev />
                {s.prev}
              </span>
              <span className="nd-nav-name" lang="ar" dir="rtl">
                {prev.name}
              </span>
            </a>
            <a href={namePath(next.n)} onClick={go(namePath(next.n), home)} rel="next" data-testid="name-next">
              <span className="nd-nav-k">
                {s.next}
                <IcChevron />
              </span>
              <span className="nd-nav-name" lang="ar" dir="rtl">
                {next.name}
              </span>
            </a>
          </div>
        )}
        <a className="nd-all nc-all" href={NAMES_PATH} onClick={go(NAMES_PATH, home)} data-testid="name-all">
          <span>
            {s.allNames} <span className="nd-count">({num(count)})</span>
          </span>
          <IcChevron />
        </a>
      </nav>
      <NameSheet n={book} onClose={() => setBook(null)} suras={suras} />
    </footer>
  )
}

export function NameCard({ mode, data, parts, day, pending = false }: Props) {
  const { lang, t } = useI18n()
  const c = NAME_CARD[lang] ?? NAME_CARD.ar
  const d = NAME_DAY[lang] ?? NAME_DAY.ar
  const num = numFmt(lang)
  const sky = useDaySky()
  // «ضوء الوقت» (add-on 0072-add283): the widget's state now, the night where there is none (NameNow.sky)
  const light = lightOf(sky.state)
  const rtl = langDir(lang) === 'rtl'
  const eastern = useEasternDigits()
  const offset = useHijriOffset()
  const e = data.entry
  const home = mode === 'home'
  const [open, setOpen] = useState(!home)
  const [focusFirst, setFocusFirst] = useState(false)
  const [cards, setCards] = useState(false)
  const gloss = useNamesI18n()
  const sharh = useNamesSharh()
  // The set of cards from what the card shows (its sections in order), made once per opening.
  // outside Arabic, the name's pronunciation and meaning under it on the cards too, as on the card (NameGloss)
  const deck = useMemo(() => {
    if (!cards) return null
    const g = gloss.lang === lang ? glossOf(gloss.file, lang, data.entry.name, data.entry.n) : null
    return nameDeck(data, parts, lang, !!day, g ? { ...g, mark: t.badgeMT } : null)
  }, [cards, data, parts, lang, day, gloss.file, gloss.lang, t.badgeMT])
  const moreId = useId()

  // «اسم الله اليوم» outside Arabic (add-on 0072-add177 §2, Talal 15 November 20:44): on the home the card shows only what
  // the reader can understand in the language (the name, the ayat with their meaning, the hadiths with HadeethEnc's
  // translation, and English's Ibn Kathir); the scholars' Arabic words, the readings and the Arabic tafsir are not shown
  // alone in the card: they are one link away, «الشرح بالعربية», on the name's own page, whole.
  const trimmed = home && lang !== 'ar'
  const understood = (x: Loaded) => !trimmed || x.kind === 'ayah' || !!x.h.translation?.text?.trim()
  // The parts by section: the evidence (the ayah or hadith, and the ayah for the meaning), the duas, and the tafsir's ayah.
  const isEvidence = (x: Loaded) => (x.kind === 'ayah' ? x.id === e.ayah || x.id === e.meaningAyah : x.id === e.hadith)
  const evidence = parts.filter(isEvidence).filter(understood)
  const duas = parts.filter((x) => !isEvidence(x)).filter(understood)
  const tafsirAny = parts.find((x): x is Extract<Loaded, { kind: 'ayah' }> => x.kind === 'ayah' && x.tafsir && !!x.p.tafsir?.some((t) => t.key === 'saadi' || t.key === 'katheer'))
  const tafsir = trimmed && lang !== 'en' ? undefined : tafsirAny
  // The ayah «استمع» under the name recites: the evidence ayah itself, when it is shown.
  const nameAyah = evidence.find((x): x is Extract<Loaded, { kind: 'ayah' }> => x.kind === 'ayah' && x.id === e.ayah)
  const meaningOf = (x: Extract<Loaded, { kind: 'ayah' }>) =>
    lang === 'ar' ? null : x.p.meaning ? { text: x.p.meaning.text, lang: x.p.meaning.lang, ayah: x.id } : x.p.text_en ? { text: x.p.text_en, lang: 'en', ayah: x.id } : null
  const meanings = shownQuotes(data.meaning)
  // The hadith on the meaning (add-on 0072-add16 §4) first in «معنى الاسم»: the Prophet's own words on the name, then
  // the scholars'. Only the one the server named, with its grade and takhrij as sent.
  const sunnah = meaningHadithShown(meaningHadithRef(data.meaningHadith), data.sunnah)
  // Add-on 0072-add157 §1.2: the readings rewritten from the scholars' words, when the server has them for this card, as
  // the last parts of «معنى الاسم عند العلماء» (the three, each under its own label); they take the old reading's place.
  const quoted = data.quoted
  const qparts = quoted ? (['meaning', 'easy', 'deep'] as const).filter((k) => quoted[k]?.length).map((k) => ({ kind: 'qpart' as const, part: k, items: quoted[k] })) : []
  const meaningItems: ({ kind: 'hadith'; h: ToolHadith } | { kind: 'quote'; q: NameQuote } | { kind: 'qpart'; part: 'meaning' | 'easy' | 'deep'; items: QuotedItem[] })[] = trimmed
    ? sunnah?.translation?.text?.trim()
      ? [{ kind: 'hadith' as const, h: sunnah }]
      : []
    : [...(sunnah ? [{ kind: 'hadith' as const, h: sunnah }] : []), ...meanings.map((q) => ({ kind: 'quote' as const, q })), ...qparts]
  const salafAll = shownQuotes(data.salaf)
  const salaf = trimmed ? [] : salafAll
  const heartAny = heartOf(data)
  const heart = trimmed || (qparts.length && heartAny?.kind === 'readings') ? null : heartAny
  // What the trimmed card leaves on the name's page, in Arabic: then the link «الشرح بالعربية».
  const arabicElsewhere =
    trimmed && (meanings.length > 0 || qparts.length > 0 || salafAll.length > 0 || !!heartAny || !!data.khilaf || (!!tafsirAny && !tafsir) || parts.some((x) => !understood(x)))
  const has: Record<SectionKey, number> = { evidence: evidence.length, meaning: meaningItems.length, salaf: salaf.length, heart: heart ? 1 : 0, dua: duas.length, tafsir: tafsir ? 1 : 0 }
  const plan = cardPlan(has, mode)
  const n = (k: SectionKey) => shownCount(k, has[k], open, plan)

  // «أكمل القراءة»: the focus goes to the head of the first section it shows (or of the first shown one that grew).
  const article = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!open || !focusFirst) return
    const k = plan.present.find((x) => !plan.lead.includes(x)) ?? plan.lead.find((x) => has[x] > 1)
    article.current?.querySelector<HTMLElement>(`[data-sec="${k}"] .nc-h`)?.focus({ preventScroll: true })
    setFocusFirst(false)
  })

  const hijri = day ? hijriDisc(lang, riyadhNoon(day), 'Asia/Riyadh', offset)?.full ?? '' : ''
  // The line's parts apart, a small gold star between them: a middle dot beside Arabic digits reads as a zero («٠»).
  const place = numLabel(e, num)
  // «هو الله» over the shamsa with its line under it (add-on 0072-add169 §5); the line under the shamsa keeps «n من 99» and the date.
  const line = [day ? '' : c.other, place && fill(c.ofCount, { n: place, count: num(data.count) }), hijri].filter(Boolean)
  const outside = lang !== 'ar'
  const quoteNote = outside ? (
    <p className="nc-note" lang={lang}>
      {c.quoteInArabic}
    </p>
  ) : undefined
  const evLabel = (x: Loaded) => (x.kind === 'ayah' && x.id === e.meaningAyah && x.id !== e.ayah ? d.meaningAyah : undefined)
  const duaLabel = (x: Loaded) => x.label

  return (
    <article
      ref={article}
      className="nc nd-card"
      data-testid="name-day"
      data-mode={mode}
      data-n={e.n}
      data-open={open ? 'true' : 'false'}
      data-night={light === 'night' ? 'true' : undefined}
      data-light={light}
      aria-label={fmt(day ? c.cardLabel : d.cardLabel, { name: e.name })}
    >
      {/* the paper's light, held to the screen; by night the card's own ground is the sky (name-card.css) */}
      <PaperLight light={light} rtl={rtl} sticky />
      {light === 'night' && <PageStars seed={PAGE_STAR_SEED} whole=".nc-head" />}
      <header className="nc-head">
        <SkyStarsLayer />
        <HeadLight light={light} rtl={rtl} />
        <span className="nc-frame" aria-hidden="true" />
        {day && (
          <p className="nc-title" data-testid="name-title">
            <b>{c.today}</b>
            <span className="nc-sub">{c.sub}</span>
          </p>
        )}
        <ShamsaName name={e.name} />
        {/* Outside Arabic, under the name: its pronunciation and meaning in the reader's language (add-on 0072-add177 §3د). */}
        <NameGloss name={e.name} n={e.n} place="head" file={gloss.file} lang={gloss.lang} />
        <p className="nc-line" data-testid="name-line">
          {line.map((x, i) => (
            <Fragment key={i}>
              {i > 0 && (
                <span className="nc-sep">
                  <Star />
                  <span className="nc-sep-say">{lang === "ar" || lang === "ur" ? "، " : ", "}</span>
                </span>
              )}
              <span className="nc-line-part">{x}</span>
            </Fragment>
          ))}
        </p>
        {/* The listen button's place under the name (add-on 0072-add14, another branch). */}
        <div className="nc-listen" data-listen-slot="name" data-name={e.name}>
          <NameSlot name={e.name} ayahId={nameAyah?.id ?? null} ayahText={nameAyah?.p.text ?? null} />
        </div>
      </header>
      <div className="nc-body" id={moreId} data-testid="name-day-quoted">
        {n('evidence') > 0 && (
          <Section k="evidence" title={c.evidence}>
            {evidence.slice(0, n('evidence')).map((x, i) => (
              <div key={`${x.kind}${x.id}`}>
                <Quoted x={x} label={evLabel(x)} />
                {/* The listen button's place under the evidence (add-on 0072-add14, another branch). */}
                {i === 0 && (
                  <div className="nc-listen" data-listen-slot="evidence" data-id={x.kind === 'ayah' ? x.id : `hadith:${x.h.id}`}>
                    {/* One button for one recitation: in Arabic the evidence ayah is heard from the name's place when the
                        name is a word of it; here, another ayah, or outside Arabic with its meaning. */}
                    {x.kind === 'ayah' && !(lang === 'ar' && x === nameAyah && nameHeard(e.name, x.p.text)) && <EvidenceSlot id={x.id} meaning={meaningOf(x)} />}
                  </div>
                )}
              </div>
            ))}
          </Section>
        )}
        {n('meaning') > 0 && (
          <Section
            k="meaning"
            title={c.meaning}
            sub={
              <>
                {quoteNote}
                {data.pair && <PairLine pair={data.pair} home={home} />}
              </>
            }
          >
            {meaningItems.slice(0, n('meaning')).map((x, i) =>
              x.kind === 'hadith' ? (
                <div key={`h${x.h.id}`} className="nd-part nc-item nc-sunnah" data-part="meaning-hadith" data-id={x.h.id}>
                  <p className="nd-label nc-label">{c.meaningSunnah}</p>
                  <HadithBlock h={x.h} sep={eastern ? '✦' : '·'} />
                </div>
              ) : x.kind === 'qpart' ? (
                <QuotedPart key={`q${x.part}`} part={x.part} items={x.items} n={e.n} name={e.name} sharh={sharh} label={x.part === 'meaning' ? d.meaningLabel : x.part === 'easy' ? d.easyLabel : d.deepLabel} />
              ) : (
                <Quote key={i} q={x.q} />
              ),
            )}
            {/* A matter of more than one view on the name (add-on 0072-add157 §2), once the section shows all it has. */}
            {data.khilaf && !trimmed && n('meaning') === meaningItems.length && <NameKhilafBox khilaf={data.khilaf} shown={meanings.map((q) => q.text)} />}
            {/* Outside Arabic, the name's explanation from a book translated by people (add-on 0072-add177 §3د, tier 2), folded under its title (NameBooks.tsx). Only on the name's page: the home card keeps no «معنى الاسم» outside Arabic (`trimmed`). */}
            {outside && n('meaning') === meaningItems.length && <NameBooks n={e.n} open={false} />}
          </Section>
        )}
        {n('salaf') > 0 && (
          <Section k="salaf" title={c.salaf} sub={quoteNote}>
            {salaf.slice(0, n('salaf')).map((q, i) => (
              <Quote key={i} q={q} />
            ))}
          </Section>
        )}
        {n('heart') > 0 && heart && (
          <Section k="heart" title={c.heart}>
            <Readings rd={heart.kind === 'readings' ? heart.readings : undefined} heart={heart.kind === 'heart' ? heart.paragraphs : undefined} />
          </Section>
        )}
        {/* Three entries' only Quranic text is a dua the file lists (الحكم، المعطي، المنان): on the home it leads. */}
        {n('dua') > 0 && (
          <Section k="dua" title={c.dua}>
            {duas.slice(0, n('dua')).map((x) => (
              <Quoted key={`${x.kind}${x.id}`} x={x} label={duaLabel(x)} />
            ))}
          </Section>
        )}
        {n('tafsir') > 0 && tafsir && (
          <Section k="tafsir" title={c.tafsir}>
            <TafsirFolds part={tafsir} />
          </Section>
        )}
        {/* «اقرأ المزيد» (Talal 1 Dec 10:33, item 2(3)): the full paragraph from the Names books, with its source (NameMore.tsx). */}
        <NameMore n={e.n} name={e.name} />
        {arabicElsewhere && (
          <p className="nc-ar-link-wrap">
            <a className="nc-ar-link" href={namePath(e.n)} onClick={go(namePath(e.n), home)} data-testid="name-sharh-ar">
              <span>{c.sharhInArabic}</span>
              <IcChevron />
            </a>
          </p>
        )}
        {!open && plan.more && (
          <div className="nc-more-wrap">
            <button
              type="button"
              className="nc-more"
              aria-expanded={false}
              aria-controls={moreId}
              disabled={pending}
              aria-busy={pending || undefined}
              onClick={() => {
                setOpen(true)
                setFocusFirst(true)
              }}
              data-testid="name-more"
            >
              <span>{c.readMore}</span>
              <IcDown />
            </button>
          </div>
        )}
      </div>
      {open && <Footer entry={e} count={data.count} prev={data.prev} next={data.next} home={home} onCards={() => setCards(true)} />}
      <CardsSheet open={cards} onClose={() => setCards(false)} deck={deck} />
    </article>
  )
}
