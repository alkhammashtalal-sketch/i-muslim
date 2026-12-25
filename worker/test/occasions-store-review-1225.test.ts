// What the independent review of the branch that turns the occasions' layer on found
// (relay/w1/0072-review-queue/review-occ-store-1225.md). The rule of the night after a month's twenty-ninth, for the beginning of
// Ramadan as for its end: until the month is said, or that day's Fajr, nothing on the screen names the next day as Ramadan's first,
// nor denies it. The Kingdom's word is not another country's. A home left open follows the word. And under an Eid's hadith: a
// source that opens, the words in their own direction, the explanation called one, and something said on a slow line.
// Umm al-Qura's months here: Sha'ban 1448 has thirty days (Ramadan from 8 February 2027), Sha'ban 1451 twenty-nine (Ramadan from 5
// January 2030, of thirty days).
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { hijriFileAt } from '../src/hijri-file'
import type { Pack } from '../../web/src/i18n/pack-core'
import { alive } from './alive-1225'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const pack = (l: string) => JSON.parse(read(`web/src/i18n/packs/${l}.json`)) as Pack
const ZONE = process.env.TZ
const LONG = 120_000
const PLACES = {
  riyadh: { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city', country: 'SA' },
  karachi: { lat: 24.8607, lng: 67.0011, timeZone: 'Asia/Karachi', name: 'كراتشي', source: 'city', country: 'PK' },
} as const
type Where = keyof typeof PLACES
const FILE = JSON.parse(read('web/public/config/hijri.json')) as { occasions: Record<string, object> }
/** The server's file, with what was announced. */
const file = (o: { months?: Record<string, number>; fitr?: string } = {}) => JSON.stringify({ ...FILE, months: o.months ?? {}, occasions: { ...FILE.occasions, ...(o.fitr ? { eidFitr: { on: true, date: o.fitr, zones: ['Asia/Riyadh'] } } : {}) } })
const ALWAYS = '2026-01-01T00:00:00Z'
/** What the server answers from each moment on; null: no network. */
let said: [string, string | null][] = []
const kept = new Map<string, string>()
beforeEach(() => {
  vi.stubEnv('VITE_OCC_LANTERNS', 'on')
  kept.clear()
  vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, String(v)), removeItem: (k: string) => void kept.delete(k) })
  vi.stubGlobal('window', new EventTarget())
  vi.stubGlobal('fetch', async (u: unknown) => {
    const now = said.filter(([t]) => Date.parse(t) <= Date.now()).at(-1)?.[1] ?? null
    if (now === null || !String(u).includes('hijri')) throw new Error('offline')
    return new Response(hijriFileAt(now, Date.now()), { headers: { 'content-type': 'application/json' } })
  })
  vi.useFakeTimers({ toFake: ['Date'] })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  if (ZONE === undefined) delete process.env.TZ
  else process.env.TZ = ZONE
})
const text = (html: string) => html.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

async function phone(where: Where | null) {
  vi.resetModules()
  process.env.TZ = where ? PLACES[where].timeZone : 'Asia/Riyadh'
  if (where) kept.set('muslim.place.v1', JSON.stringify(PLACES[where]))
  const [store, occasions, eids, hijri, home, widget, card, view, parts, court, react, dom] = await Promise.all([
    import('../../web/src/v2/daily/store'),
    import('../../web/src/occasions/occasion-store'),
    import('../../web/src/occasions/eid-store'),
    import('../../web/src/daily/hijri'),
    import('../../web/src/v2/home/occasions'),
    import('../../web/src/native/widget-data'),
    import('../../web/src/v2/daily/ramadan/RamadanCard'),
    import('../../web/src/v2/home/yourday/Card'),
    import('../../web/src/v2/daily/ramadan/parts/RamadanParts'),
    import('../../web/src/v2/daily/court-line'),
    import('../../web/node_modules/react'),
    import('../../web/node_modules/react-dom/server'),
  ])
  return { place: where && PLACES[where], store, occasions, eids, hijri, home, widget, card, view, parts, court, react, dom }
}
type Phone = Awaited<ReturnType<typeof phone>>
/** What an opening at that moment shows: the look, the home's card (whole, and folded in «يومك»), the line under the date, the
 *  widget's of that day, and whether the khatma of Ramadan is offered. */
async function open(p: Phone, iso: string) {
  vi.setSystemTime(new Date(iso))
  p.store.forgetGlobalOffset()
  p.occasions.resetOccasions()
  const look = (await p.occasions.refreshOccasions('launch', true)).includes('ramadan')
  const now = new Date(iso)
  const server = p.store.lastServerHijri()
  const offset = p.hijri.totalOffset(p.store.loadHijriOffset(), server.offset)
  const eids = p.eids.knownEids(server)
  const h = p.react.createElement
  const card = h(p.card.RamadanCard)
  const line = p.home.cardHijri('ar', now, offset, eids)
  const { ramadanShownState } = await import('../../web/src/v2/daily/ramadan/ramadan-model')
  const opts = p.store.prayerOptions(p.store.loadPrayerPrefs(p.place as never))
  const state = ramadanShownState(now, p.place?.timeZone ?? 'Asia/Riyadh', offset, look, p.occasions.timesAt(p.place as never, p.place && opts), 'maghrib', eids)
  let khatma: unknown
  p.dom.renderToStaticMarkup(h(() => ((khatma = p.parts.useRamadanParts({ state, place: p.place as never, now, offset, opts }).span), null)))
  return {
    look,
    card: text(p.dom.renderToStaticMarkup(card)),
    folded: text(p.dom.renderToStaticMarkup(h(p.view.CardViewCtx.Provider, { value: { id: 'ramadan', compact: true, open: () => undefined } as never }, card))),
    line: line.occasion && `${line.occasion.occasion.key} ${line.occasion.days}`,
    unsaid: line.unsaid,
    widget: p.widget.occasionOf('ar', new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12), offset, eids).occasion ?? null,
    khatma: !!khatma,
  }
}
/** The night nobody has spoken on: the month's name and that the announcement decides, and nothing else. */
const waiting = (p: Phone, year: string) => {
  const words = `رمضان ${year} ${p.court.courtLine('ar', p.place?.timeZone)}`
  return { look: false, card: words, folded: words, line: null, unsaid: true, khatma: false }
}

describe('the night after Sha’ban’s twenty-ninth, nobody having said: Ramadan’s first is neither named nor denied', () => {
  it('Sha’ban of thirty by the calendar (1448), in Riyadh: no «يومان» and no «بعد يومين» from Maghrib to the next Fajr', async () => {
    said = [[ALWAYS, file()]]
    const p = await phone('riyadh')
    expect(await open(p, '2027-02-05T21:30:00+03:00')).toMatchObject({ card: expect.stringMatching(/^رمضان ١٤٤٨ يبقى على رمضان ٣ أيام /), line: 'ramadan 3', unsaid: false })
    // by day the card still counts; the line under the date, which knows no Maghrib, waits from the morning, as on Ramadan's own
    expect(await open(p, '2027-02-06T16:00:00+03:00')).toMatchObject({ card: expect.stringMatching(/^رمضان ١٤٤٨ يبقى على رمضان يومان /), line: null, unsaid: true, widget: null })
    for (const t of ['2027-02-06T18:50:00+03:00', '2027-02-06T21:30:00+03:00']) expect(await open(p, t), t).toEqual({ ...waiting(p, '١٤٤٨'), widget: null })
    expect(await open(p, '2027-02-07T02:00:00+03:00')).toMatchObject(waiting(p, '١٤٤٨'))
    // and from its Fajr the day is Sha'ban's thirtieth
    expect(await open(p, '2027-02-07T09:00:00+03:00')).toMatchObject({ look: false, card: expect.stringMatching(/^رمضان ١٤٤٨ يبقى على رمضان يوم واحد /), line: 'ramadan 1', unsaid: false })
    expect(await open(p, '2027-02-07T18:40:00+03:00')).toMatchObject({ look: true, card: expect.stringMatching(/^رمضان ١٤٤٨ ليلة ١ من رمضان/), line: 'ramadan 1' })
  }, LONG)
  it('Sha’ban of twenty-nine (1451): no «يوم واحد», «غدًا» or «اليوم» before the word or the Fajr', async () => {
    said = [[ALWAYS, file()]]
    const p = await phone('riyadh')
    for (const t of ['2030-01-04T18:40:00+03:00', '2030-01-04T21:00:00+03:00', '2030-01-05T02:00:00+03:00']) expect(await open(p, t), t).toEqual({ ...waiting(p, '١٤٥١'), widget: null })
    expect(await open(p, '2030-01-05T09:00:00+03:00')).toMatchObject({ look: true, card: expect.stringMatching(/^رمضان ١٤٥١ اليوم ١ من رمضان/), line: 'ramadan 0', unsaid: false, widget: null })
  }, LONG)
  it('with the word, at once: begun, or Sha’ban completed', async () => {
    said = [[ALWAYS, file()], ['2027-02-06T19:30:00+03:00', file({ months: { '1448-09': 1 } })]]
    let p = await phone('riyadh')
    expect(await open(p, '2027-02-06T21:00:00+03:00')).toMatchObject({ look: true, card: expect.stringMatching(/^رمضان ١٤٤٨ ليلة ١ من رمضان/), line: 'ramadan 1', unsaid: false, widget: 'رمضان · غدًا', khatma: true })
    said = [[ALWAYS, file()], ['2027-02-06T19:30:00+03:00', file({ months: { '1448-09': 0 } })]]
    p = await phone('riyadh')
    expect(await open(p, '2027-02-06T21:00:00+03:00')).toMatchObject({ look: false, card: expect.stringMatching(/^رمضان ١٤٤٨ يبقى على رمضان يومان /), line: 'ramadan 2', unsaid: false, widget: 'رمضان · بعد يومين' })
    said = [[ALWAYS, file()], ['2030-01-04T19:30:00+03:00', file({ months: { '1451-09': 0 } })]]
    p = await phone('riyadh')
    expect(await open(p, '2030-01-04T21:00:00+03:00')).toMatchObject({ look: true, card: expect.stringMatching(/^رمضان ١٤٥١ ليلة ١ من رمضان/), line: 'ramadan 1', unsaid: false })
  }, LONG)
  it('the Kingdom’s word is not another country’s: Karachi waits for its own Fajr, in its look and in its words', async () => {
    said = [[ALWAYS, file()], ['2027-02-06T19:30:00+03:00', file({ months: { '1448-09': 1 } })]]
    let p = await phone('karachi')
    for (const t of ['2027-02-06T22:30:00+05:00', '2027-02-07T02:00:00+05:00']) expect(await open(p, t), t).toEqual({ ...waiting(p, '١٤٤٨'), widget: null })
    expect(await open(p, '2027-02-07T09:00:00+05:00')).toMatchObject({ look: true, card: expect.stringMatching(/^رمضان ١٤٤٨ اليوم ١ من رمضان/) })
    // the month named and on its calendar's day: named for the Kingdom alone
    said = [[ALWAYS, file()], ['2030-01-04T19:30:00+03:00', file({ months: { '1451-09': 0 } })]]
    p = await phone('karachi')
    for (const t of ['2030-01-04T22:30:00+05:00', '2030-01-05T02:00:00+05:00']) expect(await open(p, t), t).toEqual({ ...waiting(p, '١٤٥١'), widget: null })
    expect(await open(p, '2030-01-05T09:00:00+05:00')).toMatchObject({ look: true, card: expect.stringMatching(/^رمضان ١٤٥١ اليوم ١ من رمضان/) })
  }, LONG)
  it('with no place there is no Maghrib and no Fajr: the civil day, as the look goes there; and one’s own «±» is one’s own calendar', async () => {
    said = [[ALWAYS, file()]]
    let p = await phone(null)
    expect(await open(p, '2027-02-07T02:00:00+03:00')).toMatchObject({ look: false, card: expect.stringMatching(/^رمضان ١٤٤٨ يبقى على رمضان يوم واحد /), line: 'ramadan 1' })
    expect(await open(p, '2030-01-05T02:00:00+03:00')).toMatchObject({ look: true, line: 'ramadan 0' })
    kept.set('muslim.hijri.offset.v1', '-1')
    p = await phone('riyadh')
    // their own calendar's twenty-eighth: the Kingdom's announcement may still be tomorrow's
    expect(await open(p, '2027-02-06T21:30:00+03:00')).toEqual({ ...waiting(p, '١٤٤٨'), widget: null })
  }, LONG)
})

describe('the home and the page left open across the word', () => {
  it('thirty announced on the evening of the twenty-ninth: the count to the thirtieth’s Fajr comes with the word, not at midnight', async () => {
    said = [[ALWAYS, file()], ['2027-03-08T19:30:00+03:00', file({ fitr: '2027-03-10' })]]
    const p = await phone('riyadh')
    const { useHomeOccasion } = await import('../../web/src/v2/occasions-art/home-occasion')
    const { ramadanShownState } = await import('../../web/src/v2/daily/ramadan/ramadan-model')
    const home = alive(p.react)
    const page = alive(p.react)
    const prefs = p.store.loadPrayerPrefs(p.place as never)
    const opts = p.store.prayerOptions(prefs)
    const at = async (iso: string) => {
      const now = new Date(iso)
      vi.setSystemTime(now)
      p.store.forgetGlobalOffset()
      await p.store.loadServerHijri()
      const eids = p.eids.knownEids()
      const state = ramadanShownState(now, 'Asia/Riyadh', 0, now.getTime() < Date.parse('2027-03-08T18:30:00+03:00') || now.getTime() > Date.parse('2027-03-08T19:30:00+03:00'), p.occasions.timesAt(p.place as never, opts), 'maghrib', eids)
      return {
        count: home.draw(() => useHomeOccasion({ set: 'ramadan', lastTen: true } as never, 'ar', p.place as never, prefs, now))?.title ?? null,
        plan: page.draw(() => p.parts.useRamadanParts({ state, place: p.place as never, now, offset: 0, opts })).span?.last ?? null,
      }
    }
    expect(await at('2027-03-08T17:00:00+03:00')).toEqual({ count: 'يبقى على الإفطار', plan: '2027-03-08' })
    expect(await at('2027-03-08T18:55:00+03:00')).toMatchObject({ count: null })
    expect(await at('2027-03-08T19:31:00+03:00')).toEqual({ count: 'يبقى على أذان الفجر', plan: '2027-03-09' })
    home.end()
    page.end()
  }, LONG)
})

describe('under an Eid’s or a season’s hadith', () => {
  const row = (tr?: { lang: string; title: string; text: string }) => ({ id: '65519', title: 'عنوان للقياس', text: 'نص للقياس وحده', grade: 'صحيح', attribution: 'سطر التخريج', tier: '1', version: 'v1', ...(tr && { translation: { grade: null, attribution: null, version: 'v1', ...tr } }) })
  /** The page's hadith in a language, kept open; what the server is asked is answered by hand. */
  async function page() {
    vi.useRealTimers()
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
    const asked = new Map<string, (body: unknown) => void>()
    vi.stubGlobal('fetch', (u: unknown) => new Promise<Response>((ok) => asked.set(String(u), (b) => ok(new Response(JSON.stringify(b), { headers: { 'content-type': 'application/json' } })))))
    vi.resetModules()
    const [react, dom, i18n, core, { OneHadith }, { VIRTUE_TEXT }, { HADITH }] = await Promise.all([
      import('../../web/node_modules/react'),
      import('../../web/node_modules/react-dom/server'),
      import('../../web/src/i18n'),
      import('../../web/src/i18n/pack-core'),
      import('../../web/src/v2/daily/reminders/OccasionPage'),
      import('../../web/src/v2/daily/adhkar/strings-virtue'),
      import('../../web/src/v2/hadith/strings'),
    ])
    for (const l of ['de', 'fa', 'ps', 'ku']) core.registerPack(l, pack(l))
    const it = alive(react)
    const props = { o: {}, id: '65519', title: 'x' } as never
    return {
      asked,
      VIRTUE_TEXT,
      HADITH,
      STRINGS: i18n.STRINGS,
      end: it.end,
      /** `lang`: the interface's, where the reader's own language has none (the Encyclopedia's Uyghur under the English one). */
      draw: (content: string, lang = content) => {
        const value = { lang, t: i18n.STRINGS[lang as never], content } as never
        it.give(i18n.I18nContext, value)
        const el = it.draw(() => OneHadith(props))
        return dom.renderToStaticMarkup(react.createElement(i18n.I18nContext.Provider, { value }, el))
      },
      answer: async (url: string, body: unknown) => {
        asked.get(url)!(body)
        for (let i = 0; i < 3; i++) await new Promise((r) => setImmediate(r))
      },
    }
  }
  const hadith = (l: string) => `/api/adhkar/hadith/65519?lang=${l}`
  const sharh = (l: string) => JSON.parse(read(`web/public/sharh/${l}/65519.json`)) as { source: { url: string } }

  it('our explanation is called the explanation, is marked, and its Arabic is one touch away', async () => {
    const p = await page()
    p.draw('de')
    await p.answer(hadith('de'), row())
    p.draw('de')
    await p.answer('/sharh/de/65519.json', sharh('de'))
    const html = p.draw('de')
    // in this order: the hadith's Arabic, the name, the two marks, the words, the source
    const name = p.HADITH['de' as never] as { explanation: string }
    expect(html).toMatch(new RegExp(`نص للقياس وحده[\\s\\S]*<div class="hd-m2 hd-m2-sharh" role="group" aria-labelledby="(\\S+) (\\S+)"[^>]*><p class="hd-part-sub" id="\\1">${name.explanation}</p><p class="hd-m2-badges" id="\\2">[\\s\\S]*${(p.STRINGS['de' as never] as { badgeMT: string }).badgeMT}[\\s\\S]*<div class="hd-m2-text" lang="de" dir="ltr">[\\s\\S]*<a class="hd-m2-src" href="https://hadeethenc.com/ar/browse/hadith/65519"`))
    expect(name.explanation).not.toBe((p.HADITH.en as { explanation: string }).explanation)
    p.end()
  }, LONG)
  it('on a line that hangs, after ten seconds, that there is no translation; the explanation takes its place when it comes', async () => {
    const p = await page()
    p.draw('de')
    await p.answer(hadith('de'), row())
    const none = (p.VIRTUE_TEXT['de' as never] as { noApprovedText: string }).noApprovedText
    expect(p.draw('de')).not.toContain(none)
    vi.advanceTimersByTime(9_900)
    expect(p.draw('de')).not.toContain(none)
    vi.advanceTimersByTime(200)
    expect(p.draw('de')).toContain(none)
    await p.answer('/sharh/de/65519.json', sharh('de'))
    expect(p.draw('de')).toContain('hd-m2-text')
    expect(p.draw('de')).not.toContain(none)
    p.end()
  }, LONG)
  it('the language changed with the page open: the slow answer of the one left does not take the place of the one chosen', async () => {
    const p = await page()
    p.draw('fa')
    p.draw('en')
    await p.answer(hadith('en'), row({ lang: 'en', title: 'Title', text: 'English words' }))
    expect(p.draw('en')).toContain('English words')
    await p.answer(hadith('fa'), row({ lang: 'fa', title: 'عنوان', text: 'واژه‌های فارسی' }))
    expect(p.draw('en')).toContain('English words')
    p.end()
    // nor does the explanation of the language left stand there while the new one's is on its way
    const q = await page()
    for (const l of ['de', 'fa']) {
      q.draw(l)
      await q.answer(hadith(l), row())
      expect(q.draw(l), l).not.toContain('hd-m2-text')
      await q.answer(`/sharh/${l}/65519.json`, sharh(l))
      expect(q.draw(l), l).toContain(`<div class="hd-m2-text" lang="${l}"`)
    }
    q.end()
  }, LONG)
  it('the Encyclopedia’s own words and title in their own direction', async () => {
    const p = await page()
    for (const [l, ui] of [['fa'], ['ps'], ['ku'], ['ur'], ['ug', 'en']] as [string, string?][]) {
      p.draw(l, ui)
      await p.answer(hadith(l), row({ lang: l, title: `t-${l}`, text: `x-${l}` }))
      const html = p.draw(l, ui)
      expect(html, l).toContain(`<p class="tool-tr" lang="${l}" dir="rtl">`)
      expect(html, l).toContain(`class="tool-title" lang="${l}" dir="rtl">t-${l}<`)
    }
    p.draw('en')
    await p.answer(hadith('en'), row({ lang: 'en', title: 't', text: 'x' }))
    expect(p.draw('en')).toContain('<p class="tool-tr" lang="en" dir="ltr">')
    p.end()
  }, LONG)
  it('the source’s link is the page of the row shown: the Encyclopedia answers 404 for a hadith in a language it has no row of it in', async () => {
    // (the link stands in the source's sheet, which is not drawn while it is shut)
    const tools = read('web/src/v2/daily/ToolParts.tsx')
    expect(tools.match(/hadeethEncUrl\([^)]*\)/g)).toEqual(["hadeethEncUrl(h.id, tr ? tr.lang : 'ar')"])
    expect(tools).toContain("const tr = lang !== 'ar' ? h.translation : undefined")
  })
})

describe('the morning of an Eid announced', () => {
  it('«الصلاة القادمة» in «يومك» says Dhuhr’s sunnahs neither on its chip nor in its spoken name, as no home does', async () => {
    const { createElement: h } = await import('../../web/node_modules/react')
    const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')
    const { PrayerCard } = await import('../../web/src/v2/home/wcard/PrayerCard')
    const { sunanLine } = await import('../../web/src/v2/daily/sunan')
    const { dayTimes } = await import('../../web/src/daily/prayer')
    const today = dayTimes(PLACES.riyadh, { y: 2027, m: 3, d: 9 }, { method: 'UmmAlQura', asr: 'shafi' })
    const draw = (more: object) => renderToStaticMarkup(h(PrayerCard, { today, next: { name: 'dhuhr', at: today.dhuhr }, now: new Date('2027-03-09T08:00:00+03:00'), timeZone: 'Asia/Riyadh', ...more } as never))
    const line = sunanLine('dhuhr', 'ar')!
    expect(draw({})).toContain(line.text)
    expect(draw({})).toContain(line.spoken)
    expect(draw({ sunan: false })).not.toContain(line.text)
    expect(draw({ sunan: false })).not.toContain(line.spoken)
    expect(draw({ sunan: false })).not.toContain('wc-chip-sunan')
    expect(read('web/src/v2/home/yourday/NewCards.tsx')).toMatch(/<PrayerCard [^\n]* sunan=\{!eidMorning\} /)
  }, LONG)
})
