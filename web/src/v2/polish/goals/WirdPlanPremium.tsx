// «خطتي» in the premium design (relay/w1/topics/goals-premium.md B15 and its addendum 17:45; the boards design-audit/goals/
// goals-board-v2.jpg, final-v2-plan-setup.png and final-v2-plan-today.png), read only in a build with VITE_POLISH_GOALS=on
// (wird/WirdPlan.tsx). The frame is the premium pages' (polish/empty/PremiumPage.tsx: the painted header clear of the
// clock and the island, the paper by day and the lapis by night, every framed word centred by its ink).
//   - Setting a plan: the preview in the gilded frame (the surah or the juz, its ayat and pages, the page of the Mushaf
//     drawn in lines with the first day's lines in gold, «خمسة أسطر كل يوم», «تختمها في N يومًا» counted from the
//     Mushaf's own lines and cut at the ends of ayat (goals-premium-model.ts; hidden when it cannot be counted) and the
//     Hijri day it ends; then the switch «سورة | جزء», the chosen one with «تغيير» opening a sheet, the four amounts each
//     with its page, «جدولي مع صلواتي» with a sheet for each prayer, «أظهر ختمتي في وردي», the days, «احفظ الخطة».
//   - The daily face once saved: the lectern's painting (by night its night painting), the ring of the plan's days,
//     «تختمها نحو …»; «وِردي اليوم» as three cards in the order of the prayers (the new portion with its page and lines,
//     «افتح ورد اليوم» and «حفظت ورد اليوم»; the review's pages, those done today ticked; «ختمتي» only when it is shown in
//     the portion); the five-minute session and the self-test; «أيام الخطة» (the plan's days memorised, today's, those
//     to come; a day missed is nothing, it is not stored); «عدّل الخطة» (the schedule, the khatma's switch, «احذف
//     الخطة») and «أوقف الخطة أيامًا».
// Every action is the plan's own (wird/model.ts, wird/stores.ts, hifz-store addPages and shiftDue), so the plan is stored
// under the same key in the same shape. Motion: the lines of the preview change in gold on the tokens (≤ 200 ms).
import { useToday } from '../../daily/use-today'
import { useMemo, useState, type ReactNode } from 'react'
import { Sheet } from '../../../components/Sheet'
import { FIVE, type Five } from '../../../daily/prayed'
import { useI18n } from '../../../i18n'
import { JUZ_KEYS } from '../../../quran/mushaf/hifz-keys'
import { addPages, shiftDue } from '../../../quran/mushaf/hifz-store'
import { openPlace } from '../../../quran/read/open-place'
import { mushafPagePath, navigate } from '../../../quran/route'
import { deviceStorage } from '../../../storage/device'
import { feel } from '../../daily/adhkar/focus/haptics'
import { fill, gregorianText, hijriWritten, num, plural } from '../../daily/format'
import { IcBook, IcChevron, IcTarget, IcClock } from '../../daily/icons'
import { Privacy, openToday } from '../../daily/Screen'
import { TODAY } from '../../daily/strings-today'
import { pageOf, portions } from '../../reading/meta'
import { useReading } from '../../reading/store'
import { READING } from '../../reading/strings'
import { isolate } from '../../reading/useSuraNames'
import { HadithQuote } from '../../wird/HadithQuote'
import { TAAHADU } from '../../wird/hadiths'
import { DEFAULT_AFTER, LINE_CHOICES, finishDay, isPaused, markToday, resumePlan, todayPortion, type Lines, type Part, type Plan, type What } from '../../wird/model'
import { makePlan, rangeOf } from '../../wird/days'
import { PENDING } from '../../wird/pending'
import { planStore } from '../../wird/stores'
import { WIRD } from '../../wird/strings'
import { WIRD_PLAN } from '../../wird/strings-plan'
import { DaysList, PauseSheet, Switch, at, linesLabel, useNames } from '../../wird/WirdPlan'
import { Medal, PremiumPage } from '../empty/PremiumPage'
import { ayatIn, dayOnPage, daysLeft, hifzCards, linesOnPage, reviewToday, shareRows, suraType, weekOf } from './goals-premium-model'
import { GP_FRAMES, GP_WHOLE } from './frames'
import { Dots, Medallion, PageDrawing, PickSheet, PrayerIcon, Ring } from './parts'
import { GOALS_PREMIUM_TEXT } from './strings-goals-premium'
import hero from './art/hifz_hero.jpg'
import heroNight from './art/hifz_hero_night.jpg'
import '../../wird/wird.css'
import '../mawaqif/mawaqif-premium.css'
import './goals-premium.css'

const DATE: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }
const dateOf = (day: string, lang: Parameters<typeof num>[1]) => hijriWritten(at(day), lang, DATE) ?? gregorianText(at(day), lang, DATE)

/** «بعد الفجر» with the prayer's drawing: a button that opens the prayers' sheet. */
function When({ part, label, after, onChange }: { part: Part; label: string; after: Five; onChange: (p: Five) => void }) {
  const { lang } = useI18n()
  const T = TODAY[lang]
  const W = WIRD[lang]
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className="gp-when" aria-haspopup="dialog" aria-label={`${label}: ${fill(W.afterPrayer, { prayer: T.prayers[after] })}`} onClick={() => setOpen(true)} data-testid={`after-${part}`} data-after={after}>
        <span className="gp-when-ic" aria-hidden="true">
          <PrayerIcon p={after} size={16} />
        </span>
        <span className="gp-when-t">{fill(W.afterPrayer, { prayer: T.prayers[after] })}</span>
        <IcChevron size={14} />
      </button>
      <PickSheet
        open={open}
        onClose={() => setOpen(false)}
        title={label}
        value={after}
        testId={`pick-after-${part}`}
        choices={FIVE.map((p) => ({ value: p, label: fill(W.afterPrayer, { prayer: T.prayers[p] }), lead: <PrayerIcon p={p} size={18} /> }))}
        onPick={onChange}
      />
    </>
  )
}

/** «جدولي مع صلواتي»'s three rows (and, in setting a plan and in «عدّل الخطة», the khatma's switch under them). */
function Schedule({ after, onChange, children }: { after: Record<Part, Five>; onChange: (a: Record<Part, Five>) => void; children?: ReactNode }) {
  const { lang } = useI18n()
  const P = WIRD_PLAN[lang]
  const parts: [Part, string][] = [
    ['new', P.partNewLong],
    ['review', P.partReviewLong],
    ['khatma', P.partKhatmaLong],
  ]
  return (
    <div className="pe-frame gp-sched" data-testid="gp-schedule">
      {parts.map(([part, label]) => (
        <div key={part} className="gp-sched-row">
          <span className="gp-sched-l">{label}</span>
          <When part={part} label={label} after={after[part]} onChange={(p) => onChange({ ...after, [part]: p })} />
        </div>
      ))}
      {children}
    </div>
  )
}

const Head = ({ id, children }: { id: string; children: ReactNode }) => (
  <h2 className="pe-h gp-h" id={id}>
    <Medal />
    <span>{children}</span>
  </h2>
)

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
  const today = useToday()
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
  const [pre, post] = G.perDay.split('{lines}')
  return (
    <>
      <p className="pe-lead gp-intro">{P.planIntro}</p>
      <section className="pe-frame gp-preview" aria-labelledby="gp-cart" data-testid="plan-preview">
        <h2 className="pe-cart" id="gp-cart">
          {G.planCart}
        </h2>
        <div className="gp-pv">
          <div className="gp-pv-t">
            <p className="gp-pv-name" data-testid="plan-name">
              {title}
            </p>
            <p className="gp-pv-meta" data-testid="plan-meta">
              <Dots text={`${ayat} · ${pages}`} />
            </p>
            <p className="gp-pv-per">
              {pre}
              <b>{linesLabel(lines, P)}</b>
              {post}
            </p>
            {days !== null && (
              <p className="gp-pv-days" data-testid="plan-days" data-days={days}>
                {plural(G.finishIn, days, lang)}
              </p>
            )}
            <p className="gp-pv-date" data-testid="plan-date">
              {fill(G.aroundDate, { date: dateOf(finishDay(draft, today), lang) })}
            </p>
          </div>
          {first && <PageDrawing rows={first.rows} gold={first.gold} className="gp-pv-page" testId="plan-page" />}
        </div>
        <p className="gp-note">{G.ayahEnds}</p>
      </section>

      <Head id="gp-what">{P.whatQ}</Head>
      <div role="group" aria-labelledby="gp-what" className={`mq-seg gp-seg${kind === 'juz' ? ' is-second' : ''}`} data-testid="gp-switch">
        <span className="mq-seg-pill" aria-hidden="true" />
        {(['sura', 'juz'] as const).map((k) => (
          <button key={k} type="button" aria-pressed={kind === k} onClick={() => (feel('tap'), setKind(k))} data-testid={`what-${k}`}>
            {k === 'sura' ? P.suraChoice : P.juzChoice}
          </button>
        ))}
      </div>
      <div className="gp-chosen" data-testid="gp-chosen">
        <Medallion>{n(kind === 'sura' ? sn : jn)}</Medallion>
        <span className="gp-chosen-t">
          <span className="gp-chosen-n" lang={kind === 'sura' ? 'ar' : undefined}>
            {kind === 'sura' ? isolate(name(sn) ?? n(sn)) : fill(P.juzN, { n: n(jn) })}
          </span>
          <span className="gp-chosen-s">
            <Dots text={kind === 'sura' ? [type ? READING[lang][type] : null, ayat].filter(Boolean).join(' · ') : range(from, to)} />
          </span>
        </span>
        <button type="button" className="pe-btn gp-change" aria-haspopup="dialog" aria-label={`${G.change}: ${kind === 'sura' ? G.pickSura : G.pickJuz}`} onClick={() => setPicking(true)} data-testid={kind === 'sura' ? 'sura-select' : 'juz-select'}>
          {G.change}
        </button>
      </div>
      {kind === 'sura' ? (
        <PickSheet
          open={picking}
          onClose={() => setPicking(false)}
          title={G.pickSura}
          value={sn}
          testId="pick-sura"
          choices={Array.from({ length: 114 }, (_, i) => i + 1).map((s) => ({ value: s, label: name(s) ?? n(s), lang: name(s) ? 'ar' : undefined, sub: plural(G.ayatN, ayatIn([s, 1], rangeOf({ kind: 'sura', n: s }).to), lang), lead: <Medallion>{n(s)}</Medallion> }))}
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
            return { value: j, label: fill(P.juzN, { n: n(j) }), sub: fill(G.pagesAB, { a: n(pageOf(...r.from)), b: n(pageOf(...r.to)) }), lead: <Medallion>{n(j)}</Medallion> }
          })}
          onPick={setJn}
        />
      )}

      <Head id="gp-how">{P.howMuchQ}</Head>
      <div className="gp-amounts" role="group" aria-labelledby="gp-how">
        {LINE_CHOICES.map((l) => (
          <button key={l} type="button" className="gp-amount" aria-pressed={lines === l} onClick={() => (feel('tap'), setLines(l))} data-testid={`lines-${l}`}>
            <PageDrawing rows={shareRows(l)} className="gp-amount-page" />
            <span className="gp-amount-l">{linesLabel(l, P)}</span>
          </button>
        ))}
      </div>

      <Head id="gp-sched">{P.schedTitle}</Head>
      <p className="gp-hint">{P.schedHint}</p>
      <Schedule after={after} onChange={setAfter}>
        <div className="gp-switch">
          <Switch on={withKhatma} onChange={setWithKhatma} title={P.withKhatma} sub={G.withKhatmaSub} testId="with-khatma" />
        </div>
      </Schedule>

      <section className="gp-glass gp-days-ahead" aria-labelledby="gp-fin">
        <p className="gp-glass-h" id="gp-fin">
          {P.finishAround} <b>{dateOf(finishDay(draft, today), lang)}</b>
        </p>
        <DaysList plan={draft} today={today} limit={3} />
      </section>
      <button type="button" className="pe-cta" onClick={() => (feel('tap'), planStore.set(draft))} data-testid="save-plan">
        {P.savePlan}
      </button>
      {/* «تعاهدوا هذا القرآن»: once, under the setting (add-on 0072-add154 §٣), as HadeethEnc 5907 has it */}
      <HadithQuote q={{ ...TAAHADU, bukhari: TAAHADU.bukhari ?? PENDING.taahaduBukhari }} testId="taahadu" />
    </>
  )
}

/** One card of «وِردي اليوم»: its title, the prayer it follows (a button to change it), its body. */
function PartCard({ part, title, after, onAfter, children }: { part: Part; title: string; after: Five; onAfter: (p: Five) => void; children: ReactNode }) {
  return (
    <section className="gp-card" aria-labelledby={`gp-part-${part}`} data-testid={`part-${part}`} data-after={after}>
      <div className="gp-card-head">
        <h3 id={`gp-part-${part}`}>{title}</h3>
        <When part={part} label={title} after={after} onChange={onAfter} />
      </div>
      {children}
    </section>
  )
}

function Today({ plan }: { plan: Plan }) {
  const { lang } = useI18n()
  const P = WIRD_PLAN[lang]
  const W = WIRD[lang]
  const G = GOALS_PREMIUM_TEXT[lang]
  const R = READING[lang]
  const { n, range, suras } = useNames()
  const today = useToday()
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
    feel('tap')
    planStore.set(markToday(plan, today, on))
  }
  const sura = plan.what.kind === 'sura' ? suras?.find((x) => x.n === plan.what.n)?.name : null
  const what = plan.what.kind === 'sura' ? fill(G.suraName, { name: isolate(sura ?? n(plan.what.n)) }) : fill(P.juzN, { n: n(plan.what.n) })
  const dayNo = portion ? portion.index + 1 : Math.min(total, plan.done)
  const list = portions(ward.days)
  const kDone = Math.min(ward.done, list.length)
  const k = list[kDone]
  const keepKhatma = !paused || plan.pause?.keepKhatma
  const page = portion ? dayOnPage(portion.from, portion.to) : null
  const onPage = portion ? linesOnPage(portion.from, portion.to) : null

  const cards: { part: Part; node: ReactNode }[] = []
  cards.push({
    part: 'new',
    node: (
      <PartCard key="new" part="new" title={P.partNewLong} after={plan.after.new} onAfter={setAfter('new')}>
        {paused ? (
          <>
            <p className="gp-card-big">{plan.pause!.until === 'resume' ? P.pausedOpen : fill(P.pausedUntil, { date: gregorianText(at(plan.pause!.until), lang, { weekday: 'long', day: 'numeric', month: 'long' }) })}</p>
            <button
              type="button"
              className="pe-cta"
              onClick={() => {
                const r = resumePlan(plan, today)
                if (plan.pause?.until === 'resume') shiftDue(r.shift)
                planStore.set(r.plan)
              }}
              data-testid="resume"
            >
              {P.resume}
            </button>
          </>
        ) : portion ? (
          <>
            <div className="gp-new" data-testid="plan-today">
              {page && <PageDrawing rows={page.rows} gold={page.gold} className="gp-new-page" testId="today-page" />}
              <div className="gp-new-t">
                <p className="gp-card-big" data-testid="today-lines">
                  <Dots text={onPage ? fill(G.pageLines, { p: n(onPage.page), a: n(onPage.a), b: n(onPage.b) }) : fill(P.pagesRange, { a: n(pageOf(...portion.from)), b: n(pageOf(...portion.to)) })} />
                </p>
                <p className="gp-range">{range(portion.from, portion.to)}</p>
                <p className="gp-sub">{G.startsEnds}</p>
              </div>
            </div>
            <div className="gp-acts">
              <button type="button" className="pe-btn" onClick={() => openPlace(lang, ...portion.from)}>
                <IcBook size={18} />
                {W.openPortion}
              </button>
              <button type="button" className={`pe-btn gp-mark${portion.marked ? ' is-done' : ''}`} aria-pressed={portion.marked} onClick={() => mark(!portion.marked)} data-testid="memorised">
                {portion.marked ? P.memorisedDone : P.memorised}
              </button>
            </div>
          </>
        ) : (
          <p className="gp-sub">{W.planDone}</p>
        )}
      </PartCard>
    ),
  })
  if (!paused && review.length)
    cards.push({
      part: 'review',
      node: (
        <PartCard key="review" part="review" title={P.partReviewLong} after={plan.after.review} onAfter={setAfter('review')}>
          <ul className="gp-rev">
            {review.slice(0, 4).map((r) => (
              <li key={r.page}>
                <button type="button" className={`gp-rev-p${r.done ? ' is-done' : ''}`} onClick={() => navigate(mushafPagePath(r.page))} data-testid={`review-${r.page}`}>
                  <span className="gp-tick" aria-hidden="true">
                    {r.done && <Check />}
                  </span>
                  <span>{fill(W.pageN, { n: n(r.page) })}</span>
                  {r.done && <span className="sr-only">{W.done}</span>}
                </button>
              </li>
            ))}
          </ul>
          <p className="gp-sub">{G.reviewNote}</p>
        </PartCard>
      ),
    })
  if (plan.withKhatma && keepKhatma && k)
    cards.push({
      part: 'khatma',
      node: (
        <PartCard key="khatma" part="khatma" title={W.partKhatma} after={plan.after.khatma} onAfter={setAfter('khatma')}>
          <span className="gp-bar" role="progressbar" aria-valuemin={0} aria-valuemax={list.length} aria-valuenow={kDone} aria-label={W.partKhatma}>
            <span style={{ width: `${Math.round((100 * kDone) / list.length)}%` }} />
          </span>
          <button type="button" className="gp-khatma" onClick={() => navigate('/quran/ward')} data-testid="khatma-open">
            <span>
              <Dots text={`${fill(ward.days === 30 ? R.juzN : R.wardPortion, { n: n(kDone + 1) })} · ${plural(G.pagesToday, pageOf(...k.to) - pageOf(...k.from) + 1, lang)}`} />
            </span>
            <IcChevron size={16} />
          </button>
        </PartCard>
      ),
    })
  cards.sort((a, b) => FIVE.indexOf(plan.after[a.part]) - FIVE.indexOf(plan.after[b.part]))
  const week = weekOf(plan, portion ? portion.index : plan.done)

  return (
    <>
      <section className="pe-frame gp-hero" aria-labelledby="gp-hero-h" data-testid="plan-hero">
        <div className="gp-hero-img" aria-hidden="true">
          <span className="gp-hero-day" style={{ backgroundImage: `url(${hero})` }} />
          <span className="gp-hero-night" style={{ backgroundImage: `url(${heroNight})` }} />
        </div>
        <div className="gp-hero-row">
          <Ring value={plan.done} total={total}>
            <span aria-hidden="true">{fill(G.khatmaStatus, { portion: n(dayNo), total: n(total) })}</span>
          </Ring>
          <div className="gp-hero-t">
            <p className="gp-hero-s">
              <Dots text={`${what} · ${fill(G.perDay, { lines: linesLabel(plan.lines, P) })}`} />
            </p>
            <h2 className="gp-hero-h" id="gp-hero-h">
              {paused ? W.pausedLine : portion ? fill(G.dayOf, { n: n(dayNo), total: n(total) }) : W.planDone}
            </h2>
            {!paused && left !== null && (
              <p className="gp-hero-d" data-testid="plan-finish">
                {P.finishAround} <b>{dateOf(finishDay(plan, today), lang)}</b>
              </p>
            )}
          </div>
        </div>
      </section>

      <Head id="gp-today">{W.cardTitle}</Head>
      <div className="gp-cards">{cards.map((c) => c.node)}</div>

      <div className="gp-tiles">
        <button type="button" className="gp-tile" onClick={() => openToday('/today/wirdfive')} data-testid="tile-five">
          <span className="gp-tile-ic" aria-hidden="true">
            <IcClock size={20} />
          </span>
          <span className="gp-tile-t">
            <b>{W.fiveTitle}</b>
            <span>{G.fiveSub}</span>
          </span>
        </button>
        <button type="button" className="gp-tile" onClick={() => openToday('/today/selftest')} data-testid="tile-test">
          <span className="gp-tile-ic" aria-hidden="true">
            <IcTarget />
          </span>
          <span className="gp-tile-t">
            <b>{W.rowTest}</b>
            <span>{G.testSub}</span>
          </span>
        </button>
      </div>

      <section className="pe-frame gp-week" aria-labelledby="gp-week-h" data-testid="plan-week">
        <div className="gp-week-head">
          <h2 id="gp-week-h">{P.daysOfPlan}</h2>
          <span>{fill(G.doneOfTotal, { n: n(plan.done), total: n(total) })}</span>
        </div>
        <ol className="gp-week-days">
          {week.map((d) => (
            <li key={d.i} className={`is-${d.state}${d.marked ? ' is-marked' : ''}`} data-state={d.state} data-marked={d.marked ? '1' : '0'}>
              <span className="gp-day" aria-hidden="true">
                {d.marked && <Check />}
              </span>
              <span className="gp-day-n">
                {n(d.i + 1)}
                {d.marked && <span className="sr-only"> {W.done}</span>}
              </span>
            </li>
          ))}
        </ol>
        <p className="gp-note">{G.missNote}</p>
        {!paused && plan.done < plan.ends.length && <DaysList plan={plan} today={today} limit={4} />}
      </section>

      <div className="gp-links">
        <button type="button" className="pe-link" onClick={() => setEditing(true)} aria-haspopup="dialog" data-testid="edit-plan">
          {G.editPlan}
        </button>
        {!paused && (
          <button type="button" className="pe-link" onClick={() => setPause(true)} aria-haspopup="dialog" data-testid="open-pause">
            {P.pausePlan}
          </button>
        )}
      </div>

      <Sheet open={editing} onClose={() => setEditing(false)} title={G.editPlan}>
        <div className="wd-sheet gp-edit" data-testid="edit-sheet">
          <Schedule after={plan.after} onChange={(after) => planStore.set({ ...plan, after })}>
            <div className="gp-switch">
              <Switch on={plan.withKhatma} onChange={(withKhatma) => planStore.set({ ...plan, withKhatma })} title={P.withKhatma} sub={G.withKhatmaSub} testId="with-khatma" />
            </div>
          </Schedule>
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
    </>
  )
}

const Check = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
)
export { Check }

/** The page body: setting a plan, or its daily face; the privacy line under both. */
export function PlanBody({ plan }: { plan: Plan | null }) {
  const { lang } = useI18n()
  return (
    <div className="gp-screen" data-testid="wird-plan">
      {plan ? <Today plan={plan} /> : <Setup />}
      <Privacy>{WIRD_PLAN[lang].privacy}</Privacy>
    </div>
  )
}

export default function WirdPlanPremium() {
  const { lang } = useI18n()
  const plan = planStore.use()
  return (
    <PremiumPage title={WIRD_PLAN[lang].planTitle} testId="wird-plan-premium" className="gp" frames={GP_FRAMES} whole={GP_WHOLE}>
      <PlanBody plan={plan} />
    </PremiumPage>
  )
}
