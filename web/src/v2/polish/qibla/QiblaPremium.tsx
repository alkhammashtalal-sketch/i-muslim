// «القبلة» in the premium design (relay/w1/topics/qibla-premium.md B20; its addendum 15 Dec 01:10 replaces the first
// look wherever they differ: the board qibla-board-v2.jpg and final-v2-*.png), read only in a build with
// VITE_POLISH_QIBLA=on (v2/daily/Qibla.tsx loads it lazily behind the switch; off, the screen is as it was).
// What does not change: the compass Talal approved on 13 October, the very component (Qibla.tsx Compass: DialArt,
// KaabaArt drawn by the app, the glow on facing) and its light tap on entering the qibla, armed again past 8°; every rule
// of daily/qibla.ts (adhan's Qibla, the WMM2025 declination, the smoothing; use-qibla-sensor.ts is the screen's own
// start); every text of the screen and the place sheet with GeoNames. Nothing of the screen goes.
// The look: the painted header (PremiumPage), the place row on the paper («الرياض · تلقائي», «غيّر المكان»), the compass
// in the frame (nine.png) over Gemini's watercolour sunset (art/qibla_sky.jpg, cover at centre 30%, rounded 14 with a gold
// line), a gold drop-shadow on the disc when facing; the advice in Amiri 23, gold with its dot when facing; the reading
// and «ضع الجوال مسطحًا» (and the calibration line) in a small pill; «شغّل البوصلة» a wide lapis button while off.
// New, all on the phone (qibla-sun.ts): the distance to Makkah and the compass's declination; «بلا بوصلة: الشمس فوق
// الكعبة» with Gemini's stick in the sand (art/qibla_sun.jpg), the next two moments in the phone's time (Makkah's without
// a place), «لا تُرى الشمس عندك في هذا الوقت» under a moment the reader will not see, and «ذكّرني قبلها» (the app only:
// qibla-reminder.ts in the one budget of 64). Without a place: «حدّد مكانك لنحسب القبلة» with «استخدم موقعي» and
// «ابحث عن مدينة», and the Sun's card in Makkah's time.
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import type { Lang } from '../../../../../shared/api'
import { declination, qiblaBearing, turnBy, weakCalibration } from '../../../daily/qibla'
import { locate } from '../../../daily/location'
import { numberLocale, useI18n } from '../../../i18n'
import { tapLight } from '../../../native/haptics'
import { platform } from '../../../native/platform'
import { Compass } from '../../daily/Qibla'
import { fill, gregorianText, num, timeOf } from '../../daily/format'
import { IcPin } from '../../daily/icons'
import { PlaceSheet, usePlace, usePlaceName } from '../../daily/place'
import { Privacy } from '../../daily/Screen'
import { TODAY } from '../../daily/strings-today'
import { PremiumPage } from '../empty/PremiumPage'
import { loadQiblaRemind, saveQiblaRemind, useQiblaRemind } from './qibla-remind-prefs'
import { declinationTile, kaabaKm, MAKKAH_TZ, sunOverKaaba, sunSeen, toMinute } from './qibla-sun'
import { QIBLA_PREMIUM_TEXT } from './strings-qibla-premium'
import { useQiblaSensor } from './use-qibla-sensor'
import { QP_FRAMES, QP_WHOLE } from './frames'
import sky from './art/qibla_sky.jpg'
import sunArt from './art/qibla_sun.jpg'
import './qibla-premium.css'

/** The reminder lives in the phone app only (local notifications), as B17's and the goals'; the e2e shows the row on the
 *  web to measure it (it plans nothing there). */
const remindersHere = () => platform() !== 'web' || !!(globalThis as { __qiblaRemindersHere?: unknown }).__qiblaRemindersHere
/** Plan again on the phone after the switch changes. */
function replan(lang: string, ask: boolean): Promise<string> {
  if (platform() === 'web') return Promise.resolve('ok')
  return import('../../../native/device').then((d) => d.applyQiblaReminder(lang, ask)).catch(() => 'error')
}
/** The phone's own time zone. */
const phoneZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone

/* the board's small icons (models_qb.py), drawn in the line's colour */
const Ic = ({ size = 18, children }: { size?: number; children: React.ReactNode }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {children}
  </svg>
)
const IcRoute = () => (
  <Ic>
    <circle cx="6" cy="18" r="2" />
    <circle cx="18" cy="6" r="2" />
    <path d="M8 18h5a3 3 0 0 0 0-6h-2a3 3 0 0 1 0-6h5" />
  </Ic>
)
const IcMagnet = () => (
  <Ic>
    <path d="M6 4v7a6 6 0 0 0 12 0V4h-4v7a2 2 0 0 1-4 0V4z" />
    <path d="M6 8h4M14 8h4" />
  </Ic>
)
const IcFlat = () => (
  <Ic size={16}>
    <path d="M3 15l9 4 9-4-9-4z" />
    <path d="M12 11V4M9.5 6.5L12 4l2.5 2.5" />
  </Ic>
)
const IcBellS = () => (
  <Ic size={16}>
    <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" />
    <path d="M10 20.5a2 2 0 0 0 4 0" />
  </Ic>
)
const IcSearch = () => (
  <Ic size={17}>
    <circle cx="11" cy="11" r="6" />
    <path d="M20 20l-4.5-4.5" />
  </Ic>
)
const IcPinBig = () => (
  <Ic size={26}>
    <path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z" />
    <circle cx="12" cy="10" r="2.3" />
  </Ic>
)
const IcPinLine = () => (
  <Ic size={17}>
    <path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z" />
    <circle cx="12" cy="10" r="2.3" />
  </Ic>
)

/** «٧٩٠ كم» in the language's digits and unit. */
const kmText = (km: number, lang: Lang) => new Intl.NumberFormat(numberLocale(lang), { style: 'unit', unit: 'kilometer', unitDisplay: 'short', maximumFractionDigits: 0, useGrouping: true }).format(km)

/** «الجمعة ٢٨ مايو ٢٠٢٧» and «١٢:١٨ م», to the nearest minute, in a time zone. */
function momentText(at: number, lang: Lang, tz: string) {
  const d = new Date(toMinute(at))
  return { date: gregorianText(d, lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }, tz), time: timeOf(d, lang, tz) }
}

export default function QiblaPremium() {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const P = QIBLA_PREMIUM_TEXT[lang]
  const [place, setPlace] = usePlace()
  const placeName = usePlaceName(place)
  const [sheet, setSheet] = useState(false)
  const { heading, accuracy, sensor, start } = useQiblaSensor(place)

  const bearing = place ? qiblaBearing(place) : null
  const deg = bearing == null ? '' : num(Math.round(bearing), lang)
  const turn = heading != null && bearing != null ? turnBy(heading, bearing) : null
  const advice = turn == null ? null : Math.abs(turn) < 5 ? s.facing : turn > 0 ? s.turnRight : s.turnLeft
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

  // The tiles: the distance (none under 2 km) and the declination at the place, now.
  const km = place ? kaabaKm(place) : null
  const dec = place ? declinationTile(declination(place)) : null
  const decText = !dec ? '' : dec.side === null ? P.decZero : fill(dec.side === 'east' ? P.decEast : P.decWest, { d: num(dec.d, lang) })

  // The Sun over the Kaaba: the next two moments, from the time the screen opened.
  const [now] = useState(() => Date.now())
  const moments = useMemo(() => sunOverKaaba(now, 2), [now])
  const tz = place ? phoneZone() : MAKKAH_TZ

  return (
    <PremiumPage title={s.qiblaTitle} testId="qp-page" className="qp" whole={QP_WHOLE} frames={QP_FRAMES}>
      {place && bearing != null ? (
        <>
          <div className="qp-placerow" data-testid="qp-placerow">
            <span className="qp-place">
              <IcPin />
              <b>{placeName ?? s.placeTitle}</b>
              {place.source === 'gps' && <span className="qp-muted"> · {s.auto}</span>}
            </span>
            <span className="qp-north" data-testid="qp-north">
              {fill(s.fromNorth, { d: deg })}
            </span>
            <button type="button" className="qp-change" onClick={() => setSheet(true)} aria-label={fill(s.changePlace, { place: placeName ?? s.placeTitle })} data-testid="qp-change">
              {P.changePlace}
            </button>
          </div>

          <section className={`pe-frame qp-card${aligned ? ' is-ok' : ''}`} data-testid="qp-compass-card">
            <div className="qp-sky" style={{ '--qp-sky': `url(${sky})` } as CSSProperties} data-testid="qp-sky">
              <Compass bearing={bearing} heading={heading ?? 0} aligned={aligned} />
            </div>
            {sensor === 'on' && advice ? (
              <>
                <p className={`qp-adv${aligned ? ' is-ok' : ''}`} aria-hidden="true" data-testid="qp-advice">
                  {aligned && <span className="qp-okdot" />}
                  <span>{advice}</span>
                </p>
                <p className="sr-only" aria-live="polite" data-testid="qibla-live">
                  {heard}
                </p>
                <p className="qp-hnow">{fill(s.headingNow, { d: num(Math.round(heading ?? 0) % 360, lang) })}</p>
                {weakCalibration(accuracy) && (
                  <p className="qp-hint qp-cal" role="status" data-testid="qp-calibrate">
                    {s.calibrate}
                  </p>
                )}
                <p className="qp-hint" data-testid="qp-flat">
                  <IcFlat />
                  <span>{s.holdFlat}</span>
                </p>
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
                  <button type="button" className="pe-cta qp-start" onClick={start} data-testid="qp-start">
                    {s.startCompass}
                  </button>
                )}
              </>
            )}
          </section>

          <div className="qp-tiles" data-testid="qp-tiles">
            {km != null && (
              <div className="qp-tile" data-testid="qp-distance">
                <span className="qp-ti" aria-hidden="true">
                  <IcRoute />
                </span>
                <b>{kmText(km, lang)}</b>
                <i>{P.distanceSub}</i>
              </div>
            )}
            <div className="qp-tile" data-testid="qp-declination">
              <span className="qp-ti" aria-hidden="true">
                <IcMagnet />
              </span>
              <b>{decText}</b>
              <i>{P.decSub}</i>
            </div>
          </div>
        </>
      ) : (
        <NoPlace lang={lang} onSearch={() => setSheet(true)} onPick={setPlace} />
      )}

      <SunCard lang={lang} moments={moments} tz={tz} place={place} />

      <section className="qp-acc" aria-labelledby="qp-acc-h" data-testid="qp-accuracy">
        <h2 className="qp-acc-t" id="qp-acc-h">
          {s.accuracyTitle}
        </h2>
        <div className="qp-acc-r">
          <span className="qp-aci" aria-hidden="true">
            <IcMagnet />
          </span>
          <p>{s.accuracy}</p>
        </div>
      </section>
      <Privacy>{s.privacyQibla}</Privacy>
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
    </PremiumPage>
  )
}

/** «حدّد مكانك لنحسب القبلة»: the location on this tap, or the place sheet's search. */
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
    <section className="pe-frame qp-noplace" aria-labelledby="qp-np-h" data-testid="qp-noplace">
      <span className="qp-npi" aria-hidden="true">
        <IcPinBig />
      </span>
      <h2 className="qp-npt" id="qp-np-h">
        {P.noPlaceTitle}
      </h2>
      <p className="qp-nps">{P.noPlaceSub}</p>
      <button type="button" className="pe-cta qp-npb" onClick={() => void useMine()} disabled={busy} data-testid="qp-use-location">
        <IcPinLine />
        <span>{s.useMyLocation}</span>
      </button>
      <button type="button" className="pe-cta2 qp-npb" onClick={onSearch} data-testid="qp-search-city">
        <IcSearch />
        <span>{s.searchCity}</span>
      </button>
      {msg && (
        <p className="qp-npmsg" role="status">
          {msg}
        </p>
      )}
    </section>
  )
}

/** «بلا بوصلة: الشمس فوق الكعبة»: the stick in the sand, the words, the next two moments and «ذكّرني قبلها». */
function SunCard({ lang, moments, tz, place }: { lang: Lang; moments: ReturnType<typeof sunOverKaaba>; tz: string; place: { lat: number; lng: number } | null }) {
  const P = QIBLA_PREMIUM_TEXT[lang]
  const r = useQiblaRemind()
  const [denied, setDenied] = useState(false)
  const toggle = () => {
    const on = !r.on
    saveQiblaRemind({ on })
    void replan(lang, on).then((x) => setDenied(on && x === 'denied'))
  }
  return (
    <section className="pe-frame qp-sun" aria-labelledby="qp-sun-h" data-testid="qp-sun">
      <img className="qp-sunimg" src={sunArt} alt="" aria-hidden="true" data-testid="qp-sunimg" />
      <p className="qp-kicker">{P.sunKicker}</p>
      <h2 className="qp-sunt" id="qp-sun-h">
        {P.sunTitle}
      </h2>
      <p className="qp-sunb">{P.sunBody}</p>
      <ol className="qp-moments">
        {moments.map((m, i) => {
          const t = momentText(m.at, lang, tz)
          const unseen = !!place && !sunSeen(place, m.at)
          return (
            <li key={m.at} className={i === 0 ? 'qp-mo is-next' : 'qp-mo'} data-testid={`qp-moment-${i}`} data-at={m.at}>
              <span className="qp-mo-k">{i === 0 ? P.sunNext : P.sunThen}</span>
              <span className="qp-mo-d">{t.date}</span>
              <span className="qp-mo-t">
                {t.time}
                {!place && <span className="qp-mo-z"> {P.makkahTime}</span>}
              </span>
              {unseen && (
                <span className="qp-mo-u" data-testid={`qp-unseen-${i}`}>
                  {P.sunUnseen}
                </span>
              )}
            </li>
          )
        })}
      </ol>
      {remindersHere() && (
        <div className="qp-rem" data-testid="qp-remind">
          <span className="qp-bell" aria-hidden="true">
            <IcBellS />
          </span>
          <span className="qp-rem-t">
            <b id="qp-rem-h">{P.remind}</b>
            <i>{P.remindSub}</i>
          </span>
          <button type="button" role="switch" className="qp-sw" aria-checked={r.on} aria-labelledby="qp-rem-h" onClick={toggle} data-testid="qp-remind-switch">
            <span className="qp-sw-knob" aria-hidden="true" />
          </button>
        </div>
      )}
      {denied && (
        <p className="qp-note" role="status">
          {TODAY[lang].bellDeniedApp}
        </p>
      )}
    </section>
  )
}
