// «اختبر حفظك» (add-on 0072-add163 §٢.8, «ما بعدها»): optional. An ayah from a page the reader has memorised (a page in
// the review cards); the reader recites the ayah after it, then shows it and rates themself: «عرفتها» or «تحتاج
// مراجعة» (its page comes back in today's review). Nothing is counted or kept: no score, no streak. The ayat are our
// text from the server, with their surah and number.
import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { useI18n } from '../../i18n'
import { countSepOf } from '../../i18n/digits'
import { getAyah } from '../../quran/api'
import { plan as hifzPlan, reviewAgain } from '../../quran/mushaf/hifz-store'
import { waqfTied } from '../../quran/waqf'
import { Screen } from '../daily/Screen'
import { num } from '../daily/format'
import { InStyle } from '../in-style'
import { PAGES, pageOf, SURA_AYAT } from '../reading/meta'
import { isolate, useSuras } from '../reading/useSuraNames'
import { next, type Pos } from './model'
import { WIRD_PLAN } from './strings-plan'
import { WIRD } from './strings'
import './wird.css'

/** The ayat that start on a page. */
function ayatOn(page: number): Pos[] {
  const out: Pos[] = []
  let p = PAGES[page - 1] as Pos
  const end = (PAGES[page] as Pos | undefined) ?? null
  for (let g = 0; g < 300; g++) {
    if (end && p[0] === end[0] && p[1] === end[1]) break
    out.push(p)
    if (p[0] === 114 && p[1] === SURA_AYAT[114]) break
    p = next(p)
  }
  return out
}

/** One ayah of the memorised pages, at random. */
function pick(pages: number[], not?: Pos): Pos | null {
  const all = pages.flatMap(ayatOn).filter((p) => !(p[0] === 114 && p[1] === 6) && !(not && p[0] === not[0] && p[1] === not[1]))
  return all.length ? all[Math.floor(Math.random() * all.length)] : null
}

type Ayah = { pos: Pos; text: string } | null

// Before anything is memorised, the premium design (relay/w1/topics/empty-screens-premium.md B9 item 3), in a build with
// VITE_POLISH_EMPTY=on only (polish/empty/SelfTestEmpty.tsx); off, the branch is dead code and not in the build.
const Empty = import.meta.env.VITE_POLISH_EMPTY === 'on' ? lazy(() => import('../polish/empty/SelfTestEmpty')) : null
// Both in «حبر» (theme/selftest/SelfTestInk.tsx), in a build with VITE_THEME_INK=on only; in any other it is null (v2/in-style.tsx).
const SelfTestInk = import.meta.env.VITE_THEME_INK === 'on' ? lazy(() => import('../../theme/selftest/SelfTestInk')) : null
/** The memorised pages now (the review cards, due and later). */
const pagesNow = () => {
  const p = hifzPlan()
  return [...p.due, ...p.later].map((x) => x.page)
}

function AyahBox({ a, label }: { a: Ayah; label: string }) {
  if (!a) return null
  return (
    <figure className="wd-ayah-box">
      <blockquote className="wd-ayah" lang="ar" dir="rtl">
        {/* one box: a frame that sets its text in its middle takes it as one (theme/kit/kit.css .ik-framed) */}
        <span>{waqfTied(a.text)}</span>
      </blockquote>
      <figcaption className="dt-row-sub">{label}</figcaption>
    </figure>
  )
}

export function SelfTest() {
  const { lang } = useI18n()
  const P = WIRD_PLAN[lang]
  const suras = useSuras()
  const pages = (() => {
    const p = hifzPlan()
    return [...p.due, ...p.later].map((x) => x.page)
  })()
  const [pos, setPos] = useState<Pos | null>(() => pick(pages))
  const [cur, setCur] = useState<Ayah>(null)
  const [after, setAfter] = useState<Ayah>(null)
  const [shown, setShown] = useState(false)
  const [said, setSaid] = useState<'knew' | 'review' | null>(null)
  const ref = (p: Pos) => `${isolate(suras?.find((s) => s.n === p[0])?.name ?? num(p[0], lang))}${countSepOf(lang)}${num(p[1], lang)}`
  const load = useCallback((p: Pos, set: (a: Ayah) => void) => {
    getAyah(p[0], p[1]).then(
      (r) => set(r?.text ? { pos: p, text: r.text } : null),
      () => set(null),
    )
  }, [])
  useEffect(() => {
    setCur(null)
    setAfter(null)
    setShown(false)
    setSaid(null)
    if (pos) load(pos, setCur)
  }, [pos, load])
  const nxt = pos ? next(pos) : null
  const lastOfSura = !!pos && pos[1] === SURA_AYAT[pos[0]]
  if (import.meta.env.VITE_POLISH_EMPTY === 'on' && Empty && !pos) {
    const empty = (
      <Suspense fallback={null}>
        <Empty onAdded={() => setPos(pick(pagesNow()))} />
      </Suspense>
    )
    return SelfTestInk ? <InStyle ink={<SelfTestInk title={WIRD[lang].rowTest} onAdded={() => setPos(pick(pagesNow()))} />} ornate={empty} /> : empty
  }
  const page = (
    <Screen title={WIRD[lang].rowTest}>
      <div className="wd-screen" data-testid="self-test">
        {!pos ? (
          <p className="dt-intro">{P.testEmpty}</p>
        ) : (
          <>
            <p className="dt-intro">{P.testIntro}</p>
            <section className="dt-card wd-card">
              <AyahBox a={cur} label={pos ? ref(pos) : ''} />
              {lastOfSura && <p className="dt-row-sub">{P.lastAyah}</p>}
              <p className="wd-q">{P.whatNext}</p>
              {!shown ? (
                <button
                  type="button"
                  className="dt-btn dt-btn-primary dt-btn-wide"
                  onClick={() => {
                    setShown(true)
                    if (nxt) load(nxt, setAfter)
                  }}
                  data-testid="show-next"
                >
                  {P.showNext}
                </button>
              ) : (
                <>
                  <AyahBox a={after} label={nxt ? ref(nxt) : ''} />
                  {!said ? (
                    <div className="wd-btn-row">
                      <button type="button" className="dt-btn" onClick={() => setSaid('knew')} data-testid="knew">
                        {P.knewIt}
                      </button>
                      <button
                        type="button"
                        className="dt-btn"
                        onClick={() => {
                          if (nxt) reviewAgain(pageOf(...nxt))
                          setSaid('review')
                        }}
                        data-testid="needs-review"
                      >
                        {P.needsReview}
                      </button>
                    </div>
                  ) : (
                    said === 'review' && <p className="dt-row-sub" role="status">{P.backInReview}</p>
                  )}
                  <button type="button" className="dt-btn dt-btn-wide" onClick={() => setPos(pick(pages, pos))} data-testid="another">
                    {P.another}
                  </button>
                </>
              )}
            </section>
          </>
        )}
        <p className="dt-note">{P.testNote}</p>
      </div>
    </Screen>
  )
  return SelfTestInk ? <InStyle ink={<SelfTestInk title={WIRD[lang].rowTest}>{page.props.children}</SelfTestInk>} ornate={page} /> : page
}
