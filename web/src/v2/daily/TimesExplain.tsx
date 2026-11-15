// «كيف تُحسب المواقيت» and the question after a journey on the prayer times page (add-on 0072-add174 §2, idea #3 of
// research-1.3). The explainer reads the method in use from the calculation's own parameters (daily/method-explain.ts):
// its name, the Fajr and Isha angles (or Isha's minutes), Maghrib, the Asr of the chosen school, the minutes the method
// adds; then why a mosque's timetable may differ, leading to the existing line and its button to each prayer's minutes
// (TODAY.adjustHint, add-on 0072-add69 §3). The question «يبدو أنك في مدينة أخرى، أحدّث المواقيت؟» shows only while a
// located reading of another city waits (daily/location.ts pendingPlace); the times never change without its «نعم».
// On the prayer times page only: the first screen of «يومك» does not change (CLAUDE.md §8).
import { useEffect, useMemo, useState } from 'react'
import { acceptPendingPlace, declinePendingPlace, pendingPlace, PENDING_EVENT, PLACE_EVENT, type Place } from '../../daily/location'
import { methodFacts } from '../../daily/method-explain'
import type { AsrSchool, LatLng, Method } from '../../daily/prayer'
import { useI18n } from '../../i18n'
import { fill, num } from './format'
import { usePlaceName } from './place'
import { TIMES_EXPLAIN } from './strings-times-explain'
import { TODAY } from './strings-today'

/** The explainer's body, inside its sheet. `onAdjust` opens each prayer's own minutes. */
export function TimesExplainBody({ method, asr, at, onAdjust }: { method: Method; asr: AsrSchool; at: LatLng | null; onAdjust: () => void }) {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const x = TIMES_EXPLAIN[lang]
  const lat = at?.lat
  const lng = at?.lng
  const f = useMemo(() => methodFacts(method, asr, lat !== undefined && lng !== undefined ? { lat, lng } : undefined), [method, asr, lat, lng])
  const deg = (d: number) => `${num(d, lang, 1)}°`
  const facts: [string, string][] = [
    ['fajr', fill(x.fajr, { a: deg(f.fajrAngle) })],
    ['asr', f.asrShadow === 2 ? x.asrTwo : x.asrOne],
    ['maghrib', f.maghrib.kind === 'angle' ? fill(x.maghribAngle, { a: deg(f.maghrib.deg) }) : x.maghribSunset],
    ['isha', f.isha.kind === 'angle' ? fill(x.ishaAngle, { a: deg(f.isha.deg) }) : fill(x.ishaInterval, { n: num(f.isha.min, lang) })],
  ]
  const [addsBefore, addsAfter = ''] = x.adds.split('{list}')
  return (
    <div className="dt-explain" data-testid="times-explain" data-method={f.method}>
      <p className="dt-body">{x.intro}</p>
      <p className="dt-row-title" data-fact="method">
        {fill(x.method, { m: s.methods[method] })}
      </p>
      <ul className="dt-explain-facts">
        {facts.map(([k, text]) => (
          <li key={k} data-fact={k}>
            {text}
          </li>
        ))}
      </ul>
      {f.adds.length > 0 && (
        <p className="dt-row-sub" data-fact="adds">
          {addsBefore}
          {f.adds.map(([k, n], i) => (
            <span key={k}>
              {i > 0 && x.listSep}
              {s.prayers[k]} <bdi dir="ltr">{`${n > 0 ? '+' : '−'}${num(Math.abs(n), lang)}`}</bdi>
            </span>
          ))}
          {addsAfter}
        </p>
      )}
      {f.ramadanIsha && (
        <p className="dt-row-sub" data-fact="ramadan">
          {s.ramadanIsha}
        </p>
      )}
      {f.seasonal && (
        <p className="dt-row-sub" data-fact="seasonal">
          {x.seasonal}
        </p>
      )}
      {f.highLatitude && (
        <p className="dt-row-sub" data-fact="highLat">
          {x.highLat}
        </p>
      )}
      <h3 className="dt-explain-why">{x.whyTitle}</h3>
      <p className="dt-body">{x.whyBody}</p>
      {/* The existing line of add-on 0072-add69 §3, and its button to each prayer's own minutes. */}
      <p className="dt-body" data-fact="adjust">
        {s.adjustHint}
      </p>
      <button type="button" className="dt-chip dt-adjust-go" onClick={onAdjust}>
        {s.adjustOpen}
      </button>
    </div>
  )
}

/** The pending place of another city, kept in step with the refresh and with the person's own choice of a place. */
export function usePendingPlace(): Place | null {
  const [p, setP] = useState<Place | null>(() => pendingPlace())
  useEffect(() => {
    const h = () => setP(pendingPlace())
    window.addEventListener(PENDING_EVENT, h)
    window.addEventListener(PLACE_EVENT, h)
    return () => {
      window.removeEventListener(PENDING_EVENT, h)
      window.removeEventListener(PLACE_EVENT, h)
    }
  }, [])
  return p
}

/** «يبدو أنك في مدينة أخرى، أحدّث المواقيت؟», with the new city's name when the list has one near it. «نعم» saves the
 *  waiting place (the alerts and the widgets follow it through PLACE_EVENT); «ليس الآن» keeps the times as they are. */
export function CityPrompt() {
  const { lang } = useI18n()
  const x = TIMES_EXPLAIN[lang]
  const pending = usePendingPlace()
  const name = usePlaceName(pending)
  if (!pending) return null
  const accept = () => {
    acceptPendingPlace()
    window.dispatchEvent(new Event(PLACE_EVENT))
  }
  const decline = () => {
    declinePendingPlace()
    window.dispatchEvent(new Event(PENDING_EVENT))
  }
  return (
    <section className="dt-card dt-pad dt-city-ask" aria-live="polite" data-testid="city-ask">
      <p className="dt-lead">{x.cityAsk}</p>
      {name && <p className="dt-row-sub">{name}</p>}
      <div className="dt-city-ask-actions">
        <button type="button" className="dt-btn dt-btn-primary" onClick={accept} data-testid="city-ask-yes">
          {x.cityYes}
        </button>
        <button type="button" className="dt-textbtn" onClick={decline} data-testid="city-ask-no">
          {x.cityNo}
        </button>
      </div>
    </section>
  )
}
