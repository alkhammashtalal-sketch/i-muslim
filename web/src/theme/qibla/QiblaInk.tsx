// «القبلة» in «حبر» (the approved board all-pages-1224/screens/qibla.png over design-system/final-qibla-day and -night), read only in
// a build with VITE_THEME_INK=on and VITE_POLISH_QIBLA=on, and only when the reader's style is «حبر». The sensor, its
// permission, the calibration, the light tap on facing and every number are the page's own (QiblaPremium.tsx keeps them and hands
// its state here, v2/in-style.tsx InkDraw).
//   1 the place, «الرياض · تلقائي ⌄», which opens the places' sheet;
//   2 the dial, the board's own (DialInk.tsx); under it one line that says what to do («أدِر جوالك لليمين» … «أنت مستقبل القبلة»), where the phone points now, and
//     «ضع الجوال مسطحًا» or, where the phone says its compass is weak, how to set it right; before the compass runs, the degrees
//     from north and «شغّل البوصلة»; refused or none, the degrees alone;
//   3 the distance, the compass's difference, and «الشمس فوق الكعبة» with its next moment: its words, the moment after and «ذكّرني
//     قبلها» open under its row; «لدقة أكثر» the same; the privacy line;
//   4 no place yet: the dial faint, «حدّد مكانك لنحسب القبلة», «استخدم موقعي» and «ابحث عن مدينة», and the Sun in Makkah's time.
import { useState, type ReactElement, type ReactNode } from 'react'
import { locate } from '../../daily/location'
import { useI18n } from '../../i18n'
import { countSepOf } from '../../i18n/digits'
import { fill } from '../../v2/daily/format'
import { TODAY } from '../../v2/daily/strings-today'
import { InkDraw } from '../../v2/in-style'
// the page itself, handed here by Qibla.tsx: it comes with this file, and its sheet's styles before these
import '../../v2/polish/qibla/QiblaPremium'
import type { QiblaPage } from '../../v2/polish/qibla/QiblaPremium'
import { saveQiblaRemind, useQiblaRemind } from '../../v2/polish/qibla/qibla-remind-prefs'
import { QIBLA_PREMIUM_TEXT } from '../../v2/polish/qibla/strings-qibla-premium'
import { InkButton, InkChevron, InkPage, InkPrivacy, InkSwitch } from '../kit'
import { nearKaabaText } from '../../daily/near-kaaba'
import DialInk from './DialInk'
import './qibla-ink.css'

const DRAW = { qibla: (p: QiblaPage) => <Drawn p={p} /> }

/** The ornate page within, given this drawing. */
export default function QiblaInk({ children }: { children: ReactNode }) {
  return <InkDraw.Provider value={DRAW}>{children}</InkDraw.Provider>
}

/** The places' sheet: the last piece of the page as it stands. */
const sheetOf = (page: ReactElement): ReactNode => (page.props as { children: ReactNode[] }).children.at(-1)

const Down = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M7 10l5 5 5-5" />
  </svg>
)
const Flat = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M3 15l9 4 9-4-9-4z" />
    <path d="M12 11V4M9.5 6.5L12 4l2.5 2.5" />
  </svg>
)

function Drawn({ p }: { p: QiblaPage }) {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const P = QIBLA_PREMIUM_TEXT[lang]
  return (
    <InkPage title={s.qiblaTitle} testId="qibla-ink" className="qb">
      {p.place && (
        <button type="button" className="qb-city ik-tap" onClick={p.openPlace} aria-label={fill(s.changePlace, { place: p.place })} data-testid="qb-place">
          <b>{p.place}</b>
          {p.auto && <span>· {s.auto}</span>}
          <Down />
        </button>
      )}
      <div className={`qb-dial${p.place ? '' : ' is-faint'}`} aria-hidden={p.place ? undefined : true} inert={!p.place}>
        {p.face ? <DialInk {...p.face} /> : p.dial}
      </div>
      {p.near && (
        <p className="qb-near" data-testid="qibla-near">
          {nearKaabaText(lang)}
        </p>
      )}
      {p.place ? <Words p={p} /> : <NoPlace p={p} />}
      <section className="ik-list qb-list">
        {p.place && (
          <>
            {p.distance != null && <Fact name={P.distanceSub} value={p.distance} testId="qb-distance" />}
            <Fact name={P.decSub} value={p.declination} testId="qb-declination" />
          </>
        )}
        <Sun p={p} />
        {p.place && (
          <Opens title={s.accuracyTitle} testId="qb-accuracy">
            <p>{s.accuracy}</p>
          </Opens>
        )}
      </section>
      <InkPrivacy>{s.privacyQibla}</InkPrivacy>
      {sheetOf(p.page)}
    </InkPage>
  )
}

/** A line in the display face with its degree sign small and raised, for a large one stands beside the Arabic digits as a «٥». */
const Degrees = ({ children }: { children: string }) => (
  <>
    {children.split(/(°)/).map((x, i) =>
      x === '°' ? (
        <span key={i} className="qb-deg">
          °
        </span>
      ) : (
        x
      ),
    )}
  </>
)

/** Under the dial: what to do now, and what the phone reads. */
function Words({ p }: { p: QiblaPage }) {
  const { lang } = useI18n()
  const s = TODAY[lang]
  if (p.sensor === 'on' && p.advice)
    return (
      <div className="qb-say">
        <p className={`qb-adv${p.aligned ? ' is-ok' : ''}`} aria-hidden="true" data-testid="qb-advice">
          <Degrees>{p.advice}</Degrees>
        </p>
        <p className="sr-only" aria-live="polite" data-testid="qibla-live">
          {p.heard}
        </p>
        <p className="qb-now">{p.headingNow}</p>
        {p.weak ? (
          <p className="qb-weak" role="status" data-testid="qb-calibrate">
            {s.calibrate}
          </p>
        ) : (
          <p className="qb-now qb-flat" data-testid="qb-flat">
            <Flat />
            <span>{s.holdFlat}</span>
          </p>
        )}
      </div>
    )
  return (
    <div className="qb-say">
      <p className="qb-adv" data-testid="qb-advice">
        <Degrees>{p.noSensor}</Degrees>
      </p>
      {p.sensor === 'denied' && (
        <p className="qb-now" data-testid="qb-denied">
          {s.compassDenied}
        </p>
      )}
      {(p.sensor === 'idle' || p.sensor === 'denied') && (
        <InkButton className="qb-start" onClick={p.start} testId="qb-start">
          {s.startCompass}
        </InkButton>
      )}
    </div>
  )
}

/** «حدّد مكانك لنحسب القبلة»: the location on this tap, or the sheet's search; as the ornate page's. */
function NoPlace({ p }: { p: QiblaPage }) {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const P = QIBLA_PREMIUM_TEXT[lang]
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const fromHere = async () => {
    setBusy(true)
    setMsg(s.locating)
    try {
      const at = await locate()
      setMsg(null)
      p.setPlace(at)
    } catch (e) {
      setMsg((e as Error).message === 'denied' ? s.denied : s.unavailable)
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="qb-say" aria-labelledby="qb-np" data-testid="qb-noplace">
      <h2 className="qb-adv" id="qb-np">
        {P.noPlaceTitle}
      </h2>
      <p className="qb-now">{P.noPlaceSub}</p>
      <div className="qb-acts">
        <InkButton onClick={() => void fromHere()} disabled={busy} testId="qb-use-location">
          {s.useMyLocation}
        </InkButton>
        <InkButton kind="line" onClick={p.openPlace} testId="qb-search-city">
          {s.searchCity}
        </InkButton>
      </div>
      {msg && (
        <p className="qb-now" role="status">
          {msg}
        </p>
      )}
    </section>
  )
}

const Fact = ({ name, value, testId }: { name: string; value: string; testId: string }) => (
  <div className="qb-row" data-testid={testId}>
    <span className="qb-k">{name}</span>
    <b className="qb-v">{value}</b>
  </div>
)

/** A row that opens its words under it. */
const Opens = ({ title, value, children, testId }: { title: string; value?: ReactNode; children: ReactNode; testId: string }) => (
  <details className="qb-more" data-testid={testId}>
    <summary className="qb-row ik-tap">
      <span className="qb-k">{title}</span>
      {value && <b className="qb-v">{value}</b>}
      <InkChevron size={15} />
    </summary>
    <div className="qb-in">{children}</div>
  </details>
)

/** «الشمس فوق الكعبة»: the next moment on the row; under it its words, the moment after, and the reminder in the phone's app. */
function Sun({ p }: { p: QiblaPage }) {
  const { lang } = useI18n()
  const P = QIBLA_PREMIUM_TEXT[lang]
  const r = useQiblaRemind()
  const [denied, setDenied] = useState(false)
  const toggle = (on: boolean) => {
    saveQiblaRemind({ on })
    void p.replan(on).then((x) => setDenied(on && x === 'denied'))
  }
  const when = (i: number) => `${p.moments[i].date}${countSepOf(lang)}${p.moments[i].time}${p.place ? '' : ` ${P.makkahTime}`}`
  return (
    <Opens
      title={P.sunTitle}
      testId="qb-sun"
      value={
        <>
          <span className="sr-only">{P.sunNext}: </span>
          <span data-testid="qb-moment-0" data-at={p.moments[0].at}>
            {when(0)}
          </span>
        </>
      }
    >
      {p.moments[0].unseen && <p data-testid="qb-unseen-0">{P.sunUnseen}</p>}
      <p>{P.sunBody}</p>
      <p>
        {P.sunThen}:{' '}
        <b data-testid="qb-moment-1" data-at={p.moments[1].at}>
          {when(1)}
        </b>
      </p>
      {p.moments[1].unseen && <p data-testid="qb-unseen-1">{P.sunUnseen}</p>}
      {p.remind && (
        <div className="qb-remind">
          <span className="ik-row-text">
            <span className="ik-row-t" id="qb-remind">
              {P.remind}
            </span>
            <span className="ik-row-s">{P.remindSub}</span>
          </span>
          <InkSwitch on={r.on} onChange={toggle} label={`${P.remind}: ${P.remindSub}`} testId="qb-remind-switch" />
        </div>
      )}
      {denied && <p role="status">{TODAY[lang].bellDeniedApp}</p>}
    </Opens>
  )
}
