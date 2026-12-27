// «القبلة» in the premium design (relay/w1/topics/qibla-premium.md B20 and its addendum 15 Dec 01:10;
// web/src/v2/polish/qibla), behind VITE_POLISH_QIBLA:
//   - off (the switch unset, as here), the screen renders exactly as on ramadan-148 (9f733fd67) and the phone's plan is
//     the same with the new alerts given: every branch reads the switch where it is written, the chunk only lazily;
//   - the compass is the very component (Qibla.tsx Compass, DialArt, KaabaArt), daily/qibla.ts untouched;
//   - the distance (haversine, to 10 km, none under 2 km) and the declination (declination(), to a degree, east or west)
//     for Riyadh, Jakarta and London;
//   - the Sun over the Kaaba: 28 May 2027 12:17:56 and 16 July 2027 12:26:46 Makkah time (ephem, the spec) within a
//     minute, the heights 89.97° and 89.94°, and astronomy-engine's Sun at those moments; the line under 10°;
//   - «ذكّرني قبلها»: its id range, the evening and the ten minutes, none for a moment not seen; the 64: every adhan and
//     suhoor alert of the plan without them stays with them, only the farthest others leave, never over 64;
//   - the new words in all 32 languages, the packs' own block after «المساجد»'s; the images byte for byte, registered.
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { beforeArList } from './ar-list-1225'

class MemStorage {
  m = new Map<string, string>()
  getItem = (k: string) => this.m.get(k) ?? null
  setItem = (k: string, v: string) => void this.m.set(k, String(v))
  removeItem = (k: string) => void this.m.delete(k)
  clear = () => this.m.clear()
  key = (i: number) => [...this.m.keys()][i] ?? null
  get length() {
    return this.m.size
  }
}
const store = new MemStorage()
vi.stubGlobal('localStorage', store)
vi.stubGlobal('sessionStorage', new MemStorage())
vi.stubGlobal('location', new URL('https://example.invalid/today/qibla'))

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const sha = (b: string | Buffer) => createHash('sha256').update(b).digest('hex')
const QDIR = 'web/src/v2/polish/qibla'

const BASE = '9f733fd67'
const TMP = path.join(ROOT, 'web/.qibla140-base')
fs.mkdirSync(TMP, { recursive: true })
{
  const f = 'web/src/v2/daily/Qibla.tsx'
  const dir = path.dirname(path.join(ROOT, f))
  const src = execFileSync('git', ['show', `${BASE}:${f}`], { cwd: ROOT, encoding: 'utf8' }).replace(/(from |import\(|import )'(\.{1,2}\/[^']+)'/g, (_, k, rel) => `${k}'${path.resolve(dir, rel)}'`)
  fs.writeFileSync(path.join(TMP, 'Qibla.tsx'), `import React from 'react'\n${src}`)
}
afterAll(() => fs.rmSync(TMP, { recursive: true, force: true }))

const { createElement: h } = await import('../../web/node_modules/react')
const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')
const { I18nContext, STRINGS } = await import('../../web/src/i18n')
const TODAY_AR = (await import('../../web/src/v2/daily/strings-today')).TODAY.ar
const { Qibla } = await import('../../web/src/v2/daily/Qibla')
const QiblaB = (await import('../../web/.qibla140-base/Qibla')).Qibla
const QiblaPremium = (await import('../../web/src/v2/polish/qibla/QiblaPremium')).default
const { QiblaDial } = await import('../../web/src/v2/polish/qibla/QiblaDial')
const S = await import('../../web/src/v2/polish/qibla/qibla-sun')
const R = await import('../../web/src/v2/polish/qibla/qibla-reminder')
const Prefs = await import('../../web/src/v2/polish/qibla/qibla-remind-prefs')
const { qiblaAlertsNow } = await import('../../web/src/v2/polish/qibla/qibla-remind-device')
const { QIBLA_PREMIUM_TEXT } = await import('../../web/src/v2/polish/qibla/strings-qibla-premium')
const { declination, qiblaBearing } = await import('../../web/src/daily/qibla')
const { savePlace } = await import('../../web/src/daily/location')
const { planAlerts, IOS_PENDING_LIMIT, ALL_KINDS, alertId } = await import('../../web/src/native/bells')
const { reschedule, TEST_ID } = await import('../../web/src/native/notify')
const { ALERT_KEYS } = await import('../../web/src/storage/erase')
const { LANG_REGISTRY, PACK_LANGS } = await import('../../shared/langs')
const { FLAG_TABLES, dropFlagTables } = await import('../../web/flag-packs')
const AE = await import('../../web/node_modules/astronomy-engine')
type NotifyApi = import('../../web/src/native/notify').NotifyApi
type Lang = keyof typeof STRINGS

const ctxI18n = (lang: Lang) => ({ lang, t: STRINGS[lang], content: lang, world: null })
const render = (lang: Lang, node: unknown) => renderToStaticMarkup(h(I18nContext.Provider, { value: ctxI18n(lang) }, node as never))
const decode = (s: string) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, x) => String.fromCodePoint(parseInt(x, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
/** The code without its comments (which say what is not done). */
const code = (f: string) => read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')

const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh' }
const JAKARTA = { lat: -6.2088, lng: 106.8456, timeZone: 'Asia/Jakarta' }
const LONDON = { lat: 51.5072, lng: -0.1276, timeZone: 'Europe/London' }
const LOS_ANGELES = { lat: 34.0522, lng: -118.2437, timeZone: 'America/Los_Angeles' }
const NOW = new Date('2026-12-15T06:00:00Z')
const BELLS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']
/** The spec's moments (ephem), Makkah time = UTC + 3. */
const MAY = Date.parse('2027-05-28T12:17:56+03:00')
const JULY = Date.parse('2027-07-16T12:26:46+03:00')

beforeEach(() => {
  store.clear()
  Prefs.resetQiblaRemindCache()
})

describe('off: the screen and the alerts as they were (ramadan-148)', () => {
  it('every branch reads VITE_POLISH_QIBLA === "on" where it is written; the premium chunk only lazily', () => {
    const src = read('web/src/v2/daily/Qibla.tsx')
    expect(src).toContain("const Premium = import.meta.env.VITE_POLISH_QIBLA === 'on' ? lazy(() => import('../polish/qibla/QiblaPremium')) : null")
    expect(src).toContain("if (import.meta.env.VITE_POLISH_QIBLA === 'on' && Premium)")
    const notify = read('web/src/native/notify.ts')
    const device = read('web/src/native/device.ts')
    for (const s of [notify, device, src]) {
      const uses = s.match(/import\.meta\.env\.VITE_POLISH_QIBLA[^\n]*/g) ?? []
      expect(uses.length).toBeGreaterThan(0)
      for (const u of uses) expect(u).toMatch(/^import\.meta\.env\.VITE_POLISH_QIBLA === 'on'/)
    }
    expect(notify).toContain("const qiblaOn = import.meta.env.VITE_POLISH_QIBLA === 'on' && !!ctx.qibla?.length")
    expect(notify).toMatch(/import\.meta\.env\.VITE_POLISH_QIBLA === 'on' && qiblaOn\n\s*\? \(await import\('\.\.\/v2\/polish\/qibla\/qibla-reminder'\)\)\.qiblaBudget/)
    expect(device).toMatch(/import\.meta\.env\.VITE_POLISH_QIBLA === 'on'\n\s*\? await import\('\.\.\/v2\/polish\/qibla\/qibla-remind-device'\)/)
    // only a type crosses statically (erased); nothing else of the app reaches the premium files
    expect(notify).toContain("import type { QiblaAlert } from '../v2/polish/qibla/qibla-reminder'")
    const hits = execFileSync('git', ['grep', '-lE', "(from |import\\()'[^']*polish/qibla", '--', 'web/src'], { cwd: ROOT, encoding: 'utf8' }).trim().split('\n')
    expect(hits.filter((f) => /\.tsx?$/.test(f) && !f.startsWith(`${QDIR}/`)).sort()).toEqual(
      // (and the same page in «حبر» and its dial, in a chunk of its own behind both switches; the mosques' page there reads its words beside them; in-style.tsx a type alone)
      ['web/src/native/device.ts', 'web/src/native/notify.ts', 'web/src/theme/mosques/MosquesInk.tsx', 'web/src/theme/qibla/DialInk.tsx', 'web/src/theme/qibla/QiblaInk.tsx', 'web/src/v2/daily/Qibla.tsx', 'web/src/v2/in-style.tsx'],
    )
    expect(read('web/src/v2/in-style.tsx').match(/^import (?!type )[^\n]*polish\/qibla/gm)).toBeNull()
    expect(code('web/src/v2/daily/Qibla.tsx')).not.toMatch(/^import [^\n]*polish\/qibla/m)
  })
  it('the base file differs only by the branch and the compass\'s export', () => {
    const base = execFileSync('git', ['show', `${BASE}:web/src/v2/daily/Qibla.tsx`], { cwd: ROOT, encoding: 'utf8' })
    const strip = (s: string) =>
      s
        .replace("import { lazy, memo, Suspense, useEffect, useId, useRef, useState } from 'react'", "import { memo, useEffect, useId, useRef, useState } from 'react'")
        .replace(/\n\/\/ «القبلة» in the premium design[\s\S]*?\nfunction QiblaScreen\(\) \{/, '\nexport function Qibla() {')
        .replace("import { InStyle } from '../in-style'\n", '')
        .replace('export function Compass({ bearing, heading, aligned }', 'function Compass({ bearing, heading, aligned }')
        .replace('export const KaabaArt = memo(', 'const KaabaArt = memo(')
        // near the Kaaba the direction is not enough, and the page says so (daily/near-kaaba.ts, play-location-1227.test.ts: 27 December 2026)
        .replace("import { nearKaaba, nearKaabaText } from '../../daily/near-kaaba'\n", '')
        .replace(/            \{place && nearKaaba\(place\) && \(\n[\s\S]*?\n            \)\}\n/, '')
    expect(strip(read('web/src/v2/daily/Qibla.tsx'))).toBe(base)
  })
  it('daily/qibla.ts and native/heading.ts byte for byte as on ramadan-148', () => {
    for (const f of ['web/src/daily/qibla.ts', 'web/src/native/heading.ts', 'web/src/native/haptics.ts', 'web/src/v2/daily/strings-today.ts'])
      // (strings-today.ts but for one line more, the calendar's note outside the Kingdom: 24 December 2026, item 5; and the words of the
      // reading critic's list, ar-list-1225.ts)
      expect(beforeArList(f, read(f)).replace(/^  countryLine: .*\n/gm, ''), f).toBe(execFileSync('git', ['show', `${BASE}:${f}`], { cwd: ROOT, encoding: 'utf8' }))
  })
  it('daily/place.tsx: the place and the sheet that asks for it as on ramadan-148, but for the cities\' own names (al-Quds one entry with no code beside it: 25 December 2026; found by two more spellings: 26 December)', () => {
    const f = 'web/src/v2/daily/place.tsx'
    const was = execFileSync('git', ['show', `${BASE}:${f}`], { cwd: ROOT, encoding: 'utf8' })
    const part = (s: string, from: string, to?: string) => {
      expect(s.split(from).length, from).toBe(2)
      return s.slice(s.indexOf(from), to ? s.indexOf(to, s.indexOf(from)) : undefined)
    }
    const known: [string, string][] = [
      ['oneEntry(searchCities(rows, q, 30, (r) => typedNames(r, lang)), lang)', 'searchCities(rows, q, 30, (r) => localCityName(r, lang))'],
      [' nameLang: lang, nameEd: NAMES_EDITION[lang],', ' nameLang: lang,'],
      [
        `                  {underCity(r, lang) && (
                    <span className="dt-city-sub" dir="ltr">
                      {underCity(r, lang)}
                    </span>
                  )}
`,
        `                  <span className="dt-city-sub" dir="ltr">
                    {r[0] !== cityName(r, lang) ? \`\${r[0]} · \` : ''}
                    {r[4]}
                  </span>
`,
      ],
    ]
    let sheet = part(read(f), 'export function PlaceSheet(')
    for (const [now, before] of known) {
      expect(sheet.split(now).length, now).toBe(2)
      sheet = sheet.replace(now, () => before)
    }
    expect(sheet).toBe(part(was, 'export function PlaceSheet('))
    for (const [from, to] of [['const EVENT =', 'type CityFile'], ['export async function nearestCity(', '/** A picked city'], ['export function nearRow(', '/** A saved name in Latin']] as const) expect(part(read(f), from, to), from).toBe(part(was, from, to))
    expect(read(f)).not.toMatch(/POLISH_QIBLA|polish\/qibla/)
  })
  for (const lang of ['ar', 'en', 'ur'] as Lang[])
    it(`${lang}: the screen renders the same markup as on ramadan-148, with and without a place, the switch saved on`, () => {
      expect(render(lang, h(Qibla))).toBe(render(lang, h(QiblaB)))
      savePlace({ ...RIYADH, source: 'city', name: 'الرياض' })
      Prefs.saveQiblaRemind({ on: true })
      expect(render(lang, h(Qibla))).toBe(render(lang, h(QiblaB)))
      expect(render(lang, h(Qibla))).not.toContain('qp-')
    })
})

describe('the compass is the approved one, its rules daily/qibla.ts\'s', () => {
  it('the premium screen draws Qibla.tsx\'s own Compass (DialArt, KaabaArt), never a copy; Gemini never draws the Kaaba', () => {
    const src = code(`${QDIR}/QiblaPremium.tsx`)
    expect(src).toContain("import { Compass } from '../../daily/Qibla'")
    expect(src).toContain('<Compass bearing={bearing} heading={heading ?? 0} aligned={aligned} />')
    // the new face (QiblaDial.tsx) takes the Kaaba from Qibla.tsx, never draws its own, and never copies the October dial
    for (const f of fs.readdirSync(path.join(ROOT, QDIR)).filter((x) => /\.tsx?$/.test(x))) expect(code(`${QDIR}/${f}`), f).not.toMatch(/function KaabaArt|const KaabaArt|DialArt|viewBox="-14 0 348 356"|x="-7\.5" y="-7\.5"/)
    expect(code(`${QDIR}/QiblaDial.tsx`)).toContain("import { KaabaArt } from '../../daily/Qibla'")
    expect(code(`${QDIR}/QiblaDial.tsx`)).toContain('<KaabaArt id={id} />')
    // the one image is the night sky behind it (the third look: qibla_sky.jpg and qibla_sun.jpg are not used)
    expect(fs.readdirSync(path.join(ROOT, `${QDIR}/art`)).sort()).toEqual(['qibla_night.jpg'])
  })
  it('the glow on facing and the one light tap, armed again past 8°, as the screen\'s', () => {
    const src = code(`${QDIR}/QiblaPremium.tsx`)
    expect(src).toContain("const aligned = sensor === 'on' && turn != null && Math.abs(turn) < 5")
    expect(src).toContain('} else if (Math.abs(turn) > 8) armed.current = true')
    expect(src).toContain('tapLight()')
    const css = read(`${QDIR}/qibla-premium.css`)
    expect(css).toMatch(/\.qp\.is-ok \.qp-dial \.dt-compass \{\s*filter: drop-shadow\(0 0 14px rgba\(240, 205, 120, 0\.7\)\)/)
    expect(css).toMatch(/\.qp-dial \.dt-compass \{[^}]*transition: filter 200ms ease-out;/)
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{[^@]*\.qp-dial \.dt-compass,/)
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.qp \.qd \.qd-glow \{\s*animation: none;/)
    // every rule under the premium root (.qp), so a sibling style («حبر», data-style) can come beside it untouched
    const sels = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(?:^|[}\n])\s*([^{}@;]+?)\s*\{/g)].map((m) => m[1].trim()).filter((x) => !/^(from|to|\d)/.test(x))
    expect(sels.length).toBeGreaterThan(60)
    for (const sel of sels) for (const one of sel.split(',')) expect(one.trim(), sel).toMatch(/^(\.has-v2-nav |\[dir='ltr'\] )?\.qp([ .\[]|$)/)
    expect(src).toContain("className={`dt-screen pe pe-enter qp${aligned ? ' is-ok' : ''}")
  })
  it('the sensor: the screen\'s own start (native heading in the iOS app, the permission, the two events, 2 s, the accuracy)', () => {
    const hook = code(`${QDIR}/use-qibla-sensor.ts`)
    const screen = code('web/src/v2/daily/Qibla.tsx')
    for (const s of ["await import('../../../native/heading')", 'if (isNative() && !isAndroid())', 'askCompassPermission()', "if (perm === 'denied') return setSensor('denied')", 'take(trueFromAndroidAlpha(e.alpha))', 'take(trueFromIosHeading(h, placeRef.current ?? place))', 'if (ev.webkitCompassAccuracy != null) setAccuracy(ev.webkitCompassAccuracy)', 'setAccuracy(r.accuracy)', '}, 2000)'])
      expect(hook, s).toContain(s)
    for (const s of ['askCompassPermission()', 'take(trueFromAndroidAlpha(e.alpha))', 'if (ev.webkitCompassAccuracy != null) setAccuracy(ev.webkitCompassAccuracy)', '}, 2000)']) expect(screen, s).toContain(s)
  })
  it('every existing text of the screen is on the premium one', () => {
    const src = code(`${QDIR}/QiblaPremium.tsx`)
    for (const k of ['qiblaTitle', 'turnRight', 'turnLeft', 'facing', 'headingNow', 'holdFlat', 'calibrate', 'noSensor', 'startCompass', 'compassDenied', 'accuracyTitle', 'accuracy', 'privacyQibla', 'auto', 'changePlace', 'placeTitle', 'useMyLocation', 'searchCity'])
      expect(src, k).toMatch(new RegExp(`\\bs\\.${k}\\b`))
    expect(src).toContain('<PlaceSheet')
    // «٢٤٤° من الشمال» is the compass's own, in its middle and its label (Qibla.tsx fromNorth, fromNorthShort)
    expect(read('web/src/v2/daily/Qibla.tsx')).toContain('aria-label={`${s.compassLabel}: ${fill(s.fromNorth, { d: deg })}`}')
  })
})

describe('the tiles: the distance and the declination', () => {
  it('Riyadh, Jakarta, London: haversine to the Kaaba, to the nearest 10 km', () => {
    expect(S.KAABA).toEqual({ lat: 21.4225, lng: 39.8262 })
    expect(S.distanceKm(RIYADH)).toBeCloseTo(790.3, 1)
    expect(S.kaabaKm(RIYADH)).toBe(790)
    expect(S.kaabaKm(JAKARTA)).toBe(7920)
    expect(S.kaabaKm(LONDON)).toBe(4790)
    // under 2 km: hidden (at the Haram); 2 km and over: shown
    expect(S.kaabaKm({ lat: 21.4225, lng: 39.83 })).toBeNull()
    // 2 to 5 km rounds to 0: hidden, never «٠ كم» (the review of 15 Dec)
    expect(S.kaabaKm({ lat: 21.4225 + 0.019, lng: 39.8262 })).toBeNull()
    expect(S.kaabaKm({ lat: 21.4225 + 0.044, lng: 39.8262 })).toBeNull()
    expect(S.kaabaKm({ lat: 21.4225 + 0.046, lng: 39.8262 })).toBe(10)
    expect(S.kaabaKm({ lat: 21.4225 + 0.05, lng: 39.8262 })).toBe(10)
    // the same as the spherical law of cosines on the same sphere
    for (const p of [RIYADH, JAKARTA, LONDON]) {
      const D = Math.PI / 180
      const c = Math.acos(Math.sin(p.lat * D) * Math.sin(21.4225 * D) + Math.cos(p.lat * D) * Math.cos(21.4225 * D) * Math.cos((39.8262 - p.lng) * D))
      expect(S.distanceKm(p)).toBeCloseTo(6371.0088 * c, 6)
    }
  })
  it('the declination: declination() as it is, rounded, east or west', () => {
    const when = new Date('2026-12-15T00:00:00Z')
    const got = [RIYADH, JAKARTA, LONDON].map((p) => declination(p, when))
    // WMM2025 (magvar) on 15 Dec 2026: Riyadh 3.09° east, Jakarta 0.65° east, London 1.24° east
    expect(got.map((x) => Math.round(x * 100) / 100)).toEqual([3.09, 0.65, 1.24])
    expect(S.declinationTile(got[0])).toEqual({ d: 3, side: 'east' })
    expect(S.declinationTile(got[1])).toEqual({ d: 1, side: 'east' })
    expect(S.declinationTile(got[2])).toEqual({ d: 1, side: 'east' })
    expect(S.declinationTile(-7.6)).toEqual({ d: 8, side: 'west' })
    expect(S.declinationTile(0.4)).toEqual({ d: 0, side: null })
    expect(S.declinationTile(-0.4)).toEqual({ d: 0, side: null })
    console.log(`declination 15 Dec 2026: Riyadh ${got[0].toFixed(2)}, Jakarta ${got[1].toFixed(2)}, London ${got[2].toFixed(2)}; distance Riyadh ${S.distanceKm(RIYADH).toFixed(1)}, Jakarta ${S.distanceKm(JAKARTA).toFixed(1)}, London ${S.distanceKm(LONDON).toFixed(1)} km`)
  })
  it('the screen: «٧٩٠ كم · بينك وبين مكة» and «٣° شرقًا · فرق البوصلة، مصحَّح تلقائيًا» for Riyadh', () => {
    savePlace({ ...RIYADH, source: 'city', name: 'الرياض' })
    const out = decode(render('ar', h(QiblaPremium)))
    expect(out).toMatch(/data-testid="qp-distance"[^]*?<b>٧٩٠ كم<\/b><i>بينك وبين مكة<\/i>/)
    expect(out).toMatch(/data-testid="qp-declination"[^]*?<b>٣° شرقًا<\/b><i>فرق البوصلة، مصحَّح تلقائيًا<\/i>/)
    const en = decode(render('en', h(QiblaPremium)))
    expect(en).toContain('<b>790 km</b><i>Between you and Makkah</i>')
    // at the Haram: no distance tile
    savePlace({ lat: 21.4226, lng: 39.8263, timeZone: 'Asia/Riyadh', source: 'city', name: 'مكة' })
    expect(render('ar', h(QiblaPremium))).not.toContain('qp-distance')
  })
})

describe('«بلا بوصلة: الشمس فوق الكعبة»', () => {
  it('28 May 2027 12:17:56 and 16 July 2027 12:26:46 Makkah time (ephem), within a minute; heights 89.97° and 89.94°', () => {
    const [a, b] = S.sunOverKaaba(Date.parse('2027-01-01T00:00:00Z'), 2)
    console.log(`computed ${new Date(a.at + 3 * 3_600_000).toISOString().slice(0, 19)} (${a.height.toFixed(3)}°) and ${new Date(b.at + 3 * 3_600_000).toISOString().slice(0, 19)} (${b.height.toFixed(3)}°) Makkah; expected 2027-05-28T12:17:56 (89.97°) and 2027-07-16T12:26:46 (89.94°)`)
    expect(Math.abs(a.at - MAY)).toBeLessThanOrEqual(60_000)
    expect(Math.abs(b.at - JULY)).toBeLessThanOrEqual(60_000)
    expect(a.day).toEqual({ y: 2027, m: 5, d: 28 })
    expect(b.day).toEqual({ y: 2027, m: 7, d: 16 })
    expect(a.height).toBeCloseTo(89.97, 2)
    expect(b.height).toBeCloseTo(89.94, 2)
  })
  it('astronomy-engine agrees: the Sun\'s height over the Kaaba at both moments above 89.9°, and highest that day', () => {
    const obs = new AE.Observer(S.KAABA.lat, S.KAABA.lng, 300)
    const alt = (ms: number) => {
      const eq = AE.Equator(AE.Body.Sun, new Date(ms), obs, true, true)
      return AE.Horizon(new Date(ms), obs, eq.ra, eq.dec).altitude
    }
    for (const at of [MAY, JULY]) {
      expect(alt(at)).toBeGreaterThan(89.9)
      // the day before and after, at their noon, it is lower
      expect(alt(at - 86_400_000)).toBeLessThan(alt(at))
      expect(alt(at + 86_400_000)).toBeLessThan(alt(at))
    }
    const [a, b] = S.sunOverKaaba(Date.parse('2027-01-01T00:00:00Z'), 2)
    expect(alt(a.at)).toBeGreaterThan(89.9)
    expect(alt(b.at)).toBeGreaterThan(89.9)
  })
  it('the next two from any day: in order, after now, two a year (late May, mid July)', () => {
    const fromNow = S.sunOverKaaba(NOW.getTime(), 2)
    expect(fromNow.map((m) => m.at)).toEqual([a0(fromNow[0].at), a0(fromNow[1].at)])
    expect(Math.abs(fromNow[0].at - MAY)).toBeLessThanOrEqual(60_000)
    expect(Math.abs(fromNow[1].at - JULY)).toBeLessThanOrEqual(60_000)
    // just after the May moment: July, then May 2028
    const after = S.sunOverKaaba(MAY + 60_000, 2)
    expect(Math.abs(after[0].at - JULY)).toBeLessThanOrEqual(60_000)
    expect(after[1].day.y).toBe(2028)
    expect(after[1].day.m).toBe(5)
    // across years they stay on 27–28 May and 15–16 July
    for (const y of [2026, 2028, 2029, 2030]) {
      const [m1, m2] = S.sunOverKaaba(Date.UTC(y, 0, 1), 2)
      expect([m1.day.m, m2.day.m]).toEqual([5, 7])
      expect([27, 28, 29]).toContain(m1.day.d)
      expect([15, 16, 17]).toContain(m2.day.d)
    }
  })
  it('shown on the card in the phone\'s time zone, to the nearest minute', () => {
    savePlace({ ...RIYADH, source: 'city', name: 'الرياض' })
    const out = decode(render('ar', h(QiblaPremium)))
    // the test runs in the machine's zone: what the card writes is that zone's
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    const t = (ms: number) => new Intl.DateTimeFormat('ar-u-nu-arab', { timeZone: tz, hour: 'numeric', minute: '2-digit' }).format(new Date(S.toMinute(ms)))
    expect(out).toContain('data-testid="qp-moment-0"')
    expect(out).toContain('<span class="qp-mo-k">القادم:</span>')
    expect(out).toContain('<span class="qp-mo-k">وبعدها:</span>')
    expect(out).toContain(t(S.sunOverKaaba(Date.now(), 1)[0].at).replace(/\s/g, ' ').slice(0, 4))
    expect(out).not.toContain('بتوقيت مكة')
  })
  it('the Sun under 10° at the reader\'s place then: «لا تُرى الشمس عندك في هذا الوقت»', () => {
    // its height is 90° less the arc from the Kaaba (the Sun is over it)
    for (const p of [RIYADH, JAKARTA, LONDON, LOS_ANGELES]) {
      const arc = S.distanceKm(p) / 6371.0088 / (Math.PI / 180)
      expect(S.sunHeight(p, MAY)).toBeCloseTo(90 - arc, 0)
    }
    expect(S.sunSeen(RIYADH, MAY)).toBe(true)
    expect(S.sunSeen(LONDON, MAY)).toBe(true)
    expect(S.sunSeen(JAKARTA, MAY)).toBe(true)
    expect(S.sunSeen(LOS_ANGELES, MAY)).toBe(false) // 02:18 at night there
    expect(S.LOW_SUN_DEG).toBe(10)
    savePlace({ ...LOS_ANGELES, source: 'city', name: 'Los Angeles' })
    const out = decode(render('ar', h(QiblaPremium)))
    expect(out).toContain('data-testid="qp-unseen-0"')
    expect(out).toContain('لا تُرى الشمس عندك في هذا الوقت')
    savePlace({ ...RIYADH, source: 'city', name: 'الرياض' })
    expect(render('ar', h(QiblaPremium))).not.toContain('qp-unseen')
  })
  it('no place: the place card with «استعمل موقعي» and «ابحث عن مدينة», the Sun\'s card in Makkah time', () => {
    const out = decode(render('ar', h(QiblaPremium)))
    expect(out).toContain('data-testid="qp-noplace"')
    expect(out).toContain('حدّد مكانك لنحسب القبلة')
    expect(out).toContain('استعمل موقعي')
    expect(out).toContain('ابحث عن مدينة')
    expect(out).toContain('data-testid="qp-sun"')
    expect(out).toContain('بتوقيت مكة')
    const t = new Intl.DateTimeFormat('ar-u-nu-arab', { timeZone: 'Asia/Riyadh', hour: 'numeric', minute: '2-digit' }).format(new Date(S.toMinute(S.sunOverKaaba(Date.now(), 1)[0].at)))
    expect(out).toContain(t.split(' ')[0])
    expect(out).not.toContain('qp-compass-card')
    // the sheet: the Sun's row only (addendum 15 Dec 01:55 §5), and the privacy line
    expect(out).not.toContain('qp-distance')
    expect(out).not.toContain('لدقة أكثر')
    expect(out).toContain('اتجاه القبلة يُحسب على جهازك من موقعك، ولا يصلنا.')
  })
})
const a0 = (x: number) => x

describe('«ذكّرني قبلها»: the alerts, their ids and the 64', () => {
  const text = { title: 'الشمس فوق الكعبة', eve: (at: number) => `eve ${at}`, ten: 'ten' }
  it('off by default; the evening before at 20:00 on the phone\'s clock and ten minutes before', () => {
    expect(Prefs.loadQiblaRemind()).toEqual({ on: false })
    expect(R.qiblaAlerts({ on: false, now: NOW, place: RIYADH, text })).toEqual([])
    const al = R.qiblaAlerts({ on: true, now: NOW, place: RIYADH, text })
    expect(al).toHaveLength(4)
    const [eve, ten] = al
    const m = new Date(S.sunOverKaaba(NOW.getTime(), 1)[0].at)
    const e = new Date(eve.at)
    expect([e.getHours(), e.getMinutes()]).toEqual([20, 0])
    expect(new Date(e.getFullYear(), e.getMonth(), e.getDate() + 1).toDateString()).toBe(m.toDateString())
    expect(ten.at).toBe(m.getTime() - 10 * 60_000)
    expect(al.every((a) => a.kind === 'qiblaSun' && a.url === '/today/qibla')).toBe(true)
    expect(al.map((a) => a.at)).toEqual([...al.map((a) => a.at)].sort((x, y) => x - y))
  })
  it('none for a moment the reader will not see; none already past', () => {
    expect(R.qiblaAlerts({ on: true, now: NOW, place: LOS_ANGELES, text })).toEqual([])
    // between the evening and the moment: only the ten minutes
    const between = new Date(MAY - 3_600_000)
    const al = R.qiblaAlerts({ on: true, now: between, place: RIYADH, text })
    expect(al[0].at).toBe(S.sunOverKaaba(between.getTime(), 1)[0].at - 10 * 60_000)
    expect(R.qiblaAlerts({ on: true, now: NOW, place: null, text })).toHaveLength(4)
  })
  it('the device\'s words: the evening names the time on the phone\'s clock; the switch saved and read back', () => {
    Prefs.saveQiblaRemind({ on: true })
    Prefs.resetQiblaRemindCache()
    expect(Prefs.loadQiblaRemind()).toEqual({ on: true })
    expect(Prefs.readQiblaRemind('garbage')).toEqual({ on: false })
    const al = qiblaAlertsNow({ ...RIYADH, source: 'city' } as never, 'ar', NOW)
    expect(al[0].title).toBe('الشمس فوق الكعبة')
    expect(al[0].body).toMatch(/^غدًا الساعة .+ تمرّ الشمس فوق الكعبة\. استقبلها حينها فأنت مستقبل القبلة\.$/)
    expect(al[1].body).toBe('بعد عشر دقائق تمرّ الشمس فوق الكعبة. استقبلها حينها فأنت مستقبل القبلة.')
    expect(ALERT_KEYS).toContain(Prefs.QIBLA_REMIND_KEY)
  })
  it('their id range: 1.8e9 to 1.9e9, apart from every other range, the bells\' ids and the test\'s; stable', () => {
    expect([R.QIBLA_ID_BASE, R.QIBLA_ID_END]).toEqual([1_800_000_000, 1_900_000_000])
    const days = Array.from({ length: 80 * 366 }, (_, i) => {
      const t = new Date(Date.UTC(2026, 0, 1 + i))
      return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }
    })
    const ids = days.flatMap((d) => [R.qiblaAlertId(d, 'eve'), R.qiblaAlertId(d, 'ten')])
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) {
      expect(R.isQiblaAlertId(id)).toBe(true)
      expect(id).toBeLessThan(2 ** 31 - 1)
      expect(id).not.toBe(TEST_ID)
    }
    // the other fixed ranges: leave 1.1e9–1.2e9, events 1.2e9–1.5e9, goals 1.5e9–1.7e9, new-Muslim 1.7e9–1.8e9, test 2e9
    for (const [lo, hi] of [[1.1e9, 1.2e9], [1.2e9, 1.5e9], [1.5e9, 1.7e9], [1.7e9, 1.8e9]]) for (const id of [ids[0], ids[ids.length - 1]]) expect(id >= lo && id < hi).toBe(false)
    expect(TEST_ID).toBeGreaterThanOrEqual(R.QIBLA_ID_END)
    // a bell's id, today's kinds, never in the range
    for (const d of days.slice(0, 400)) for (const k of ALL_KINDS) expect(R.isQiblaAlertId(alertId(d, k))).toBe(false)
    expect(R.qiblaAlertId({ y: 2027, m: 5, d: 28 }, 'ten')).toBe(R.qiblaAlertId({ y: 2027, m: 5, d: 28 }, 'ten'))
  })

  const CITIES = [RIYADH, LONDON, JAKARTA, { lat: 40.7128, lng: -74.006, timeZone: 'America/New_York' }, { lat: 64.1466, lng: -21.9426, timeZone: 'Atlantic/Reykjavik' }]
  const everything = {
    bells: BELLS,
    ward: true,
    adhkar: { morning: true, evening: true, morningMin: 15, eveningMin: 15 },
    extra: { friday: true, fastBid: true, fastMonThu: true, nameDay: true, fridayMin: 60, fastBidMin: 30, fastMonThuMin: 30, nameDayMin: 30 },
    pre: { on: true, min: 15 },
  }
  const full = { ...everything, iqama: { on: true, min: { fajr: 25, dhuhr: 20, asr: 20, maghrib: 10, isha: 20 } }, wird: { on: true, prayer: 'asr' as const, min: 10 } }
  const adhkarTexts = { title: 'مسلم', morning: 'أذكار الصباح', evening: 'أذكار المساء', morningUrl: '/a', eveningUrl: '/b' }
  const four = (place: { lat: number; lng: number } | null) => R.qiblaAlerts({ on: true, now: NOW, place, text })
  /** The rule's three checks: the adhan and suhoor set identical to the base, what leaves the farthest others, ≤ 64. */
  function checkRule(base: { id: number; at: number; kind: string }[], fixed: unknown[], q: ReturnType<typeof four>) {
    const fit = R.qiblaBudget(base, fixed, q)
    const keep = (xs: { kind: string }[]) => xs.filter((x) => R.keptForQibla(x.kind))
    expect(keep(fit.base)).toEqual(keep(base))
    const dropped = base.filter((a) => !fit.base.includes(a))
    expect(dropped.every((a) => !R.keptForQibla(a.kind))).toBe(true)
    const keptOthers = fit.base.filter((a) => !R.keptForQibla(a.kind))
    const lastKept = Math.max(-Infinity, ...keptOthers.map((a) => a.at))
    for (const d of dropped) expect(d.at, d.kind).toBeGreaterThanOrEqual(lastKept)
    expect(fit.base.length + fit.qibla.length + fixed.length).toBeLessThanOrEqual(IOS_PENDING_LIMIT)
    const can = Math.min(q.length, Math.max(0, IOS_PENDING_LIMIT - fixed.length - keep(base).length))
    expect(fit.qibla).toEqual(q.slice(0, can))
    return fit
  }
  it('across five cities and full toggles, with the suhoor, the goals and B17\'s reminders fixed: the rule holds', () => {
    for (const place of CITIES)
      for (const settings of [full, everything, { bells: BELLS, ward: false }, { bells: ['fajr', 'maghrib'], ward: true, adhkar: everything.adhkar }]) {
        const base = planAlerts({ place, method: 'UmmAlQura', asr: 'shafi', lang: 'ar', now: NOW, adhkarTexts, ...settings })
        expect(base.length).toBeLessThanOrEqual(IOS_PENDING_LIMIT)
        checkRule(base, [], four(null))
        const suhoor = [1, 2, 3].map((k) => ({ id: 900 + k, at: NOW.getTime() + k * 86_400_000 - 3_600_000, kind: 'suhoor' }))
        checkRule([...base.slice(0, IOS_PENDING_LIMIT - 3), ...suhoor], [], four(null))
        checkRule(base.slice(0, 58), [{}, {}, {}], four(null)) // goals and B17's reminders already chosen
      }
  })
  it('the prayers alone filling the 64: none of these, every adhan alert stays', () => {
    const base = planAlerts({ place: RIYADH, bells: BELLS, ward: false, method: 'UmmAlQura', asr: 'shafi', lang: 'ar', now: NOW })
    expect(base).toHaveLength(IOS_PENDING_LIMIT)
    const fit = R.qiblaBudget(base, [], four(RIYADH))
    expect(fit.qibla).toEqual([])
    expect(fit.base).toEqual(base)
  })

  function fakeSystem() {
    const state = { pending: [] as { id: number; at: number; title: string; extra: Record<string, unknown> }[] }
    const api = {
      checkPermissions: async () => ({ display: 'granted' }),
      requestPermissions: async () => ({ display: 'granted' }),
      getPending: async () => ({ notifications: state.pending.map((p) => ({ id: p.id, title: '', body: '' })) }),
      cancel: async ({ notifications }: { notifications: { id: number }[] }) => {
        const ids = new Set(notifications.map((n) => n.id))
        state.pending = state.pending.filter((p) => !ids.has(p.id))
      },
      schedule: async ({ notifications }: { notifications: { id: number; title: string; schedule: { at: Date }; extra: Record<string, unknown> }[] }) => {
        for (const n of notifications) {
          if (state.pending.some((p) => p.id === n.id)) throw new Error(`duplicate id ${n.id}`)
          state.pending.push({ id: n.id, at: n.schedule.at.getTime(), title: n.title, extra: n.extra })
        }
        if (state.pending.length > IOS_PENDING_LIMIT) throw new Error(`${state.pending.length} pending: iOS would drop some`)
        return { notifications: notifications.map((n) => ({ id: n.id })) }
      },
      checkExactNotificationSetting: async () => ({ exact_alarm: 'denied' }),
    }
    return { state, api: api as unknown as NotifyApi }
  }
  const alertCtx = (extra: Record<string, unknown> = {}) => ({
    place: { ...RIYADH, name: 'Riyadh', source: 'city' } as never,
    method: 'UmmAlQura' as const,
    asr: 'shafi' as const,
    lang: 'ar',
    platform: 'ios' as const,
    adhkarTexts,
    ...extra,
  })
  it('off: the phone\'s plan is the same with the alerts given; on, they are added and nothing of the base changes', async () => {
    const q = four(RIYADH)
    const a = fakeSystem()
    const b = fakeSystem()
    await reschedule(a.api, { bells: ['fajr'], ward: false }, alertCtx(), NOW)
    await reschedule(b.api, { bells: ['fajr'], ward: false }, alertCtx({ qibla: q }), NOW)
    expect(b.state.pending).toEqual(a.state.pending)
    const c = fakeSystem()
    expect(await reschedule(c.api, { bells: [], ward: false }, alertCtx({ qibla: q }), NOW)).toBe(0)
    vi.stubEnv('VITE_POLISH_QIBLA', 'on')
    try {
      const d = fakeSystem()
      await reschedule(d.api, { bells: ['fajr'], ward: false }, alertCtx({ qibla: q }), NOW)
      expect(d.state.pending.filter((p) => p.extra.kind === 'qiblaSun').map((p) => p.id)).toEqual(q.map((x) => x.id))
      expect(d.state.pending.filter((p) => p.extra.kind !== 'qiblaSun')).toEqual(a.state.pending)
      // alone (no bell): planned
      const e = fakeSystem()
      await reschedule(e.api, { bells: [], ward: false }, alertCtx({ qibla: q }), NOW)
      expect(e.state.pending.map((p) => p.extra.kind)).toEqual(q.map(() => 'qiblaSun'))
    } finally {
      vi.unstubAllEnvs()
    }
  })
  it('through the phone\'s plan with full settings, the suhoor and B17\'s reminders: the adhan and suhoor set identical to the base, at most 64', async () => {
    vi.stubEnv('VITE_POLISH_QIBLA', 'on')
    vi.stubEnv('VITE_POLISH_NEWMUSLIM', 'on')
    try {
      const suhoor = [1, 2, 3].map((k) => ({ id: alertId({ y: 2026, m: 12, d: 15 + k }, 'suhoor' as never), at: NOW.getTime() + k * 86_400_000 - 3_600_000, kind: 'suhoor', title: 'السحور', body: '', url: '/' }))
      const nm = [1, 2].map((k) => ({ id: 1_700_000_000 + k, at: NOW.getTime() + k * 86_400_000, kind: 'newmuslim' as const, title: 'اليوم', body: '', url: '/' }))
      for (const settings of [full, everything, { bells: ['fajr'], ward: false }]) {
        const without = fakeSystem()
        await reschedule(without.api, settings, alertCtx({ suhoor, nm }), NOW)
        const withQ = fakeSystem()
        await reschedule(withQ.api, settings, alertCtx({ suhoor, nm, qibla: four(RIYADH) }), NOW)
        const set = (st: typeof without.state) => st.pending.filter((p) => BELLS.includes(String(p.extra.kind)) || p.extra.kind === 'suhoor').map((p) => JSON.stringify(p))
        expect(set(withQ.state)).toEqual(set(without.state))
        expect(set(without.state).length).toBeGreaterThan(0)
        // B17's reminders stay too
        expect(withQ.state.pending.filter((p) => p.extra.kind === 'newmuslim').map((p) => p.id)).toEqual(without.state.pending.filter((p) => p.extra.kind === 'newmuslim').map((p) => p.id))
        expect(withQ.state.pending.length).toBeLessThanOrEqual(IOS_PENDING_LIMIT)
        // what left for them is the farthest of the others
        const gone = without.state.pending.filter((p) => !withQ.state.pending.some((x) => x.id === p.id))
        const stayed = withQ.state.pending.filter((p) => p.extra.kind !== 'qiblaSun' && !BELLS.includes(String(p.extra.kind)) && p.extra.kind !== 'suhoor' && p.extra.kind !== 'newmuslim')
        for (const g of gone) for (const s of stayed) expect(g.at).toBeGreaterThanOrEqual(s.at)
      }
    } finally {
      vi.unstubAllEnvs()
    }
  })
})

describe('the new compass face (addendum 15 Dec 02:05, compass2.py), the October dial an option', () => {
  const dial = (lang: Lang, p: Parameters<typeof QiblaDial>[0]) => decode(render(lang, h(QiblaDial, p)))
  const B = 243.9
  it('the ring: viewBox 0 0 360 372, a gold rim 2.4 on r 174, the ticks every 5° (72) turning with the phone', () => {
    const out = dial('ar', { bearing: B, heading: 200, live: true, aligned: false })
    expect(out).toContain('viewBox="0 0 360 372"')
    expect(out).toMatch(/<circle cx="180" cy="180" r="174" fill="none" stroke="url\(#qd[^"]*gold\)" stroke-width="2.4"/)
    expect(out).toContain('<g transform="rotate(-200.00 180 180)" data-testid="qd-ring">')
    const ring = out.slice(out.indexOf('data-testid="qd-ring"'), out.indexOf('</g>', out.indexOf('data-testid="qd-ring"')))
    expect(ring.match(/<line /g)).toHaveLength(72)
    expect(ring.match(/stroke="#e9c877"/g)).toHaveLength(12)
    // the faint star: two squares and a circle at r 104
    expect(ring.match(/<polygon [^>]*stroke-opacity="0.22"/g)).toHaveLength(2)
    expect(ring).toContain('r="104"')
  })
  it('the letters and numbers upright: placed by the heading, never rotated; north gold, Amiri 21', () => {
    const out = dial('ar', { bearing: B, heading: 90, live: true, aligned: false })
    const texts = out.match(/<text [^>]*>[^<]*<\/text>/g) ?? []
    expect(texts.every((t) => !/transform=/.test(t))).toBe(true)
    // heading 90: north stands at the left (x = 180 − 138), Arabic letters
    expect(out).toMatch(/<text x="42.00" y="187.00"[^>]*font-size="21" fill="#f4d27e">ش<\/text>/)
    for (const l of ['ق', 'ج', 'غ', '٣٠', '٣٣٠']) expect(out).toContain(`>${l}</text>`)
    expect(dial('en', { bearing: B, heading: 0, live: true, aligned: false })).toContain('>N</text>')
  })
  it('turning: the arc 7 wide on r 158 from the triangle to the Kaaba, the way of turnBy; |turn| and the side in the middle', () => {
    const right = dial('ar', { bearing: B, heading: B - 30, live: true, aligned: false })
    expect(right).toMatch(/<path class="qd-arc" d="M180.00 22.00 A158 158 0 0 1 [^"]+" fill="none" stroke="#f0cd78" stroke-width="7"/)
    expect(right).toMatch(/data-testid="qd-centre"[^]*>٣٠°<\/text>[^]*>لليمين<\/text>/)
    expect(right).toContain('data-testid="qd-kaaba"')
    const left = dial('en', { bearing: B, heading: B - 200, live: true, aligned: false })
    // 200° to the right is 160° to the left: the short way, sweep 0
    expect(left).toMatch(/d="M180.00 22.00 A158 158 0 0 0 /)
    expect(left).toMatch(/>160°<\/text>[^]*>to the left<\/text>/)
    // the fixed gold triangle at the top
    expect(right).toContain('<path d="M171 -6 L189 -6 L180 10 z"')
  })
  it('facing: no arc, the gold disc with a lapis ✓ and «القبلة», the glow round the ring', () => {
    const out = dial('ar', { bearing: B, heading: B - 2, live: true, aligned: true })
    expect(out).not.toContain('qd-arc')
    expect(out).toMatch(/data-testid="qd-ok"[^]*<path class="qd-ink" d="M163 165 l11 11 l22 -24" fill="none" stroke="#1b3463" stroke-width="6"[^]*>القبلة<\/text>/)
    expect(out.match(/class="qd-glow"/g)).toHaveLength(2)
    // the words raised to the disc's middle by their ink (CLAUDE.md §8; e2e «disc …» measures it)
    expect(out).toMatch(/<text class="qd-ink" x="180" y="207"[^>]*>القبلة<\/text>/)
    expect(out).toContain('dt-compass-aligned')
  })
  it('before a reading: north up, the Kaaba on the bearing, the bearing in the middle, no arc; no place: no Kaaba, no arc', () => {
    const idle = dial('ar', { bearing: B, heading: 123, live: false, aligned: false })
    expect(idle).toContain('<g transform="rotate(0.00 180 180)" data-testid="qd-ring">')
    expect(idle).not.toContain('qd-arc')
    expect(idle).toMatch(/>٢٤٤°<\/text>[^]*>من الشمال<\/text>/)
    expect(idle).toContain('aria-label="البوصلة: ٢٤٤° من الشمال"'.replace('البوصلة', TODAY_AR.compassLabel))
    const ghost = dial('ar', { bearing: null, heading: 0, live: false, aligned: false })
    expect(ghost).not.toContain('qd-kaaba')
    expect(ghost).not.toContain('qd-arc')
    expect(ghost).not.toContain('qd-centre')
    expect(ghost).toContain('is-ghost')
  })
  it('the screen: the new face unless VITE_QIBLA_DIAL=october; past 20° «أدِر جوالك لليمين», under it «قليلًا»', () => {
    const src = code(`${QDIR}/QiblaPremium.tsx`)
    expect(src).toContain("const OCTOBER = import.meta.env.VITE_QIBLA_DIAL === 'october'")
    expect(src).toContain('{OCTOBER ? <Compass bearing={bearing} heading={heading ?? 0} aligned={aligned} /> : <QiblaDial bearing={bearing} heading={heading ?? 0} live={sensor === \'on\' && heading != null} aligned={aligned} />}')
    expect(src).toContain('Math.abs(turn) > 20 ? (turn > 0 ? P.turnRightFar : P.turnLeftFar) : turn > 0 ? s.turnRight : s.turnLeft')
    savePlace({ ...RIYADH, source: 'city', name: 'الرياض' })
    const out = render('ar', h(QiblaPremium))
    expect(out).toContain('data-testid="qp-dial-v4"')
    expect(QIBLA_PREMIUM_TEXT.ar.turnRightFar).toBe('أدِر جوالك لليمين')
    expect(QIBLA_PREMIUM_TEXT.ar.turnLeftFar).toBe('أدِر جوالك لليسار')
    // the sky takes the time's light over the image (CLAUDE.md §8)
    expect(out).toMatch(/data-testid="qp-sky" data-light="[a-z]+">/)
    expect(src).toMatch(/data-testid="qp-sky" data-light=\{light\}>\s*<TimeLayer part="head" light=\{light\} rtl=\{rtl\} \/>/)
  })
})

describe('the new words in every language (CLAUDE.md §4), the images, the storage', () => {
  const keys = Object.keys(QIBLA_PREMIUM_TEXT.ar) as (keyof (typeof QIBLA_PREMIUM_TEXT)['ar'])[]
  it('every key in all 32; the later ones from their packs, their own block after «المساجد»\'s', () => {
    expect(LANG_REGISTRY.length).toBe(32)
    expect(keys.sort()).toEqual(Object.keys(QIBLA_PREMIUM_TEXT.en).sort())
    for (const l of LANG_REGISTRY.map((x) => x.code) as Lang[])
      for (const k of keys) {
        expect(QIBLA_PREMIUM_TEXT[l][k], `${l}.${k}`).toMatch(/\S/)
        for (const ph of QIBLA_PREMIUM_TEXT.en[k].match(/\{[a-z]+\}/g) ?? []) expect(QIBLA_PREMIUM_TEXT[l][k], `${l}.${k}`).toContain(ph)
        expect(QIBLA_PREMIUM_TEXT[l][k], `${l}.${k}`).not.toMatch(/!/)
      }
    const id = 'web/src/v2/polish/qibla/strings-qibla-premium.ts#QIBLA_PREMIUM_TEXT'
    for (const l of PACK_LANGS) {
      const pack = JSON.parse(read(`web/src/i18n/packs/${l}.json`)) as Record<string, Record<string, string>>
      expect(Object.keys(pack[id] ?? {}).sort(), l).toEqual([...keys].sort())
      expect(pack[id].sunBody, l).not.toBe(QIBLA_PREMIUM_TEXT.en.sunBody)
      const order = Object.keys(pack)
      expect(order.indexOf(id), l).toBe(order.indexOf('web/src/v2/polish/mosques/strings-mosques-premium.ts#MOSQUES_PREMIUM_TEXT') + 1)
    }
    // the board's Arabic, word for word
    expect(QIBLA_PREMIUM_TEXT.ar.sunBody).toBe('مرتين في السنة تمرّ الشمس فوق الكعبة تمامًا. في تلك اللحظة استقبل الشمس فأنت مستقبل القبلة، وظل أي عود قائم يشير إلى عكسها.')
    expect(QIBLA_PREMIUM_TEXT.ar.remindSub).toBe('قبلها بيوم، وقبلها بعشر دقائق')
    expect(QIBLA_PREMIUM_TEXT.ar.sunUnseen).toBe('لا تُرى الشمس عندك في هذا الوقت')
    // out of a build with the switch off (web/flag-packs.ts; the size review of 15 Dec), the packs byte for byte with it on
    expect(FLAG_TABLES['web/src/v2/polish/qibla/strings-qibla-premium.ts#QIBLA_PREMIUM_TEXT']).toEqual(['VITE_POLISH_QIBLA', 'on'])
    for (const l of PACK_LANGS) {
      const src = read(`web/src/i18n/packs/${l}.json`)
      const off = JSON.parse(dropFlagTables(src, {}) ?? src) as Record<string, unknown>
      expect(off['web/src/v2/polish/qibla/strings-qibla-premium.ts#QIBLA_PREMIUM_TEXT'], l).toBeUndefined()
      const on = dropFlagTables(src, Object.fromEntries(Object.values(FLAG_TABLES).map(([k, v]) => [k, v])))
      expect(on, l).toBeNull()
    }
  })
  it('the Gemini night sky byte for byte as delivered, registered in COMPONENTS; the first two looks\' images gone', () => {
    expect(sha(fs.readFileSync(path.join(ROOT, `${QDIR}/art/qibla_night.jpg`)))).toBe('888512eb85ac71cc844319358ba2ab1aac124c79dc85620397a3ec1ce51a47ce')
    const csv = read('docs/COMPONENTS.csv')
    expect(csv).toContain('asset,Qibla premium night sky painting (qibla_night.jpg)')
    expect(csv).not.toMatch(/qibla_sky\.jpg|qibla_sun\.jpg/)
    const css = read(`${QDIR}/qibla-premium.css`)
    expect(css).toContain('var(--qp-night) center top / cover no-repeat')
    expect(css).toMatch(/\.qp-sheet \{[^}]*border-radius: 28px 28px 0 0;/)
    expect(css).toMatch(/\.qp-dial \{[^}]*width: min\(350px, 100%\);/)
    expect(css).toMatch(/\.qp-ghost \{[^}]*opacity: 0\.28;/)
    expect(css).toMatch(/\.qp-adv \{[^}]*font-size: 1\.6875rem;/)
    expect(css).toMatch(/\.qp-title \{[^}]*font-size: 1\.75rem;/)
  })
  it('the switch\'s key in the inventory of alert choices (erased by «احذف نشاطي» with the others)', () => {
    expect(Prefs.QIBLA_REMIND_KEY).toBe('imuslim.qibla.remind.v1')
    expect(ALERT_KEYS).toContain('imuslim.qibla.remind.v1')
    expect(read('worker/test/storage-0072.test.ts')).toContain("'imuslim.qibla.remind.v1',")
  })
  it('the qibla bearing for Riyadh is adhan\'s, unchanged (243.9°)', () => {
    expect(qiblaBearing(RIYADH)).toBeCloseTo(243.9, 0)
  })
})
