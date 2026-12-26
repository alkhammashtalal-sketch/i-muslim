import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import type { PassageResponse, Quote, TafsirText } from '../../../shared/api'
import { Sheet } from '../components/Sheet'
import { Mkp } from '../components/Ornaments'
import { AyahEnd } from './AyahEnd'
import { useI18n } from '../i18n'
import { countSepOf } from '../i18n/digits'
import { isOffline, OFFLINE_LINE } from '../offline-line/strings'
import { ExplainBox } from '../trust/ExplainBox'
import { AnyText, SacredLine } from '../anylang/AnyText'
import { nativeName } from '../v2/lang/served'
import { ReviewedBox } from '../trust/ReviewedBox'
import { TafsirPending } from '../v2/pending/TafsirPending'
import { InstantResult } from '../v2/pending/InstantResult'
import { ayahRef } from '../v2/pending/pending-model'
import { getAyah, getKatheer, getKatheerEn, type QfTafsir } from './api'
import { arabicBlockLang, arabicDigits, ayahOf, displayRef, fmt, numFmt, suraAya } from './format'
import { quranPath } from './route'
import { webOrigin } from '../api/base'
import { MeaningBlock } from './Meaning'
import { IcBookmark, IcImage, IcNote, IcRepeat } from '../v2/reading/icons'
import { firstWords, isSajda, SURA_TYPE } from '../v2/reading/meta'
import { ListenSection } from '../v2/reading/ListenSection'
import { AsbabSection } from '../v2/reading/Asbab'
import { NoteSheet } from '../v2/reading/NoteSheet'
import { RepeatSheet } from '../v2/reading/RepeatSheet'
import { ShareSheet } from '../v2/reading/ShareSheet'
import { CardsSheet } from '../v2/cards/LazyCardsSheet'
import { MakeCardsButton } from '../v2/cards/MakeCardsButton'
import { ayahDeck } from '../v2/cards/decks'
import { SajdaBadge } from '../v2/reading/SajdaBadge'
import { isBookmarked, toggleBookmark, useReading } from '../v2/reading/store'
import { useAyahReciting } from './recitation'
import { ayahDigits, useReaderDisplay } from './reader-display'
import { Chips, SourceLine, useReadingStrings, useToast } from '../v2/reading/ui'
import { meaningSource, type ReportLoc } from '../v2/sources/place'
import { shareLink } from '../native/share'
import { saadiOffline } from '../native/offline-data'
import { ListenText } from '../listen/Listen'
import { LISTEN } from '../listen/strings'
import { AyahWords } from './AyahWords'
import { WordSheet } from './WordSheet'
import { usePageTurn } from '../paging/usePageTurn'
import { alignWords } from './align'
import { useSuraTajweed, useTajweedColors } from './tajweed'
import { useWordMeanings } from './word-meanings'
import { addMushafFont, mushafFamily, READER_MUSHAF, useUthmaniSura, uthmaniAyah, type UthmaniAyah } from './uthmani'
import { QcfAyah, SuraFrameHead, UNDER_HEAD, useQcfFace } from './mushaf-ayah/MushafAyah'
import { complexText } from './mushaf-ayah/glyphs'
import { HOME } from '../v2/home/strings'
import { loadPrefs, savePrefs } from './prefs'
import { WORD } from './word-strings'
import { WORD_AUDIO } from './word-audio'

/** A word to open on the ayah sheet's word sheet at once (a long press in the reading, add66 §3): a token of the
 *  reading text (أ), or a word of the Complex's text (the page view in its Uthmanic script). */
export type WordStart = { kind: 'reading' | 'complex'; i: number }

type Props = {
  open: boolean
  sura: number
  aya: number
  suraName: string
  suraAyat: number
  onClose: () => void
  onNav: (aya: number) => void
  onAsk: (draft: string) => void
  onReport: (q: Quote) => void
  /** A long press in the reading opens this word's sheet over the ayah sheet (add66 §3); then `onWordStartUsed`. */
  wordStart?: WordStart | null
  onWordStartUsed?: () => void
}

// Ibn Kathir (reply 0071 §5) is asked for when chosen, or with «all»: its entries are long.
type TafsirChoice = 'muyassar' | 'saadi' | 'katheer' | 'katheer-en' | 'all'

function Paragraphs({ items }: { items: string[] }) {
  return (
    <>
      {items.map((p, i) => (
        <p key={i}>{p}</p>
      ))}
    </>
  )
}

/** One tafsir's text, folded to three lines when `fold` (the «all» view after the first, V2 §6). */
function TafsirBody({ tafsir, fold, id }: { tafsir: TafsirText; fold?: boolean; id: string }) {
  const { t } = useI18n()
  const [open, setOpen] = useState(!fold)
  if (tafsir.empty) return <p className="rd-tafsir-text">{t.saadiEmpty}</p>
  return (
    <>
      <div className={`rd-tafsir-text${open ? '' : ' is-collapsed'}`} lang="ar" dir="rtl" id={id}>
        <Paragraphs items={tafsir.paragraphs ?? [tafsir.text]} />
      </div>
      {fold && (
        <button type="button" className="rd-more" aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)}>
          {open ? t.readLess : t.readMore}
        </button>
      )}
    </>
  )
}

/** Ibn Kathir abridged in English (add-on 0071-add14), as Quran Foundation gives it: its headings and paragraphs in
 *  order, folded after the first ones like the Arabic Ibn Kathir, each paragraph's direction its own (it quotes ayat in
 *  Arabic). */
function QfTafsirBody({ tafsir, id }: { tafsir: QfTafsir; id: string }) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  return (
    <>
      <div className={`rd-tafsir-text rd-qf${open ? '' : ' is-collapsed'}`} lang="en" dir="ltr" id={id}>
        {tafsir.blocks.map((b, i) =>
          b.type === 'h' ? (
            <h5 key={i} dir="auto" lang={arabicBlockLang(b.text)} className="rd-qf-h">
              {b.text}
            </h5>
          ) : (
            <p key={i} dir="auto" lang={arabicBlockLang(b.text)}>
              {b.text}
            </p>
          ),
        )}
      </div>
      <button type="button" className="rd-more" aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)}>
        {open ? t.readLess : t.readMore}
      </button>
    </>
  )
}

/** The ayah's panel in the Mushaf (reply 0032: board AyahActions for the actions, AyahAfter for the parts, c16/c17):
 *  the actions (bookmark, note, repeat, image), the ayah in its gold frame with its reference (sura · number ·
 *  Makki/Madani · page) and source line, «listen to the ayah», then the tafsir with [al-Muyassar] [al-Saʿdi] [all]
 *  (no «most fitting» star: there is no question here). No English part in the Arabic interface; elsewhere the
 *  meaning in the reader's language right under the ayah. */
export function AyahSheet({ open, sura, aya, suraName, suraAyat, onClose, onNav, onAsk, onReport, wordStart, onWordStartUsed }: Props) {
  // The meaning in the content language (reply 0033 §أ1): the interface's, or another served one with English buttons.
  const { t, lang, content } = useI18n()
  const r = useReadingStrings()
  const num = numFmt(lang)
  const [state, setState] = useState<{ id: string; p: PassageResponse | null } | 'error' | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [copied, setCopied] = useState<'copy' | 'share' | null>(null)
  const [choice, setChoice] = useState<TafsirChoice>('muyassar')
  const [katheer, setKatheer] = useState<{ id: string; t: TafsirText | null } | { id: string; t: 'loading' | 'error' } | null>(null)
  // Ibn Kathir in English (add-on 0071-add14): asked in the English interface only; offered once it has come (none
  // where the server has no Quran Foundation keys).
  const [katheerEn, setKatheerEn] = useState<{ id: string; t: QfTafsir | null | 'error' } | null>(null)
  const [sub, setSub] = useState<'note' | 'repeat' | 'share' | 'cards' | null>(null)
  const [toast, say] = useToast()
  useReading() // re-render when a bookmark changes
  const display = useReaderDisplay() // the marker's digits and size (add-on 0072-add60 §5)
  const bodyRef = useRef<HTMLDivElement>(null)
  const id = `quran:${sura}:${aya}`
  // The two levels (add-on 0072-add66): the ayah's words, each its own element, open the word sheet over this one. The
  // word sheet shows the King Fahd Complex's Uthmanic word (uthmani.ts), so the words open it once that is here.
  const ws = WORD[lang]
  const colors = useTajweedColors()
  const [uth, setUth] = useState<{ id: string; a: UthmaniAyah | null } | null>(null)
  const [word, setWord] = useState<number | null>(null)
  const [hint] = useState(() => !loadPrefs().wordHintSeen)
  const tajweed = useSuraTajweed(sura, open)
  useEffect(() => {
    if (!open) return
    let alive = true
    addMushafFont(READER_MUSHAF)
    uthmaniAyah(sura, aya, READER_MUSHAF).then(
      (a) => alive && setUth({ id, a: a && a.aya === aya ? a : null }),
      () => alive && setUth({ id, a: null }),
    )
    return () => {
      alive = false
    }
  }, [open, sura, aya, id])
  useEffect(() => setWord(null), [id])
  const complex = uth?.id === id ? uth.a : null
  // The panel's head as its page of the Madinah mushaf (add-on 0072-add167): the sura's frame, and the ayah in its page's
  // font where the reader has it (a print on this device, or the 1422 glyphs chosen); otherwise the ayah as the reader's
  // own display draws it, as before.
  const usura = useUthmaniSura(sura, READER_MUSHAF, open)
  const qcf = useQcfFace(sura, aya, open && !!complex)
  const meanings = useWordMeanings(sura, aya, content, complex?.words.length ?? null, open)

  // Ibn Kathir when chosen (or with «all»), once per ayah.
  useEffect(() => {
    if (!open || lang !== 'en' || katheerEn?.id === id) return
    let alive = true
    getKatheerEn(sura, aya).then(
      (t) => alive && setKatheerEn({ id, t }),
      () => alive && setKatheerEn({ id, t: 'error' }),
    )
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, lang, id])

  useEffect(() => {
    if (!open || (choice !== 'katheer' && choice !== 'all') || katheer?.id === id) return
    let alive = true
    setKatheer({ id, t: 'loading' })
    getKatheer(sura, aya).then(
      (t) => alive && setKatheer({ id, t }),
      () => alive && setKatheer({ id, t: 'error' }),
    )
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, choice, id])

  useEffect(() => {
    if (!open) return
    let alive = true
    getAyah(sura, aya, content).then(
      (p) => alive && setState({ id: `${id}|${content}`, p }),
      () => alive && setState('error'),
    )
    bodyRef.current?.closest('.sheet-body')?.scrollTo({ top: 0 })
    return () => {
      alive = false
    }
  }, [open, sura, aya, id, content, attempt])

  const loaded = !!state && state !== 'error' && state.id === `${id}|${content}`
  const p = loaded ? state.p : null
  const title = lang === 'ar' ? fmt(t.ayahSheetTitle, { name: suraName, a: arabicDigits(aya) }) : fmt(t.ayahSheetTitle, { s: num(sura), a: num(aya) })
  const hasPrev = aya > 1
  const hasNext = aya < suraAyat
  const rtl = document.documentElement.dir === 'rtl'
  // The finger turns the ayah, as «الآية السابقة / التالية» (add54): it follows the finger and the next ayah comes in
  // from the side once it has come (Talal 26 Nov 23:03, paging/usePageTurn.ts). RTL: the next ayah lies to the left, so
  // the finger to the right brings it in.
  usePageTurn(bodyRef, {
    page: loaded ? id : null,
    can: (k) => (k > 0 ? hasNext : hasPrev),
    turn: (k) => onNav(k > 0 ? aya + 1 : Math.min(aya - 1, suraAyat)),
    nextSide: () => (document.documentElement.dir === 'rtl' ? 1 : -1),
    on: open,
  })
  const marked = isBookmarked(sura, aya)
  const reciting = useAyahReciting(id)

  const flash = (what: 'copy' | 'share') => {
    setCopied(what)
    setTimeout(() => setCopied(null), 1800)
  }
  const copy = async () => {
    if (!p) return
    try {
      await navigator.clipboard.writeText(`﴿${p.text}﴾ [${displayRef(p.ref, lang)}]`)
      flash('copy')
    } catch {
      // clipboard blocked
    }
  }
  const share = async () => {
    if (!p) return
    const url = `${webOrigin()}${quranPath(sura, aya)}`
    const text = `﴿${p.text}﴾ [${displayRef(p.ref, lang)}]`
    // The app shares the ayah with its reference and the App Store link instead of our page's (reply 0037 §3.3).
    if ((await shareLink({ title: displayRef(p.ref, lang), text, url }, { text, lang })) === 'shared') return
    try {
      await navigator.clipboard.writeText(url)
      flash('share')
    } catch {
      // clipboard blocked
    }
  }

  const readingTokens = useMemo(() => (p ? p.text.trimEnd().split(/ +/) : []), [p])
  const wordMap = useMemo(() => (complex && readingTokens.length ? alignWords(readingTokens, complex.words) : null), [complex, readingTokens])
  const spans = tajweed === undefined ? undefined : (tajweed?.[String(aya)] ?? null)
  const uthmaniOn = colors && !!complex
  // The faint line «المس أي كلمة لمعناها ونطقها», the first time the words can be touched (add66 §1).
  const showHint = hint && !!complex && !!p
  useEffect(() => {
    if (showHint) savePrefs({ wordHintSeen: true })
  }, [showHint])
  // A long press in the reading: its word's sheet at once, when the Complex's ayah is here.
  useEffect(() => {
    if (!wordStart || !complex || !p) return
    // the reading's index counts words only («۞» standing first is not one, longpress.ts); its tokens count it
    const w = wordStart.kind === 'complex' ? wordStart.i : (wordMap?.[wordStart.i + (readingTokens[0] === '۞' ? 1 : 0)] ?? null)
    if (w !== null && w >= 0 && w < complex.words.length) setWord(w)
    onWordStartUsed?.()
  }, [wordStart, complex, p, wordMap, readingTokens, onWordStartUsed])
  // No Complex ayah here (its file did not come): the long press is spent, never carried to a later tap.
  useEffect(() => {
    if (wordStart && uth?.id === id && uth.a === null) onWordStartUsed?.()
  }, [wordStart, uth, id, onWordStartUsed])
  const fontVar = { '--mushaf-font': `'${mushafFamily(READER_MUSHAF)}'` } as CSSProperties
  const muyassar = p?.tafsir?.find((x) => x.key === 'muyassar')
  const saadi = p?.tafsir?.find((x) => x.key === 'saadi')
  const k = katheer?.id === id ? katheer.t : null
  const katheerText = k && k !== 'loading' && k !== 'error' ? k : null
  // Known to be missing on this server (none for the ayah): its chip goes, as al-Saʿdi's does when it is empty.
  const katheerNone = katheer?.id === id && katheer.t === null
  const tafsirs = [muyassar, saadi, katheerText].filter((x): x is TafsirText => !!x)
  // The set of cards, made once per opening (the builder keeps the person's choices while it is open).
  const cardsDeck = useMemo(() => (sub === 'cards' && p ? ayahDeck(p, lang, { katheer: katheerText }) : null), [sub, p, lang, katheerText])
  // The app's own copy, without a connection, has no al-Saʿdi: one small line says it comes with the connection
  // (reply 0037 §3.5). The Worker always sends an al-Saʿdi entry, so online nothing changes.
  const saadiLater = saadiOffline(p)
  const en = katheerEn?.id === id && katheerEn.t && katheerEn.t !== 'error' ? katheerEn.t : null
  const shownChoice: TafsirChoice = (choice === 'saadi' && !saadi) || (choice === 'katheer' && katheerNone) || (choice === 'katheer-en' && !en) ? 'muyassar' : choice
  const page = p?.ayah?.page
  const type = SURA_TYPE[sura]
  const refLine = [
    suraAya(lang === 'ar' ? suraName : fmt(t.suraNum, { n: num(sura) }), lang === 'ar' ? arabicDigits(aya) : num(aya), lang),
    type ? r[type] : null,
    page ? fmt(r.page, { n: lang === 'ar' ? arabicDigits(page) : num(page) }) : null,
  ]
    .filter(Boolean)
    .join(countSepOf(lang))

  const meaning = p?.meaning ? (
    <MeaningBlock meaning={p.meaning} textEn={p.text_en} />
  ) : (
    p?.text_en && (
      <section className="section" aria-labelledby="en-h">
        <h3 className="section-label" id="en-h">
          {t.englishMeaning}
          <span className="badge" lang="en" dir="ltr">
            Sahih International
          </span>
        </h3>
        <p className="translation" lang="en" dir="ltr">
          {p.text_en}
        </p>
        {p.ayah?.urlEn && (
          <a className="text-link" href={p.ayah.urlEn} target="_blank" rel="noopener noreferrer">
            {t.originalSource}
          </a>
        )}
      </section>
    )
  )

  // The ayah's place, for «أبلغ عن خطأ» in its «عن المصدر» sheets (reply 0033 §أ3).
  // A meaning from QuranEnc is reported with its source and version, not KSU's.
  const byKind = lang !== 'ar' ? meaningSource(p?.meaning) : undefined
  const loc: ReportLoc = {
    type: 'ayah',
    id: `${sura}:${aya}`,
    lang,
    source: 'ksu',
    label: `${lang === 'ar' ? suraName : fmt(t.suraNum, { n: num(sura) })} ${lang === 'ar' ? arabicDigits(aya) : num(aya)}`,
    ...(byKind ? { byKind } : {}),
  }
  // The listen buttons (add-on 0072-add14): outside Arabic, under the meaning in the reader's language; under each
  // tafsir shown, the device's voice in the tafsir's own language (listen/guard.ts). The recitation is ListenSection's.
  const shownMeaning = lang !== 'ar' && p ? (p.meaning ? { text: p.meaning.text, lang: p.meaning.lang, ayah: p.text } : p.text_en ? { text: p.text_en, lang: 'en', ayah: p.text } : null) : null
  const listenTafsir = (x: TafsirText) =>
    p && !x.empty ? <ListenText text={(x.paragraphs ?? [x.text]).join('\n')} lang="ar" role="tafsir" guard={{ ayat: [p.text], muyassarOf: x.key === 'muyassar' ? id : undefined }} className="rd-listen-text" /> : null
  const sourceOf = (x: TafsirText) =>
    x.key === 'saadi' ? (
      <SourceLine k="saadi" name={r.srcSaadi} via={r.srcKsu} url={x.url} loc={loc} />
    ) : x.key === 'katheer' ? (
      <SourceLine k="katheer" name={r.srcKatheer} via={r.srcKsu} url={x.url} loc={loc} />
    ) : (
      <SourceLine k="muyassar" name={r.srcMuyassar} via={r.srcKsu} url={x.url} loc={loc} />
    )

  return (
    <>
      <Sheet open={open} onClose={onClose} title={title}>
        <div className="pg-view">
          <div ref={bodyRef} className="ayah-sheet rd-panel pg-turn" data-testid="ayah-page" data-ayah-page={loaded ? id : undefined}>
            {state === 'error' ? (
              <div className="reader-state">
                <p className="card-body" role="alert">
                  {t.errConnection}
                </p>
                <button type="button" className="btn" onClick={() => setAttempt((n) => n + 1)}>
                  {t.retry}
                </button>
              </div>
            ) : !loaded ? (
              <p className="small" role="status">
                {t.readerLoading}
              </p>
            ) : !p ? (
              <p className="card-body" role="status">
                {t.readerNotFound}
              </p>
            ) : (
              <>
                <section className="rd-section" aria-labelledby="ayp-ayah-h">
                  <h3 className="rd-section-title" id="ayp-ayah-h">
                    {r.ayahHeading}
                  </h3>
                  <div className={`rd-ayah-box${reciting ? ' is-reciting' : ''}${import.meta.env.VITE_THEME_INK === 'on' && uthmaniOn ? ' is-coloured' : ''}`}>
                    <SuraFrameHead
                      sura={sura}
                      label={lang === 'ar' ? `سورة ${suraName.replace(/^سورة /, '')}` : fmt(t.suraNum, { n: num(sura) })}
                      title={usura?.title ?? null}
                      order={fmt(HOME[lang].suraOrder, { n: num(sura) })}
                      count={fmt(t.ayatCount, { n: num(suraAyat) })}
                    />
                    {qcf && complex ? (
                      <QcfAyah
                        face={qcf}
                        text={complexText(complex)}
                        aya={aya}
                        id={p.id}
                        className="sacred sacred-reader ayah-qcf"
                        testId="ayah-words"
                        onWord={setWord}
                        wordLabel={(w) => fmt(ws.wordLabel, { n: num(w + 1), m: num(complex.words.length) })}
                      />
                    ) : uthmaniOn && complex ? (
                      <p className="sacred sacred-reader ayah-uthmani" lang="ar" dir="rtl" data-ayah={p.id} style={fontVar} data-testid="ayah-words">
                        <AyahWords words={complex.words} spans={spans} hizb={complex.hizb} onWord={setWord}>
                          <Mkp n={ayahDigits(ayahOf(p.id), display.digits)} size={Math.round(28 * display.quran)} />
                        </AyahWords>
                      </p>
                    ) : complex && wordMap ? (
                      <p className="sacred sacred-reader" lang="ar" dir="rtl" data-ayah={p.id} style={UNDER_HEAD} data-testid="ayah-words">
                        <AyahWords text={p.text} map={wordMap} total={complex.words.length} onWord={setWord}>
                          <Mkp n={ayahDigits(ayahOf(p.id), display.digits)} size={Math.round(28 * display.quran)} />
                        </AyahWords>
                      </p>
                    ) : (
                      <p className="sacred sacred-reader" lang="ar" dir="rtl" data-ayah={p.id} style={UNDER_HEAD}>
                        <AyahEnd text={p.text}>
                          <Mkp n={ayahDigits(ayahOf(p.id), display.digits)} size={Math.round(28 * display.quran)} />
                        </AyahEnd>
                      </p>
                    )}
                    <div className="rd-ayah-ref">{refLine}</div>
                    {uthmaniOn && spans === null && <p className="small word-note">{ws.noColors}</p>}
                    {showHint && (
                      <p className="small word-hint" data-testid="word-hint">
                        {WORD_AUDIO ? ws.hint : ws.hintNoAudio}
                      </p>
                    )}
                    {isSajda(sura, aya) && <SajdaBadge />}
                    {/* «مطابق للمصدر» is (أ)'s text matched against D1 (rule 6): not over the Complex's text. */}
                    {p.verified && !uthmaniOn && !qcf && (
                      <div className="quote-meta">
                        <span className="badge badge-verified">✓ {t.badgeVerified}</span>
                      </div>
                    )}
                  </div>
                  {uthmaniOn || (qcf && complex) ? (
                    // The ayah drawn here is the Complex's Uthmanic text (add66 §1), or its page's glyphs matched to it
                    // letter for letter (add167), so its source is the Complex's.
                    <p className="small word-source" data-testid="ayah-uthmani-source">
                      {ws.source}
                    </p>
                  ) : (
                    <SourceLine k="mushaf" name={r.srcMushaf} via={r.srcKsu} url={p.url} loc={loc} />
                  )}
                  {lang !== 'ar' && meaning}
                  {/* Under the meaning, its device voice (add-on 0072-add14 §4). The ayah's own listen control on this
                      sheet stays «استمع للآية» below (ListenSection: the reciter, his riwaya and the one credit line), so
                      the sheet has one recitation control and one credit, not two. */}
                  {shownMeaning && <ListenText text={shownMeaning.text} lang={shownMeaning.lang} role="meaning" guard={{ ayat: [shownMeaning.ayah] }} label={LISTEN[lang].listenMeaning} className="rd-meaning-listen" />}
                </section>

                <div className="rd-acts" role="group" aria-label={r.moreActions}>
                  <button
                    type="button"
                    className="rd-act"
                    aria-pressed={marked}
                    onClick={() => say(toggleBookmark(sura, aya, firstWords(p.text)) ? r.bookmarkAdded : r.bookmarkRemoved)}
                  >
                    <span>
                      <IcBookmark filled={marked} />
                    </span>
                    {r.actBookmark}
                  </button>
                  <button type="button" className="rd-act" aria-haspopup="dialog" onClick={() => setSub('note')}>
                    <span>
                      <IcNote />
                    </span>
                    {r.actNote}
                  </button>
                  <button type="button" className="rd-act" aria-haspopup="dialog" onClick={() => setSub('repeat')}>
                    <span>
                      <IcRepeat />
                    </span>
                    {r.actRepeat}
                  </button>
                  <button type="button" className="rd-act" aria-haspopup="dialog" onClick={() => setSub('share')}>
                    <span>
                      <IcImage />
                    </span>
                    {r.actImage}
                  </button>
                </div>

                <ListenSection sura={sura} aya={aya} />

                {(tafsirs.length > 0 || saadiLater) && (
                  <section className="rd-section tafsir" aria-labelledby="ayp-taf-h">
                    <h3 className="rd-section-title" id="ayp-taf-h">
                      {r.tafsirHeading}
                    </h3>
                    {lang !== 'ar' && t.tafsirInArabic && <p className="small">{t.tafsirInArabic}</p>}
                    {saadiLater && (
                      <p className="small saadi-later" role="note">
                        {t.saadiOnline}
                      </p>
                    )}
                    {(tafsirs.length > 1 || en) && (
                      <Chips<TafsirChoice>
                        label={r.tafsirGroup}
                        value={shownChoice}
                        onChange={setChoice}
                        options={[
                          { value: 'muyassar', label: r.muyassar },
                          { value: 'saadi', label: r.saadi },
                          ...(katheerNone ? [] : [{ value: 'katheer' as const, label: r.katheer }]),
                          ...(en ? [{ value: 'katheer-en' as const, label: r.katheerEn }] : []),
                          { value: 'all', label: r.all },
                        ]}
                      />
                    )}
                    {shownChoice === 'all' ? (
                      <ol className="rd-all" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                        {tafsirs.map((x, i) => (
                          <li key={x.key} className="rd-all-item">
                            <h4 className="rd-section-title" style={{ marginTop: 10 }}>
                              <span className="rd-all-num">{lang === 'ar' ? arabicDigits(i + 1) : num(i + 1)}</span>
                              {x.key === 'saadi' ? r.srcSaadi : x.key === 'katheer' ? r.srcKatheer : r.srcMuyassar}
                            </h4>
                            <TafsirBody tafsir={x} fold={i > 0} id={`taf-all-${x.key}`} />
                            {i === 0 && listenTafsir(x)}
                            {sourceOf(x)}
                          </li>
                        ))}
                      </ol>
                    ) : shownChoice === 'katheer-en' && en ? (
                      <div>
                        <QfTafsirBody key={`${id}-katheer-en`} tafsir={en} id="katheer-en-text" />
                        <ListenText text={en.blocks.map((b) => b.text).join('\n')} lang="en" role="tafsir" guard={{ ayat: p ? [p.text] : [] }} className="rd-listen-text" />
                        <SourceLine k="qf" name={en.resource.name} via={en.source.name} url={en.source.url} loc={loc} />
                      </div>
                    ) : shownChoice === 'katheer' ? (
                      katheerText ? (
                        <div>
                          <TafsirBody key={`${id}-katheer`} tafsir={katheerText} fold id="katheer-text" />
                          {listenTafsir(katheerText)}
                          {sourceOf(katheerText)}
                        </div>
                      ) : (
                        <p className="small" role={k === 'error' && !isOffline() ? 'alert' : 'status'}>
                          {k === 'error' ? (isOffline() ? OFFLINE_LINE[lang].connect : t.errConnection) : t.readerLoading}
                        </p>
                      )
                    ) : shownChoice === 'saadi' && saadi ? (
                      <div>
                        <TafsirBody key={`${id}-saadi`} tafsir={saadi} id="saadi-text" />
                        {listenTafsir(saadi)}
                        {sourceOf(saadi)}
                      </div>
                    ) : (
                      muyassar && (
                        <div id="muyassar-h">
                          {/* Add-on 0072-add241 §1: nothing in the reader's language in the tafsir's place yet. */}
                          {lang !== 'ar' && <TafsirPending id={id} meaning={p?.meaning} text={muyassar.text} />}
                          <TafsirBody key={`${id}-m`} tafsir={muyassar} id="muyassar-text" />
                          {/* «ترجمة فورية»'s result under the Arabic, never in its place (add-on 0072-add242 §2.4). */}
                          {lang !== 'ar' && <InstantResult type="tafsir" id={ayahRef(id)} />}
                          {listenTafsir(muyassar)}
                          {sourceOf(muyassar)}
                          {/* In a world language (add-on 0072-add179 §1): al-Muyassar in it by method 2, on request, marked;
                              the ayah itself never (anylang/AnyText.tsx). Nothing in the 32. */}
                          <SacredLine supportName={nativeName(content)} />
                          <AnyText kind="muyassar" id={id} />
                          <ExplainBox id={id} sourceName={t.tafsirMuyassar} sourceUrl={muyassar.url} />
                          <ReviewedBox id={id} sourceUrl={muyassar.url} meaning={lang !== 'ar' ? p?.meaning : null} />
                        </div>
                      )
                    )}
                  </section>
                )}

                {/* «اصنع كروت» (add-on 0072-add30 §1): the ayah and its tafsir as a set of cards. */}
                <div className="cd-make-row">
                  <MakeCardsButton onClick={() => setSub('cards')} />
                </div>

                <AsbabSection sura={sura} aya={aya} />

                <div className="actions">
                  <button type="button" className="btn" onClick={copy}>
                    {copied === 'copy' ? t.copied : t.copyWithRef}
                  </button>
                  <button type="button" className="btn" onClick={share}>
                    {copied === 'share' ? t.copied : t.share}
                  </button>
                  <button type="button" className="btn" onClick={() => onReport(p)}>
                    {t.report}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => onAsk(lang === 'ar' ? fmt(t.askAboutAyahDraft, { a: arabicDigits(aya), name: suraName }) : fmt(t.askAboutAyahDraft, { s: sura, a: aya }))}
                  >
                    {t.askAboutAyah}
                  </button>
                </div>
              </>
            )}

            <div className="ayah-nav">
              <button type="button" className="btn" disabled={!hasPrev} onClick={() => onNav(Math.min(aya - 1, suraAyat))}>
                {rtl ? '→' : '←'} {t.prevAyah}
              </button>
              <button type="button" className="btn" disabled={!hasNext} onClick={() => onNav(aya + 1)}>
                {t.nextAyah} {rtl ? '←' : '→'}
              </button>
            </div>
            {toast}
          </div>
        </div>
      </Sheet>
      {p && (
        <>
          <NoteSheet open={sub === 'note'} onClose={() => setSub(null)} sura={sura} aya={aya} suraName={suraName} page={page} text={p.text} />
          <RepeatSheet open={sub === 'repeat'} onClose={() => setSub(null)} sura={sura} aya={aya} suraName={suraName} suraAyat={suraAyat} />
          <ShareSheet open={sub === 'share'} onClose={() => setSub(null)} sura={sura} aya={aya} suraName={suraName} text={p.text} />
          <CardsSheet open={sub === 'cards'} onClose={() => setSub(null)} deck={cardsDeck} />
        </>
      )}
      {complex && <WordSheet open={open && word !== null} sura={sura} aya={aya} words={complex.words} index={word ?? 0} spans={spans} meanings={meanings} ayahMeaning={p?.meaning ?? null} onIndex={setWord} onClose={() => setWord(null)} />}
    </>
  )
}
