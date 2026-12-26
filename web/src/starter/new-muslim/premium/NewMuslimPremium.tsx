// «المسلم الجديد» in the premium design (relay/w1/topics/newmuslim-premium.md B17, Talal 14 Dec 17:58; the board
// relay/w1/0072-review-queue/design-audit/newmuslim/ final-path.png, final-step.png, models_nm.html), read only in a
// build with VITE_POLISH_NEWMUSLIM=on (../NewMuslim.tsx). Every text, step, link and button of the current page is here,
// open and whole (nothing folded but al-Muyassar under its ayah, as on the board, and the plan's day list, as now):
//   - the path: the painted header (PremiumPage, banner2, nothing under the clock or the island), the hero painting
//     (art/nm_hero.jpg, Gemini; COMPONENTS) in the gold frame with the page's intro; the plan's lapis card with its
//     thirty dots (no number), «افتح خطوة اليوم» and the plan's own buttons, and «ذكّرني كل يوم» (the phone app only, as
//     the goals' reminders: ./nm-reminder.ts); the six steps as a path; «تعلّم بالصورة» with B14's two paintings; «اسأل»;
//     «من موقع دار الإسلام بلغتك» as it is;
//   - a step: «الخطوة ١ من ٦», our words in the framed card, every text in its own frame from our data letter for letter
//     (../texts.ts: the ayah with its reference, «استمع» from the reader's own recitation (mp3quran, the chosen reciter,
//     never a machine voice; hidden when it cannot play), «افتحها في المصحف», al-Muyassar under it; the hadith with its
//     grade and attribution as HadeethEnc gives them), the links as chips, «التالي», and the privacy line.
// The night, the time light, the ink centring and the motion are PremiumPage's (polish/empty); the one moment of this
// screen is the gold medallion of «أنت هنا» lighting once (200 ms, none with «تقليل الحركة»).
import { useEffect, useState, type ReactNode } from 'react'
import type { Lang } from '../../../../../shared/api'
import { machineUi, useI18n } from '../../../i18n'
import { MeaningBlock } from '../../../quran/Meaning'
import { RecitationCredit } from '../../../quran/Listen'
import { hasRecitation, pause, play, playableOffline, prime, resume, stop, useOnline, useRecitation, useReciter } from '../../../quran/recitation'
import { RECITATION } from '../../../quran/recitation-strings'
import { useDownloads } from '../../../quran/downloads'
import { hadithPath, navigate, quranPath } from '../../../quran/route'
import { ayahTied } from '../../../quran/waqf'
import { hasLesson, lessonPath, LESSONS } from '../../../lessons/registry'
import { platform } from '../../../native/platform'
import { contentDir } from '../../../v2/lang/served'
import { fill, num, timeOf } from '../../../v2/daily/format'
import { IcBook, IcCheckBadge, IcChevron } from '../../../v2/daily/icons'
import { usePlace } from '../../../v2/daily/place'
import { openToday } from '../../../v2/daily/Screen'
import { TODAY } from '../../../v2/daily/strings-today'
import { focusAskSoon } from '../../../v2/home/focus-ask'
import { Medal, PremiumPage } from '../../../v2/polish/empty/PremiumPage'
import type { InkAxes } from '../../../v2/ink-centre'
import wuduArt from './art/wudu_bg.jpg'
import prayerArt from './art/prayer_court_rug.jpg'
import { NM_PATH, NM_PLAN, NM_STEPS, nmStepPath, PLAN_DAYS, questionsOf, type NmStep } from '../data'
import { NEW_MUSLIM_QUESTIONS } from '../flag'
import { islamHouseLinks } from '../islamhouse'
import { Question } from '../NewMuslim'
import { goToDay, markStep, nextDay, pausePlan, restartPlan, resumePlan, skipDay, startPlan, useNm } from '../store'
import { NM } from '../strings'
import { ShareAsCard } from '../../../v2/cards/ShareAsCard'
import { makeStepDeck } from '../share-step'
import { AYAT, HADITH, hadithIdOf, isAyah, loadLangTexts, type LangTexts } from '../texts'
import { dayDots, dayItems, dayName, hereStep, listenShown, stepLine, stepLinks, stepStates, type NmItem } from './nm-premium-model'
import { loadRemind, saveRemind, useRemind, type NmRemind } from './nm-remind-prefs'
import { countsApart } from '../../../i18n/digits'
import { adab } from '../../../v2/hadith/adab'
import { NM_PREMIUM } from './strings-nm-premium'
import hero from './art/nm_hero.jpg'
import '../../starter.css'
import '../new-muslim.css'
import './nm-premium.css'

// Shown with the Arabic page alone (the label of al-Muyassar, which is Arabic), as on the current page.
const MUYASSAR_AR = 'التفسير الميسر'

/** The frames of this screen centred by their ink (ink-nudge.ts), with PremiumPage's own. */
const NMP_FRAMES: Record<string, InkAxes> = {
  '.nmp-gold': 'both',
  '.nmp-md': 'both',
  '.nmp-tag': 'both',
  '.nmp-next': 'both',
  '.nmp-link': 'both',
  '.nmp-ask-btn': 'both',
}
/** What the night's stars keep clear of, with PremiumPage's frames. */
const NMP_WHOLE = '.nmp-plan, .nmp-tile, .nmp-ask, .nmp-chips, .nmp-next, .nmp-where'

/** The reminders live in the phone app only (local notifications), as the goals' (Goals.tsx remindersHere); the e2e
 *  shows the row on the web to measure it (it plans nothing there). */
const remindersHere = () => platform() !== 'web' || !!(globalThis as { __nmRemindersHere?: unknown }).__nmRemindersHere
/** Plan again on the phone after a change of the reminder or of the plan (a pause takes the pending ones away). */
function replan(lang: string, ask: boolean): Promise<string> {
  if (platform() === 'web') return Promise.resolve('ok')
  return import('../../../native/device').then((d) => d.applyNmReminder(lang, ask)).catch(() => 'error')
}

const go = (href: string) => (e: React.MouseEvent) => {
  e.preventDefault()
  openToday(href)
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

/** Our words: «ترجمة آلية» under them outside the two reviewed languages, as on the current page. */
function Ours({ children, lang }: { children: ReactNode; lang: Lang }) {
  const { t } = useI18n()
  return (
    <>
      {children}
      {machineUi(lang) && <p className="nm-mt">{t.badgeMT}</p>}
    </>
  )
}

const Svg = ({ children, size = 18 }: { children: ReactNode; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {children}
  </svg>
)
const IcSpeaker = () => (
  <Svg>
    <path d="M5 10v4h3l4 3.5v-11L8 10z" />
    <path d="M15.5 9a4 4 0 0 1 0 6M18 7a7 7 0 0 1 0 10" />
  </Svg>
)
const IcStopS = () => (
  <Svg>
    <rect x="6.5" y="6.5" width="11" height="11" rx="1.6" fill="currentColor" />
  </Svg>
)
const IcPauseS = () => (
  <Svg>
    <path d="M8 5v14M16 5v14" strokeWidth="2.6" />
  </Svg>
)
const IcBellS = () => (
  <Svg size={17}>
    <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" />
    <path d="M10 20.5a2 2 0 0 0 4 0" />
  </Svg>
)
const IcAsk = () => (
  <Svg size={19}>
    <path d="M5 18.5V7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H9z" />
    <path d="M9 9.5h6M9 12.5h4" />
  </Svg>
)
const IcExt = () => (
  <Svg size={16}>
    <path d="M14 5h5v5M19 5l-8 8M17 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h4" />
  </Svg>
)
const IcLockS = () => (
  <Svg size={14}>
    <rect x="5" y="11" width="14" height="9" rx="2" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </Svg>
)
const IcCheck = () => (
  <Svg size={17}>
    <path d="M5 12.5l4.5 4.5L19 7.5" strokeWidth="2.4" />
  </Svg>
)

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
  const clock = timeOf(new Date(2026, 0, 1, h, m), lang, tz)
  const when = r.mode === 'asr' ? P.afterAsr : fill(P.atTime, { time: clock })
  return (
    <div className="nmp-rem-wrap" data-testid="nm-remind">
      <div className="nmp-rem">
        <span className="nmp-bell" aria-hidden="true">
          <IcBellS />
        </span>
        <span className="nmp-rem-t">
          <b id="nmp-rem-h">{P.remind}</b>
          <i>{paused ? P.remindPaused : countsApart(`${when} · ${P.noPaused}`, lang)}</i>
        </span>
        <button
          type="button"
          role="switch"
          className="nmp-sw"
          aria-checked={r.on}
          aria-labelledby="nmp-rem-h"
          onClick={() => change({ ...r, on: !r.on }, !r.on)}
          data-testid="nm-remind-switch"
        >
          <i />
        </button>
      </div>
      {r.on && !paused && (
        <div className="nmp-when" role="radiogroup" aria-labelledby="nmp-rem-h">
          <button type="button" role="radio" className="nmp-when-c" aria-checked={r.mode === 'asr'} onClick={() => change({ ...r, mode: 'asr' }, false)} data-testid="nm-remind-asr">
            {P.afterAsr}
          </button>
          <button type="button" role="radio" className="nmp-when-c" aria-checked={r.mode === 'clock'} onClick={() => change({ ...r, mode: 'clock' }, false)} data-testid="nm-remind-clock">
            {P.otherTime}
          </button>
          {r.mode === 'clock' && (
            <input
              type="time"
              className="nmp-time"
              value={r.clock}
              aria-label={P.timeLabel}
              onChange={(e) => e.target.value && change({ ...r, clock: e.target.value }, false)}
              data-testid="nm-remind-time"
            />
          )}
        </div>
      )}
      {r.on && !paused && r.mode === 'asr' && !place && (
        <p className="nmp-rem-note" data-testid="nm-remind-place">
          {P.needPlace}
        </p>
      )}
      {denied && (
        <p className="nmp-rem-note" role="status">
          {TODAY[lang].bellDeniedApp}
        </p>
      )}
    </div>
  )
}

function PlanCard({ lang }: { lang: Lang }) {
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
  return (
    <section className="nmp-plan" aria-labelledby="nm-plan-h" data-testid="nm-plan">
      <div className="nmp-plan-h">
        <h2 id="nm-plan-h" className="nmp-kick">
          {fill(S.planTitle, { n: num(PLAN_DAYS, lang) })}
        </h2>
        {plan.on && (
          <button type="button" className="nmp-days-btn" aria-expanded={days} aria-controls="nmp-days" onClick={() => setDays(!days)} data-testid="nm-days-toggle">
            {S.allDays}
            <IcChevron size={15} />
          </button>
        )}
      </div>
      {!plan.on ? (
        <>
          <Ours lang={lang}>
            <p className="nmp-plan-p">{S.planIntro}</p>
          </Ours>
          <button type="button" className="nmp-gold" onClick={act(startPlan)} data-testid="nm-plan-start">
            {S.planStart}
          </button>
        </>
      ) : plan.paused ? (
        <>
          <p className="nmp-plan-p" role="status">
            {S.paused}
          </p>
          <button type="button" className="nmp-gold" onClick={act(resumePlan)} data-testid="nm-plan-resume">
            {S.resume}
          </button>
          <div className="nmp-links">
            <button type="button" className="nmp-link" onClick={act(restartPlan)} data-testid="nm-plan-restart">
              {S.restart}
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="nmp-today" data-testid="nm-today" data-day={plan.day}>
            <p className="nmp-day">{fill(S.day, { n: num(plan.day, lang) })}</p>
            <p className="nmp-name">{dayName(plan.day, lang)}</p>
            {/* a question of the starting path alone that day: its question under its title, as the current page shows */}
            {items.length === 1 && first?.sub && (
              <p className="nmp-q" data-testid="nm-today-q">
                {first.sub}
              </p>
            )}
            {today?.review && <p className="nmp-plan-p">{S.review}</p>}
          </div>
          <div className="nmp-dots" aria-hidden="true" data-testid="nm-dots">
            {dayDots(plan).map((d) => (
              <i key={d.day} className={`${d.seen ? 'seen' : ''}${d.today ? ' today' : ''}${d.review ? ' review' : ''}`.trim() || undefined} />
            ))}
          </div>
          {items.length > 1 && (
            <ul className="nmp-day-items">
              {items.map((it) => (
                <li key={it.key}>
                  <a className="nmp-day-item" href={it.href} onClick={go(it.href)} data-item={it.key}>
                    {it.sub ?? it.title}
                  </a>
                </li>
              ))}
            </ul>
          )}
          {first && (
            <a
              className="nmp-gold"
              href={first.href}
              onClick={(e) => {
                // the last day opened is kept as opened (store.ts nextDay keeps the last day): the reminders then stop
                if (plan.day >= PLAN_DAYS && !plan.seen.includes(PLAN_DAYS)) act(nextDay)()
                go(first.href)(e)
              }}
              data-testid="nm-open-today"
              data-item={first.key}
            >
              {P.openToday}
            </a>
          )}
          {plan.day < PLAN_DAYS ? (
            <div className="nmp-links">
              <button type="button" className="nmp-link" onClick={act(nextDay)} data-testid="nm-plan-next">
                {S.next}
              </button>
              <button type="button" className="nmp-link" onClick={act(skipDay)} data-testid="nm-plan-skip">
                {S.skip}
              </button>
              <button type="button" className="nmp-link" onClick={act(pausePlan)} data-testid="nm-plan-pause">
                {S.pause}
              </button>
            </div>
          ) : (
            <>
              <p className="nmp-plan-p">{S.planEnd}</p>
              <div className="nmp-links">
                <button type="button" className="nmp-link" onClick={act(pausePlan)} data-testid="nm-plan-pause">
                  {S.pause}
                </button>
              </div>
            </>
          )}
          <div className="nmp-links">
            <button type="button" className="nmp-link" onClick={act(restartPlan)} data-testid="nm-plan-restart">
              {S.restart}
            </button>
          </div>
        </>
      )}
      {plan.on && days && (
        <ol className="nmp-day-list" id="nmp-days">
          {NM_PLAN.map((d) => {
            const titles = dayItems(d.day, lang).map((x) => x.sub ?? x.title)
            const here = d.day === plan.day
            return (
              <li key={d.day}>
                <button type="button" className="nmp-day-btn" aria-current={here ? 'step' : undefined} onClick={act(() => goToDay(d.day))} data-day={d.day}>
                  <span className="nmp-day-n">{fill(S.day, { n: num(d.day, lang) })}</span>
                  <span className="nmp-day-t">{d.review ? S.review : titles.join(' · ')}</span>
                  {here ? <span className="nmp-here">{S.current}</span> : plan.seen.includes(d.day) ? <span className="nmp-seen" role="img" aria-label={S.opened}>✓</span> : null}
                </button>
              </li>
            )
          })}
        </ol>
      )}
      {plan.on && (
        <Ours lang={lang}>
          <p className="nmp-plan-note">{S.planIntro}</p>
        </Ours>
      )}
      {plan.on && remindersHere() && <Remind lang={lang} paused={plan.paused} />}
    </section>
  )
}

function Path({ lang }: { lang: Lang }) {
  const S = NM[lang]
  const nm = useNm()
  const here = hereStep(nm.steps, nm.plan)
  const states = stepStates(nm.steps, here)
  return (
    <ol className="pe-frame nmp-path" data-testid="nm-steps">
      {NM_STEPS.map((s, i) => (
        <li key={s.id} className={`nmp-st is-${states[i]}`}>
          <a className="nmp-st-a" href={nmStepPath(s.id)} onClick={go(nmStepPath(s.id))} data-step={s.id} data-state={states[i]} aria-current={states[i] === 'here' ? 'step' : undefined}>
            <span className="nmp-md" aria-hidden="true">
              {states[i] === 'open' ? <IcCheck /> : num(i + 1, lang)}
            </span>
            <span className="nmp-st-t">
              <b>{s.title[lang] ?? s.title.en}</b>
              <i>{stepLine(s, lang)}</i>
            </span>
            {states[i] === 'open' && (
              <span className="nmp-tag is-open">
                <IcCheck />
                {S.opened}
              </span>
            )}
            {states[i] === 'here' && <span className="nmp-tag is-here">{S.current}</span>}
            <IcChevron size={16} />
          </a>
        </li>
      ))}
    </ol>
  )
}

function IslamHouse({ lang }: { lang: Lang }) {
  const { world, content } = useI18n()
  const S = NM[lang]
  const links = islamHouseLinks(world ?? lang, content)
  if (!links.length) return null
  return (
    <section aria-labelledby="nm-ih-h" data-testid="nm-islamhouse">
      <h2 id="nm-ih-h" className="pe-h">
        <Medal />
        {S.ihHead}
      </h2>
      <div className="pe-frame nmp-ih">
        <ul>
          {links.map((l) => (
            <li key={l.key}>
              <a className="nmp-ih-a" href={l.href} target="_blank" rel="noopener noreferrer" data-item={l.key} hrefLang={l.lang}>
                <span>{S[l.key]}</span>
                <IcExt />
              </a>
            </li>
          ))}
        </ul>
        <p className="nmp-ih-n">{S.ihNote}</p>
      </div>
    </section>
  )
}

function IndexPremium({ lang }: { lang: Lang }) {
  const S = NM[lang]
  const P = NM_PREMIUM[lang]
  const { t } = useI18n()
  const tiles = [
    { id: 'wudu', art: wuduArt, sub: P.wuduSub },
    { id: 'prayer', art: prayerArt, sub: P.prayerSub },
  ].filter((x) => hasLesson(x.id))
  return (
    <PremiumPage title={S.title} testId="nm-premium" className="nmp" frames={NMP_FRAMES} whole={NMP_WHOLE}>
      <div className="nmp-screen" data-testid="nm-index">
        <section className="pe-frame nmp-hero">
          <img className="nmp-hero-img" src={hero} alt="" aria-hidden="true" data-testid="nm-hero" />
          <Ours lang={lang}>
            <p className="nmp-intro">{S.intro}</p>
          </Ours>
        </section>
        <PlanCard lang={lang} />
        <section aria-labelledby="nm-steps-h">
          <h2 id="nm-steps-h" className="pe-h">
            <Medal />
            {S.stepsHead}
          </h2>
          <Path lang={lang} />
        </section>
        {tiles.length > 0 && (
          <section aria-labelledby="nm-learn-h">
            <h2 id="nm-learn-h" className="pe-h">
              <Medal />
              {P.learnHead}
            </h2>
            <div className="nmp-tiles" data-testid="nm-learn">
              {tiles.map((x) => (
                <a key={x.id} className="nmp-tile" href={lessonPath(x.id)} onClick={go(lessonPath(x.id))} data-item={`lesson:${x.id}`}>
                  <span className="nmp-tile-img" style={{ backgroundImage: `url(${x.art})` }} aria-hidden="true" />
                  <b>{LESSONS[x.id].title[lang] ?? LESSONS[x.id].title.en}</b>
                  <i>{x.sub}</i>
                </a>
              ))}
            </div>
          </section>
        )}
        <section className="nmp-ask" data-testid="nm-ask">
          <span className="nmp-ask-ic" aria-hidden="true">
            <IcAsk />
          </span>
          <p>{fill(P.askLine, { app: t.appName })}</p>
          <button
            type="button"
            className="nmp-ask-btn"
            onClick={() => {
              navigate('/')
              focusAskSoon()
            }}
            data-testid="nm-ask-btn"
          >
            {P.askBtn}
          </button>
        </section>
        <IslamHouse lang={lang} />
      </div>
    </PremiumPage>
  )
}

/* ───────────────────────────── a step ───────────────────────────── */

/** «استمع» under an ayah: the chosen reciter's recorded voice from mp3quran, the Quran reader's own path
 *  (quran/recitation.ts play, as v2/reading/ListenSection.tsx); never a machine voice. Not shown when it cannot play:
 *  no timed recitation of the sura for this reciter, or no connection and the sura not on the phone. */
function Listen({ sura, aya }: { sura: number; aya: number }) {
  const { lang } = useI18n()
  const t = RECITATION[lang]
  const reciter = useReciter()
  const s = useRecitation()
  const online = useOnline()
  useDownloads()
  const here = playableOffline(sura)
  const timed = hasRecitation(sura)
  useEffect(() => {
    if ((online || here) && timed) prime(sura).catch(() => undefined)
  }, [online, here, timed, sura, reciter.read])
  const mine = s.status !== 'idle' && s.sura === sura && s.from === aya && s.to === aya
  const status = mine ? s.status : 'idle'
  const playing = status === 'playing' || status === 'loading'
  const on = playing || status === 'paused'
  if (!listenShown({ timed, online, onPhone: here, playing: on })) return null
  const main = () => {
    if (playing) pause()
    else if (status === 'paused') resume()
    else play(sura, aya, aya)
  }
  // as the reader's own buttons (quran/Listen.tsx): the first keeps its place, «إيقاف» beside it while a recitation is on
  return (
    <>
      <button type="button" className="pe-btn nmp-act" onClick={main} aria-busy={status === 'loading'} data-testid="nm-listen">
        {playing ? <IcPauseS /> : <IcSpeaker />}
        <span>{playing ? t.pause : status === 'paused' ? t.resume : t.listen}</span>
      </button>
      {on && (
        <button type="button" className="pe-btn nmp-act" onClick={stop} data-testid="nm-listen-stop">
          <IcStopS />
          <span>{t.stop}</span>
        </button>
      )}
    </>
  )
}

/** The credit and the failure line of the recitation, under the ayah's buttons while it is this ayah's. */
function ListenNotes({ sura, aya }: { sura: number; aya: number }) {
  const { lang } = useI18n()
  const s = useRecitation()
  if (s.status === 'idle' || s.sura !== sura || s.from !== aya || s.to !== aya) return null
  return (
    <p className="nmp-credit" role={s.status === 'error' ? 'status' : undefined}>
      {s.status === 'error' ? RECITATION[lang].failed : <RecitationCredit />}
    </p>
  )
}

/** An ayah or a hadith of our data by its id, as our data has it (../texts.ts), in its frame. */
export function TextFrame({ id, lang, tr }: { id: string; lang: Lang; tr: LangTexts | null }) {
  const { t } = useI18n()
  const S = NM[lang]
  if (isAyah(id)) {
    const a = AYAT[id]
    if (!a) return null
    const meaning = tr?.ayat[id]
    const ref = lang === 'ar' ? `${a.sura_name}: ${num(a.aya, lang)}` : `${num(a.sura, lang)}:${num(a.aya, lang)}`
    return (
      <figure className="pe-frame nmp-text" data-text={id}>
        <blockquote className="nmp-ayah" lang="ar" dir="rtl" role="text" data-testid="nm-ayah">
          {ayahTied(a.text)}
        </blockquote>
        <figcaption className="nmp-ref">{fill(S.ayahRef, { ref })}</figcaption>
        <div className="nmp-acts">
          <Listen sura={a.sura} aya={a.aya} />
          <a className="pe-btn nmp-act" href={quranPath(a.sura, a.aya)} onClick={go(quranPath(a.sura, a.aya))} data-testid="nm-open-ayah">
            <IcBook size={17} />
            <span>{S.openAyah}</span>
          </a>
        </div>
        <ListenNotes sura={a.sura} aya={a.aya} />
        {lang === 'ar' ? (
          <div className="nmp-tafsir">
            <p className="nmp-tafsir-h">{MUYASSAR_AR}</p>
            <p lang="ar" dir="rtl" data-testid="nm-muyassar">
              {a.muyassar}
            </p>
          </div>
        ) : meaning ? (
          <div className="nmp-meaning">
            <MeaningBlock meaning={meaning} textEn={a.text_en} />
          </div>
        ) : (
          <section className="section meaning-block nmp-meaning">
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
    <figure className="pe-frame nmp-text" data-text={id}>
      <blockquote className="nmp-hadith" lang="ar" dir="rtl" data-testid="nm-hadith">
        {adab(h.text)}
      </blockquote>
      {row && (
        <>
          {row.lang !== lang && <p className="nmp-note">{S.trEnglish}</p>}
          <p className="nmp-hadith-tr" lang={row.lang} dir={contentDir(row.lang)}>
            {row.text}
          </p>
        </>
      )}
      <figcaption className="nmp-meta">
        <span className="pe-grade nmp-grade" lang="ar" dir="rtl" data-testid="nm-grade">
          <IcCheckBadge />
          {h.grade}
        </span>
        <span className="nmp-attr" lang="ar" dir="rtl" data-testid="nm-attribution">
          {h.attribution}
        </span>
        {row && (row.grade !== h.grade || row.attribution !== h.attribution) && (
          <span className="nmp-attr" lang={row.lang} dir={contentDir(row.lang)}>
            {row.grade} · {row.attribution}
          </span>
        )}
      </figcaption>
      <div className="nmp-acts">
        <a className="pe-btn nmp-act" href={hadithPath(hid)} onClick={(e) => (e.preventDefault(), navigate(hadithPath(hid)))}>
          <IcBook size={17} />
          <span>{fill(S.hadithNo, { id: num(Number(hid), lang) })}</span>
        </a>
      </div>
    </figure>
  )
}

function Chips({ items, testId }: { items: NmItem[]; testId: string }) {
  return (
    <ul className="nmp-chips" data-testid={testId}>
      {items.map((it) => (
        <li key={it.key}>
          <a className="pe-chip nmp-chip" href={it.href} onClick={go(it.href)} data-item={it.key}>
            <span className="nmp-chip-t">
              <b>{it.title}</b>
              {it.sub && <i>{it.sub}</i>}
            </span>
          </a>
        </li>
      ))}
    </ul>
  )
}

function StepPremium({ step, lang }: { step: NmStep; lang: Lang }) {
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
  return (
    <PremiumPage title={step.title[lang] ?? step.title.en} testId="nm-premium-step" className="nmp" frames={NMP_FRAMES} whole={NMP_WHOLE}>
      <div className="nmp-screen" data-testid="nm-step" data-step={step.id}>
        <div className="nmp-where">
          <span>{fill(S.stepOf, { n: num(i + 1, lang), total: num(NM_STEPS.length, lang) })}</span>
          <span className="nmp-segs" aria-hidden="true">
            {NM_STEPS.map((s) => (
              <i key={s.id} className={s.id === step.id ? 'on' : undefined} />
            ))}
          </span>
        </div>
        <section className="pe-frame nmp-body">
          <Ours lang={lang}>
            <p className="nm-body">{adab(step.body[lang] ?? step.body.en)}</p>
          </Ours>
        </section>
        <section aria-labelledby="nm-texts-h">
          <h2 id="nm-texts-h" className="pe-h">
            <Medal />
            {S.texts}
          </h2>
          <div className="nmp-texts">
            {step.texts.map((id) => (
              <TextFrame key={id} id={id} lang={lang} tr={tr} />
            ))}
          </div>
          <ShareAsCard className="pe-btn" testId="nm-cards" make={() => makeStepDeck(step, lang)} />
        </section>
        {links.more.length > 0 && (
          <section aria-labelledby="nm-more-h">
            <h2 id="nm-more-h" className="pe-h">
              <Medal />
              {S.more}
            </h2>
            <Chips items={links.more} testId="nm-step-links" />
          </section>
        )}
        {links.starter.length > 0 && (
          <section aria-labelledby="nm-start-h">
            <h2 id="nm-start-h" className="pe-h">
              <Medal />
              {P.inStarter}
            </h2>
            <Chips items={links.starter} testId="nm-step-starter" />
          </section>
        )}
        {qs.length > 0 && (
          <section className="pe-frame nm-quiz" aria-labelledby="nm-quiz-h" data-testid="nm-quiz">
            <h2 id="nm-quiz-h">{S.quizTitle}</h2>
            <p className="dt-note">{S.quizNote}</p>
            <ol className="nm-qs">
              {qs.map((q) => (
                <Question key={q.id} q={q} lang={lang} tr={tr} />
              ))}
            </ol>
          </section>
        )}
        <nav className="nmp-nav" aria-label={S.stepsHead}>
          {next ? (
            <a className="nmp-next" href={nmStepPath(next.id)} onClick={go(nmStepPath(next.id))} rel="next" data-testid="nm-next">
              {fill(P.nextStep, { title: next.title[lang] ?? next.title.en })}
            </a>
          ) : (
            <a className="nmp-next" href={NM_PATH} onClick={go(NM_PATH)} data-testid="nm-back-path">
              {P.backToPath}
            </a>
          )}
          {prev && (
            <a className="nmp-prev" href={nmStepPath(prev.id)} onClick={go(nmStepPath(prev.id))} rel="prev" data-testid="nm-prev">
              {fill(t.starterPrev, { title: prev.title[lang] ?? prev.title.en })}
            </a>
          )}
          {!next && <p className="nmp-last">{t.starterLast}</p>}
        </nav>
        <p className="nmp-priv">
          <IcLockS />
          <span>{P.privacy}</span>
        </p>
      </div>
    </PremiumPage>
  )
}

/** /today/newmuslim (the path and the plan) and /today/newmuslim/<step> (a step), from ../NewMuslim.tsx. */
export default function NewMuslimPremium({ step, lang }: { step?: NmStep; lang: Lang }) {
  return step ? <StepPremium key={step.id} step={step} lang={lang} /> : <IndexPremium lang={lang} />
}
