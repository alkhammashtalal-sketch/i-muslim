// «المساجد» in «حبر» (the approved board all-pages-1224/screens/mosques.png over mosques/ink/ink-1..3 and its addendum), read only
// in a build with VITE_THEME_INK=on and VITE_POLISH_MOSQUES=on, and only when the reader's style is «حبر». The list, the saved
// mosques, the trip's times, the alert, the compass and the sheets are the page's own (MosquesPremium.tsx keeps the state and
// hands it here, v2/in-style.tsx InkDraw); nothing is worked out here but where a mark stands on the disc, with that page's
// own arithmetic (mosques-model.ts).
//   1 the divider; «حولك، في حدود ٣ كم» and «غيّر المكان»; «القائمة | حولك»;
//   2 what could not be loaded, with «حاول مرة ثانية» and «ابحث في خرائط أبل»: the saved mosques stay under it;
//   3 «مسجدي» (or the nearest): its name, how far it is, «اتجاهات», the one filled button, and its star;
//   4 the way to the next prayer: leave, arrive, the adhan; «نبّهني وقت الخروج» with its switch, its options behind the row;
//   5 «جامع الجمعة», what is done before the Friday prayer (the lesson's own step) and its lesson;
//   6 the mosques near; 7 the hadith in the manuscript's frame, its translation outside it; 8 the source and the privacy;
//   and «حولك»: the disc as a thin instrument, the Qibla in gold, its key, and the mosque pressed under it.
import { createElement, Fragment, useId, useLayoutEffect, useRef, useState, type ReactElement, type ReactNode } from 'react'
import { directions, OSM_ATTRIBUTION, OSM_COPYRIGHT_URL, type Mosque } from '../../daily/mosques'
import { qiblaBearing } from '../../daily/qibla'
import { useI18n } from '../../i18n'
import { countsApart, countSepOf } from '../../i18n/digits'
import { openAppleDirections, openGoogleDirections } from '../../native/maps'
import { ANSWER } from '../../v2/answer/strings'
import { distanceText, duration, fill, num, plural, timeOf } from '../../v2/daily/format'
import { openToday } from '../../v2/daily/Screen'
import { TODAY } from '../../v2/daily/strings-today'
import { InkDraw } from '../../v2/in-style'
import { bearingDeg, DISC_M, onDisc, RINGS, ringScale, screenDeg, walkMinutes } from '../../v2/polish/mosques/mosques-model'
// the page itself, handed here by Mosques.tsx: it comes with this file, and its sheets' styles before these
import '../../v2/polish/mosques/MosquesPremium'
import type { Dot, MosquesPage } from '../../v2/polish/mosques/MosquesPremium'
import { MOSQUES_PREMIUM_TEXT } from '../../v2/polish/mosques/strings-mosques-premium'
import { MOSQUE_HADITH, VIRTUE_PATH, virtueTranslation } from '../../v2/polish/mosques/virtue'
import { adab } from '../../v2/hadith/adab'
import { QIBLA_PREMIUM_TEXT } from '../../v2/polish/qibla/strings-qibla-premium'
import { bareTime } from '../../v2/polish/times/times-format'
import { InkBell, InkButton, InkDivider, InkFrame, InkIconButton, InkLink, InkPage, InkPrayer, InkPrivacy, InkRow, InkSection, InkSegments, InkSub, InkSwitch, InkTime } from '../kit'
import { MOSQUES_FRAMES } from './frames'
import './mosques-ink.css'

const DRAW = { mosques: (p: MosquesPage) => <Drawn p={p} /> }

/** The ornate page within, given this drawing. */
export default function MosquesInk({ children }: { children: ReactNode }) {
  return <InkDraw.Provider value={DRAW}>{children}</InkDraw.Provider>
}

/** The page's own sheets (the place, the alert's options, the Friday mosque): its last three pieces. */
const sheetsOf = (page: ReactElement): ReactNode => createElement(Fragment, null, ...(page.props as { children: ReactNode[] }).children.slice(-3))

const Ic = ({ size = 20, w = 1.5, children }: { size?: number; w?: number; children: ReactNode }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {children}
  </svg>
)
const Pin = ({ size = 15 }: { size?: number }) => (
  <Ic size={size}>
    <path d="M12 20.5s-6-5.8-6-10.4a6 6 0 0 1 12 0c0 4.6-6 10.4-6 10.4z" />
    <circle cx="12" cy="10" r="2.2" />
  </Ic>
)
const Go = ({ size = 16 }: { size?: number }) => (
  <Ic size={size}>
    <path d="M12 3l6.5 17L12 16l-6.5 4z" />
  </Ic>
)
const Fav = ({ size = 17 }: { size?: number }) => (
  <Ic size={size}>
    <path d="M12 4l2.3 4.8 5.2.7-3.8 3.6.9 5.2L12 15.8 7.4 18.3l.9-5.2L4.5 9.5l5.2-.7z" />
  </Ic>
)
const Minaret = () => (
  <Ic size={21}>
    <path d="M5 20V12a7 7 0 0 1 14 0v8" />
    <path d="M3.5 20h17M12 5V3M9.5 20v-4a2.5 2.5 0 0 1 5 0v4" />
  </Ic>
)

const nameOf = (m: Pick<Mosque, 'name' | 'street'>, unnamed: string) => m.name ?? (m.street ? `${unnamed}${/^[0-9٠-٩۰-۹]/.test(m.street) ? '، ' : ' · '}${m.street}` : unnamed)

/** «٣٥٠ م · نحو ٤ دقائق مشيًا», and «الأقرب إليك» where it is. */
function Far({ metres, nearest = false }: { metres: number; nearest?: boolean }) {
  const { lang } = useI18n()
  const P = MOSQUES_PREMIUM_TEXT[lang]
  return (
    <>
      {distanceText(metres, lang)}
      {countSepOf(lang)}
      {fill(P.walk, { d: plural(TODAY[lang].minutes, walkMinutes(metres), lang) })}
      {nearest ? `${countSepOf(lang)}${P.nearest}` : ''}
    </>
  )
}

/** «اتجاهات» to Google Maps, and the small «خرائط أبل» on Apple devices, as the ornate page's. */
function Directions({ m, p, kind, size }: { m: Pick<Mosque, 'lat' | 'lng' | 'name' | 'street'>; p: MosquesPage; kind: 'fill' | 'line'; size: 'wide' | 'small' }) {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const d = directions(m as Mosque)
  const name = nameOf(m, s.unnamedMosque)
  return (
    <span className={`mo-dir is-${size}`}>
      <a
        className={`ik-btn mo-go${kind === 'line' ? ' is-line' : ''}`}
        href={d.google}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={fill(s.directionsTo, { m: name })}
        onClick={
          p.native
            ? (e) => {
                e.preventDefault()
                void openGoogleDirections(d)
              }
            : undefined
        }
      >
        <Go size={size === 'wide' ? 16 : 13} />
        <span>{s.directions}</span>
      </a>
      {p.appleLink && (
        <a
          className="ik-link ik-tap"
          href={d.apple}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={fill(s.appleDirectionsTo, { m: name })}
          onClick={
            p.native
              ? (e) => {
                  e.preventDefault()
                  void openAppleDirections(d)
                }
              : undefined
          }
        >
          <span className="ik-link-t">{s.appleMapsLink}</span>
        </a>
      )}
    </span>
  )
}

function Star({ on, name, onToggle, size, testId }: { on: boolean; name: string; onToggle: () => void; size?: 'wide'; testId: string }) {
  const { lang } = useI18n()
  const P = MOSQUES_PREMIUM_TEXT[lang]
  return (
    <InkIconButton ring className={`mo-star${size ? ' is-wide' : ''}`} aria-pressed={on} label={fill(on ? P.unsaveMine : P.saveMine, { m: name })} onClick={onToggle} testId={testId}>
      <Fav size={size ? 19 : 17} />
    </InkIconButton>
  )
}

/** A mosque between hairlines: what it is, its name, how far; its star and its directions. */
function Row({ m, p, on, jumua, kind = 'line', lead = false, onStar, testId }: { m: Pick<Dot, 'lat' | 'lng' | 'name' | 'street' | 'distance'>; p: MosquesPage; on: boolean; jumua: boolean; kind?: 'fill' | 'line'; lead?: boolean; onStar: () => void; testId: string }) {
  const { lang } = useI18n()
  const name = nameOf(m, TODAY[lang].unnamedMosque)
  return (
    <div className="ik-row mo-row" data-testid={testId}>
      {lead && (
        <span className="mo-lead">
          <Minaret />
        </span>
      )}
      <span className="ik-row-text">
        {jumua && <span className="mo-kick">{MOSQUES_PREMIUM_TEXT[lang].jumua}</span>}
        <span className="ik-row-t" dir="auto">
          {name}
        </span>
        <InkSub>
          <Far metres={m.distance} />
        </InkSub>
      </span>
      <Star on={on} name={name} onToggle={onStar} testId={`${testId}-star`} />
      <Directions m={m} p={p} kind={kind} size="small" />
    </div>
  )
}

function Drawn({ p }: { p: MosquesPage }) {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const P = MOSQUES_PREMIUM_TEXT[lang]
  const { top } = p
  const failed = p.kind === 'error' || p.kind === 'busy'
  const search = (label: string, kind: 'fill' | 'line') =>
    p.search && (
      <a className={`ik-btn mo-search${kind === 'line' ? ' is-line' : ''}`} href={p.search.href} target="_blank" rel="noopener noreferrer" onClick={p.search.go} data-testid="mo-apple-search">
        <span>{label}</span>
      </a>
    )
  return (
    <InkPage title={s.mosquesTitle} testId="mosques-ink" className="mo" frames={MOSQUES_FRAMES}>
      <InkDivider />
      <div className="mo-loc">
        <span className="mo-loc-at">
          <Pin />
          <span>{p.place ? countsApart(`${s.around} · ${p.within}`, lang) : s.placeTitle}</span>
        </span>
        <button type="button" className="ik-link ik-tap mo-loc-go" onClick={p.openPlace} aria-label={fill(s.changePlace, { place: s.around })} data-testid="mo-place">
          <span className="ik-link-t">{QIBLA_PREMIUM_TEXT[lang].changePlace}</span>
        </button>
      </div>

      {!p.place ? (
        <section className="mo-say" data-testid="mo-noplace">
          <span className="mo-say-ic">
            <Pin size={24} />
          </span>
          <p className="mo-say-t">{s.findMosques}</p>
          <div className="mo-acts">
            <InkButton onClick={p.openPlace}>{s.useMyLocation}</InkButton>
          </div>
        </section>
      ) : (
        <>
          <InkSegments
            label={s.mosquesTitle}
            value={p.tab}
            onChange={p.setTab}
            choices={[
              { id: 'list', text: P.tabList, testId: 'mo-tab-list' },
              { id: 'around', text: s.around, testId: 'mo-tab-around' },
            ]}
          />
          {failed && (
            <section className="mo-say is-lined" role="status" data-testid="mo-error">
              <span className="mo-say-ic">
                <Ic size={24}>
                  <path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.3 9.2 4.4 4.4 0 0 0 7 18z" />
                  <path d="M4 4l16 16" />
                </Ic>
              </span>
              <p className="mo-say-t">{P.errTitle}</p>
              <p className="mo-say-s">
                {p.kind === 'busy' ? s.mosquesBusy : P.errSub}
                {(p.topIsMine || p.jumua) && ` ${P.errSaved}`}
              </p>
              <div className="mo-acts">
                <InkButton onClick={p.load} testId="mo-retry">
                  {s.tryAgain}
                </InkButton>
                {search(P.searchApple, 'line')}
              </div>
            </section>
          )}
          {(p.kind === 'loading' || p.kind === 'idle') && !top && (
            <p className="mo-wait" aria-busy="true" data-testid="mo-loading">
              …
            </p>
          )}
          {p.tab === 'list' ? <List p={p} failed={failed} search={search} /> : <Around p={p} place={p.place} failed={failed} />}
        </>
      )}

      {p.ios ? (
        <p className="mo-src">{s.sourceAppleMaps}</p>
      ) : (
        <p className="mo-src" dir="ltr">
          <a href={OSM_COPYRIGHT_URL} target="_blank" rel="noopener noreferrer">
            {OSM_ATTRIBUTION}
          </a>
        </p>
      )}
      <InkPrivacy>{p.ios ? s.privacyMosquesApple : s.privacyMosques}</InkPrivacy>
      <InkPrivacy>{P.privacyWalk}</InkPrivacy>
      {sheetsOf(p.page)}
    </InkPage>
  )
}

function List({ p, failed, search }: { p: MosquesPage; failed: boolean; search: (label: string, kind: 'fill' | 'line') => ReactNode }) {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const P = MOSQUES_PREMIUM_TEXT[lang]
  const { top, trip, place, jumua } = p
  const none = p.kind === 'done' && p.found === 0
  const time = (ms: number) => <InkTime full={timeOf(new Date(ms), lang, place!.timeZone)} bare={bareTime(new Date(ms), lang, place!.timeZone)} />
  const line = useOneLine()
  return (
    <div data-testid="mo-pane-list">
      {none && (
        <section className="mo-say" data-testid="mo-none">
          <span className="mo-say-ic">
            <Minaret />
          </span>
          <p className="mo-say-t">{fill(s.noMosques, { d: distanceText(DISC_M, lang) })}</p>
          {p.ios && <div className="mo-acts">{search(s.openAppleMaps, top ? 'line' : 'fill')}</div>}
        </section>
      )}
      {top && (
        <section className="mo-top" data-testid="mo-top">
          <p className="mo-top-k">
            {p.topIsMine && (
              <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
                <path d="M12 2.5l2.9 6.1 6.6.9-4.8 4.6 1.2 6.6L12 17.5l-5.9 3.2 1.2-6.6L2.5 9.5l6.6-.9z" />
              </svg>
            )}
            <span>{p.topIsMine ? P.mine : P.nearest}</span>
          </p>
          <h2 className="mo-top-n" dir="auto" data-testid="mo-top-name">
            {nameOf(top, s.unnamedMosque)}
          </h2>
          <p className="mo-top-s">
            <Far metres={top.distance} nearest={p.topNearest} />
          </p>
          <div className="mo-top-acts">
            <Directions m={top} p={p} kind={failed ? 'line' : 'fill'} size="wide" />
            <Star on={p.topIsMine} name={nameOf(top, s.unnamedMosque)} onToggle={() => p.setMine(p.topIsMine ? null : top)} size="wide" testId="mo-star" />
          </div>
        </section>
      )}
      {trip && (
        <section className="mo-trip" aria-label={P.tripTitle} data-testid="mo-trip">
          <div className="mo-trip-h">
            <InkPrayer p={trip.prayer} size={18} />
            <span className="mo-trip-p">{s.prayers[trip.prayer]}</span>
            <span className="mo-trip-at">{time(trip.adhan)}</span>
            <span className="mo-trip-in">{fill(s.inDuration, { d: duration(trip.adhan - p.now, lang, s) })}</span>
          </div>
          <ol className="mo-line" ref={line}>
            <Stop at={time(trip.leave)} name={P.stopLeave} testId="mo-leave-at" />
            <li className="mo-gap is-walk">
              {/* (the words alone: no figure of a person walks here; the council's sharia critic, 25 December 2026) */}
              <span className="mo-gap-t">{fill(P.walkShort, { n: num(trip.walk, lang) })}</span>
            </li>
            <Stop at={time(trip.arrive)} name={P.stopArrive} />
            <li className="mo-gap">
              <span className="mo-gap-t">{fill(P.marginShort, { n: num(trip.margin, lang) })}</span>
            </li>
            <Stop at={time(trip.adhan)} name={P.stopAdhan} adhan />
          </ol>
        </section>
      )}
      {top && (
        <div className="mo-leave">
          <InkRow
            title={P.leaveAlert}
            titleId="mo-leave"
            sub={<InkSub>{p.leave.sub}</InkSub>}
            lead={
              <span className="mo-lead">
                <InkBell />
              </span>
            }
            onClick={p.leave.open}
            testId="mo-leave-options"
            end={<InkSwitch on={p.leave.on} onChange={p.leave.toggle} labelledBy="mo-leave" testId="mo-leave-switch" />}
          />
          {!p.native && <p className="mo-note">{P.appOnly}</p>}
          {p.far && (
            <p className="mo-note" data-testid="mo-far">
              {P.leaveFar}
            </p>
          )}
          {p.denied && <p className="mo-note">{P.leaveDenied}</p>}
        </div>
      )}
      {(top || jumua) && (
        <section className="mo-jumua" data-testid="mo-jumua">
          <div className="mo-jumua-h">
            <span className="mo-lead">
              <Minaret />
            </span>
            <span className="ik-row-text">
              <span className="mo-kick">{P.jumua}</span>
              {jumua ? (
                <>
                  <span className="ik-row-t" dir="auto" data-testid="mo-jumua-name">
                    {nameOf(jumua, s.unnamedMosque)}
                  </span>
                  <InkSub>
                    <Far metres={jumua.distance} />
                  </InkSub>
                </>
              ) : (
                <InkSub>{P.noJumua}</InkSub>
              )}
            </span>
            {(jumua || p.canPickJumua) && (
              <InkButton kind="line" className="mo-small" onClick={p.openJumua} aria-label={jumua ? P.changeJumua : undefined} testId="mo-jumua-pick">
                {jumua ? P.change : P.pickJumua}
              </InkButton>
            )}
          </div>
          <p className="mo-ready">
            <b>{p.ready.title}:</b> {p.ready.do}
          </p>
          <InkLink href={p.lesson.href} onClick={p.lesson.go} testId="mo-jumua-lesson">
            {P.jumuaLesson}
          </InkLink>
        </section>
      )}
      {p.nearby.length > 0 && (
        <>
          <InkSection>{P.nearby}</InkSection>
          <section className="ik-list" data-testid="mo-list">
            {p.nearby.map((m) => (
              <Row key={m.id} m={m} p={p} on={p.dots.some((d) => d.id === m.id && d.mine)} jumua={p.jumuaOf(m)} onStar={() => p.setMine(m)} testId="mo-row" />
            ))}
          </section>
        </>
      )}
      {top && <Virtue />}
    </div>
  )
}

/** The trip on one line where its words fit it, one under the other where they do not (a large text, a long language). */
function useOneLine() {
  const ref = useRef<HTMLOListElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const look = () => {
      el.classList.remove('is-tall')
      el.classList.toggle('is-tall', [el, ...el.querySelectorAll('.mo-gap')].some((x) => x.scrollWidth > x.clientWidth + 1))
    }
    look()
    const ro = new ResizeObserver(look)
    ro.observe(el)
    let live = true
    void document.fonts?.ready.then(() => live && look())
    return () => {
      live = false
      ro.disconnect()
    }
  })
  return ref
}

const Stop = ({ at, name, adhan = false, testId }: { at: ReactNode; name: string; adhan?: boolean; testId?: string }) => (
  <li className={`mo-stop${adhan ? ' is-adhan' : ''}`}>
    <span className="mo-stop-t" data-testid={testId}>
      {at}
    </span>
    <span className="mo-stop-l">{name}</span>
  </li>
)

/** «فضل الذهاب إلى المسجد»: the hadith as its source gives it (virtue.ts), and the way to its own page. */
function Virtue() {
  const { lang } = useI18n()
  if (!MOSQUE_HADITH) return null
  const tr = virtueTranslation(lang)
  return (
    <a
      className="mo-virtue ik-tap"
      href={VIRTUE_PATH}
      onClick={(e) => {
        e.preventDefault()
        openToday(VIRTUE_PATH)
      }}
      data-testid="mo-virtue"
    >
      <span className="mo-virtue-h">{MOSQUES_PREMIUM_TEXT[lang].virtueTitle}</span>
      <InkFrame small>
        <span className="mo-virtue-ar" lang="ar" dir="rtl">
          {adab(`«${MOSQUE_HADITH.quote.text}»`)}
        </span>
      </InkFrame>
      {tr && (
        <span className="mo-virtue-tr" lang={lang} dir="auto">
          {tr}
        </span>
      )}
      <span className="mo-virtue-src">
        <span lang="ar">
          {MOSQUE_HADITH.grade} · {MOSQUE_HADITH.attribution}
        </span>{' '}
        · {ANSWER[lang].srcHadith}
      </span>
    </a>
  )
}

/** Where the mosques' names stand on the disc, in its drawing's own measure: its thin lines are open there, as each ring is where its
 *  distance is written (a ring ran through «جامع الإحسان»; the council's third round, item 29). */
function useNames() {
  const ref = useRef<HTMLDivElement>(null)
  const [names, setNames] = useState('')
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const all = [...el.querySelectorAll('.mo-dot-l')]
    const look = () => {
      const b = el.getBoundingClientRect()
      if (b.width < 1) return
      const k = 330 / b.width
      const box = (r: DOMRect) => `M${((r.left - b.left) * k - 5).toFixed(1)} ${((r.top - b.top) * k).toFixed(1)}h${(r.width * k + 10).toFixed(1)}v${(r.height * k).toFixed(1)}h${(-r.width * k - 10).toFixed(1)}z`
      setNames(all.map((x) => box(x.getBoundingClientRect())).join(''))
    }
    look()
    const ro = new ResizeObserver(look)
    for (const x of [el, ...all]) ro.observe(x)
    return () => ro.disconnect()
  })
  return [ref, names] as const
}

/** «حولك»: the disc, thin lines alone; the marks on it stand where the ornate page's do. */
function Around({ p, place, failed }: { p: MosquesPage; place: { lat: number; lng: number }; failed: boolean }) {
  const { lang } = useI18n()
  const s = TODAY[lang]
  const P = MOSQUES_PREMIUM_TEXT[lang]
  const { compass, selected } = p
  const heading = compass.sensor === 'on' ? compass.heading : null
  const C = 165
  const R = 140
  const rim = R / 330
  const q = screenDeg(qiblaBearing(place), heading)
  const at = (deg: number, r: number) => [C + r * Math.sin((deg * Math.PI) / 180), C - r * Math.cos((deg * Math.PI) / 180)].map((v) => +v.toFixed(2))
  const [qx, qy] = at(q, R)
  const [ax, ay] = at(-18, R)
  const [bx, by] = at(18, R)
  const pct = (v: number) => `${(v * 100).toFixed(2)}%`
  const spot = (d: Dot) => onDisc(ringScale(d.distance), screenDeg(bearingDeg(place, d), heading), rim)
  const [disc, names] = useNames()
  const open = useId().replace(/\W/g, '')
  return (
    <div data-testid="mo-pane-around">
      <div ref={disc} className="mo-disc" role="group" aria-label={P.aroundLabel} data-testid="mo-disc" data-heading={heading == null ? '' : Math.round(heading)}>
        <svg viewBox="0 0 330 330" aria-hidden="true" focusable="false">
          {heading != null && <path className="mo-ahead" d={`M${C} ${C}L${ax} ${ay}A${R} ${R} 0 0 1 ${bx} ${by}Z`} />}
          {names && (
            <mask id={open} maskUnits="userSpaceOnUse" x="0" y="0" width="330" height="330">
              <rect width="330" height="330" fill="#fff" />
              <path d={names} fill="#000" />
            </mask>
          )}
          <g mask={names ? `url(#${open})` : undefined}>
            {RINGS.map((m) => {
              // open at the lower end, where its distance is written on it
              const r = R * ringScale(m)
              const c = 2 * Math.PI * r
              return <circle key={m} className="mo-ring" cx={C} cy={C} r={r.toFixed(2)} strokeDasharray={`${(c - 40).toFixed(1)} 40`} transform={`rotate(${(45 + (20 / c) * 360).toFixed(2)} ${C} ${C})`} />
            })}
            {Array.from({ length: 36 }, (_, i) => {
              const deg = screenDeg(i * 10, heading)
              if (Math.abs(deg - 135) < 9) return null // where «٣ كم» is written
              const [x1, y1] = at(deg, R)
              const [x2, y2] = at(deg, R - (i % 9 ? 4 : 8))
              return <line key={i} className="mo-tick" x1={x1} y1={y1} x2={x2} y2={y2} />
            })}
            <line className="mo-qline" x1={C} y1={C} x2={qx} y2={qy} />
          </g>
          <g transform={`translate(${qx} ${qy})`}>
            <circle className="mo-q" r="9" />
            <rect className="mo-q-k" x="-4" y="-4" width="8" height="8" rx="1" />
            <rect className="mo-q" x="-4" y="-2" width="8" height="1.4" />
          </g>
          <circle className="mo-me" cx={C} cy={C} r="4" />
          <circle className="mo-me-o" cx={C} cy={C} r="10" />
        </svg>
        {RINGS.map((m) => {
          const o = onDisc(ringScale(m), 135, rim)
          return (
            <span key={m} className="mo-ring-l" style={{ left: pct(o.x), top: pct(o.y) }} aria-hidden="true">
              {distanceText(m, lang)}
            </span>
          )
        })}
        {(['n', 'e', 's', 'w'] as const).map((k, i) => {
          const o = onDisc(1, screenDeg(i * 90, heading), 155 / 330)
          return (
            <span key={k} className={`mo-card${k === 'n' ? ' is-n' : ''}`} style={{ left: pct(o.x), top: pct(o.y) }} aria-hidden="true">
              {s.compass[k]}
            </span>
          )
        })}
        {p.dots
          .filter((d) => d.mine || d.jumua || d.id === selected?.id)
          .map((d) => {
            const o = spot(d)
            return (
              <span key={d.id} className={`mo-dot-l${d.mine || d.id === selected?.id ? ' is-named' : ''}`} dir="auto" style={{ left: pct(Math.min(0.78, Math.max(0.22, o.x))), top: pct(o.y) }} aria-hidden="true">
                {nameOf(d, s.unnamedMosque)}
              </span>
            )
          })}
        {p.dots.map((d) => {
          const o = spot(d)
          const on = d.id === selected?.id
          return (
            <button
              key={d.id}
              type="button"
              className={`mo-dot ik-tap${d.mine ? ' is-mine' : ''}${d.jumua ? ' is-jumua' : ''}${on ? ' is-on' : ''}`}
              style={{ left: pct(o.x), top: pct(o.y) }}
              aria-pressed={on}
              aria-label={`${nameOf(d, s.unnamedMosque)}، ${distanceText(d.distance, lang)}`}
              onClick={() => p.select(d.id)}
              data-testid={`mo-dot-${d.id}`}
            >
              <span className="mo-dot-in" aria-hidden="true" />
            </button>
          )
        })}
      </div>
      <ul className="mo-key" aria-hidden="true">
        <li>
          <i className="mo-k is-mine" />
          {P.mine}
        </li>
        <li>
          <i className="mo-k is-jumua" />
          {P.jumua}
        </li>
        <li>
          <i className="mo-k" />
          {s.unnamedMosque}
        </li>
        <li>
          <i className="mo-k is-q" />
          {s.qiblaTitle}
        </li>
        {compass.sensor === 'on' && (
          <li>
            <i className="mo-k is-ahead" />
            {P.ahead}
          </li>
        )}
      </ul>
      <p className="mo-note">{compass.sensor === 'on' ? P.aroundNoteOn : compass.sensor === 'denied' ? s.compassDenied : P.aroundNoteOff}</p>
      {compass.sensor === 'off' && (
        <div className="mo-acts">
          <InkButton kind="line" onClick={() => void compass.start()} testId="mo-compass">
            {s.startCompass}
          </InkButton>
        </div>
      )}
      {selected && (
        <section className="ik-list mo-sel" data-testid="mo-sel">
          <Row m={selected} p={p} on={selected.mine} jumua={selected.jumua} kind={failed ? 'line' : 'fill'} lead onStar={() => p.setMine(selected.mine ? null : selected)} testId="mo-sel-row" />
        </section>
      )}
      {p.top && <Virtue />}
    </div>
  )
}
