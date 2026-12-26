// «المساجد» in the premium design, version 2 (relay/w1/topics/mosques-premium.md; its addendum 14 Dec 18:40 replaces the
// first wherever they differ), read only in a build with VITE_POLISH_MOSQUES=on (v2/daily/Mosques.tsx loads it lazily
// behind the switch; off, the screen is as it was). Nothing of the screen goes: «حولك · في حدود ٣ كم» and «غيّر المكان»,
// the same list (Apple Maps in the iOS app, /api/mosques elsewhere, the same ~1 km cell, the same 25 within 3 km),
// «اتجاهات» to Google first with the small «خرائط أبل» on Apple devices, «افتح خرائط أبل», the OpenStreetMap
// attribution, the privacy line, and the loading, busy, error and offline states. New, all on the phone:
//   - «مسجدي» and «جامع الجمعة» kept on the device (daily/saved-mosques.ts), shown even offline;
//   - the walk «نحو ٤ دقائق مشيًا» at 80 m a minute, and «طريقك إلى الصلاة»: leave = adhan − walk − margin;
//   - «نبّهني وقت الخروج», a local alert at the time to leave (leave-plan.ts, in the one plan of 64);
//   - «حولك»: a disc of 3 km (rings at 500 m, 1, 2 and 3 km on a square-root scale), the cardinal letters, «أمامك» with
//     the Qibla screen's compass (use-compass.ts), the Qibla in gold from the same adhan-js (daily/qibla.ts); no map;
//   - «فضل الذهاب إلى المسجد», HadeethEnc 5436 as its API gives it (virtue.ts), and «قبل الجمعة», the prayer lesson's own
//     step (jumua-ready.json) with its link.
import { AppLauncher } from '@capacitor/app-launcher'
import { useCallback, useContext, useEffect, useId, useMemo, useState, type MouseEvent, type ReactElement, type ReactNode } from 'react'
import { Sheet } from '../../../components/Sheet'
import { byDistance, cellOf, directions, distanceM, OSM_ATTRIBUTION, OSM_COPYRIGHT_URL, type Mosque } from '../../../daily/mosques'
import { dayTimes, ymdIn } from '../../../daily/prayer'
import { qiblaBearing } from '../../../daily/qibla'
import { FIVE_PRAYERS, keepMosque, LEAVE_MARGINS, loadMosquePrefs, MOSQUES_EVENT, saveMosquePrefs, type MosquePrefs, type SavedMosque } from '../../../daily/saved-mosques'
import { useI18n } from '../../../i18n'
import { addDays } from '../../../native/add-days'
import { openAppleDirections, openGoogleDirections } from '../../../native/maps'
import { appleMapsSearch, searchNativeMosques } from '../../../native/mosques'
import { isNative, platform } from '../../../native/platform'
import { EVENT } from '../../../quran/route'
import { api } from '../../../api/base'
import { ANSWER } from '../../answer/strings'
import { useDaySky } from '../../daily/day-clock'
import { distanceText, duration, fill, num, plural, timeOf } from '../../daily/format'
import { IcBell, IcDirections, IcMosque, IcPin, IcStar } from '../../daily/icons'
import { PlaceSheet, usePlace } from '../../daily/place'
import { useMinute } from '../../daily/Prayed'
import { openToday, Privacy } from '../../daily/Screen'
import { loadPrayerPrefs, prayerOptions } from '../../daily/store'
import { TODAY } from '../../daily/strings-today'
import { feel } from '../../daily/adhkar/focus/haptics'
import { lightOf } from '../../home/wcard/wcard-model'
import { InkDraw } from '../../in-style'
import { Divider, Medal, PremiumPage } from '../empty/PremiumPage'
import { PrayerIcon } from '../goals/parts'
import { bearingDeg, DISC_M, LEAVE_FAR_M, nextTrip, onDisc, RINGS, ringScale, sameMosque, screenDeg, walkMinutes, type Trip } from './mosques-model'
import { MOSQUES_PREMIUM_TEXT } from './strings-mosques-premium'
import { useCompass } from './use-compass'
import { MOSQUE_HADITH, VIRTUE_PATH, virtueTranslation } from './virtue'
import jumuaReady from './jumua-ready.json'
import hero from './art/ms_hero.jpg'
import heroNight from './art/ms_hero_night.jpg'
import { MP_FRAMES, MP_WHOLE } from './frames'
import { heldSwitch } from '../mawaqif/held-switch'
import { countsApart, countSepOf, dotZero } from '../../../i18n/digits'
import { adab } from '../../hadith/adab'
import '../mawaqif/mawaqif-premium.css'
import './mosques-premium.css'

/** The server's search radius (worker/src/mosques.ts RADIUS_M), the disc's edge. */
const RADIUS_M = DISC_M
const LESSON_HREF = '/today/lesson/prayer?prayer=jumua&step=3'
type Found = Mosque & { distance: number }
type State = { kind: 'idle' | 'loading' } | { kind: 'done'; list: Found[] } | { kind: 'busy' | 'error' }
type Answer = { kind: 'done'; mosques: Mosque[] } | { kind: 'busy' | 'error' }

const apple = () => /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent)
const cellPoint = (p: { lat: number; lng: number }) => ({ lat: Number(p.lat.toFixed(2)), lng: Number(p.lng.toFixed(2)) })
const asking = new Map<string, Promise<Answer>>()
/** One request per cell and language while it is on its way (as Mosques.tsx askOnce). */
function askOnce(url: string): Promise<Answer> {
  let p = asking.get(url)
  if (!p) {
    p = (async (): Promise<Answer> => {
      try {
        const r = await fetch(url)
        if (r.status === 503) return { kind: 'busy' }
        if (!r.ok) return { kind: 'error' }
        return { kind: 'done', mosques: ((await r.json()) as { mosques: Mosque[] }).mosques }
      } catch {
        return { kind: 'error' }
      }
    })().finally(() => asking.delete(url))
    asking.set(url, p)
  }
  return p
}

/** «مسجدي» and «جامع الجمعة» as the device keeps them, and their change: saved, then the alerts planned again (the app). */
function useMosquePrefs(lang: string): [MosquePrefs, (p: MosquePrefs) => void] {
  const [prefs, setPrefs] = useState<MosquePrefs>(() => loadMosquePrefs())
  useEffect(() => {
    const h = () => setPrefs(loadMosquePrefs())
    window.addEventListener(MOSQUES_EVENT, h)
    return () => window.removeEventListener(MOSQUES_EVENT, h)
  }, [])
  const save = useCallback(
    (p: MosquePrefs) => {
      saveMosquePrefs(p)
      setPrefs(p)
      if (isNative()) void import('../../../native/device').then((d) => d.rescheduleAlerts(lang)).catch(() => undefined)
    },
    [lang],
  )
  return [prefs, save]
}

const nameOf = (m: Pick<Mosque, 'name' | 'street'>, unnamed: string) => m.name ?? (m.street ? `${unnamed}${/^[0-9٠-٩۰-۹]/.test(m.street) ? '، ' : ' · '}${m.street}` : unnamed)

function Head({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h2 className="pe-h mp-h" id={id}>
      <Medal />
      <span>{children}</span>
    </h2>
  )
}

/** «اتجاهات» to Google Maps, and the small «خرائط أبل» on Apple devices (as Mosques.tsx). */
function Directions({ m, name, wide }: { m: Pick<Mosque, 'lat' | 'lng' | 'name'>; name: string; wide?: boolean }) {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const native = isNative()
  const appleLink = platform() === 'ios' || (!native && apple())
  const d = directions(m as Mosque)
  return (
    <span className={`mp-dir${wide ? ' is-wide' : ''}`}>
      <a
        className={wide ? 'pe-cta mp-dir-go' : 'pe-btn mp-dir-go'}
        href={d.google}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={fill(s.directionsTo, { m: name })}
        onClick={
          native
            ? (e) => {
                e.preventDefault()
                void openGoogleDirections(d)
              }
            : undefined
        }
      >
        <IcDirections />
        {s.directions}
      </a>
      {appleLink ? (
        <a
          className="mp-dir-apple"
          href={d.apple}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={fill(s.appleDirectionsTo, { m: name })}
          onClick={
            native
              ? (e) => {
                  e.preventDefault()
                  void openAppleDirections(d)
                }
              : undefined
          }
        >
          {s.appleMapsLink}
        </a>
      ) : null}
    </span>
  )
}

function Star({ on, name, onToggle, testId }: { on: boolean; name: string; onToggle: () => void; testId: string }) {
  const { lang } = useI18n()
  const P = MOSQUES_PREMIUM_TEXT[lang]
  return (
    <button
      type="button"
      className={`mp-star${on ? ' is-on' : ''}`}
      aria-pressed={on}
      aria-label={fill(on ? P.unsaveMine : P.saveMine, { m: name })}
      onClick={() => {
        feel('tap')
        onToggle()
      }}
      data-testid={testId}
    >
      <IcStar />
    </button>
  )
}

/** «طريقك إلى الصلاة»: the next adhan, then leave → arrive → adhan with the walk and the margin between. */
function TripCard({ trip, tz, now }: { trip: Trip; tz: string; now: number }) {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const P = MOSQUES_PREMIUM_TEXT[lang]
  const t = (ms: number) => timeOf(new Date(ms), lang, tz)
  const id = useId()
  return (
    <section className="mp-trip" aria-labelledby={id} data-testid="mp-trip">
      <Head id={id}>{P.tripTitle}</Head>
      <div className="mp-trip-next">
        <span className="mp-trip-ic" aria-hidden="true">
          <PrayerIcon p={trip.prayer} size={22} />
        </span>
        <span className="mp-trip-p">
          {s.prayers[trip.prayer]} <span className="mp-trip-at">{t(trip.adhan)}</span>
        </span>
        <span className="mp-trip-in">{fill(s.inDuration, { d: duration(trip.adhan - now, lang, s) })}</span>
      </div>
      <ol className="mp-line" data-testid="mp-line">
        <li className="mp-stop is-leave">
          <span className="mp-stop-l">{P.stopLeave}</span>
          <span className="mp-stop-t" data-testid="mp-leave-at">
            {t(trip.leave)}
          </span>
        </li>
        <li className="mp-gap">{fill(P.walkShort, { n: num(trip.walk, lang) })}</li>
        <li className="mp-stop">
          <span className="mp-stop-l">{P.stopArrive}</span>
          <span className="mp-stop-t">{t(trip.arrive)}</span>
        </li>
        <li className="mp-gap">{fill(P.marginShort, { n: num(trip.margin, lang) })}</li>
        <li className="mp-stop is-adhan">
          <span className="mp-stop-l">{P.stopAdhan}</span>
          <span className="mp-stop-t">{t(trip.adhan)}</span>
        </li>
      </ol>
    </section>
  )
}

/** The options of «نبّهني وقت الخروج»: the margin before the adhan and the prayers. */
function LeaveSheet({ open, onClose, prefs, onChange }: { open: boolean; onClose: () => void; prefs: MosquePrefs; onChange: (p: MosquePrefs) => void }) {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const P = MOSQUES_PREMIUM_TEXT[lang]
  const mId = useId()
  const pId = useId()
  const L = prefs.leave
  return (
    <Sheet open={open} onClose={onClose} title={P.leaveOptions}>
      <div className="mp-sheet" data-testid="mp-leave-sheet">
        <h3 className="mp-sheet-h" id={mId}>
          {P.marginTitle}
        </h3>
        <div role="radiogroup" aria-labelledby={mId} className="mp-opts">
          {LEAVE_MARGINS.map((n) => (
            <button key={n} type="button" role="radio" aria-checked={L.min === n} className="mp-opt" onClick={() => onChange({ ...prefs, leave: { ...L, min: n } })} data-testid={`mp-margin-${n}`}>
              <span className="mp-opt-l">{plural(s.minutes, n, lang)}</span>
              <span className="mp-opt-tick" aria-hidden="true">
                {L.min === n ? '✓' : ''}
              </span>
            </button>
          ))}
        </div>
        <h3 className="mp-sheet-h" id={pId}>
          {P.prayersTitle}
        </h3>
        <div role="group" aria-labelledby={pId} className="mp-opts">
          {FIVE_PRAYERS.map((p) => {
            const on = L.prayers.includes(p)
            return (
              <button
                key={p}
                type="button"
                role="checkbox"
                aria-checked={on}
                className="mp-opt"
                onClick={() => onChange({ ...prefs, leave: { ...L, prayers: on ? L.prayers.filter((x) => x !== p) : FIVE_PRAYERS.filter((x) => x === p || L.prayers.includes(x)) } })}
                data-testid={`mp-prayer-${p}`}
              >
                <span className="mp-opt-lead" aria-hidden="true">
                  <PrayerIcon p={p} />
                </span>
                <span className="mp-opt-l">{s.prayers[p]}</span>
                <span className="mp-opt-tick" aria-hidden="true">
                  {on ? '✓' : ''}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </Sheet>
  )
}

/** Choose «جامع الجمعة» from the mosques around and the saved ones. */
function JumuaSheet({ open, onClose, choices, value, onPick }: { open: boolean; onClose: () => void; choices: (SavedMosque & { distance: number })[]; value: string | null; onPick: (m: SavedMosque) => void }) {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const P = MOSQUES_PREMIUM_TEXT[lang]
  return (
    <Sheet open={open} onClose={onClose} title={P.pickJumua}>
      <div role="radiogroup" aria-label={P.pickJumua} className="mp-opts mp-sheet" data-testid="mp-jumua-sheet">
        {choices.length === 0 && <p className="pe-note">{fill(s.noMosques, { d: distanceText(RADIUS_M, lang) })}</p>}
        {choices.map((m) => (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={m.id === value}
            className="mp-opt"
            onClick={() => {
              feel('tap')
              onPick(m)
              onClose()
            }}
          >
            <span className="mp-opt-t">
              <span className="mp-opt-l mp-name" dir="auto">
                {nameOf(m, s.unnamedMosque)}
              </span>
              <span className="mp-opt-s">{distanceText(m.distance, lang)}</span>
            </span>
            <span className="mp-opt-tick" aria-hidden="true">
              {m.id === value ? '✓' : ''}
            </span>
          </button>
        ))}
      </div>
    </Sheet>
  )
}

export type Dot = SavedMosque & { distance: number; mine: boolean; jumua: boolean }

/** «حولك»: the mosques on a disc of 3 km, rings on a square-root scale, turned with the compass when it is on. */
function AroundDisc({ place, dots, selected, onSelect, heading }: { place: { lat: number; lng: number }; dots: Dot[]; selected: string | null; onSelect: (id: string) => void; heading: number | null }) {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const P = MOSQUES_PREMIUM_TEXT[lang]
  const R = 0.38
  const q = qiblaBearing(place)
  const qAt = onDisc(1, screenDeg(q, heading), R)
  const cards: [keyof typeof s.compass, number][] = [
    ['n', 0],
    ['e', 90],
    ['s', 180],
    ['w', 270],
  ]
  const pct = (v: number) => `${(v * 100).toFixed(2)}%`
  return (
    <div className="mp-disc" role="group" aria-label={P.aroundLabel} data-testid="mp-disc" data-heading={heading == null ? '' : Math.round(heading)}>
      <svg className="mp-disc-svg" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <circle className="mp-disc-bg" cx="50" cy="50" r={R * 100 + 3} />
        {heading != null && <path className="mp-cone" d={`M50 50 L${50 + R * 100 * Math.sin(-0.44)} ${50 - R * 100 * Math.cos(-0.44)} A${R * 100} ${R * 100} 0 0 1 ${50 + R * 100 * Math.sin(0.44)} ${50 - R * 100 * Math.cos(0.44)} Z`} />}
        {RINGS.map((m) => (
          <circle key={m} className={`mp-ring${m === RADIUS_M ? ' is-edge' : ''}`} cx="50" cy="50" r={R * 100 * ringScale(m)} />
        ))}
        {Array.from({ length: 12 }, (_, i) => {
          const a = screenDeg(i * 30, heading)
          const p1 = onDisc(1, a, R)
          const p2 = onDisc(1, a, R + (i % 3 ? 0.015 : 0.03))
          return <line key={i} className="mp-tick" x1={p1.x * 100} y1={p1.y * 100} x2={p2.x * 100} y2={p2.y * 100} />
        })}
        <line className="mp-qline" x1="50" y1="50" x2={qAt.x * 100} y2={qAt.y * 100} />
        {selected &&
          (() => {
            const d = dots.find((x) => x.id === selected)
            if (!d) return null
            const at = onDisc(ringScale(d.distance), screenDeg(bearingDeg(place, d), heading), R)
            return <line className="mp-selline" x1="50" y1="50" x2={at.x * 100} y2={at.y * 100} />
          })()}
        <rect className="mp-qmark" x={qAt.x * 100 - 2.6} y={qAt.y * 100 - 2.6} width="5.2" height="5.2" rx="0.8" transform={`rotate(${screenDeg(q, heading)} ${qAt.x * 100} ${qAt.y * 100})`} />
        <circle className="mp-me" cx="50" cy="50" r="2.4" />
      </svg>
      {RINGS.map((m) => {
        const at = onDisc(ringScale(m), 135, R)
        return (
          <span key={m} className="mp-ring-l" style={{ left: pct(at.x), top: pct(at.y) }} aria-hidden="true">
            {distanceText(m, lang)}
          </span>
        )
      })}
      {cards.map(([k, b]) => {
        const at = onDisc(1, screenDeg(b, heading), R + 0.065)
        return (
          <span key={k} className={`mp-card${k === 'n' ? ' is-n' : ''}`} style={{ left: pct(at.x), top: pct(at.y) }} aria-hidden="true">
            {s.compass[k]}
          </span>
        )
      })}
      {(() => {
        const at = onDisc(1, screenDeg(q, heading), R - 0.09)
        return (
          <span className="mp-qlabel" style={{ left: pct(at.x), top: pct(at.y) }} aria-hidden="true">
            {s.qiblaTitle}
          </span>
        )
      })()}
      {heading != null && (
        <span className="mp-ahead" style={{ left: '50%', top: pct(0.5 - R * 0.55) }} aria-hidden="true">
          {P.ahead}
        </span>
      )}
      {dots.map((d) => {
        const at = onDisc(ringScale(d.distance), screenDeg(bearingDeg(place, d), heading), R)
        const name = nameOf(d, s.unnamedMosque)
        const on = d.id === selected
        return (
          <button
            key={d.id}
            type="button"
            className={`mp-dot${d.mine ? ' is-mine' : ''}${d.jumua ? ' is-jumua' : ''}${on ? ' is-on' : ''}`}
            style={{ left: pct(at.x), top: pct(at.y) }}
            aria-pressed={on}
            aria-label={`${name}، ${distanceText(d.distance, lang)}`}
            onClick={() => {
              feel('tap')
              onSelect(d.id)
            }}
            data-testid={`mp-dot-${d.id}`}
          >
            <span className="mp-dot-in" aria-hidden="true" />
          </button>
        )
      })}
      {dots
        .filter((d) => d.mine || d.jumua || d.id === selected)
        .map((d) => {
          const at = onDisc(ringScale(d.distance), screenDeg(bearingDeg(place, d), heading), R)
          return (
            <span key={d.id} className="mp-dot-l mp-name" dir="auto" style={{ left: pct(Math.min(0.78, Math.max(0.22, at.x))), top: pct(at.y) }} aria-hidden="true">
              {nameOf(d, s.unnamedMosque)}
            </span>
          )
        })}
    </div>
  )
}

/** What this page shows and does, for another drawing of it («حبر», theme/mosques/MosquesInk.tsx): its list, its saved
 *  mosques, its trip, its alert, its compass and its sheets, every one the page's own. */
export type MosquesPage = {
  /** The place chosen, or none yet. */
  place: { lat: number; lng: number; timeZone: string } | null
  openPlace: () => void
  within: string
  ios: boolean
  /** «خرائط أبل» beside Google's: on Apple devices. */
  appleLink: boolean
  native: boolean
  kind: State['kind']
  load: () => void
  found: number
  tab: 'list' | 'around'
  setTab: (t: 'list' | 'around') => void
  /** The first mosque: «مسجدي» where one is kept, else the nearest found. */
  top: Found | null
  topIsMine: boolean
  topNearest: boolean
  nearby: Found[]
  jumua: Dot | null
  jumuaOf: (m: Found) => boolean
  setMine: (m: SavedMosque | null) => void
  trip: Trip | null
  now: number
  leave: { on: boolean; sub: string; toggle: () => void; open: () => void }
  far: boolean
  denied: boolean
  canPickJumua: boolean
  openJumua: () => void
  ready: { title: string; do: string }
  /** The Friday prayer's own lesson. */
  lesson: { href: string; go: (e: MouseEvent) => void }
  dots: Dot[]
  selected: Dot | null
  select: (id: string) => void
  compass: ReturnType<typeof useCompass>
  /** «مسجد» searched in Apple Maps; null elsewhere. */
  search: { href: string; go?: (e: MouseEvent) => void } | null
  /** The page as it stands here, for its sheets: the same ones, whichever drawing is up. */
  page: ReactElement
}

export default function MosquesPremium() {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const P = MOSQUES_PREMIUM_TEXT[lang]
  const [place, setPlace] = usePlace()
  const [sheet, setSheet] = useState(false)
  const [state, setState] = useState<State>({ kind: 'idle' })
  const [prefs, savePrefs] = useMosquePrefs(lang)
  const [tab, setTab] = useState<'list' | 'around'>('list')
  const [selected, setSelected] = useState<string | null>(null)
  const [leaveSheet, setLeaveSheet] = useState(false)
  const [jumuaSheet, setJumuaSheet] = useState(false)
  const [denied, setDenied] = useState(false)
  const nowD = useMinute()
  const now = nowD.getTime()
  const light = lightOf(useDaySky().state)
  const ios = platform() === 'ios'
  const native = isNative()
  const appleLink = ios || (!native && apple())
  const compass = useCompass(place)

  const load = useCallback(async () => {
    if (!place) return
    setState({ kind: 'loading' })
    if (ios) {
      try {
        const found = await searchNativeMosques(cellPoint(place), RADIUS_M)
        return setState({ kind: 'done', list: byDistance(place, found).filter((m) => m.distance <= RADIUS_M).slice(0, 25) })
      } catch {
        return setState({ kind: 'error' })
      }
    }
    const r = await askOnce(api(`/api/mosques?cell=${cellOf(place)}&lang=${lang}`))
    if (r.kind !== 'done') return setState({ kind: r.kind })
    setState({ kind: 'done', list: byDistance(place, r.mosques).filter((m) => m.distance <= RADIUS_M).slice(0, 25) })
  }, [place, lang, ios])
  useEffect(() => {
    void load()
  }, [load])

  const list = state.kind === 'done' ? state.list : []
  const withDist = (m: SavedMosque | null) => (m && place ? { ...m, distance: distanceM(place, m) } : null)
  const mine = withDist(prefs.mine)
  const jumua = withDist(prefs.jumua)
  // the painting's mosque: «مسجدي» when saved (from the device, even offline), else the nearest found
  const top: Found | null = mine ?? list[0] ?? null
  const topIsMine = !!mine
  const nearestId = list[0] && top && sameMosque(list[0], top) ? list[0].id : null
  const nearby = list.filter((m) => !(top && sameMosque(m, top)))

  const times = useMemo(() => {
    if (!place) return null
    try {
      const o = prayerOptions(loadPrayerPrefs(place))
      const today = ymdIn(nowD, place.timeZone)
      return [-1, 0, 1].map((k) => dayTimes(place, addDays(today, k), o))
    } catch {
      return null
    }
    // the day changes with the minute
  }, [place, nowD])
  const trip = top && times ? nextTrip(now, times, walkMinutes(top.distance), prefs.leave.min) : null

  const setMine = (m: SavedMosque | null) => {
    const next: MosquePrefs = { ...prefs, mine: m ? keepMosque(m) : null, leave: m ? prefs.leave : { ...prefs.leave, on: false } }
    savePrefs(next)
  }
  const toggleLeave = async () => {
    feel('tap')
    const on = !prefs.leave.on
    const base: MosquePrefs = on && !prefs.mine && top ? { ...prefs, mine: keepMosque(top) } : prefs
    setDenied(false)
    if (on && native) {
      try {
        const { LocalNotifications } = await import('@capacitor/local-notifications')
        let perm = (await LocalNotifications.checkPermissions()).display
        if (perm !== 'granted' && perm !== 'denied') perm = (await LocalNotifications.requestPermissions()).display
        if (perm !== 'granted') setDenied(true)
      } catch {
        /* the plan below still runs */
      }
    }
    savePrefs({ ...base, leave: { ...base.leave, on } })
  }

  const within = fill(s.within, { d: distanceText(RADIUS_M, lang) })
  const mapsSearch = place ? appleMapsSearch(cellPoint(place)) : ''
  const appleSearch = (label: string, cls: string) =>
    appleLink && place ? (
      <a
        className={cls}
        href={mapsSearch}
        target="_blank"
        rel="noopener noreferrer"
        onClick={
          native
            ? (e) => {
                e.preventDefault()
                void AppLauncher.openUrl({ url: mapsSearch })
              }
            : undefined
        }
        data-testid="mp-apple-search"
      >
        <IcPin />
        {label}
      </a>
    ) : null
  const prayersText = prefs.leave.prayers.length === FIVE_PRAYERS.length ? P.allPrayers : prefs.leave.prayers.map((p) => s.prayers[p]).join(lang === 'ar' || lang === 'ur' || lang === 'fa' ? '، ' : ', ')
  const leaveSub = countsApart(fill(P.leaveSub, { prayers: prayersText, d: plural(s.minutes, prefs.leave.min, lang) }), lang)
  const far = !!mine && mine.distance > LEAVE_FAR_M
  const failed = state.kind === 'error' || state.kind === 'busy'
  const ready = jumuaReady.texts[lang as keyof typeof jumuaReady.texts] ?? jumuaReady.texts.en
  const tr = virtueTranslation(lang)
  const jumuaChoices = [...(mine ? [mine] : []), ...(jumua && !sameMosque(jumua, mine) ? [jumua] : []), ...list.filter((m) => !sameMosque(m, mine) && !sameMosque(m, jumua))]
  const dots: Dot[] = [...(mine ? [mine] : []), ...(jumua && !sameMosque(jumua, mine) ? [jumua] : []), ...list.filter((m) => !sameMosque(m, mine) && !sameMosque(m, jumua))].map((m) => ({ ...m, mine: sameMosque(m, mine), jumua: sameMosque(m, jumua) }))
  const sel = dots.find((d) => d.id === selected) ?? null

  const heroCard = top ? (
    <section className="pe-frame mp-hero" data-testid="mp-hero">
      <div className="mp-hero-art">
        <img src={light === 'night' ? heroNight : hero} alt="" aria-hidden="true" data-testid={light === 'night' ? 'mp-hero-night' : 'mp-hero-day'} />
        <span className="pe-ttag mp-chip">{topIsMine ? P.mine : P.nearest}</span>
      </div>
      <h2 className="mp-hero-name mp-name" dir="auto" data-testid="mp-hero-name">
        {nameOf(top, s.unnamedMosque)}
      </h2>
      <p className="mp-hero-sub" data-testid="mp-hero-sub">
        {distanceText(top.distance, lang)}{countSepOf(lang)}{fill(P.walk, { d: plural(s.minutes, walkMinutes(top.distance), lang) })}
        {topIsMine && nearestId ? `${countSepOf(lang)}${P.nearest}` : ''}
      </p>
      <div className="mp-hero-acts">
        <Directions m={top} name={nameOf(top, s.unnamedMosque)} wide />
        <Star on={topIsMine} name={nameOf(top, s.unnamedMosque)} onToggle={() => setMine(topIsMine ? null : top)} testId="mp-star-hero" />
      </div>
    </section>
  ) : null

  const leaveRow = top ? (
    <div className="mp-leave" data-testid="mp-leave">
      <span className="mp-leave-ic" aria-hidden="true">
        <IcBell />
      </span>
      <button type="button" className="mp-leave-t" onClick={() => setLeaveSheet(true)} aria-haspopup="dialog" data-testid="mp-leave-options">
        <span className="mp-leave-title">{P.leaveAlert}</span>
        <span className="mp-leave-sub">{leaveSub}</span>
      </button>
      <button type="button" role="switch" aria-checked={prefs.leave.on} aria-label={P.leaveAlert} className="mp-switch" onClick={() => void toggleLeave()} data-testid="mp-leave-switch">
        <span className="mp-switch-knob" aria-hidden="true" />
      </button>
    </div>
  ) : null

  const jumuaCard = (
    <section className="pe-frame mp-jumua" aria-labelledby="mp-jumua-h" data-testid="mp-jumua">
      <span className="pe-ttag" id="mp-jumua-h">
        {P.jumua}
      </span>
      {jumua ? (
        <div className="mp-jumua-row">
          <span className="mp-row-ic" aria-hidden="true">
            <IcMosque />
          </span>
          <span className="mp-row-text">
            <span className="mp-row-title mp-name" dir="auto" data-testid="mp-jumua-name">
              {nameOf(jumua, s.unnamedMosque)}
            </span>
            <span className="mp-row-sub">
              {distanceText(jumua.distance, lang)}{countSepOf(lang)}{fill(P.walk, { d: plural(s.minutes, walkMinutes(jumua.distance), lang) })}
            </span>
          </span>
          <button type="button" className="pe-btn mp-change" onClick={() => setJumuaSheet(true)} aria-label={P.changeJumua} data-testid="mp-jumua-change">
            {P.change}
          </button>
        </div>
      ) : (
        <div className="mp-jumua-row">
          <span className="mp-row-text">
            <span className="mp-row-sub">{P.noJumua}</span>
          </span>
          {jumuaChoices.length > 0 && (
            <button type="button" className="pe-btn mp-change" onClick={() => setJumuaSheet(true)} data-testid="mp-jumua-pick">
              {P.pickJumua}
            </button>
          )}
        </div>
      )}
      <p className="mp-ready" data-testid="mp-jumua-ready">
        <b>{ready.title}:</b> {ready.do}
      </p>
      <a
        className="mp-link"
        href={LESSON_HREF}
        onClick={(e) => {
          e.preventDefault()
          history.pushState(null, '', LESSON_HREF)
          window.dispatchEvent(new Event(EVENT))
          history.replaceState({ ...(history.state ?? {}), muslimToday: true }, '', location.href)
        }}
        data-testid="mp-jumua-lesson"
      >
        {P.jumuaLesson}
      </a>
    </section>
  )

  const virtue = MOSQUE_HADITH ? (
    <a
      className="pe-frame mp-virtue"
      href={VIRTUE_PATH}
      onClick={(e) => {
        e.preventDefault()
        openToday(VIRTUE_PATH)
      }}
      data-testid="mp-virtue"
    >
      <span className="pe-ttag">{P.virtueTitle}</span>
      <span className="mp-virtue-ar" lang="ar" dir="rtl" data-testid="mp-virtue-ar">
        {adab(`«${MOSQUE_HADITH.quote.text}»`)}
      </span>
      {tr && (
        <span className="mp-virtue-tr" lang={lang} dir="auto" data-testid="mp-virtue-tr">
          {tr}
        </span>
      )}
      <span className="mp-virtue-src">
        <span lang="ar">
          {MOSQUE_HADITH.grade} · {MOSQUE_HADITH.attribution}
        </span>{' '}
        · {ANSWER[lang].srcHadith}
      </span>
    </a>
  ) : null

  const errorCard = failed ? (
    <section className="pe-frame mp-error" role="status" data-testid="mp-error">
      <span className="mp-error-ic" aria-hidden="true">
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M7 18h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.4 9.1 4.5 4.5 0 0 0 7 18Z" />
          <path d="M3.5 3.5l17 17" />
        </svg>
      </span>
      <p className="mp-error-t">{P.errTitle}</p>
      <p className="mp-error-s">{state.kind === 'busy' ? s.mosquesBusy : P.errSub}</p>
      {(mine || jumua) && <p className="mp-error-s">{P.errSaved}</p>}
      <div className="pe-acts">
        <button type="button" className="pe-btn" onClick={() => void load()} data-testid="mp-retry">
          {s.tryAgain}
        </button>
        {appleSearch(P.searchApple, 'pe-btn')}
      </div>
    </section>
  ) : null

  const page = (
    <PremiumPage title={s.mosquesTitle} testId="mp-page" className="mp" whole={MP_WHOLE} frames={MP_FRAMES}>
      <div className="mp-placerow">
        <button type="button" className="mp-place" onClick={() => setSheet(true)} aria-label={fill(s.changePlace, { place: s.around })} data-testid="mp-place">
          <IcPin />
          {place ? (
            <>
              {/* the comma, where a dot beside the number reads as a zero, against the word before it */}
              {dotZero(lang) ? `${s.around}،` : s.around}
              <span className="mp-muted">{dotZero(lang) ? ` ${within}` : ` · ${within}`}</span>
            </>
          ) : (
            s.placeTitle
          )}
        </button>
      </div>

      {!place ? (
        <section className="pe-frame mp-pad" data-testid="mp-noplace">
          <p className="pe-lead">{s.findMosques}</p>
          <button type="button" className="pe-cta" onClick={() => setSheet(true)}>
            <IcPin />
            {s.useMyLocation}
          </button>
        </section>
      ) : (
        <>
          <div ref={heldSwitch} className="mq-segwrap mp-segwrap">
            <div role="group" aria-label={s.mosquesTitle} className={`mq-seg${tab === 'around' ? ' is-second' : ''}`} data-testid="mp-switch">
              <span className="mq-seg-pill" aria-hidden="true" />
              <button type="button" aria-pressed={tab === 'list'} onClick={() => (feel('tap'), setTab('list'))} data-testid="mp-tab-list">
                {P.tabList}
              </button>
              <button type="button" aria-pressed={tab === 'around'} onClick={() => (feel('tap'), setTab('around'))} data-testid="mp-tab-around">
                {s.around}
              </button>
            </div>
          </div>

          {errorCard}
          {(state.kind === 'loading' || state.kind === 'idle') && !top && (
            <section className="pe-frame mp-pad" aria-busy="true" data-testid="mp-loading">
              <p className="pe-note">…</p>
            </section>
          )}

          {tab === 'list' ? (
            <div className="mp-pane" data-testid="mp-pane-list">
              {heroCard}
              {top && <Divider />}
              {trip && place && <TripCard trip={trip} tz={place.timeZone} now={now} />}
              {leaveRow}
              {top && !native && <p className="pe-note mp-note">{P.appOnly}</p>}
              {far && <p className="pe-note mp-note" data-testid="mp-far">{P.leaveFar}</p>}
              {denied && <p className="pe-note mp-note">{P.leaveDenied}</p>}
              {(top || mine || jumua) && jumuaCard}
              {state.kind === 'done' && list.length === 0 && (
                <section className="pe-frame mp-pad" data-testid="mp-none">
                  <p className="pe-lead">{fill(s.noMosques, { d: distanceText(RADIUS_M, lang) })}</p>
                  {ios && appleSearch(s.openAppleMaps, 'pe-btn')}
                </section>
              )}
              {nearby.length > 0 && (
                <>
                  <Head>{P.nearby}</Head>
                  <section className="pe-frame mp-list" data-testid="mp-list">
                    {nearby.map((m) => {
                      const name = nameOf(m, s.unnamedMosque)
                      return (
                        <div key={m.id} className="mp-row" data-testid="mp-row">
                          <span className="mp-row-text">
                            {sameMosque(m, jumua) && <span className="mp-tag">{P.jumua}</span>}
                            <span className="mp-row-title mp-name" dir="auto">
                              {name}
                            </span>
                            <span className="mp-row-sub">
                              {distanceText(m.distance, lang)}{countSepOf(lang)}{fill(P.walk, { d: plural(s.minutes, walkMinutes(m.distance), lang) })}
                            </span>
                          </span>
                          <span className="mp-row-acts">
                            <Directions m={m} name={name} />
                            <Star on={sameMosque(m, mine)} name={name} onToggle={() => setMine(m)} testId={`mp-star-${m.id}`} />
                          </span>
                        </div>
                      )
                    })}
                  </section>
                </>
              )}
            </div>
          ) : (
            <div className="mp-pane" data-testid="mp-pane-around">
              <AroundDisc place={place} dots={dots} selected={selected} onSelect={setSelected} heading={compass.sensor === 'on' ? compass.heading : null} />
              <ul className="mp-legend" aria-hidden="true">
                <li>
                  <span className="mp-key is-mine" />
                  {P.mine}
                </li>
                <li>
                  <span className="mp-key is-jumua" />
                  {P.jumua}
                </li>
                <li>
                  <span className="mp-key is-q" />
                  {s.qiblaTitle}
                </li>
                {compass.sensor === 'on' && (
                  <li>
                    <span className="mp-key is-ahead" />
                    {P.ahead}
                  </li>
                )}
              </ul>
              <p className="pe-note mp-note">{compass.sensor === 'on' ? P.aroundNoteOn : compass.sensor === 'denied' ? s.compassDenied : P.aroundNoteOff}</p>
              {compass.sensor === 'off' && (
                <div className="pe-acts">
                  <button type="button" className="pe-btn" onClick={() => void compass.start()} data-testid="mp-compass">
                    {s.startCompass}
                  </button>
                </div>
              )}
              {sel && (
                <section className="pe-frame mp-sel" data-testid="mp-sel">
                  <div className="mp-row">
                    <span className="mp-row-text">
                      <span className="mp-row-title mp-name" dir="auto">
                        {nameOf(sel, s.unnamedMosque)}
                      </span>
                      <span className="mp-row-sub">
                        {distanceText(sel.distance, lang)}{countSepOf(lang)}{fill(P.walk, { d: plural(s.minutes, walkMinutes(sel.distance), lang) })}
                      </span>
                    </span>
                    <span className="mp-row-acts">
                      <Directions m={sel} name={nameOf(sel, s.unnamedMosque)} />
                      <Star on={sel.mine} name={nameOf(sel, s.unnamedMosque)} onToggle={() => setMine(sel.mine ? null : sel)} testId="mp-star-sel" />
                    </span>
                  </div>
                </section>
              )}
            </div>
          )}

          {virtue && top && (
            <>
              <Divider />
              {virtue}
            </>
          )}
        </>
      )}

      {ios ? (
        <p className="mp-attrib">{s.sourceAppleMaps}</p>
      ) : (
        <p className="mp-attrib" dir="ltr">
          <a href={OSM_COPYRIGHT_URL} target="_blank" rel="noopener noreferrer">
            {OSM_ATTRIBUTION}
          </a>
        </p>
      )}
      <Privacy>{ios ? s.privacyMosquesApple : s.privacyMosques}</Privacy>
      <Privacy>{P.privacyWalk}</Privacy>
      <PlaceSheet
        open={sheet}
        onClose={() => setSheet(false)}
        onPick={(p) => {
          setPlace(p)
          setSheet(false)
          // a place far from the saved mosques: their alerts stop (leave-plan.ts leaveMosque), planned again here
          if (isNative()) void import('../../../native/device').then((d) => d.rescheduleAlerts(lang)).catch(() => undefined)
        }}
      />
      <LeaveSheet open={leaveSheet} onClose={() => setLeaveSheet(false)} prefs={prefs} onChange={savePrefs} />
      <JumuaSheet open={jumuaSheet} onClose={() => setJumuaSheet(false)} choices={jumuaChoices} value={jumua?.id ?? null} onPick={(m) => savePrefs({ ...prefs, jumua: keepMosque(m) })} />
    </PremiumPage>
  )
  // «حبر»: the same page in its own drawing (in-style.tsx)
  const draw = import.meta.env.VITE_THEME_INK === 'on' ? useContext(InkDraw).mosques : undefined
  if (import.meta.env.VITE_THEME_INK === 'on' && draw)
    return draw({
      place,
      openPlace: () => setSheet(true),
      within,
      ios,
      appleLink,
      native,
      kind: state.kind,
      load: () => void load(),
      found: list.length,
      tab,
      setTab,
      top,
      topIsMine,
      topNearest: topIsMine && !!nearestId,
      nearby,
      jumua: jumua && { ...jumua, mine: sameMosque(jumua, mine), jumua: true },
      jumuaOf: (m) => sameMosque(m, jumua),
      setMine,
      trip,
      now,
      leave: { on: prefs.leave.on, sub: leaveSub, toggle: () => void toggleLeave(), open: () => setLeaveSheet(true) },
      far,
      denied,
      canPickJumua: jumuaChoices.length > 0,
      openJumua: () => setJumuaSheet(true),
      ready,
      lesson: {
        href: LESSON_HREF,
        go: (e) => {
          e.preventDefault()
          history.pushState(null, '', LESSON_HREF)
          window.dispatchEvent(new Event(EVENT))
          history.replaceState({ ...(history.state ?? {}), muslimToday: true }, '', location.href)
        },
      },
      dots,
      selected: sel,
      select: setSelected,
      compass,
      search:
        appleLink && place
          ? {
              href: mapsSearch,
              go: native
                ? (e) => {
                    e.preventDefault()
                    void AppLauncher.openUrl({ url: mapsSearch })
                  }
                : undefined,
            }
          : null,
      page,
    })
  return page
}
