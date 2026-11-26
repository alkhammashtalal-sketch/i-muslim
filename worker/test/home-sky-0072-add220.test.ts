// «السماء» at the top of the home (add-ons 0072-add220 §4, add221 §2, add222, add223, add226 §1): the six looks and
// their history, the weather's eight skies, the dust flag, the fallbacks, the horizon projection and the strings.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { HOME_LOOKS, HOME_LOOK_DEFAULT, LOOK_HISTORY_MAX, changesSkyOnly, drawsQibla, homeLookOf, isInstrument, lookChange, lookHistoryOf } from '../../web/src/v2/home/sky/look'
import { toStored } from '../../web/src/settings'
import { DARK_INK, hourOf, skyWeatherOf } from '../../web/src/v2/home/sky/weather'
import { DUST_LOOK, DUST_THRESHOLD, dustUrl, dustyAt } from '../../web/src/v2/home/sky/dust'
import { FLASH_GAP_MS, MAGHRIB_PILL_MS, fullTimeOf, lowPower, maghribPill, moves, nextFlashIn, openDay, photoOf, picturesOf } from '../../web/src/v2/home/sky/full/model'
import { horizonInverse, horizonXY, project, type View } from '../../web/src/v2/home/sky/engine/draw'
import { altOfRow, bandFacing, facing, nightAir, ridge } from '../../web/src/v2/home/sky/engine/full'
import { lstDeg } from '../../web/src/v2/home/sky/engine/astro'
import { SKY_TEXT } from '../../web/src/v2/home/sky/strings'
import { BASE_LANGS, PACK_LANGS } from '../../shared/langs'

const ROOT = path.resolve(__dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')

describe('the looks (add221 §2, add222, add223 «Looks»)', () => {
  it('seven (add236 §4 added «السماء كلها»), in Talal’s order; since add255 §2 «السماء في المحراب» first and the default; none removed', () => {
    // add255 §3: the six looks of today's boards after the default, every earlier one kept
    expect(HOME_LOOKS).toEqual(['mihrab', 'codex1', 'codex2', 'codex3', 'sky1', 'sky2', 'sky3', 'sky', 'original', 'drawn', 'khalil', 'zaman', 'maghribi', 'viewer'])
    expect(HOME_LOOK_DEFAULT).toBe('mihrab')
    for (const old of ['original', 'drawn', 'khalil', 'zaman', 'maghribi']) expect(HOME_LOOKS).toContain(old)
  })
  it('a reader on the default (nothing stored) moves to the new default (add255 §2: «السماء في المحراب»); a reader who chose keeps it', () => {
    expect(homeLookOf(undefined)).toBe('mihrab')
    for (const l of HOME_LOOKS) expect(homeLookOf(l)).toBe(l)
    const base = { lang: 'ar' as const, fontSize: 'md' as const, simple: false, content: 'ar' }
    expect(toStored({ ...base, look: 'mihrab' })).toEqual(base)
    // «السماء» chosen is now written (no longer the default)
    expect(toStored({ ...base, look: 'sky' })).toEqual({ ...base, look: 'sky' })
    expect(toStored({ ...base, look: 'original' })).toEqual({ ...base, look: 'original' })
  })
  it('add226 §1: every look but «الأصلي» changes the sky alone; the instruments are the three', () => {
    expect(HOME_LOOKS.filter(changesSkyOnly)).toEqual(['mihrab', 'codex1', 'codex2', 'codex3', 'sky1', 'sky2', 'sky3', 'sky', 'drawn', 'khalil', 'zaman', 'maghribi', 'viewer'])
    expect(HOME_LOOKS.filter(isInstrument)).toEqual(['khalil', 'zaman', 'maghribi'])
    expect(drawsQibla('sky')).toBe(true)
    expect(drawsQibla('viewer')).toBe(true)
  })
})

describe('«الشكل السابق» and «تراجع» (add222 §2): the last three looks, kept with the settings', () => {
  it('a change puts the look left first, drops the one picked, keeps three at most', () => {
    expect(lookChange('sky', [], 'sky')).toBeNull()
    expect(lookChange('sky', [], 'drawn')).toEqual({ look: 'drawn', lookHistory: ['sky'] })
    expect(lookChange('drawn', ['sky'], 'original')).toEqual({ look: 'original', lookHistory: ['drawn', 'sky'] })
    expect(lookChange('original', ['drawn', 'sky'], 'khalil')).toEqual({ look: 'khalil', lookHistory: ['original', 'drawn', 'sky'] })
    expect(lookChange('khalil', ['original', 'drawn', 'sky'], 'zaman')!.lookHistory).toEqual(['khalil', 'original', 'drawn'])
    // «ارجع إليه»: back to the one before, which leaves the history
    expect(lookChange('khalil', ['original', 'drawn', 'sky'], 'original')).toEqual({ look: 'original', lookHistory: ['khalil', 'drawn', 'sky'] })
    expect(LOOK_HISTORY_MAX).toBe(3)
  })
  it('the seventh look «السماء كلها» (add236 §4) goes through the same history and undo', () => {
    // choosing it from «السماء»: «الشكل السابق» names «السماء», its undo puts back exactly the look and the history
    const c = lookChange('sky', ['original'], 'viewer')!
    expect(c).toEqual({ look: 'viewer', lookHistory: ['sky', 'original'] })
    expect(lookChange(c.look, c.lookHistory, 'sky')).toEqual({ look: 'sky', lookHistory: ['viewer', 'original'] })
    // «وقبله: الأصلي» one tap: from the viewer with history sky, original → original
    expect(lookChange('viewer', ['sky', 'original'], 'original')).toEqual({ look: 'original', lookHistory: ['viewer', 'sky'] })
    // leaving the viewer and returning: no repeat in the history, three at most
    expect(lookChange('khalil', ['viewer', 'sky', 'original'], 'viewer')).toEqual({ look: 'viewer', lookHistory: ['khalil', 'sky', 'original'] })
    expect(lookChange('viewer', ['khalil', 'sky', 'original'], 'zaman')!.lookHistory).toEqual(['viewer', 'khalil', 'sky'])
    expect(lookHistoryOf(['viewer', 'sky', 'viewer'])).toEqual(['viewer', 'sky'])
    expect(homeLookOf('viewer')).toBe('viewer')
    const base = { lang: 'ar' as const, fontSize: 'md' as const, simple: false, content: 'ar' }
    expect(toStored({ ...base, look: 'viewer', lookHistory: ['sky'] })).toEqual({ ...base, look: 'viewer', lookHistory: ['sky'] })
  })
  it('«وقبله: …» is a 44 px button', () => {
    expect(read('web/src/v2/home/sky/look-settings.css')).toMatch(/\.v2-look-prev-before \{[^}]*min-height: 44px/)
    expect(read('web/src/v2/home/sky/LookSettings.tsx')).toMatch(/<button type="button" className="v2-look-prev-before" onClick=\{\(\) => pick\(prev2\)\}/)
  })
  it('a stored history is read safely: known looks, no repeats, three at most', () => {
    expect(lookHistoryOf(undefined)).toEqual([])
    expect(lookHistoryOf('sky')).toEqual([])
    expect(lookHistoryOf(['x', 'drawn', 'drawn', 'sky', 'zaman', 'khalil'])).toEqual(['drawn', 'sky', 'zaman'])
  })
  it('it travels with the settings (imuslim.settings.v1, so iCloud and the backup carry it); empty is not written', () => {
    const base = { lang: 'ar' as const, fontSize: 'md' as const, simple: false, content: 'ar' }
    expect(toStored({ ...base, look: 'drawn', lookHistory: ['sky'] })).toEqual({ ...base, look: 'drawn', lookHistory: ['sky'] })
    expect(toStored({ ...base, look: 'mihrab', lookHistory: [] })).toEqual(base)
    expect(read('web/src/storage/cloud.ts')).toContain("'imuslim.settings.v1': 'newest'")
    expect(read('web/src/settings.ts')).toMatch(/s\.lookHistory = lookHistoryOf\(stored\.lookHistory\)/)
  })
  it('the toast: about 8 s, a polite status, a 44 px button; the sheet passes the history and the patch', () => {
    const toast = read('web/src/v2/home/sky/look-toast.ts')
    expect(toast).toMatch(/export const TOAST_MS = 8000/)
    expect(toast).toMatch(/setAttribute\('role', 'status'\)/)
    expect(toast).toMatch(/setAttribute\('aria-live', 'polite'\)/)
    expect(read('web/src/v2/home/sky/look-settings.css')).toMatch(/\.look-toast-undo \{[^}]*min-height: 44px/)
    expect(read('web/src/v2/home/sky/look-settings.css')).toMatch(/\.v2-look-back \{[^}]*min-height: 44px/)
    expect(read('web/src/components/Sheets.tsx')).toContain('history={lookHistoryOf(settings.lookHistory)} onChange={update}')
  })
})

describe('the weather’s eight skies (add223 «Weather»), weather.ts as it is', () => {
  const w = (state: 'clear' | 'partly' | 'cloudy' | 'rain', code: number | null = null, afterRain = false) => ({ state, code, afterRain })
  it('thunder 95–99, fog 45 and 48, after the rain, the four as they are', () => {
    expect(skyWeatherOf(null)).toBeNull()
    for (const c of [95, 96, 99]) expect(skyWeatherOf(w('rain', c))).toBe('thunder')
    expect(skyWeatherOf(w('rain', 61))).toBe('rain')
    expect(skyWeatherOf(w('cloudy', 45))).toBe('fog')
    expect(skyWeatherOf(w('cloudy', 48))).toBe('fog')
    expect(skyWeatherOf(w('partly', 2, true))).toBe('after')
    for (const s of ['clear', 'partly', 'cloudy'] as const) expect(skyWeatherOf(w(s, 1))).toBe(s)
  })
  it('dust only when its source says so (the flag), and the dark ink for fog, dust and cloudy', () => {
    expect(skyWeatherOf(w('clear', 0), true)).toBe('dust')
    expect(skyWeatherOf(w('rain', 61), true)).toBe('rain')
    expect([...DARK_INK].sort()).toEqual(['cloudy', 'dust', 'fog'])
  })
  it('the hour carries its code (the fetch unchanged)', () => {
    const s = { lat: 24.7, lng: 46.7, fetched: 0, time: ['2026-11-20T12:00'], cloud: [80], precip: [0], code: [45], temp: [20] }
    expect(hourOf(s, 24.7, 46.7, new Date('2026-11-20T12:10Z'))!.code).toBe(45)
    expect(read('web/src/v2/home/sky/weather.ts')).toContain("export const HOURLY = 'cloud_cover,precipitation,weather_code,temperature_2m'")
  })
})

describe('dust (add220 §5.1; on by add229 §1.1)', () => {
  it('on: the URL, the threshold, and the CSP names the air-quality host on the web and the API', () => {
    expect(DUST_LOOK).toBe(true)
    expect(dustUrl(24.71, 46.67)).toBe('https://air-quality-api.open-meteo.com/v1/air-quality?latitude=24.7&longitude=46.7&hourly=dust&timezone=UTC&forecast_days=1&past_days=0')
    expect(dustyAt(['2026-11-20T12:00'], [DUST_THRESHOLD], Date.parse('2026-11-20T12:20Z'))).toBe(true)
    expect(dustyAt(['2026-11-20T12:00'], [DUST_THRESHOLD - 1], Date.parse('2026-11-20T12:20Z'))).toBe(false)
    expect(dustyAt(['2026-11-20T12:00'], [900], Date.parse('2026-11-20T18:20Z'))).toBe(false)
    // the CSP names the air-quality host (add229 §1.1), on the static files and the API
    expect(read('web/public/_headers')).toContain('https://air-quality-api.open-meteo.com;')
    expect(read('worker/src/security.ts')).toContain('https://air-quality-api.open-meteo.com"')
  })
})

describe('the fallbacks (add220 §4): a still frame; motion only on screen, in front, at 30 fps at most', () => {
  it('low power, still, and what moves', () => {
    expect(lowPower(null, false)).toBe(false)
    expect(lowPower(null, true)).toBe(true)
    expect(lowPower({ level: 0.15, charging: false }, false)).toBe(true)
    expect(lowPower({ level: 0.15, charging: true }, false)).toBe(false)
    expect(moves({ onScreen: true, front: true, idle: false, still: false })).toBe(true)
    for (const k of ['onScreen', 'front'] as const) expect(moves({ onScreen: true, front: true, idle: false, still: false, [k]: false })).toBe(false)
    expect(moves({ onScreen: true, front: true, idle: true, still: false })).toBe(false)
    expect(moves({ onScreen: true, front: true, idle: false, still: true })).toBe(false)
  })
  it('the glass draws 30 frames a second at most and stops when told; the CSS motion is stepped to 30 a second', () => {
    const glass = read('web/src/v2/home/sky/full/glass.ts')
    expect(glass).toMatch(/if \(t - last >= 33\)/)
    expect(glass).toMatch(/if \(!on && raf\)/)
    const css = read('web/src/v2/home/sky/full/sky-full.css')
    expect(css).toMatch(/sf-drift 50s steps\(1500\)/)
    expect(css).toMatch(/sf-fall 1\.35s steps\(40\)/)
    expect(css).toMatch(/sf-fall 0\.8s steps\(24\)/)
    expect(css).toMatch(/\.sf-back\.is-paused canvas \{\n  animation-play-state: paused !important;/)
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\n  \.sf-far,\n  \.sf-near,\n  \.sf-rain \{\n    animation: none !important;/)
  })
  it('thunder: at least 8 s apart (never three in a second); Maghrib’s pill about 10 minutes, never still', () => {
    expect(FLASH_GAP_MS).toBe(8000)
    expect(nextFlashIn(0)).toBe(8000)
    expect(nextFlashIn(1)).toBe(14000)
    expect(MAGHRIB_PILL_MS).toBe(600_000)
    const m = Date.parse('2026-11-20T14:05Z')
    expect(maghribPill(m - 1, m, false)).toBe(false)
    expect(maghribPill(m, m, false)).toBe(true)
    expect(maghribPill(m + 599_000, m, false)).toBe(true)
    expect(maghribPill(m + 600_000, m, false)).toBe(false)
    expect(maghribPill(m + 60_000, m, true)).toBe(false)
  })
  it('the times and the photographs', () => {
    expect(fullTimeOf('asr', 30, true)).toBe('asr')
    expect(fullTimeOf('dhuhr', 60, false)).toBe('day')
    expect(fullTimeOf('night', -40, true)).toBe('night')
    expect(photoOf('night', 'rain')).toBeNull()
    // decision 265 (أ): the open day is the Main board's blue with its wisps, not the grey photograph
    expect(photoOf('day', 'clear')).toBeNull()
    expect(photoOf('asr', 'partly')).toBeNull()
    expect(photoOf('day', null)).toBeNull()
    expect(openDay('day', 'clear') && openDay('asr', 'after') && openDay('day', null)).toBe(true)
    expect(openDay('day', 'cloudy') || openDay('maghrib', 'clear') || openDay('night', 'clear')).toBe(false)
    expect(picturesOf('day', 'clear')).toEqual(['cloud-alto', 'cloud-wisp'])
    expect(picturesOf('day', 'cloudy')).toEqual(['sky-cloudy', 'cloud-kl-day', 'cloud-rg-day'])
    expect(picturesOf('night', 'clear')).toEqual(['cloud-kl-night', 'cloud-rg-night'])
    expect(picturesOf('day', 'fog')).toEqual(['sky-cloudy'])
    expect(photoOf('fajr', null)).toBe('sky-fajr')
    expect(photoOf('maghrib', 'after')).toBe('sky-maghrib')
    for (const w of ['cloudy', 'rain', 'thunder', 'fog', 'dust'] as const) expect(photoOf('day', w)).toBe('sky-cloudy')
  })
})

describe('the night on a flat horizon (render.py’s Braun projection, in draw.ts)', () => {
  const v: View = { kind: 'horizon', cx: 200, cy: 400, scale: 210, lst: 0, lat: 24.7, k: 1, ox: 0, oy: 0, clip: { x: 0, y: 0, w: 400, h: 560 }, prec: (ra, de) => [ra, de], az0: 180, hz: 400, east: 1 }
  it('the horizon is flat; the zenith 2·s above it; east on the right in Arabic, on the left in English', () => {
    expect(horizonXY(v, 0, 180)).toEqual([-0, 0])
    expect(horizonXY(v, 0, 120)[1]).toBeCloseTo(0, 9)
    expect(horizonXY(v, 90, 180)[1]).toBeCloseTo(-420, 6)
    expect(horizonXY(v, 0, 90)[0]).toBeGreaterThan(0)
    expect(horizonXY({ ...v, east: -1 }, 0, 90)[0]).toBeLessThan(0)
    for (const [alt, az] of [[10, 150], [45, 210], [70, 100]]) {
      const [dx, dy] = horizonXY(v, alt, az)
      const back = horizonInverse(v, dx, dy)
      expect(back.alt).toBeCloseTo(alt, 6)
      expect(back.az).toBeCloseTo(az, 6)
    }
    expect(altOfRow(v, 400)).toBeCloseTo(0, 9)
    expect(project(v, 0, -89)).toBeNull()
  })
  it('the air: darker up, the warm glow low, the land below; the ridge above the line', () => {
    expect(nightAir(80)[2]).toBeLessThan(nightAir(5)[2])
    expect(nightAir(1)[0]).toBeGreaterThan(nightAir(40)[0])
    expect(nightAir(-10)).toEqual([9, 12, 24])
    const r = ridge(400, 'hills')
    expect(r.reduce((a, b) => a + b, 0) / r.length).toBeGreaterThan(5)
    expect(Math.max(...ridge(400, 'dunes'))).toBeLessThan(Math.max(...r) + 1)
  })
  it('the view faces the equator, the Sun at Maghrib, the Moon when it is up off to the side', () => {
    const b = { sun: { az: 250, alt: -0.8 }, moon: { az: 100, alt: 30 } } as Parameters<typeof facing>[0]
    expect(facing(b, 24.7, 'day', 55)).not.toBe(180) // the Moon at 100° is 80° off: the view turns toward it
    expect(facing({ ...b, moon: { ...b.moon, alt: -5 } } as typeof b, 24.7, 'day', 55)).toBe(180)
    expect(facing({ ...b, moon: { ...b.moon, alt: -5 } } as typeof b, -30, 'night', 55)).toBe(0)
    const m = facing(b, 24.7, 'maghrib', 55)
    expect(Math.abs(((250 - m + 540) % 360) - 180)).toBeLessThanOrEqual(55 * 0.6 + 1e-9)
  })
  it('at night the view faces the Milky Way when it is up (decision 265 (أ) §2, the Night board)', () => {
    // Riyadh, 20 November 2026 19:45: the band stands in the west, as render.py drew the board (az 286)
    const at = new Date('2026-11-20T19:45:00+03:00')
    const a = bandFacing(lstDeg(at, 46.72), 24.69, 74)
    expect(Number.isFinite(a)).toBe(true)
    expect(Math.abs(((a - 286 + 540) % 360) - 180)).toBeLessThanOrEqual(45)
    const b = { sun: { az: 250, alt: -30 }, moon: { az: 200, alt: 40 } } as Parameters<typeof facing>[0]
    expect(facing(b, 24.7, 'night', 74, NaN, a)).toBe(a) // the Moon is not chased then
    expect(facing(b, 24.7, 'night', 74)).not.toBe(a)
    // by day nothing changes
    expect(facing({ ...b, moon: { ...b.moon, alt: -5 } } as typeof b, 24.7, 'day', 55, NaN, a)).toBe(180)
  })
})

describe('raindrop-fx 1.0.8 (MIT), pinned and listed; never Codrops’ RainEffect', () => {
  it('the exact version, its licence in docs/COMPONENTS.csv, loaded only in rain', () => {
    expect(JSON.parse(read('web/package.json')).dependencies['raindrop-fx']).toBe('1.0.8')
    const csv = read('docs/COMPONENTS.csv')
    expect(csv).toMatch(/raindrop-fx 1\.0\.8[^\n]*MIT/)
    expect(read('web/src/v2/home/sky/full/glass.ts')).toMatch(/await import\('raindrop-fx'\)/)
    for (const f of ['web/src/v2/home/sky/full/SkyFull.tsx', 'web/package.json', 'web/package-lock.json']) expect(read(f)).not.toMatch(/RainEffect|codrops/i)
  })
})

describe('the new strings: in every built language, short', () => {
  it('each key present and non-empty, «{name}» kept where it is used', () => {
    for (const l of [...BASE_LANGS, ...PACK_LANGS]) {
      const t = SKY_TEXT[l as keyof typeof SKY_TEXT]
      expect(t, l).toBeTruthy()
      for (const k of ['prevLook', 'backTo', 'undo', 'qiblaLabel', 'offline', 'waitNet'] as const) expect(t[k], `${l} ${k}`).toBeTruthy()
      expect(t.names.sky, l).toBeTruthy()
      expect(t.names.drawn, l).toBeTruthy()
      expect(t.before, l).toContain('{name}')
      expect(t.changed, l).toContain('{name}')
      for (const k of ['thunder', 'fog', 'after', 'dust'] as const) expect(t.wx[k], `${l} ${k}`).toBeTruthy()
    }
    expect(SKY_TEXT.ar.names.sky).toBe('السماء')
    expect(SKY_TEXT.ar.names.drawn).toBe('السماء المرسومة')
    expect(SKY_TEXT.ar.changed).toBe('تغيّر المظهر إلى «{name}»')
    expect(SKY_TEXT.ar.offline).toBe('أنت بلا اتصال، والمعروض محفوظ على جهازك')
    expect(SKY_TEXT.ar.waitNet).toBe('يظهر وحده حين يعود الاتصال بالإنترنت.')
  })
})
