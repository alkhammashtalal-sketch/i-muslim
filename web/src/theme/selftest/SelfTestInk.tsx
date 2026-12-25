// «اختبر حفظك» in «حبر» (/today/selftest; the approved board empty/ink/ink-m3-selftest.png and its addendum; all-pages-1224.md §5: ب، هـ),
// read only in a build with VITE_THEME_INK=on, and only when the reader's style is «حبر».
//   before anything is memorised (`onAdded`, as polish/empty/SelfTestEmpty.tsx, from the same words and the same store): the lectern in
//     a gold ring, the title, the three steps between hairlines, «ابدأ خطة حفظ» and the privacy line; «اختر سورًا أحفظها», the one filled
//     button, at the screen's foot; the surahs in a sheet;
//   the test itself: the page's own ayat, words and buttons as they stand (v2/wird/SelfTest.tsx), each ayah in the manuscript's frame,
//     dressed by self-test-ink.css.
import { useState, type ReactNode } from 'react'
import { Sheet } from '../../components/Sheet'
import { useI18n } from '../../i18n'
import { addPages } from '../../quran/mushaf/hifz-store'
import { num } from '../../v2/daily/format'
import { openToday } from '../../v2/daily/Screen'
import type { InkAxes } from '../../v2/ink-centre'
import { suraPages } from '../../v2/polish/empty/self-test-pages'
import { EMPTY_TEXT } from '../../v2/polish/empty/strings-empty'
import { useSuras } from '../../v2/reading/useSuraNames'
import { InkButton, InkChip, InkDivider, InkFramed, InkNum, InkPage, InkPrivacy, InkSub } from '../kit'
import './self-test-ink.css'

const TEST_FRAMES: Record<string, InkAxes> = { '.dt-btn': 'both' }

/** The lectern of the approved board (empty/ink/models_emi.py), a line icon. */
const Rahl = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M4 18l8-7 8 7M7 15.5l5 4 5-4M12 11V5.5M9.5 7.5L12 5l2.5 2.5" />
  </svg>
)

function Empty({ title, onAdded }: { title: string; onAdded: () => void }) {
  const { lang } = useI18n()
  const E = EMPTY_TEXT[lang]
  const suras = useSuras()
  const [picking, setPicking] = useState(false)
  const [chosen, setChosen] = useState<Set<number>>(() => new Set())
  const toggle = (n: number) =>
    setChosen((was) => {
      const now = new Set(was)
      if (!now.delete(n)) now.add(n)
      return now
    })
  const steps: [string, string][] = [
    [E.step1, E.step1Sub],
    [E.step2, E.step2Sub],
    [E.step3, E.step3Sub],
  ]
  return (
    <InkPage
      title={title}
      testId="self-test-empty"
      className="sti"
      frames={TEST_FRAMES}
      foot={
        <InkButton onClick={() => setPicking(true)} aria-haspopup="dialog" testId="self-test-pick">
          {E.pickSuras}
        </InkButton>
      }
    >
      <div className="sti-hero">
        <span className="sti-rahl" aria-hidden="true">
          <Rahl />
        </span>
        <h2 className="sti-h">{E.testTitle}</h2>
        <p className="sti-lead">{E.testSub}</p>
      </div>
      <ol className="ik-list sti-steps" data-testid="self-test-steps">
        {steps.map(([name, line], i) => (
          <li key={i} className="ik-row">
            <span className="ik-disc sti-n" aria-hidden="true">
              <InkNum>{num(i + 1, lang)}</InkNum>
            </span>
            <span className="ik-row-text">
              <b className="ik-row-t">{name}</b>
              <InkSub>{line}</InkSub>
            </span>
          </li>
        ))}
      </ol>
      <InkButton kind="line" className="sti-wide is-second" onClick={() => openToday('/today/wird')} testId="self-test-plan">
        {E.startPlan}
      </InkButton>
      <InkPrivacy>{E.private}</InkPrivacy>
      <Sheet open={picking} onClose={() => setPicking(false)} title={E.pickTitle} sub={E.pickHint}>
        <ul className="sti-picks" data-testid="self-test-suras">
          {(suras ?? []).map((x) => (
            <li key={x.n}>
              <InkChip on={chosen.has(x.n)} onClick={() => toggle(x.n)} testId={`pick-sura-${x.n}`}>
                <span className="sti-pick-n">{num(x.n, lang)}</span>{' '}
                <span lang="ar" dir="rtl">
                  {x.name}
                </span>
              </InkChip>
            </li>
          ))}
        </ul>
        <InkButton
          className="sti-wide"
          disabled={!chosen.size}
          onClick={() => {
            addPages([...chosen].flatMap(suraPages))
            setPicking(false)
            onAdded()
          }}
          testId="self-test-add"
        >
          {E.addThem}
        </InkButton>
      </Sheet>
    </InkPage>
  )
}

export default function SelfTestInk({ title, onAdded, children }: { title: string; onAdded?: () => void; children?: ReactNode }) {
  if (onAdded) return <Empty title={title} onAdded={onAdded} />
  return (
    <InkPage title={title} testId="self-test-ink" className="sti" frames={TEST_FRAMES}>
      <InkDivider />
      <InkFramed of=".wd-ayah">{children}</InkFramed>
    </InkPage>
  )
}
