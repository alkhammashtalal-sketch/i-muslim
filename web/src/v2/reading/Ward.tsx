import { lazy, useEffect, useId, useState, type FormEvent } from 'react'
import { useI18n } from '../../i18n'
import { getAyah } from '../../quran/api'
import { arabicDigits, fmt, numFmt } from '../../quran/format'
import { navigate } from '../../quran/route'
import { openPlace } from '../../quran/read/open-place'
import { waqfTied } from '../../quran/waqf'
import { IcBook } from './icons'
import { firstWords, pageOf, portions } from './meta'
import { savedPlace } from '../../daily/location'
import { alertsAvailable, applyAlerts, deniedIn, loadPushPrefs } from '../daily/push'
import { TODAY } from '../daily/strings-today'
import { loadPrayerPrefs } from '../daily/store'
import { setWard, useReading, type Ward as WardPlan } from './store'
import { khatmaBegun, wardTapped } from '../../native/ward-default'
import { reviewMoment } from '../../native/review'
import { Chips, PageHead, useReadingStrings } from './ui'
import { isolate, useSuras } from './useSuraNames'
import { toWesternDigits } from '../../i18n/digits'
import { clampKhatmaDays, KHATMA_DEFAULT_DAYS, KHATMA_MIN_DAYS, KHATMA_SUGGESTED_DAYS } from '../wird/model'
import { WIRD } from '../wird/strings'
import { KhatmaHadiths } from '../wird/KhatmaHadiths'
import { ArtHeadpiece } from '../ornament/ArtKit'
import { pagesPerPrayer } from '../wird/per-prayer'
import { InStyle } from '../in-style'

// «ختمتي» (add-ons 0072-add154 §٢, 0072-add163 §٢.2; board E1): a month by default, seven days shown as suggested, any
// length from three days up; three days at the least in every plan the app makes (../wird/model.ts KHATMA_MIN_DAYS). The
// hadiths of the khatma's length (from Talal's file of sunnah.com pages, add-on 0072-add165 §١) and Ibn Rajab's words on
// the virtuous times are under the field: ../wird/KhatmaHadiths.tsx.
const PRESETS = [KHATMA_DEFAULT_DAYS, KHATMA_SUGGESTED_DAYS, 15, 60]

/** The same page in «حبر» (theme/ward/WardInk.tsx, the board wird.png of all-pages-1224), beside this one in a build with
 *  VITE_THEME_INK=on only; in any other build it is null and its branch is dead code (v2/in-style.tsx). */
const WardInk = import.meta.env.VITE_THEME_INK === 'on' ? lazy(() => import('../../theme/ward/WardInk')) : null

/** What this page says and does now, for its other drawing: every word, number and move the page's own. */
export type WardView = {
  back: () => void
  /** Today's portion: its name, «من … إلى …», about how many pages after each prayer (0: not said), its first words. */
  today: { name: string; range: string; perPrayer: number; first: { cut: string; more: boolean } | null } | null
  start: () => void
  finish: () => void
  again: () => void
  /** The khatma's name, how many portions are read and of how many; `parts`: a mark for each, or one bar past sixty. */
  title: string
  done: number
  total: number
  parts: boolean
  reminder: { on: boolean; push: boolean; msg: string | null; toggle: () => void }
  presets: readonly number[]
  days: number
  /** «مدة أختارها» chosen: its stepper and its field show. */
  own: boolean
  pick: (d: number | 'custom') => void
  step: (days: number) => void
  field: { value: string; set: (v: string) => void; submit: (e: FormEvent) => void }
}

/** «وردي» (reply 0032 C-5, boards WardAfter and WardAfterN): a khatma in a chosen number of days, today's portion,
 *  and how much is read. No day counter, no streak and no reproach: the next portion waits where the reader stopped
 *  («إذا فاتك يوم، نكمل من حيث وقفت»). The reminder is inside the app (the reader's index) until notifications
 *  arrive (part E). All on this device. */
export function Ward() {
  const { lang } = useI18n()
  const r = useReadingStrings()
  const num = lang === 'ar' ? arabicDigits : numFmt(lang)
  const W = WIRD[lang]
  const { ward } = useReading()
  const suras = useSuras()
  const name = (n: number) => isolate(suras?.find((s) => s.n === n)?.name ?? num(n))
  const list = portions(ward.days)
  const done = Math.min(ward.done, list.length)
  const today = list[done]
  const [first, setFirst] = useState<{ key: string; cut: string; more: boolean } | null>(null)
  const [custom, setCustom] = useState(false)
  // Part E: with notifications available, the reminder is a push «every day half an hour after Isha» at the reader’s city (reply 0031-add16 §7).
  // In the iOS/Android app it is a local notification at the same time, computed on the device (reply 0033 §ب3).
  const [pushOn, setPushOn] = useState(false)
  const [pushMsg, setPushMsg] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    void alertsAvailable().then((ok) => alive && setPushOn(ok))
    return () => {
      alive = false
    }
  }, [])
  // A khatma begun here (another length, «ابدأ من جديد», or its first portion read): its reminder comes on by itself in
  // the app, once and never over the person's choice (D4, native/ward-default.ts; nothing while DEFAULTS_LIVE is off).
  const change = (patch: Partial<WardPlan>) => {
    if (setWard(patch)) void khatmaBegun(lang)
  }
  const toggleReminder = async () => {
    const on = !ward.reminder
    // the switch, on or off, is the person's choice from now on (D4)
    wardTapped()
    if (pushOn) {
      const prefs = loadPrayerPrefs()
      const res = await applyAlerts({ ...loadPushPrefs(), ward: on }, { place: savedPlace(), method: prefs.method, asr: prefs.asr, adjust: prefs.adjust, lang })
      if (res !== 'ok') {
        // In the app a refused permission is said (the device's own setting); the web keeps its in-app line silently.
        setPushMsg(res === 'no_place' ? r.wardReminderNoPlace : res === 'denied' && deniedIn() === 'app' ? TODAY[lang].bellDeniedApp : null)
        if (res === 'no_place') return
      } else setPushMsg(null)
    }
    setWard({ reminder: on })
  }
  const [customValue, setCustomValue] = useState(String(ward.days))
  const inputId = useId()
  const key = today ? `${today.from[0]}:${today.from[1]}` : ''
  // today's portion over the five prayers (board E1), in whole pages
  const perPrayer = today ? Math.round((pageOf(...today.to) - pageOf(...today.from) + 1) / 5) : 0

  useEffect(() => {
    if (!key) return
    const [s, a] = key.split(':').map(Number)
    let alive = true
    getAyah(s, a).then(
      (p) => {
        if (alive && p) setFirst({ key, ...firstWords(p.text) })
      },
      () => undefined,
    )
    return () => {
      alive = false
    }
  }, [key])

  const changeDays = (days: number) => {
    const d = clampKhatmaDays(days)
    // The part already read keeps its share of the Quran in the new plan.
    change({ days: d, done: Math.min(d, Math.round((done / list.length) * portions(d).length)) })
  }
  const label = (p: [number, number]) => `${name(p[0])} ${num(p[1])}`
  const portionTitle = ward.days === 30 ? 'juzN' : 'wardPortion'
  // Arabic counting: 3–10 take the plural «أيام» («ختمة في ٣ أيام»), 11 and above «يومًا»; the shortest plan is three days.
  const khatmaTitle = fmt(r.khatmaIn, { n: num(ward.days) }).replace('يومًا', lang === 'ar' && ward.days >= 3 && ward.days <= 10 ? 'أيام' : 'يومًا')
  const segments = list.length <= 60

  const portion = today && (
    <>
      <div className="rd-row-label" id="ward-today">
        {r.wardToday}
      </div>
      <div className="rd-ward-big">{fmt(r[portionTitle], { n: num(done + 1) })}</div>
      <div style={{ fontSize: '0.9375rem', marginTop: 2 }}>{fmt(r.wardFromTo, { from: label(today.from), to: label(today.to) })}</div>
      {perPrayer >= 1 && (
        <div className="rd-row-sub" data-testid="per-prayer">
          {pagesPerPrayer(perPrayer, lang)}
        </div>
      )}
      {first?.key === key && (
        <div className="rd-first rd-muted" style={{ margin: '10px 0 12px' }}>
          <span lang="ar" dir="rtl" role="text">
            {waqfTied(first.cut)}
            {first.more ? ' …' : ''}
          </span>
        </div>
      )}
    </>
  )

  const ornate = (
    <div className="rd-page">
      <PageHead title={r.wardTitle} onBack={() => navigate('/quran')} />
      <section className="rd-card" style={{ padding: '14px 16px 12px' }} aria-labelledby="ward-today">
        {today ? (
          <>
            {import.meta.env.VITE_ART_KIT === 'on' ? <ArtHeadpiece>{portion}</ArtHeadpiece> : portion}
            <button type="button" className="rd-primary" onClick={() => openPlace(lang, ...today.from)}>
              <IcBook />
              {r.wardStart}
            </button>
            <button type="button" className="rd-secondary" style={{ marginTop: 8 }} onClick={() => {
                change({ done: done + 1 })
                // A portion of the khatma read: a moment the rating may be asked (add-on 0072-add26 §5).
                reviewMoment('ward')
              }}
            >
              {r.wardDone}
            </button>
            <p className="rd-status">{r.wardMissed}</p>
          </>
        ) : (
          <>
            <p className="rd-ward-big" style={{ margin: 0 }}>
              {r.khatmaComplete}
            </p>
            <button type="button" className="rd-primary" style={{ marginTop: 12 }} onClick={() => change({ done: 0 })}>
              {r.khatmaAgain}
            </button>
          </>
        )}
      </section>

      <section className="rd-card" style={{ padding: '14px 16px' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
          <span className="rd-section-title" style={{ margin: 0 }}>
            {khatmaTitle}
          </span>
          <span className="rd-row-sub">{fmt(r.wardProgress, { n: num(done), total: num(list.length) })}</span>
        </div>
        <div className="rd-progress" role="progressbar" aria-valuemin={0} aria-valuemax={list.length} aria-valuenow={done} aria-label={khatmaTitle}>
          {segments ? list.map((_, i) => <span key={i} className={i < done ? 'is-done' : ''} />) : <span style={{ background: `linear-gradient(to left, var(--primary) ${(100 * done) / list.length}%, var(--track) 0)` }} />}
        </div>
      </section>

      <section className="rd-card" style={{ padding: '6px 16px' }}>
        <div className="rd-row" style={{ cursor: 'default' }}>
          <span className="rd-row-main">
            <span className="rd-row-title" style={{ fontWeight: 500 }} id="ward-rem">
              {r.wardReminder}
            </span>
            <span className="rd-row-sub">{pushOn ? r.wardReminderPush : r.wardReminderSub}</span>
            {pushMsg && (
              <span className="rd-row-sub" role="status">
                {pushMsg}
              </span>
            )}
          </span>
          <button type="button" role="switch" className="rd-switch" aria-checked={ward.reminder} aria-labelledby="ward-rem" onClick={() => void toggleReminder()} />
        </div>
      </section>

      <section className="rd-card" style={{ padding: '12px 16px 14px' }}>
        <p className="rd-section-title">{r.wardDuration}</p>
        <Chips<number | 'custom'>
          label={r.wardDuration}
          value={custom || !PRESETS.includes(ward.days) ? 'custom' : ward.days}
          onChange={(v) => {
            if (v === 'custom') return setCustom(true)
            setCustom(false)
            changeDays(v)
          }}
          options={[
            ...PRESETS.map((d) => ({
              value: d as number | 'custom',
              label:
                d === KHATMA_DEFAULT_DAYS ? (
                  W.khatmaMonth
                ) : d === KHATMA_SUGGESTED_DAYS ? (
                  <>
                    {W.khatmaSeven} <span className="wd-suggested">{W.suggested}</span>
                  </>
                ) : (
                  fmt(r.daysN, { n: num(d) })
                ),
            })),
            { value: 'custom', label: W.khatmaOwn },
          ]}
        />
        {(custom || !PRESETS.includes(ward.days)) && (
          <div className="wd-stepper" data-testid="khatma-stepper">
            <span className="wd-tx">
              <span className="wd-t1">{W.khatmaOwn}</span>
              <span className="wd-t2">{W.khatmaOwnSub}</span>
            </span>
            <button type="button" className="wd-round" aria-label={W.fewer} disabled={ward.days <= KHATMA_MIN_DAYS} onClick={() => (changeDays(ward.days - 1), setCustomValue(String(clampKhatmaDays(ward.days - 1))))} data-testid="khatma-fewer">
              −
            </button>
            <span className="wd-big" aria-live="polite" data-testid="khatma-days">
              {fmt(W.daysValue, { n: num(ward.days) })}
            </span>
            <button type="button" className="wd-round" aria-label={W.more} disabled={ward.days >= 604} onClick={() => (changeDays(ward.days + 1), setCustomValue(String(clampKhatmaDays(ward.days + 1))))} data-testid="khatma-more">
              +
            </button>
          </div>
        )}
        <KhatmaHadiths />
        {(custom || !PRESETS.includes(ward.days)) && (
          <form
            className="rd-custom"
            onSubmit={(e) => {
              e.preventDefault()
              const n = Number(toWesternDigits(customValue))
              if (Number.isFinite(n) && n >= 1) {
                changeDays(n)
                setCustomValue(String(clampKhatmaDays(n)))
              }
            }}
          >
            <label htmlFor={inputId}>
              {W.khatmaDaysLabel}
              <input id={inputId} inputMode="numeric" value={customValue} onChange={(e) => setCustomValue(e.target.value)} />
            </label>
            <button type="submit" className="rd-secondary">
              {r.customDaysApply}
            </button>
          </form>
        )}
      </section>
    </div>
  )
  if (!WardInk) return ornate
  const own = custom || !PRESETS.includes(ward.days)
  const setDays = (n: number) => (changeDays(n), setCustomValue(String(clampKhatmaDays(n))))
  const v: WardView = {
    back: () => navigate('/quran'),
    today: today ? { name: fmt(r[portionTitle], { n: num(done + 1) }), range: fmt(r.wardFromTo, { from: label(today.from), to: label(today.to) }), perPrayer, first: first?.key === key ? first : null } : null,
    start: () => today && openPlace(lang, ...today.from),
    finish: () => {
      change({ done: done + 1 })
      reviewMoment('ward')
    },
    again: () => change({ done: 0 }),
    title: khatmaTitle,
    done,
    total: list.length,
    parts: segments,
    reminder: { on: ward.reminder, push: pushOn, msg: pushMsg, toggle: () => void toggleReminder() },
    presets: PRESETS,
    days: ward.days,
    own,
    pick: (d) => {
      if (d === 'custom') return setCustom(true)
      setCustom(false)
      changeDays(d)
    },
    step: setDays,
    field: {
      value: customValue,
      set: setCustomValue,
      submit: (e) => {
        e.preventDefault()
        const n = Number(toWesternDigits(customValue))
        if (Number.isFinite(n) && n >= 1) setDays(n)
      },
    },
  }
  return <InStyle ink={<WardInk v={v} />} ornate={ornate} />
}

/** The in-app reminder (until part E): a line on the reader's index while today's portion waits. */
export function WardReminderLine() {
  const { lang } = useI18n()
  const r = useReadingStrings()
  const num = lang === 'ar' ? arabicDigits : numFmt(lang)
  const { ward } = useReading()
  const list = portions(ward.days)
  if (!ward.reminder || ward.done >= list.length) return null
  const portion = fmt(ward.days === 30 ? r.juzN : r.wardPortion, { n: num(ward.done + 1) })
  return (
    <a
      className="rd-reminder"
      href="/quran/ward"
      onClick={(e) => {
        e.preventDefault()
        navigate('/quran/ward')
      }}
    >
      <IcBook size={20} />
      {fmt(r.wardReminderLine, { portion })}
    </a>
  )
}
