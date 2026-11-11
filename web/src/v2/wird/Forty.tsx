// «أحاديث للحفظ: من الأربعين النووية» (board D6; add-ons 0072-add154 §٤, 0072-add163 §٢.4): the hadiths of the Forty
// found in our data (HadeethEnc), in two parts: the comprehensive hadiths of the two Sahihs, agreed upon (both al-Bukhari's
// and Muslim's numbers in their references), then the others, each with its grade as written and who graded it
// («قال النووي: حديث حسن»). No weak hadith; «حتى يكون هواه تبعًا» stays out of the plan until Ibn Rajab's words are
// copied from a fixed source. The rest of the Forty waits for the coordinator's file (./hadiths.ts `pending`).
// Each hadith: its text hidden or shown, added to the reader's review (FSRS), and opened in the app.
import { useEffect, useState } from 'react'
import { useI18n } from '../../i18n'
import { MORE } from '../../quran/mushaf/strings'
import { GRADES } from '../../quran/mushaf/hifz-store'
import { hadithPath, navigate } from '../../quran/route'
import { contentDir } from '../lang/served'
import { Screen } from '../daily/Screen'
import { fill, num } from '../daily/format'
import { IcCheckBadge } from '../daily/icons'
import { addHadith, inReview, isDue, rateHadith, useFortyCards } from './forty-store'
import { loadForty, trFor, type FortyItem } from './hadiths'
import { sahihLine } from './sahih'
import { WIRD_PLAN } from './strings-plan'
import './wird.css'

function Item({ h }: { h: FortyItem }) {
  const { lang } = useI18n()
  const P = WIRD_PLAN[lang]
  const m = MORE[lang]
  useFortyCards()
  const [open, setOpen] = useState(false)
  const [hidden, setHidden] = useState(false)
  const t = trFor(h.tr, lang)
  const sahih = sahihLine(h, lang)
  const due = isDue(h.id)
  const labels: Record<number, string> = { 1: m.again, 2: m.hard, 3: m.good, 4: m.easy }
  return (
    <li className="wd-forty-item" data-hadith={h.id} data-part={h.part}>
      <button type="button" className="wd-forty-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="wd-forty-title" lang="ar" dir="rtl">
          {h.title}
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
          <span className="dt-muted" lang="ar" dir="rtl">
            {h.attribution}
          </span>
          {t && t.tr.grade !== h.grade && (
            <span className="dt-muted" lang={t.lang} dir={contentDir(t.lang)}>
              {t.tr.grade} · {t.tr.attribution}
            </span>
          )}
          {sahih && <span className="dt-muted">{sahih}</span>}
          {due && <span className="wd-due">{P.dueToday}</span>}
        </span>
      </button>
      {open && (
        <div className="wd-forty-body">
          <blockquote className={`dt-hadith-text wd-hadith-text${hidden ? ' is-hidden' : ''}`} lang="ar" dir="rtl" aria-hidden={hidden}>
            {h.text}
          </blockquote>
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
  useEffect(() => {
    let alive = true
    loadForty().then((x) => alive && setList(x))
    return () => {
      alive = false
    }
  }, [])
  const agreed = list?.filter((h) => h.part === 'agreed') ?? []
  const others = list?.filter((h) => h.part === 'others') ?? []
  return (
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
                  <Item key={h.id} h={h} />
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
                  <Item key={h.id} h={h} />
                ))}
              </ol>
            </section>
          </>
        )}
      </div>
    </Screen>
  )
}
