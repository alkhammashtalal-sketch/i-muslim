// «السماء في المحراب», the default look of the home (add-on 0072-add255 §2, board HomeFinal2; Talal 26 November 14:19
// «موافق», 14:25 «نضيفها في 1.3.1»), in its own chunk (App.tsx loads it only for this look). Its sections' skins
// (sections/registry.ts): the hero (Hero.tsx), the band with the golden Kaaba (Kaaba.tsx), the next prayer with the
// sun-position glyphs in order B, the question box in its double frame, and «يومك» (tiles, the Name, the day's cards)
// framed by YourDaySkinCtx; then the colophon. Behaviour and data live once: the app's AskCard, Home, YourDay, the day
// clock, the qibla gem's compass. Motion (CLAUDE.md §11 exceptions in Talal's approved board, listed for him): the
// arch's one glint (3.2 s) and the path's drawing (2.4 s, then the sun 1.1 s) on open; the clouds' slow drift; all off
// with reduced motion, and the drift paused at rest and off screen.
import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { langMeta, numberLocale, useI18n } from '../../../i18n'
import { dayTimes, ymdIn } from '../../../daily/prayer'
import { useHijriOffset } from '../../daily/hijri-offset'
import { useDayLine } from '../../daily/day-clock'
import { PlaceSheet, usePlace, usePlaceName } from '../../daily/place'
import { TODAY } from '../../daily/strings-today'
import { duration, fill } from '../../daily/format'
import { openToday } from '../../daily/Screen'
import { sunanLine } from '../../daily/sunan'
import { prayerState } from '../../daily/prayer-state'
import { cardHijri, occasionWhen } from '../occasions'
import { HOME } from '../strings'
import { hadithPath, navigate } from '../../../quran/route'
import { skyWeatherOf, weatherNow, type WeatherNow } from '../sky/weather'
import { creditText } from '../sky/weather-credit'
import { SKY_TEXT } from '../sky/strings'
import { watchIdle } from '../sky/idle'
import { reducedMotion } from '../sky/full/states'
import { SUGGESTIONS } from '../../../config/suggestions'
import { YourDaySkinCtx, type YourDaySkin } from '../sections/context'
import { BrandMarks } from '../../../components/BrandMarks'
import type { LookDef } from '../sections/registry'
import { cardName } from '../yourday/names'
import type { CardId } from '../yourday/model'
import { G, G2, GD, LAP, starPts, glyphRays, type PrayerKey } from './geo'
import { HB, Hero, LapisPattern, type ArchKind, type CrestKind, type HeroData } from './Hero'
import { KaabaMedal } from './Kaaba'
import { TitleBand } from './TitleBand'
import { useFit } from './fit'
import { KINDS, nextOf, phaseOf, skyOf, type Times } from './sunpath'
import type { KaabaState } from './kaaba-state'
import GEO from './geometry.gen.json'
import './mihrab.css'

// add255 §3: the skins of «المخطوطة المذهّبة ١», in their own chunk (codex), loaded only by a look that uses one
const codex = () => import('../codex/Codex1')
const Codex1Hero = lazy(() => codex().then((m) => ({ default: m.Codex1Hero })))
const Codex1Next = lazy(() => codex().then((m) => ({ default: m.Codex1Next })))
const Codex1Ask = lazy(() => codex().then((m) => ({ default: m.Codex1Ask })))
const Codex1Footer = lazy(() => codex().then((m) => ({ default: m.Codex1Footer })))
const CODEX1_HB = 540
type CodexMod = typeof import('../codex/Codex1')
// and of «السماء الممتدّة ١», in theirs (glass)
const glass = () => import('../glass/Sky1')
const Sky1Backdrop = lazy(() => glass().then((m) => ({ default: m.Sky1Backdrop })))
const Sky1Hero = lazy(() => glass().then((m) => ({ default: m.Sky1Hero })))
const Sky1Next = lazy(() => glass().then((m) => ({ default: m.Sky1Next })))
const Sky1Ask = lazy(() => glass().then((m) => ({ default: m.Sky1Ask })))
const Sky1Footer = lazy(() => glass().then((m) => ({ default: m.Sky1Footer })))
const SKY1_HB = 470
type GlassMod = typeof import('../glass/Sky1')
const CODEX_BODY = ['tiles-shamsa', 'name-panel', 'cards-codex1']
const GLASS_BODY = ['tiles-glass', 'name-lapis', 'cards-glass']

const STAND_IN = { lat: 21.4225, lng: 39.8262, timeZone: 'Asia/Riyadh', name: 'مكة المكرمة' }

export type MihrabHeader = { onLang: () => void; onSettings: () => void; langLabel: ReactNode; langAria: string; settingsAria: string; appName: string }

/** A time as the board writes it in the path's labels and the table's cells: the hour and minute, no «ص/م» (the order
 *  of the day says which). The language's digits and clock. */
export function clockOf(d: Date, lang: string, timeZone: string) {
  const parts = new Intl.DateTimeFormat(numberLocale(lang), { hour: 'numeric', minute: '2-digit', timeZone }).formatToParts(d)
  return parts
    .filter((p) => p.type !== 'dayPeriod')
    .map((p) => p.value)
    .join('')
    .trim()
}

export const tempText = (lang: string, c: number) => {
  const n = Math.round(c)
  // one left-to-right isolate, as the qibla's bearing (strings.ts qiblaDegText): the «°» after the number in every script
  return '\u2066' + (n < 0 ? '−' : '') + new Intl.NumberFormat(numberLocale(lang), { maximumFractionDigits: 0 }).format(Math.abs(n)) + '°\u2069'
}

/** The header over the lapis (§2.1): «مسلم» in the centre, «العربية» at the reading's start, the settings at its end. */
function Header({ h, lang }: { h: MihrabHeader; lang: string }) {
  const btnRef = useRef<HTMLSpanElement>(null)
  useFit(btnRef, undefined, [lang])
  return (
    <header className="mh-head">
      <h1 className="mh-brand">
        <span className="wordmark" lang="ar" aria-hidden={lang !== 'ar' || undefined}>
          مسلم
        </span>
        {lang !== 'ar' && <span className="sr-only">{h.appName}</span>}
      </h1>
      <button type="button" className="mh-lang" onClick={h.onLang} aria-label={h.langAria} data-testid="mihrab-lang">
        <span ref={btnRef} className="mh-fit">
          {h.langLabel}
        </span>
      </button>
      <button type="button" className="mh-set" onClick={h.onSettings} aria-label={h.settingsAria} aria-haspopup="dialog" data-testid="mihrab-settings">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#f6ecd2" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" focusable="false">
          <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
          <circle cx="16" cy="7" r="2" />
          <circle cx="10" cy="17" r="2" />
        </svg>
      </button>
    </header>
  )
}

/** gen3.glyph: the sun's place for each prayer. */
export function Glyph({ k, color }: { k: PrayerKey; color: string }) {
  const h = <line x1="3" y1="17" x2="23" y2="17" stroke={color} strokeWidth="1.4" strokeLinecap="round" />
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true" focusable="false" data-glyph={k}>
      {k === 'fajr' && (
        <>
          {h}
          <path d="M8 17a5 5 0 0 1 10 0" fill="none" stroke={color} strokeWidth="1.5" />
          <path d="M13 9.5v-2M7.5 12l-1.4-1.4M18.5 12l1.4-1.4" stroke={color} strokeWidth="1.4" strokeLinecap="round" />
          <path d="M10 21h6" stroke={color} strokeWidth="1.2" strokeLinecap="round" opacity=".6" />
        </>
      )}
      {k === 'dhuhr' && (
        <>
          <circle cx="13" cy="11" r="4.2" fill={color} />
          {glyphRays(13, 11, 6.4, 8.6).map((r, i) => (
            <line key={i} {...r} stroke={color} strokeWidth="1.4" strokeLinecap="round" />
          ))}
        </>
      )}
      {k === 'asr' && (
        <>
          {h}
          <circle cx="17" cy="10" r="3.6" fill={color} />
          {glyphRays(17, 10, 5.6, 7.4, (a) => Math.sin(a) < 0.5).map((r, i) => (
            <line key={i} {...r} stroke={color} strokeWidth="1.3" strokeLinecap="round" />
          ))}
        </>
      )}
      {k === 'maghrib' && (
        <>
          {h}
          <path d="M7 17a6 6 0 0 1 12 0Z" fill={color} />
          <path d="M13 7.5v-2M6.4 10.4L5 9M19.6 10.4L21 9" stroke={color} strokeWidth="1.4" strokeLinecap="round" />
          <path d="M9 21h8" stroke={color} strokeWidth="1.2" strokeLinecap="round" opacity=".6" />
        </>
      )}
      {k === 'isha' && (
        <>
          <path d="M15.5 4.5a7.5 7.5 0 1 0 5 12.8A6.2 6.2 0 0 1 15.5 4.5z" fill={color} />
          <path d="M7 5l.6 1.4L9 7l-1.4.6L7 9l-.6-1.4L5 7l1.4-.6z" fill={color} />
        </>
      )}
    </svg>
  )
}

/** A cell's text that keeps to its cell (§5). */
function Fit({ className, children, lang }: { className: string; children: ReactNode; lang?: string }) {
  const r = useRef<HTMLSpanElement>(null)
  useFit(r, undefined, [children])
  return (
    <span ref={r} className={`${className} mh-fit`} lang={lang}>
      {children}
    </span>
  )
}

/** «الصلاة القادمة» (§2.7): the name, the countdown, the sunan line, then the five cells in order B (Fajr on the left). */
function NextPrayer({ lang, times, now, place, onCity }: { lang: string; times: Times | null; now: Date; place: ReturnType<typeof useDayLine>['place']; onCity: () => void }) {
  const tt = TODAY[lang as keyof typeof TODAY] ?? TODAY.en
  const line = useDayLine()
  const state = useMemo(() => (place && line.today ? prayerState(place, now, line.prefs, line.today) : null), [place, now, line.prefs, line.today])
  const title = cardName('nextPrayer', lang as never)
  if (!place || !state || !times)
    return (
      <section className="mh-sec mh-next" aria-labelledby="mh-next-h" data-testid="mihrab-next">
        <TitleBand title={title} id="mh-next-h" />
        <button type="button" className="mh-btn mh-setcity" onClick={onCity} data-testid="mihrab-set-city">
          <Fit className="mh-btn-t">{tt.setCity}</Fit>
        </button>
      </section>
    )
  const next = state.next.name as PrayerKey
  const when = fill(tt.inDuration, { d: duration(state.next.at.getTime() - now.getTime(), lang as never, tt) })
  const sunan = sunanLine(next, lang as never, false)
  return (
    <section className="mh-sec mh-next" aria-labelledby="mh-next-h" data-testid="mihrab-next">
      <TitleBand title={title} id="mh-next-h" />
      <a className="mh-next-main" href="/today/times" onClick={(e) => (e.preventDefault(), openToday('/today/times'))}>
        <span className="mh-next-name">{tt.prayers[next]}</span> <span className="mh-next-in">{when}</span>
      </a>
      {sunan && <p className="mh-next-sunan">{sunan.text}</p>}
      <div className="mh-table" data-testid="mihrab-table">
        {/* order B in every language: Fajr on the left, Isha the last on the right */}
        <div className="mh-cells" dir="ltr">
          {KINDS.map((k) => (
            <div key={k} className={`mh-cell${k === next ? ' is-next' : ''}`} data-prayer={k} dir={langMeta(lang as never).dir}>
              {k === next && (
                <svg className="mh-cell-lat" aria-hidden="true" focusable="false">
                  <rect width="100%" height="100%" fill="url(#mh-cell-pat)" />
                </svg>
              )}
              <Fit className="mh-cell-name">{tt.prayers[k]}</Fit>
              <span className="mh-cell-g">
                <Glyph k={k} color={k === next ? LAP : '#a67c2e'} />
              </span>
              <Fit className="mh-cell-time">{clockOf(times[k], lang, place.timeZone)}</Fit>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

/** The corner stars of the ask frame (gen3.corner_set). */
const Corners = () => (
  <span className="mh-corners" aria-hidden="true">
    {(['ts', 'te', 'bs', 'be'] as const).map((c) => (
      <svg key={c} className={`mh-corner is-${c}`} width="16" height="16" viewBox="-8 -8 16 16" focusable="false">
        <polygon points={starPts(0, 0, 8)} fill={G} stroke={GD} strokeWidth=".5" />
        <circle r="2.7" fill={LAP} />
      </svg>
    ))}
  </span>
)

/** «اسأل» in its double frame (§2.7): AskCard as it is (its behaviour, its voice session), drawn as the capsule with mic
 *  and send, and one suggested question under it. The same tree in the conversation (dormant), so the voice session
 *  started here goes on. */
export function AskFrame({ children, dormant, onAsk }: { children: ReactNode; dormant: boolean; onAsk: (q: string) => void }) {
  const { lang } = useI18n()
  const q = SUGGESTIONS[lang]?.[0]
  return (
    <div className={`mh-ask${dormant ? ' is-dormant' : ''}`} data-testid="mihrab-ask">
      {!dormant && <Corners />}
      {children}
      {!dormant && q && (
        <button type="button" className="mh-btn mh-chip" onClick={() => onAsk(q)} data-testid="mihrab-ask-chip">
          <Fit className="mh-btn-t">{q}</Fit>
        </button>
      )}
    </div>
  )
}

/** A section round one card of «يومك»: hidden while the card draws nothing (no network yet, out of season), so no
 *  empty band or niche stands on the page. (Measured, not :has(), which WebView 74 and Safari 15 lack.) */
export function Framed({ className, testId, cardSkin, children }: { className: string; testId: string; cardSkin?: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const check = () => {
      const f = el.querySelector('.yd-frame')
      el.hidden = !!f && f.childElementCount === 0
    }
    check()
    const mo = typeof MutationObserver === 'function' ? new MutationObserver(check) : null
    mo?.observe(el, { childList: true, subtree: true })
    return () => mo?.disconnect()
  }, [])
  return (
    <section ref={ref} className={className} data-testid={testId} data-card-skin={cardSkin}>
      {children}
    </section>
  )
}

/** The Name's niche (§2.7): the lobed arch with night inside and the shamsa, round the Name card as «يومك» draws it. */
function Niche({ children }: { children: ReactNode }) {
  const id = 'mh-niche'
  return (
    <Framed className="mh-niche" testId="mihrab-name">
      <svg className="mh-niche-svg" viewBox="0 0 390 401" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <defs>
          <LapisPattern id={`${id}l`} w={390} h={380} />
          <clipPath id={`${id}c`}>
            <path d={GEO.check.nicheCusped} />
          </clipPath>
          <radialGradient id={`${id}g`} cx=".5" cy=".42" r=".5">
            <stop offset="0" stopColor="#f0d58f" stopOpacity=".42" />
            <stop offset="1" stopColor="#f0d58f" stopOpacity="0" />
          </radialGradient>
        </defs>
        <g clipPath={`url(#${id}c)`}>
          <rect width="390" height="380" fill={`url(#${id}l)`} />
          <rect width="390" height="380" fill="rgba(8,20,52,.35)" />
          {(GEO.nicheStars as number[][]).map(([x, y, r, o], i) => (
            <circle key={i} cx={x} cy={y} r={r} fill="#fff" opacity={o} />
          ))}
          <rect width="390" height="380" fill={`url(#${id}g)`} />
        </g>
        <path d={GEO.check.nicheOffset} fill="none" stroke={G2} strokeWidth=".7" />
        <path d={GEO.check.nicheCusped.replace(/ Z$/, '')} fill="none" stroke={G} strokeWidth="1.8" />
      </svg>
      <div className="mh-niche-in">{children}</div>
    </Framed>
  )
}

/** The colophon (§2.7): the band, the disclosure in a narrowing triangle, the rosette, then the app's own marks. */
export function Colophon({ text }: { text: string }) {
  return (
    <div className="mh-colophon" data-testid="mihrab-colophon">
      <div className="mh-orn-band" aria-hidden="true" />
      <p className="mh-colophon-t">{text}</p>
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" focusable="false" className="mh-rosette">
        <polygon points={Array.from({ length: 32 }, (_, i) => { const r = i % 2 === 0 ? 10 : 8; const a = (Math.PI / 16) * i - Math.PI / 2; return `${(10 + r * Math.cos(a)).toFixed(1)},${(10 + r * Math.sin(a)).toFixed(1)}` }).join(' ')} fill={G} />
        <circle cx="10" cy="10" r="7.2" fill="#f3e9d0" stroke={GD} strokeWidth=".7" />
        <circle cx="10" cy="10" r="6" fill="none" stroke={G} strokeWidth=".5" />
      </svg>
      <BrandMarks place="welcome" />
    </div>
  )
}

/** The day's cards in «يومك» framed by this look (§2.7): «يومك»'s tiles under their band, the Name in its niche, every
 *  other card under its surah-header band with its own name; the card itself as «يومك» draws it (only the frame
 *  changes; the qudsi card keeps add225 §1: no chapter heading, book, author or footnote). */
function useYourDaySkin(lang: string, def: LookDef): YourDaySkin | null {
  const { tiles, name, cards } = def.skins
  return useMemo<YourDaySkin | null>(() => {
    if (tiles === 'legacy-yourday' && name === 'legacy-yourday' && cards === 'legacy-yourday') return null
    return {
      tiles: tiles === 'tiles-stars' ? 'line' : undefined,
      frame: (id, card) => {
        if (id === 'shortcuts')
          return tiles === 'tiles-stars' ? (
            <section className="mh-sec mh-tiles" data-testid="mihrab-tiles">
              <TitleBand title={(TODAY[lang as keyof typeof TODAY] ?? TODAY.en).todayTitle} />
              {card}
            </section>
          ) : (
            card
          )
        if (id === 'name') return name === 'name-niche' ? <Niche>{card}</Niche> : card
        if (cards !== 'cards-surah') return card
        return (
          <Framed className="mh-sec mh-card" cardSkin={id} testId={`mihrab-card-${id}`}>
            <TitleBand title={cardName(id as CardId, lang as never)} />
            {card}
          </Framed>
        )
      },
    }
  }, [lang, tiles, name, cards])
}

/** Today's pieces, for a section whose skin is today's own (any skin is selectable per section, registry.ts). */
export type LegacyParts = { hero: ReactNode; next: ReactNode }

export default function MihrabHome({ def, home, header, ask, body, onAsk, legacy }: { def: LookDef; home: boolean; header: MihrabHeader; ask: ReactNode; body: ReactNode; onAsk: (q: string) => void; legacy: LegacyParts }) {
  const { lang, t } = useI18n()
  const dir = langMeta(lang).dir
  const line = useDayLine()
  const [savedPlace, setPlace] = usePlace()
  const place = line.place ?? savedPlace
  const where = place ?? STAND_IN
  const placeName = usePlaceName(place)
  const offset = useHijriOffset()
  const [sheet, setSheet] = useState(false)
  const now = line.now
  const mihrabSkin = useYourDaySkin(lang, def)
  // the codex and glass skins of «يومك» (tiles, the Name, the cards) come with their chunks
  const { tiles: skTiles, name: skName, cards: skCards } = def.skins
  const body3 = [skTiles, skName, skCards]
  const wantsCodexBody = body3.some((x) => CODEX_BODY.includes(x))
  const wantsGlassBody = body3.some((x) => GLASS_BODY.includes(x))
  const [codexMod, setCodexMod] = useState<CodexMod | null>(null)
  const [glassMod, setGlassMod] = useState<GlassMod | null>(null)
  useEffect(() => {
    let alive = true
    if (wantsCodexBody && !codexMod) void codex().then((m) => alive && setCodexMod(m))
    if (wantsGlassBody && !glassMod) void glass().then((m) => alive && setGlassMod(m))
    return () => {
      alive = false
    }
  }, [wantsCodexBody, wantsGlassBody, codexMod, glassMod])
  const skin = useMemo<YourDaySkin | null>(() => {
    const ready = (!wantsCodexBody || codexMod) && (!wantsGlassBody || glassMod)
    if ((!wantsCodexBody && !wantsGlassBody) || !ready) return mihrabSkin
    const three = { tiles: skTiles, name: skName, cards: skCards }
    const cx = codexMod?.codex1Skin(lang, three) ?? null
    const gl = glassMod?.sky1Skin(lang, three) ?? null
    // any skin per section: each section framed by its own skin's module
    const of = (sec: string): YourDaySkin | null => (CODEX_BODY.includes(sec) ? cx : GLASS_BODY.includes(sec) ? gl : mihrabSkin)
    const tilesBy = of(skTiles)
    return {
      tiles: tilesBy?.tiles,
      frame: (id, card) => {
        const by = of(id === 'shortcuts' ? skTiles : id === 'name' ? skName : skCards)
        return by ? by.frame(id, card) : card
      },
    }
  }, [wantsCodexBody, wantsGlassBody, codexMod, glassMod, mihrabSkin, lang, skTiles, skName, skCards])
  const S = def.skins

  // the times: the place's own (the day clock's adhan object), Makkah's while no city is chosen
  const times: Times | null = useMemo(() => {
    if (line.today) return line.today
    return dayTimes(where, ymdIn(now, where.timeZone))
  }, [line.today, where, now])
  const sky = times ? skyOf(times, now) : 'noon'
  const day = times ? phaseOf(times, now) === 'day' : true
  const tt = TODAY[lang] ?? TODAY.en
  const names = tt.prayers as Record<PrayerKey, string>
  const at = useMemo(() => Object.fromEntries(KINDS.map((k) => [k, times ? clockOf(times[k], lang, where.timeZone) : ''])) as Record<PrayerKey, string>, [times, lang, where.timeZone])
  const next = times ? nextOf(times, now) : null
  const data: HeroData | null = times ? { sky, day, times, now, next, names, at } : null

  // the weather line (weather.ts as the sky's: once an hour, only for a chosen city)
  const [wxNow, setWxNow] = useState<WeatherNow | null>(null)
  useEffect(() => {
    if (!place) return setWxNow(null)
    setWxNow(weatherNow(place.lat, place.lng, new Date(), () => setWxNow(weatherNow(place.lat, place.lng))))
  }, [place?.lat, place?.lng]) // eslint-disable-line react-hooks/exhaustive-deps
  const wx = skyWeatherOf(wxNow)
  const st = SKY_TEXT[lang] ?? SKY_TEXT.ar
  const states = creditText(lang).states as Record<string, string>
  const wxName = wx ? (states[wx] ?? st.wx[wx as keyof typeof st.wx]) : null
  const cityLine = place ? placeName : lang === 'ar' ? STAND_IN.name : null
  const top = [cityLine, wxName && wxNow?.temp != null ? `${wxName} ${tempText(lang, wxNow.temp)}` : wxName].filter(Boolean).join(' ✦ ')
  const { disc: hijri, occasion: occ } = useMemo(() => cardHijri(lang, now, offset), [lang, now, offset])
  const gDate = new Intl.DateTimeFormat(numberLocale(lang, { ca: 'gregory' }), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(now)
  const s = HOME[lang]

  // the page around it: the look's name for the CSS (the app's top bar gives way to the hero's own header on the home)
  useEffect(() => {
    const root = document.documentElement
    root.dataset.homeLook = 'mihrab'
    // the hero's own header replaces the app's top bar only when this look's hero is drawn
    if (home && (S.hero.startsWith('mihrab-') || S.hero.startsWith('codex') || S.hero.startsWith('sky1'))) root.dataset.homeMihrab = ''
    else delete root.dataset.homeMihrab
    return () => {
      delete root.dataset.homeLook
      delete root.dataset.homeMihrab
    }
  }, [home, S.hero])

  // the scale: the board's 430 to the column's width; motion only on screen, in front, and not at rest
  const outer = useRef<HTMLDivElement>(null)
  const [s430, setS] = useState(1)
  const [still, setStill] = useState(reducedMotion)
  useLayoutEffect(() => {
    const el = outer.current
    if (!el) return
    const fit = () => {
      const w = el.getBoundingClientRect().width
      if (w > 0) setS(Math.round((w / 430) * 10000) / 10000)
    }
    fit()
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null
    ro?.observe(el)
    return () => ro?.disconnect()
  }, [home])
  useEffect(() => {
    const el = outer.current
    if (!el) return
    let rest = false
    let seen = true
    const push = () => el.classList.toggle('is-paused', rest || !seen || document.visibilityState !== 'visible')
    const stopIdle = watchIdle((r) => {
      rest = r
      push()
    })
    const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver((l) => ((seen = l[l.length - 1]?.isIntersecting ?? true), push())) : null
    io?.observe(el)
    document.addEventListener('visibilitychange', push)
    const mq = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null
    const onMq = () => setStill(!!mq?.matches)
    mq?.addEventListener?.('change', onMq)
    return () => {
      stopIdle()
      io?.disconnect()
      document.removeEventListener('visibilitychange', push)
      mq?.removeEventListener?.('change', onMq)
    }
  }, [home])

  const [kaaba, setKaaba] = useState<{ state: KaabaState; text: string } | null>(null)
  const occRef = useRef<HTMLSpanElement>(null)
  useFit(occRef, undefined, [occ?.occasion.key, lang])

  const date = (
    <div className="mh-date" data-testid="mihrab-date">
      {top && <p className="mh-city">{top}</p>}
      {hijri && (
        <>
          <p className="mh-hday">{hijri.day}</p>
          <p className="mh-hmonth">
            {hijri.month} {hijri.year.replace(/(\S)هـ$/, '$1 هـ')}
          </p>
        </>
      )}
      <p className="mh-gdate">{gDate}</p>
    </div>
  )

  const occEl = occ ? (
    <a className="mh-occ" href={hadithPath(occ.occasion.hadithId)} onClick={(e) => (e.preventDefault(), navigate(hadithPath(occ.occasion.hadithId)))} data-testid="mihrab-occasion">
      <span ref={occRef} className="mh-fit">
        ✦ {s.occ.names[occ.occasion.key]} {occasionWhen(occ.days, s.occ, lang)}
      </span>
    </a>
  ) : null
  const qLabel = (
    <p className={`mh-qlabel is-${kaaba?.state ?? 'off'}`} data-testid="mihrab-kaaba-label" aria-hidden="true">
      {kaaba?.text}
    </p>
  )
  const heroEl =
    S.hero.startsWith('mihrab-') ? (
      <div ref={outer} className="mh-hero" data-testid="mihrab-hero-box" style={{ height: `calc(${HB}px * var(--s) + var(--mh-extra))` }}>
        {data && <Hero data={data} still={still} header={<Header h={header} lang={lang} />} date={date} arch={S.hero.slice(7) as ArchKind} crest={(S.crest.startsWith('crest-') ? S.crest.slice(6) : 'dawn') as CrestKind} />}
      </div>
    ) : S.hero === 'codex1-hero' ? (
      <div ref={outer} className="cx1-hero" data-testid="mihrab-hero-box" style={{ height: `calc(${CODEX1_HB}px * var(--s) + var(--mh-extra))` }}>
        <Suspense fallback={null}>
          <Codex1Hero
            d={{
              header,
              lang,
              city: cityLine,
              weather: wxName && wxNow?.temp != null ? `${wxName} ${tempText(lang, wxNow.temp)}` : wxName,
              hijri,
              gDate,
              occasion: occEl,
              kaaba: <KaabaMedal place={place} lang={lang} onLabel={setKaaba} />,
              kaabaLabel: qLabel,
            }}
          />
        </Suspense>
      </div>
    ) : S.hero === 'sky1-hero' ? (
      <div ref={outer} className="g1-hero" data-testid="mihrab-hero-box" style={{ height: `calc(${SKY1_HB}px * var(--s) + var(--mh-extra))` }}>
        <Suspense fallback={null}>
          <Sky1Hero
            d={{
              header,
              lang,
              city: cityLine,
              temp: wxNow?.temp != null ? tempText(lang, wxNow.temp) : null,
              weather: wxName,
              hijri,
              gDate,
              occasion: occEl,
              kaaba: <KaabaMedal place={place} lang={lang} onLabel={setKaaba} />,
              kaabaLabel: qLabel,
            }}
          />
        </Suspense>
      </div>
    ) : S.hero === 'none' ? null : (
      legacy.hero
    )
  const bandEl =
    S.band === 'band-kaaba' ? (
      <>
        <div className="mh-bandrow">
          <div className="mh-goldbar" aria-hidden="true" />
          <div className="mh-orn" aria-hidden="true" />
          <div className="mh-goldline" aria-hidden="true" />
          <div className="mh-medal-at">
            <KaabaMedal place={place} lang={lang} onLabel={setKaaba} />
          </div>
        </div>
        <div className="mh-body-top">
          {qLabel}
          {occEl}
        </div>
      </>
    ) : null
  const nextEl =
    S.next === 'next-glyphs' ? (
      <NextPrayer lang={lang} times={line.today} now={now} place={place} onCity={() => setSheet(true)} />
    ) : S.next === 'next-glass-arc' ? (
      <Suspense fallback={null}>
        <Sky1Next lang={lang} times={line.today} now={now} onCity={() => setSheet(true)} />
      </Suspense>
    ) : S.next === 'next-gilded' ? (
      <Suspense fallback={null}>
        <Codex1Next lang={lang} times={line.today} now={now} onCity={() => setSheet(true)} />
      </Suspense>
    ) : (
      legacy.next
    )
  const bodyEl = skin ? <YourDaySkinCtx.Provider value={skin}>{body}</YourDaySkinCtx.Provider> : body

  return (
    <div className={`mh-page${S.base === 'paper' ? ' is-paper' : ''}${S.footer === 'footer-colophon' || S.footer === 'footer-codex' || S.footer === 'footer-glass' ? ' has-colophon' : ''}${S.base === 'sky-page' ? ' is-skyall' : ''}`} dir={dir} data-look={def.id} data-hero={S.hero} data-base={def.base} data-skins={Object.values(S).join(' ')} data-testid="mihrab-home" style={{ ['--s' as string]: s430 } as CSSProperties}>
      {home && S.base === 'sky-page' && (
        <Suspense fallback={null}>
          <Sky1Backdrop sky={sky} />
        </Suspense>
      )}
      {home && (
        <>
          {heroEl}
          {bandEl}
          {nextEl}
        </>
      )}
      {S.ask === 'ask-capsule' ? (
        <AskFrame dormant={!home} onAsk={onAsk}>
          {ask}
        </AskFrame>
      ) : S.ask === 'ask-glass' ? (
        <Suspense fallback={ask}>
          <Sky1Ask dormant={!home}>{ask}</Sky1Ask>
        </Suspense>
      ) : S.ask === 'ask-codex1' ? (
        <Suspense fallback={ask}>
          <Codex1Ask dormant={!home}>{ask}</Codex1Ask>
        </Suspense>
      ) : (
        ask
      )}
      {home && (
        <>
          {(S.ask === 'ask-capsule' || S.ask === 'ask-codex1' || S.ask === 'ask-glass') && <div className={`mh-orn-band${S.ask === 'ask-codex1' ? ' is-codex1' : S.ask === 'ask-glass' ? ' is-glass' : ''}`} aria-hidden="true" />}
          <div className="mh-body">{bodyEl}</div>
          {S.footer === 'footer-colophon' && <Colophon text={t.footer} />}
          {S.footer === 'footer-glass' && (
            <Suspense fallback={null}>
              <Sky1Footer text={t.footer} />
            </Suspense>
          )}
          {S.footer === 'footer-codex' && (
            <Suspense fallback={null}>
              <Codex1Footer text={t.footer} />
            </Suspense>
          )}
          {/* the lattice the next prayer's gilded cell takes (one pattern for the page) */}
          <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: 'absolute' }}>
            <defs>
              <pattern id="mh-cell-pat" patternUnits="userSpaceOnUse" width="22" height="22">
                {[0, 22].flatMap((x) => [0, 22].map((y) => <polygon key={`${x}-${y}`} points={starPts(x, y, 10.34)} fill="rgba(255,250,236,.18)" stroke="rgba(143,106,38,.35)" strokeWidth=".6" />))}
              </pattern>
            </defs>
          </svg>
        </>
      )}
      {sheet && (
        <PlaceSheet
          open={sheet}
          onClose={() => setSheet(false)}
          onPick={(p) => {
            setPlace(p)
            setSheet(false)
          }}
        />
      )}
    </div>
  )
}
