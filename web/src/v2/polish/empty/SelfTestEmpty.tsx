// «اختبر حفظك» before anything is memorised (/today/selftest with no page in the review; B9 item 3, board v3-m3 and the
// 20:40 addendum §2), behind VITE_POLISH_EMPTY: the lectern, «اختبر ما تحفظه», the three steps inside the framed paper
// (art/nine.png, the same edge as the cards), the filled «اختر سورًا أحفظها» and the second «ابدأ خطة حفظ», and the
// privacy line. «اختر سورًا أحفظها» opens the surahs; the chosen ones' pages join the review cards (hifz-store addPages,
// as «خطتي»'s «حفظت») and the test starts from them. «ابدأ خطة حفظ» opens «خطتي». The steps say what the test does
// (SelfTest.tsx): an ayah from what is memorised, the ayah after it recited from memory, then shown, and «عرفتها» or
// «تحتاج مراجعة». Nothing leaves the phone.
import { useState } from 'react'
import { Sheet } from '../../../components/Sheet'
import { useI18n } from '../../../i18n'
import { addPages } from '../../../quran/mushaf/hifz-store'
import { num } from '../../daily/format'
import { openToday } from '../../daily/Screen'
import { useSuras } from '../../reading/useSuraNames'
import { WIRD } from '../../wird/strings'
import { PremiumPage } from './PremiumPage'
import { suraPages } from './self-test-pages'
import { EMPTY_TEXT } from './strings-empty'

export default function SelfTestEmpty({ onAdded }: { onAdded: () => void }) {
  const { lang } = useI18n()
  const E = EMPTY_TEXT[lang]
  const suras = useSuras()
  const [picking, setPicking] = useState(false)
  const [chosen, setChosen] = useState<Set<number>>(() => new Set())
  const toggle = (n: number) =>
    setChosen((c) => {
      const x = new Set(c)
      if (x.has(n)) x.delete(n)
      else x.add(n)
      return x
    })
  const steps: [string, string][] = [
    [E.step1, E.step1Sub],
    [E.step2, E.step2Sub],
    [E.step3, E.step3Sub],
  ]
  return (
    <PremiumPage title={WIRD[lang].rowTest} testId="self-test-empty">
      <div className="pe-hero">
        <span className="pe-rahl" aria-hidden="true" />
        <h2 className="pe-h3">{E.testTitle}</h2>
        <p className="pe-lead">{E.testSub}</p>
      </div>
      <ol className="pe-frame pe-steps" data-testid="self-test-steps">
        {steps.map(([b, p], i) => (
          <li key={i} className="pe-step">
            <span className="pe-sn" aria-hidden="true">
              {num(i + 1, lang)}
            </span>
            <div>
              <b>{b}</b>
              <p>{p}</p>
            </div>
          </li>
        ))}
      </ol>
      <button type="button" className="pe-cta" onClick={() => setPicking(true)} aria-haspopup="dialog" data-testid="self-test-pick">
        {E.pickSuras}
      </button>
      <button type="button" className="pe-cta2" onClick={() => openToday('/today/wird')} data-testid="self-test-plan">
        {E.startPlan}
      </button>
      <p className="pe-priv">{E.private}</p>
      <Sheet open={picking} onClose={() => setPicking(false)} title={E.pickTitle} sub={E.pickHint}>
        <div className="pe-pickbox">
          <ul className="pe-picks" data-testid="self-test-suras">
            {(suras ?? []).map((x) => (
              <li key={x.n}>
                <button type="button" className="pe-chip" aria-pressed={chosen.has(x.n)} onClick={() => toggle(x.n)} data-testid={`pick-sura-${x.n}`}>
                  <span className="pe-pick-n">{num(x.n, lang)}</span>
                  <span lang="ar" dir="rtl">
                    {x.name}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="pe-cta"
            disabled={!chosen.size}
            onClick={() => {
              addPages([...chosen].flatMap(suraPages))
              setPicking(false)
              onAdded()
            }}
            data-testid="self-test-add"
          >
            {E.addThem}
          </button>
        </div>
      </Sheet>
    </PremiumPage>
  )
}
