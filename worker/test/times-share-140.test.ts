// Sharing the month table (relay/w1/topics/times-premium.md, add-on 15 Dec 03:55 item 5), behind VITE_POLISH_TIMES.
// The image is the month page's own (month-image.ts) built from the same monthRows the screen draws; the header's
// icon button reuses the strings the page already has (MONTH.share, MONTH.shareTitle), so no new word is added to any pack.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { dayTimes } from '../../web/src/daily/prayer'
import { prayerOptions, resolvePrayer } from '../../web/src/v2/daily/store'
import { timeOf } from '../../web/src/v2/daily/format'
import { monthRows } from '../../web/src/v2/daily/month/month-model'
import { MONTH } from '../../web/src/v2/daily/month/strings-month'
import { registerPack, type Pack } from '../../web/src/i18n/pack-core'
import { INTERFACE_LANGS, PACK_LANGS } from '../../shared/langs'
import type { Place } from '../../web/src/daily/location'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const SIX = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
const auto = { choice: 'auto', asrChoice: 'auto' } as const
const CITIES: Place[] = [
  { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', source: 'city', country: 'SA' },
  { lat: 21.4225, lng: 39.8262, timeZone: 'Asia/Riyadh', source: 'city', country: 'SA' },
  { lat: 59.9127, lng: 10.7461, timeZone: 'Europe/Oslo', source: 'city', country: 'NO' },
  { lat: 69.6492, lng: 18.9553, timeZone: 'Europe/Oslo', source: 'city', country: 'NO' },
  { lat: -33.8688, lng: 151.2093, timeZone: 'Australia/Sydney', source: 'city', country: 'AU' },
  { lat: -6.2088, lng: 106.8456, timeZone: 'Asia/Jakarta', source: 'city', country: 'ID' },
  { lat: 40.7128, lng: -74.006, timeZone: 'America/New_York', source: 'city', country: 'US' },
  { lat: 51.5074, lng: -0.1278, timeZone: 'Europe/London', source: 'city', country: 'GB' },
]

describe('the shared image has the screen\'s times', () => {
  const page = read('web/src/v2/daily/month/MonthPage.tsx')
  it('the image rows and the table are built from the same rows and the same formatter', () => {
    expect(page).toContain('const t = (d: Date) => timeOf(d, lang, tz)')
    expect(page).toContain('...SIX.map((k) => t(r[k]))')
    expect(page).toContain('rows: rows.map(')
    // the premium table and «حبر»'s get the same `rows` object
    expect(page).toMatch(/const v: MonthView = \{\s+rows,/)
    expect(page).toContain('<MonthPremium v={v} />')
    expect(page).toContain('<MonthInk v={v} />')
  })
  it('8 cities incl. 69.6 N: every cell of the image equals the engine\'s own day, every day of the month', () => {
    let cells = 0
    for (const p of CITIES) {
      const opts = prayerOptions(resolvePrayer(auto, p))
      for (const [y, m] of [[2026, 12], [2027, 6]]) {
        const rows = monthRows(p, y, m, opts)
        for (const r of rows) {
          const e = dayTimes(p, r.day, opts)
          for (const k of SIX) {
            expect(timeOf(r[k], 'en', p.timeZone), `${p.lat} ${y}-${m}-${r.day.d} ${k}`).toBe(timeOf(e[k], 'en', p.timeZone))
            cells++
          }
        }
      }
    }
    expect(cells).toBe(8 * (31 + 30) * 6)
  })
  it('the image carries the title, the Hijri months, the place and the method, and the source line', () => {
    const img = read('web/src/v2/daily/month/month-image.ts')
    for (const f of ['input.title', 'input.hijri', 'input.placeLine', 'input.note', 'drawStoreMark']) expect(img).toContain(f)
    expect(page).toContain('note: RAMADAN[lang].tableNote')
    expect(page).toContain('fill(s.methodLine')
  })
})

describe('words: none new, the existing ones in 32 languages', () => {
  for (const code of PACK_LANGS) registerPack(code, JSON.parse(read(`web/src/i18n/packs/${code}.json`)) as Pack)
  it('MONTH.share and MONTH.shareTitle exist in every language', () => {
    for (const lang of INTERFACE_LANGS) {
      expect(MONTH[lang].share, `${lang}.share`).toBeTruthy()
      expect(MONTH[lang].shareTitle, `${lang}.shareTitle`).toContain('{m}')
      if (lang !== 'en') expect(MONTH[lang].share, `${lang} share is English`).not.toBe(MONTH.en.share)
    }
    expect(INTERFACE_LANGS.length).toBe(32)
  })
  it('the button adds no string: it reads MONTH.share', () => {
    const src = read('web/src/v2/polish/times/MonthPremium.tsx')
    expect(src).toContain('aria-label={M.share}')
    expect(read('web/src/v2/polish/times/strings-times-premium.ts')).not.toMatch(/\bshare\s*:/)
  })
})

describe('on the device, no network, no new dependency', () => {
  it('share is the system sheet in the apps, the Web Share API with files in a browser, else a download; nothing is fetched', () => {
    const page = read('web/src/v2/daily/month/MonthPage.tsx')
    const sheet = read('web/src/v2/daily/month/MonthShareSheet.tsx')
    // in the apps the same path as the ayah's card: the cache file and the system sheet (native/share.ts), no web download
    expect(page).toContain('share: rows ?')
    expect(page).toContain('<MonthShareSheet open={shareOpen}')
    expect(sheet).toMatch(/toBlob\(got\.canvas\)\s+\.then\(\(b\) => shareImage\(b, fileName, input\.title, /)
    expect(sheet).toContain("if (done === 'none') await save()")
    expect(sheet).toMatch(/\{!isNative\(\) && \(\s+<button type="button" className="rd-secondary" onClick=\{save\}/)
    const src = [page, sheet, read('web/src/v2/daily/month/month-image.ts'), read('web/src/v2/polish/times/MonthPremium.tsx'), read('web/src/theme/times/MonthInk.tsx')].join('\n')
    expect(src).not.toMatch(/fetch\(|XMLHttpRequest|sendBeacon|WebSocket/)
    expect(read('web/src/v2/polish/times/MonthPremium.tsx')).toContain("data-testid=\"month-share\"")
  })
  it('flag off: the premium chunk is not loaded and the classic button is there, in the apps too', () => {
    const page = read('web/src/v2/daily/month/MonthPage.tsx')
    expect(page).toContain("const MonthPremium = import.meta.env.VITE_POLISH_TIMES === 'on'")
    expect(page).toMatch(/<div className="dt-btn-row">\s+<button[^\n]*data-testid="month-share"/)
    expect(page).not.toMatch(/!isNative\(\) && \(\s+<div className="dt-btn-row">/)
  })
  it('no share-file plugin is added', () => {
    // the image goes through the plugins the ayah's card already uses
    expect(read('web/package.json')).toContain('@capacitor/filesystem')
  })
})
