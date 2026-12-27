// «المسلم الجديد» (add-on 0072-add160 §ج2) and «أول 30 يومًا» (research idea #5, add-on 0072-add163 §٥), in the daily
// screens' frame: /today/newmuslim, the steps and the plan; /today/newmuslim/<step>, a step. Entered only from where
// the starting path is (its sheet) and from «شرح مبسّط للجديد على الإسلام» in the settings: never on a home page for
// someone who did not choose it (CLAUDE.md §4: we never infer the reader's background).
// A step: our short words (marked «ترجمة آلية» outside Arabic and English), then its texts from our data letter for
// letter (./texts.ts: the ayah with the reader's human meaning, the hadith with its grade and HadeethEnc's translation),
// then its links into the lessons and the starting path; the questions only behind ./flag.ts.
import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import type { Lang } from '../../../../shared/api'
import { islamHouseLinks } from './islamhouse'
import { machineUi, useI18n } from '../../i18n'
import { MeaningBlock } from '../../quran/Meaning'
import { hadithPath, navigate, quranPath, starterPath } from '../../quran/route'
import { ayahTied } from '../../quran/waqf'
import { contentDir } from '../../v2/lang/served'
import { fill, num } from '../../v2/daily/format'
import { IcBook, IcCheckBadge, IcChevron } from '../../v2/daily/icons'
import { openToday, Screen } from '../../v2/daily/Screen'
import { InStyle } from '../../v2/in-style'
import { hasLesson, lessonPath, LESSONS } from '../../lessons/registry'
import { STEPS as STARTER } from '../progress'
import { NM_PATH, NM_PLAN, NM_STEPS, nmStepOfPath, nmStepPath, PLAN_DAYS, questionsOf, SCREENS, stepById, type Link, type NmQuestion, type NmStep } from './data'
import { NEW_MUSLIM_QUESTIONS } from './flag'
import { goToDay, markStep, nextDay, pausePlan, rate, restartPlan, resumePlan, skipDay, startPlan, useNm } from './store'
import { NM } from './strings'
import { ShareAsCard } from '../../v2/cards/ShareAsCard'
import { adab } from '../../v2/hadith/adab'
import { makeStepDeck } from './share-step'
import { AYAT, HADITH, hadithIdOf, isAyah, loadLangTexts, type LangTexts } from './texts'
import { ArtHeadpiece, ArtStar } from '../../v2/ornament/ArtKit'
import '../starter.css'
import './new-muslim.css'

// Shown with the Arabic page alone (the label of al-Muyassar, which is Arabic).
const MUYASSAR_AR = 'التفسير الميسر'

function usePathname() {
  const [p, setP] = useState(() => location.pathname)
  useEffect(() => {
    const h = () => setP(location.pathname)
    window.addEventListener('popstate', h)
    window.addEventListener('imuslim:navigate', h)
    return () => {
      window.removeEventListener('popstate', h)
      window.removeEventListener('imuslim:navigate', h)
    }
  }, [])
  return p
}

function useLangTexts(lang: Lang): LangTexts | null {
  const [v, setV] = useState<{ lang: string; data: LangTexts | null } | null>(null)
  useEffect(() => {
    let alive = true
    loadLangTexts(lang).then((data) => alive && setV({ lang, data }))
    return () => {
      alive = false
    }
  }, [lang])
  return v?.lang === lang ? v.data : null
}

const go = (href: string) => (e: React.MouseEvent) => {
  e.preventDefault()
  openToday(href)
}

/** An ayah or a hadith of our data by its id, as our data has it. */
export function TextCard({ id, lang, tr }: { id: string; lang: Lang; tr: LangTexts | null }) {
  const { t } = useI18n()
  const S = NM[lang]
  if (isAyah(id)) {
    const a = AYAT[id]
    if (!a) return null
    const meaning = tr?.ayat[id]
    // the surah's name and the ayah's number in the reader's digits (Arabic: «المائدة: ٦»)
    const ref = lang === 'ar' ? `${a.sura_name}: ${num(a.aya, lang)}` : `${num(a.sura, lang)}:${num(a.aya, lang)}`
    return (
      <figure className="nm-text nm-ayah-box" data-text={id}>
        <blockquote className="nm-ayah" lang="ar" dir="rtl" role="text">
          {ayahTied(a.text)}
        </blockquote>
        <figcaption className="nm-verse">{fill(S.ayahRef, { ref })}</figcaption>
        {lang === 'ar' ? (
          <details className="nm-tafsir">
            <summary>{MUYASSAR_AR}</summary>
            <p lang="ar" dir="rtl">
              {a.muyassar}
            </p>
          </details>
        ) : meaning ? (
          <MeaningBlock meaning={meaning} textEn={a.text_en} />
        ) : (
          <section className="section meaning-block">
            <p className="section-label">{t.meaningAyah}</p>
            <p className="translation" lang="en" dir="ltr">
              {a.text_en}
            </p>
          </section>
        )}
        <a className="dt-source" href={quranPath(a.sura, a.aya)} onClick={go(quranPath(a.sura, a.aya))}>
          <span className="dt-source-ic">
            <IcBook size={15} />
          </span>
          <span className="dt-source-text">{S.openAyah}</span>
          <IcChevron />
        </a>
      </figure>
    )
  }
  const hid = hadithIdOf(id)
  const h = hid ? HADITH[hid] : undefined
  if (!hid || !h) return null
  const row = lang === 'ar' ? null : tr?.hadith[hid]
  return (
    <figure className="nm-text dt-hadith" data-text={id}>
      <blockquote className="dt-hadith-text" lang="ar" dir="rtl">
        {adab(h.text)}
      </blockquote>
      {row && (
        <>
          {row.lang !== lang && <p className="dt-note">{S.trEnglish}</p>}
          <p className="dt-hadith-tr" lang={row.lang} dir={contentDir(row.lang)}>
            {row.text}
          </p>
        </>
      )}
      <figcaption className="dt-hadith-meta">
        <span className="dt-grade" lang="ar" dir="rtl">
          <IcCheckBadge />
          {h.grade}
        </span>
        <span className="dt-muted" lang="ar" dir="rtl">
          {h.attribution}
        </span>
        {row && (row.grade !== h.grade || row.attribution !== h.attribution) && (
          <span className="dt-muted" lang={row.lang} dir={contentDir(row.lang)}>
            {row.grade} · {row.attribution}
          </span>
        )}
      </figcaption>
      <a className="dt-source" href={hadithPath(hid)} onClick={(e) => (e.preventDefault(), navigate(hadithPath(hid)))}>
        <span className="dt-source-ic">
          <IcBook size={15} />
        </span>
        <span className="dt-source-text">{fill(S.hadithNo, { id: num(Number(hid), lang) })}</span>
        <IcChevron />
      </a>
    </figure>
  )
}

/** A link of a step or a day: its title, its line under it, and where it goes. */
type Item = { key: string; title: string; sub?: string; href: string }
function itemOf(key: string, lang: Lang): Item | null {
  const [kind, id] = key.split(':')
  const S = NM[lang]
  if (kind === 'nm') {
    const s = stepById(id)
    return s ? { key, title: s.title[lang] ?? s.title.en, href: nmStepPath(id) } : null
  }
  if (kind === 'starter') {
    const s = STARTER.find((x) => x.id === id)
    return s ? { key, title: s.title[lang] ?? s.title.en, sub: s.q[lang] ?? s.q.en, href: starterPath(id) } : null
  }
  if (kind === 'lesson') return hasLesson(id) ? { key, title: LESSONS[id].title[lang] ?? LESSONS[id].title.en, href: lessonPath(id) } : null
  if (kind === 'screen' && SCREENS[id]) return { key, title: S[id as 'times' | 'names' | 'adhkar' | 'fatiha'], href: SCREENS[id] }
  return null
}
const linkKey = (l: Link) => (l.lesson ? `lesson:${l.lesson}` : l.starter ? `starter:${l.starter}` : `screen:${l.screen}`)

function Items({ items, testId }: { items: Item[]; testId?: string }) {
  return (
    <ul className="nm-links" data-testid={testId}>
      {items.map((it) => (
        <li key={it.key}>
          <a className="nm-link" href={it.href} onClick={go(it.href)} data-item={it.key}>
            <span className="nm-link-text">
              <span className="nm-link-title">{it.title}</span>
              {it.sub && <span className="nm-link-sub">{it.sub}</span>}
            </span>
            <IcChevron />
          </a>
        </li>
      ))}
    </ul>
  )
}

/** Our words: «ترجمة آلية» under them outside the two reviewed languages. */
function Ours({ children, lang }: { children: ReactNode; lang: Lang }) {
  const { t } = useI18n()
  return (
    <>
      {children}
      {machineUi(lang) && <p className="nm-mt">{t.badgeMT}</p>}
    </>
  )
}

export function Question({ q, lang, tr }: { q: NmQuestion; lang: Lang; tr: LangTexts | null }) {
  const S = NM[lang]
  const said = useNm().q[q.id]
  const [shown, setShown] = useState(false)
  return (
    <li className="nm-q" data-question={q.id}>
      <p className="nm-q-text">{q.q[lang] ?? q.q.en}</p>
      {!shown ? (
        <button type="button" className="dt-btn dt-btn-wide" onClick={() => setShown(true)} data-testid="nm-show">
          {S.show}
        </button>
      ) : (
        <>
          <TextCard id={q.answer} lang={lang} tr={tr} />
          <div className="dt-btn-row nm-rate">
            <button type="button" className="dt-btn" aria-pressed={said === 'knew'} onClick={() => rate(q.id, 'knew')}>
              {S.knew}
            </button>
            <button type="button" className="dt-btn" aria-pressed={said === 'again'} onClick={() => rate(q.id, 'again')}>
              {S.again}
            </button>
          </div>
          {said === 'again' && (
            <p className="dt-note" role="status">
              {S.againNote}
            </p>
          )}
        </>
      )}
    </li>
  )
}

function StepPage({ step, lang }: { step: NmStep; lang: Lang }) {
  const { t } = useI18n()
  const S = NM[lang]
  const tr = useLangTexts(lang)
  const i = NM_STEPS.indexOf(step)
  const prev = NM_STEPS[i - 1]
  const next = NM_STEPS[i + 1]
  useEffect(() => {
    markStep(step.id)
    window.scrollTo?.(0, 0)
    document.querySelector('.dt-screen')?.scrollTo?.(0, 0)
  }, [step.id])
  const links = step.links.map((l) => itemOf(linkKey(l), lang)).filter((x): x is Item => !!x)
  const qs = NEW_MUSLIM_QUESTIONS ? questionsOf(step.id) : []
  return (
    <Screen title={step.title[lang] ?? step.title.en}>
      <div className="nm-screen" data-testid="nm-step" data-step={step.id}>
        <p className="ss-where">{fill(S.stepOf, { n: num(i + 1, lang), total: num(NM_STEPS.length, lang) })}</p>
        <section className="dt-card dt-pad">
          <Ours lang={lang}>
            <p className="nm-body">{adab(step.body[lang] ?? step.body.en)}</p>
          </Ours>
        </section>
        <section aria-labelledby="nm-texts-h">
          <h2 id="nm-texts-h" className="nm-h2">
            {S.texts}
          </h2>
          {step.texts.map((id) => (
            <TextCard key={id} id={id} lang={lang} tr={tr} />
          ))}
          <ShareAsCard testId="nm-cards" make={() => makeStepDeck(step, lang)} />
        </section>
        {links.length > 0 && (
          <section className="dt-card dt-pad" aria-labelledby="nm-more-h">
            <h2 id="nm-more-h">{S.more}</h2>
            <Items items={links} testId="nm-step-links" />
          </section>
        )}
        {qs.length > 0 && (
          <section className="dt-card dt-pad nm-quiz" aria-labelledby="nm-quiz-h" data-testid="nm-quiz">
            <h2 id="nm-quiz-h">{S.quizTitle}</h2>
            <p className="dt-note">{S.quizNote}</p>
            <ol className="nm-qs">
              {qs.map((q) => (
                <Question key={q.id} q={q} lang={lang} tr={tr} />
              ))}
            </ol>
          </section>
        )}
        <nav className={`ss-pn${prev ? '' : ' is-first'}`} aria-label={S.stepsHead}>
          {prev && (
            <a className="ss-prev" href={nmStepPath(prev.id)} onClick={go(nmStepPath(prev.id))} rel="prev" data-testid="nm-prev">
              <span>{fill(t.starterPrev, { title: prev.title[lang] ?? prev.title.en })}</span>
            </a>
          )}
          {next ? (
            <a className="ss-next" href={nmStepPath(next.id)} onClick={go(nmStepPath(next.id))} rel="next" data-testid="nm-next">
              <span>{fill(t.starterNext, { title: next.title[lang] ?? next.title.en })}</span>
              <IcChevron />
            </a>
          ) : (
            <p className="ss-next">{t.starterLast}</p>
          )}
        </nav>
      </div>
    </Screen>
  )
}

function PlanCard({ lang }: { lang: Lang }) {
  const S = NM[lang]
  const { plan } = useNm()
  const dayItems = (n: number) => (NM_PLAN[n - 1]?.do ?? []).map((k) => itemOf(k, lang)).filter((x): x is Item => !!x)
  const today = NM_PLAN[plan.day - 1]
  return (
    <section className="dt-card dt-pad nm-plan" aria-labelledby="nm-plan-h" data-testid="nm-plan">
      <h2 id="nm-plan-h">{fill(S.planTitle, { n: num(PLAN_DAYS, lang) })}</h2>
      <Ours lang={lang}>
        <p className="dt-body">{S.planIntro}</p>
      </Ours>
      {!plan.on ? (
        <button type="button" className="dt-btn dt-btn-primary dt-btn-wide nm-gap" onClick={startPlan} data-testid="nm-plan-start">
          {S.planStart}
        </button>
      ) : plan.paused ? (
        <>
          <p className="dt-body nm-gap" role="status">
            {S.paused}
          </p>
          <div className="dt-btn-row">
            <button type="button" className="dt-btn dt-btn-primary" onClick={resumePlan} data-testid="nm-plan-resume">
              {S.resume}
            </button>
            <button type="button" className="dt-btn" onClick={restartPlan} data-testid="nm-plan-restart">
              {S.restart}
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="nm-today" data-testid="nm-today" data-day={plan.day}>
            <p className="nm-day">{fill(S.day, { n: num(plan.day, lang) })}</p>
            {today?.review && <p className="dt-note">{S.review}</p>}
            <Items items={dayItems(plan.day)} />
          </div>
          {plan.day < PLAN_DAYS ? (
            <div className="dt-btn-row nm-gap">
              <button type="button" className="dt-btn dt-btn-primary" onClick={nextDay} data-testid="nm-plan-next">
                {S.next}
              </button>
              <button type="button" className="dt-btn" onClick={skipDay} data-testid="nm-plan-skip">
                {S.skip}
              </button>
            </div>
          ) : (
            <p className="dt-body nm-gap">{S.planEnd}</p>
          )}
          <div className="dt-btn-row nm-gap">
            <button type="button" className="dt-textbtn" onClick={pausePlan} data-testid="nm-plan-pause">
              {S.pause}
            </button>
            <button type="button" className="dt-textbtn" onClick={restartPlan} data-testid="nm-plan-restart">
              {S.restart}
            </button>
          </div>
        </>
      )}
      {plan.on && (
        <details className="nm-days">
          <summary>{S.allDays}</summary>
          <ol className="nm-day-list">
            {NM_PLAN.map((d) => {
              // a question of the starting path by its question, so it is not taken for the step of the same name
              const titles = dayItems(d.day).map((x) => x.sub ?? x.title)
              const here = d.day === plan.day
              return (
                <li key={d.day}>
                  <button type="button" className="nm-day-btn" aria-current={here ? 'step' : undefined} onClick={() => goToDay(d.day)} data-day={d.day}>
                    <span className="nm-day-n">{fill(S.day, { n: num(d.day, lang) })}</span>
                    <span className="nm-day-t">{d.review ? S.review : titles.join(' · ')}</span>
                    {here ? <span className="nm-here">{S.current}</span> : plan.seen.includes(d.day) ? <span className="nm-seen" role="img" aria-label={S.opened}>✓</span> : null}
                  </button>
                </li>
              )
            })}
          </ol>
        </details>
      )}
    </section>
  )
}

function IndexPage({ lang }: { lang: Lang }) {
  const S = NM[lang]
  const opened = useNm().steps
  return (
    <Screen title={S.title}>
      <div className="nm-screen" data-testid="nm-index">
        {import.meta.env.VITE_ART_KIT === 'on' ? (
          <ArtHeadpiece>
            <Ours lang={lang}>
              <p className="dt-intro">{S.intro}</p>
            </Ours>
          </ArtHeadpiece>
        ) : (
          <Ours lang={lang}>
            <p className="dt-intro">{S.intro}</p>
          </Ours>
        )}
        <section aria-labelledby="nm-steps-h">
          <h2 id="nm-steps-h" className="nm-h2">
            {import.meta.env.VITE_ART_KIT === 'on' && <ArtStar />}
            {S.stepsHead}
          </h2>
          <ol className="starter-steps" data-testid="nm-steps">
            {NM_STEPS.map((s, i) => (
              <li key={s.id}>
                <a className="starter-step" href={nmStepPath(s.id)} onClick={go(nmStepPath(s.id))} data-step={s.id}>
                  <span className="starter-num" aria-hidden="true">
                    {num(i + 1, lang)}
                  </span>
                  <span className="starter-text">
                    <span className="starter-step-title">{s.title[lang] ?? s.title.en}</span>
                  </span>
                  {opened.includes(s.id) && <span className="badge badge-verified starter-read">✓ {S.opened}</span>}
                </a>
              </li>
            ))}
          </ol>
        </section>
        <PlanCard lang={lang} />
        <IslamHouseCard lang={lang} />
      </div>
    </Screen>
  )
}

/** IslamHouse's pages for the new Muslim in the reader's language (add-on 0072-add181 §4; ./islamhouse.ts): the world
 *  language's own, or the interface's, else the support language's; nothing where IslamHouse has none. */
function IslamHouseCard({ lang }: { lang: Lang }) {
  const { world, content } = useI18n()
  const S = NM[lang]
  const links = islamHouseLinks(world ?? lang, content)
  if (!links.length) return null
  return (
    <section className="dt-card dt-pad" aria-labelledby="nm-ih-h" data-testid="nm-islamhouse">
      <h2 id="nm-ih-h" className="nm-h2">
        {S.ihHead}
      </h2>
      <ul className="nm-links">
        {links.map((l) => (
          <li key={l.key}>
            <a className="nm-link" href={l.href} target="_blank" rel="noopener noreferrer" data-item={l.key} hrefLang={l.lang}>
              <span className="nm-link-text">
                <span className="nm-link-title">{S[l.key]}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
      <p className="dt-note">{S.ihNote}</p>
    </section>
  )
}

// The premium design (relay/w1/topics/newmuslim-premium.md B17), in a build with VITE_POLISH_NEWMUSLIM=on only: the
// path and a step with every text and button of this page (premium/NewMuslimPremium.tsx). Off, the branch is dead
// code and its chunk is not in the build (as VITE_POLISH_G1, v2/polish/flag.ts).
const Premium = import.meta.env.VITE_POLISH_NEWMUSLIM === 'on' ? lazy(() => import('./premium/NewMuslimPremium')) : null
// The same page in «حبر» (theme/newmuslim/NewMuslimInk.tsx, the board newmuslim.png of all-pages-1224), beside it in a build
// with VITE_THEME_INK=on as well; in any other build it is null (v2/in-style.tsx).
const NmInk = import.meta.env.VITE_THEME_INK === 'on' && import.meta.env.VITE_POLISH_NEWMUSLIM === 'on' ? lazy(() => import('../../theme/newmuslim/NewMuslimInk')) : null

/** /today/newmuslim and /today/newmuslim/<step>. */
export function NewMuslim() {
  const { lang } = useI18n()
  const id = nmStepOfPath(usePathname())
  const step = id ? stepById(id) : undefined
  useEffect(() => {
    if (id && !step) navigate(NM_PATH, { replace: true })
  }, [id, step])
  if (import.meta.env.VITE_POLISH_NEWMUSLIM === 'on' && Premium) {
    if (id && !step) return null
    const ornate = (
      <Suspense fallback={null}>
        <Premium step={step} lang={lang} />
      </Suspense>
    )
    return NmInk ? <InStyle ink={<NmInk step={step} lang={lang} />} ornate={ornate} /> : ornate
  }
  if (id) return step ? <StepPage key={step.id} step={step} lang={lang} /> : null
  return <IndexPage lang={lang} />
}
