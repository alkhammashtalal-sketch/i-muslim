import { useEffect, useRef, type CSSProperties } from 'react'
import type { Meaning } from '../../../shared/api'
import { Sheet } from '../components/Sheet'
import { useI18n } from '../i18n'
import { namedTranslator } from './meaning-credit'
import type { WordMeanings } from './word-meanings'
import { contentDir } from '../v2/lang/served'
import { useSwipe } from '../paging/useSwipe'
import { fmt, numFmt } from './format'
import { pieces, RULES, useSplitAgrees, wordRules, type Span } from './tajweed'
import { useWordAudio } from './word-audio'
import { addMushafFont, mushafFamily, READER_MUSHAF } from './uthmani'
import { WORD } from './word-strings'

type Props = {
  open: boolean
  sura: number
  aya: number
  /** The Complex's Uthmanic words of the ayah, and the one shown. */
  words: string[]
  index: number
  /** The ayah's tajweed spans (null: its letters did not agree with QUL's, so no colours). */
  spans: Span[] | null | undefined
  /** The words' meanings (word-meanings.ts): in the reader's language from QUL or Quran Foundation, else in English
   *  (null: none for this language or ayah). */
  meanings: WordMeanings | null | undefined
  /** The ayah's human meaning in the reader's language (QuranEnc or the Ayat archive), shown beside English words. */
  ayahMeaning?: Meaning | null
  onIndex: (i: number) => void
  onClose: () => void
}

/** A word in the Complex's Uthmanic Hafs, coloured by its tajweed: pieces of the word itself, joined exactly. */
export function TajweedWord({ word, spans, w, className }: { word: string; spans: Span[] | null | undefined; w: number; className?: string }) {
  return (
    <span className={className}>
      {pieces(word, spans ?? undefined, w).map((p, i) =>
        p.rule === null ? (
          p.text
        ) : (
          <span key={i} className="tj" style={{ color: RULES[p.rule].color }} data-rule={RULES[p.rule].key}>
            {p.text}
          </span>
        ),
      )}
    </span>
  )
}

/** «English» in the interface language (the word meaning's language where no source has the reader's). */
function englishName(lang: string) {
  try {
    return new Intl.DisplayNames([lang], { type: 'language' }).of('en') ?? 'English'
  } catch {
    return 'English'
  }
}

/** The word sheet (add-on 0072-add66 §2), over the ayah sheet: the word in the Complex's Uthmanic script coloured by its
 *  tajweed with each rule's name, its meaning word by word in the reader's language where a source has it (never a
 *  machine translation), «السابق» and «التالي» between the ayah's words (add54), the source line and the line on the two
 *  scripts. Closing it returns to the ayah sheet. «استمع» for the word is Quran Foundation's recording of it through our
 *  Worker (word-audio.ts), and is not there at all until that is served (add-on 0072-add72 §3); the Quran is never read
 *  by a machine voice. The word itself is not read by
 *  VoiceOver (add66: no machine reading of the ayat); its place, rules and meaning are. */
export function WordSheet({ open, sura, aya, words, index, spans, meanings, ayahMeaning, onIndex, onClose }: Props) {
  const { lang, t } = useI18n()
  const s = WORD[lang]
  const num = numFmt(lang)
  const body = useRef<HTMLDivElement>(null)
  const m = words.length
  const i = Math.min(Math.max(index, 0), Math.max(m - 1, 0))
  const word = words[i] ?? ''
  const rules = wordRules(spans ?? undefined, i)
  const meaning = meanings?.words[i] ?? null
  const english = !!meanings?.english
  const mLang = meanings?.lang ?? lang
  // Beside an English word, the whole ayah's meaning in the reader's language, by a person (never a machine).
  const beside = english && ayahMeaning?.text && ayahMeaning.lang !== 'en' ? ayahMeaning : null
  const hasPrev = i > 0
  const hasNext = i < m - 1
  const go = (k: 1 | -1) => {
    const j = i + k
    if (j >= 0 && j < m) onIndex(j)
  }
  useSwipe(body, go, open)
  const listen = useWordAudio(sura, aya, i, open, useSplitAgrees(sura, aya, open))
  useEffect(() => {
    if (open) addMushafFont(READER_MUSHAF)
  }, [open])
  const font = { '--mushaf-font': `'${mushafFamily(READER_MUSHAF)}'` } as CSSProperties
  const rtl = typeof document !== 'undefined' && document.documentElement.dir === 'rtl'
  const n = (k: number) => num(k)

  return (
    <Sheet open={open} onClose={onClose} title={fmt(s.title, { n: n(i + 1), m: n(m) })}>
      <div ref={body} className="word-sheet" data-testid="word-sheet" data-word={i}>
        <p className="word-big mushaf-uthmani-word" lang="ar" dir="rtl" style={font} aria-hidden="true" data-testid="word-text">
          <TajweedWord word={word} spans={spans} w={i} />
        </p>
        {rules.length > 0 && (
          <section className="word-rules" aria-label={s.rules}>
            <ul>
              {rules.map((r) => (
                <li key={r.key} data-rule={r.key}>
                  <span className="tj-swatch" style={{ background: r.color }} aria-hidden="true" />
                  <span lang="ar" dir="rtl">
                    {r.ar}
                  </span>
                  {lang !== 'ar' && (
                    <span className="small word-rule-latn" lang="en" dir="ltr">
                      {r.latn}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
        {spans === null && <p className="small word-note">{s.noColors}</p>}
        {listen.available && (
          <button type="button" className="btn word-listen" onClick={listen.play} data-testid="word-listen">
            {s.listen}
          </button>
        )}
        {meaning && (
          <section className="word-meaning" aria-labelledby="word-meaning-h">
            <h3 className="rd-section-title" id="word-meaning-h">
              {s.meaning}
              {english && (
                <>
                  {' · '}
                  <bdi data-testid="word-meaning-lang">{englishName(lang)}</bdi>
                </>
              )}
            </h3>
            <p className="translation" lang={mLang} dir={contentDir(mLang)} data-testid="word-meaning" data-by={meanings?.by}>
              {meaning}
            </p>
            <p className="small word-credit" data-testid="word-meaning-credit">
              {meanings?.by === 'qf' ? (
                <>
                  {s.meaningByQf}{' '}
                  <bdi dir="ltr" lang="en">
                    Quran Foundation
                  </bdi>
                </>
              ) : (
                s.meaningBy
              )}
            </p>
          </section>
        )}
        {meaning && beside && (
          <section className="word-meaning word-ayah-meaning" aria-labelledby="word-ayah-meaning-h" data-testid="word-ayah-meaning">
            <h3 className="rd-section-title" id="word-ayah-meaning-h">
              {t.meaningMine}
            </h3>
            <p className="translation" lang={beside.lang} dir={contentDir(beside.lang)}>
              {beside.text}
            </p>
            {namedTranslator(beside) && (
              <p className="small word-credit">
                <bdi>{namedTranslator(beside)}</bdi>
              </p>
            )}
          </section>
        )}
        <div className="word-nav" role="group">
          <button type="button" className="btn word-prev" aria-disabled={!hasPrev} aria-label={hasPrev ? fmt(s.prevLabel, { n: n(i), m: n(m) }) : s.prev} onClick={() => go(-1)} data-testid="word-prev">
            <span aria-hidden="true">{rtl ? '→' : '←'}</span> {s.prev}
          </button>
          <button type="button" className="btn word-next" aria-disabled={!hasNext} aria-label={hasNext ? fmt(s.nextLabel, { n: n(i + 2), m: n(m) }) : s.next} onClick={() => go(1)} data-testid="word-next">
            {s.next} <span aria-hidden="true">{rtl ? '←' : '→'}</span>
          </button>
        </div>
        <div className="word-foot">
          <p className="small word-source" data-testid="word-source">
            {s.source}
          </p>
          <p className="small word-same">{s.sameReading}</p>
          {spans && spans.length > 0 && <p className="small word-credit">{s.tajweedBy}</p>}
        </div>
        <button type="button" className="rd-secondary word-back" onClick={onClose} data-testid="word-back">
          {s.back}
        </button>
      </div>
    </Sheet>
  )
}
