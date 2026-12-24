import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties } from 'react'
import type { SuraAyah, SuraResponse } from '../../../shared/api'
import { useI18n } from '../i18n'
import { contentDir } from '../v2/lang/served'
import { getSura } from './api'
import { namedTranslator, quranEncUrl } from './meaning-credit'
import { fmt, numFmt } from './format'
import { Divider, Mkp, SuraHead } from '../components/Ornaments'
import { AyahEnd } from './AyahEnd'
import { loadPrefs, savePrefs, type ReadMode } from './prefs'
import { ReaderLink } from './QuranIndex'
import { ListenBar } from './Listen'
import { useRecitation, useRecitationHighlight } from './recitation'
import { MushafLinesNote } from '../v2/daily/MushafLinesNote'
import { isSajda } from '../v2/reading/meta'
import { SajdaBadge } from '../v2/reading/SajdaBadge'
import { ayahDigits, useReaderDisplay } from './reader-display'
import { IcTextSize, ReaderDisplaySheet } from '../v2/reading/ReaderDisplay'
import { DISPLAY } from '../v2/reading/display-strings'
import { ayahText, mushafFamily, mushafInfo, READER_MUSHAF, setMushaf, useMushafKey, useUthmaniSura, type UthmaniSura } from './uthmani'
import { qcfFamily, useQcfPages, type QcfPage } from './qcf'
import { linesOf } from './qcf-match'
import { QF_PAGES_CREDIT } from './qf-strings'
import { useLongPress, wordAtPoint } from './longpress'
import type { WordStart } from './AyahSheet'
import { AyahWords } from './AyahWords'
import { useSuraTajweed, useTajweedColors } from './tajweed'
import { WORD } from './word-strings'
import { getMushafPrefs, setEdition, useMushafPrefs } from './mushaf/editions'
import { knownReady } from './mushaf/pages'
import { indopak } from './mushaf/indopak'
import { mushafPagePath, navigate } from './route'
import { pageOf } from '../v2/reading/meta'
import { useTranslit } from './mushaf/translit'
import { MORE, MUSHAF } from './mushaf/strings'
import { AboutSheet, MasahifSheet, TajweedSheet } from './mushaf/MushafSheets'
import { IcMushaf, IcQiraat } from './mushaf/icons'
import { QIRAAT } from './qiraat-strings'
import { ayahPopup } from './ayah-popup'
import { countSepOf } from '../v2/daily/arabic-marks'

// «القراءات» (add-on 0072-add160 §ب2): its sheets and data load when the button is first pressed.
const QiraatSheets = lazy(() => import('./QiraatSheets'))

type Props = {
  sura: number
  selected?: number
  scrollTo?: number
  onOpen: (aya: number) => void
  onLoaded?: (s: SuraResponse) => void
  /** A long press on a word: its word sheet at once (add-on 0072-add66 §3). */
  onWordLong?: (aya: number, start: WordStart) => void
}

/** The ayah's marker, in the digits and at the size the reader chose (add-on 0072-add60 §5; reader-display.ts). With
 *  VoiceOver it is the ayah: «آية ٥ من سورة …، اضغط مرتين للتفسير» (add-on 0072-add66), and the ayah's words are not
 *  read by the machine voice (AyahEnd `hidden`). The adhkar's ayat use it too (add-on 0072-add76 §4, QuranBox). */
export function AyahNumber({ aya, sura }: { aya: number; sura?: string }) {
  const { t, lang } = useI18n()
  const d = useReaderDisplay()
  const label = sura ? fmt(WORD[lang].ayahLabel, { n: numFmt(lang)(aya), name: sura }) : fmt(t.ayahButton, { n: numFmt(lang)(aya) })
  return (
    <button type="button" className="ayah-num" aria-label={label} aria-haspopup={ayahPopup()}>
      <Mkp n={ayahDigits(aya, d.digits)} size={Math.round(28 * d.quran)} />
    </button>
  )
}

/** The page view in the King Fahd Complex's Uthmanic text (add-on 0072-add65 §1): each ayah's own words in place of the
 *  reading text, in the riwaya's own font; the rest of the page (the ayah's span, its tap, its marker) as it was. */
function uthmaniText(u: UthmaniSura | null | undefined, aya: number): string | null {
  const a = u?.ayat[aya - 1]
  return a && a.aya === aya ? ayahText(a) : null
}

/** A Madinah page in Quran Foundation's QCF V2 font (add-on 0072-add71 §2): its own lines, only this sura's words, each
 *  word a span of its ayah (its tap, its selection, its recitation light; the ayah's first word carries its id), its
 *  end the app's own marker. Drawn only for a page whose words matched the Complex's letter for letter (qcf.ts). */
type Press = Omit<ReturnType<typeof useLongPress>, 'swallow'> & { swallow: (e?: { detail: number }) => boolean }
function QcfLines({ sura, suraLabel, page, selected, onOpen, press }: { sura: number; suraLabel?: string; page: QcfPage; selected?: number; onOpen: (aya: number) => void; press: Press }) {
  // The tap and the long press as on the Complex's text (add66 §3): a word's long press opens its word sheet.
  const handlers = {
    onPointerDown: press.onPointerDown,
    onPointerMove: press.onPointerMove,
    onPointerUp: press.onPointerUp,
    onPointerCancel: press.onPointerCancel,
    onPointerLeave: press.onPointerLeave,
    onContextMenu: press.onContextMenu,
  }
  const tap = (aya: number) => (e: { detail: number }) => {
    if (press.swallow(e)) return
    onOpen(aya)
  }
  const rec = useRecitation()
  const reciting = (rec.status === 'playing' || rec.status === 'paused') && rec.sura === sura ? rec.aya : 0
  // The ayah's id on its first word (p = 1), wherever that is: a tail on the next page carries none.
  const starts = new Set(page.words.filter((w) => w.s === sura && w.t === 'word' && w.p === 1).map((w) => w.a))
  const seen = new Set<number>()
  return (
    <div className={`qcf-page${page.page <= 2 ? ' is-opening' : ''}`} style={{ fontFamily: `'${qcfFamily(page.page)}'` }} data-qcf-page={page.page}>
      {linesOf(page.words, sura).map((line) => (
        <div key={line.line} className="qcf-line" data-line={line.line}>
          {line.words.map((w) => {
            const first = starts.has(w.a) && !seen.has(w.a)
            if (first) seen.add(w.a)
            const cls = `ayah${selected === w.a ? ' is-selected' : ''}${reciting === w.a ? ' is-reciting' : ''}`
            return w.t === 'end' ? (
              <span key={`${w.a}-e`} className={`qcf-end ${cls}`} data-aya={w.a} id={first ? `a-${w.a}` : undefined} onClick={tap(w.a)}>
                <AyahNumber aya={w.a} sura={suraLabel} />
              </span>
            ) : (
              // the page font's glyphs, not read by the machine voice (CLAUDE.md §11): the ayah is its marker's label
              <span key={`${w.a}-${w.p}`} className={`qcf-word ${cls}`} data-aya={w.a} data-qcf-word={w.p - 1} id={first ? `a-${w.a}` : undefined} onClick={tap(w.a)} aria-hidden="true" {...handlers}>
                {w.c}
              </span>
            )
          })}
        </div>
      ))}
    </div>
  )
}

/** Split into runs of ayat that share a mushaf page. */
function byPage(ayat: SuraAyah[]) {
  const groups: { page: number; ayat: SuraAyah[] }[] = []
  for (const a of ayat) {
    const g = groups.at(-1)
    if (g && g.page === a.page) g.ayat.push(a)
    else groups.push({ page: a.page, ayat: [a] })
  }
  return groups
}

export function SuraView({ sura, selected, scrollTo, onOpen, onLoaded, onWordLong }: Props) {
  const { t, lang, content } = useI18n()
  const num = numFmt(lang)
  const [mode, setMode] = useState<ReadMode>(() => loadPrefs().mode ?? (lang === 'ar' ? 'mushaf' : 'ayah'))
  const [data, setData] = useState<{ key: string; s: SuraResponse | null } | 'error' | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [displayOpen, setDisplayOpen] = useState(false)
  // «المصاحف» from the text view too (Talal, 5 Nov 2026): the prints are downloads, so the sheet that downloads them
  // must open where the reader starts, before any print is on the device.
  const [masahif, setMasahif] = useState<null | 'list' | 'about' | 'tajweed'>(null)
  const [aboutKey, setAboutKey] = useState('hafs')
  // «القراءات»: null until first opened (its chunk is fetched then), then open or closed.
  const [qiraat, setQiraat] = useState<boolean | null>(null)
  const display = useReaderDisplay()
  // No English meaning in the Arabic interface (Talal, 6 October 19:00); the seven languages read their own.
  const withEn = mode === 'ayah' && lang !== 'ar'
  // The meanings in the content language (reply 0033 §أ1): the interface's, or another served one with English buttons.
  const key = `${sura}|${withEn}|${content}`
  const loadedRef = useRef(onLoaded)
  useEffect(() => {
    loadedRef.current = onLoaded
  })

  useEffect(() => {
    let alive = true
    getSura(sura, withEn, content).then(
      (s) => {
        if (!alive) return
        setData({ key: `${sura}|${withEn}|${content}`, s })
        if (s) loadedRef.current?.(s)
      },
      () => alive && setData('error'),
    )
    return () => {
      alive = false
    }
  }, [sura, withEn, content, attempt])

  const s = data && data !== 'error' && data.key === key ? data.s : null
  // The page view's text: the chosen mushaf of the Complex (Hafs by default); (أ) if its file is not here.
  const mushaf = useMushafKey()
  const uth = useUthmaniSura(sura, mushaf, mode === 'mushaf')
  // Another riwaya than Hafs: its own text and count, not tied to the reader's ayat, its tap or Hafs's recitation.
  const ownCount = mushaf !== READER_MUSHAF
  const otherRiwaya = mode === 'mushaf' && !!uth && ownCount
  // «التجويد الملوّن» (add66 §5): off by default; on, the page view in the Complex's Hafs text is coloured by its tajweed
  // (only ayat whose letters agree with QUL's; the others stay plain). Colour only: no line height or size changes.
  const colors = useTajweedColors()
  // Hafs in «صفحة» with the Complex's file here: the pages that Quran Foundation's QCF V2 fonts draw (add-on
  // 0072-add71 §2), only while the server has them on and each page matches; an empty map keeps every page as it was.
  // Not with «التجويد الملوّن» on: the QCF glyphs cannot carry the colours, so the coloured Complex text stays.
  // Only when «بخط صفحات طبعة ١٤٢٢هـ» is chosen in «المصاحف» (Talal, 5 Nov 2026: an additional choice; the Complex's
  // text in its font is the default).
  const qcfChosen = useMushafPrefs().qcfText
  const qcf = useQcfPages(s ? [...new Set(s.ayat.map((a) => a.page))] : [], sura, s?.ayat.length ?? 0, mode === 'mushaf' && !!uth && !ownCount && !!s && !colors && qcfChosen)
  // The ayat are on the page once the sura and, in «صفحة», the mushaf's file (and the QCF answer) have come (or failed).
  const shown = !!s && (mode !== 'mushaf' || (uth !== undefined && qcf !== undefined))
  const fontVar = { '--mushaf-font': `'${mushafFamily(mushaf)}'` } as CSSProperties
  useRecitationHighlight(sura, shown && !otherRiwaya)
  const uthHafs = mode === 'mushaf' && !!uth && !ownCount
  const tajweed = useSuraTajweed(sura, colors && uthHafs)
  // The long press (add66 §3): the word under the finger, of the text that is on the page.
  const long = useLongPress((el, x, y) => {
    const aya = Number((el as HTMLElement).dataset.aya)
    // A word of a QCF page (add-on 0072-add71): its place in the ayah, which matched the Complex's word there.
    const qw = (el as HTMLElement).dataset.qcfWord
    if (qw !== undefined && aya && onWordLong) {
      onWordLong(aya, { kind: 'complex', i: Number(qw) })
      return true
    }
    const w = aya ? wordAtPoint(x, y, el) : null
    if (w === null || !onWordLong) return false
    onWordLong(aya, { kind: uthHafs && uthmaniText(uth, aya) ? 'complex' : 'reading', i: w })
    return true
  })
  // The ayah's name for VoiceOver: «سورة البقرة» in Arabic, «Surah 2» elsewhere.
  const suraLabel = s ? (lang === 'ar' ? s.name : fmt(t.suraNum, { n: num(sura) })) : undefined

  useEffect(() => {
    if (!shown || !scrollTo) return
    const el = document.getElementById(`a-${scrollTo}`)
    el?.scrollIntoView({ block: 'center' })
  }, [shown, scrollTo])

  const chooseMode = (m: ReadMode) => {
    setMode(m)
    savePrefs({ mode: m })
    // «صفحة» with a print chosen that can be drawn here: the new reader's page (add-on 0072-add129), at this ayah.
    const ed = getMushafPrefs().edition
    if (m === 'mushaf' && ed !== 'text' && (ed === 'indopak' ? indopak().view().status === 'ready' : knownReady(ed))) navigate(mushafPagePath(pageOf(sura, selected ?? scrollTo ?? 1)))
  }
  // Transliteration under each ayah in «آية» (add-on 0072-add130 §1.2): Quran Foundation's line through our server,
  // shown as it comes, off by default.
  const [translit, setTranslit] = useState<boolean>(() => loadPrefs().translit === true)
  const tr = useTranslit(sura, mode === 'ayah' && translit)

  if (data === 'error')
    return (
      <div className="reader-state">
        <p className="card-body" role="alert">
          {t.errConnection}
        </p>
        <button type="button" className="btn" onClick={() => setAttempt((n) => n + 1)}>
          {t.retry}
        </button>
      </div>
    )
  if (data && data.key === key && !data.s)
    return (
      <div className="reader-state">
        <p className="card-body">{t.readerNotFound}</p>
        <ReaderLink to="/quran" className="text-link">
          {t.quranIndexTitle}
        </ReaderLink>
      </div>
    )

  const ayahProps = (a: SuraAyah) => ({
    id: `a-${a.aya}`,
    className: `ayah${selected === a.aya ? ' is-selected' : ''}`,
    'data-aya': a.aya,
    onClick: (e: { detail: number }) => {
      if (long.swallow(e)) return
      onOpen(a.aya)
    },
    onPointerDown: long.onPointerDown,
    onPointerMove: long.onPointerMove,
    onPointerUp: long.onPointerUp,
    onPointerCancel: long.onPointerCancel,
    onPointerLeave: long.onPointerLeave,
    onContextMenu: long.onContextMenu,
  })
  // A page-view ayah in the Complex's Hafs text, coloured when «التجويد الملوّن» is on and the ayah has its spans.
  const pageAyah = (a: SuraAyah) => {
    const u = uthHafs ? uth?.ayat[a.aya - 1] : undefined
    const spans = colors && u && u.aya === a.aya ? tajweed?.[String(a.aya)] : undefined
    if (u && spans)
      return (
        <AyahWords words={u.words} spans={spans} hizb={u.hizb}>
          <AyahNumber aya={a.aya} sura={suraLabel} />
        </AyahWords>
      )
    return (
      <AyahEnd text={uthmaniText(uth, a.aya) ?? a.text} hidden>
        <AyahNumber aya={a.aya} sura={suraLabel} />
      </AyahEnd>
    )
  }

  return (
    <article className="sura" aria-busy={!s}>
      <SuraHead>
        <h2 className="sura-title" lang="ar">
          {s?.name ?? ' '}
        </h2>
      </SuraHead>
      <p className="sura-meta small">
        {fmt(t.suraNum, { n: num(sura) })}
        {s && `${countSepOf(lang)}${fmt(t.ayatCount, { n: num(otherRiwaya && uth ? uth.ayat.length : s.ayat.length) })}`}
      </p>
      {/* The recitation is Hafs's: not over another riwaya's text (add-on 0072-add65; a question for Talal). */}
      {s && !otherRiwaya && <ListenBar sura={sura} ayat={s.ayat} name={s.name} onOpenAyah={onOpen} />}

      <div className="row reader-mode">
        <span className="row-label" id="read-mode">
          {t.modeLabel}
        </span>
        <div className="segmented" role="radiogroup" aria-labelledby="read-mode">
          {(
            [
              ['mushaf', t.modeMushaf],
              ['ayah', t.modeAyah],
            ] as const
          ).map(([v, label]) => (
            <button key={v} type="button" role="radio" aria-checked={mode === v} onClick={() => chooseMode(v)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      {/* «الخط والحجم» (add-on 0072-add60 §5): a sheet over the page, so a recitation goes on. */}
      <div className="row reader-display-row">
        <button type="button" className="rdd-open" aria-haspopup="dialog" onClick={() => setDisplayOpen(true)} data-testid="open-display">
          <IcTextSize size={20} />
          {DISPLAY[lang].open}
        </button>
        <button type="button" className="rdd-open" aria-haspopup="dialog" onClick={() => setMasahif('list')} data-testid="open-masahif">
          <IcMushaf size={20} />
          {MUSHAF[lang].masahif}
        </button>
        <button type="button" className="rdd-open" aria-haspopup="dialog" onClick={() => setQiraat(true)} data-testid="open-qiraat">
          <IcQiraat size={20} />
          {QIRAAT[lang].open}
        </button>
      </div>
      {qiraat !== null && (
        <Suspense fallback={null}>
          <QiraatSheets
            open={qiraat}
            onClose={() => setQiraat(false)}
            sura={sura}
            // the sura's Arabic name where the line reads «سورة …», else its number (the strings say «Surah {sura}»)
            suraName={s && (lang === 'ar' || lang === 'ur') ? s.name : num(sura)}
            onChoose={(k) => {
              // A riwaya is read in the Complex's text view, as «المصاحف» chooses it; Hafs as it was.
              setMushaf(k)
              setQiraat(false)
              if (k !== READER_MUSHAF) {
                setEdition('text')
                chooseMode('mushaf')
              }
            }}
          />
        </Suspense>
      )}
      <MasahifSheet
        open={masahif === 'list'}
        onClose={() => setMasahif(null)}
        onAbout={(k) => {
          setAboutKey(k)
          setMasahif('about')
        }}
        onTajweed={() => setMasahif('tajweed')}
        page={pageOf(sura, selected ?? scrollTo ?? 1)}
        onChosen={() => {
          setMasahif(null)
          chooseMode('mushaf')
        }}
      />
      <AboutSheet open={masahif === 'about'} onClose={() => setMasahif(null)} about={aboutKey} />
      <TajweedSheet open={masahif === 'tajweed'} onClose={() => setMasahif(null)} />
      {mode === 'ayah' && (
        <div className="row reader-translit-row">
          <label className="switch-row">
            <input type="checkbox" checked={translit} onChange={(e) => {
              setTranslit(e.target.checked)
              savePrefs({ translit: e.target.checked })
            }} data-testid="translit-toggle" />
            <span>{MORE[lang].translit}</span>
          </label>
          {translit && tr && <p className="small">{MORE[lang].translitSource}</p>}
        </div>
      )}
      <ReaderDisplaySheet open={displayOpen} onClose={() => setDisplayOpen(false)} sura={sura} aya={selected ?? scrollTo ?? 1} />
      <MushafLinesNote pageMode={mode === 'mushaf' && !qcf?.size} />

      {!s || !shown ? (
        // «صفحة» waits for the Complex's text (a local file), so the page never shows one text and then another.
        <p className="small" role="status">
          {t.readerLoading}
        </p>
      ) : (
        <>
          {mode === 'mushaf' && uth ? (
            uth.basmala && (
              <p className="basmala basmala-uthmani" lang="ar" dir="rtl" style={fontVar}>
                {uth.basmala}
              </p>
            )
          ) : (
            s.basmala && (
              <p className="basmala" lang="ar" dir="rtl">
                {s.basmala}
              </p>
            )
          )}
          {mode === 'mushaf' && uth && (
            // The source of the page's text, small (add-on 0072-add65 §2: each mushaf by its name, edition and riwaya).
            <p className="small mushaf-source" data-testid="mushaf-source">
              {fmt(DISPLAY[lang].mushafSource, {
                riwaya: lang === 'ar' || lang === 'ur' ? mushafInfo(mushaf).riwaya.ar : mushafInfo(mushaf).riwaya.latn,
                edition: fmt(DISPLAY[lang].mushafEdition, { v: lang === 'ar' || lang === 'ur' ? mushafInfo(mushaf).edition.ar.replace(/.*الإصدار /, '') : mushafInfo(mushaf).version }),
              })}
              {ownCount && ` ${DISPLAY[lang].mushafOwnCount}`}
            </p>
          )}
          {mode === 'mushaf' && uth && !!qcf?.size && (
            // The page fonts' credit, visible where they are drawn (add-on 0072-add71 §2; the Developer Terms §3.1).
            <p className="small mushaf-source" data-testid="qcf-credit">
              {QF_PAGES_CREDIT[lang]}{' '}
              <a className="text-link" href="https://quran.foundation" target="_blank" rel="noopener noreferrer" lang="en" dir="ltr">
                Quran Foundation
              </a>
            </p>
          )}

          {otherRiwaya && uth ? (
            // Another riwaya (Warsh, Qalun, al-Bazzi, Qunbul, al-Duri, Shu‘ba): its ayat by its own numbers, as one
            // text with no page division (the Madinah pages are Hafs's), and not tied to the reader's ayat.
            <div className="mushaf mushaf-uthmani" lang="ar" dir="rtl" style={fontVar} data-mushaf={mushaf}>
              <p className="mushaf-text">
                {uth.ayat.map((a) => (
                  <span key={a.aya} className="ayah-own">
                    {/* the words not read by the machine voice (CLAUDE.md §11); the marker says the ayah and its sura
                        (add-on 0072-add150 §3), with nothing to open */}
                    <AyahEnd text={ayahText(a)} hidden>
                      <span role="img" aria-label={fmt(WORD[lang].ayahName, { n: num(a.aya), name: suraLabel ?? '' })} data-testid="ayah-own-num">
                        <Mkp n={ayahDigits(a.aya, display.digits)} size={Math.round(28 * display.quran)} />
                      </span>
                    </AyahEnd>{' '}
                  </span>
                ))}
              </p>
            </div>
          ) : mode === 'mushaf' ? (
            <div className={`mushaf${uth ? ' mushaf-uthmani' : ''}`} lang="ar" dir="rtl" style={uth ? fontVar : undefined} data-mushaf={uth ? mushaf : undefined}>
              {byPage(s.ayat).map((g) => (
                <section key={g.page} aria-label={fmt(t.pageMark, { n: num(g.page) })}>
                  {qcf?.get(g.page) ? (
                    <QcfLines sura={sura} suraLabel={suraLabel} page={qcf.get(g.page)!} selected={selected} onOpen={onOpen} press={long} />
                  ) : (
                  <p className="mushaf-text">
                    {g.ayat.map((a) => (
                      <span key={a.aya} {...ayahProps(a)}>
                        {pageAyah(a)}{' '}
                      </span>
                    ))}
                  </p>
                  )}
                  {/* Under a page whose text carries ۩: the place, with no ruling (reply 0032 C-8). */}
                  {g.ayat
                    .filter((a) => isSajda(sura, a.aya))
                    .map((a) => (
                      <SajdaBadge key={`sj${a.aya}`} aya={num(a.aya)} />
                    ))}
                  {/* The page number closes its page, as at the foot of a Mushaf page (from the data). */}
                  <div className="page-mark" aria-hidden="true">
                    <Divider label={fmt(t.pageMark, { n: num(g.page) })} />
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <>
              <p className="section-label ayah-list-label">
                {t.englishMeaning}
                <span className="badge" lang="en" dir="ltr">
                  Sahih International
                </span>
              </p>
              {s.meaning_translator && (
                <p className="small meaning-credit">
                  {t.meaningMine} · <bdi>{namedTranslator({ lang: s.meaning_lang ?? '', translator: s.meaning_translator, source_key: s.meaning_key }) ?? t.meaningArchive}</bdi>
                  {s.meaning_key && (
                    <>
                      {' · '}
                      <a className="text-link" href={quranEncUrl(s.meaning_key, lang)} target="_blank" rel="noopener noreferrer">
                        {fmt(t.quranEncEdition, { v: s.meaning_version ?? '' })}
                      </a>
                    </>
                  )}
                </p>
              )}
              <ol className="ayah-list">
                {byPage(s.ayat).map((g) => [
                  ...g.ayat.map((a) => (
                    <li key={a.aya} className="ayah-item">
                      <p className="ayah-line" lang="ar" dir="rtl">
                        <span {...ayahProps(a)}>
                          <AyahEnd text={a.text} hidden>
                            <AyahNumber aya={a.aya} sura={suraLabel} />
                          </AyahEnd>
                        </span>
                      </p>
                      {translit && tr?.[a.aya] && (
                        <p className="translit" lang="en-Latn" dir="ltr" data-testid="translit">
                          {tr[a.aya]}
                        </p>
                      )}
                      {isSajda(sura, a.aya) && <SajdaBadge />}
                      {a.meaning ? (
                        <p className="translation" lang={s.meaning_lang ?? content} dir={contentDir(s.meaning_lang ?? content)}>
                          {a.meaning}
                        </p>
                      ) : (
                        a.text_en && (
                          <p className="translation" lang="en" dir="ltr">
                            {a.text_en}
                          </p>
                        )
                      )}
                    </li>
                  )),
                  <li key={`p${g.page}`} className="page-mark" aria-hidden="true">
                    <Divider label={fmt(t.pageMark, { n: num(g.page) })} />
                  </li>,
                ])}
              </ol>
            </>
          )}
        </>
      )}
    </article>
  )
}
