// Add-on 0072-add246 §4: «قصة وفائدة», opt-in local notifications from the app's own content (web/src/native/story-notif.ts,
// planned with the bells: bells.ts planAlerts, notify.ts reschedule). Off by default; once a day or less, never inside a
// prayer's window, never 23:00–06:00, never more than chosen; the opening line is the text's own first words or a fixed
// question built from its reference; a tap opens that text whole with its source; nothing needs the network.
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { dayTimes, ymdIn, type Ymd } from '../../web/src/daily/prayer'
import { alertId, ALL_KINDS, DAY_SLOTS, planAlerts, type PlanInput } from '../../web/src/native/bells'
import { applyLocal, reschedule, toNotification, type AlertContext, type AlertPrefs, type NotifyApi } from '../../web/src/native/notify'
import { inPrayerWindow, PRAYER_AFTER_MS } from '../../web/src/native/review-rules'
import {
  ASBAB_AYAT,
  bellTimes,
  clearTime,
  firstLineHook,
  HOOK_MAX,
  inQuietHours,
  nameCardOfDay,
  readStory,
  STORY_AHEAD,
  STORY_DEFAULTS,
  STORY_SOURCED,
  STORY_TYPES,
  storyItem,
  storyOfDay,
  storyOn,
  storyTime,
  storyTypesFor,
  type StoryContent,
  type StoryPrefs,
} from '../../web/src/native/story-notif'
import { STORY_TEXT, STORY_TEXT_AR, STORY_TEXT_EN, STORY_TEXT_TABLE_ID, storyText, storyTextOwn } from '../../web/src/native/story-notif-strings'
import { parseRoute } from '../../web/src/quran/route'
import { qudsiOfPath } from '../../web/src/v2/home/qudsi/QudsiPage'
import { salafOfPath } from '../../web/src/v2/daily/salaf/SalafPage'
import { nameOfPath } from '../../web/src/v2/daily/names/name-day-api'
import { SALAF_CARDS } from '../../web/src/v2/daily/salaf/salaf-model'
import { ASBAB_INDEX } from '../../shared/asbab'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh' }
const NOW = new Date('2026-11-23T03:00:00Z') // 06:00 in Riyadh
const TODAY = '2026-11-23'

/** A small qudsi set as the app's files give it (the real texts stay outside git, CLAUDE.md §7). */
const QUDSI_AR = ['عَنْ أَبِي ذَرٍّ رضي الله عنه، عَنِ النَّبِيِّ ﷺ فِيمَا رَوَى عَنِ اللهِ تَبَارَكَ وَتَعَالَى أَنَّهُ قَالَ: يَا عِبَادِي إِنِّي حَرَّمْتُ الظُّلْمَ عَلَى نَفْسِي وَجَعَلْتُهُ بَيْنَكُمْ مُحَرَّمًا فَلَا تَظَالَمُوا', 'نص قصير', 'سطر أول\nسطر ثان']
const content = (lang = 'ar', over: Partial<StoryContent> = {}): StoryContent => ({
  lang,
  qudsi: {
    m: 3,
    epoch: '2026-01-01',
    own: lang === 'ar' ? null : [2],
    items: { 1: { ar: QUDSI_AR[0], tr: null }, 2: { ar: QUDSI_AR[1], tr: lang === 'ar' ? null : 'O My servants, I have forbidden injustice for Myself and made it forbidden among you, so do not wrong one another.' }, 3: { ar: QUDSI_AR[2], tr: null } },
  },
  suraName: { 2: 'البقرة' },
  namePron: { الصمد: 'As-Samad' },
  ...over,
})
const on = (p: Partial<StoryPrefs> = {}): StoryPrefs => ({ ...STORY_DEFAULTS, on: true, from: TODAY, ...p })
const plan = (p: Partial<PlanInput> = {}) => planAlerts({ place: RIYADH, bells: [], ward: false, method: 'UmmAlQura', asr: 'shafi', lang: 'ar', now: NOW, ...p })
const stories = (p: Partial<StoryPrefs> = {}, c: StoryContent = content(), more: Partial<PlanInput> = {}) => plan({ stories: on(p), storyContent: c, lang: c.lang, ...more }).filter((a) => a.kind === 'story')
const ymd = (s: string): Ymd => ({ y: Number(s.slice(0, 4)), m: Number(s.slice(5, 7)), d: Number(s.slice(8, 10)) })
const dayNo = (d: Ymd) => Math.round(Date.UTC(d.y, d.m - 1, d.d) / 86_400_000)
const bellsOf = (at: number) => bellTimes(dayTimes(RIYADH, ymdIn(new Date(at), RIYADH.timeZone), { method: 'UmmAlQura', asr: 'shafi' }))

type Sched = ReturnType<typeof toNotification>
function fakeApi(perm = 'granted') {
  const st = { pending: [] as Sched[], asked: 0, perm }
  const api = {
    checkPermissions: async () => ({ display: st.perm }),
    requestPermissions: async () => (st.asked++, (st.perm = 'granted'), { display: 'granted' }),
    getPending: async () => ({ notifications: st.pending.map((n) => ({ id: n.id })) }),
    cancel: async (o: { notifications: { id: number }[] }) => {
      const ids = new Set(o.notifications.map((n) => n.id))
      st.pending = st.pending.filter((n) => !ids.has(n.id))
    },
    schedule: async (o: { notifications: Sched[] }) => {
      st.pending.push(...o.notifications)
      return { notifications: [] }
    },
    checkExactNotificationSetting: async () => ({ exact_alarm: 'denied' }),
  } as unknown as NotifyApi
  return { api, st }
}
const ctx = (c: StoryContent | null = content()): AlertContext => ({ place: { ...RIYADH, source: 'gps' } as AlertContext['place'], method: 'UmmAlQura', asr: 'shafi', lang: c?.lang ?? 'ar', platform: 'ios', storyContent: c })
const none: AlertPrefs = { bells: [], ward: false }

afterEach(() => vi.unstubAllGlobals())

describe('1. off by default, and switching off cancels every one', () => {
  it('the defaults: off, 10:00, every day, the four sourced types; a stored choice is on only when stored on', () => {
    expect(STORY_DEFAULTS).toEqual({ on: false, time: '10:00', every: 1, types: ['asbab', 'qudsi', 'name', 'salaf'], from: null })
    expect(readStory(null)).toEqual(STORY_DEFAULTS)
    expect(readStory({})).toEqual(STORY_DEFAULTS)
    expect(readStory({ on: 'yes' as never, time: '23:30', every: 3 as never, types: ['x' as never], from: 'today' })).toEqual({ ...STORY_DEFAULTS, types: [] })
    expect(readStory({ on: true, time: '07:15', every: 7, types: ['salaf', 'asbab'], from: TODAY })).toEqual({ on: true, time: '07:15', every: 7, types: ['asbab', 'salaf'], from: TODAY })
    expect(storyOn(STORY_DEFAULTS)).toBe(false)
    expect(storyOn(on({ types: [] }))).toBe(false)
  })
  it('nothing planned while off, without the content, or with no type', () => {
    expect(plan({ stories: STORY_DEFAULTS, storyContent: content() })).toEqual([])
    expect(plan({ stories: on(), storyContent: null })).toEqual([])
    expect(plan({ stories: on({ types: [] }), storyContent: content() })).toEqual([])
    expect(plan({ bells: ['asr'] }).some((a) => a.kind === 'story')).toBe(false)
  })
  it('its key on the device, kept apart from the activity; its group last in «التنبيهات», its switch off until tapped', () => {
    expect(read('web/src/native/alert-prefs.ts')).toContain("const STORY_KEY = 'muslim.storyNotif.v1'")
    expect(read('web/src/storage/erase.ts')).toContain("'muslim.storyNotif.v1'")
    expect(read('web/src/native/AlertSettings.tsx')).toContain('<StorySettings lang={lang} />')
    const ui = read('web/src/native/StorySettings.tsx')
    expect(ui).toContain('useState<StoryPrefs>(loadStoryPrefs)')
    expect(ui).toContain('aria-checked={p.on}')
  })
  it('switched off, the next plan holds none of them; the permission is asked only from the tap that turns it on', async () => {
    const { api, st } = fakeApi('prompt')
    expect(await applyLocal(api, { ...none, stories: on() }, ctx(), () => undefined)).toBe('ok')
    expect(st.asked).toBe(1)
    expect(st.pending.length).toBeGreaterThan(0)
    expect(st.pending.every((n) => n.extra.kind === 'story')).toBe(true)
    expect(await applyLocal(api, { ...none, stories: on({ on: false }) }, ctx(), () => undefined)).toBe('ok')
    expect(st.pending).toEqual([])
    expect(st.asked).toBe(1)
    // with a bell still on, only the stories leave
    const b = fakeApi()
    await reschedule(b.api, { bells: ['asr'], ward: false, stories: on() }, ctx(), NOW)
    expect(b.st.pending.some((n) => n.extra.kind === 'story')).toBe(true)
    await reschedule(b.api, { bells: ['asr'], ward: false, stories: { ...on(), on: false } }, ctx(), NOW)
    expect(b.st.pending.length).toBeGreaterThan(0)
    expect(b.st.pending.some((n) => n.extra.kind === 'story')).toBe(false)
  })
})

describe('2. the limits: quiet hours, prayer times, frequency, count', () => {
  it('every day: one a day at the picked time, after now, its own id slot', () => {
    const s = stories()
    expect(s.length).toBe(STORY_AHEAD)
    const days = s.map((a) => ymdIn(new Date(a.at), RIYADH.timeZone))
    expect(new Set(days.map(dayNo)).size).toBe(s.length)
    expect(days.map(dayNo)).toEqual(days.map((_, k) => dayNo(ymd(TODAY)) + k))
    for (const [k, a] of s.entries()) {
      expect(a.at).toBeGreaterThan(NOW.getTime())
      expect(a.id).toBe(alertId(days[k], 'story'))
      expect(new Date(a.at).toISOString().slice(11, 16)).toBe('07:00') // 10:00 in Riyadh
    }
    // the suhoor appended after it (Ramadan 1.4.0), so the story's slot is where it was
    expect(ALL_KINDS.slice(-3)).toEqual(['story', 'suhoor', 'fastSeason']) // the seasons' fasting reminder appended after (B16): earlier ids unchanged
    expect(ALL_KINDS.length).toBeLessThanOrEqual(DAY_SLOTS)
  })
  it('the time has passed today: from tomorrow', () => {
    const s = stories({}, content(), { now: new Date('2026-11-23T08:00:00Z') })
    expect(ymdIn(new Date(s[0].at), RIYADH.timeZone)).toEqual(ymd('2026-11-24'))
  })
  it('every two days and once a week, counted from the day it was switched on; never more than chosen', () => {
    for (const every of [2, 7] as const) {
      const s = stories({ every })
      const ds = s.map((a) => dayNo(ymdIn(new Date(a.at), RIYADH.timeZone)))
      for (const d of ds) expect((d - dayNo(ymd(TODAY))) % every).toBe(0)
      for (let k = 1; k < ds.length; k++) expect(ds[k] - ds[k - 1]).toBe(every)
      // within the 60 days planned at most: never two a day, never more often than chosen
      expect(s.length).toBeLessThanOrEqual(Math.min(STORY_AHEAD, Math.ceil(61 / every)))
    }
    const later = stories({ every: 7, from: '2026-11-25' })
    expect(ymdIn(new Date(later[0].at), RIYADH.timeZone)).toEqual(ymd('2026-11-25'))
  })
  it('never inside a prayer window: a time in one moves to just after it, the same day', () => {
    for (const time of ['06:00', '06:30', '10:00', '11:40', '12:10', '14:50', '17:05', '18:40', '22:59']) {
      for (const a of stories({ time })) {
        expect(inPrayerWindow(a.at, bellsOf(a.at)), time).toBe(false)
        expect(inQuietHours(a.at, RIYADH.timeZone), time).toBe(false)
      }
    }
    // Dhuhr in Riyadh on 23 November: a time at its adhan comes one minute after its 40 minutes
    const t = dayTimes(RIYADH, ymd(TODAY), { method: 'UmmAlQura', asr: 'shafi' })
    const hhmm = new Intl.DateTimeFormat('en-GB', { timeZone: RIYADH.timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(t.dhuhr)
    const s = stories({ time: hhmm })
    expect(Math.abs(s[0].at - (t.dhuhr.getTime() + PRAYER_AFTER_MS + 60_000))).toBeLessThan(60_000)
  })
  it('never 23:00–06:00: such a time is never stored, and a move out of a window into them drops the day', () => {
    for (const x of ['23:00', '23:30', '00:00', '05:59', '5:00', 'x']) expect(storyTime(x), x).toBeNull()
    for (const x of ['06:00', '22:59', '10:07']) expect(storyTime(x), x).not.toBeNull()
    const day = ymd(TODAY)
    const at2240 = Date.parse('2026-11-23T19:40:00Z') // 22:40 in Riyadh
    // a bell at 22:30 (a far-north Isha): 22:40 is inside its window, after it is 23:11, quiet: no notification that day
    expect(clearTime(at2240, [Date.parse('2026-11-23T19:30:00Z')], day, RIYADH.timeZone)).toBeNull()
    expect(clearTime(at2240, [], day, RIYADH.timeZone)).toBe(at2240)
    // and planning in such a place keeps every one out of the quiet hours and the windows
    const LONDON = { lat: 51.5074, lng: -0.1278, timeZone: 'Europe/London' }
    const s = planAlerts({ place: LONDON, bells: [], ward: false, method: 'MuslimWorldLeague', asr: 'shafi', lang: 'ar', now: new Date('2026-06-15T05:00:00Z'), stories: on({ time: '22:30', from: '2026-06-15' }), storyContent: content() })
    expect(s.length).toBeGreaterThan(0)
    for (const a of s) {
      expect(inQuietHours(a.at, LONDON.timeZone)).toBe(false)
      const b = bellTimes(dayTimes(LONDON, ymdIn(new Date(a.at), LONDON.timeZone), { method: 'MuslimWorldLeague', asr: 'shafi' }))
      expect(inPrayerWindow(a.at, b)).toBe(false)
    }
  })
  it('with every other alert on, the whole plan stays within the 64 and the bells keep their ids', () => {
    const bells = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']
    const before = plan({ bells, ward: true })
    const after = plan({ bells, ward: true, stories: on(), storyContent: content() })
    expect(after.length).toBeLessThanOrEqual(64)
    const ids = new Set(before.map((a) => a.id))
    for (const a of after.filter((x) => x.kind !== 'story')) expect(ids.has(a.id)).toBe(true)
    expect(new Set(after.map((a) => a.id)).size).toBe(after.length)
  })
})

describe('3. the opening line: the text’s own first words, or a fixed question from its reference', () => {
  const prefixOf = (hook: string, text: string) => {
    const head = hook.endsWith('…') ? hook.slice(0, -1) : hook
    return text.trim().split(/\r?\n/)[0].trim().startsWith(head) && head.length > 0
  }
  it('firstLineHook: the first line verbatim, cut at a space, «…» only when the text goes on', () => {
    expect(firstLineHook('نص قصير')).toBe('نص قصير')
    expect(firstLineHook('سطر أول\nسطر ثان')).toBe('سطر أول…')
    const long = QUDSI_AR[0]
    const h = firstLineHook(long)
    expect(h.endsWith('…')).toBe(true)
    expect(h.length).toBeLessThanOrEqual(HOOK_MAX + 1)
    expect(prefixOf(h, long)).toBe(true)
    // never inside a word: the cut is followed in the text by a space or the mark the cut left out
    expect(long[h.length - 1]).toMatch(/[\s:،,]/)
    expect(firstLineHook('abc'.repeat(60)).slice(0, -1)).toBe('abc'.repeat(60).slice(0, HOOK_MAX))
  })
  it('the salaf’s saying, every card: its own first words, verbatim', () => {
    expect(storyItem('salaf', NOW.getTime(), ymd(TODAY), content())?.hook).toBe('first-line')
    for (const c of SALAF_CARDS) expect(prefixOf(firstLineHook(c.text), c.text), String(c.n)).toBe(true)
    for (const a of stories({ types: ['salaf'] })) {
      const n = Number(a.url.split('/').pop())
      expect(prefixOf(a.body, SALAF_CARDS.find((c) => c.n === n)!.text)).toBe(true)
    }
  })
  it('the qudsi: its Arabic, or HadeethEnc’s human translation in the reader’s language, verbatim; none without it', () => {
    for (const a of stories({ types: ['qudsi'] })) {
      const n = Number(a.url.split('/').pop())
      expect(prefixOf(a.body, content().qudsi!.items[n].ar)).toBe(true)
    }
    const en = stories({ types: ['qudsi'] }, content('en'))
    expect(en.length).toBeGreaterThan(0)
    for (const a of en) {
      expect(a.url).toBe('/today/qudsi/2')
      expect(prefixOf(a.body, content('en').qudsi!.items[2].tr!)).toBe(true)
    }
    // a language with no translation of any: no qudsi, and it is not offered
    const fr = content('fr', { qudsi: { m: 3, epoch: '2026-01-01', own: [], items: {} } })
    expect(stories({ types: ['qudsi'] }, fr)).toEqual([])
    expect(storyTypesFor('fr', fr)).not.toContain('qudsi')
  })
  it('«سبب النزول» and the Name: the fixed question, filled only from the reference', () => {
    const ar = stories({ types: ['asbab', 'name'] })
    for (const a of ar) {
      if (a.url.startsWith('/hadith/')) expect(a.body).toMatch(/^ما سبب نزول الآية [٠-٩]+ من سورة .+؟$/)
      else expect(a.body).toBe(STORY_TEXT_AR.nameQ.replace('{name}', nameCardOfDay(new Date(a.at + 3 * 3600_000).toISOString().slice(0, 10)).name))
    }
    const en = stories({ types: ['asbab', 'name'] }, content('en'))
    for (const a of en) {
      if (a.url.startsWith('/hadith/')) expect(a.body).toMatch(/^What was the occasion for the revelation of Quran \d+:\d+\?$/)
      else expect(a.body).toMatch(/^What does the Name of Allah “.+” mean\?$/)
    }
  })
  it('no exclamation and no Arabic in a non-Arabic interface: English stands in until a language is translated', () => {
    for (const s of [STORY_TEXT_AR, STORY_TEXT_EN]) for (const v of Object.values(s)) expect(v).not.toMatch(/[!！]/)
    for (const v of Object.values(STORY_TEXT_EN)) expect(v).not.toMatch(/[؀-ۿ]/)
    // the eight beside them have their own text (add246 §4, reviewed add237 §3); a language with no table reads English
    expect(storyText('fr')).toBe(STORY_TEXT.fr)
    expect(storyText('fr').section).toBe('Récit et enseignement')
    expect(storyText('fr')).not.toBe(STORY_TEXT_EN)
    expect(storyText('zz')).toBe(STORY_TEXT_EN)
    expect(storyTextOwn('fr')).toBe(true)
    expect(storyTextOwn('zz')).toBe(false)
    expect(storyText('ar')).toBe(STORY_TEXT_AR)
    for (const a of stories({ types: ['asbab', 'qudsi'] }, content('fr', { qudsi: content('en').qudsi }))) {
      expect(a.title + a.body).not.toMatch(/[؀-ۿ]/)
    }
  })
  it('every built language and the world languages with their own interface hold the 17 strings: placeholders as English, no exclamation, own words', () => {
    const keys = Object.keys(STORY_TEXT_EN) as (keyof typeof STORY_TEXT_EN)[]
    const slots = (x: string) => (x.match(/\{\w+\}/g) ?? []).sort().join(',')
    const files = [...fs.readdirSync(path.join(ROOT, 'web/src/i18n/packs')).filter((f) => f.endsWith('.json')).map((f) => `web/src/i18n/packs/${f}`), 'web/src/anylang/ready-ui/ko.json', ...['ak', 'ff', 'lg', 'ln', 'om', 'rn'].map((c) => `scripts/anylang/ui-human-1.3.1/${c}.json`)]
    expect(files.length).toBe(29)
    for (const f of files) {
      const t = (JSON.parse(read(f)) as Record<string, Record<string, string>>)[STORY_TEXT_TABLE_ID]
      expect(t, f).toBeDefined()
      expect(Object.keys(t).sort(), f).toEqual([...keys].sort())
      for (const k of keys) {
        expect(slots(t[k]), `${f} ${k}`).toBe(slots(STORY_TEXT_EN[k]))
        expect(t[k], `${f} ${k}`).not.toMatch(/[!！]/)
        expect(t[k].trim(), `${f} ${k}`).not.toBe('')
        if (!/(ur|fa|ku|ps)\.json$/.test(f)) expect(t[k], `${f} ${k}`).not.toMatch(/[\u0600-\u06ff]/)
        expect(t[k], `${f} ${k}`).not.toBe(STORY_TEXT_EN[k])
      }
    }
    for (const l of ['ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'] as const) for (const k of keys) expect(slots(STORY_TEXT[l][k]), `${l} ${k}`).toBe(slots(STORY_TEXT_EN[k]))
  })
  it('the salaf only in Arabic (its card’s rule); a Companion’s story is not offered until its source is decided', () => {
    expect(storyTypesFor('ar', null)).toEqual(['asbab', 'qudsi', 'name', 'salaf'])
    expect(storyTypesFor('en', null)).toEqual(['asbab', 'qudsi', 'name'])
    expect(stories({ types: ['salaf'] }, content('en'))).toEqual([])
    expect(STORY_TYPES).toContain('story')
    expect(STORY_SOURCED).not.toContain('story')
    expect(stories({ types: ['story'] })).toEqual([])
  })
  it('the types take their turns, the next standing in where the language has none', () => {
    const s = stories({ types: ['asbab', 'qudsi', 'name', 'salaf'] })
    const kinds = s.map((a) => (a.url.startsWith('/hadith/') ? 'asbab' : a.url.split('/')[2]))
    expect(kinds.slice(0, 4)).toEqual(['asbab', 'qudsi', 'name', 'salaf'])
  })
})

describe('4. a tap opens the right text with its source', () => {
  it('the payload carries the item’s page, and each page reads the same item', () => {
    const s = stories({ types: ['asbab', 'qudsi', 'name', 'salaf'] })
    for (const a of s) {
      const n = toNotification(a, false, 'ios')
      expect(n.extra).toEqual({ url: a.url, kind: 'story', at: a.at }) // `at` since build 42 (adhan-fix-1207.test.ts)
      const r = parseRoute(a.url)
      if (a.url.startsWith('/hadith/')) {
        expect(r).toEqual({ view: 'hadith', id: a.url.slice(8) })
        const day = ymdIn(new Date(a.at), RIYADH.timeZone)
        const x = ASBAB_AYAT[dayNo(day) % ASBAB_AYAT.length]
        expect(ASBAB_INDEX[`quran:${x.s}:${x.a}`][0]).toBe(a.url.slice(8))
      } else if (a.url.startsWith('/today/qudsi/')) {
        expect(r).toEqual({ view: 'today', tool: 'qudsi' })
        expect(qudsiOfPath(a.url)).toBe(Number(a.url.split('/').pop()))
      } else if (a.url.startsWith('/today/name/')) {
        expect(r).toEqual({ view: 'today', tool: 'name' })
        expect(nameOfPath(a.url)).toBe(Number(a.url.split('/').pop()))
      } else {
        expect(r).toEqual({ view: 'today', tool: 'salaf' })
        const c = salafOfPath(a.url)
        expect(c?.n).toBe(Number(a.url.split('/').pop()))
        expect(prefixOfAny(a.body, c!.text)).toBe(true)
      }
    }
    // the share link of the widget still opens with its image
    expect(parseRoute('/today/salaf/3/share')).toEqual({ view: 'today', tool: 'salaf' })
    // (only for the saying the link names: a number since taken out of the list shows the day's, final-review-1224 أ4.5)
    expect(read('web/src/v2/daily/salaf/SalafPage.tsx')).toContain('useState(() => !!named && /\\/share\\/?$/.test(location.pathname))')
  })
  it('the name card the notification names is the card its page opens (the daily names file’s own order)', () => {
    const daily = JSON.parse(read('data/names-daily.json')) as { epoch: string; entries: { n: number; name: string }[] }
    for (const day of ['2026-10-22', '2026-11-23', '2027-03-01', '2025-01-01']) {
      const c = nameCardOfDay(day)
      expect(daily.entries[c.n - 1].n).toBe(c.n)
      expect(daily.entries[c.n - 1].name).toBe(c.name)
    }
  })
  it('the qudsi page reads the number from the app’s files; the day’s card is unchanged without one', () => {
    const page = read('web/src/v2/home/qudsi/QudsiOfDay.tsx')
    expect(page).toContain('(n ? getQudsiNumber(content, n) : getQudsiToday(content))')
    expect(read('web/src/v2/daily/TodayView.tsx')).toContain('qudsi: QudsiPage')
  })
})
const prefixOfAny = (hook: string, text: string) => text.trim().startsWith(hook.endsWith('…') ? hook.slice(0, -1) : hook)

describe('5. no network: planned on the device from the app’s own content', () => {
  it('planning never fetches', () => {
    const f = vi.fn(() => Promise.reject(new Error('offline')))
    vi.stubGlobal('fetch', f)
    expect(stories().length).toBe(STORY_AHEAD)
    expect(f).not.toHaveBeenCalled()
  })
  it('the planner has no request at all, and the content is read from the app’s own files only', () => {
    const planner = read('web/src/native/story-notif.ts')
    expect(planner).not.toMatch(/\bfetch\(|api\(|https?:\/\//)
    const loader = read('web/src/native/story-content.ts')
    expect(loader).not.toMatch(/api\(|https?:\/\//)
    expect(loader).toContain("fetch('/offline/suras.json')")
    expect(read('web/src/v2/home/qudsi/bundle.ts')).toContain('fetch(`/qudsi/${name}.json`)')
  })
  it('with the app’s files missing, a qudsi is not planned and the others still are', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('offline'))))
    const { loadStoryContent } = await import('../../web/src/native/story-content')
    const c = await loadStoryContent('ar')
    expect(c.qudsi).toBeNull()
    expect(c.suraName).toEqual({})
    const s = stories({}, c)
    expect(s.length).toBe(STORY_AHEAD)
    expect(s.some((a) => a.url.startsWith('/today/qudsi/'))).toBe(false)
    // «سبب النزول» names the sura by its number then
    const asb = s.find((a) => a.url.startsWith('/hadith/'))!
    expect(asb.body).toMatch(/^ما سبب نزول الآية [٠-٩]+ من سورة [٠-٩]+؟$/)
    expect(storyOfDay(ymd(TODAY), dayTimes(RIYADH, ymd(TODAY), { method: 'UmmAlQura', asr: 'shafi' }), on(), c, RIYADH.timeZone, NOW.getTime())?.kind).toBe('story')
  })
})
