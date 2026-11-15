import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Sheet } from '../../components/Sheet'
import { IconChevronBack } from '../../components/Icons'
import { useI18n } from '../../i18n'
import { fmt, numFmt } from '../../quran/format'
import { hadithPath, navigate } from '../../quran/route'
import { webOrigin } from '../../api/base'
import { getHadith, getQuiz, getSameTopic, hadithShareText, isWeak, knownToday, NotFound, quizLang, splitIntro, type Hadith, type HadithBrief, type HadithPair, type QuizQuestion } from './api'
import { DorarGrade } from './DorarGrade'
import { GradeBadge } from './GradeBadge'
import { trSource, withMethod2 } from '../daily/tr-source'
import { loadMethod2, useMethod2 } from '../method2/m2-load'
import { M2Mark } from '../method2/M2Mark'
import { splitReferences } from './references'
import { HADITH } from './strings'
import { isOffline, OFFLINE_LINE } from '../../offline-line/strings'
import { SourceFoot } from '../sources/ReportError'
import { contentDir } from '../lang/served'
import { UNDERSTAND } from './strings-understand'
import { Understand } from './Understand'
import { getSharhM2, type SharhFile } from './sharh-m2'
import { sharhShown } from './sharh-m2-model'
import { SharhM2 } from './SharhM2'
import { twinCandidates, twinShown } from './twins'
import './hadith.css'
import { shareLink } from '../../native/share'
import { CardsSheet } from '../cards/LazyCardsSheet'
import { MakeCardsButton } from '../cards/MakeCardsButton'
import { hadithDeck } from '../cards/decks'
import type { Deck } from '../cards/model'

// A row's direction from the served languages' data, so Persian, Pashto, Uyghur and Kurdish read right to left too
// (reply 0033-add2 §2: their HadeethEnc rows).
const RTL = { has: (l: string) => contentDir(l) === 'rtl' }
const LONG = 700
/** The page shows the content language's row (HadeethEnc's) when it is not Arabic and there is one. */
const showTrOf = (content: string, tr: Hadith | undefined | null) => content !== 'ar' && !!tr
// The lines the explanation keeps once an answer folds it (understand.css, .hd-ex.is-folded).
const FOLD_LINES = 5

function IconShare() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M12 3v12" />
      <path d="m7.5 7.5 4.5-4.5 4.5 4.5" />
      <path d="M5 12v6.5A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V12" />
    </svg>
  )
}
function IconSource() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M12 6.5C10 5 7 4.6 4 5v13c3-.4 6 0 8 1.5 2-1.5 5-1.9 8-1.5V5c-3-.4-6 0-8 1.5Z" />
    </svg>
  )
}
function IconChevronOpen({ open }: { open: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" style={{ transform: open ? 'rotate(180deg)' : undefined }}>
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}

/** One part of the page (V2 §3): a card, its heading, and its light source line at the foot. */
export function Part({ id, title, children, source }: { id: string; title: string; children: ReactNode; source?: ReactNode }) {
  return (
    <section className="hd-part" id={id} aria-labelledby={`${id}-h`}>
      <h2 className="hd-part-h" id={`${id}-h`}>
        {title}
      </h2>
      {children}
      {source}
    </section>
  )
}

/** The light source line (V2 rule 1): one line; a press opens «عن المصدر» in the app, the site's link is inside. */
export function SourceLine({ name, detail, onOpen, label }: { name: string; detail?: string; onOpen: () => void; label: (name: string) => string }) {
  // Named with the whole line shown (WCAG 2.5.3 «Label in Name»: Voice Control says what it sees).
  return (
    <button type="button" className="hd-source" onClick={onOpen} aria-label={label(detail ? `${name} · ${detail}` : name)} aria-haspopup="dialog">
      <span className="hd-source-icon">
        <IconSource />
      </span>
      <span className="hd-source-text">
        <span className="hd-source-name">{name}</span>
        {detail && <> · {detail}</>}
      </span>
      <span className="hd-source-chev" aria-hidden="true">
        <IconChevronBack size={15} />
      </span>
    </button>
  )
}

/** A twin's field is HadeethEnc's, named with the twin's own page and version (decisions-1.3 #116): the attribution
 *  points to where the text is. */
function TwinSource({ row }: { row: Hadith }) {
  const { lang } = useI18n()
  const s = HADITH[lang]
  const v = row.version?.replace(/^v/, '')
  return (
    <a className="hd-m2-src" href={row.url} target="_blank" rel="noopener noreferrer" data-testid="hadith-twin-source" data-twin={row.id}>
      {s.sourceName}
      {v && <> · {fmt(s.sourceVersion, { v })}</>}
    </a>
  )
}

function Row({ k, children, lang }: { k: string; children: ReactNode; lang?: string }) {
  return (
    <div className="hd-row">
      <span className="hd-row-k">{k}</span>
      <span className="hd-row-v" lang={lang} dir={lang ? (RTL.has(lang) ? 'rtl' : 'ltr') : undefined}>
        {children}
      </span>
    </div>
  )
}

/** The hadith page (V2 §3, c03, c07, c17, c19; §11 for the weak): one page, each part a card with its source line.
 *  Parts whose source has not arrived are absent (rule 3): the Dorar grade (no token yet), the Riyad al-Salihin
 *  explanation (no written permission yet) and Ibn Baz's audio (not linked yet). The references show their first two
 *  lines, the rest under «كل المراجع» (reply 0031-add16 §3). */
export function HadithPage({ id }: { id: string }) {
  const { lang, content, t } = useI18n()
  const s = HADITH[lang]
  const num = numFmt(lang)
  const m2 = useMethod2(content)
  const [sheet, setSheet] = useState(false)
  const [more, setMore] = useState(false)
  // «كل المراجع» is open for one hadith only: the page stays mounted from one hadith to the next (same-topic links, back).
  const [refsOpenFor, setRefsOpenFor] = useState<string | null>(null)
  const allRefs = refsOpenFor === id
  const [copied, setCopied] = useState(false)
  // «اصنع كروت» (add-on 0072-add104 §2): the set made when the button is pressed, for the hadith shown.
  const [cards, setCards] = useState<Promise<Deck | null> | null>(null)
  const [n, setN] = useState(0)
  // «بلا إنترنت» (B11 of 1.3): a page that could not be read with no connection is read again when it comes back.
  useEffect(() => {
    const again = () => setN((x) => x + 1)
    window.addEventListener('online', again)
    return () => window.removeEventListener('online', again)
  }, [])
  // Results are kept with the request they answer, so a new id, language or retry reads as loading by itself.
  const key = `${id}|${content}|${n}`
  const [res, setRes] = useState<{ key: string; state: 'ok' | 'missing' | 'error'; pair?: HadithPair } | null>(null)
  const [sameRes, setSameRes] = useState<{ id: string; items: HadithBrief[] } | null>(null)
  // «معناه» (item A2 of 1.3): the reviewed translation of the Arabic explanation and benefits in the content language,
  // read from its static file once the page opens (null: Arabic, none published, offline).
  const [sharhRes, setSharhRes] = useState<{ key: string; file: SharhFile | null } | null>(null)
  // HadeethEnc's twins (decisions-1.3 #116): the pages of the ids whose Arabic field is this hadith's byte for byte,
  // in the content language, read once the page opens (none in Arabic, none for a hadith with no twin).
  const [twinRes, setTwinRes] = useState<{ key: string; pairs: Map<string, HadithPair> } | null>(null)
  // «تأكد من فهمك» (reply 0033 §أ2): the questions of the row in the quiz's language, and whether an answer has folded
  // the explanation (for this hadith only: the page stays mounted between hadiths).
  const qLang = quizLang(content)
  const [quizRes, setQuizRes] = useState<{ key: string; questions: QuizQuestion[] } | null>(null)
  const [foldedFor, setFoldedFor] = useState<string | null>(null)
  const exRef = useRef<HTMLDivElement>(null)
  const [exOverflows, setExOverflows] = useState(false)
  const state = res?.key === key ? res.state : 'loading'
  const pair = res?.key === key ? (res.pair ?? null) : null
  const same = sameRes?.id === id ? sameRes.items : null

  useEffect(() => {
    let alive = true
    getHadith(id, content).then(
      (p) => {
        if (!alive) return
        setRes({ key, state: 'ok', pair: p })
        // Only a shown hadith with benefits in the quiz's language asks for its questions (one read by key).
        const row = qLang === 'ar' ? p.ar : p.tr?.lang === qLang ? p.tr : undefined
        if (!isWeak(p.ar) && row?.hints.length)
          getQuiz(id, qLang).then(
            (questions) => alive && setQuizRes({ key, questions }),
            () => alive && setQuizRes({ key, questions: [] }),
          )
        if (isWeak(p.ar))
          getSameTopic(id).then(
            (items) => alive && setSameRes({ id, items }),
            () => alive && setSameRes({ id, items: [] }),
          )
      },
      (e) => alive && setRes({ key, state: e instanceof NotFound ? 'missing' : 'error' }),
    )
    window.scrollTo?.(0, 0)
    return () => {
      alive = false
    }
  }, [id, content, key, qLang])
  useEffect(() => {
    let alive = true
    if (content !== 'ar') void getSharhM2(id, content).then((file) => alive && setSharhRes({ key, file }))
    return () => {
      alive = false
    }
  }, [id, content, key])
  useEffect(() => {
    let alive = true
    const ids = content !== 'ar' ? twinCandidates(id) : []
    if (ids.length)
      void Promise.all(ids.map((t) => getHadith(t, content).then((p) => [t, p] as const, () => null))).then(
        (got) => alive && setTwinRes({ key, pairs: new Map(got.filter((x) => x !== null)) }),
      )
    return () => {
      alive = false
    }
  }, [id, content, key])

  // After an answer the explanation folds to its first lines; «الشرح كاملًا» shows only if there is more to read.
  const folded = foldedFor === key
  useLayoutEffect(() => {
    const el = exRef.current
    if (folded && el && el.classList.contains('is-folded')) setExOverflows(el.scrollHeight > el.clientHeight + 1)
  }, [folded, more, res])

  const back = () => (history.length > 1 ? history.back() : navigate('/'))
  const share = async (h: Hadith) => {
    const url = `${webOrigin()}${hadithPath(h.id)}`
    const text = hadithShareText(h, s.sourceName)
    try {
      // The app shares the same text, then the App Store link instead of our page's (reply 0037 §3.3).
      if ((await shareLink({ text, url }, { text, lang })) === 'shared') return
      await navigator.clipboard.writeText(`${text}\n${url}`)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      // closed by the user
    }
  }
  const header = (
    <header className="hd-head">
      <button type="button" className="v2-icon-btn" onClick={back} aria-label={s.back}>
        <IconChevronBack />
      </button>
      <h1 className="hd-title">{s.title}</h1>
      {pair && (
        <button type="button" className="v2-icon-btn" onClick={() => void share(pair.ar)} aria-label={s.share}>
          <IconShare />
        </button>
      )}
    </header>
  )

  // With no connection, one calm line in place of the connection error, and no button (it is read again by itself).
  const away = state === 'error' && isOffline()
  if (state !== 'ok' || !pair)
    return (
      <div className="hd-page">
        {header}
        <p className="hd-status" role={state === 'loading' || away ? 'status' : 'alert'} data-testid={away ? 'offline-line' : undefined}>
          {state === 'loading' ? s.loading : state === 'missing' ? s.notFound : away ? OFFLINE_LINE[lang].connect : s.networkError}
        </p>
        {state === 'error' && !away && (
          <button type="button" className="hd-fold" onClick={() => setN((x) => x + 1)}>
            {s.retry}
          </button>
        )}
      </div>
    )

  const { ar, tr } = pair
  // The grade and the takhrij beside the Arabic in the reader's language: HadeethEnc's row's own (as before), else the
  // reviewed method 2 line, marked «ترجمة آلية» (add-on 0072-add163 §ب); Arabic: nothing (the page as it was)
  const beside = content !== 'ar' ? withMethod2(ar, trSource(ar, showTrOf(content, tr) ? tr : null), m2, content) : null
  // The translation is in the content language (reply 0044: HadeethEnc's 21 other languages are in D1 now); with an
  // English interface and Persian content, the Persian row is shown as Persian, right to left. The interface's own
  // texts stay in the interface language (lang).
  const trLang = tr?.lang ?? content
  const showTr = content !== 'ar' && !!tr
  const split = splitIntro(ar)
  const weak = isWeak(ar)
  // The explanation and benefits in the reader's language when HadeethEnc translated them, else in Arabic.
  const ex = showTr && tr?.explanation ? tr : ar
  const exLang = ex === tr ? trLang : 'ar'
  const long = (ex.explanation?.length ?? 0) > LONG
  const version = ar.version?.replace(/^v/, '')
  const sourceDetail = version ? fmt(s.sourceVersion, { v: version }) : undefined
  const sourceLabel = (name: string) => fmt(s.aboutSource, { name })
  const refs = splitReferences(ar.reference)
  // «تأكد من فهمك»: shown when the row in the quiz's language has benefits and kept questions; until they are known
  // the benefits wait, so they never show before the question.
  const quizRow = qLang === 'ar' ? ar : tr?.lang === qLang ? tr : undefined
  const quizHints = !weak && quizRow ? quizRow.hints : []
  const quiz = quizHints.length ? (quizRes?.key === key ? quizRes.questions : null) : []
  const quizOn = !!quiz && quiz.length > 0
  const exCut = quizOn ? folded && !more : long && !more
  const exFold = quizOn ? !!ex.explanation && folded && (exOverflows || more) : long
  const u = UNDERSTAND[lang]
  // «معناه» under the Arabic, where the page shows HadeethEnc's Arabic explanation and benefits (decisions-1.3 #82); a
  // language row with its own explanation shows that instead, and nothing of ours. HadeethEnc named once, at the end.
  const sharhFile = sharhRes?.key === key ? sharhRes.file : null
  // A twin's human field (decisions-1.3 #116) under the Arabic, attributed to the twin's own page; it ranks above our
  // «معناه», which is then not shown for that field.
  // While a twin's page is still being read, «معناه» waits too, so it never shows and is then replaced.
  const twinWait = content !== 'ar' && twinRes?.key !== key && twinCandidates(id).length > 0
  const twin = twinRes?.key === key ? twinShown(content, pair, twinRes.pairs) : {}
  const benefitsShown = !!quiz && !quizOn && (ex.hints.length > 0 || !!twin.benefits)
  const m2Sharh = twin.sharh || twinWait ? null : sharhShown(content, ex === ar && !!ex.explanation, sharhFile, 'sharh')
  const m2Benefits = twin.benefits || twinWait ? null : sharhShown(content, ex === ar && benefitsShown, sharhFile, 'benefits')
  const reread = () => {
    setMore(true)
    requestAnimationFrame(() => {
      const part = document.getElementById('hd-sharh')
      part?.scrollIntoView({ block: 'start', behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
      const h = document.getElementById('hd-sharh-h')
      h?.setAttribute('tabindex', '-1')
      h?.focus({ preventScroll: true })
    })
  }

  return (
    <div className={`hd-page${weak ? ' is-weak' : ''}`}>
      {header}
      {copied && (
        <p className="hd-copied" role="status">
          {s.copied}
        </p>
      )}
      {/* A <div>: the page is already inside the app's <main> (add-on 0072-add34 §ب3: one main landmark, not two). */}
      <div className="hd-main">
        <Part id="hd-text" title={s.hadith} source={<SourceLine name={s.sourceName} detail={sourceDetail} label={sourceLabel} onOpen={() => setSheet(true)} />}>
          {/* A weak, fabricated or mixed grade is said before the text is read (V2 §11: a prominent badge). */}
          {weak && (
            <>
              <div className="hd-grade-line is-first">
                <GradeBadge h={ar} alt={beside?.grade ?? null} altLang={beside?.machine?.grade ? beside.lang : undefined} altMark={beside?.machine?.grade ? <M2Mark /> : null} large />
              </div>
              <p className="hd-weak-note">{s.weakNote}</p>
            </>
          )}
          <div className={`hd-frame${weak ? ' is-weak' : ''}`}>
            {split.intro && (
              <p className="hd-intro" lang="ar" dir="rtl">
                {split.intro}
              </p>
            )}
            <p className="hd-text" lang="ar" dir="rtl" data-hadith={ar.id}>
              {split.body}
            </p>
          </div>
          {showTr && tr && (
            <div className="hd-tr">
              <p className="hd-part-sub">{s.translation}</p>
              <p className="hd-tr-text" lang={trLang} dir={RTL.has(trLang) ? 'rtl' : 'ltr'}>
                {tr.text}
              </p>
            </div>
          )}
          {!showTr && twin.text && (
            <div className="hd-tr hd-twin" data-testid="hadith-twin-text">
              <p className="hd-part-sub">{s.translation}</p>
              <p className="hd-tr-text" lang={twin.text.lang} dir={RTL.has(twin.text.lang) ? 'rtl' : 'ltr'}>
                {twin.text.text}
              </p>
              <TwinSource row={twin.text} />
            </div>
          )}
          {!weak && (
            <div className="hd-grade-line">
              <GradeBadge h={ar} alt={beside?.grade ?? null} altLang={beside?.machine?.grade ? beside.lang : undefined} altMark={beside?.machine?.grade ? <M2Mark /> : null} large />
            </div>
          )}
          {ar.attribution && (
            <Row k={s.narrated} lang="ar">
              {ar.attribution}
              {beside?.attribution && (
                <span className="hd-row-tr" lang={beside.lang} dir={RTL.has(beside.lang) ? 'rtl' : 'ltr'} {...(beside.machine?.attribution ? { 'data-machine': '' } : {})}>
                  {beside.attribution}
                  {beside.machine?.attribution && <M2Mark />}
                </span>
              )}
            </Row>
          )}
          {/* One reference per line, as written: the first two, the rest under «كل المراجع» (reply 0031-add16 §3). */}
          {refs.shown.length > 0 && (
            <Row k={refs.shown.length + refs.rest.length > 1 ? s.references : s.reference} lang="ar">
              {refs.shown.map((l, k) => (
                <span key={k} className="hd-ref">
                  {l}
                </span>
              ))}
              {refs.rest.length > 0 && (
                <span id="hd-refs-rest" className="hd-refs-rest" hidden={!allRefs}>
                  {refs.rest.map((l, k) => (
                    <span key={k} className="hd-ref">
                      {l}
                    </span>
                  ))}
                </span>
              )}
            </Row>
          )}
          {refs.rest.length > 0 && (
            <button type="button" className="hd-fold hd-refs-fold" aria-expanded={allRefs} aria-controls="hd-refs-rest" onClick={() => setRefsOpenFor((x) => (x === id ? null : id))}>
              <span>{s.allReferences}</span>
              <IconChevronOpen open={allRefs} />
            </button>
          )}
          {/* «اصنع كروت» (add-on 0072-add104 §2): the hadith, «المعنى الإجمالي» and «من فوائد الحديث» as HadeethEnc
              stores them, in the content language's row the page shows. None for a weak hadith (rule 10). The day's
              hadith (opened from «حديث اليوم») says so on its cover. */}
          {!weak && (
            <div className="cd-make-row">
              <MakeCardsButton
                testId="hadith-cards"
                onClick={() => {
                  const shown: HadithPair = showTr && tr ? pair : { ar }
                  const day = knownToday(content)
                  setCards(
                    Promise.all([day ? day.catch(() => null) : Promise.resolve(null), loadMethod2(content)]).then(([d, file]) =>
                      hadithDeck(shown, lang, { today: !!d?.hadith && d.hadith.ar.id === ar.id, m2: file, content, mark: t.badgeMT }),
                    ),
                  )
                }}
              />
            </div>
          )}
        </Part>

        {weak && same && same.length > 0 && (
          <Part id="hd-same" title={s.sameTopic}>
            <ul className="hd-same">
              {same.map((x) => (
                <li key={x.id}>
                  <a href={hadithPath(x.id)} onClick={(e) => (e.preventDefault(), navigate(hadithPath(x.id)))}>
                    <span className="hd-same-text" lang="ar" dir="rtl">
                      {x.text}
                    </span>
                    <span className="hd-same-meta">
                      <GradeBadge h={{ grade: x.grade, class: 'sahih' }} />
                      {x.attribution && (
                        <span lang="ar" dir="rtl">
                          {x.attribution}
                        </span>
                      )}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </Part>
        )}

        <DorarGrade />

        {(ex.explanation || (!quizOn && (ex.hints.length > 0 || !!twin.benefits)) || ar.words.length > 0) && (
          <Part id="hd-sharh" title={s.explanation} source={<SourceLine name={s.sourceName} detail={sourceDetail} label={sourceLabel} onOpen={() => setSheet(true)} />}>
            {ex.explanation && (
              <div
                ref={exRef}
                id="hd-ex"
                className={`hd-ex${exCut ? (quizOn ? ' is-folded' : ' is-cut') : ''}`}
                lang={exLang}
                dir={RTL.has(exLang) ? 'rtl' : 'ltr'}
              >
                {ex.explanation}
              </div>
            )}
            {exFold && (
              <button type="button" className="hd-fold" aria-expanded={more} onClick={() => setMore((x) => !x)}>
                <span>{more ? s.showLess : s.showMore}</span>
                <IconChevronOpen open={more} />
              </button>
            )}
            {twin.sharh && (
              <div className="hd-twin" data-testid="hadith-twin-sharh">
                <p className="hd-ex" lang={twin.sharh.lang} dir={RTL.has(twin.sharh.lang) ? 'rtl' : 'ltr'}>
                  {twin.sharh.explanation}
                </p>
                <TwinSource row={twin.sharh} />
              </div>
            )}
            {sharhFile && m2Sharh && <SharhM2 file={sharhFile} row={m2Sharh} field="sharh" withSource={!m2Benefits} />}
            {/* With the quiz, the benefits have their own part after it (folded until an answer); while it loads, none. */}
            {benefitsShown && (
              <>
                <p className="hd-part-sub">{s.benefits}</p>
                {ex.hints.length > 0 && (
                  <ol className="hd-hints" lang={exLang} dir={RTL.has(exLang) ? 'rtl' : 'ltr'}>
                    {ex.hints.map((h, k) => (
                      <li key={k}>
                        <span className="hd-num" aria-hidden="true">
                          {num(k + 1)}
                        </span>
                        <span>{h}</span>
                      </li>
                    ))}
                  </ol>
                )}
                {twin.benefits && (
                  <div className="hd-twin" data-testid="hadith-twin-benefits">
                    <ol className="hd-hints" lang={twin.benefits.lang} dir={RTL.has(twin.benefits.lang) ? 'rtl' : 'ltr'}>
                      {twin.benefits.hints.map((h, k) => (
                        <li key={k}>
                          <span className="hd-num" aria-hidden="true">
                            {num(k + 1)}
                          </span>
                          <span>{h}</span>
                        </li>
                      ))}
                    </ol>
                    <TwinSource row={twin.benefits} />
                  </div>
                )}
                {sharhFile && m2Benefits && <SharhM2 file={sharhFile} row={m2Benefits} field="benefits" withSource />}
              </>
            )}
            {ar.words.length > 0 && (
              <>
                <p className="hd-part-sub">{s.words}</p>
                <dl className="hd-words" lang="ar" dir="rtl">
                  {ar.words.map((w, k) => (
                    <div key={k}>
                      <dt>{w.word}</dt>
                      <dd>{w.meaning.trim()}</dd>
                    </div>
                  ))}
                </dl>
              </>
            )}
          </Part>
        )}

        {quizOn && quizRow && (
          <Understand
            key={key}
            lang={quizRow.lang as typeof lang}
            questions={quiz}
            hints={quizRow.hints}
            onAnswer={() => {
              // Whether the folded explanation hides anything is known before it folds, so the page changes once.
              const el = exRef.current
              if (el) setExOverflows(el.scrollHeight > FOLD_LINES * parseFloat(getComputedStyle(el).lineHeight) + 1)
              setFoldedFor(key)
              setMore(false)
            }}
            onReread={reread}
            source={<SourceLine name={u.sourceName} detail={u.sourceDetail} label={(name) => fmt(s.aboutSource, { name })} onOpen={() => setSheet(true)} />}
          />
        )}
      </div>

      <CardsSheet open={!!cards} onClose={() => setCards(null)} deck={cards} />

      <Sheet open={sheet} onClose={() => setSheet(false)} title={s.sourceSheetTitle}>
        <div className="hd-sheet">
          <p className="hd-sheet-name">{s.sourceName}</p>
          {version && <Row k={s.rowVersion}>{version}</Row>}
          <Row k={s.rowVia}>{s.rowVia_value}</Row>
          <Row k={s.rowShow}>{s.rowShow_value}</Row>
          <a className="hd-open" href={(showTr && tr ? tr : ar).url} target="_blank" rel="noopener noreferrer">
            {s.openSource}
          </a>
          {/* «أبلغ عن خطأ» with this hadith's place, and «المصادر والشكر» (reply 0033 §أ3). */}
          <SourceFoot loc={{ type: 'hadith', id: ar.id, lang: content, source: 'hadeethenc', version: (showTr && tr ? tr : ar).version ?? undefined, byKind: { text: { source: 'hadeethenc', version: ar.version ?? undefined } } }} onLeave={() => setSheet(false)} />
        </div>
      </Sheet>
    </div>
  )
}
