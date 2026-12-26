import { useContext, useState } from 'react'
import { worldLang } from '../../../shared/world-langs'
import type { AbstainResponse, AnswerResponse, Cite, FatwaQuote, Quote, ReferralResponse, Sentence } from '../../../shared/api'
import { ALIFTA_URL, USE_MOCK } from '../api/client'
import { digitsIn, LANGS, levelLabel, numberLocale, useI18n } from '../i18n'
import { countSepOf } from '../i18n/digits'
import { IconExternal, IconLock } from './Icons'
import { DisputedBadge, DisputedQuotes } from '../trust/DisputedBadge'
import { ExplainBox } from '../trust/ExplainBox'
import { answerLevelLabel } from '../trust/level-strings'
import { ReviewedBox } from '../trust/ReviewedBox'
import { HowFoundButton } from '../trust/HowFound'
import { ShurutNote } from '../trust/ShurutNote'
import { isShurutPassage } from '../trust/shurut'
import { arabicDigits, ayahOf, displayRef, fmt, numFmt, suraTitle } from '../quran/format'
import { AyahMushaf } from '../quran/mushaf-ayah/MushafAyah'
import { HOME } from '../v2/home/strings'
import { SURA_AYAT } from '../v2/reading/meta'
import { Mkp, MushafFrame } from './Ornaments'
import { AyahEnd } from '../quran/AyahEnd'
import { ReaderLink } from '../quran/QuranIndex'
import { quranPath } from '../quran/route'
import { IconCheck, IconCopy, IconThumbDown, IconThumbUp } from '../v2/answer/icons'
import { SourceLine, SourceSheet } from '../v2/answer/SourceSheets'
import { HadithBox, HadithText } from '../v2/answer/HadithBox'
import { RiyadQuoteBox } from '../v2/riyad/RiyadQuoteBox'
import { HADITH } from '../v2/hadith/strings'
import { bookTitle, sourceOfQuote, type SourceKey } from '../v2/answer/sources'
import { ANSWER } from '../v2/answer/strings'
import { TafsirBox } from '../v2/answer/TafsirBox'
import { TafsirPending } from '../v2/pending/TafsirPending'
import { InstantResult } from '../v2/pending/InstantResult'
import { ayahRef } from '../v2/pending/pending-model'
import { placeOfQuote, type ReportLoc } from '../v2/sources/place'
import '../v2/answer/answer.css'
import './witness.css'
import { MeaningBlock } from '../quran/Meaning'
import { StoredText } from '../v2/daily/StoredText'
import { ListenAyah, ListenText, type AskCardHost } from '../listen/Listen'
import { CardsSheet } from '../v2/cards/LazyCardsSheet'
import { MakeCardsButton } from '../v2/cards/MakeCardsButton'
import { answerDeck } from '../v2/cards/decks'
import type { Deck } from '../v2/cards/model'
import { incompleteHadith } from '../../../shared/incomplete-hadiths'
import { getHadith } from '../v2/hadith/api'
import { MoreHelp } from '../v2/answer/MoreHelp'
import { useInk } from '../v2/in-style'
import { ClarifyParts, type ClarifyAsk } from '../v2/answer/Clarify'
import { clarifyView } from '../v2/answer/clarify-model'

/** The sura and ayah of an ayah's id («quran:14:37»), or null. */
const ayahPos = (id: string): [number, number] | null => {
  const m = id.match(/^quran:(\d{1,3}):(\d{1,3})$/)
  return m ? [Number(m[1]), Number(m[2])] : null
}

// Right-to-left scripts an answer may come back in (any language can be asked).
const RTL_LANGS = new Set(['ar', 'ur', 'fa', 'he', 'yi', 'ps', 'sd', 'ug', 'dv', 'ckb'])

function useNum() {
  const { lang } = useI18n()
  const nf = new Intl.NumberFormat(numberLocale(lang))
  return (n: number) => nf.format(n)
}

function Cites({ cites, quotes, anchor }: { cites: Cite[]; quotes: Quote[]; anchor: string }) {
  const num = useNum()
  const { lang } = useI18n()
  return (
    <>
      {cites.map((c) => {
        const i = quotes.findIndex((q) => q.id === c)
        if (i < 0) return null
        return (
          <a key={c} className="cite" href={`#${anchor}-${i}`} aria-label={displayRef(quotes[i].ref, lang)}>
            [{num(i + 1)}]
          </a>
        )
      })}
    </>
  )
}

function SentenceText({ s, quotes, anchor }: { s: Sentence; quotes: Quote[]; anchor: string }) {
  return (
    <>
      {s.text}
      <Cites cites={s.cites} quotes={quotes} anchor={anchor} />{' '}
    </>
  )
}

function DemoBadge() {
  const { t } = useI18n()
  return USE_MOCK ? <span className="badge">{t.demoTag}</span> : null
}

function copyText(text: string) {
  return navigator.clipboard?.writeText(text).then(
    () => true,
    () => false,
  ) ?? Promise.resolve(false)
}

/** What the answer's sentences must not repeat when read aloud: its ayat and its hadith (listen/guard.ts). */
const sacredOf = (quotes: Quote[]) => ({
  ayat: quotes.filter((q) => q.kind === 'ayah').map((q) => q.text),
  quotes: quotes.filter((q) => q.kind === 'hadith').map((q) => q.text),
})

type AnswerProps = {
  res: AnswerResponse
  question: string
  anchor: string
  onFullText: (q: Quote) => void
  onReport: (quotes: Quote[]) => void
  onHowFound: () => void
}

// `question` stays in the props (the share link of the first version); the second version's card has no share button.
/** «اصنع كروت» of an answer (add-on 0072-add30 §1): its texts as shown, each hadith with HadeethEnc's translation in the
 *  reader's language when it comes within a moment (offline: the Arabic with its grade alone). */
async function answerCards(res: AnswerResponse, question: string, lang: string, content: string, t: { plainExplanation: string; generatedTag: string; badgeMT: string }): Promise<Deck> {
  const tr: Record<string, { lang: string; text: string } | null> = {}
  if (lang !== 'ar') {
    const late = new Promise<null>((r) => setTimeout(() => r(null), 2500))
    await Promise.all(
      res.quotes.flatMap((q) =>
        q.hadith
          ? [
              Promise.race([getHadith(q.hadith.id, content).catch(() => null), late]).then((p) => {
                tr[q.hadith!.id] = p?.tr?.text ? { lang: content, text: p.tr.text } : null
              }),
            ]
          : [],
      ),
    )
  }
  return answerDeck(res, question, lang, t, tr)
}

export function AnswerCard({ res, question, anchor, onFullText, onReport, onHowFound }: AnswerProps) {
  const { t, lang, content } = useI18n()
  const num = numFmt(lang)
  const [cards, setCards] = useState<Promise<Deck> | null>(null)
  const a = ANSWER[lang]
  const [copied, setCopied] = useState(false)
  const [rated, setRated] = useState(false)
  const [src, setSrc] = useState<{ key: SourceKey; name?: string; url?: string; loc?: ReportLoc } | null>(null)
  // «اسأل» in the premium design (B19, polish/ask/AskPremium.tsx): its turn's «احفظ / حُفظت» in the row of actions. Read
  // only behind the switch: off, P is the literal null, every use below folds to the card as it was, byte for byte.
  const P = import.meta.env.VITE_POLISH_ASK === 'on' ? useContext((ListenAyah as AskCardHost).askCard!) : null
  const showEnglish = lang !== 'ar'
  // The explanation is in the language the model answered in (command 08), which may differ from the interface.
  const ansLang = res.answer_lang ?? lang
  const ansBase = ansLang.split('-')[0].toLowerCase()
  // a world language of the any-language layer by its own script's direction (shared/world-langs.ts)
  const ansDir = RTL_LANGS.has(ansBase) || worldLang(ansBase)?.dir === 'rtl' ? 'rtl' : 'ltr'
  const untested = !LANGS.some((l) => l.code === ansBase)
  const hasExplanation = res.explanation.length > 0
  const muyassarUrl = res.tafsir?.find((x) => x.name === 'التفسير الميسر')?.url
  // Several texts (command 20; V2 §5): the ayat as a strip of buttons over the card, one text shown at a time.
  const many = res.quotes.length > 1
  const [sel, setSel] = useState(0)
  const tabKeys = (e: React.KeyboardEvent<HTMLButtonElement>, i: number) => {
    const rtl = document.documentElement.dir === 'rtl'
    const step = e.key === 'ArrowRight' ? (rtl ? -1 : 1) : e.key === 'ArrowLeft' ? (rtl ? 1 : -1) : 0
    const to = e.key === 'Home' ? 0 : e.key === 'End' ? res.quotes.length - 1 : step ? (i + step + res.quotes.length) % res.quotes.length : -1
    if (to < 0) return
    e.preventDefault()
    setSel(to)
    document.getElementById(`${anchor}-tab-${to}`)?.focus()
  }
  // A citation in the generated explanation ([2]) points at a source: show that one.
  const followCite = (e: React.MouseEvent) => {
    const href = (e.target as HTMLElement).closest('a')?.getAttribute('href') ?? ''
    const m = href.match(new RegExp(`^#${anchor}-(\\d+)$`))
    if (m) setSel(Number(m[1]))
  }

  const plain = [
    ...(res.direct?.text ? [res.direct.text] : []),
    ...res.quotes.filter((q) => !(q.hadith && incompleteHadith(q.hadith.id))).map((q) => `${q.text}\n${displayRef(q.ref, lang)}\n${q.url}`),
    `— ${t.appName}`,
  ].join('\n\n')

  const doCopy = async () => {
    if (await copyText(plain)) {
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    }
  }
  // The quoted text's place goes with it, for «أبلغ عن خطأ» at the sheet's foot (reply 0033 §أ3).
  const openSource = (key: SourceKey, name?: string, url?: string, q?: Quote) => setSrc({ key, name, url, loc: q && placeOfQuote(q, key, lang) })
  const shownQuote = res.quotes[many ? sel : 0]
  // «شارك كبطاقة» in «حبر» (the approved board of the answer, answer.png): in the row right under the text shown, beside «استمع»
  // eslint-disable-next-line react-hooks/rules-of-hooks -- the condition is the build's constant, the same on every render
  const up = import.meta.env.VITE_THEME_INK === 'on' ? useInk() && res.quotes.length > 0 : false

  return (
    <>
      <article className="card v2-answer" aria-label={answerLevelLabel(t, lang, res.level)} onClickCapture={many ? followCite : undefined}>
        {many && (
          <div className="v2-ayat-seg" role="tablist" aria-label={a.ayatGroup}>
            {res.quotes.map((q, i) => (
              <button
                key={q.id}
                type="button"
                role="tab"
                id={`${anchor}-tab-${i}`}
                aria-selected={sel === i}
                aria-controls={`${anchor}-${i}`}
                tabIndex={sel === i ? 0 : -1}
                onClick={() => setSel(i)}
                onKeyDown={(e) => tabKeys(e, i)}
              >
                {/* A hadith's reference is its takhrij («متفق عليه»): the tab says it is a hadith (reply 0048). */}
                {q.hadith && <span>{HADITH[lang].hadith} · </span>}
                <span lang="ar" dir="rtl">
                  {displayRef(q.ref, lang)}
                </span>
              </button>
            ))}
          </div>
        )}

        <div className="v2-ans-card">
          <div className="v2-ans-head">
            <span className="v2-pill">
              <span className="v2-dot" aria-hidden="true" />
              {answerLevelLabel(t, lang, res.level)}
            </span>
            {shownQuote?.verified && (
              <span className="v2-pill badge-verified">
                <IconCheck />
                {t.badgeVerified}
              </span>
            )}
            {res.reviewed && (
              <span className="v2-pill badge-reviewed">
                {t.badgeReviewed} · {res.reviewed.at}
              </span>
            )}
            {res.fromCache && <span className="v2-pill is-plain">{t.fromCache}</span>}
            <DemoBadge />
          </div>

          {res.direct?.text && (
            <>
              <p className="direct" lang={ansLang} dir={ansDir}>
                <SentenceText s={res.direct} quotes={res.quotes} anchor={anchor} />
              </p>
              <ListenText text={res.direct.text} lang={ansLang} role="answer" guard={sacredOf(res.quotes)} />
            </>
          )}

          {res.quotes.map((q, i) => {
            const source = sourceOfQuote(q)
            // The hadiths' block (0048-add8): its title over the first of it, after the ayat.
            const blockHead = q.block && !res.quotes[i - 1]?.block
            return (
              <section
                key={q.id}
                id={`${anchor}-${i}`}
                className="v2-quote"
                aria-label={many ? undefined : displayRef(q.ref, lang)}
                role={many ? 'tabpanel' : undefined}
                aria-labelledby={many ? `${anchor}-tab-${i}` : undefined}
                hidden={many && sel !== i}
              >
                {blockHead && (
                  <h3 className="v2-from-sunnah" data-testid="from-sunnah">
                    {ANSWER[lang].fromSunnah}
                  </h3>
                )}
                {/* A HadeethEnc hadith's grade is in its box under the text, as its badge (reply 0048). */}
                {q.grade && !q.hadith && <span className="small">{q.grade}</span>}
                <MushafFrame
                  title={undefined}
                  ayah={q.kind === 'ayah' ? q.id : undefined}
                  meaning={
                    q.kind === 'ayah' && showEnglish
                      ? q.meaning
                        ? { text: q.meaning.text, lang: q.meaning.lang, ayah: q.text }
                        : q.text_en
                          ? { text: q.text_en, lang: 'en', ayah: q.text }
                          : null
                      : null
                  }
                >
                  {q.hadith ? (
                    <HadithText text={q.text} />
                  ) : q.kind === 'ayah' && ayahPos(q.id) ? (
                    // As its page of the Madinah mushaf (add-on 0072-add167): the sura's frame with its order and count in
                    // place of the cartouche on the frame's edge, and the ayah in its page's font where the reader has
                    // it, else the Complex's text in its Hafs font; the screen reader reads the text it read before.
                    <AyahMushaf
                      sura={ayahPos(q.id)![0]}
                      aya={ayahPos(q.id)![1]}
                      id={q.id}
                      fallback={q.text}
                      srText={q.text}
                      complexSource
                      className="sacred"
                      mark={(n) => <Mkp n={n} size={30} />}
                      label={suraTitle(q.ref)}
                      order={fmt(HOME[lang].suraOrder, { n: num(ayahPos(q.id)![0]) })}
                      count={fmt(t.ayatCount, { n: num(SURA_AYAT[ayahPos(q.id)![0]] ?? 0) })}
                    />
                  ) : (
                    <p className="sacred" lang="ar" dir="rtl">
                      {q.kind === 'ayah' ? (
                        <AyahEnd text={q.text}>
                          <Mkp n={arabicDigits(ayahOf(q.id))} size={30} />
                        </AyahEnd>
                      ) : (
                        q.text
                      )}
                    </p>
                  )}
                </MushafFrame>
                {/* Rule 1 (CLAUDE.md §3): the reference under the text; then the light source line (V2 rule 1). */}
                <div className="quote-meta">
                  {/* («حبر»: the tab over the ayah shown says it already, and its marker the number; the council of 25 December 2026) */}
                  {!(import.meta.env.VITE_THEME_INK === 'on' && up && many && q.kind === 'ayah') && (
                    <span className="ref" lang="ar">
                      {displayRef(q.ref, lang)}
                    </span>
                  )}
                  <div className="quote-links">
                    {/* the sheet has the text without HadeethEnc's explanation: never for one the source has incomplete */}
                    {!(q.hadith && incompleteHadith(q.hadith.id)) && (
                      <button type="button" className="text-link" onClick={() => onFullText(q)}>
                        {t.fullText}
                      </button>
                    )}
                    {q.kind === 'ayah' && (() => {
                      const m = q.id.match(/^quran:(\d{1,3}):(\d{1,3})$/)
                      return m ? (
                        <ReaderLink to={quranPath(Number(m[1]), Number(m[2]))} className="text-link">
                          {t.openInMushaf}
                        </ReaderLink>
                      ) : null
                    })()}
                  </div>
                </div>
                <SourceLine source={source} name={source === 'book239' || source === 'tawhid' || source === 'riyad' ? bookTitle(q.ref) : undefined} onOpen={(s, n) => openSource(s, n, q.url, q)} />
                {import.meta.env.VITE_THEME_INK === 'on' && up && q === shownQuote ? (
                  <>
                    <div className="cd-make-row">
                      <MakeCardsButton onClick={() => setCards(answerCards(res, question, lang, content, t))} />
                    </div>
                    {q.hadith && <HadithBox q={q} />}
                  </>
                ) : (
                  q.hadith && <HadithBox q={q} />
                )}
                {q.riyad && <RiyadQuoteBox q={q} />}
                {q.meaning && <MeaningBlock meaning={q.meaning} textEn={q.text_en} />}
                {showEnglish && !q.meaning && !q.hadith && q.text_en && (
                  <div className="section">
                    <p className="section-label">{q.kind === 'ayah' ? t.meaningAyah : t.meaningHadith}</p>
                    <p className="translation" lang="en" dir="ltr">
                      {q.text_en}
                    </p>
                  </div>
                )}
                {isShurutPassage(q.id) && <ShurutNote />}
                {/* Add-on 0072-add241 §1: nothing in the reader's language in the tafsir's place yet (ReviewedBox's own answer). */}
                {q.kind === 'ayah' && lang !== 'ar' && <TafsirPending id={q.id} text={q.tafsirExcerpt} />}
                {q.kind === 'ayah' && <TafsirBox q={q} answerId={anchor} onSource={(s, n, u) => openSource(s, n, u, q)} />}
                {/* «ترجمة فورية»'s result under al-Muyassar's Arabic (add-on 0072-add242 §2.4). */}
                {q.kind === 'ayah' && lang !== 'ar' && <InstantResult type="tafsir" id={ayahRef(q.id)} />}
                {/* No «بسّط لي» on a hadith: HadeethEnc's explanation, as stored, is in its box (reply 0048). */}
                {res.explain_mode === 'on_demand' && !q.hadith && !q.riyad && (
                  <ExplainBox
                    id={q.id}
                    sourceName={q.kind === 'ayah' ? t.tafsirMuyassar : displayRef(q.ref, lang)}
                    sourceUrl={q.kind === 'ayah' ? (muyassarUrl ?? q.url) : q.url}
                  />
                )}
                {q.kind === 'ayah' && <ReviewedBox id={q.id} sourceUrl={muyassarUrl ?? q.url} />}
              </section>
            )
          })}

          {hasExplanation && (
            <section className="section" aria-label={t.plainExplanation}>
              <p className="section-label">
                {t.plainExplanation}
                {res.machineTranslated && <span className="badge badge-mt">{untested ? t.badgeMTUntested : t.badgeMT}</span>}
              </p>
              <p className="explanation" lang={ansLang} dir={ansDir}>
                {res.explanation.map((s, i) => (
                  <SentenceText key={i} s={s} quotes={res.quotes} anchor={anchor} />
                ))}
              </p>
              {/* The answer's own sentences in the device's voice (add-on 0072-add14 §2), never an ayah or a hadith. */}
              <ListenText text={res.explanation.map((s) => s.text).join(' ')} lang={ansLang} role="answer" guard={sacredOf(res.quotes)} />
              {res.tafsir && res.tafsir.length > 0 && (
                <p className="small">
                  {t.tafsirFrom}:{' '}
                  {res.tafsir.map((x, i) => (
                    <span key={`${i}-${x.ref}`}>
                      {i > 0 && countSepOf(lang)}
                      <a href={x.url} target="_blank" rel="noopener noreferrer">
                        {displayRef(x.ref, lang)}
                      </a>
                    </span>
                  ))}
                </p>
              )}
              <p className="small">{t.generatedTag}</p>
            </section>
          )}

          {/* «إن أردت تفصيلًا أكثر فاسأل هنا، أو ارجع إلى…» (add-on 0072-add157 §4.2) in the place of «للاستزادة» (c08):
              the three bodies of source د, and the reader's country's checked official body. */}
          <MoreHelp />

          {/* «اصنع كروت» (add-on 0072-add30 §1): the answer's texts as a set of cards. */}
          {!(import.meta.env.VITE_THEME_INK === 'on' && up) && (
            <div className="cd-make-row">
              <MakeCardsButton onClick={() => setCards(answerCards(res, question, lang, content, t))} />
            </div>
          )}

          <div className="v2-actions-row">
            {P ? (
              <>
                {P.save}
                <HowFoundButton onClick={onHowFound} />
              </>
            ) : (
              <HowFoundButton onClick={onHowFound} />
            )}
            <span className="v2-flex" />
            <button type="button" className="v2-act" onClick={doCopy} aria-label={copied ? a.copied : a.copy} aria-live="polite">
              {copied ? <IconCheck /> : <IconCopy />}
            </button>
            <button type="button" className="v2-act" aria-pressed={rated} aria-label={rated ? a.thanks : a.useful} onClick={() => setRated(true)}>
              <IconThumbUp />
            </button>
            {/* «Not helpful» opens the existing report sheet: what is wrong, for which text. */}
            <button type="button" className="v2-act" aria-label={a.notUseful} aria-haspopup="dialog" onClick={() => onReport(res.quotes)}>
              <IconThumbDown />
            </button>
          </div>
        </div>
      </article>
      <p className="disclaimer">{t.disclaimer}</p>
      <SourceSheet open={!!src} onClose={() => setSrc(null)} source={src?.key ?? null} name={src?.name} url={src?.url} loc={src?.loc} />
      <CardsSheet open={!!cards} onClose={() => setCards(null)} deck={cards} />
    </>
  )
}

export function ReferralCard({ res }: { res: ReferralResponse }) {
  const { t } = useI18n()
  const button = (
    <a className="btn btn-primary" href={res.link || ALIFTA_URL} target="_blank" rel="noopener noreferrer">
      <span>{t.referralButton}</span>
      <IconExternal />
    </a>
  )
  if (res.disputed) return <DisputedCard res={res} />
  // A level C (add-on 0072-add158 §1.3): the published fatwas of our index on the matter, each verbatim; one is drawn as
  // the personal case's fatwa is, several under «أقوال أهل العلم في المسألة», each under its own title.
  const fatwas = res.fatwas?.length ? res.fatwas : res.fatwa ? [res.fatwa] : []
  if (res.evidence?.length || fatwas.length) {
    // Reply 0071 §4.4 (0069-add6 §2): the referral, then the texts its general ruling rests on with their references,
    // and (reply 0072 item 13, fix «fatwa-ref») a published fatwa on a similar general question, verbatim with its
    // scholar and its page; then «your case may differ» (a personal case only) and the authority. Nothing generated,
    // and no ruling on the case.
    return (
      <article className="card" aria-label={t.referralTitle}>
        <div className="badges">
          <span className="badge">{levelLabel(t, res.level)}</span>
          <DemoBadge />
        </div>
        <p className="card-title">{t.referralTitle}</p>
        <p className="card-body">{t.referralBody}</p>
        {res.evidence?.length ? (
          <>
            <p className="section-label">{t.referralEvidenceTitle}</p>
            <DisputedQuotes quotes={res.evidence} />
          </>
        ) : null}
        {fatwas.length === 1 && <FatwaBlock fatwa={fatwas[0]} />}
        {fatwas.length > 1 && <FatwaList fatwas={fatwas} />}
        {res.level === 'D' && <p className="card-body">{t.referralEvidenceNote}</p>}
        {button}
        <MoreHelp />
      </article>
    )
  }
  return (
    <article className="card card-center" aria-label={t.referralTitle}>
      <div className="badges">
        <span className="badge">{levelLabel(t, res.level)}</span>
        <DemoBadge />
      </div>
      <IconLock />
      <p className="card-title">{t.referralTitle}</p>
      <p className="card-body">{t.referralBody}</p>
      {button}
    </article>
  )
}

/** Rule 11 with all its texts (add-on 0072-add157 §4.1, fix «all-evidence»): the fixed sentence, the matter's ayat and
 *  hadiths with their references and grades, then the scholars' published fatwas each verbatim under its own title with
 *  its scholar, number and page; nothing generated, nothing chosen. Then the end line (§4.2). An answer card (`v` 2) or
 *  the disputed referral of the apps before it. */
export function DisputedCard({ res }: { res: AnswerResponse | ReferralResponse }) {
  const { t, lang } = useI18n()
  const a = ANSWER[lang]
  const quotes = res.quotes ?? []
  const fatwas = res.fatwas ?? []
  const message = res.message || t.disputedText
  return (
    <article className="card" aria-label={message} data-testid="disputed-card">
      <div className="badges">
        <span className="badge badge-level">{levelLabel(t, res.level)}</span>
        <DemoBadge />
      </div>
      <DisputedBadge message={message} />
      {quotes.length > 0 && (
        <>
          <p className="section-label">{a.disputedEvidence}</p>
          <DisputedQuotes quotes={quotes} />
        </>
      )}
      {fatwas.length > 0 && <FatwaList fatwas={fatwas} />}
      <p className="card-body">{t.referralBody}</p>
      <MoreHelp />
    </article>
  )
}

/** The scholars' published fatwas on a matter (add-ons 0072-add157 §4.1, 0072-add158 §1.3), each verbatim under its own
 *  title, with its scholar, number and page; in the order given, none preferred. */
function FatwaList({ fatwas }: { fatwas: FatwaQuote[] }) {
  const { t, lang } = useI18n()
  return (
    <>
      <p className="section-label">{ANSWER[lang].disputedViews}</p>
      {lang !== 'ar' && t.referralFatwaInArabic && <p className="card-body">{t.referralFatwaInArabic}</p>}
      {fatwas.map((f) => (
        <FatwaBlock key={f.id} fatwa={f} titled />
      ))}
    </>
  )
}

/** A published fatwa under a referral (reply 0072 item 13; 0069-add6 §2 ب): its question and answer as D1 holds them
 *  (the site's own words, line breaks kept, its font's private marks not drawn), in Arabic in every language; then the
 *  scholar, the site's own number where it shows one, and its page. Nothing of ours is written in it. `titled`: one of
 *  a disputed matter's fatwas (add-on 0072-add157 §4.1), under the site's own title, its answer folded to a few lines
 *  until «اقرأ المزيد» (the text whole, only folded). */
function FatwaBlock({ fatwa, titled = false }: { fatwa: FatwaQuote; titled?: boolean }) {
  const { t, lang } = useI18n()
  const [open, setOpen] = useState(!titled)
  const scholar = fatwa.site === 'binbaz.org.sa' ? t.referralFatwaBinbaz : fatwa.site === 'binothaimeen.net' ? t.referralFatwaOthaimeen : fatwa.scholar
  return (
    <section className="section ref-fatwa" aria-label={titled ? fatwa.title : t.referralFatwaTitle}>
      {titled ? (
        <p className="ref-fatwa-name" lang="ar" dir="rtl">
          {fatwa.title}
        </p>
      ) : (
        <>
          <p className="section-label">{t.referralFatwaTitle}</p>
          {lang !== 'ar' && t.referralFatwaInArabic && <p className="card-body">{t.referralFatwaInArabic}</p>}
        </>
      )}
      <div className="segment-box">
        <p className="ref-fatwa-label">{t.referralFatwaQuestion}</p>
        <p className="ref-fatwa-text" lang="ar" dir="rtl">
          <StoredText text={fatwa.question} />
        </p>
        <p className="ref-fatwa-label">{t.referralFatwaAnswer}</p>
        <p className={`ref-fatwa-text${open ? '' : ' is-clamped'}`} lang="ar" dir="rtl">
          <StoredText text={fatwa.answer} />
        </p>
        {!open && (
          <button type="button" className="text-link" onClick={() => setOpen(true)}>
            {ANSWER[lang].readMore}
          </button>
        )}
      </div>
      <div className="quote-meta">
        <span className="ref">
          {scholar}
          {fatwa.number ? ` · ${t.referralFatwaNumber.replace('{n}', digitsIn(fatwa.number, lang))}` : ''}
        </span>
        <a className="text-link" href={fatwa.url} target="_blank" rel="noopener noreferrer">
          {t.referralFatwaLink}
        </a>
      </div>
    </section>
  )
}

/** The abstain (rule 3): its fixed text and the authority's link, as they are. With the fix «clarify»'s parts in the
 *  reply (add-ons 0072-add262, 0072-add265) and a way to ask, they follow under it (v2/answer/Clarify.tsx); without them
 *  (an older worker, the fix off, nothing usable), the card is the same as before, element for element. */
export function AbstainCard({ link, res, onAsk, busy }: { link: string; res?: AbstainResponse; onAsk?: ClarifyAsk; busy?: boolean }) {
  const { t } = useI18n()
  const view = onAsk ? clarifyView(res) : null
  return (
    <article className="card" aria-label={t.abstainTitle}>
      <div className="badges">
        <span className="badge">{t.abstainTitle}</span>
        <DemoBadge />
      </div>
      <p className="card-body-strong">{t.abstainBody}</p>
      <p className="card-body">{t.abstainHint}</p>
      <a className="text-link" href={link || ALIFTA_URL} target="_blank" rel="noopener noreferrer">
        {t.abstainButton}
      </a>
      {view && onAsk && <ClarifyParts view={view} onAsk={onAsk} busy={busy} />}
    </article>
  )
}

// The connection and limits card (ErrorCard.tsx): App.tsx shows it with no file to load, also with no connection.
export { ErrorCard } from './ErrorCard'
