// Word meanings (reply 0032 D-11; board WordByWord): the whole screen stays off (WORD_MEANINGS_SOURCE) until Talal's
// registration with the King Fahd Quran Complex brings the data. No data from any other source: the tests put their
// own sample on window.__wordMeaningsTest before the page loads, and only then does the screen render.
import { lazy, Suspense, useEffect } from 'react'
import { navigate } from '../../../quran/route'
import { InStyle } from '../../in-style'
import { WORD_MEANINGS_SOURCE } from '../flags'
import { SourceLine, ToolHead, useTools } from '../ToolParts'

export type WordSample = { ref: string; words: { ar: string; meaning: string }[] }
const testSample = () => (globalThis as { __wordMeaningsTest?: WordSample }).__wordMeaningsTest

/** True when the screen may show: the source is on, or a test supplied its sample. */
export const wordsAvailable = () => WORD_MEANINGS_SOURCE === 'on' || !!testSample()

// Until then, in a build with VITE_POLISH_EMPTY=on only, the premium design's waiting page (relay/w1/topics/
// empty-screens-premium.md B9 item 4; polish/empty/WordsEmpty.tsx): our ayah's words and «تظهر المعاني بعد وصول بيانات
// مجمع الملك فهد», no meaning. Off, the branch is dead code and not in the build, and the address opens the home page (HomeInstead).
const Waiting = import.meta.env.VITE_POLISH_EMPTY === 'on' ? lazy(() => import('../../polish/empty/WordsEmpty')) : null
// The same page in «حبر» (theme/words/WordsInk.tsx), in a build with VITE_THEME_INK=on too; in any other it is null (v2/in-style.tsx).
const WordsInk = import.meta.env.VITE_THEME_INK === 'on' && import.meta.env.VITE_POLISH_EMPTY === 'on' ? lazy(() => import('../../../theme/words/WordsInk')) : null

/** Nothing in the app leads here while the source is off; an old or typed address opens the home page instead of a page
 *  with nothing on it (final-review-1224 أ4.5). */
function HomeInstead() {
  useEffect(() => navigate('/', { replace: true }), [])
  return null
}

export function WordByWord() {
  const { s } = useTools()
  const sample = testSample()
  if (import.meta.env.VITE_POLISH_EMPTY === 'on' && Waiting && !wordsAvailable()) {
    const page = (
      <Suspense fallback={null}>
        <Waiting />
      </Suspense>
    )
    return WordsInk ? <InStyle ink={<WordsInk />} ornate={page} /> : page
  }
  if (!wordsAvailable() || !sample) return <HomeInstead />
  return (
    <>
      <ToolHead title={s.wordsTitle} />
      <main id="main" className="tool scroll">
        <section className="tool-card pad" data-testid="words">
          <div className="tool-row-head">
            <span className="t" lang="ar">
              {sample.ref}
            </span>
            <span className="lines-pending">{s.wordsPending}</span>
          </div>
          <div className="words-row" lang="ar" dir="rtl">
            {sample.words.map((w, i) => (
              <span key={i}>
                <span className="ar">{w.ar}</span>
                <span className="m">{w.meaning}</span>
              </span>
            ))}
          </div>
          <p className="tool-note" style={{ marginTop: 10 }}>
            {s.wordsNote}
          </p>
          <SourceLine name={s.mushafText} detail={s.ekfu} />
        </section>
      </main>
    </>
  )
}
