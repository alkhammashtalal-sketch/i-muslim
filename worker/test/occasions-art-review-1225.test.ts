// What the independent review of the occasions' layer found (relay/w1/0072-review-queue/review-occasions-art-1225.md; the switch
// VITE_OCC_LANTERNS), one by one: the Ramadan page's top and the phone's clock over it, the moon of the month's first nights, the
// Eid's morning with «مظهر المناسبات» off, the next prayer's line under a finger, a hadith with no translation, and the pictures'
// records. What a phone draws of it: web/e2e/occasions-art-1224.spec.ts.
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { hijriParts } from '../../web/src/daily/hijri'
import { LEAST_LIT, moonDayOf, moonLit, moonPath } from '../../web/src/v2/occasions-art/model'
import { PACK_LANGS } from '../../shared/langs'

const ROOT = path.resolve(__dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
/** A sheet's rules by their selector, its comments taken out. */
const rules = (f: string) => {
  const css = read(f).replace(/\/\*[\s\S]*?\*\//g, '')
  return (sel: string) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].trim().replace(/\s+/g, ' ') === sel).map((m) => m[2]).join('\n')
}

const mem = new Map<string, string>()
beforeEach(() => {
  mem.clear()
  vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, String(v)), removeItem: (k: string) => void mem.delete(k) })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.resetModules()
})

describe('the Ramadan page under the phone’s clock (CLAUDE.md §8, 16 Dec, 4)', () => {
  const page = read('web/src/v2/occasions-art/RamadanMihrab.tsx')
  const rule = rules('web/src/v2/occasions-art/ramadan-mihrab.css')

  it('its ground beside the scroller, not in it: the melt would take the ground away with the page', async () => {
    const { createElement: h } = await import('../../web/node_modules/react')
    const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')
    const { default: RamadanMihrab } = await import('../../web/src/v2/occasions-art/RamadanMihrab')
    const html = renderToStaticMarkup(h(RamadanMihrab, { v: { state: null, sheets: null } as never }))
    expect(html).toMatch(/^<div class="rmh-ground" data-light="(day|night)" aria-hidden="true"[^>]*><\/div><div class="dt-screen rmh" data-light="\1" data-testid="ramadan-page">/)
    expect(page).toContain('<div ref={softTop} className="dt-screen rmh"')
  })

  it('the scroller has no ground of its own and begins at the status area’s foot; the ground stands from the screen’s top to its foot', () => {
    for (const sel of ['.rmh', ".rmh[data-light='night']"]) {
      expect(rule(sel), sel).not.toMatch(/background/)
      expect(rule(sel), sel).not.toMatch(/safe-area-inset-top|margin-top|padding-top/)
    }
    expect(rule(':root .column > .rmh-ground.rmh-ground[data-light][aria-hidden]')).toMatch(/position: absolute;\s*z-index: 0;/)
    expect(rule('.rmh-ground')).toMatch(/inset: 0;[\s\S]*background: #f4efe3 /)
    expect(rule(".rmh-ground[data-light='night']")).toMatch(/background: #0d1a33 /)
  })

  it('by night the clock, the signal and the battery are white over its lapis, and dark again once it is left', () => {
    // black there was 1.6 to one at the ground's lightest (its top), white is over 13
    const lum = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((a, c, i) => a + c * [0.2126, 0.7152, 0.0722][i], 0)
    const top = lum(rule(".rmh-ground[data-light='night']").match(/at 50% 0, (#[0-9a-f]{6})/)![1])
    expect((top + 0.05) / 0.05).toBeLessThan(3)
    expect(1.05 / (top + 0.05)).toBeGreaterThan(4.5)
    // the clock has one owner: a word said to it stands until it is dropped: left as above, the home's clock would be black over
    // its lapis after this page. And the ground's two ends, for an Android web view that stops at the phone's bars
    expect(page).toContain("\n  useEffect(() => clockOver(light === 'night' ? 'night' : 'paper', OVER.page, ENDS[light]).drop, [light])\n")
    const ends = (sel: string) => rule(sel).match(/background: (#[0-9a-f]{6}) .* at 50% 0, (#[0-9a-f]{6})/)!.slice(1)
    const [day, night] = [ends('.rmh-ground'), ends(".rmh-ground[data-light='night']")]
    expect(page).toContain(`const ENDS = { day: { top: '${day[1]}', bottom: '${day[0]}' }, night: { top: '${night[1]}', bottom: '${night[0]}' } }`)
  })
})

describe('the moon of Ramadan', () => {
  const day = (iso: string) => moonDayOf(hijriParts(new Date(iso), 0, 'Asia/Riyadh'))
  /** The lit part at its widest, in the hero's units (the disc is 40.8 across): the path's second arc is the shadow's edge. */
  const widest = (d: number) => {
    const w = Number(moonPath(d, 0, 0, 20.4).match(/A([\d.]+) 20\.4 0 0 [01] 0\.00 -20\.40Z$/)![1])
    return moonLit(d) < 0.5 ? 20.4 - w : 20.4 + w
  }

  it('on the night before the first it is the new month’s, never the old one’s last', () => {
    expect(day('2027-02-07T18:30:00+03:00')).toBe(1) // Ramadan 1448 from the eve's Maghrib: 30 Sha'ban by the civil day
    expect(day('2027-02-07T23:59:00+03:00')).toBe(1)
    expect(day('2027-02-08T21:00:00+03:00')).toBe(1)
    expect(day('2027-02-09T21:00:00+03:00')).toBe(2)
    // the approved board's own night (home-ramadan-night: the 8th, half a moon) as it was
    expect(day('2027-02-15T21:00:00+03:00')).toBe(8)
    // a thirtieth day by the announcement, that the calendar counts as the Eid's
    expect(day('2027-03-09T12:00:00+03:00')).toBe(30)
    expect(moonDayOf(null)).toBeUndefined()
    expect(read('web/src/v2/home/mihrab/MihrabHome.tsx')).toContain("moonDay: artOn.set === 'ramadan' ? moonDayOf(hijriParts(now, offset)) : undefined")
  })

  it('a crescent every night, on its own side; no night an empty disc', () => {
    for (let d = 1; d <= 30; d++) {
      expect(widest(d), `day ${d}`).toBeGreaterThanOrEqual(2)
      // the outer limb: the right while it waxes, the left while it wanes
      expect(moonPath(d, 0, 0, 20.4), `day ${d}`).toMatch(d <= 15 ? /^M0\.00 -20\.40 A20\.4 20\.4 0 0 1 / : /^M0\.00 -20\.40 A20\.4 20\.4 0 0 0 /)
      // its own share by the numbers but in the month's first two nights and its last three
      expect(widest(d) > moonLit(d) * 40.8 + 0.02, `day ${d}`).toBe([1, 2, 28, 29, 30].includes(d))
    }
    expect(LEAST_LIT).toBeLessThanOrEqual(moonLit(3))
  })
})

describe('an Eid’s morning with «مظهر المناسبات» off', () => {
  const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }
  // the phone's own zone is asked too (an Eid is announced for a zone): a machine in another one is a traveller's
  const ZONE = process.env.TZ
  beforeEach(() => void (process.env.TZ = 'Asia/Riyadh'))
  afterEach(() => {
    if (ZONE === undefined) delete process.env.TZ
    else process.env.TZ = ZONE
  })
  /** What the home's hook gives at a moment, with the server's file as announced. */
  const eidDay = async (iso: string, eidFitr: object | undefined, look: boolean) => {
    vi.resetModules()
    vi.stubEnv('VITE_OCC_LANTERNS', 'on')
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(iso))
    mem.set('muslim.place.v1', JSON.stringify(RIYADH))
    const file = { ...(JSON.parse(read('web/public/config/hijri.json')) as { occasions: object }) }
    file.occasions = { ...file.occasions, ...(eidFitr ? { eidFitr } : {}) }
    vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => file, headers: { get: () => null } }))
    const { createElement: h } = await import('../../web/node_modules/react')
    const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')
    const { loadServerHijri } = await import('../../web/src/v2/daily/store')
    await loadServerHijri()
    const l = await import('../../web/src/v2/occasions-art/look')
    l.setOccasionLook(look)
    expect(l.occasionLook()).toBe(look)
    return renderToStaticMarkup(h(() => h('i', null, String(l.useEidDay()))))
  }
  /** The same for the morning's hook, with the prayers' state at that moment, as every home gives it. */
  const eidMorning = async (iso: string, eidFitr: object | undefined) => {
    await eidDay(iso, eidFitr, false)
    const { createElement: h } = await import('../../web/node_modules/react')
    const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')
    const { dayTimes, ymdIn } = await import('../../web/src/daily/prayer')
    const { prayerState } = await import('../../web/src/v2/daily/prayer-state')
    const { loadPrayerPrefs, prayerOptions } = await import('../../web/src/v2/daily/store')
    const { useEidMorning } = await import('../../web/src/v2/occasions-art/look')
    const prefs = loadPrayerPrefs(RIYADH as never)
    const now = new Date(iso)
    const state = prayerState(RIYADH as never, now, prefs, dayTimes(RIYADH, ymdIn(now, RIYADH.timeZone), prayerOptions(prefs)))
    return renderToStaticMarkup(h(() => h('i', null, `${useEidMorning(state)} ${state.now.period}`)))
  }
  const SAID = { on: true, date: '2027-03-09', zones: ['Asia/Riyadh'] }

  it('it is the Eid all the same: the home still leaves out that no prayer is due now, and Dhuhr’s sunnahs', async () => {
    expect(await eidDay('2027-03-09T10:00:00+03:00', SAID, false)).toBe('<i>true</i>')
    expect(await eidDay('2027-03-09T10:00:00+03:00', SAID, true)).toBe('<i>true</i>')
    // the day before, and the calendar's own first of Shawwal with nothing announced
    expect(await eidDay('2027-03-08T10:00:00+03:00', SAID, false)).toBe('<i>false</i>')
    expect(await eidDay('2027-03-09T10:00:00+03:00', undefined, false)).toBe('<i>false</i>')
  })
  it('its look begun at the Maghrib before, or left up for more days, by the server’s file: the look alone, and the Eid is on its own day', async () => {
    const LONG = { ...SAID, switchAt: 'maghrib', days: 3 }
    const seen = async (iso: string) => {
      const itself = await eidDay(iso, LONG, true)
      const { shownOccasions } = await import('../../web/src/occasions/occasion-store')
      const { useHomeOccasion } = await import('../../web/src/v2/occasions-art/home-occasion')
      const { loadPrayerPrefs } = await import('../../web/src/v2/daily/store')
      const { createElement: h } = await import('../../web/node_modules/react')
      const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')
      let said: { greeting: boolean } | null = null
      renderToStaticMarkup(h(() => ((said = useHomeOccasion({ set: 'eidFitr', lastTen: false }, 'ar', RIYADH as never, loadPrayerPrefs(RIYADH as never), new Date(iso))), null)))
      return [shownOccasions().includes('eidFitr'), itself === '<i>true</i>', (said as { greeting: boolean } | null)?.greeting ?? false]
    }
    expect(await seen('2027-03-08T20:00:00+03:00')).toEqual([true, false, false])
    expect(await seen('2027-03-09T10:00:00+03:00')).toEqual([true, true, true])
    expect(await seen('2027-03-11T10:00:00+03:00')).toEqual([true, false, false])
    expect(await seen('2027-03-12T10:00:00+03:00')).toEqual([false, false, false])
  })
  it('from the Eid’s sunrise to its Dhuhr alone, by the announcement', async () => {
    expect(await eidMorning('2027-03-09T10:00:00+03:00', SAID)).toBe('<i>true after_sunrise</i>')
    // its Fajr's own time, and from Dhuhr on: the ordinary lines
    expect(await eidMorning('2027-03-09T05:30:00+03:00', SAID)).toBe('<i>false prayer</i>')
    expect(await eidMorning('2027-03-09T13:00:00+03:00', SAID)).toBe('<i>false prayer</i>')
    // the same hour of an ordinary day, and of the calendar's own Eid with nothing announced
    expect(await eidMorning('2027-03-10T10:00:00+03:00', SAID)).toBe('<i>false after_sunrise</i>')
    expect(await eidMorning('2027-03-09T10:00:00+03:00', undefined)).toBe('<i>false after_sunrise</i>')
  })
  it('every home that has the line of the current prayer asks the same', () => {
    const src = path.join(ROOT, 'web/src')
    const withLine = (fs.readdirSync(src, { recursive: true }) as string[]).filter((f) => f.endsWith('.tsx') && read(`web/src/${f}`).includes('nowShortText(state.now')).sort()
    // the builder's small pictures (thumb-text.tsx) are of an ordinary day
    expect(withLine).toEqual(['v2/daily/HomeSlots.tsx', 'v2/home/builder/thumb-text.tsx', 'v2/home/codex/Codex1.tsx', 'v2/home/glass/Sky1.tsx', 'v2/home/glass/Sky2.tsx', 'v2/home/glass/Sky3.tsx', 'v2/home/mihrab/MihrabHome.tsx', 'v2/home/yourday/NewCards.tsx'])
    for (const f of withLine.filter((x) => !x.includes('thumb-text'))) {
      const t = read(`web/src/${f}`)
      expect(t, f).toContain("const eidMorning = import.meta.env.VITE_OCC_LANTERNS === 'on' ? useEidMorning(state) : false")
      // the line is drawn, or written, only where it is not that morning
      expect(t, f).toMatch(/!eidMorning && \(\s*<(?:p|span) [^>]*data-testid="home-prayer-now">\s*\{nowShortText\(|eidMorning \? (?:null|undefined) : nowShortText\(/)
      if (t.includes('sunan &&')) expect(t, f).toMatch(/\{sunan && !eidMorning && </)
    }
  })
  it('the widgets’ line for those hours is the Eid’s name, on the day announced alone', async () => {
    vi.resetModules()
    const { dayTimes } = await import('../../web/src/daily/prayer')
    const { windowsOfDay } = await import('../../web/src/native/widget-data')
    const { TODAY } = await import('../../web/src/v2/daily/strings-today')
    const { HOME } = await import('../../web/src/v2/home/strings')
    const { loadPrayerPrefs, prayerOptions } = await import('../../web/src/v2/daily/store')
    const o = prayerOptions(loadPrayerPrefs(RIYADH as never))
    const [y, d, n] = [8, 9, 10].map((x) => dayTimes(RIYADH, { y: 2027, m: 3, d: x }, o))
    const at = (x: string) => Date.parse(`2027-03-${x}T00:00:00+03:00`)
    const name = HOME.ar.occ.names.eid_fitr
    const eid = windowsOfDay(at('09'), at('10'), y, d, n, 'ar', RIYADH.timeZone, name)
    const plain = windowsOfDay(at('09'), at('10'), y, d, n, 'ar', RIYADH.timeZone)
    const wait = (w: typeof eid) => w.filter((x) => x.line === TODAY.ar.afterSunriseShort)
    expect(name).toBe('عيد الفطر')
    expect(wait(plain)).toHaveLength(1)
    expect(wait(eid)).toHaveLength(0)
    // nothing else of the day's windows is another
    expect(eid.map((x) => (x.line === name ? { ...x, line: TODAY.ar.afterSunriseShort } : x))).toEqual(plain)
    expect(eid.filter((x) => x.line === name)).toEqual([expect.objectContaining({ from: d.sunrise.getTime(), to: d.dhuhr.getTime() })])
    expect(read('web/src/native/widget-data.ts')).toContain('eid?.announced && eid.eid ? HOME[lang].occ.names[eid.eid] : null')
  })
})

describe('the home’s lines under an occasion', () => {
  it('the wait is given once: where the count runs to the next prayer itself, the line under it gives that prayer’s hour', async () => {
    vi.stubEnv('VITE_OCC_LANTERNS', 'on')
    vi.resetModules()
    vi.useFakeTimers({ toFake: ['Date'] })
    const place = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city', country: 'SA' } as never as { lat: number; lng: number; timeZone: string }
    mem.set('muslim.place.v1', JSON.stringify(place))
    const { createElement: h } = await import('../../web/node_modules/react')
    const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')
    const { dayTimes, ymdIn } = await import('../../web/src/daily/prayer')
    const { prayerState } = await import('../../web/src/v2/daily/prayer-state')
    const { loadPrayerPrefs, prayerOptions } = await import('../../web/src/v2/daily/store')
    const { useHomeOccasion } = await import('../../web/src/v2/occasions-art/home-occasion')
    const at = (iso: string) => {
      vi.setSystemTime(new Date(iso))
      const now = new Date(iso)
      const prefs = loadPrayerPrefs(place as never)
      const next = prayerState(place as never, now, prefs, dayTimes(place, ymdIn(now, place.timeZone), prayerOptions(prefs))).next
      let end: number | undefined
      renderToStaticMarkup(h(() => ((end = useHomeOccasion({ set: 'ramadan', lastTen: false } as never, 'ar', place as never, prefs, now)?.at), null)))
      return { same: end === next.at.getTime(), next: next.name, end }
    }
    // 8 Ramadan 1448: after Isha the count runs to Fajr, from Asr to iftar
    expect(at('2027-02-15T21:00:00+03:00')).toMatchObject({ same: true, next: 'fajr' })
    expect(at('2027-02-15T16:30:00+03:00')).toMatchObject({ same: true, next: 'maghrib' })
    // at ten in the morning it runs to iftar, and the next prayer is Dhuhr: its own wait
    expect(at('2027-02-15T10:00:00+03:00')).toMatchObject({ same: false, next: 'dhuhr' })
    expect(at('2027-02-15T10:00:00+03:00').end).toBeGreaterThan(0)
    const home = read('web/src/v2/home/mihrab/MihrabHome.tsx')
    expect(home).toContain("const under = import.meta.env.VITE_OCC_LANTERNS === 'on' && occ?.at === state.next.at.getTime() ? timeOf(state.next.at, lang as never, place.timeZone) : when")
    expect(home).toContain('next={{ prayer: tt.prayers[next], when: under }}')
  })
  it('the next prayer’s line opens the prayer times under a finger, 44 high, and takes nothing of the guidance’s below it', () => {
    const rule = rules('web/src/v2/occasions-art/occasion-head.css')
    expect(rule('.oh-next')).toMatch(/position: relative;/)
    expect(rule('.oh-next::before')).toMatch(/position: absolute;\s*top: -4px;\s*right: 0;\s*left: 0;\s*height: 44px;/)
    // drawn after it, so over it
    expect(rule('.oh-guide')).toMatch(/position: relative;[\s\S]*min-height: 44px;/)
  })
})

describe('a season’s or an Eid’s page, a hadith with no translation in the reader’s language', () => {
  it('says so, in the adhkar’s own words for it, in every language; nothing in Arabic or where there is one', async () => {
    const { untranslated } = await import('../../web/src/v2/daily/reminders/OccasionPage')
    const { VIRTUE_TEXT } = await import('../../web/src/v2/daily/adhkar/strings-virtue')
    expect(untranslated('ar', 'ar', {})).toBeNull()
    expect(untranslated('en', 'ar', {})).toBeNull()
    expect(untranslated('en', 'en', { translation: { lang: 'en', title: '', text: 'x', grade: null, attribution: null } as never })).toBeNull()
    for (const l of ['en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'] as const) {
      expect(untranslated(l, l, {}), l).toBe(VIRTUE_TEXT[l].noApprovedText)
      expect(VIRTUE_TEXT[l].noApprovedText.length, l).toBeGreaterThan(10)
    }
    for (const l of PACK_LANGS) expect((JSON.parse(read(`web/src/i18n/packs/${l}.json`)) as Record<string, Record<string, string>>)['web/src/v2/daily/adhkar/strings-virtue.ts#VIRTUE_TEXT']?.noApprovedText?.length, l).toBeGreaterThan(5)
    // only once our own «معناه» has been asked for and there is none
    expect(read('web/src/v2/daily/reminders/OccasionPage.tsx')).toMatch(/<HadithBlock h=\{h\} trGrade>\s*\{none && meaning\?\.rows\.sharh && <SharhM2 [^\n]*\n\s*\{none && meaning !== undefined && !meaning\?\.rows\.sharh && \(/)
  })
  it('where we have its explanation translated, that stands there: the days of eating and drinking (65519), in twenty languages', async () => {
    const { readSharhFile } = await import('../../web/src/v2/hadith/sharh-m2-model')
    const { EID_PAGES } = await import('../../web/src/native/occasions')
    expect(EID_PAGES.eidAdha.hadiths.map((h) => h.id)).toContain('65519')
    const langs = fs.readdirSync(path.join(ROOT, 'web/public/sharh')).filter((l) => fs.existsSync(path.join(ROOT, `web/public/sharh/${l}/65519.json`)))
    expect(langs.length).toBeGreaterThanOrEqual(20)
    for (const l of langs) expect(readSharhFile(JSON.parse(read(`web/public/sharh/${l}/65519.json`)), '65519', l)?.rows.sharh?.sentences.join(' ').length, l).toBeGreaterThan(80)
  })
})

describe('the ornaments’ records (docs/COMPONENTS.csv)', () => {
  it('each picture’s size and sha1 are its file’s own', () => {
    const csv = read('docs/COMPONENTS.csv').split('\n')
    const dir = 'web/src/v2/occasions-art/art'
    const files = fs.readdirSync(path.join(ROOT, dir)).filter((f) => /\.(webp|png|jpe?g|avif)$/.test(f))
    expect(files).toHaveLength(10)
    for (const f of files) {
      const b = fs.readFileSync(path.join(ROOT, dir, f))
      const row = csv.filter((r) => r.includes(`${dir}/${f}`))
      expect(row, f).toHaveLength(1)
      // the first size and sha1 of the row are the file's; what it was made from comes after
      expect(row[0].match(/([\d,]+) bytes, sha1 ([0-9a-f]+)/)?.slice(1), f).toEqual([b.length.toLocaleString('en-US'), createHash('sha1').update(b).digest('hex').slice(0, 8)])
    }
  })
})
