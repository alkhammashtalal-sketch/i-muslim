// «القبلة» in the premium design (relay/w1/topics/qibla-premium.md B20; its third look, the addendum 15 Dec 01:55 «البوصلة
// هي الشاشة», replaces the first two wherever they differ: the board qibla-board-v3.jpg, final-v3-*.png, models_qb3.py),
// read only in a build with VITE_POLISH_QIBLA=on (v2/daily/Qibla.tsx loads it lazily behind the switch; off, the screen is
// as it was).
// What does not change: the compass Talal approved on 13 October, the very component (Qibla.tsx Compass: DialArt,
// KaabaArt drawn by the app, its degrees «٢٤٤° من الشمال» in the middle, the glow on facing) and its light tap on entering
// the qibla, armed again past 8°; every rule of daily/qibla.ts (adhan's Qibla, the WMM2025 declination, the smoothing;
// use-qibla-sensor.ts is the screen's own start); the screen's texts and the place sheet with GeoNames.
// The look: the top a whole sky (Gemini's lapis watercolour with small gold stars, art/qibla_night.jpg, cover from the
// top, fading into the paper), the status bar and the head clear over it (a glass back button, «القبلة» Amiri 28 gold),
// the place pill «الرياض · تلقائي ⌄» opening the place sheet; the compass itself 350 wide in the middle, no frame, with a
// soft gold light behind it that grows on facing (and a gold drop-shadow on the disc); under it the advice Amiri 27,
// cream, gold and glowing on facing, the reading, and one glass pill (holdFlat, or the calibration line). Then one sheet
// of paper (top corners 28, a grip): the two facts with a gold rule between, «الشمس فوق الكعبة» (its medal, the next
// moment, «ذكّرني قبلها»'s switch) with its words and the moment after, «لدقة أكثر», the privacy line; gold hairlines, no
// cards. By night the sheet is the night's sky with its stars and the paper's ink (CLAUDE.md §8 «ضوء الوقت»).
// New, all on the phone (qibla-sun.ts): the distance to Makkah, the compass's declination, the next two moments the Sun
// stands over the Kaaba in the phone's time (Makkah's without a place), «لا تُرى الشمس عندك في هذا الوقت» under a moment
// the reader will not see, and «ذكّرني قبلها» (the app only: qibla-reminder.ts in the one budget of 64). Without a place:
// the dial faint (28%) under a glass card «حدّد مكانك لنحسب القبلة», «استخدم موقعي» gold and «ابحث عن مدينة» outlined,
// and the sheet with the Sun's row in Makkah's time only.
import { useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactElement, type ReactNode } from 'react'
import type { Lang } from '../../../../../shared/api'
import { declination, qiblaBearing, turnBy, weakCalibration } from '../../../daily/qibla'
import { locate } from '../../../daily/location'
import { langMeta, useI18n } from '../../../i18n'
import { unitText } from '../../../i18n/units'
import { tapLight } from '../../../native/haptics'
import { platform } from '../../../native/platform'
import { ClockOverTop } from '../../../native/status-bar'
import { Compass } from '../../daily/Qibla'
import { QiblaDial } from './QiblaDial'
import { fill, gregorianText, num, timeOf } from '../../daily/format'
import { PlaceSheet, usePlace, usePlaceName } from '../../daily/place'
import { goBack, Privacy } from '../../daily/Screen'
import { TODAY } from '../../daily/strings-today'
import { IconChevronBack } from '../../../components/Icons'
import { useDaySky } from '../../daily/day-clock'
import { TimeLayer } from '../../daily/names/time-layers-lazy'
import { lightOf } from '../../home/wcard/wcard-model'
import { InkDraw } from '../../in-style'
import { useWholeWords } from '../../whole-words'
import { OfflineLine } from '../../../offline-line/OfflineLine'
import { PE_FRAMES } from '../empty/PremiumPage'
import { markBack, pressTap, slideFrom, takeWay } from '../empty/motion-empty'
import { loadQiblaRemind, saveQiblaRemind, useQiblaRemind } from './qibla-remind-prefs'
import { nearKaaba, nearKaabaText } from '../../../daily/near-kaaba'
import { declinationTile, kaabaKm, MAKKAH_TZ, sunOverKaaba, sunSeen, toMinute } from './qibla-sun'
import { QIBLA_PREMIUM_TEXT } from './strings-qibla-premium'
import { useQiblaSensor, type Sensor } from './use-qibla-sensor'
import { QP_FRAMES, QP_WHOLE } from './frames'
import night from './art/qibla_night.jpg'
import { countSepOf } from '../../../i18n/digits'
import '../../motion/motion.css'
import '../empty/premium-empty.css'
import './qibla-premium.css'

/** The reminder lives in the phone app only (local notifications), as B17's and the goals'; the e2e shows the row on the
 *  web to measure it (it plans nothing there). */
const remindersHere = () => platform() !== 'web' || !!(globalThis as { __qiblaRemindersHere?: unknown }).__qiblaRemindersHere
/** Plan again on the phone after the switch changes. */
function replan(lang: string, ask: boolean): Promise<string> {
  if (platform() === 'web') return Promise.resolve('ok')
  return import('../../../native/device').then((d) => d.applyQiblaReminder(lang, ask)).catch(() => 'error')
}
/** The October dial (Qibla.tsx Compass, DialArt) instead of the new face, chosen back at build time
 *  (VITE_QIBLA_DIAL=october; addendum 15 Dec 02:05: «واحتفظ بالقديم خلف خيار للرجوع»). */
const OCTOBER = import.meta.env.VITE_QIBLA_DIAL === 'october'
/** The phone's own time zone. */
const phoneZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone

/* the board's small icons (models_qb.py), drawn in the line's colour */
const Ic = ({ size = 18, children }: { size?: number; children: ReactNode }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {children}
  </svg>
)
const IcMagnet = () => (
  <Ic size={17}>
    <path d="M6 4v7a6 6 0 0 0 12 0V4h-4v7a2 2 0 0 1-4 0V4z" />
    <path d="M6 8h4M14 8h4" />
  </Ic>
)
const IcFlat = () => (
  <Ic size={15}>
    <path d="M3 15l9 4 9-4-9-4z" />
    <path d="M12 11V4M9.5 6.5L12 4l2.5 2.5" />
  </Ic>
)
const IcSearch = () => (
  <Ic size={17}>
    <circle cx="11" cy="11" r="6" />
    <path d="M20 20l-4.5-4.5" />
  </Ic>
)
const IcPin = () => (
  <Ic size={15}>
    <path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z" />
    <circle cx="12" cy="10" r="2.3" />
  </Ic>
)
const IcDown = () => (
  <Ic size={14}>
    <path d="M7 10l5 5 5-5" />
  </Ic>
)
/** The board's sun (models_qb3.py SUN): a disc and eight rays. */
const IcSun = () => (
  <Ic size={20}>
    <circle cx="12" cy="12" r="4.2" />
    {Array.from({ length: 8 }, (_, i) => {
      const a = (i * Math.PI) / 4
      const p = (r: number) => `${(12 + r * Math.cos(a)).toFixed(1)} ${(12 + r * Math.sin(a)).toFixed(1)}`
      return <path key={i} d={`M${p(7)}L${p(9.6)}`} />
    })}
  </Ic>
)

/** «٧٩٠ كم» in the language's digits and unit. */
const kmText = (km: number, lang: Lang) => unitText(km, 'kilometer', lang, 'short', { maximumFractionDigits: 0, useGrouping: true })

/** «الجمعة ٢٨ مايو ٢٠٢٧» and «١٢:١٨ م», to the nearest minute, in a time zone. */
function momentText(at: number, lang: Lang, tz: string) {
  const d = new Date(toMinute(at))
  return { date: gregorianText(d, lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }, tz), time: timeOf(d, lang, tz) }
}

/** What this page shows and does, for another drawing of it («حبر», theme/qibla/QiblaInk.tsx): the approved dial itself in its
 *  state now, the sensor's state, the words this page picks for it, the Sun's moments and the place's sheet. The sensor, its
 *  permission, the calibration and the light tap stay here. */
export type QiblaPage = {
  /** The place's name; null before one is chosen. */
  place: string | null
  /** Read from the phone's own location. */
  auto: boolean
  /** Within reach of the Kaaba, where the direction alone is not enough (daily/near-kaaba.ts). */
  near: boolean
  openPlace: () => void
  setPlace: (p: Parameters<ReturnType<typeof usePlace>[1]>[0]) => void
  /** The dial (faint without a place, as its parent draws it). */
  dial: ReactNode
  /** The dial's state, for a face of its own (theme/qibla/DialInk.tsx); null where the October dial is the one asked for. */
  face: { bearing: number | null; heading: number; live: boolean; aligned: boolean } | null
  sensor: Sensor
  start: () => void
  aligned: boolean
  advice: string | null
  /** What a screen reader hears: the advice held for a second. */
  heard: string | null
  headingNow: string
  weak: boolean
  noSensor: string
  distance: string | null
  declination: string
  moments: { at: number; date: string; time: string; unseen: boolean }[]
  /** «ذكّرني قبلها»: in the phone's app alone. */
  remind: boolean
  replan: (on: boolean) => Promise<string>
  /** The page as it stands here, for its sheet: the same one, whichever drawing is up. */
  page: ReactElement
}

export default function QiblaPremium() {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const P = QIBLA_PREMIUM_TEXT[lang]
  const rtl = langMeta(lang).dir === 'rtl'
  const light = lightOf(useDaySky().state)
  const [place, setPlace] = usePlace()
  const placeName = usePlaceName(place)
  const [sheet, setSheet] = useState(false)
  const { heading, accuracy, sensor, start } = useQiblaSensor(place)

  const bearing = place ? qiblaBearing(place) : null
  const deg = bearing == null ? '' : num(Math.round(bearing), lang)
  const turn = heading != null && bearing != null ? turnBy(heading, bearing) : null
  // past 20° «أدِر جوالك لليمين» (addendum 02:05 §9), under it «قليلًا» as before
  const advice = turn == null ? null : Math.abs(turn) < 5 ? s.facing : Math.abs(turn) > 20 ? (turn > 0 ? P.turnRightFar : P.turnLeftFar) : turn > 0 ? s.turnRight : s.turnLeft
  const aligned = sensor === 'on' && turn != null && Math.abs(turn) < 5
  // What a screen reader hears: the advice once it has held for a second (as Qibla.tsx).
  const [heard, setHeard] = useState<string | null>(null)
  useEffect(() => {
    const id = setTimeout(() => setHeard(sensor === 'on' ? advice : null), 1000)
    return () => clearTimeout(id)
  }, [advice, sensor])
  // One tap on entering the qibla; armed again only after more than 8° away (as Qibla.tsx).
  const armed = useRef(true)
  useEffect(() => {
    if (sensor !== 'on' || turn == null) return
    if (Math.abs(turn) < 5 && armed.current) {
      armed.current = false
      tapLight()
    } else if (Math.abs(turn) > 8) armed.current = true
  }, [sensor, turn])

  // The two facts: the distance (none under 2 km) and the declination at the place, now.
  const km = place ? kaabaKm(place) : null
  const dec = place ? declinationTile(declination(place)) : null
  const decText = !dec ? '' : dec.side === null ? P.decZero : fill(dec.side === 'east' ? P.decEast : P.decWest, { d: num(dec.d, lang) })

  // The Sun over the Kaaba: the next two moments, from the time the screen opened.
  const [now] = useState(() => Date.now())
  const moments = useMemo(() => sunOverKaaba(now, 2), [now])
  const tz = place ? phoneZone() : MAKKAH_TZ

  // The page: its way in, a press's light tap, and its framed texts centred by their ink (as PremiumPage.tsx).
  const root = useRef<HTMLDivElement>(null)
  const top = useRef<HTMLDivElement>(null)
  const [from] = useState(() => slideFrom(takeWay(), rtl))
  useWholeWords(root)
  useEffect(() => {
    const el = root.current
    if (!el) return
    let alive = true
    let stop: (() => void) | undefined
    void import('../../ink-nudge').then((m) => {
      if (alive) stop = m.watchNudge(el, { ...PE_FRAMES, ...QP_FRAMES })
    })
    return () => {
      alive = false
      stop?.()
    }
  }, [])

  const page = (
    <div
      ref={root}
      className={`dt-screen pe pe-enter qp${aligned ? ' is-ok' : ''}${place ? '' : ' is-noplace'}`}
      data-light={light}
      data-testid="qp-page"
      style={{ '--pe-in': `${from}px` } as CSSProperties}
      onClick={(e) => pressTap(e.target)}
    >
      <ClockOverTop top={top} page={light === 'night' ? 'night' : 'paper'} />
      <div className="qp-top" ref={top}>
        <div className="qp-bg" style={{ '--qp-night': `url(${night})` } as CSSProperties} aria-hidden="true" data-testid="qp-sky" data-light={light}>
          <TimeLayer part="head" light={light} rtl={rtl} />
        </div>
        <header className="qp-hd" data-testid="qp-head">
          <button
            type="button"
            className="qp-back"
            onClick={() => {
              markBack()
              goBack()
            }}
            aria-label={s.back}
            data-testid="qp-back"
          >
            <IconChevronBack size={20} />
          </button>
          <h1 className="qp-title">{s.qiblaTitle}</h1>
          <span className="qp-hsp" aria-hidden="true" />
        </header>
        {place && (
          <button type="button" className="qp-placebtn" onClick={() => setSheet(true)} aria-label={fill(s.changePlace, { place: placeName ?? s.placeTitle })} data-testid="qp-change">
            <span className="qp-pill" data-testid="qp-placerow">
              <IcPin />
              <b>{placeName ?? s.placeTitle}</b>
              {place.source === 'gps' && <i>· {s.auto}</i>}
              <IcDown />
            </span>
          </button>
        )}
        <main id="main" className="qp-main">
          <OfflineLine className="pe-offbar" testId="pe-offbar" />
          {place && bearing != null ? (
            <>
              <div className="qp-dial" data-testid="qp-compass-card">
                {OCTOBER ? <Compass bearing={bearing} heading={heading ?? 0} aligned={aligned} /> : <QiblaDial bearing={bearing} heading={heading ?? 0} live={sensor === 'on' && heading != null} aligned={aligned} />}
              </div>
              <div className="qp-words">
              {nearKaaba(place) && (
                <p className="qp-near" data-testid="qibla-near">
                  {nearKaabaText(lang)}
                </p>
              )}
              {sensor === 'on' && advice ? (
                <>
                  <p className={`qp-adv${aligned ? ' is-ok' : ''}`} aria-hidden="true" data-testid="qp-advice">
                    {advice}
                  </p>
                  <p className="sr-only" aria-live="polite" data-testid="qibla-live">
                    {heard}
                  </p>
                  <p className="qp-hnow">{fill(s.headingNow, { d: num(Math.round(heading ?? 0) % 360, lang) })}</p>
                  {weakCalibration(accuracy) ? (
                    <p className="qp-chip qp-cal" role="status" data-testid="qp-calibrate">
                      <span>{s.calibrate}</span>
                    </p>
                  ) : (
                    <p className="qp-chip" data-testid="qp-flat">
                      <IcFlat />
                      <span>{s.holdFlat}</span>
                    </p>
                  )}
                </>
              ) : (
                <>
                  <p className="qp-adv" data-testid="qp-advice">
                    {fill(s.noSensor, { d: deg })}
                  </p>
                  {sensor === 'denied' && (
                    <p className="qp-hnow" data-testid="qp-denied">
                      {s.compassDenied}
                    </p>
                  )}
                  {(sensor === 'idle' || sensor === 'denied') && (
                    <button type="button" className="qp-go" onClick={start} data-testid="qp-start">
                      {s.startCompass}
                    </button>
                  )}
                </>
              )}
              </div>
            </>
          ) : (
            <NoPlace lang={lang} onSearch={() => setSheet(true)} onPick={setPlace} />
          )}
        </main>
      </div>

      <section className="qp-sheet" data-testid="qp-sheet" aria-label={P.sunTitle}>
        <TimeLayer part="paper" light={light} rtl={rtl} />
        {light === 'night' && <TimeLayer part="stars" whole={QP_WHOLE} />}
        <i className="qp-grab" aria-hidden="true" />
        {place && (
          <div className="qp-facts" data-testid="qp-tiles">
            {km != null && (
              <>
                <div data-testid="qp-distance">
                  <b>{kmText(km, lang)}</b>
                  <i>{P.distanceSub}</i>
                </div>
                <span className="qp-vr" aria-hidden="true" />
              </>
            )}
            <div data-testid="qp-declination">
              <b>{decText}</b>
              <i>{P.decSub}</i>
            </div>
          </div>
        )}
        <SunRow lang={lang} moments={moments} tz={tz} place={place} />
        {place && (
          <div className="qp-srow" data-testid="qp-accuracy">
            <span className="qp-med is-light" aria-hidden="true">
              <IcMagnet />
            </span>
            <div className="qp-stx">
              <h2>{s.accuracyTitle}</h2>
              <p>{s.accuracy}</p>
            </div>
          </div>
        )}
        <Privacy>{s.privacyQibla}</Privacy>
      </section>
      <PlaceSheet
        open={sheet}
        onClose={() => setSheet(false)}
        onPick={(p) => {
          setPlace(p)
          setSheet(false)
          // the alerts follow the place (a moment the reader will not see is not planned)
          if (loadQiblaRemind().on) void replan(lang, false)
        }}
      />
    </div>
  )
  // «حبر»: the same page in its own drawing (in-style.tsx)
  const draw = import.meta.env.VITE_THEME_INK === 'on' ? useContext(InkDraw).qibla : undefined
  if (import.meta.env.VITE_THEME_INK === 'on' && draw)
    return draw({
      place: place && (placeName ?? s.placeTitle),
      auto: place?.source === 'gps',
      near: !!place && nearKaaba(place),
      openPlace: () => setSheet(true),
      setPlace,
      dial: OCTOBER ? <Compass bearing={bearing ?? 0} heading={heading ?? 0} aligned={aligned} /> : <QiblaDial bearing={bearing} heading={heading ?? 0} live={sensor === 'on' && heading != null} aligned={aligned} />,
      face: OCTOBER ? null : { bearing, heading: heading ?? 0, live: sensor === 'on' && heading != null, aligned },
      sensor,
      start: () => void start(),
      aligned,
      advice,
      heard,
      headingNow: fill(s.headingNow, { d: num(Math.round(heading ?? 0) % 360, lang) }),
      weak: weakCalibration(accuracy),
      noSensor: fill(s.noSensor, { d: deg }),
      distance: km == null ? null : kmText(km, lang),
      declination: decText,
      moments: moments.map((m) => ({ at: m.at, ...momentText(m.at, lang, tz), unseen: !!place && !sunSeen(place, m.at) })),
      remind: remindersHere(),
      replan: (on) => replan(lang, on),
      page,
    })
  return page
}

/** «حدّد مكانك لنحسب القبلة»: the dial faint behind a glass card, the location on this tap, or the place sheet's search. */
function NoPlace({ lang, onSearch, onPick }: { lang: Lang; onSearch: () => void; onPick: (p: Parameters<ReturnType<typeof usePlace>[1]>[0]) => void }) {
  const s = TODAY[lang]
  const P = QIBLA_PREMIUM_TEXT[lang]
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const useMine = async () => {
    setBusy(true)
    setMsg(s.locating)
    try {
      const p = await locate()
      setMsg(null)
      onPick(p)
    } catch (e) {
      setMsg((e as Error).message === 'denied' ? s.denied : s.unavailable)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="qp-dial is-ghost">
      <div className="qp-ghost" aria-hidden="true" inert>
        {OCTOBER ? <Compass bearing={0} heading={0} aligned={false} /> : <QiblaDial bearing={null} heading={0} live={false} aligned={false} />}
      </div>
      <section className="qp-cta" aria-labelledby="qp-np-h" data-testid="qp-noplace">
        <h2 className="qp-ctt" id="qp-np-h">
          {P.noPlaceTitle}
        </h2>
        <p className="qp-cts">{P.noPlaceSub}</p>
        <button type="button" className="qp-gbtn" onClick={() => void useMine()} disabled={busy} data-testid="qp-use-location">
          <IcPin />
          <span>{s.useMyLocation}</span>
        </button>
        <button type="button" className="qp-ghb" onClick={onSearch} data-testid="qp-search-city">
          <IcSearch />
          <span>{s.searchCity}</span>
        </button>
        {msg && (
          <p className="qp-npmsg" role="status">
            {msg}
          </p>
        )}
      </section>
    </div>
  )
}

/** «الشمس فوق الكعبة»: its medal, the next moment and «ذكّرني قبلها» on one row, the words and the moment after under it. */
function SunRow({ lang, moments, tz, place }: { lang: Lang; moments: ReturnType<typeof sunOverKaaba>; tz: string; place: { lat: number; lng: number } | null }) {
  const P = QIBLA_PREMIUM_TEXT[lang]
  const r = useQiblaRemind()
  const [denied, setDenied] = useState(false)
  const toggle = () => {
    const on = !r.on
    saveQiblaRemind({ on })
    void replan(lang, on).then((x) => setDenied(on && x === 'denied'))
  }
  const when = (i: number) => {
    const t = momentText(moments[i].at, lang, tz)
    return `${t.date}${countSepOf(lang)}${t.time}${place ? '' : ` ${P.makkahTime}`}`
  }
  const unseen = (i: number) =>
    !!place && !sunSeen(place, moments[i].at) ? (
      <span className="qp-unseen" data-testid={`qp-unseen-${i}`}>
        {P.sunUnseen}
      </span>
    ) : null
  return (
    <div className="qp-sun" data-testid="qp-sun">
      <div className="qp-srow">
        <span className="qp-med" aria-hidden="true">
          <IcSun />
        </span>
        <div className="qp-stx">
          <h2 id="qp-sun-h">{P.sunTitle}</h2>
          <p data-testid="qp-moment-0" data-at={moments[0].at}>
            <span className="qp-mo-k">{P.sunNext}:</span> {when(0)}
          </p>
          {unseen(0)}
        </div>
        {remindersHere() && (
          <span className="qp-rem" data-testid="qp-remind">
            <button type="button" role="switch" className="qp-sw" aria-checked={r.on} aria-label={`${P.remind}: ${P.remindSub}`} onClick={toggle} data-testid="qp-remind-switch">
              <span className="qp-sw-track" aria-hidden="true">
                <span className="qp-sw-knob" />
              </span>
            </button>
          </span>
        )}
      </div>
      <p className="qp-sunx">
        {P.sunBody}{' '}
        <span data-testid="qp-moment-1" data-at={moments[1].at}>
          <span className="qp-mo-k">{P.sunThen}:</span> {when(1)}
        </span>
      </p>
      {unseen(1)}
      {denied && (
        <p className="qp-note" role="status">
          {TODAY[lang].bellDeniedApp}
        </p>
      )}
    </div>
  )
}
