// «أذكار الصباح والمساء والليل» read one by one, in «حبر» (the approved board all-pages-1224/screens/dhikr.png; rest-ink.md
// «الأذكار (القراءة)»), read only in a build with VITE_THEME_INK=on and VITE_ADHKAR_FOCUS=1, and only when the reader's style
// is «حبر». The page is the reading mode itself (AdhkarFocus.tsx): its place in the list, its counts, its swipe, its keys and
// its sheet are untouched; this draws them:
//   - the lists as chips over the dhikr, the one read framed in the ink, and «المواقف» beside them;
//   - our line with the small star, and the words to say in the manuscript's frame: the list's own, letter for letter
//     (intro.ts introOf, adhkar-model.ts boxText, the Mushaf's ayat by QuranBox), alone in it; under it how to say them and
//     what they mean outside Arabic, and the narration whose wording they take;
//   - one line under them: the grade, the takhrij, the encyclopedia and the hadith's number, as the list has them;
//   - «فضله وشرحه», the sheet with the virtue and the hadith whole;
//   - at the foot, near the thumb: the previous, «١ من ٩», the counter, «التالي». A press on the words counts too, where the
//     hadith states a number (all-pages-1224.md §5 «العدّ بلمس الذكر»); the counter is the button that says so to a reader.
import { useEffect, type MouseEvent } from 'react'
import { langDir } from '../../../../shared/langs'
import AdhkarFocus, { SheetBody, type FocusProps, type FocusView } from '../../v2/daily/adhkar/focus/AdhkarFocus'
import { FocusSheet } from '../../v2/daily/adhkar/focus/FocusSheet'
import { FOCUS_TEXT } from '../../v2/daily/adhkar/focus/strings-focus'
import { boxText, PARTS, type AdhkarPart } from '../../v2/daily/adhkar/adhkar-model'
import { introOf } from '../../v2/daily/adhkar/intro'
import { QuranBox } from '../../v2/daily/adhkar/QuranBox'
import { DhikrSay } from '../../v2/daily/mawaqif/DhikrSay'
import { MAWAQIF } from '../../v2/daily/mawaqif/strings-mawaqif'
import { fill } from '../../v2/daily/strings-tools'
import { Failed, Loading, TrSourceLine, useTools } from '../../v2/daily/ToolParts'
import { InkButton, InkChevron, InkChip, InkChips, InkFrame, InkIconButton, InkMark, InkPage, InkStar } from '../kit'
import { BoxFrames } from './BoxFrames'
import { ADHKAR_FRAMES } from './frames'
import '../../v2/daily/tools.css'
import './adhkar-ink.css'

type Props = FocusProps & {
  /** Another of the three lists in place of this one, and the situations. */
  onPart: (p: AdhkarPart) => void
  onHome: () => void
}

/** What has a press of its own among the words. */
const PRESSED = '.ayah, a, button, input, summary, dialog, [role="button"], [role="dialog"]'
const RIGHT = 'M9 5l7 7-7 7'
const LEFT = 'M15 5l-7 7 7 7'

export default function FocusInk({ onPart, onHome, ...p }: Props) {
  return <AdhkarFocus {...p} draw={(v) => <Drawn v={v} p={p} onPart={onPart} onHome={onHome} />} />
}

function Drawn({ v, p, onPart, onHome }: { v: FocusView; p: FocusProps; onPart: (p: AdhkarPart) => void; onHome: () => void }) {
  const { lang, s, num } = useTools()
  const f = FOCUS_TEXT[lang] ?? FOCUS_TEXT.ar
  const rtl = langDir(lang) === 'rtl'
  const { h, at, n } = v
  // the shell's floating bar is under this page, as in the ornate reading mode (where the page covers it): out of sight
  useEffect(() => {
    const under = [...document.querySelectorAll<HTMLElement>('.v2-nav, .polish-fade')]
    const was = under.map((e) => e.style.visibility)
    for (const e of under) e.style.visibility = 'hidden'
    return () => under.forEach((e, i) => (e.style.visibility = was[i]))
  }, [])
  // a press on the words themselves counts: not one on an ayah, which opens its sheet (QuranBox.tsx), nor one inside that
  // sheet, which React passes up from the page's body
  const onWords = (e: MouseEvent) => {
    const t = e.target
    if (h?.count && !v.said && t instanceof Element && e.currentTarget.contains(t) && !t.closest(PRESSED)) v.tap()
  }
  const arrow = (d: string) => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={d} />
    </svg>
  )
  const R = 48
  const C = 2 * Math.PI * R
  const foot = h && at !== null && (
    <>
      <div className="af-prog" aria-hidden="true" data-testid="focus-progress">
        {v.segs.map((x, i) => (
          <i key={i} className={x || undefined} />
        ))}
      </div>
      <div className="af-row">
        <InkIconButton label={f.prev} disabled={!at} onClick={() => at && v.go(at - 1, 'prev')} testId="focus-prev">
          {arrow(rtl ? RIGHT : LEFT)}
        </InkIconButton>
        <p className="af-of" aria-live="polite" data-testid="focus-of">
          {fill(f.ofN, { n: num(at + 1), of: num(n) })}
        </p>
        <button
          type="button"
          className={`af-count${v.said ? ' is-said' : ''}`}
          aria-label={h.count ? fill(s.countAria, { n: num(v.c), of: num(v.total) }) : f.markAria}
          aria-describedby="fx-hint"
          onClick={v.tap}
          data-testid="focus-count"
          data-n={v.c}
          data-total={v.total || undefined}
        >
          <svg width="60" height="60" viewBox="0 0 104 104" aria-hidden="true" focusable="false">
            <circle cx="52" cy="52" r={R} className="af-ring" />
            <circle cx="52" cy="52" r={R} className="af-ring is-full" strokeDasharray={`${(v.ring * C).toFixed(1)} ${C.toFixed(1)}`} transform="rotate(-90 52 52)" />
          </svg>
          <span className="af-count-in">{h.count && !v.said ? `${num(v.c)}/${num(v.total)}` : s.done}</span>
        </button>
        <InkButton className="af-next" aria-label={f.next} onClick={() => v.go(at + 1, 'next')} testId="focus-next">
          {MAWAQIF[lang].next}
          <InkChevron size={15} />
        </InkButton>
      </div>
      <p className="af-hint" id="fx-hint">
        {h.count ? s.tapEach : f.markHint}
      </p>
    </>
  )
  return (
    <InkPage
      title={s.adhkarTitle}
      testId="focus-ink"
      className="ai af"
      frames={ADHKAR_FRAMES}
      onBack={v.back}
      pageRef={v.root}
      stageRef={v.stageRef}
      stage={v.stage}
      foot={foot}
      end={
        <InkIconButton label={f.list} onClick={p.onList} testId="focus-list">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" aria-hidden="true" focusable="false">
            <path d="M9 7h11M9 12h11M9 17h11M4.5 7h.01M4.5 12h.01M4.5 17h.01" />
          </svg>
        </InkIconButton>
      }
    >
      {/* the row moves under the finger on its own: a drag on it is not the page's swipe (AdhkarFocus.tsx onDown) */}
      <InkChips label={s.categories}>
        {PARTS.map((x) => (
          <InkChip key={x} on={x === p.part} onClick={() => x !== p.part && onPart(x)} testId={`focus-chip-${x}`}>
            {s.cat[x]}
          </InkChip>
        ))}
        <InkChip aria-pressed={undefined} onClick={onHome} testId="focus-chip-mawaqif">
          {MAWAQIF[lang].grid}
        </InkChip>
      </InkChips>
      {p.error ? (
        <Failed onRetry={p.onRetry} />
      ) : !p.items || at === null ? (
        <Loading />
      ) : n === 0 ? (
        <p className="tool-note">{s.empty}</p>
      ) : v.ended ? (
        <section ref={v.cardRef} className="af-end" data-enter={v.enter ?? undefined} data-testid="focus-end">
          <InkStar size={60} now>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
              <path d="M5.5 12.5l4 4 9-9" />
            </svg>
          </InkStar>
          <h2>{f.closing[p.part]}</h2>
          <p>{s.resetsDaily}</p>
          <InkButton onClick={v.back} testId="focus-back">
            {f.back}
          </InkButton>
          <InkButton kind="line" onClick={() => v.go(0, 'prev')} testId="focus-again">
            {f.again}
          </InkButton>
        </section>
      ) : (
        h && (
          <article
            ref={v.cardRef}
            key={`${p.part}:${h.id}`}
            className="af-card"
            data-hadith={h.id}
            data-enter={v.enter ?? undefined}
            data-testid="focus-card"
            {...(v.labelled ? { 'aria-labelledby': `adhkar-${h.id}` } : { 'aria-label': fill(s.hadithNo, { n: num(Number(h.id)) }) })}
          >
            {(h.box.length > 0 || h.quran) && (
              <>
                <p className="af-intro">
                  <InkMark />
                  <span>{introOf(h, p.part, s, num)}</span>
                </p>
                <div onClick={onWords}>
                  {h.quran ? (
                    <QuranBox h={h} />
                  ) : (
                    <InkFrame>
                      <p className="dhikr-box" id={`adhkar-${h.id}`} lang="ar" dir="rtl" data-testid={`box-${h.id}`}>
                        ({boxText(h.box)})
                      </p>
                    </InkFrame>
                  )}
                </div>
                {!h.quran && <DhikrSay files={p.say} k={`${p.part}:${h.id}`} />}
                {h.wording && (
                  <p className="dhikr-wording" data-testid={`wording-${h.id}`}>
                    <a href={h.wording.url} target="_blank" rel="noopener noreferrer">
                      {fill(s.wordingOf[h.wording.book], { n: num(h.wording.n) })}
                    </a>
                  </p>
                )}
              </>
            )}
            <p className="af-src">
              {h.grade && (
                <>
                  <bdi lang="ar" dir="rtl">
                    {h.grade}
                  </bdi>
                  {' · '}
                </>
              )}
              {h.attribution && (
                <>
                  <bdi lang="ar" dir="rtl">
                    {h.attribution}
                  </bdi>
                  {' · '}
                </>
              )}
              <span>{s.hadithSource}</span>
              {' · '}
              <span>{fill(s.hadithNo, { n: num(Number(h.id)) })}</span>
            </p>
            <TrSourceLine tr={v.tr} tier={h.tier} />
            <div className="af-acts">
              <InkButton ref={v.moreRef} kind="line" gold aria-haspopup="dialog" aria-expanded={v.sheet} onClick={() => v.setSheet(true)} testId="focus-more">
                {f.more}
              </InkButton>
            </div>
          </article>
        )
      )}
      <BoxFrames root={v.root} of=".af-card :is(.dhikr-quran, .dhikr-suras)" />
      {h && (
        <FocusSheet open={v.sheet} onClose={() => v.setSheet(false)} label={f.more} returnTo={v.moreRef}>
          <SheetBody h={h} part={p.part} notes={p.notes} />
        </FocusSheet>
      )}
    </InkPage>
  )
}
