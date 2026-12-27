// «كل شيء يعمل من أول فتح» (Talal 10 Dec 21:22, relay/w1/topics/talal-1210-2122.md §4): the step after «ابدأ» in the app,
// as the approved boards draw it (relay/w1/0072-review-queue/defaults140/boards/: journey, journey-prompt, journey-update,
// journey-android). Its own screen over the app after the welcome page, so neither the welcome page nor the first
// screen of «يومك» changes (CLAUDE.md §8; web/e2e/v2-0072-first-screen-lock.spec.ts). Shown only while DEFAULTS_LIVE
// (native/first-run-defaults.ts) and until it ends on this device (either button).
// - A fresh install: what is on, each with a check; an update from 1.3.x: only what the person never touched, each with
//   its switch. Either way, «منبّه الفجر: مفعّل» with its one-tap off on iOS 26.
// - One line per permission, why it is needed; the ones the phone already allowed are not listed.
// - «موافق، ابدأ»: each permission in turn, each in the system's own prompt («٢ من ٣» above). «لاحقًا»: no prompt; what
//   needs no permission stays on, and the gentle card (JourneyCard.tsx) offers the rest from the next day.
// «ضوء الوقت» (CLAUDE.md §8): the page's light of the time, by night the sky with the text in the paper's colour.
// «حبر» draws this same state its own way (theme/journey/JourneyInk.tsx, in a build with VITE_THEME_INK=on only): JourneyDraw.
import { lazy, useEffect, useId, useMemo, useRef, useState, type ReactElement } from 'react'
import { JOURNEY_TEXT } from '../../native/journey-strings'
import { checkPerm, featuresNow, journeyView, laterJourney, probeDevice, startJourney, type JourneyChoice } from '../../native/permission-journey-device'
import { stepsFor, type Device, type Perm, type PermState } from '../../native/permission-journey'
import { ClockOver, OVER } from '../../native/status-bar'
import type { JourneyRow } from '../../native/first-run-defaults'
import { useDaySky } from '../daily/day-clock'
import { lightOf } from '../home/wcard/wcard-model'
import { TimeLayer } from '../daily/names/time-layers-lazy'
import { langDir } from '../../../../shared/langs'
import { fmt, numFmt } from '../../quran/format'
import type { Lang } from '../../../../shared/api'
import { InStyle } from '../in-style'
import { Alarm, Bell, Check, Mihrab, Pin } from './icons'
import { softTop } from '../daily/soft-top'
import './journey.css'

/** --bg (tokens.css), as native/android/bars.ts keeps it for the screen's foot. */
const PAPER = '#F6F4EF'

const JourneyInk = import.meta.env.VITE_THEME_INK === 'on' ? lazy(() => import('../../theme/journey/JourneyInk')) : null

const ROW_TEXT: Record<JourneyRow, 'onAdhan' | 'onAdhkar' | 'onReminders' | 'onName'> = { adhan: 'onAdhan', adhkar: 'onAdhkar', reminders: 'onReminders', name: 'onName' }

/** What «حبر» draws: the state, the words and the moves of this page. */
export type JourneyDraw = {
  lang: string
  rtl: boolean
  upgrade: boolean
  rows: readonly { id: JourneyRow; text: string; on: boolean; toggle: () => void }[]
  fajr: { on: boolean; toggle: () => void } | null
  perms: readonly { id: Perm; icon: ReactElement; name: string; why: string }[]
  busy: boolean
  /** «٢ من ٣», while the system asks. */
  step: string | null
  start: () => void
  later: () => void
}

export default function Journey({ lang, onDone }: { lang: string; onDone: () => void }) {
  // the phone first (AlarmKit asked of the native side: the web view's user agent cannot tell), then the page
  const [device, setDevice] = useState<Device | null>(null)
  useEffect(() => {
    let live = true
    void probeDevice().then((d) => live && setDevice(d))
    return () => {
      live = false
    }
  }, [])
  return device ? <JourneyPage lang={lang} onDone={onDone} device={device} /> : null
}

export function JourneyPage({ lang, onDone, device }: { lang: string; onDone: () => void; device: Device }) {
  const t = JOURNEY_TEXT[lang] ?? JOURNEY_TEXT.ar
  const num = numFmt(lang as Lang)
  const rtl = langDir(lang) === 'rtl'
  const light = lightOf(useDaySky().state)
  // the view and the steps for the phone this screen is drawn for, never a later answer (C-c)
  const view = useMemo(() => journeyView(device), [device])
  const upgrade = view.kind === 'upgrade'
  const [off, setOff] = useState<JourneyRow[]>([])
  const [fajr, setFajr] = useState(true)
  const [busy, setBusy] = useState(false)
  const [step, setStep] = useState<{ n: number; total: number } | null>(null)
  const ids = useId()
  // a screen reader starts at the title: the dialog takes the focus when it opens (review of defaults-140, L4)
  const titleRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true })
  }, [])

  // The permissions what is on will need, less those the phone already allowed (asked nothing here).
  const wanted = useMemo(() => {
    const f = featuresNow()
    const alerts = f.alerts || (upgrade && view.rows.some((r) => !off.includes(r)))
    return stepsFor(device, { ...f, alerts, fajrAlarm: view.fajr && fajr }).filter((p) => p !== 'critical')
  }, [device, upgrade, view, off, fajr])
  const [states, setStates] = useState<Partial<Record<Perm, PermState>>>({})
  useEffect(() => {
    let live = true
    void Promise.all(wanted.map(async (p) => [p, await checkPerm(p).catch(() => 'prompt' as const)] as const)).then((r) => live && setStates(Object.fromEntries(r)))
    return () => {
      live = false
    }
  }, [wanted])
  const perms = wanted.filter((p) => states[p] !== 'granted' && states[p] !== 'unsupported')

  const choice = (): JourneyChoice => ({ off, fajr: view.fajr && fajr, device })
  const start = async () => {
    if (busy) return
    setBusy(true)
    try {
      await startJourney(lang, choice(), (n, total) => setStep({ n, total }))
    } catch {}
    onDone()
  }
  const later = async () => {
    if (busy) return
    setBusy(true)
    try {
      await laterJourney(lang, choice())
    } catch {}
    onDone()
  }
  const toggleRow = (r: JourneyRow) => setOff((o) => (o.includes(r) ? o.filter((x) => x !== r) : [...o, r]))

  const permText: Record<Exclude<Perm, 'critical' | 'background'>, { icon: ReactElement; name: string; why: string }> = {
    location: { icon: <Pin />, name: t.location, why: t.locationWhy },
    notifications: { icon: <Bell />, name: t.notifications, why: t.notificationsWhy },
    alarms: { icon: <Alarm />, name: t.alarms, why: t.alarmsWhy },
    exactAlarm: { icon: <Alarm />, name: t.exact, why: t.exactWhy },
    dnd: { icon: <Bell />, name: t.dnd, why: t.dndWhy },
  }

  const page = (
    <div className="jr" role="dialog" aria-modal="true" aria-labelledby={`${ids}-t`} dir={rtl ? 'rtl' : 'ltr'} lang={lang} data-light={light} data-testid="journey" data-kind={view.kind}>
      {/* the phone's clock over the page's own light, the home under it whatever it is */}
      {/* its top is the paper itself, with none of the shell's sky over it: said to Android's bar, which an older web view leaves outside
          the page (it was the sky's blue over the paper: Android 10, 27 December 2026) */}
      <ClockOver ground={light === 'night' ? 'night' : 'paper'} rank={OVER.layer} top={light === 'night' ? undefined : PAPER} />
      <TimeLayer part="paper" light={light} rtl={rtl} ground />
      {/* the page moves between the phone's clock and its foot, and what passes under the clock melts there, as on every daily page
          (soft-top.ts; CLAUDE.md §8, «حتى لا يتكرر» 4): the light and the lapis beside it, never in it */}
      <div className="jr-sc" ref={softTop}>
      {light === 'night' && <TimeLayer part="stars" />}
      <div className="jr-in">
      {step && step.total > 1 && (
        <div className="jr-step" aria-live="polite" data-testid="journey-step">
          <span className="jr-dots" aria-hidden="true">
            {Array.from({ length: step.total }, (_, i) => (
              <i key={i} className={i < step.n ? 'on' : undefined} />
            ))}
          </span>
          <span>{fmt(t.step, { n: num(step.n), total: num(step.total) })}</span>
        </div>
      )}
      <header className="jr-head">
        <span className="jr-mark" aria-hidden="true">
          <Mihrab />
        </span>
        <h1 id={`${ids}-t`} ref={titleRef} tabIndex={-1}>
          {upgrade ? t.upgradeTitle : t.title}
        </h1>
        {/* «شغّلنا…» only above a list of what is on: never over an empty one (L2) */}
        {view.rows.length > 0 && <p className="jr-lead">{upgrade ? t.upgradeLead : t.lead}</p>}
      </header>
      <div className="jr-main">
        {view.rows.length > 0 && (
          <>
            <h2 className="jr-sect">{t.onTitle}</h2>
            <ul className="jr-card" data-testid="journey-on">
              {view.rows.map((r) => (
                <li className="jr-row" key={r}>
                  {!upgrade && (
                    <span className="jr-ok" aria-hidden="true">
                      <Check />
                    </span>
                  )}
                  <span className="jr-rt" id={`${ids}-${r}`}>
                    {t[ROW_TEXT[r]]}
                  </span>
                  {upgrade && (
                    <span className="switch-wrap">
                      <button type="button" role="switch" className="switch" aria-checked={!off.includes(r)} aria-labelledby={`${ids}-${r}`} disabled={busy} data-testid={`journey-row-${r}`} onClick={() => toggleRow(r)} />
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
        {view.fajr && (
          <div className="jr-card jr-fajr" data-testid="journey-fajr">
            <div className="jr-row">
              <span className="jr-pic is-gold" aria-hidden="true">
                <Alarm />
              </span>
              <span className="jr-rt">
                {/* the line says the switch's state, in step with it */}
                <span className="jr-rtt" id={`${ids}-fajr`} data-testid="journey-fajr-state">
                  {fajr ? t.fajrOn : t.fajrOff}
                </span>
                <span className="jr-rts" id={`${ids}-fajr-why`}>
                  {t.fajrWhy}
                </span>
              </span>
              <span className="switch-wrap">
                <button type="button" role="switch" className="switch" aria-checked={fajr} aria-label={t.fajr} aria-describedby={`${ids}-fajr ${ids}-fajr-why`} disabled={busy} data-testid="journey-fajr-switch" onClick={() => setFajr((v) => !v)} />
              </span>
            </div>
          </div>
        )}
        {perms.length > 0 && (
          <>
            <h2 className="jr-sect">{t.permTitle}</h2>
            <ul className="jr-card" data-testid="journey-perms">
              {perms.map((p) => {
                const x = permText[p as Exclude<Perm, 'critical' | 'background'>]
                return (
                  <li className="jr-row" key={p} data-perm={p}>
                    <span className="jr-pic" aria-hidden="true">
                      {x.icon}
                    </span>
                    <span className="jr-rt">
                      <span className="jr-rtt">{x.name}</span>
                      <span className="jr-rts">{x.why}</span>
                    </span>
                  </li>
                )
              })}
            </ul>
          </>
        )}
        <div className="jr-acts">
          <button type="button" className="btn btn-primary btn-wide" disabled={busy} aria-busy={busy} data-testid="journey-start" onClick={() => void start()}>
            {t.start}
          </button>
          <button type="button" className="btn jr-ghost btn-wide" disabled={busy} data-testid="journey-later" onClick={() => void later()}>
            {t.later}
          </button>
          <p className="jr-note">{t.changeLater}</p>
        </div>
      </div>
      </div>
      </div>
    </div>
  )
  if (JourneyInk) {
    const v: JourneyDraw = {
      lang,
      rtl,
      upgrade,
      rows: view.rows.map((r) => ({ id: r, text: t[ROW_TEXT[r]], on: !off.includes(r), toggle: () => toggleRow(r) })),
      fajr: view.fajr ? { on: fajr, toggle: () => setFajr((x) => !x) } : null,
      perms: perms.map((p) => ({ id: p, ...permText[p as Exclude<Perm, 'critical' | 'background'>] })),
      busy,
      step: step && step.total > 1 ? fmt(t.step, { n: num(step.n), total: num(step.total) }) : null,
      start: () => void start(),
      later: () => void later(),
    }
    return <InStyle ink={<JourneyInk v={v} />} ornate={page} />
  }
  return page
}
