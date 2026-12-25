// Prayer times (reply 0032 D-2; boards PrayerTimes, PrayerTimesN), from the engine of reply 0031-add10
// (web/src/daily/prayer.ts, on the device). The place row opens «مكانك»; the next prayer with the time left and the
// progress since the previous one; the six times; suhoor, iftar and the night; the times voluntary prayer is not prayed,
// each with the exact words of its source (data/fatwas.json: Ibn Baz 10693 and 12348, al-Sharh al-Mumti 4/88; reply
// 0031-add14), the links in «عن المصدر»; the calculation method, «تلقائي حسب البلد» unless one was chosen by hand
// (add-on 0071-add13 §1, web/src/daily/method-auto.ts). Before the zawal the window covers both sheikhs'
// estimates, and a fixed line under their two quotes says so (reply 0031-add16 §4). The bells (part E) show only once
// the server has its VAPID keys and the browser supports notifications; on iOS a line says they need the app on the
// Home Screen. In the iOS/Android app the bells are always there: local notifications computed on the device
// (reply 0033 §ب3, web/src/native/notify.ts), planned again when the place or the method changes.
// «كيف تُحسب المواقيت» under the method's row, and the question after a journey above the times (add-on 0072-add174 §2,
// TimesExplain.tsx).
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Sheet } from '../../components/Sheet'
import { forbiddenNow, forbiddenWindows } from '../../daily/forbidden'
import { METHODS, ymdIn, type DayTimes, type Method } from '../../daily/prayer'
import { useI18n } from '../../i18n'
import { forbiddenQuotes, shownQuote, type Quote } from './fatwas'
import { duration, fill, hijriWritten, gregorianText, num, timeOf } from './format'
import { useHijriOffset } from './hijri-offset'
import { IcBook, IcChevron, IcPin } from './icons'
import { Privacy, Screen } from './Screen'
import { InStyle } from '../in-style'
import { MonthEntryRow } from './month/month-lazy'
import { PlaceSheet, usePlace, usePlaceName } from './place'
import { adhanManifest, fullAdhanPath, stopAdhan, toggleAdhan, useAdhan } from './adhan-player'
import { ADHAN_CREDIT, ALERT_TEXT } from '../../native/alert-strings'
import { isAndroid, isNative, platform } from '../../native/platform'
import { isPrayer, loadAdhanPrefs, muezzinFor, type Muezzin } from '../../native/adhan-prefs'
import { usable } from '../../native/alert-sounds'
import { shortId } from '../../native/adhan-sound'
import { SHEET_EVENT } from '../../native/adhan-sheet'
import { writtenInLatin } from '../../../../shared/langs'
import { LockCountdown } from '../../native/LockCountdown'
import type { SoundManifest } from '../../native/alert-sounds'
import { alertsAvailable, alertsChanged, deniedIn, iosNeedsHomeScreen, loadPushPrefs, resyncPush, tapBell, type Bell, type PushPrefs } from './push'
import { BD_FAJR_LEAST, adjustHint, tableNote } from '../../daily/method-auto'
import { MY_MINUTES_MAX, MY_PRAYERS, loadPrayerChoices, resolvePrayer, savePrayerPrefs, type MyMinutes, type PrayerChoices } from './store'
import { TODAY } from './strings-today'
import { PRAYER_NOW } from './strings-prayer-now'
import { SUNAN_FRIDAY_SOURCES, SUNAN_SOURCES, isFridayYmd, sunanHadithTitle, sunanLine, sunanRowName } from './sunan'
import { joinOf } from './arabic-marks'
import { countSepOf } from '../../i18n/digits'
import { WIDGET_STRINGS } from '../../native/widget-strings'
import { HOME } from '../home/strings'
import { hadithPath, navigate } from '../../quran/route'
import { prayerState, useNow, type Five } from './prayer-state'
import { isCurrentRowOf, isNextRowOf, ONE_MARK } from './row-marks'
import type { EndReason } from '../../daily/prayer-window'
import { CityPrompt, TimesExplainBody } from './TimesExplain'
import { TIMES_EXPLAIN } from './strings-times-explain'
import './prayer-now.css'
import './times-light.css'
import { useDaySky } from './day-clock'
import { lightOf } from './names/time-light'
import { NameKhilafBox } from './names/NameKhilaf'
import type { NameView } from './names/name-day-api'
import disputed from '../../../../data/disputed-views.json'
import { ArtHeadpiece } from '../ornament/ArtKit'
// 1.4.0 «كل شيء يعمل من أول فتح»: the gentle permission card (nothing while DEFAULTS_LIVE is off)
const JourneyCard = lazy(() => import('../journey/JourneyCard'))
// B12 (relay/w1/topics/times-premium.md): the premium design of this screen, in a build with VITE_POLISH_TIMES=on only.
// Vite writes the value at build time, so off this is the literal null, the branch below is dead code and the premium
// chunk is not in the build. The premium view draws this component's own state, times and handlers (TimesView).
const TimesPremium = import.meta.env.VITE_POLISH_TIMES === 'on' ? lazy(() => import('../polish/times/TimesPremium')) : null
// «حبر» (relay/w1/topics/design-system-ink.md; the board times.png of all-pages-1224): the same state in the reader's other
// style, in a build with VITE_THEME_INK=on beside it. Off, the literal null, as above.
const TimesInk = import.meta.env.VITE_THEME_INK === 'on' && import.meta.env.VITE_POLISH_TIMES === 'on' ? lazy(() => import('../../theme/times/TimesInk')) : null

// The home page's line and cards read these without this screen's code (add-on 0072-add160 §ب12).
export { prayerState, useNow }

/** The headpiece's opening on this page (VITE_ART_KIT=on), as the board: the place over the day, the next prayer's name over
 *  its time, all in the middle, with no card. Written on the page itself, so it stands so before the art comes. */
const OPEN = {
  place: { flexDirection: 'column', alignItems: 'center', gap: 0, padding: 0 },
  next: { display: 'flex', flexDirection: 'column', alignItems: 'stretch', padding: '6px 0 0' },
  row: { flexDirection: 'column', alignItems: 'center' },
} as const

const SIX = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
const ISHA_DIFFER = (disputed as unknown as { places: { key: string; where: string[]; views: unknown[] }[] }).places.find((p) => p.where.includes('times:isha-after-midnight'))

/** The Fajr clip's path on the server for Android (add-on 0072-add275): the muezzin's «الصلاة خير من النوم». */
const fajrClipPath = (m: SoundManifest, z: Muezzin): string | null => usable(m, shortId('fajr', z), 'android')?.files.android?.path ?? null

/** What the premium design (polish/times/TimesPremium.tsx, VITE_POLISH_TIMES) draws: this screen's own state, times
 *  and handlers, so both designs show the same times from the same functions. */
export type TimesView = {
  place: ReturnType<typeof usePlace>[0]
  placeName: string | null
  state: ReturnType<typeof prayerState> | null
  now: Date
  t: (d: Date) => string
  tz: string
  friday: boolean
  choices: PrayerChoices
  prefs: ReturnType<typeof resolvePrayer>
  setSheet: (s: 'place' | 'method' | 'explain' | null) => void
  isCurrentRow: (n: string) => boolean
  bells: boolean
  push: PushPrefs
  toggleBell: (n: Bell) => Promise<void>
  bellMsg: string | null
  adhanOf: (n: string) => string | null
  anyAdhan: boolean
  playing: ReturnType<typeof useAdhan>
  playAdhan: (n: string, path: string) => void
  sheets: ReactNode
}

export function PrayerTimes() {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const pn = PRAYER_NOW[lang]
  const [place, setPlace] = usePlace()
  const placeName = usePlaceName(place)
  const [choices, setChoices] = useState<PrayerChoices>(loadPrayerChoices)
  // What the times use: the choices, or the place's country's method, Asr and minutes (add-ons 0071-add13 §1, add15 §1).
  const prefs = useMemo(() => resolvePrayer(choices, place), [choices, place])
  const auto = useMemo(() => resolvePrayer({ choice: 'auto', asrChoice: 'auto' }, place), [place])
  // Where the country's table differs from any calculation by its method (add-on 0072-add38 §4).
  const note = tableNote(place)
  // Where the country's table is known to differ by minutes (add-on 0072-add69 §3): a line, and a button to each
  // prayer's own minutes below.
  const hint = adjustHint(place)
  const adjustRef = useRef<HTMLFieldSetElement>(null)
  const goAdjust = () => {
    const el = adjustRef.current
    if (!el) return
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    el.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' })
    el.focus({ preventScroll: true })
  }
  const mine: MyMinutes = choices.mine ?? {}
  const setMine = (k: (typeof MY_PRAYERS)[number], d: number) => {
    const n = Math.max(-MY_MINUTES_MAX, Math.min(MY_MINUTES_MAX, (mine[k] ?? 0) + d))
    const next: MyMinutes = { ...mine, [k]: n }
    if (!n) delete next[k]
    setP({ ...choices, mine: next })
  }
  const signed = (n: number) => (n > 0 ? `+${num(n, lang)}` : n < 0 ? `−${num(-n, lang)}` : num(0, lang))
  const { method } = prefs
  const [sheet, setSheet] = useState<'place' | 'method' | 'explain' | null>(null)
  // From the explainer's button: the method sheet, then each prayer's minutes once it is open.
  const [toAdjust, setToAdjust] = useState(false)
  useEffect(() => {
    if (sheet !== 'method' || !toAdjust) return
    // after the sheet's own motion (at most 200 ms, CLAUDE.md §11). The flag is cleared inside the timeout: cleared
    // before it, the effect ran again and its cleanup cancelled the timeout, so the minutes were never reached.
    const id = setTimeout(() => {
      setToAdjust(false)
      goAdjust()
    }, 220)
    return () => clearTimeout(id)
  }, [sheet, toAdjust])
  const now = useNow()
  // «ضوء الوقت» (CLAUDE.md §8, Talal 4 Dec 11:06; item rules8-1224): the widget's own state now (day-clock.ts, the same
  // engine and SKY_OF table as the widget). Where there is none (no city yet, a polar day) the paper plain, as Dhuhr's:
  // the page does not tell a time it does not know, so no night at noon
  const sky = useDaySky().state
  const light = sky ? lightOf(sky) : 'dhuhr'
  // by night the iPhone's clock and battery in the paper's colour over the lapis, as the journey's page (Journey.tsx);
  // dark again after. Not in the premium design, which draws its own head
  const overNight = !TimesPremium && light === 'night'
  useEffect(() => {
    if (!isNative() || isAndroid() || !overNight) return
    void import('@capacitor/status-bar').then(({ StatusBar, Style }) => StatusBar.setStyle({ style: Style.Dark })).catch(() => undefined)
    return () => {
      void import('@capacitor/status-bar').then(({ StatusBar, Style }) => StatusBar.setStyle({ style: Style.Light })).catch(() => undefined)
    }
  }, [overNight])
  // Bells (part E): on the web only when the server answers with a key and this browser can receive push; in the app
  // always (local notifications, reply 0033 §ب3).
  const [bells, setBells] = useState(false)
  const [push, setPush] = useState<PushPrefs>(loadPushPrefs)
  const [bellMsg, setBellMsg] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    void alertsAvailable().then((ok) => alive && setBells(ok))
    return () => {
      alive = false
    }
  }, [])
  // Each prayer's own adhan, inside the app (add-on 0072-add24 §1): shown once the server lists it approved.
  const [adhans, setAdhans] = useState<SoundManifest | null>(null)
  const playing = useAdhan()
  const al = ALERT_TEXT[lang] ?? ALERT_TEXT.ar
  useEffect(() => {
    if (!isNative()) return
    let alive = true
    void adhanManifest().then((m) => alive && setAdhans(m))
    return () => {
      alive = false
      stopAdhan()
    }
  }, [])
  // The web's server row follows the settings this page shows (add-on 0072-add34 §B4): a changed place, method, Asr,
  // language or country default is sent again, without asking anything.
  const adjustKey = JSON.stringify(prefs.adjust)
  useEffect(() => {
    if (bells && !isNative()) void resyncPush({ place, method, asr: prefs.asr, adjust: prefs.adjust, lang })
  }, [bells, place, method, prefs.asr, adjustKey, lang])
  const adhanOf = (n: string) => (adhans ? fullAdhanPath(adhans, n) : null)
  const anyAdhan = SIX.some((n) => adhanOf(n))
  /** The prayer's own adhan inside the app. On the iPhone in the muezzin chosen in the settings (add-on 0072-add273 §1:
   *  build 34 played the Doha recording here whoever was chosen). Fajr is «الصلاة خير من النوم» alone, twice, in his
   *  voice (add-on 0072-add275, Talal 2 Dec 18:30: «ما أبغى الأذان يكون من أول … في الفجر»), never the whole Fajr
   *  adhan, which stays a choice in the settings; the four their full adhan; with Doha, or where his recording cannot
   *  play, the Doha recording as before. */
  const playAdhan = (n: string, path: string) => {
    if (isPrayer(n) && platform() !== 'web') {
      const prefs = loadAdhanPrefs()
      const z = muezzinFor(prefs, n)
      if (n === 'fajr' && platform() === 'android') {
        // Android plays from the server, in the tap itself: his Fajr clip, else Doha's.
        const clip = adhans && (fajrClipPath(adhans, z) ?? fajrClipPath(adhans, 'doha'))
        return toggleAdhan(n, clip || path, { volume: prefs.volume })
      }
      if (n === 'fajr' || z !== 'doha') {
        void import('../../native/sound-listen')
          .then((sl) => sl.listen(n, { kind: n === 'fajr' ? 'short' : 'full', prayer: n, muezzin: z }, prefs.volume))
          .then((ok) => !ok && toggleAdhan(n, path), () => toggleAdhan(n, path))
        return
      }
    }
    toggleAdhan(n, path)
  }
  // Each tap on the choice the tap before it saved (push.ts tapBell), never on this render's `push`, which a second tap
  // before the page draws the first still sees (fake-clock run F1); the bells shown are then the saved ones.
  const toggleBell = async (n: Bell) => {
    const { r, next } = await tapBell(n, { place, method, asr: prefs.asr, adjust: prefs.adjust, lang })
    setPush(loadPushPrefs())
    if (r === 'ok') {
      setBellMsg(null)
      // A prayer's alert switched on: in the app, «بأي صوت ينبّهك وقت الصلاة؟» once (add-on 0072-add172 §٣, NativeDevice.tsx).
      if (isNative() && next.bells.includes(n)) window.dispatchEvent(new CustomEvent(SHEET_EVENT, { detail: next.bells }))
    } else setBellMsg(r === 'denied' ? (deniedIn() === 'app' ? s.bellDeniedApp : s.bellDenied) : r === 'no_place' ? s.bellNoPlace : s.bellError)
  }
  const state = useMemo(() => (place ? prayerState(place, now, choices) : null), [place, now, choices])
  const tz = place?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone
  const t = (d: Date) => timeOf(d, lang, tz)
  // The rows' marks (row-marks.ts): the current prayer's gold edge with «الآن» (add-on 0072-add271 §2), the next
  // prayer's lapis tint; both as add271 has them on the classic screen, one at a time in the premium build.
  const isCurrentRow = (n: string) => isCurrentRowOf(state, n)
  const isNextRow = (n: string) => isNextRowOf(state, n, ONE_MARK)
  // Friday in the place's own date (add-on 0072-add67 §1): the Dhuhr row is «الجمعة», «الفرض ٢، بعدها ٤» under it.
  const friday = isFridayYmd(ymdIn(now, tz))
  const setP = (c: PrayerChoices) => {
    setChoices(c)
    savePrayerPrefs(c)
    alertsChanged(lang)
  }

  // the one Hijri date of the app: the reader's own shift and the announced months, as in the calendar
  const hijriOffset = useHijriOffset()
  const hijri = hijriWritten(now, lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }, tz, hijriOffset)
  const greg = gregorianText(now, lang, { day: 'numeric', month: 'long' }, tz)

  // The place, the explainer and the method's sheets: the same in both designs.
  const sheets = (
    <>
      <PlaceSheet
        open={sheet === 'place'}
        onClose={() => setSheet(null)}
        onPick={(p) => {
          setPlace(p)
          setSheet(null)
        }}
      />
      <Sheet open={sheet === 'explain'} onClose={() => setSheet(null)} title={TIMES_EXPLAIN[lang].title}>
        <TimesExplainBody
          method={method}
          asr={prefs.asr}
          at={place}
          onAdjust={() => {
            setToAdjust(true)
            setSheet('method')
          }}
        />
      </Sheet>
      <Sheet open={sheet === 'method'} onClose={() => setSheet(null)} title={s.methodTitle}>
        {hint && (
          <div className="dt-adjust-hint" data-adjust-hint={hint.country}>
            <p className="dt-body">{s.adjustHint}</p>
            {hint.reason && (
              <p className="dt-row-sub" data-adjust-reason={hint.country}>
                {fill(s.adjustHintBD, { x: num(BD_FAJR_LEAST, lang), y: num(hint.minutes, lang) })}
              </p>
            )}
            <button type="button" className="dt-chip dt-adjust-go" onClick={goAdjust}>
              {s.adjustOpen}
            </button>
          </div>
        )}
        <fieldset className="dt-choices">
          <legend className="sr-only">{s.methodTitle}</legend>
          <label className="dt-choice">
            <input type="radio" name="dt-method" checked={choices.choice === 'auto'} onChange={() => setP({ ...choices, choice: 'auto' })} />
            <span>
              {s.methodAuto}
              <span className="dt-row-sub">{fill(Object.keys(auto.adjust).length ? s.methodAutoForAdjust : s.methodAutoFor, { m: s.methods[auto.method] })}</span>
              <span className="dt-row-sub">{s.methodAutoNote}</span>
              {note && <span className="dt-row-sub" data-table-note={note}>{note === 'observed' ? s.methodTableObserved : s.methodTableNoTable}</span>}
            </span>
          </label>
          {METHODS.map((m: Method) => (
            <label key={m} className="dt-choice">
              <input type="radio" name="dt-method" checked={choices.choice === m} onChange={() => setP({ ...choices, choice: m })} />
              <span>{s.methods[m]}</span>
            </label>
          ))}
        </fieldset>
        <fieldset className="dt-choices">
          <legend>{s.asrTitle}</legend>
          {(['shafi', 'hanafi'] as const).map((a) => (
            <label key={a} className="dt-choice">
              <input type="radio" name="dt-asr" checked={prefs.asr === a} onChange={() => setP({ ...choices, asrChoice: a })} />
              <span>{a === 'shafi' ? s.asrShafi : s.asrHanafi}</span>
            </label>
          ))}
        </fieldset>
        <fieldset className="dt-choices dt-adjust" id="dt-adjust" ref={adjustRef} tabIndex={-1}>
          <legend>{s.adjustTitle}</legend>
          <span className="dt-row-sub">{s.adjustNote}</span>
          {MY_PRAYERS.map((k) => {
            const n = mine[k] ?? 0
            return (
              <div key={k} className="dt-adjust-row" data-adjust={k}>
                <span className="dt-adjust-name">{s.prayers[k]}</span>
                <button type="button" className="dt-chip" aria-label={fill(s.adjustEarlier, { p: s.prayers[k] })} disabled={n <= -MY_MINUTES_MAX} onClick={() => setMine(k, -1)}>
                  −
                </button>
                <output className="dt-adjust-n" aria-live="polite" aria-label={`${s.prayers[k]} ${signed(n)}`}>
                  <bdi dir="ltr">{signed(n)}</bdi>
                </output>
                <button type="button" className="dt-chip" aria-label={fill(s.adjustLater, { p: s.prayers[k] })} disabled={n >= MY_MINUTES_MAX} onClick={() => setMine(k, 1)}>
                  +
                </button>
              </div>
            )
          })}
          <button type="button" className="dt-textbtn dt-adjust-reset" disabled={!Object.keys(mine).length} onClick={() => setP({ ...choices, mine: {} })}>
            {s.adjustReset}
          </button>
        </fieldset>
      </Sheet>
    </>
  )

  if (TimesPremium) {
    const v: TimesView = { place, placeName, state, now, t, tz, friday, choices, prefs, setSheet, isCurrentRow, bells, push, toggleBell, bellMsg, adhanOf, anyAdhan, playing, playAdhan, sheets }
    const ornate = (
      <Suspense fallback={null}>
        <TimesPremium v={v} />
      </Suspense>
    )
    return TimesInk ? <InStyle ink={<TimesInk v={v} />} ornate={ornate} /> : ornate
  }

  // the place, the day and the next prayer in the rose headpiece (all-pages-1224 §5), in a build with VITE_ART_KIT=on
  const inHead = import.meta.env.VITE_ART_KIT === 'on' && !!place && !!state
  const placeRow = (
      <div className="dt-placerow" style={import.meta.env.VITE_ART_KIT === 'on' && inHead ? OPEN.place : undefined}>
        <button type="button" className="dt-place-btn" onClick={() => setSheet('place')} aria-label={fill(s.changePlace, { place: placeName ?? s.placeTitle })}>
          <IcPin />
          {place ? (
            <>
              {placeName ?? s.placeTitle}
              {place.source === 'gps' && <span className="dt-muted"> · {s.auto}</span>}
            </>
          ) : (
            s.setCity
          )}
        </button>
        <span className="dt-date">
          {hijri && (
            <>
              <bdi>{hijri}</bdi>
              {countSepOf(lang)}
            </>
          )}
          <bdi>{greg}</bdi>
        </span>
      </div>
  )
  const nextCard = state && <NextCard state={state} now={now} t={t} friday={friday} />

  return (
    <Screen title={s.timesTitle} light={light}>
      {import.meta.env.VITE_ART_KIT === 'on' ? (
        <ArtHeadpiece bare={!inHead}>
          {placeRow}
          {inHead && <NextCard state={state} now={now} t={t} friday={friday} open />}
        </ArtHeadpiece>
      ) : (
        placeRow
      )}

      <CityPrompt />
      {isNative() && (
        <Suspense fallback={null}>
          <JourneyCard lang={lang} onCity={() => setSheet('place')} />
        </Suspense>
      )}

      {!place || !state ? (
        <section className="dt-card dt-pad">
          <p className="dt-lead">{s.setCity}</p>
          <button type="button" className="dt-btn dt-btn-primary" onClick={() => setSheet('place')}>
            <IcPin />
            {s.placeTitle}
          </button>
        </section>
      ) : (
        <>
          {!inHead && nextCard}
          {isNative() && <LockCountdown lang={lang} />}
          <section className="dt-card dt-rows" aria-label={s.timesTitle}>
            {SIX.map((n) => (
              <div
                key={n}
                className={`dt-time${isNextRow(n) ? ' is-next' : ''}${isCurrentRow(n) ? ' is-current' : ''}${sunanLine(n, lang, friday) ? ' has-sunan' : ''}`}
              >
                <span className="dt-time-name" data-row-name={n}>
                  <span className="dt-time-title">
                    {sunanRowName(n, s.prayers[n], lang, friday)}
                    {isCurrentRow(n) && <span className="dt-now-tag">{pn.nowTag}</span>}
                  </span>
                  <SunanLineView prayer={n} friday={friday} />
                </span>
                <span className="dt-time-at">{t(state.today[n])}</span>
                {/* Read after the time, as the widget's row: «أربع ركعات قبلها، الفرض أربع، ركعتان بعدها». */}
                {sunanLine(n, lang, friday) && <span className="sr-only">{`${WIDGET_STRINGS[lang].sunan.comma}${sunanLine(n, lang, friday)!.spoken}`}</span>}
                {/* Sunrise has no adhan: an empty place of the same width keeps its time under the others. */}
                {anyAdhan && !adhanOf(n) && <span className="dt-adhan" aria-hidden="true" />}
                {adhanOf(n) && (
                  <button
                    type="button"
                    className={`dt-adhan${playing?.prayer === n && playing.status !== 'error' ? ' is-on' : ''}`}
                    aria-label={fill(playing?.prayer === n && playing.status !== 'error' ? al.stopAdhan : al.listenAdhan, { p: s.prayers[n] })}
                    aria-pressed={playing?.prayer === n && playing.status !== 'error'}
                    data-testid={`adhan-${n}`}
                    onClick={() => playAdhan(n, adhanOf(n)!)}
                  >
                    <AdhanIcon on={playing?.prayer === n && playing.status !== 'error'} />
                  </button>
                )}
                {bells && (
                  <button type="button" className={`dt-bell${push.bells.includes(n) ? ' is-on' : ''}`} aria-label={fill(s.bellOf, { prayer: s.prayers[n] })} aria-pressed={push.bells.includes(n)} onClick={() => toggleBell(n)}>
                    <BellIcon on={push.bells.includes(n)} />
                  </button>
                )}
              </div>
            ))}
            <SunanSources />
          </section>
          {playing?.status === 'error' && (
            <p className="dt-note" role="status">
              {al.adhanCantPlay}
            </p>
          )}
          {/* The adhans' source (licenses/adhan-doha.md): the sentence, then the collection's name and mark on their own
              line, in a language written in Latin letters. Elsewhere (Arabic, Urdu, Bengali, Hindi …; add-on 0072-add160
              §أ10, final-1.2 decision 22) no Latin line inside the page: the sentence in the reader's language is the
              link to the collection's page, and its name and mark stay in «عن التطبيق». */}
          {anyAdhan && (
            <div className="dt-note dt-adhan-source" data-testid="adhan-source">
              {writtenInLatin(lang) ? (
                <>
                  <p>{al.adhanFrom}</p>
                  <p dir="ltr" lang="en">
                    <a className="text-link" href={ADHAN_CREDIT.url} target="_blank" rel="noopener noreferrer">
                      {ADHAN_CREDIT.name}
                    </a>
                    {' · '}
                    <span className="dt-nowrap">{ADHAN_CREDIT.mark}</span>
                  </p>
                </>
              ) : (
                <p>
                  <a className="text-link" href={ADHAN_CREDIT.url} target="_blank" rel="noopener noreferrer">
                    {al.adhanFrom}
                  </a>
                </p>
              )}
            </div>
          )}
          {bells && iosNeedsHomeScreen() && <p className="dt-note">{s.bellIos}</p>}
          {bellMsg && (
            <p className="dt-note" role="status">
              {bellMsg}
            </p>
          )}
          <section className="dt-card dt-list">
            <h2>{s.suhoorTitle}</h2>
            <Row title={s.suhoorEnds} sub={s.atFajr} value={t(state.today.suhoorEnd)} />
            <Row title={s.iftar} sub={s.atMaghrib} value={t(state.today.iftar)} />
            <Row title={s.midnight} value={t(state.today.midnight)} />
            <Row title={s.lastThird} value={t(state.today.lastThird)} />
          </section>
          <Forbidden today={state.today} now={now} t={t} />
          {/* «جدول مواقيت الشهر» (add-on 0072-add68 §2, scope-1.3.2 row 2.5): the month's times with these settings. */}
          <MonthEntryRow />
          <section className="dt-card dt-link-card">
            <button type="button" className="dt-linkrow" onClick={() => setSheet('method')}>
              <span>
                <span className="dt-row-title">{fill(s.methodLine, { m: s.methods[method] })}</span>
                {/* Under the method's name wherever the automatic one is shown (add-on 0071-add17 §2). */}
                {prefs.choice === 'auto' && <span className="dt-row-sub">{s.methodAutoNote}</span>}
                {method === 'UmmAlQura' && <span className="dt-row-sub">{s.ramadanIsha}</span>}
              </span>
              <IcChevron />
            </button>
            <button type="button" className="dt-linkrow" onClick={() => setSheet('explain')} data-testid="times-explain-open">
              <span className="dt-row-title">{TIMES_EXPLAIN[lang].title}</span>
              <IcChevron />
            </button>
          </section>
        </>
      )}
      <Privacy>{s.privacyTimes}</Privacy>

      {sheets}
    </Screen>
  )
}

/** `open`: in the headpiece (VITE_ART_KIT=on), with no card round it and the next prayer first, in the page as it is on the
 *  screen, so a screen reader hears it first too; the card everywhere else keeps its order. */
function NextCard({ state, now, t, friday, open = false }: { state: ReturnType<typeof prayerState>; now: Date; t: (d: Date) => string; friday: boolean; open?: boolean }) {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const pn = PRAYER_NOW[lang]
  const { next } = state
  const cur = state.now
  // «الجمعة» for a Friday's Dhuhr, as its row (add-on 0072-add67 §1).
  const nameOf = (n: Five) => sunanRowName(n, s.prayers[n], lang, friday)
  // Add-on 0071-add13 §7: in the two short windows (after sunrise, before the zawal) one calm line says so, with its
  // end; the window after Asr depends on the user's own prayer, so it is marked on its row below only.
  const forbidden = forbiddenNow(state.today, now)
  // Add-on 0072-add271 §2: the prayer whose time is current and its end (docs/prayer-windows.md), or the wait when
  // none is; the bar measures that span (its start at the line's start, in either direction), then the next prayer.
  const ends = (r: EndReason) => (r === 'midnight' ? WIDGET_STRINGS[lang].midnight : r === 'sunrise' ? s.prayers.sunrise : nameOf(r))
  const wait = cur.bar.kind === 'wait'
  // Asr and Isha by their chosen time, and Asr's necessity until Maghrib, never «ends» (go.md §1): whoever has not
  // prayed yet must not read that the time is gone.
  const line = !cur.current
    ? fill(cur.period === 'after_midnight' ? pn.afterMidnightLine : pn.afterSunriseLine, { p: cur.period === 'after_midnight' ? s.prayers.isha : nameOf(next.name) })
    : cur.current === 'asr'
      ? fill(pn.asrLine, { p: nameOf('asr'), m: s.prayers.maghrib, t: t(cur.currentEndsAt!) })
      : cur.current === 'isha'
        ? fill(pn.ishaLine, { p: nameOf('isha'), r: ends(cur.endReason!), t: t(cur.currentEndsAt!) })
        : fill(pn.currentLine, { p: nameOf(cur.current), t: t(cur.currentEndsAt!), r: ends(cur.endReason!) })
  // Duha (voluntary) in the wait after sunrise: from the end of the time after sunrise to the start of the time before
  // the zawal, the app's own two bounds (forbidden.ts), as Ibn Baz 14700 gives them (docs/prayer-windows.md §8).
  const [afterSunrise, beforeZawal] = forbiddenWindows(state.today)
  const duha = cur.period === 'after_sunrise' && now < beforeZawal.from ? fill(pn.duhaLine, { a: t(afterSunrise.to), b: t(beforeZawal.from) }) : null
  // After midnight, more than one saying (rule 11): under Isha's line, and under the line after midnight.
  const differ = cur.current === 'isha' || cur.period === 'after_midnight'
  const fromName = cur.current ? nameOf(cur.current) : cur.period === 'after_midnight' ? WIDGET_STRINGS[lang].midnight : s.prayers.sunrise
  const toName = cur.current ? ends(cur.endReason!) : nameOf(next.name)
  const pct = Math.round(cur.done * 100)
  // the prayer whose time is current, with its bar
  const current = (
    <>
      <div className={`dt-now-line${wait ? ' is-wait' : ''}`} data-testid="prayer-now-line">
        {line}
      </div>
      {duha && (
        <div className="dt-now-sub" data-testid="prayer-duha">
          {duha}
        </div>
      )}
      {differ && <IshaAfterMidnight />}
      <div
        className={`dt-progress${wait ? ' is-wait' : ''}`}
        role="progressbar"
        aria-label={line}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-valuetext={`${fromName} ${t(cur.bar.from)} – ${toName} ${t(cur.bar.to)}`}
        data-testid="prayer-bar"
      >
        <span style={{ width: `${pct}%` }} />
      </div>
      <div className="dt-next-ends" aria-hidden="true">
        <span>
          {fromName} {t(cur.bar.from)}
        </span>
        <span>
          {toName} {t(cur.bar.to)}
        </span>
      </div>
    </>
  )
  const coming = (
    <>
      <div className="dt-muted">{s.nextPrayer}</div>
      <div className="dt-next-row" style={import.meta.env.VITE_ART_KIT === 'on' && open ? OPEN.row : undefined}>
        <span className="dt-next-name">{nameOf(next.name)}</span>
        <span className="dt-next-at">{t(next.at)}</span>
      </div>
      <div className="dt-next-in">{fill(s.inDuration, { d: duration(next.at.getTime() - now.getTime(), lang, s) })}</div>
    </>
  )
  const warn = forbidden && (
    <div className="dt-next-forbidden" data-forbidden={forbidden.key}>
      {fill(s.forbiddenNowLine, { b: t(forbidden.to) })}
    </div>
  )
  if (import.meta.env.VITE_ART_KIT === 'on' && open)
    return (
      <section className="dt-next" style={OPEN.next} data-period={cur.period} data-current={cur.current ?? undefined}>
        {coming}
        <div className="dt-next-sep" />
        {current}
        {warn}
      </section>
    )
  return (
    <section className="dt-card dt-next" data-period={cur.period} data-current={cur.current ?? undefined}>
      {current}
      <div className="dt-next-sep" />
      {coming}
      {warn}
    </section>
  )
}

/** «وما بعد منتصف الليل؟» (go.md §1, CLAUDE.md §3 rule 11): the badge and the fixed sentence of rule 11, then each
 *  sheikh's saying in his own words with its link, Ibn Baz then Ibn Uthaymeen, no choice of ours — the box the lessons
 *  and the names use (NameKhilafBox), from data/disputed-views.json («وقت العشاء بعد منتصف الليل»). Folded. */
export function IshaAfterMidnight() {
  const { lang } = useI18n()
  const pn = PRAYER_NOW[lang]
  const place = ISHA_DIFFER
  if (!place) return null
  return (
    <details className="dt-differ" data-testid="isha-differ">
      <summary>{pn.afterMidnightQ}</summary>
      <NameKhilafBox khilaf={{ topic: { ar: PRAYER_NOW.ar.ishaDifferTopic, en: PRAYER_NOW.en.ishaDifferTopic, [lang]: pn.ishaDifferTopic }, views: place.views as NameView[] }} />
    </details>
  )
}

/** The line under a prayer's name (add-on 0072-add59), as the large times widget writes it: the fard in lapis
 *  (--primary), the sunnahs before and after in the dark gold (--gold-dark, AA); read aloud after the time instead. */
export function SunanLineView({ prayer, friday }: { prayer: string; friday: boolean }) {
  const { lang } = useI18n()
  const line = sunanLine(prayer, lang, friday)
  if (!line) return null
  return (
    <span className="dt-sunan" aria-hidden="true" data-sunan={prayer} data-friday={friday && prayer === 'dhuhr' ? '' : undefined}>
      {line.parts.map((p, i) => (
        <span key={p.kind}>
          {i > 0 && <span className="dt-sunan-side dt-sunan-sep">{line.sep}</span>}
          <span className={p.kind === 'fard' ? 'dt-sunan-fard' : 'dt-sunan-side'}>{p.text}</span>
        </span>
      ))}
    </span>
  )
}

/** Where the sunnahs' counts come from (docs/SUNAN.md): the three hadiths, each opening its page in the app, and Ibn
 *  Baz's fatwa 1432 on its site. Each hadith by its HadeethEnc title (the interface's language where our data has it,
 *  else the Arabic one), with its attribution and grade in HadeethEnc's own words; the fatwa by its number and series,
 *  not its title (sunan.ts SUNAN_SOURCES). «السنن الرواتب، الأحاديث والفتوى»: the comma of the two of the row above it, in the
 *  languages of the Arabic letter (the council of 24 December 2026, second list, item 20). */
export function SunanSources() {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const su = WIDGET_STRINGS[lang].sunan
  const [open, setOpen] = useState(false)
  const { hadiths, fatwa } = SUNAN_SOURCES
  return (
    <>
      <button type="button" className="dt-source dt-sunan-source" onClick={() => setOpen(true)} aria-label={fill(s.aboutSource, { name: `${su.title}${countSepOf(lang)}${su.sources}` })} data-testid="sunan-source">
        <span className="dt-source-ic">
          <IcBook size={15} />
        </span>
        <span className="dt-source-text">
          <b>{su.title}</b>
          {countSepOf(lang)}
          {su.sources}
        </span>
        <IcChevron />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={su.title}>
        <ul className="dt-sources">
          {hadiths.map((h) => {
            const title = sunanHadithTitle(h, lang)
            return (
              <li key={h.id} data-hadith={h.id}>
                <span className="dt-row-title" lang={title.lang} dir={title.lang === 'ar' || title.lang === 'ur' ? 'rtl' : 'ltr'}>
                  {title.text}
                </span>
                <span className="dt-row-sub" lang="ar" dir="rtl">
                  {joinOf(h.attribution, h.grade)}
                </span>
                <a
                  className="dt-btn"
                  href={hadithPath(h.id)}
                  onClick={(e) => {
                    e.preventDefault()
                    setOpen(false)
                    navigate(hadithPath(h.id))
                  }}
                >
                  {HOME[lang].hadithPage}
                </a>
              </li>
            )
          })}
          <li data-fatwa={fatwa.number}>
            <span className="dt-row-title">{fill(su.fatwa, { n: num(Number(fatwa.number), lang) })}</span>
            <span className="dt-row-sub" lang="ar" dir="rtl">
              {fatwa.series}
            </span>
            <a className="dt-btn" href={fatwa.url} target="_blank" rel="noopener noreferrer">
              {s.openFatwa}
            </a>
          </li>
        </ul>
        {/* Friday's line (add-on 0072-add67 §1): its two hadiths with their text as HadeethEnc gives it, the Arabic
            always, and the interface's language under it where our data has it (sunan-friday.json, from our data). */}
        <h3 className="dt-sunan-friday-h">{su.jumuah}</h3>
        <ul className="dt-sources dt-sunan-friday">
          {SUNAN_FRIDAY_SOURCES.map((h) => {
            const own = lang !== 'ar' ? h.text[lang] : undefined
            return (
              <li key={h.id} data-hadith={h.id}>
                <p className="dt-sunan-text" lang="ar" dir="rtl">
                  {h.text.ar}
                </p>
                {own && (
                  <p className="dt-sunan-text dt-sunan-own" lang={lang} dir={lang === 'ur' ? 'rtl' : 'ltr'}>
                    {own}
                  </p>
                )}
                <span className="dt-row-sub" lang="ar" dir="rtl">
                  {joinOf(h.attribution, h.grade)}
                </span>
                <a
                  className="dt-btn"
                  href={hadithPath(h.id)}
                  onClick={(e) => {
                    e.preventDefault()
                    setOpen(false)
                    navigate(hadithPath(h.id))
                  }}
                >
                  {HOME[lang].hadithPage}
                </a>
              </li>
            )
          })}
        </ul>
      </Sheet>
    </>
  )
}

export function Forbidden({ today, now, t }: { today: DayTimes; now: Date; t: (d: Date) => string }) {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const [src, setSrc] = useState(false)
  const [a, b, c] = forbiddenWindows(today)
  // The window the time is in now (add-on 0071-add13 §7), after Asr included: its tag says it holds for whoever has
  // prayed Asr, as the row's own note does.
  const cur = forbiddenNow(today, now, true)?.key
  const tag = (k: typeof cur) => (cur === k ? (k === 'after_asr' ? s.forbiddenNowAsr : s.forbiddenNowTag) : undefined)
  const q = forbiddenQuotes()
  const { f10693, f12348, book } = q.sources
  return (
    <section className="dt-card dt-list">
      <h2>{s.forbiddenTitle}</h2>
      <Row title={s.afterSunrise} nowTag={tag('after_sunrise')} quotes={[q.afterSunrise]} value={fill(s.range, { a: t(a.from), b: t(a.to) })} />
      <Row
        title={s.beforeZawal}
        nowTag={tag('before_zawal')}
        quotes={[q.standing, q.beforeZawal]}
        note={q.standing && q.beforeZawal ? s.zawalEstimates : undefined}
        value={fill(s.range, { a: t(b.from), b: t(b.to) })}
      />
      <Row title={s.afterAsr} nowTag={tag('after_asr')} sub={s.afterAsrNote} value={fill(s.until, { b: t(c.to) })} />
      {(f10693 || f12348 || book) && (
        <button type="button" className="dt-source" onClick={() => setSrc(true)} aria-label={fill(s.aboutSource, { name: `${s.fatwaSource} · ${s.fatwaSites}` })}>
          <span className="dt-source-ic">
            <IcBook size={15} />
          </span>
          <span className="dt-source-text">
            <b>{s.fatwaSource}</b> · {s.fatwaSites}
          </span>
          <IcChevron />
        </button>
      )}
      <Sheet open={src} onClose={() => setSrc(false)} title={s.fatwaSource}>
        <ul className="dt-sources">
          {[f10693, f12348].map(
            (f) =>
              f && (
                <li key={f.number}>
                  <span className="dt-row-title" lang="ar" dir="rtl">
                    {f.title}
                  </span>
                  <span className="dt-row-sub">{fill(s.fatwaOf, { n: num(Number(f.number), lang) })}</span>
                  <a className="dt-btn" href={f.url} target="_blank" rel="noopener noreferrer">
                    {s.openFatwa}
                  </a>
                </li>
              ),
          )}
          {book && (
            <li>
              <span className="dt-row-title" lang="ar" dir="rtl">
                {book.book}
              </span>
              <span className="dt-row-sub">{fill(s.bookRef, { v: num(book.volume, lang), p: num(book.page, lang) })}</span>
              <a className="dt-btn" href={book.url} target="_blank" rel="noopener noreferrer">
                {s.openBook}
              </a>
            </li>
          )}
        </ul>
      </Sheet>
    </section>
  )
}

export function Row({
  title,
  sub,
  quotes,
  note,
  value,
  nowTag,
}: {
  title: string
  sub?: string
  quotes?: (Quote | null | undefined)[]
  note?: string
  value: string
  /** The row's window holds now (add-on 0071-add13 §7): a calm tag after its title, and the row tinted. */
  nowTag?: string
}) {
  return (
    <div className={`dt-row${nowTag ? ' is-now' : ''}`}>
      <span className="dt-row-text">
        <span className="dt-row-title">
          {title}
          {nowTag && <span className="dt-now-tag">{nowTag}</span>}
        </span>
        {sub && <span className="dt-row-sub">{sub}</span>}
        {quotes
          ?.filter((q): q is Quote => Boolean(q))
          .map((q) => (
            // A source's own words (Arabic in every interface), shown as written; «…» where words before them are left out.
            <span key={q.text} className="dt-row-sub dt-quote" lang="ar" dir="rtl">
              «{shownQuote(q)}»
            </span>
          ))}
        {/* Our own fixed line, in the interface's language (reply 0031-add16 §4). */}
        {note && <span className="dt-row-sub dt-quote-note">{note}</span>}
      </span>
      <span className="dt-row-value">{value}</span>
    </div>
  )
}

/** The adhan's button: a speaker to play, a square to stop. */
export function AdhanIcon({ on }: { on: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {on ? (
        <rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" />
      ) : (
        <>
          <path d="M4.5 9.5h3l4-3.5v12l-4-3.5h-3Z" />
          <path d="M15 9a4 4 0 0 1 0 6" />
          <path d="M17.5 6.5a7.5 7.5 0 0 1 0 11" />
        </>
      )}
    </svg>
  )
}

/** The board's bell: gold when on, crossed and faint when off. */
export function BellIcon({ on }: { on: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {on ? (
        <>
          <path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.5h-14Z" />
          <path d="M10 20a2.2 2.2 0 0 0 4 0" />
        </>
      ) : (
        <>
          <path d="M6.5 16.5V11a5.5 5.5 0 0 1 9.4-3.9" />
          <path d="M17.5 11v5.5l1.5 1.5h-11" />
          <path d="M10 20a2.2 2.2 0 0 0 4 0" />
          <path d="m4.5 4.5 15 15" />
        </>
      )}
    </svg>
  )
}
