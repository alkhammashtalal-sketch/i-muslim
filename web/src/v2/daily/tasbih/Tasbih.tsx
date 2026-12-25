// Tasbih (reply 0032 D-6; boards Tasbih and TasbihN): count by tapping the circle or anywhere on the screen; a limit
// of 33, 100 or none; a vibration where the browser has one (iOS Safari has no navigator.vibrate), and the Taptic
// Engine in the iOS/Android app (@capacitor/haptics, reply 0033 §ب3, web/src/native/haptics.ts); everything kept on
// the device. The words are cut at run time from sahih hadiths (data/tasbih-after-prayer.json: 5475 and 10947), and
// «بعد الصلاة» follows hadith 10948 word for word: 33, 33, 33, then the hundredth once, the counter moving on by
// itself (Talal 22:58: «طيب والعداد حطه حتى مع التسبيح»).
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import data from '../../../../../data/tasbih-after-prayer.json'
import { getToolHadith, type ToolHadith } from '../api'
import { Failed, HadithBlock, Loading, ToolHead, useTools } from '../ToolParts'
import { fill } from '../strings-tools'
import { isDotZero, loadTasbih, TASBIH_HADITHS, TASBIH_KEY, tasbihSteps, tasbihTap, tasbihWords, type Limit, type TasbihSaved } from './tasbih-model'
import { buzz as feel, canBuzz } from '../../../native/haptics'
import { platform } from '../../../native/platform'
import { TasbihLockSession } from '../../../native/TasbihLockSession'
import { langMeta } from '../../../i18n'
import { deviceStorage } from '../../../storage/device'
import { DhikrSay } from '../mawaqif/DhikrSay'
import { useSayFiles } from '../mawaqif/say-load'
import { sayLine } from '../mawaqif/say-model'
import { COVER_RECHECK, coverWatch } from '../../nav/useBarAutoHide'
import { ArtRing, IN_RING } from '../../ornament/ArtKit'
import { InStyle } from '../../in-style'

type Saved = TasbihSaved
const KEY = TASBIH_KEY
const load = loadTasbih

export const canVibrate = canBuzz

// The premium design (relay/w1/topics/tasbih-premium.md B11), in a build with VITE_POLISH_TASBIH=on only: the painted
// header, the ring with its 33 dots, the focus mode (polish/tasbih/TasbihPremium.tsx). Off, the branch is dead code and
// its chunk is not in the build (as VITE_POLISH_G1, polish/flag.ts); the count, its storage and the words are the same.
const Premium = import.meta.env.VITE_POLISH_TASBIH === 'on' ? lazy(() => import('../../polish/tasbih/TasbihPremium')) : null
// «حبر» (relay/w1/topics/design-system-ink.md; the board tasbih.png of all-pages-1224): the same count in the reader's other
// style, in a build with VITE_THEME_INK=on beside it. Off, the literal null, as above.
const TasbihInk = import.meta.env.VITE_THEME_INK === 'on' && import.meta.env.VITE_POLISH_TASBIH === 'on' ? lazy(() => import('../../../theme/tasbih/TasbihInk')) : null

const ZERO = { fontSize: '9.5rem', lineHeight: 0.41 } as const

export function Tasbih() {
  if (import.meta.env.VITE_POLISH_TASBIH === 'on' && Premium) {
    const ornate = (
      <Suspense fallback={null}>
        <Premium />
      </Suspense>
    )
    return TasbihInk ? <InStyle ink={<TasbihInk />} ornate={ornate} /> : ornate
  }
  return <TasbihBefore />
}

function TasbihBefore() {
  const { lang, s, num } = useTools()
  const [st, setSt] = useState<Saved>(load)
  const [texts, setTexts] = useState<Record<string, ToolHadith> | null>(null)
  const [error, setError] = useState(false)
  const mainRef = useRef<HTMLElement>(null)
  useEffect(() => {
    try {
      deviceStorage.setItem(KEY, JSON.stringify(st))
    } catch {}
    // The iOS widget «المسبحة» counts the same (reply 0046).
    window.dispatchEvent(new Event('muslim:widgets'))
  }, [st])
  // Counted on the widget while this screen stayed open: the app reads the widget's count back when it comes to the
  // front (web/src/native/widget-data.ts syncWidgets), and the screen takes it, so its next tap adds to it.
  useEffect(() => {
    const reload = () => setSt(load())
    window.addEventListener('muslim:tasbih', reload)
    return () => window.removeEventListener('muslim:tasbih', reload)
  }, [])

  const fetchAll = useCallback(() => {
    setError(false)
    Promise.all(TASBIH_HADITHS.map((id) => getToolHadith(id, lang))).then(
      (rows) => setTexts(Object.fromEntries(rows.map((r) => [r.id, r]))),
      () => setError(true),
    )
  }, [lang])
  useEffect(fetchAll, [fetchAll])

  // The words, with the source's own diacritics, cut from the hadith texts (tasbih-model.ts, shared with the widgets).
  const words = useMemo(() => (texts ? tasbihWords(texts) : []), [texts])
  const steps = useMemo(
    () => (texts ? tasbihSteps(texts) : []),
    [texts],
  )

  // Add-on 0072-add266: outside Arabic, each word's reading (and the current one's meaning) under its Arabic
  const say = useSayFiles()
  const sayOf = (k: string) => (say ? sayLine(k, say).say : null)
  // «بعد الصلاة» is drawn once the hadiths are in, and moves as the fonts and the readings come: the floating bar looks
  // again whether it stands over it whenever a part of the page changes size (item 7). The page's parts are watched, not
  // main#main.scroll: a scrolling box of fixed size, its size never changes when its content arrives. Watching starts
  // with each new content (its first report is the recheck), so a page reached inside the app, its fonts in, the app's
  // own start-up rechecks long spent, is looked at too.
  useEffect(() => {
    const parts = [...(mainRef.current?.children ?? [])].map((el) => coverWatch(el))
    window.dispatchEvent(new Event(COVER_RECHECK))
    return () => parts.forEach((off) => off())
  }, [texts, error, say])
  const currentKey = st.after ? `tasbih:s${st.step}` : st.word < words.length ? `tasbih:w${st.word}` : null
  const limit = st.after ? (steps[st.step]?.count ?? 33) : st.limit
  const current = st.after ? (steps[st.step]?.label ?? steps[st.step]?.words) : st.word < words.length ? words[st.word] : st.custom
  const tap = useCallback(() => {
    setSt((v) => {
      // After the prayer: 33, 33, 33, then the hundredth, each step moving on by itself; a free count stays full at its
      // limit and starts again at one (tasbih-model.ts tasbihTap, shared with the premium design).
      const r = tasbihTap(v, steps)
      if (r.buzz && v.vibrate && canVibrate()) feel(r.buzz)
      return r.v
    })
  }, [steps])

  // A tap anywhere on the screen counts, except on another control.
  const onScreenTap = (e: React.MouseEvent) => {
    const el = e.target as HTMLElement
    if (el.closest('button, a, input, [role="switch"], [role="tab"], dialog')) return
    tap()
  }
  const reset = () => setSt((v) => ({ ...v, n: 0, step: 0 }))
  const p = limit ? Math.min(1, st.n / limit) : 0
  const afterDone = st.after && st.step === steps.length - 1 && st.n >= (steps[st.step]?.count ?? 1)

  const counter = (
    <button
      type="button"
      className="tasbih-ring"
      style={{ ['--p' as string]: String(p), ...(import.meta.env.VITE_ART_KIT === 'on' ? IN_RING : null) }}
      onClick={(e) => (e.stopPropagation(), tap())}
      aria-label={limit ? fill(s.countAria, { n: num(st.n), of: num(limit) }) : num(st.n)}
      data-testid="tasbih-ring"
    >
      {/* the lone Arabic zero is a small dot in the font: drawn larger, so it reads as «٠» (tasbih-premium.md item 4) */}
      {/* the lone Arabic zero («٠», «۰») is a speck in the font (tasbih-premium.md item 4): drawn at nearly three
          times the size, on a line no taller than the digits', so it reads as a zero and the ring keeps its
          layout (inline, not in tools.css: the first screen's style sheet is at its budget, add160 §ب12) */}
      {isDotZero(num(st.n)) ? (
        <span className="n is-zero" style={ZERO}>
          {num(st.n)}
        </span>
      ) : (
        <span className="n">{num(st.n)}</span>
      )}
      {limit ? <span className="of">{fill(s.ofN, { n: num(limit) })}</span> : null}
    </button>
  )

  return (
    <>
      <ToolHead title={s.tasbihTitle} />
      <main id="main" ref={mainRef} className="tool scroll" onClick={onScreenTap}>
        {error ? (
          <Failed onRetry={fetchAll} />
        ) : !texts ? (
          <Loading />
        ) : (
          <>
            <section className="tool-card pad">
              <div role="group" aria-label={s.wordsGroup} className="tool-chips">
                {words.map((w, i) => (
                  <button key={i} type="button" className="tool-chip" lang="ar" aria-pressed={!st.after && st.word === i} onClick={() => setSt((v) => ({ ...v, after: false, word: i, n: 0 }))}>
                    {w}
                    {sayOf(`tasbih:w${i}`) && (
                      <span className="tool-chip-say" lang={sayOf(`tasbih:w${i}`)!.lang} dir="ltr" data-testid="chip-say">
                        {sayOf(`tasbih:w${i}`)!.text}
                      </span>
                    )}
                  </button>
                ))}
                <button type="button" className="tool-chip" aria-pressed={!st.after && st.word === words.length} onClick={() => setSt((v) => ({ ...v, after: false, word: words.length, n: 0 }))}>
                  {s.customDhikr}
                </button>
              </div>
              {!st.after && st.word === words.length && (
                <p>
                  <input
                    className="tool-field"
                    value={st.custom}
                    maxLength={80}
                    placeholder={s.customPlaceholder}
                    aria-label={s.customDhikr}
                    onChange={(e) => setSt((v) => ({ ...v, custom: e.target.value }))}
                  />
                </p>
              )}
              <p className="tasbih-word" lang="ar" dir="rtl" data-testid="tasbih-word">
                {current || ' '}
              </p>
              {/* the steps after the prayer: their words' meaning is the hadith's translation at the screen's end */}
              {currentKey && <DhikrSay files={say} k={currentKey} meaning={!st.after} />}
              {import.meta.env.VITE_ART_KIT === 'on' ? <ArtRing>{counter}</ArtRing> : counter}
              <p className="tool-note" style={{ textAlign: 'center', margin: '8px 0 12px' }}>
                {s.tapHint}
              </p>
              {!st.after && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <div role="tablist" className="tool-seg" style={{ flex: '1 1 12rem' }}>
                    {([33, 100, 0] as Limit[]).map((l) => (
                      <button key={l} type="button" role="tab" aria-selected={st.limit === l} onClick={() => setSt((v) => ({ ...v, limit: l, n: 0 }))}>
                        {l ? num(l) : s.limitNone}
                      </button>
                    ))}
                  </div>
                  <button type="button" className="tool-btn" onClick={reset}>
                    {s.reset}
                  </button>
                </div>
              )}
            </section>

            {/* the floating bar steps aside while this card stands in its place (tasbih-premium.md item 7; useBarAutoHide.ts) */}
            <section className="tool-card pad tasbih-after">
              <h2>{s.afterPrayer}</h2>
              <div className="tasbih-steps">
                {steps.map((x, i) => (
                  <span key={i} aria-current={st.after && st.step === i ? 'step' : undefined}>
                    <span className="w" lang="ar" dir="rtl">
                      {x.label ?? x.words}
                    </span>
                    {sayOf(`tasbih:s${i}`) && (
                      <span className="tool-muted tasbih-step-say" lang={sayOf(`tasbih:s${i}`)!.lang} dir="ltr">
                        {sayOf(`tasbih:s${i}`)!.text}
                      </span>
                    )}
                    <span className="tool-muted">{st.after && st.step === i ? `${num(st.n)}/${num(x.count)}` : num(x.count)}</span>
                  </span>
                ))}
              </div>
              <p className="tool-note" style={{ margin: '10px 0' }}>
                {s.autoNext}
              </p>
              <button type="button" className="tool-btn" aria-pressed={st.after} onClick={() => setSt((v) => ({ ...v, after: !v.after, step: 0, n: 0 }))} data-testid="after-prayer">
                {st.after ? (afterDone ? s.done : s.reset) : s.afterPrayer}
              </button>
              {/* The session on the iPhone's Lock Screen and Dynamic Island (add-on 0072-add19 §3). */}
              {platform() === 'ios' && <TasbihLockSession lang={lang} texts={texts} rtl={langMeta(lang).dir === 'rtl'} />}
            </section>

            <div className="tool-row-head" style={{ padding: '0 4px', margin: 0 }}>
              <span className="tool-muted">{s.todayTotal}</span>
              <span style={{ fontWeight: 600 }} data-testid="tasbih-total">
                {fill(s.tasbihUnit, { n: num(st.total) })}
              </span>
            </div>

            <section className="tool-card">
              <div className="tool-switch-row">
                <span>
                  <span className="a">{s.vibrate}</span>
                  <span className="tool-muted">{canVibrate() ? s.vibrateSub : s.vibrateNone}</span>
                </span>
                <button
                  type="button"
                  role="switch"
                  className="tool-switch"
                  aria-checked={st.vibrate && canVibrate()}
                  aria-label={s.vibrate}
                  disabled={!canVibrate()}
                  onClick={() => setSt((v) => ({ ...v, vibrate: !v.vibrate }))}
                />
              </div>
            </section>

            <section className="tool-card">
              <HadithBlock h={{ ...texts[data.id], highlights: data.steps.map((x) => x.phrase) }} />
            </section>
          </>
        )}
      </main>
    </>
  )
}
