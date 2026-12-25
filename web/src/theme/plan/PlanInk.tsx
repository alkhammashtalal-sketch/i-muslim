// «خطتي» in «حبر» (the approved boards goals/ink/ink-1-plan-today.png and ink-2-plan-setup.png with the rules of
// all-pages-1224.md), read only in a build with VITE_THEME_INK=on and VITE_POLISH_GOALS=on, and only when the reader's style is
// «حبر»: the premium page's state and moves (v2/polish/goals/WirdPlanPremium.tsx), by the plan's own model and store, so the plan
// is the same plan, stored the same; and every number on it is that page's (goals-premium-model.ts).
//   - Setting a plan: what is chosen, its ayat and pages, «خمسة أسطر كل يوم», how many days and the day it ends, beside a page of
//     the Mushaf drawn in lines, the first day's in gold (shapes only, no word of the Quran); «ماذا تحفظ؟», «كم كل يوم؟», «جدولي
//     مع صلواتي», the days ahead; «تعاهدوا هذا القرآن» in the manuscript's frame; «ابدأ الخطة», the one filled button.
//   - Its daily face: the day of the plan in Markazi with a thin ring; the new portion and its «حفظت ورد اليوم»; the review's
//     pages; the khatma, only when it is shown in the portion; each with the prayer it follows; the two sessions; the plan's
//     days, those memorised in ink, today's in a gold line; «عدّل الخطة» and «أوقف الخطة أيامًا»; «افتح ورد اليوم», the one
//     filled button (paused: «استأنف الخطة»).
//   - The filled button of each stands at the screen's foot, near the thumb, whatever the page's length (the council's third
//     round, 14: it was 1,239 points down); the illumination's divider under the title.
import { useId, useMemo, useState, type ReactNode } from 'react'
import { Sheet } from '../../components/Sheet'
import { FIVE, type Five } from '../../daily/prayed'
import { useI18n } from '../../i18n'
import { JUZ_KEYS } from '../../quran/mushaf/hifz-keys'
import { addPages, shiftDue } from '../../quran/mushaf/hifz-store'
import { openPlace } from '../../quran/read/open-place'
import { mushafPagePath, navigate } from '../../quran/route'
import { deviceStorage } from '../../storage/device'
import { feel } from '../../v2/daily/adhkar/focus/haptics'
import { fill, gregorianText, hijriWritten, num, plural } from '../../v2/daily/format'
import { IcClock, IcTarget } from '../../v2/daily/icons'
import { openToday } from '../../v2/daily/Screen'
import { TODAY } from '../../v2/daily/strings-today'
import { ayatIn, dayOnPage, daysLeft, hifzCards, linesOnPage, reviewToday, shareRows, suraType, weekOf } from '../../v2/polish/goals/goals-premium-model'
import { PageDrawing, PickSheet } from '../../v2/polish/goals/parts'
import { GOALS_PREMIUM_TEXT } from '../../v2/polish/goals/strings-goals-premium'
import { pageOf, portions } from '../../v2/reading/meta'
import { useReading } from '../../v2/reading/store'
import { READING } from '../../v2/reading/strings'
import { isolate } from '../../v2/reading/useSuraNames'
import { makePlan, rangeOf } from '../../v2/wird/days'
import { HadithQuote } from '../../v2/wird/HadithQuote'
import { TAAHADU } from '../../v2/wird/hadiths'
import { DEFAULT_AFTER, finishDay, isPaused, LINE_CHOICES, localDay, markToday, resumePlan, todayPortion, type Lines, type Part, type Plan, type What } from '../../v2/wird/model'
import { PENDING } from '../../v2/wird/pending'
import { planStore } from '../../v2/wird/stores'
import { WIRD } from '../../v2/wird/strings'
import { WIRD_PLAN } from '../../v2/wird/strings-plan'
import { at, DaysList, linesLabel, PauseSheet, useNames } from '../../v2/wird/WirdPlan'
import { countsApart } from '../../i18n/digits'
import { InkBar, InkButton, InkChevron, InkDivider, InkFramed, InkLink, InkList, InkNum, InkPage, InkPause, InkPrayer, InkPrivacy, InkRow, InkSection, InkSegments, InkStar, InkSub, InkSwitch, InkTick } from '../kit'
import { PLAN_FRAMES } from './frames'
import '../../v2/daily/today.css'
import '../../v2/wird/wird.css'
import './quote-ink.css'
import './plan-ink.css'

const DATE: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }
const dateOf = (day: string, lang: Parameters<typeof num>[1]) => hijriWritten(at(day), lang, DATE) ?? gregorianText(at(day), lang, DATE)

/** The first sentence of a text; the whole where the language writes no stop. */
const firstOf = (text: string) => /^[^.。۔।።]*[.。۔।።]/u.exec(text)?.[0] ?? text

/** The page, its divider and its privacy line; `foot`: its one filled button. */
function Shell({ foot, children }: { foot?: ReactNode; children: ReactNode }) {
  const { lang } = useI18n()
  const P = WIRD_PLAN[lang]
  return (
    <InkPage title={P.planTitle} testId="plan-ink" className="pli wqi" frames={PLAN_FRAMES} foot={foot}>
      <div data-testid="wird-plan">
        <InkDivider />
        {children}
      </div>
      <InkPrivacy>{P.privacy}</InkPrivacy>
    </InkPage>
  )
}

/** The pencil of «عدّل الخطة», as the board draws it. */
const Pen = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M5 19l1-4L16.5 4.5l3 3L9 18z" />
  </svg>
)

/** After which prayer a part comes: its words, and the sheet of the five that a press opens. */
function useAfter(part: Part, label: string, after: Five, onChange: (p: Five) => void) {
  const { lang } = useI18n()
  const said = (p: Five) => fill(WIRD[lang].afterPrayer, { prayer: TODAY[lang].prayers[p] })
  const [open, setOpen] = useState(false)
  return {
    words: said(after),
    open: () => setOpen(true),
    sheet: (
      <PickSheet
        open={open}
        onClose={() => setOpen(false)}
        title={label}
        value={after}
        testId={`pick-after-${part}`}
        choices={FIVE.map((p) => ({ value: p, label: said(p), lead: <InkPrayer p={p} size={18} /> }))}
        onPick={onChange}
      />
    ),
  }
}

/** A row of «جدولي مع صلواتي»: the part, and after which prayer. */
function AfterRow({ part, label, after, onChange }: { part: Part; label: string; after: Five; onChange: (p: Five) => void }) {
  const v = useAfter(part, label, after, onChange)
  return (
    <>
      <button type="button" className="ik-row is-link" aria-haspopup="dialog" aria-label={`${label}: ${v.words}`} onClick={v.open} data-testid={`after-${part}`} data-after={after}>
        <span className="ik-row-text">
          <span className="ik-row-t">{label}</span>
        </span>
        <span className="pli-when">
          <InkPrayer p={after} size={16} />
          <span>{v.words}</span>
        </span>
        <InkChevron size={14} />
      </button>
      {v.sheet}
    </>
  )
}

/** «جدولي مع صلواتي»'s three rows, and the khatma's switch under them. */
function Schedule({ after, onChange, withKhatma, onKhatma }: { after: Record<Part, Five>; onChange: (a: Record<Part, Five>) => void; withKhatma: boolean; onKhatma: (on: boolean) => void }) {
  const { lang } = useI18n()
  const P = WIRD_PLAN[lang]
  const id = useId()
  const parts: [Part, string][] = [
    ['new', P.partNewLong],
    ['review', P.partReviewLong],
    ['khatma', P.partKhatmaLong],
  ]
  return (
    <div className="ik-list" data-testid="gp-schedule">
      {parts.map(([part, label]) => (
        <AfterRow key={part} part={part} label={label} after={after[part]} onChange={(p) => onChange({ ...after, [part]: p })} />
      ))}
      <InkRow title={P.withKhatma} titleId={id} sub={<InkSub>{GOALS_PREMIUM_TEXT[lang].withKhatmaSub}</InkSub>} end={<InkSwitch on={withKhatma} onChange={onKhatma} labelledBy={id} testId="with-khatma" />} />
    </div>
  )
}

function Setup() {
  const { lang } = useI18n()
  const P = WIRD_PLAN[lang]
  const G = GOALS_PREMIUM_TEXT[lang]
  const { suras, n, range } = useNames()
  const [kind, setKind] = useState<What['kind']>('sura')
  const [sn, setSn] = useState(3)
  const [jn, setJn] = useState(30)
  const [lines, setLines] = useState<Lines>(5)
  const [after, setAfter] = useState<Record<Part, Five>>(DEFAULT_AFTER)
  const [withKhatma, setWithKhatma] = useState(false)
  const [picking, setPicking] = useState(false)
  const what: What = kind === 'sura' ? { kind, n: sn } : { kind, n: jn }
  const today = localDay()
  const draft = useMemo(() => makePlan(what, lines, after, withKhatma, today), [kind, sn, jn, lines, after, withKhatma, today]) // eslint-disable-line react-hooks/exhaustive-deps
  const { from, to } = rangeOf(what)
  const days = daysLeft(draft)
  const first = dayOnPage(draft.from, draft.ends[0])
  const name = (s: number) => suras?.find((x) => x.n === s)?.name ?? null
  const title = kind === 'sura' ? fill(G.suraName, { name: isolate(name(sn) ?? n(sn)) }) : fill(P.juzN, { n: n(jn) })
  const ayat = plural(G.ayatN, ayatIn(from, to), lang)
  const pa = pageOf(...from)
  const pb = pageOf(...to)
  const pages = pa === pb ? fill(G.pageA, { a: n(pa) }) : fill(G.pagesAB, { a: n(pa), b: n(pb) })
  const type = kind === 'sura' ? suraType(sn) : null
  const ends = dateOf(finishDay(draft, today), lang)
  const [near, late] = G.aroundDate.split('{date}')
  return (
    <Shell
      foot={
        <InkButton onClick={() => planStore.set(draft)} testId="save-plan">
          {P.savePlan}
        </InkButton>
      }
    >
      {/* (that the days end at the ends of ayat is said whole under the plan's own lines) */}
      <p className="pli-intro">{firstOf(P.planIntro)}</p>
      <section className="pli-top" aria-labelledby="pli-cart" data-testid="plan-preview">
        <div className="pli-top-t">
          <h2 className="pli-k" id="pli-cart">
            {G.planCart}
          </h2>
          <p className="pli-name" data-testid="plan-name">
            {title}
          </p>
          <p className="pli-sub" data-testid="plan-meta">
            {countsApart(`${ayat} · ${pages}`, lang)}
          </p>
          <p className="pli-per">{fill(G.perDay, { lines: linesLabel(lines, P) })}</p>
          {days !== null && (
            <p className="pli-line" data-testid="plan-days" data-days={days}>
              {plural(G.finishIn, days, lang)}
            </p>
          )}
          <p className="pli-line" data-testid="plan-date">
            {near}
            <b>{ends}</b>
            {late}
          </p>
        </div>
        {first && <PageDrawing rows={first.rows} gold={first.gold} className="pli-page" testId="plan-page" />}
      </section>
      <p className="pli-note">{G.ayahEnds}</p>

      <InkSection id="pli-what">{P.whatQ}</InkSection>
      <InkSegments
        label={P.whatQ}
        value={kind}
        onChange={setKind}
        testId="gp-switch"
        choices={[
          { id: 'sura', text: P.suraChoice, testId: 'what-sura' },
          { id: 'juz', text: P.juzChoice, testId: 'what-juz' },
        ]}
      />
      <div className="pli-chosen" data-testid="gp-chosen">
        <InkStar size={42}>{n(kind === 'sura' ? sn : jn)}</InkStar>
        <span className="ik-row-text">
          <span className="ik-row-t" lang={kind === 'sura' ? 'ar' : undefined}>
            {kind === 'sura' ? isolate(name(sn) ?? n(sn)) : fill(P.juzN, { n: n(jn) })}
          </span>
          <InkSub>{countsApart(kind === 'sura' ? [type ? READING[lang][type] : null, ayat].filter(Boolean).join(' · ') : range(from, to), lang)}</InkSub>
        </span>
        <InkButton kind="line" className="pli-change" aria-haspopup="dialog" aria-label={`${G.change}: ${kind === 'sura' ? G.pickSura : G.pickJuz}`} onClick={() => setPicking(true)} testId={kind === 'sura' ? 'sura-select' : 'juz-select'}>
          {G.change}
        </InkButton>
      </div>
      {kind === 'sura' ? (
        <PickSheet
          open={picking}
          onClose={() => setPicking(false)}
          title={G.pickSura}
          value={sn}
          testId="pick-sura"
          choices={Array.from({ length: 114 }, (_, i) => i + 1).map((s) => ({ value: s, label: name(s) ?? n(s), lang: name(s) ? 'ar' : undefined, sub: plural(G.ayatN, ayatIn([s, 1], rangeOf({ kind: 'sura', n: s }).to), lang), lead: <InkNum>{n(s)}</InkNum> }))}
          onPick={setSn}
        />
      ) : (
        <PickSheet
          open={picking}
          onClose={() => setPicking(false)}
          title={G.pickJuz}
          value={jn}
          testId="pick-juz"
          choices={Array.from({ length: 30 }, (_, i) => i + 1).map((j) => {
            const r = rangeOf({ kind: 'juz', n: j })
            return { value: j, label: fill(P.juzN, { n: n(j) }), sub: fill(G.pagesAB, { a: n(pageOf(...r.from)), b: n(pageOf(...r.to)) }), lead: <InkNum>{n(j)}</InkNum> }
          })}
          onPick={setJn}
        />
      )}

      <InkSection id="pli-how">{P.howMuchQ}</InkSection>
      <div className="pli-amounts" role="group" aria-labelledby="pli-how">
        {LINE_CHOICES.map((l) => (
          <button key={l} type="button" className="pli-amount ik-tap" aria-pressed={lines === l} onClick={() => setLines(l)} data-testid={`lines-${l}`}>
            <PageDrawing rows={shareRows(l)} />
            <span>{linesLabel(l, P)}</span>
          </button>
        ))}
      </div>

      <InkSection>{P.schedTitle}</InkSection>
      <p className="pli-hint">{P.schedHint}</p>
      <Schedule after={after} onChange={setAfter} withKhatma={withKhatma} onKhatma={setWithKhatma} />

      <section className="pli-ahead" aria-labelledby="pli-fin">
        <p className="pli-ahead-h" id="pli-fin">
          {P.finishAround} <b>{ends}</b>
        </p>
        <DaysList plan={draft} today={today} limit={3} />
      </section>
      {/* «تعاهدوا هذا القرآن»: once, under the setting (add-on 0072-add154 §٣), as HadeethEnc 5907 has it */}
      <InkFramed of=".wd-hadith > .wd-hadith-text" className="pli-hadith">
        <HadithQuote q={{ ...TAAHADU, bukhari: TAAHADU.bukhari ?? PENDING.taahaduBukhari }} testId="taahadu" />
      </InkFramed>
    </Shell>
  )
}

/** A part of «وِردي اليوم»: its name, the prayer it follows (a press changes it), its body. */
function Block({ part, title, after, onAfter, children }: { part: Part; title: string; after: Five; onAfter: (p: Five) => void; children: ReactNode }) {
  const v = useAfter(part, title, after, onAfter)
  return (
    <section className="pli-block" aria-labelledby={`pli-part-${part}`} data-testid={`part-${part}`} data-after={after}>
      <div className="pli-block-h">
        <h3 id={`pli-part-${part}`}>{title}</h3>
        <button type="button" className="pli-when ik-tap" aria-haspopup="dialog" aria-label={`${title}: ${v.words}`} onClick={v.open} data-testid={`after-${part}`} data-after={after}>
          <InkPrayer p={after} size={16} />
          <span>{v.words}</span>
        </button>
      </div>
      {children}
      {v.sheet}
    </section>
  )
}

/** The plan's days in a thin ring, today's in gold: «١٧» large, «من ٨١» under it, the app's one phrase cut at its number. */
function DayRing({ day, total, done }: { day: string; total: string; done: number }) {
  const { lang } = useI18n()
  const [lead, tail] = GOALS_PREMIUM_TEXT[lang].khatmaStatus.split('{portion}').map((x) => fill(x, { total }).trim())
  const r = 34
  const c = 2 * Math.PI * r
  return (
    <span className="pli-ring" data-testid="gp-ring">
      <svg viewBox="0 0 70 70" aria-hidden="true" focusable="false">
        <circle cx="35" cy="35" r={r} />
        <circle cx="35" cy="35" r={r} strokeDasharray={`${c * Math.max(0, Math.min(1, done))} ${c}`} transform="rotate(-90 35 35)" />
      </svg>
      <span aria-hidden="true">
        {lead && <small>{lead} </small>}
        <b>{day}</b>
        {tail && <small> {tail}</small>}
      </span>
    </span>
  )
}

function Today({ plan }: { plan: Plan }) {
  const { lang } = useI18n()
  const P = WIRD_PLAN[lang]
  const W = WIRD[lang]
  const G = GOALS_PREMIUM_TEXT[lang]
  const R = READING[lang]
  const { n, range, suras } = useNames()
  const today = localDay()
  const [pause, setPause] = useState(false)
  const [asking, setAsking] = useState(false)
  const [editing, setEditing] = useState(false)
  const { ward } = useReading()
  const paused = isPaused(plan, today)
  const portion = todayPortion(plan, today)
  const total = plan.ends.length
  const left = daysLeft(plan)
  const review = useMemo(() => reviewToday(hifzCards(JUZ_KEYS, deviceStorage), today), [plan, today]) // eslint-disable-line react-hooks/exhaustive-deps
  const setAfter = (part: Part) => (p: Five) => planStore.set({ ...plan, after: { ...plan.after, [part]: p } })
  const mark = (on: boolean) => {
    if (on && portion) {
      const pages: number[] = []
      for (let p = pageOf(...portion.from); p <= pageOf(...portion.to); p++) pages.push(p)
      addPages(pages)
    }
    planStore.set(markToday(plan, today, on))
  }
  const sura = plan.what.kind === 'sura' ? suras?.find((x) => x.n === plan.what.n)?.name : null
  const what = plan.what.kind === 'sura' ? fill(G.suraName, { name: isolate(sura ?? n(plan.what.n)) }) : fill(P.juzN, { n: n(plan.what.n) })
  const dayNo = portion ? portion.index + 1 : Math.min(total, plan.done)
  const list = portions(ward.days)
  const kDone = Math.min(ward.done, list.length)
  const k = list[kDone]
  const keepKhatma = !paused || plan.pause?.keepKhatma
  const onPage = portion ? linesOnPage(portion.from, portion.to) : null

  const blocks: { part: Part; node: ReactNode }[] = [
    {
      part: 'new',
      node: (
        <Block key="new" part="new" title={P.partNewLong} after={plan.after.new} onAfter={setAfter('new')}>
          {paused ? (
            <p className="pli-big">{plan.pause!.until === 'resume' ? P.pausedOpen : fill(P.pausedUntil, { date: gregorianText(at(plan.pause!.until), lang, { weekday: 'long', day: 'numeric', month: 'long' }) })}</p>
          ) : portion ? (
            <div data-testid="plan-today">
              <p className="pli-big" data-testid="today-lines">
                {countsApart(onPage ? fill(G.pageLines, { p: n(onPage.page), a: n(onPage.a), b: n(onPage.b) }) : fill(P.pagesRange, { a: n(pageOf(...portion.from)), b: n(pageOf(...portion.to)) }), lang)}
              </p>
              <p className="pli-line">{range(portion.from, portion.to)}</p>
              <p className="pli-sub">{G.startsEnds}</p>
              <InkButton kind="line" className="pli-did" aria-pressed={portion.marked} onClick={() => mark(!portion.marked)} testId="memorised">
                {portion.marked && <InkTick />}
                <span>{portion.marked ? P.memorisedDone : P.memorised}</span>
              </InkButton>
            </div>
          ) : (
            <p className="pli-sub">{W.planDone}</p>
          )}
        </Block>
      ),
    },
  ]
  if (!paused && review.length)
    blocks.push({
      part: 'review',
      node: (
        <Block key="review" part="review" title={P.partReviewLong} after={plan.after.review} onAfter={setAfter('review')}>
          <ul className="pli-rev">
            {review.slice(0, 4).map((r) => (
              <li key={r.page}>
                <button type="button" className={`ik-tap${r.done ? ' is-done' : ''}`} onClick={() => navigate(mushafPagePath(r.page))} data-testid={`review-${r.page}`}>
                  <span className="pli-ck" aria-hidden="true">
                    {r.done && <InkTick size={13} w={2.2} />}
                  </span>
                  <span>{fill(W.pageN, { n: n(r.page) })}</span>
                  {r.done && <span className="sr-only">{W.done}</span>}
                </button>
              </li>
            ))}
          </ul>
          <p className="pli-sub">{G.reviewNote}</p>
        </Block>
      ),
    })
  if (plan.withKhatma && keepKhatma && k)
    blocks.push({
      part: 'khatma',
      node: (
        <Block key="khatma" part="khatma" title={W.partKhatma} after={plan.after.khatma} onAfter={setAfter('khatma')}>
          <span className="pli-bar" role="progressbar" aria-valuemin={0} aria-valuemax={list.length} aria-valuenow={kDone} aria-label={W.partKhatma}>
            <InkBar value={kDone / list.length} />
          </span>
          <button type="button" className="pli-khatma ik-tap" onClick={() => navigate('/quran/ward')} data-testid="khatma-open">
            <span>{countsApart(`${fill(ward.days === 30 ? R.juzN : R.wardPortion, { n: n(kDone + 1) })} · ${plural(G.pagesToday, pageOf(...k.to) - pageOf(...k.from) + 1, lang)}`, lang)}</span>
            <InkChevron size={14} />
          </button>
        </Block>
      ),
    })
  blocks.sort((a, b) => FIVE.indexOf(plan.after[a.part]) - FIVE.indexOf(plan.after[b.part]))
  const week = weekOf(plan, portion ? portion.index : plan.done)
  const foot = paused ? (
    <InkButton
      onClick={() => {
        const r = resumePlan(plan, today)
        if (plan.pause?.until === 'resume') shiftDue(r.shift)
        planStore.set(r.plan)
      }}
      testId="resume"
    >
      {P.resume}
    </InkButton>
  ) : portion ? (
    <InkButton onClick={() => openPlace(lang, ...portion.from)} testId="open-portion">
      {W.openPortion}
    </InkButton>
  ) : undefined

  return (
    <Shell foot={foot}>
      <section className="pli-top" aria-labelledby="pli-hero" data-testid="plan-hero">
        <div className="pli-top-t">
          <p className="pli-sub">{countsApart(`${what} · ${fill(G.perDay, { lines: linesLabel(plan.lines, P) })}`, lang)}</p>
          <h2 className="pli-name" id="pli-hero">
            {paused ? W.pausedLine : portion ? fill(G.dayOf, { n: n(dayNo), total: n(total) }) : W.planDone}
          </h2>
          {!paused && left !== null && (
            <p className="pli-line" data-testid="plan-finish">
              {P.finishAround} <b>{dateOf(finishDay(plan, today), lang)}</b>
            </p>
          )}
        </div>
        <DayRing day={n(dayNo)} total={n(total)} done={total ? plan.done / total : 0} />
      </section>

      <InkSection id="pli-today">{W.cardTitle}</InkSection>
      <div className="pli-blocks">{blocks.map((b) => b.node)}</div>

      <div className="pli-more">
        <InkList>
          <InkRow title={W.fiveTitle} sub={<InkSub>{G.fiveSub}</InkSub>} lead={<IcClock size={21} />} onClick={() => openToday('/today/wirdfive')} testId="tile-five" />
          <InkRow title={W.rowTest} sub={<InkSub>{G.testSub}</InkSub>} lead={<IcTarget />} onClick={() => openToday('/today/selftest')} testId="tile-test" />
        </InkList>
      </div>

      <section aria-labelledby="pli-week" data-testid="plan-week">
        <div className="pli-week-h">
          <InkSection id="pli-week">{P.daysOfPlan}</InkSection>
          <span>{fill(G.doneOfTotal, { n: n(plan.done), total: n(total) })}</span>
        </div>
        <ol className="pli-days">
          {week.map((d) => (
            <li key={d.i} className={`is-${d.state}${d.marked ? ' is-marked' : ''}`} data-state={d.state} data-marked={d.marked ? '1' : '0'}>
              <span className="pli-day" aria-hidden="true">
                {d.marked && <InkTick size={13} w={2.2} />}
              </span>
              <span>
                {n(d.i + 1)}
                {d.marked && <span className="sr-only"> {W.done}</span>}
              </span>
            </li>
          ))}
        </ol>
        <p className="pli-note">{G.missNote}</p>
        {!paused && plan.done < plan.ends.length && (
          <div className="pli-ahead">
            <DaysList plan={plan} today={today} limit={4} />
          </div>
        )}
      </section>

      <div className="pli-links">
        <InkLink icon={<Pen />} onClick={() => setEditing(true)} popup="dialog" testId="edit-plan">
          {G.editPlan}
        </InkLink>
        {!paused && (
          <InkLink icon={<InkPause size={15} w={1.5} />} onClick={() => setPause(true)} popup="dialog" testId="open-pause">
            {P.pausePlan}
          </InkLink>
        )}
      </div>

      <Sheet open={editing} onClose={() => setEditing(false)} title={G.editPlan}>
        <div className="wd-sheet" data-testid="edit-sheet">
          <Schedule after={plan.after} onChange={(after) => planStore.set({ ...plan, after })} withKhatma={plan.withKhatma} onKhatma={(withKhatma) => planStore.set({ ...plan, withKhatma })} />
          <button
            type="button"
            className="dt-textbtn"
            onClick={() => {
              setEditing(false)
              setAsking(true)
            }}
            aria-haspopup="dialog"
          >
            {P.removePlan}
          </button>
        </div>
      </Sheet>
      <PauseSheet open={pause} onClose={() => setPause(false)} plan={plan} />
      <Sheet open={asking} onClose={() => setAsking(false)} title={P.removePlan}>
        <div className="wd-sheet">
          <p className="dt-body">{P.removeAsk}</p>
          <button
            type="button"
            className="dt-btn dt-btn-primary dt-btn-wide"
            onClick={() => {
              feel('tap')
              planStore.set(null)
              setAsking(false)
            }}
          >
            {P.removePlan}
          </button>
          <button type="button" className="dt-btn dt-btn-wide" onClick={() => setAsking(false)}>
            {P.keepIt}
          </button>
        </div>
      </Sheet>
    </Shell>
  )
}

export default function PlanInk() {
  const plan = planStore.use()
  return plan ? <Today plan={plan} /> : <Setup />
}
