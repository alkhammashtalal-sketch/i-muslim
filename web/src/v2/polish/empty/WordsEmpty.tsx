// «كلمات القرآن» (/today/words) while its source has not arrived (B9 item 4; board v3-m4 and the 20:40 addendum §3),
// behind VITE_POLISH_EMPTY: the banner with «ينتظر بيانات المجمع», the ayah's reference, one phrase of the ayah in the
// frame, each word a button; under it the word chosen, the quiet ornament (art/divider.png) and «تظهر المعاني بعد وصول
// بيانات مجمع الملك فهد», and the meanings' source line. No meaning of our own anywhere: the meanings stay locked behind
// WORD_MEANINGS_SOURCE (flags.ts), and the screen with them (WordByWord.tsx) shows only once the data is there. The words
// are our Quran text letter for letter (words-sample.ts); before it is read, the frame waits empty.
// Motion (motion-premium.md): the word pressed takes a gold frame, and the panel under it rises on a light spring.
import { useEffect, useState } from 'react'
import { useI18n } from '../../../i18n'
import { getAyah } from '../../../quran/api'
import { useTools } from '../../daily/ToolParts'
import { num } from '../../daily/format'
import { useSuras } from '../../reading/useSuraNames'
import { Divider, PremiumPage } from './PremiumPage'
import { EMPTY_TEXT } from './strings-empty'
import { phraseFrom, WORDS_SAMPLE } from './words-sample'

export default function WordsEmpty() {
  const { lang } = useI18n()
  const { s } = useTools()
  const E = EMPTY_TEXT[lang]
  const suras = useSuras()
  const [words, setWords] = useState<string[] | null>(null)
  const [sel, setSel] = useState<number | null>(null)
  useEffect(() => {
    let alive = true
    getAyah(WORDS_SAMPLE.sura, WORDS_SAMPLE.aya).then(
      (r) => alive && setWords(r?.text ? phraseFrom(r.text, WORDS_SAMPLE.from) : []),
      () => alive && setWords([]),
    )
    return () => {
      alive = false
    }
  }, [])
  const name = suras?.find((x) => x.n === WORDS_SAMPLE.sura)?.name
  const chosen = words && words.length ? words[sel ?? words.length - 1] : null
  return (
    <PremiumPage title={s.wordsTitle} testId="words-empty" pill={<span className="pe-tag" data-testid="words-waiting">{E.waiting}</span>}>
      {name && (
        <p className="pe-ref" lang="ar" dir="rtl">
          {name} {num(WORDS_SAMPLE.aya, 'ar')}
        </p>
      )}
      <section className="pe-frame" aria-label={s.wordsTitle}>
        <div className="pe-words" lang="ar" dir="rtl" data-testid="words-sample">
          {(words ?? []).map((w, i) => (
            <button key={i} type="button" className="pe-word" aria-pressed={chosen !== null && (sel ?? words!.length - 1) === i} onClick={() => setSel(i)}>
              {w}
            </button>
          ))}
        </div>
        <p className="pe-tap">{E.tapWord}</p>
      </section>
      <section key={sel ?? -1} className={sel === null ? 'pe-panel' : 'pe-panel pe-spring'} aria-live="polite" data-testid="words-panel">
        {chosen && (
          <p className="pe-wd" lang="ar" dir="rtl">
            {chosen}
          </p>
        )}
        <Divider />
        <p className="pe-later" data-testid="words-later">
          {E.meaningsLater}
        </p>
        <p className="pe-src">
          <span>{s.wordsTitle}</span>
          <span className="pe-dot" aria-hidden="true">
            ·
          </span>
          <span>{E.complex}</span>
        </p>
      </section>
    </PremiumPage>
  )
}
