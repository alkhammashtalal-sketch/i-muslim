// «أحاديث للحفظ: من الأربعين النووية» (board D6; add-ons 0072-add154 §٤, 0072-add163 §٢.4, 0072-add165 §١; decision 44
// of 1.3): the 42 of the Forty, all from HadeethEnc, in two parts, each in the Forty's order: the comprehensive hadiths
// of the two Sahihs, agreed upon (both al-Bukhari's and Muslim's numbers in their references), then the others, each
// with its grade as written and who graded it («قال النووي: حديث حسن») and HadeethEnc's translation of its title. No
// weak hadith. Hadith 41 («حتى يكون هواه تبعًا») with Ibn Rajab's words on its grade, from «جامع العلوم والحكم» with
// the page's link (add-on 0072-add163 §٢.5; ./pending.ts).
// Each hadith: its text hidden or shown, added to the reader's review (FSRS), and opened in the app.
import { lazy, useEffect, useState } from 'react'
import { useI18n } from '../../i18n'
import { MORE } from '../../quran/mushaf/strings'
import { GRADES } from '../../quran/mushaf/hifz-store'
import { hadithPath, navigate } from '../../quran/route'
import { contentDir } from '../lang/served'
import { Screen } from '../daily/Screen'
import { InStyle } from '../in-style'
import { fill, num } from '../daily/format'
import { IcCheckBadge } from '../daily/icons'
import { adab } from '../hadith/adab'
import { addHadith, inReview, isDue, rateHadith, useFortyCards } from './forty-store'
import { loadForty, trFor, type FortyItem } from './hadiths'
import { PENDING } from './pending'
import { sahihLine } from './sahih'
import { WIRD_PLAN } from './strings-plan'
import { FortyMeaning, useFortyMeanings } from './forty-meanings'
import type { FortyFile } from './forty-meanings-model'
import './wird.css'

// The page in «حبر» (theme/hadith/FortyInk.tsx), in a build with VITE_THEME_INK=on only; in any other it is null
// (v2/in-style.tsx).
const FortyInk = import.meta.env.VITE_THEME_INK === 'on' ? lazy(() => import('../../theme/hadith/FortyInk')) : null

/** A takhrij of several lines («رواه إماما المحدثين أبو عبد الله محمد بن إسماعيل…»): in «حبر» it is seen when its hadith is open alone
 *  (forty-ink.css; the council of 25 December 2026, item 35), its grade and its two numbers always. */
const lineOf = (takhrij: string) => (takhrij.length > 80 ? 'dt-muted is-long' : 'dt-muted')

function Item({ h, book }: { h: FortyItem; book: FortyFile | null }) {
  const { lang } = useI18n()
  const P = WIRD_PLAN[lang]
  const m = MORE[lang]
  useFortyCards()
  const [open, setOpen] = useState(false)
  const [hidden, setHidden] = useState(false)
  const t = trFor(h.tr, lang)
  const sahih = sahihLine(h, lang)
  const due = isDue(h.id)
  const rajab = h.id === PENDING.hadith41.id ? PENDING.hadith41.ibnRajab : null
  const labels: Record<number, string> = { 1: m.again, 2: m.hard, 3: m.good, 4: m.easy }
  return (
    <li className="wd-forty-item" data-hadith={h.id} data-part={h.part}>
      <button type="button" className="wd-forty-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="wd-forty-title" lang="ar" dir="rtl">
          {adab(h.title)}
        </span>
        {t?.tr.title && (
          <span className="dt-row-sub" lang={t.lang} dir={contentDir(t.lang)}>
            {t.tr.title}
          </span>
        )}
        <span className="dt-hadith-meta">
          <span className="dt-grade" lang="ar" dir="rtl">
            <IcCheckBadge />
            {h.grade}
          </span>
          <span className={lineOf(h.attribution)} lang="ar" dir="rtl">
            {h.attribution}
          </span>
          {t && t.tr.grade !== h.grade && (
            <span className={lineOf(t.tr.attribution)} lang={t.lang} dir={contentDir(t.lang)}>
              {t.tr.grade} · {t.tr.attribution}
            </span>
          )}
          {sahih && <span className="dt-muted">{sahih}</span>}
          {/* hadith 41: its grade as HadeethEnc writes it, and Ibn Rajab's view of it named here, his words in the body */}
          {rajab && <span className="dt-muted">{P.ibnRajab41}</span>}
          {due && <span className="wd-due">{P.dueToday}</span>}
        </span>
      </button>
      {open && (
        <div className="wd-forty-body">
          <blockquote className={`dt-hadith-text wd-hadith-text${hidden ? ' is-hidden' : ''}`} lang="ar" dir="rtl" aria-hidden={hidden}>
            {adab(h.text)}
          </blockquote>
          {/* add-on 0072-add178 §2: the same hadith in the reader's language from IslamHouse's book, under the Arabic */}
          {!hidden && <FortyMeaning file={book} id={h.id} />}
          <div className="wd-btn-row">
            <button type="button" className="dt-btn" aria-pressed={hidden} onClick={() => setHidden(!hidden)}>
              {hidden ? P.showText : P.hideText}
            </button>
            {inReview(h.id) ? (
              <span className="dt-row-sub">{P.inReview}</span>
            ) : (
              <button type="button" className="dt-btn" onClick={() => addHadith(h.id)}>
                {P.addReview}
              </button>
            )}
          </div>
          {due && (
            <div className="wd-grades" role="group" aria-label={P.howWent}>
              <p className="wd-q">{P.howWent}</p>
              {GRADES.map((g) => (
                <button key={g} type="button" className="dt-chip wd-chip" onClick={() => rateHadith(h.id, g)}>
                  {labels[g]}
                </button>
              ))}
            </div>
          )}
          {rajab && (
            <figure className="dt-hadith wd-ibn-rajab" data-testid="forty-ibn-rajab">
              <figcaption className="dt-row-sub">{P.ibnRajab41}</figcaption>
              <blockquote className="dt-hadith-text" lang="ar" dir="rtl">
                {adab(rajab.text)}
              </blockquote>
              <a className="dt-source" href={rajab.url} target="_blank" rel="noopener noreferrer">
                <span className="dt-source-text" lang="ar" dir="rtl">
                  {rajab.author} · {rajab.book} {rajab.volume ? `${num(rajab.volume, 'ar')}/` : ''}
                  {num(rajab.page, 'ar')}
                </span>
              </a>
            </figure>
          )}
          <a
            className="dt-source"
            href={hadithPath(h.id)}
            onClick={(e) => {
              e.preventDefault()
              navigate(hadithPath(h.id))
            }}
          >
            <span className="dt-source-text">{fill(P.hadeethEncNo, { id: num(Number(h.id), lang) })}</span>
          </a>
        </div>
      )}
    </li>
  )
}

export function Forty() {
  const { lang } = useI18n()
  const P = WIRD_PLAN[lang]
  const [list, setList] = useState<FortyItem[] | null>(null)
  const book = useFortyMeanings()
  useEffect(() => {
    let alive = true
    loadForty().then((x) => alive && setList(x))
    return () => {
      alive = false
    }
  }, [])
  const agreed = list?.filter((h) => h.part === 'agreed') ?? []
  const others = list?.filter((h) => h.part === 'others') ?? []
  const page = (
    <Screen title={P.fortyTitle}>
      <div className="wd-screen" data-testid="forty">
        <p className="dt-intro">{P.fortyIntro}</p>
        {list && (
          <>
            <section className="dt-card wd-card" aria-labelledby="wd-agreed">
              <div className="wd-head">
                <h2 id="wd-agreed">{P.partAgreed}</h2>
                <span className="dt-row-sub">{P.agreedUpon}</span>
              </div>
              <ol className="wd-forty">
                {agreed.map((h) => (
                  <Item key={h.id} h={h} book={book} />
                ))}
              </ol>
            </section>
            <section className="dt-card wd-card" aria-labelledby="wd-others">
              <div className="wd-head">
                <h2 id="wd-others">{P.partOthers}</h2>
              </div>
              <p className="dt-row-sub">{P.othersNote}</p>
              <ol className="wd-forty">
                {others.map((h) => (
                  <Item key={h.id} h={h} book={book} />
                ))}
              </ol>
            </section>
          </>
        )}
      </div>
    </Screen>
  )
  return FortyInk ? <InStyle ink={<FortyInk title={P.fortyTitle}>{page.props.children}</FortyInk>} ornate={page} /> : page
}
