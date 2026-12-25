// «المسلم الجديد» in «حبر» (the approved boards all-pages-1224/screens/newmuslim.png and newmuslim/ink/ink-path-*.png,
// ink-step-*.png; newmuslim/ink/addendum.md; all-pages-1224.md §5 «أ، ج»), read only in a build with VITE_THEME_INK=on and
// VITE_POLISH_NEWMUSLIM=on, and only when the reader's style is «حبر». Everything of the ornate page is here
// (starter/new-muslim/premium/NewMuslimPremium.tsx), from the same places: the steps, the plan and the texts
// (starter/new-muslim/data.ts, texts.ts: the ayah and the hadith letter for letter with their reference, grade and
// attribution), the reader's own state (store.ts), the reminder (premium/nm-remind-prefs.ts), the same words.
//   the path: the intro in the rose headpiece; «أول ٣٠ يومًا» with its thirty dots, no number on any (CLAUDE.md §11), the
//     one filled button for what comes now and under it the day's two moves alone, its days in a sheet with «أوقف الخطة» and
//     «ابدأ من جديد» at their end, each done at once with «تراجع» for five seconds (the council of 24 Dec 2026, second list,
//     item 21), «ذكّرني كل يوم» in the app;
//     the six steps as a road; the two lessons, the question, IslamHouse's pages;
//   a step: where it is, our words, every text in the manuscript's frame with its listening and its place in the Mushaf,
//     al-Muyassar or its meaning under it, and «شارك كبطاقة» of them; what it leads to; the previous and the next at the foot, near the thumb
//     (all-pages-1224.md §4 1).
import { useEffect, useState, type ReactNode } from 'react'
import type { Lang } from '../../../../shared/api'
import { langDir } from '../../../../shared/langs'
import { Sheet } from '../../components/Sheet'
import { machineUi, useI18n } from '../../i18n'
import { hasLesson, lessonPath, LESSONS } from '../../lessons/registry'
import { platform } from '../../native/platform'
import { MeaningBlock } from '../../quran/Meaning'
import { hadithPath, navigate, quranPath } from '../../quran/route'
import { NM_PATH, NM_PLAN, NM_STEPS, nmStepPath, PLAN_DAYS, questionsOf, type NmStep } from '../../starter/new-muslim/data'
import { NEW_MUSLIM_QUESTIONS } from '../../starter/new-muslim/flag'
import { islamHouseLinks } from '../../starter/new-muslim/islamhouse'
import { Question } from '../../starter/new-muslim/NewMuslim'
import { dayDots, dayItems, dayName, hereStep, stepLine, stepLinks, stepStates, type NmItem } from '../../starter/new-muslim/premium/nm-premium-model'
import { loadRemind, saveRemind, useRemind, type NmRemind } from '../../starter/new-muslim/premium/nm-remind-prefs'
import { NM_PREMIUM } from '../../starter/new-muslim/premium/strings-nm-premium'
import { goToDay, markStep, nextDay, pausePlan, putPlan, restartPlan, resumePlan, skipDay, startPlan, useNm, type Plan as PlanState } from '../../starter/new-muslim/store'
import { makeStepDeck } from '../../starter/new-muslim/share-step'
import { NM } from '../../starter/new-muslim/strings'
import { AYAT, HADITH, hadithIdOf, isAyah, loadLangTexts, type LangTexts } from '../../starter/new-muslim/texts'
import { fill, num, timeOf } from '../../v2/daily/format'
import { ShareAsCard } from '../../v2/cards/ShareAsCard'
import { usePlace } from '../../v2/daily/place'
import { openToday } from '../../v2/daily/Screen'
import { TODAY } from '../../v2/daily/strings-today'
import { showLookToast } from '../../v2/home/sky/look-toast'
import { SKY_TEXT } from '../../v2/home/sky/strings'
import { focusAskSoon } from '../../v2/home/focus-ask'
import { contentDir } from '../../v2/lang/served'
import { adab } from '../../v2/hadith/adab'
import { InkBell, InkBook, InkButton, InkChevron, InkChip, InkChips, InkFrame, InkHeadpiece, InkLink, InkList, InkNum, InkOut, InkPage, InkPrivacy, InkRow, InkSection, InkSub, InkSwitch, InkTick } from '../kit'
import { NM_FRAMES } from './frames'
import { HafsAyah } from './HafsAyah'
import { Listen, ListenNotes } from './listen'
import '../../v2/daily/today.css'
import '../../starter/new-muslim/new-muslim.css'
import './newmuslim-ink.css'
import { countsApart } from '../../i18n/digits'

/** How long «تراجع» stays. */
const UNDO_MS = 5000

// Shown with the Arabic page alone (the label of al-Muyassar, which is Arabic), as on the ornate page.
const MUYASSAR_AR = 'التفسير الميسر'

/** The reminder lives in the phone app only (local notifications), as on the ornate page; the e2e shows its row on the web. */
const remindersHere = () => platform() !== 'web' || !!(globalThis as { __nmRemindersHere?: unknown }).__nmRemindersHere
function replan(lang: string, ask: boolean): Promise<string> {
  if (platform() === 'web') return Promise.resolve('ok')
  return import('../../native/device').then((d) => d.applyNmReminder(lang, ask)).catch(() => 'error')
}

const go = (href: string) => (e: { preventDefault: () => void }) => {
  e.preventDefault()
  openToday(href)
}

function useLangTexts(lang: Lang): LangTexts | null {
  const [v, setV] = useState<{ lang: string; data: LangTexts | null } | null>(null)
  useEffect(() => {
    let alive = true
    void loadLangTexts(lang).then((data) => alive && setV({ lang, data }))
    return () => {
      alive = false
    }
  }, [lang])
  return v?.lang === lang ? v.data : null
}

/** Our words: «ترجمة آلية» under them outside the two reviewed languages. */
function Ours({ children, lang }: { children: ReactNode; lang: Lang }) {
  const { t } = useI18n()
  return (
    <>
      {children}
      {machineUi(lang) && <p className="ni-mt">{t.badgeMT}</p>}
    </>
  )
}

/** Our words with «ﷺ» in the text's own font, where it is one drawn word (the board's .saw); no letter of them changed. */
const withPbuh = (text: string) => text.split(/(ﷺ)/).map((x, i) => (x === 'ﷺ' ? <span key={i} className="ni-pbuh">{x}</span> : x))

/* ───────────────────────────── the path ───────────────────────────── */

function Remind({ lang, paused }: { lang: Lang; paused: boolean }) {
  const P = NM_PREMIUM[lang]
  const r = useRemind()
  const [place] = usePlace()
  const [denied, setDenied] = useState(false)
  const change = (next: NmRemind, ask: boolean) => {
    saveRemind(next)
    void replan(lang, ask).then((x) => setDenied(ask && x === 'denied'))
  }
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
  const [h, m] = r.clock.split(':').map(Number)
  const when = r.mode === 'asr' ? P.afterAsr : fill(P.atTime, { time: timeOf(new Date(2026, 0, 1, h, m), lang, tz) })
  return (
    <div className="ni-remind" data-testid="nm-remind">
      <div className="ni-remind-row">
        <span className="ni-bell">
          <InkBell />
        </span>
        <span className="ik-row-text">
          <span className="ik-row-t" id="ni-rem-h">
            {P.remind}
          </span>
          <InkSub>{paused ? P.remindPaused : countsApart(`${when} · ${P.noPaused}`, lang)}</InkSub>
        </span>
        <InkSwitch on={r.on} onChange={(on) => change({ ...r, on }, on)} labelledBy="ni-rem-h" testId="nm-remind-switch" />
      </div>
      {r.on && !paused && (
        <div className="ni-when">
          <InkChips label={P.remind} wrap>
            <InkChip on={r.mode === 'asr'} onClick={() => change({ ...r, mode: 'asr' }, false)} testId="nm-remind-asr">
              {P.afterAsr}
            </InkChip>
            <InkChip on={r.mode === 'clock'} onClick={() => change({ ...r, mode: 'clock' }, false)} testId="nm-remind-clock">
              {P.otherTime}
            </InkChip>
          </InkChips>
          {r.mode === 'clock' && <input type="time" className="ni-time" value={r.clock} aria-label={P.timeLabel} onChange={(e) => e.target.value && change({ ...r, clock: e.target.value }, false)} data-testid="nm-remind-time" />}
        </div>
      )}
      {r.on && !paused && r.mode === 'asr' && !place && (
        <p className="ni-note" data-testid="nm-remind-place">
          {P.needPlace}
        </p>
      )}
      {denied && (
        <p className="ni-note" role="status">
          {TODAY[lang].bellDeniedApp}
        </p>
      )}
    </div>
  )
}

function Plan({ lang }: { lang: Lang }) {
  const S = NM[lang]
  const P = NM_PREMIUM[lang]
  const { plan } = useNm()
  const [days, setDays] = useState(false)
  // a change of the plan plans the reminder again on the phone (a pause takes the pending ones away)
  const act = (f: () => void) => () => {
    f()
    if (loadRemind().on) void replan(lang, false)
  }
  const items = dayItems(plan.day, lang)
  const today = NM_PLAN[plan.day - 1]
  const first: NmItem | undefined = items[0]
  /** Done at once, the sheet closed, and for five seconds what it did with «تراجع» (all-pages-1224.md §4 6: no question before). */
  const withUndo = (f: () => void, said: string) => () => {
    const was = plan
    setDays(false)
    act(f)()
    showLookToast({ text: said, undo: SKY_TEXT[lang].undo, onUndo: act(() => putPlan(was)), dir: langDir(lang), lang, ms: UNDO_MS, className: 'ni-toast' })
  }
  return (
    <section className="ni-plan" aria-labelledby="nm-plan-h" data-testid="nm-plan">
      <div className="ni-plan-h">
        <InkSection id="nm-plan-h">{fill(S.planTitle, { n: num(PLAN_DAYS, lang) })}</InkSection>
        {plan.on && (
          <button type="button" className="ni-days ik-tap" aria-haspopup="dialog" onClick={() => setDays(true)} data-testid="nm-days-toggle">
            {S.allDays}
            <InkChevron size={14} />
          </button>
        )}
      </div>
      {!plan.on ? (
        <>
          <Ours lang={lang}>
            <p className="ni-p">{S.planIntro}</p>
          </Ours>
          <InkButton className="ni-wide" onClick={act(startPlan)} testId="nm-plan-start">
            {S.planStart}
          </InkButton>
        </>
      ) : plan.paused ? (
        <>
          <p className="ni-p" role="status">
            {S.paused}
          </p>
          <InkButton className="ni-wide" onClick={act(resumePlan)} testId="nm-plan-resume">
            {S.resume}
          </InkButton>
        </>
      ) : (
        <>
          <div data-testid="nm-today" data-day={plan.day}>
            <p className="ni-day">{fill(S.day, { n: num(plan.day, lang) })}</p>
            <p className="ni-name">{dayName(plan.day, lang)}</p>
            {/* a question of the starting path alone that day: its question under its title */}
            {items.length === 1 && first?.sub && (
              <p className="ni-p" data-testid="nm-today-q">
                {first.sub}
              </p>
            )}
            {today?.review && <p className="ni-p">{S.review}</p>}
          </div>
          <div className="ni-dots" aria-hidden="true" data-testid="nm-dots">
            {dayDots(plan).map((d) => (
              <i key={d.day} className={`${d.seen ? 'is-seen' : ''}${d.today ? ' is-today' : ''}${d.review ? ' is-review' : ''}`.trim() || undefined} />
            ))}
          </div>
          {items.length > 1 && (
            <div className="ni-items">
              {items.map((it) => (
                <InkRow key={it.key} title={it.sub ?? it.title} href={it.href} onClick={() => openToday(it.href)} testId={`nm-item-${it.key}`} />
              ))}
            </div>
          )}
          {first && (
            <InkButton
              className="ni-wide"
              onClick={() => {
                // the last day opened is kept as opened (store.ts nextDay keeps the last day): the reminders then stop
                if (plan.day >= PLAN_DAYS && !plan.seen.includes(PLAN_DAYS)) act(nextDay)()
                openToday(first.href)
              }}
              testId="nm-open-today"
            >
              {P.openToday}
            </InkButton>
          )}
          {plan.day < PLAN_DAYS ? (
            <div className="ni-links">
              <InkLink onClick={act(nextDay)} testId="nm-plan-next">
                {S.next}
              </InkLink>
              <InkLink onClick={act(skipDay)} testId="nm-plan-skip">
                {S.skip}
              </InkLink>
            </div>
          ) : (
            <p className="ni-p">{S.planEnd}</p>
          )}
        </>
      )}
      {plan.on && (
        <Ours lang={lang}>
          <p className="ni-note">{S.planIntro}</p>
        </Ours>
      )}
      {plan.on && remindersHere() && <Remind lang={lang} paused={plan.paused} />}
      <Sheet open={days} onClose={() => setDays(false)} title={S.allDays}>
        <PlanDays
          lang={lang}
          plan={plan}
          onDay={(d) => {
            act(() => goToDay(d))()
            setDays(false)
          }}
          onPause={withUndo(pausePlan, S.paused)}
          onRestart={withUndo(restartPlan, fill(S.day, { n: num(1, lang) }))}
        />
      </Sheet>
    </section>
  )
}

/** «أيام الخطة»: the thirty, each a way to it; and at their end the plan stopped for now, and begun again. */
export function PlanDays({ lang, plan, onDay, onPause, onRestart }: { lang: Lang; plan: PlanState; onDay: (d: number) => void; onPause: () => void; onRestart: () => void }) {
  const S = NM[lang]
  return (
    <>
      <ol className="ni-day-list" id="ni-days">
        {NM_PLAN.map((d) => {
          const titles = dayItems(d.day, lang).map((x) => x.sub ?? x.title)
          const here = d.day === plan.day
          return (
            <li key={d.day}>
              <button type="button" className="ni-day-b" aria-current={here ? 'step' : undefined} onClick={() => onDay(d.day)} data-day={d.day}>
                <span className="ni-day-n">{fill(S.day, { n: num(d.day, lang) })}</span>
                <span className="ni-day-t">{d.review ? S.review : titles.join(' · ')}</span>
                {here ? (
                  <span className="ik-now">{S.current}</span>
                ) : plan.seen.includes(d.day) ? (
                  <span className="ni-day-seen" role="img" aria-label={S.opened}>
                    <InkTick size={14} />
                  </span>
                ) : null}
              </button>
            </li>
          )
        })}
      </ol>
      <div className="ni-links ni-plan-end">
        {!plan.paused && (
          <InkLink onClick={onPause} testId="nm-plan-pause">
            {S.pause}
          </InkLink>
        )}
        <InkLink onClick={onRestart} testId="nm-plan-restart">
          {S.restart}
        </InkLink>
      </div>
    </>
  )
}

function Road({ lang }: { lang: Lang }) {
  const S = NM[lang]
  const nm = useNm()
  const states = stepStates(nm.steps, hereStep(nm.steps, nm.plan))
  return (
    <ol className="ni-road ik-list" data-testid="nm-steps">
      {NM_STEPS.map((s, i) => (
        <li key={s.id} className={`ni-st is-${states[i]}`}>
          <a className="ni-st-a ik-tap" href={nmStepPath(s.id)} onClick={go(nmStepPath(s.id))} data-step={s.id} data-state={states[i]} aria-current={states[i] === 'here' ? 'step' : undefined}>
            <span className="ni-md" aria-hidden="true">
              {states[i] === 'open' ? <InkTick size={14} /> : <InkNum>{num(i + 1, lang)}</InkNum>}
            </span>
            <span className="ni-st-t">
              <span className="ni-st-h">
                <span className="ni-st-n">{s.title[lang] ?? s.title.en}</span>
                {states[i] === 'open' && <span className="ni-st-open">{S.opened}</span>}
                {states[i] === 'here' && <span className="ik-now">{S.current}</span>}
              </span>
              <InkSub>{stepLine(s, lang)}</InkSub>
            </span>
            <InkChevron />
          </a>
        </li>
      ))}
    </ol>
  )
}

const LEARN_ICON: Record<string, ReactNode> = {
  wudu: <path d="M4 9c2-1.6 4-1.6 6 0s4 1.6 6 0 3-1.2 4-.6M4 13.5c2-1.6 4-1.6 6 0s4 1.6 6 0 3-1.2 4-.6M4 18c2-1.6 4-1.6 6 0s4 1.6 6 0 3-1.2 4-.6" />,
  prayer: <path d="M6 20V11a6 6 0 0 1 12 0v9M4 20h16M9.5 20v-6a2.5 2.5 0 0 1 5 0v6" />,
}

function IslamHouse({ lang }: { lang: Lang }) {
  const { world, content } = useI18n()
  const S = NM[lang]
  const links = islamHouseLinks(world ?? lang, content)
  if (!links.length) return null
  return (
    <section aria-labelledby="nm-ih-h" data-testid="nm-islamhouse">
      <InkSection id="nm-ih-h">{S.ihHead}</InkSection>
      <div className="ik-list">
        {links.map((l) => (
          <a key={l.key} className="ik-row is-link" href={l.href} target="_blank" rel="noopener noreferrer" data-item={l.key} hrefLang={l.lang}>
            <span className="ik-row-text">
              <span className="ik-row-t">{S[l.key]}</span>
            </span>
            <span className="ni-out">
              <InkOut />
            </span>
          </a>
        ))}
      </div>
      <p className="ni-note">{S.ihNote}</p>
    </section>
  )
}

function IndexInk({ lang }: { lang: Lang }) {
  const S = NM[lang]
  const P = NM_PREMIUM[lang]
  const { t } = useI18n()
  const lessons = [
    { id: 'wudu', sub: P.wuduSub },
    { id: 'prayer', sub: P.prayerSub },
  ].filter((x) => hasLesson(x.id))
  return (
    <InkPage title={S.title} testId="nm-ink" className="ni" frames={NM_FRAMES}>
      <InkHeadpiece>
        <Ours lang={lang}>
          <p className="ni-intro">{S.intro}</p>
        </Ours>
      </InkHeadpiece>
      <div data-testid="nm-index">
        <Plan lang={lang} />
        <section aria-labelledby="nm-steps-h">
          <InkSection id="nm-steps-h">{S.stepsHead}</InkSection>
          <Road lang={lang} />
        </section>
        {lessons.length > 0 && (
          <section aria-labelledby="nm-learn-h" data-testid="nm-learn">
            <InkSection id="nm-learn-h">{P.learnHead}</InkSection>
            <InkList>
              {lessons.map((x) => (
                <InkRow
                  key={x.id}
                  lead={
                    <span className="ni-lead">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                        {LEARN_ICON[x.id]}
                      </svg>
                    </span>
                  }
                  title={LESSONS[x.id].title[lang] ?? LESSONS[x.id].title.en}
                  sub={<InkSub>{x.sub}</InkSub>}
                  href={lessonPath(x.id)}
                  onClick={() => openToday(lessonPath(x.id))}
                  testId={`nm-lesson-${x.id}`}
                />
              ))}
            </InkList>
          </section>
        )}
        <section className="ni-ask" data-testid="nm-ask">
          <p>{fill(P.askLine, { app: t.appName })}</p>
          <InkButton
            kind="line"
            onClick={() => {
              navigate('/')
              focusAskSoon()
            }}
            testId="nm-ask-btn"
          >
            {P.askBtn}
          </InkButton>
        </section>
        <IslamHouse lang={lang} />
      </div>
    </InkPage>
  )
}

/* ───────────────────────────── a step ───────────────────────────── */

/** An ayah or a hadith of our data by its id, as our data has it (starter/new-muslim/texts.ts), in the manuscript's frame; the
 *  ayah in the mushaf's own script and face (HafsAyah.tsx). */
export function StepText({ id, lang, tr }: { id: string; lang: Lang; tr: LangTexts | null }) {
  const { t } = useI18n()
  const S = NM[lang]
  if (isAyah(id)) {
    const a = AYAT[id]
    if (!a) return null
    const meaning = tr?.ayat[id]
    const ref = lang === 'ar' ? `${a.sura_name}: ${num(a.aya, lang)}` : `${num(a.sura, lang)}:${num(a.aya, lang)}`
    return (
      <figure className="ni-text" data-text={id}>
        {/* a short ayah in the small frame, so its words are not lost in it */}
        <InkFrame small={a.text.length < 60}>
          <blockquote className="ni-ayah" lang="ar" dir="rtl" data-testid="nm-ayah">
            <HafsAyah sura={a.sura} aya={a.aya} text={a.text} />
          </blockquote>
        </InkFrame>
        <figcaption className="ni-ref">{fill(S.ayahRef, { ref })}</figcaption>
        <div className="ni-acts">
          <Listen sura={a.sura} aya={a.aya} />
          <InkLink icon={<InkBook size={16} />} href={quranPath(a.sura, a.aya)} onClick={go(quranPath(a.sura, a.aya))} testId="nm-open-ayah">
            {S.openAyah}
          </InkLink>
        </div>
        <ListenNotes sura={a.sura} aya={a.aya} />
        {lang === 'ar' ? (
          <div className="ni-under">
            <p className="ni-under-h">{MUYASSAR_AR}</p>
            <p lang="ar" dir="rtl" data-testid="nm-muyassar">
              {a.muyassar}
            </p>
          </div>
        ) : meaning ? (
          <div className="ni-under">
            <MeaningBlock meaning={meaning} textEn={a.text_en} />
          </div>
        ) : (
          <section className="section meaning-block ni-under">
            <p className="section-label">{t.meaningAyah}</p>
            <p className="translation" lang="en" dir="ltr">
              {a.text_en}
            </p>
          </section>
        )}
      </figure>
    )
  }
  const hid = hadithIdOf(id)
  const h = hid ? HADITH[hid] : undefined
  if (!hid || !h) return null
  const row = lang === 'ar' ? null : tr?.hadith[hid]
  return (
    <figure className="ni-text" data-text={id}>
      <InkFrame>
        <blockquote className="ni-hadith" lang="ar" dir="rtl" data-testid="nm-hadith">
          {adab(h.text)}
        </blockquote>
      </InkFrame>
      <figcaption className="ni-ref">
        <span className="ni-grade" lang="ar" dir="rtl" data-testid="nm-grade">
          {h.grade}
        </span>
        {' · '}
        <span lang="ar" dir="rtl" data-testid="nm-attribution">
          {h.attribution}
        </span>
        {row && (row.grade !== h.grade || row.attribution !== h.attribution) && (
          <span className="ni-ref-tr" lang={row.lang} dir={contentDir(row.lang)}>
            {row.grade} · {row.attribution}
          </span>
        )}
      </figcaption>
      <div className="ni-acts">
        <InkLink
          icon={<InkBook size={16} />}
          href={hadithPath(hid)}
          onClick={(e) => {
            e.preventDefault()
            navigate(hadithPath(hid))
          }}
        >
          {fill(S.hadithNo, { id: num(Number(hid), lang) })}
        </InkLink>
      </div>
      {row && (
        <div className="ni-under">
          {row.lang !== lang && <p className="ni-note">{S.trEnglish}</p>}
          <p lang={row.lang} dir={contentDir(row.lang)}>
            {row.text}
          </p>
        </div>
      )}
    </figure>
  )
}

function Rows({ items, testId }: { items: NmItem[]; testId: string }) {
  return (
    <InkList testId={testId}>
      {items.map((it) => (
        <InkRow key={it.key} title={it.title} sub={it.sub && <InkSub>{it.sub}</InkSub>} href={it.href} onClick={() => openToday(it.href)} testId={`nm-item-${it.key}`} />
      ))}
    </InkList>
  )
}

function StepInk({ step, lang }: { step: NmStep; lang: Lang }) {
  const { t } = useI18n()
  const S = NM[lang]
  const P = NM_PREMIUM[lang]
  const tr = useLangTexts(lang)
  const i = NM_STEPS.indexOf(step)
  const prev = NM_STEPS[i - 1]
  const next = NM_STEPS[i + 1]
  useEffect(() => {
    markStep(step.id)
    window.scrollTo?.(0, 0)
    document.querySelector('.dt-screen')?.scrollTo?.(0, 0)
  }, [step.id])
  const links = stepLinks(step, lang)
  const qs = NEW_MUSLIM_QUESTIONS ? questionsOf(step.id) : []
  const to = next ? nmStepPath(next.id) : NM_PATH
  const foot = (
    <nav className="ni-foot" aria-label={S.stepsHead}>
      {prev && (
        <a className="ik-btn is-line ni-prev" href={nmStepPath(prev.id)} onClick={go(nmStepPath(prev.id))} rel="prev" data-testid="nm-prev">
          {fill(t.starterPrev, { title: prev.title[lang] ?? prev.title.en })}
        </a>
      )}
      <a className="ik-btn ni-next" href={to} onClick={go(to)} rel={next ? 'next' : undefined} data-testid={next ? 'nm-next' : 'nm-back-path'}>
        {next ? fill(P.nextStep, { title: next.title[lang] ?? next.title.en }) : P.backToPath}
      </a>
    </nav>
  )
  return (
    <InkPage title={step.title[lang] ?? step.title.en} testId="nm-ink-step" className="ni" frames={NM_FRAMES} foot={foot}>
      <div data-testid="nm-step" data-step={step.id}>
        <div className="ni-where">
          <span>{fill(S.stepOf, { n: num(i + 1, lang), total: num(NM_STEPS.length, lang) })}</span>
          <span className="ni-segs" aria-hidden="true">
            {NM_STEPS.map((s) => (
              <i key={s.id} className={s.id === step.id ? 'is-on' : undefined} />
            ))}
          </span>
        </div>
        <Ours lang={lang}>
          <p className="ni-body">{adab(step.body[lang] ?? step.body.en, withPbuh)}</p>
        </Ours>
        <section aria-labelledby="nm-texts-h">
          <InkSection id="nm-texts-h">{S.texts}</InkSection>
          {step.texts.map((id) => (
            <StepText key={id} id={id} lang={lang} tr={tr} />
          ))}
          <ShareAsCard className="ik-btn is-line is-gold" testId="nm-cards" make={() => makeStepDeck(step, lang)} />
        </section>
        {links.more.length > 0 && (
          <section aria-labelledby="nm-more-h">
            <InkSection id="nm-more-h">{S.more}</InkSection>
            <Rows items={links.more} testId="nm-step-links" />
          </section>
        )}
        {links.starter.length > 0 && (
          <section aria-labelledby="nm-start-h">
            <InkSection id="nm-start-h">{P.inStarter}</InkSection>
            <Rows items={links.starter} testId="nm-step-starter" />
          </section>
        )}
        {qs.length > 0 && (
          <section className="nm-quiz" aria-labelledby="nm-quiz-h" data-testid="nm-quiz">
            <InkSection id="nm-quiz-h">{S.quizTitle}</InkSection>
            <p className="ni-note">{S.quizNote}</p>
            <ol className="nm-qs">
              {qs.map((q) => (
                <Question key={q.id} q={q} lang={lang} tr={tr} />
              ))}
            </ol>
          </section>
        )}
        {!next && <p className="ni-note is-mid">{t.starterLast}</p>}
        <InkPrivacy>{P.privacy}</InkPrivacy>
      </div>
    </InkPage>
  )
}

/** /today/newmuslim (the path and the plan) and /today/newmuslim/<step> (a step), from starter/new-muslim/NewMuslim.tsx. */
export default function NewMuslimInk({ step, lang }: { step?: NmStep; lang: Lang }) {
  return step ? <StepInk key={step.id} step={step} lang={lang} /> : <IndexInk lang={lang} />
}
