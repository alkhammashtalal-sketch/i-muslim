// The site's live date card (add-on 0072-add89 §1; first in the page by 0072-add93): the app's own card, rules and
// modules, with no new design and no location asked for. The page is driven in web/e2e-site/site.spec.ts.
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { numberLocale } from '../../web/src/i18n'
import { numberLocale as stubLocale } from '../../site/live/stubs/i18n'
import { COURT, placeOfZone, skyAt } from '../../site/live/date-card'
import { TODAY } from '../../web/src/v2/daily/strings-today'
import zones from '../../site/live/zones.json'
import { READING, riyadhDate } from '../../site/live/name-card'
import { riyadhDate as appRiyadhDate } from '../../web/src/v2/daily/names/name-day-api'
import { READING as READING_STRINGS } from '../../web/src/v2/reading/strings'
import ar from '../../web/src/i18n/ar'
import en from '../../web/src/i18n/en'

const ROOT = path.resolve(import.meta.dirname, '../..')
const PUBLIC = path.join(ROOT, 'site/public')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')

/** The rules of a stylesheet, selector → declarations (comments dropped, whitespace normalised), top level only. */
function rules(css: string): Map<string, string[]> {
  const out = new Map<string, string[]>()
  const flat = css.replace(/\/\*[\s\S]*?\*\//g, '')
  for (const m of flat.matchAll(/(^|\n)([^@{}\n][^{}]*?)\s*\{([^{}]*)\}/g)) {
    const sel = m[2].trim().replace(/\s+/g, ' ')
    const decls = m[3]
      .split(';')
      .map((d) => d.trim().replace(/\s+/g, ' '))
      .filter(Boolean)
    out.set(sel, [...(out.get(sel) ?? []), ...decls])
  }
  return out
}

describe('the live date card on the site', () => {
  it('its rules are the app’s own, declaration for declaration (web/src/v2/home/home.css)', () => {
    const app = rules(read('web/src/v2/home/home.css'))
    const site = read('site/live/date-card.css')
    const copied = rules(site.slice(site.indexOf('/* ── From web/src/v2/home/home.css ── */')))
    expect([...copied.keys()].sort()).toEqual(['.dc-day', '.dc-disc', '.dc-month', '.dc-occ-note', '.dc-occ-when', '.dc-occasion', '.dc-occasion > svg', '.dc-year', '.dd-corner', '.dd-end', '.dd-probe', '.dd-start', '.dd-under', '.day-date'].sort())
    for (const [sel, decls] of copied) {
      // The app gives the date card's paper and shadow to `.day-date, .dc-card` together; the site has no ayah card.
      const want = sel === '.day-date' ? [...(app.get('.day-date, .dc-card') ?? []), ...(app.get('.day-date') ?? [])] : app.get(sel)
      expect(decls, sel).toEqual(want)
    }
    // The name card's: from name-day.css and app.css, the same way.
    const nd = rules(read('web/src/v2/daily/names/name-day.css'))
    const appCss = rules(read('web/src/styles/app.css'))
    const block = site.slice(site.indexOf('/* ── From web/src/v2/daily/names/name-day.css'), site.indexOf('/* ── From web/src/v2/home/home.css ── */'))
    const named = rules(block)
    expect([...named.keys()].sort()).toEqual(['.badge', '.nd-ayah', '.nd-meaning', '.nd-part', '.nd-ref', '.section-label', '.translation'])
    for (const [sel, decls] of named) expect(decls, sel).toEqual((sel.startsWith('.nd-') ? nd : appCss).get(sel))
    // The sky's layers and the name card: the app's sky.css and name-card.css themselves, imported, not copied.
    expect(site).toMatch(/^@import '\.\.\/\.\.\/web\/src\/v2\/home\/sky\.css';$/m)
    expect(site).toMatch(/^@import '\.\.\/\.\.\/web\/src\/v2\/daily\/names\/name-card\.css';$/m)
  })

  it('the built files are there, small, and load only this site’s files', () => {
    const js = fs.readFileSync(path.join(PUBLIC, 'assets/live.js'), 'utf8')
    const css = fs.readFileSync(path.join(PUBLIC, 'assets/live.css'), 'utf8')
    expect(js.length).toBeLessThan(100_000)
    expect(css.length).toBeLessThan(30_000)
    // No React and no interface languages in the bundle (stubs/).
    expect(js).not.toMatch(/react\.production|__SECRET_INTERNALS|useSyncExternalStore\(/)
    for (const [, u] of css.matchAll(/url\(([^)]+)\)/g)) expect(fs.existsSync(path.join(PUBLIC, u.replace(/['"]/g, ''))), u).toBe(true)
    expect(css).not.toMatch(/https?:/)
    // The one request it makes: next's /api/config/hijri, the global Hijri offset the app reads (CSP connect-src). (Other
    // addresses in the bundle are data: data/calendar-events.json's fatwa links, never fetched.)
    // The requests: next's /api/config/hijri (the date card), and /api/names/day, /api/config/hijri and /api/passage (the
    // name card), through one helper.
    expect([...js.matchAll(/\bfetch\(/g)].length).toBe(2)
    for (const p of ['/api/config/hijri', '/api/names/day?day=', '/api/passage/']) expect(js).toContain(p)
    expect(js).toContain('`https://i-muslim-next.alkhammashtalal.workers.dev`')
    expect(fs.existsSync(path.join(PUBLIC, 'assets/live.js.map'))).toBe(false)
  })

  it('the first load of the home page stays under 1.5 MB on the wire (add-on 0072-add89 §4)', () => {
    // What a phone loads before scrolling: the page, its two stylesheets and script (sent compressed, as Cloudflare
    // sends text), the icon, the QR code, the painting, the two masks, the interface fonts it uses (Arabic: 400, 600,
    // 700) and the shamsa's Amiri (already compressed formats, counted whole). 1.5 MB = 1,500,000 bytes here.
    const files = ['index.html', 'assets/site.css', 'assets/live.css', 'assets/live.js', 'assets/icon-192.png', 'assets/qr-get.svg', 'art/card-date-B4.webp', 'art/sky-lapis-mask.png', 'art/sky-gold-mask.png', 'fonts/amiri-arabic-700-normal.woff2', ...['400', '600', '700'].map((w) => `fonts/ibm-plex-sans-arabic-arabic-${w}-normal.woff2`)]
    const wire = (f: string) => (/\.(html|css|js|svg)$/.test(f) ? zlib.gzipSync(fs.readFileSync(path.join(PUBLIC, f)), { level: 6 }).length : fs.statSync(path.join(PUBLIC, f)).size)
    const total = files.reduce((n, f) => n + wire(f), 0)
    expect(total).toBeLessThan(1_500_000)
  })

  it('the stub keeps the app’s digits (web/src/i18n numberLocale)', () => {
    for (const l of ['ar', 'en', 'ur', 'bn'] as const) expect(stubLocale(l)).toBe(numberLocale(l))
  })

  it('the place is the time zone’s own city, never asked for; an unknown zone gives no sky', () => {
    expect(zones['Asia/Riyadh' as keyof typeof zones]).toEqual([24.7, 46.7])
    expect(placeOfZone('Asia/Calcutta')).toMatchObject({ lat: 22.6, lng: 88.4 })
    expect(placeOfZone('Etc/UTC')).toBeNull()
    expect(placeOfZone(undefined)).toBeNull()
    expect(skyAt(null, new Date()).state).toBeNull()
    expect(Object.keys(zones).length).toBeGreaterThan(300)
    expect(JSON.stringify(zones).length).toBeLessThan(15_000)
  })

  it('the sky in Riyadh follows the six times of 2 November 2026 (Umm al-Qura, as in the app)', () => {
    const at = (t: string) => skyAt(placeOfZone('Asia/Riyadh'), new Date(`2026-11-02T${t}:00+03:00`))
    expect(at('03:30').state).toBe('night')
    expect(at('05:00').state).toBe('fajr')
    expect(at('09:00').state).toBe('morning')
    expect(at('12:30').state).toBe('dhuhr')
    expect(at('16:00').state).toBe('asr')
    expect(at('17:45').state).toBe('maghrib')
    expect(at('20:00').state).toBe('night')
    // The next bound is the next of the six, so one timer repaints the sky then.
    const s = at('16:00')
    expect(s.next).toBeGreaterThan(Date.parse('2026-11-02T16:00:00+03:00'))
    expect(s.next).toBeLessThan(Date.parse('2026-11-02T18:00:00+03:00'))
    expect(s.light).toMatchObject({ k: 1, q: 0 })
  })

  it('that the announcement decides: the app’s own two lines, shown where the date is an Eid’s by the calendar alone', () => {
    for (const lang of ['ar', 'en'] as const) expect(COURT[lang]).toEqual({ courtLine: TODAY[lang].courtLine, countryLine: TODAY[lang].countryLine })
    const src = read('site/live/date-card.ts')
    expect(src).toMatch(/note\.hidden = !unsaid/)
    expect(src).toMatch(/unsaid \? null : occasion/)
  })

  it('the name card’s own lines are the app’s strings, and its day is the app’s Riyadh day', () => {
    for (const [lang, t] of [['ar', ar], ['en', en]] as const) {
      const r = READING_STRINGS[lang]
      expect(READING[lang]).toEqual({ makki: r.makki, madani: r.madani, srcMushaf: r.srcMushaf, srcKsu: r.srcKsu, englishMeaning: t.englishMeaning })
    }
    for (const t of [0, Date.parse('2026-11-01T20:59:00Z'), Date.parse('2026-11-01T21:00:00Z')]) expect(riyadhDate(t)).toBe(appRiyadhDate(t))
  })
})
