// The occasions on everything (Talal, 27 December 2026 15:30: «حتى أيقونة التطبيق لو تسوي لها شيء لرمضان وتتعدل تلقائيا مع دخلة
// رمضان أو العيد وزي كذا أنا موافق، وبعد العيد وبعد رمضان وكذا خلاص ترجع زي ما كانت. وطبعا هذا الشيء يكون ماشي على كل حاجة احنا
// مسوينها، الوجت وغيره»): when the widgets and the watch hang the occasion's symbol (occasions/season-windows.ts), and the app icon
// that follows it and returns (native/occasion-icon.ts). The pictures: web/scripts/occasion-icons.py.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'

vi.hoisted(() => {
  ;(import.meta.env as Record<string, unknown>).VITE_OCC_LANTERNS = 'on'
})
import { activeKeys, occasionsAt, parseOccasionConfig, type DayTimes, type OccasionConfig, type OccasionContext } from '../../web/src/occasions/engine'
import { seasonWindows } from '../../web/src/occasions/season-windows'
import { iconStep, type Kept } from '../../web/src/native/occasion-icon'
import { dayTimes, type Ymd } from '../../web/src/daily/prayer'
import { addDays } from '../../web/src/native/add-days'
import { monthNumber } from '../../shared/hijri-months'
import { ALL_LANGS } from '../../shared/langs'
import { registerPack } from '../../web/src/i18n/pack-core'
import FLAGS from '../../web/release-flags.json'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const TZ = 'Asia/Riyadh'
const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: TZ }
const OPTS = { method: 'UmmAlQura' as const, asr: 'shafi' as const }
const times: DayTimes = (d) => {
  const t = dayTimes(RIYADH, d, OPTS)
  return { fajr: t.fajr.getTime(), maghrib: t.maghrib.getTime() }
}
const ymd = (s: string): Ymd => {
  const [y, m, d] = s.split('-').map(Number)
  return { y, m, d }
}
const at = (day: string, hh: number, mm = 0) => new Date(Date.UTC(ymd(day).y, ymd(day).m - 1, ymd(day).d, hh - 3, mm))
const fajr = (day: string) => times(ymd(day))!.fajr
const maghrib = (day: string) => times(ymd(day))!.maghrib
const FITR = { eidFitr: { on: true, date: '2027-03-09' } } as OccasionConfig
const ADHA = { eidAdha: { on: true, date: '2027-05-16' } } as OccasionConfig
const ctx = (now: Date, more: Partial<OccasionContext> = {}): OccasionContext => ({ now, timeZone: TZ, offset: 0, config: {}, times, ...more })

// Ramadan 1448 by Umm al-Qura: 1 Ramadan = 2027-02-08, 29 Ramadan = 2027-03-08, 1 Shawwal = 2027-03-09.
describe('the widgets’ windows are the engine’s own', () => {
  it('written sixty days ahead, Ramadan is there before it comes: from the Maghrib after Sha’ban’s thirtieth, to the Fajr after its own twenty-ninth while nobody has said the next month', () => {
    const w = seasonWindows(ctx(at('2027-01-20', 12)), 60)
    expect(w).toEqual([{ kind: 'ramadan', from: maghrib('2027-02-07'), to: fajr('2027-03-09') }])
    // the month announced a day earlier than the calendar, on the evening of 6 February (the server’s +1): from that Maghrib
    expect(seasonWindows(ctx(at('2027-02-06', 19), { offset: 1, named: [monthNumber(1448, 9)] }), 30)[0].from).toBe(maghrib('2027-02-06'))
  })
  it('once the server has said the month it begins at the Maghrib before, as the pages do; and the Eid announced follows it, its Fajr to its Maghrib alone', () => {
    const named = [monthNumber(1448, 9), monthNumber(1448, 10)]
    expect(seasonWindows(ctx(at('2027-02-07', 19), { named }), 60)).toEqual([{ kind: 'ramadan', from: maghrib('2027-02-07'), to: maghrib('2027-03-08') }])
    expect(seasonWindows(ctx(at('2027-03-08', 21), { config: FITR, named }), 60)).toEqual([{ kind: 'eidFitr', from: fajr('2027-03-09'), to: maghrib('2027-03-09') }])
  })
  it('no Eid without the server’s word, none in a country it was not announced to, none turned off, and no place: nothing', () => {
    expect(seasonWindows(ctx(at('2027-03-08', 21)), 90).map((w) => w.kind)).not.toContain('eidFitr')
    expect(seasonWindows(ctx(at('2027-03-08', 21), { config: FITR, phoneZone: 'Asia/Karachi' }), 5).map((w) => w.kind)).not.toContain('eidFitr')
    expect(seasonWindows(ctx(at('2027-01-20', 12), { config: { ramadan: { on: false } } }), 60)).toEqual([])
    expect(seasonWindows(ctx(at('2027-02-10', 12), { times: null }), 60)).toEqual([])
    expect(seasonWindows(ctx(at('2027-05-15', 21), { config: ADHA }), 10)).toEqual([{ kind: 'eidAdha', from: fajr('2027-05-16'), to: maghrib('2027-05-16') }])
  })
  it('hour by hour over a year, what the file says is what the page says, and no other day of the year has a symbol', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 365; i += 7) {
      const now = new Date(at('2027-01-01', 12).getTime() + i * 86_400_000)
      const c = ctx(now, { config: { ...FITR, ...ADHA } })
      const w = seasonWindows(c, 7)
      for (let h = 0; h < 7 * 24; h++) {
        const t = new Date(now.getTime() + h * 3_600_000)
        const keys = activeKeys(occasionsAt({ ...c, now: t }))
        const page = keys.includes('eidFitr') ? 'eidFitr' : keys.includes('eidAdha') ? 'eidAdha' : keys.includes('ramadan') ? 'ramadan' : null
        const widget = w.find((x) => t.getTime() >= x.from && t.getTime() < x.to)?.kind ?? null
        if (widget !== page) throw new Error(`${t.toISOString()}: the page ${page}, the widget ${widget}`)
        if (widget) seen.add(widget)
      }
    }
    expect([...seen].sort()).toEqual(['eidAdha', 'eidFitr', 'ramadan'])
  }, 60_000)
})

describe('the reviewer’s two questions about an Eid’s look are the server’s to answer, with no new version (occasions.md §5)', () => {
  const kinds = (from: string, hours: number, config: OccasionConfig) =>
    Array.from({ length: hours }, (_, h) => {
      const now = new Date(at(from, 12).getTime() + h * 3_600_000)
      return activeKeys(occasionsAt(ctx(now, { config }))).includes('eidAdha') ? 1 : 0
    }).join('')
  it('unsaid, or said badly: its day’s Fajr to its Maghrib, as before', () => {
    const day = kinds('2027-05-15', 96, ADHA)
    expect(day.indexOf('1')).toBe(16) // 04:00, the first hour after the Fajr of the 16th
    expect(day.split('1').length - 1).toBe(15) // to 18:00, its Maghrib ten minutes to seven
    for (const bad of [{ days: 0 }, { days: 9 }, { days: 1.5 }, { days: '3' }, { switchAt: 'dawn' }]) {
      const cfg = parseOccasionConfig({ eidAdha: { on: true, date: '2027-05-16', ...bad } })
      expect(kinds('2027-05-15', 96, cfg), JSON.stringify(bad)).toBe(day)
    }
  })
  it('«maghrib»: from the Maghrib before its day; «days»: 4, to the Maghrib of the thirteenth; never a moment outside, nor where the person is on another day', () => {
    const cfg = parseOccasionConfig({ eidAdha: { on: true, date: '2027-05-16', switchAt: 'maghrib', days: 4 } })
    expect(cfg.eidAdha).toEqual({ on: true, date: '2027-05-16', switchAt: 'maghrib', days: 4 })
    expect(seasonWindows(ctx(at('2027-05-15', 12), { config: cfg }), 10)).toEqual([{ kind: 'eidAdha', from: maghrib('2027-05-15'), to: maghrib('2027-05-19') }])
    expect(kinds('2027-05-10', 120, cfg)).not.toMatch(/1.*0/)
    expect(activeKeys(occasionsAt(ctx(at('2027-05-16', 12), { config: cfg, phoneZone: 'Asia/Tokyo' })))).not.toContain('eidAdha')
  })
})

describe('the widgets’ windows, what they cost and whose word they follow', () => {
  it('sixty days ahead make no new formatter for every hour asked: one a zone', () => {
    const real = Intl.DateTimeFormat
    let made = 0
    const spy = vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(((...a: ConstructorParameters<typeof Intl.DateTimeFormat>) => (made++, new real(...a))) as never)
    seasonWindows(ctx(at('2027-01-20', 12)), 60)
    const first = made
    made = 0
    seasonWindows(ctx(at('2027-01-21', 12)), 60)
    spy.mockRestore()
    // (it was a thousand, a fifth of a second at every writing of the widgets' file)
    expect([first <= 6, made]).toEqual([true, 0])
  })
  let swiftc = true
  try {
    execFileSync('xcrun', ['--find', 'swiftc'], { stdio: 'ignore' })
  } catch {
    swiftc = false
  }
  it.skipIf(!swiftc)('the iPhone’s, after the server’s word in the background: the file’s own window of that same day stands, a day moved is its Fajr to its Maghrib, one called off is gone', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'season-1227-'))
    fs.copyFileSync(path.join(import.meta.dirname, 'swift/season-1227-main.swift'), path.join(dir, 'main.swift'))
    const ios = path.join(ROOT, 'web/ios/App')
    execFileSync('xcrun', ['swiftc', '-o', path.join(dir, 'season'), `${ios}/MuslimWidgets/WidgetData.swift`, `${ios}/Shared/PrayerPlan.swift`, path.join(dir, 'main.swift')], { stdio: 'pipe' })
    const days = Array.from({ length: 6 }, (_, k) => {
      const date = `2027-05-${14 + k}`
      return { date, fajr: fajr(date), maghrib: maghrib(date) }
    })
    const eve = maghrib('2027-05-15')
    const long = [{ kind: 'eidAdha', from: eve, to: maghrib('2027-05-19') }]
    const one = (d: string) => [{ kind: 'eidAdha', from: fajr(d), to: maghrib(d) }]
    const asked = (season: object[] | undefined, word: object | null) => JSON.parse(execFileSync(path.join(dir, 'season'), [JSON.stringify({ days, season, word })], { encoding: 'utf8' }))
    expect(asked(long, { adha: '2027-05-16', at: 2 })).toEqual(long)
    expect(asked(one('2027-05-16'), { adha: '2027-05-16', at: 2 })).toEqual(one('2027-05-16'))
    expect(asked(long, { adha: '2027-05-17', at: 2 })).toEqual(one('2027-05-17'))
    expect(asked(long, { at: 2 })).toEqual([])
    // a word older than the file, or none: the file's
    expect(asked(long, { adha: '2027-05-17', at: 0 })).toEqual(long)
    expect(asked(long, null)).toEqual(long)
    // no occasion near, the look on: the word's Eid hangs its star
    expect(asked([], { adha: '2027-05-16', at: 2 })).toEqual(one('2027-05-16'))
    expect(asked([], null)).toEqual([])
    // the look turned off in the settings, or not in the build: the file has no `season`, and no word hangs anything
    expect(asked(undefined, { fitr: '2027-05-15', adha: '2027-05-16', at: 2 })).toEqual([])
    expect(asked(undefined, null)).toEqual([])
  }, 240_000)
})

describe('the icon: asked once, follows, and returns to the person’s own', () => {
  const run = (now: Parameters<typeof iconStep>[0], kept: Kept, occ: Parameters<typeof iconStep>[2]) => iconStep(now, kept, occ)
  it('out of an occasion nothing is asked and nothing changes; in the first one the question, and after either answer never again', () => {
    expect(run('ornate', {}, null)).toEqual({ do: 'nothing' })
    expect(run('ivory', {}, 'ramadan')).toEqual({ do: 'ask', icon: 'ramadan' })
    expect(run('ivory', { wish: 'off' }, 'eid')).toEqual({ do: 'nothing' })
  })
  it('a whole season: the icon the person had, Ramadan’s, the Eid’s, and the person’s again, whatever it was', () => {
    for (const own of ['ornate', 'classic', 'framed', 'ivory'] as const) {
      let icon: Parameters<typeof iconStep>[0] = own
      let kept: Kept = { wish: 'on' }
      const saw: string[] = []
      for (const occ of ['ramadan', 'ramadan', null, 'eid', 'eid', null, null] as const) {
        const s = run(icon, kept, occ)
        if (s.do === 'set') [icon, kept] = [s.icon, s.kept]
        saw.push(icon)
      }
      expect(saw).toEqual(['ramadan', 'ramadan', own, 'eid', 'eid', own, own])
      expect(kept).toEqual({ wish: 'on' })
      // straight from Ramadan into an Eid announced: still the person's own is what is kept
      const a = run(own, { wish: 'on' }, 'ramadan')
      const b = a.do === 'set' ? run(a.icon, a.kept, 'eid') : a
      expect(b).toEqual({ do: 'set', icon: 'eid', kept: { wish: 'on', own } })
    }
  })
  it('not on the day the app was installed, nor round a prayer’s time', async () => {
    const { deviceStorage } = await import('../../web/src/storage/device')
    const { newHere } = await import('../../web/src/native/occasion-icon')
    const read_ = vi.spyOn(deviceStorage, 'getItem').mockImplementation((k: string) => (k === 'muslim.firstRun.v1' ? JSON.stringify({ v: 140, kind: 'fresh', at: '2027-02-10T10:00:00.000Z' }) : null))
    expect([newHere(Date.parse('2027-02-10T12:00:00Z')), newHere(Date.parse('2027-02-11T10:00:01Z'))]).toEqual([true, false])
    read_.mockImplementation((k: string) => (k === 'muslim.firstRun.v1' ? JSON.stringify({ v: 140, kind: 'upgrade', at: '2027-02-10T10:00:00.000Z' }) : null))
    expect(newHere(Date.parse('2027-02-10T12:00:00Z'))).toBe(false)
    read_.mockRestore()
    expect(read('web/src/native/OccasionIcon.tsx')).toMatch(/return watchIcon\(\{[^}]*quiet: quietNow,\s*follow: \(\) => followOccasion\(occ\),\s*ask: setAsk,/)
  })
  it('the home come to rest: asked at once or not until the next time; the change alone is tried again, after a prayer’s time or a refusal, and three times at most', async () => {
    const { watchIcon } = await import('../../web/src/native/occasion-icon')
    vi.useFakeTimers()
    try {
      const now = { hidden: false, covered: false, quiet: false, says: null as 'ramadan' | 'refused' | null }
      let tries = 0
      const asked: string[] = []
      const rest = () => watchIcon({ hidden: () => now.hidden, covered: () => now.covered, quiet: () => now.quiet, follow: async () => (tries++, now.says), ask: (i) => asked.push(i) })
      const after = (ms: number) => vi.advanceTimersByTimeAsync(ms)
      // at rest: three seconds, then the question
      now.says = 'ramadan'
      let stop = rest()
      await after(2_900)
      expect([tries, asked]).toEqual([0, []])
      await after(200)
      expect([tries, asked]).toEqual([1, ['ramadan']])
      stop()
      // under another page: once it is closed
      now.covered = true
      stop = rest()
      await after(30_000)
      expect(asked.length).toBe(1)
      now.covered = false
      await after(3_000)
      expect(asked.length).toBe(2)
      stop()
      // round a prayer's time: nothing; after it the change is made, and no question opens under the person's hand
      now.quiet = true
      tries = 0
      stop = rest()
      await after(50 * 60_000)
      expect(tries).toBe(0)
      now.quiet = false
      await after(60_000)
      expect([tries, asked.length]).toEqual([1, 2])
      stop()
      // refused: a minute on, and the third is the last
      now.says = 'refused'
      tries = 0
      stop = rest()
      await after(10 * 60_000)
      expect(tries).toBe(3)
      stop()
      // the home left before its time: nothing
      tries = 0
      rest()()
      await after(10 * 60_000)
      expect(tries).toBe(0)
    } finally {
      vi.useRealTimers()
    }
  })
  it('nor on the day an update showed its own first pages', async () => {
    const { deviceStorage } = await import('../../web/src/storage/device')
    const { newHere } = await import('../../web/src/native/occasion-icon')
    const read_ = vi.spyOn(deviceStorage, 'getItem').mockImplementation((k: string) => (k === 'muslim.journey.v1' ? JSON.stringify({ v: 1, asked: {}, dismissed: {}, done: { at: '2027-02-10T10:00:00.000Z', how: 'start', kind: 'upgrade' } }) : null))
    expect([newHere(Date.parse('2027-02-10T10:00:09Z')), newHere(Date.parse('2027-02-11T10:00:01Z'))]).toEqual([true, false])
    read_.mockRestore()
  })
  it('the settings’ four ask which icon is up at the press, not what it was when the page was opened, and are drawn anew with it', () => {
    const s = read('web/src/native/AppIconSettings.tsx')
    expect(s.indexOf('const up = await currentAppIcon()')).toBeGreaterThan(s.indexOf('const pick = async'))
    expect(s).toContain('if (up && isOccIcon(up)) ownIconChosen()')
    expect(s).toContain('onKeptIcon(read)')
  })
  it('called off, turned off, or a build without it: an occasion’s icon left up goes back, and to the ordinary one when nothing is kept', () => {
    expect(run('eid', { wish: 'on', own: 'classic' }, null)).toEqual({ do: 'set', icon: 'classic', kept: { wish: 'on' } })
    expect(run('ramadan', { wish: 'off', own: 'ivory' }, 'ramadan')).toEqual({ do: 'set', icon: 'ivory', kept: { wish: 'off' } })
    expect(run('ramadan', {}, null)).toEqual({ do: 'set', icon: 'ornate', kept: {} })
  })
})

describe('its words, its switch, and where it stands', () => {
  it('the row and the question in the app’s 32 languages, whole; no exclamation mark (CLAUDE.md §11), no Latin letter in Arabic', async () => {
    const { OCC_ICON_TEXT } = await import('../../web/src/native/occasion-icon-strings')
    const dir = path.join(ROOT, 'web/src/i18n/packs')
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) registerPack(f.slice(0, -5), JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')))
    const langs = ALL_LANGS
    expect(langs.length).toBe(32)
    const said = new Set<string>()
    for (const l of langs) {
      const t = OCC_ICON_TEXT[l as 'ar']
      for (const [k, v] of Object.entries(t)) {
        expect(v.trim(), `${l} ${k}`).not.toBe('')
        expect(v, `${l} ${k}`).not.toMatch(/[!！]/)
      }
      expect(t.hintAndroid, l).toContain(t.noteAndroid.slice(0, 12))
      said.add(t.text)
    }
    expect(said.size).toBe(32)
    for (const v of Object.values(OCC_ICON_TEXT.ar)) expect(v).not.toMatch(/[A-Za-z]/)
  })
  it('two switches of their own in the build’s list, on; the settings’ row stands under «مظهر المناسبات»; the question at rest on the home page alone, in the apps', () => {
    // (off on the iPhone from the night of 27 December 2026 to the morning of the 28th: on GitHub's simulator the person's own did not return after
    // the Eid, 52135848696, for iOS refuses a second change while its notice of the first stands. Mended (icon-back-1227), the simulator's round
    // whole, 52160431116; and on Talal's own iPhone two changes one after the other were followed, the app open, 28 December 08:31)
    for (const set of [FLAGS.store, FLAGS.premium] as Record<string, string>[]) expect([set.VITE_OCC_WIDGETS, set.VITE_OCC_ICON]).toEqual(['on', 'on'])
    expect(read('web/src/v2/occasions-art/LookRow.tsx')).toMatch(/\{s\.lookHint\}\s*<\/p>\s*<OccasionIconRow lang=\{lang\} \/>/)
    expect(read('web/src/App.tsx')).toMatch(/\{isNative\(\) && \(\s*<Suspense fallback=\{null\}>\s*<OccasionIcon lang=\{lang\} atRest=\{atRest\} \/>/)
    // «مظهر المناسبات» off or on: the widgets are written again
    expect(read('web/src/v2/occasions-art/look.ts')).toContain("window.dispatchEvent(new Event('muslim:widgets'))")
  })
})

describe('the pictures', () => {
  const CAT = 'web/ios/App/App/Assets.xcassets'
  it('the iPhone’s two sets: 1024 × 1024, RGB without alpha, a light and a dark one each, and none the same as another', () => {
    const sums = new Set<string>()
    for (const n of ['Ramadan', 'Eid']) {
      const set = (JSON.parse(read(`${CAT}/AppIcon${n}.appiconset/Contents.json`)) as { images: { filename: string; size: string; appearances?: { value: string }[] }[] }).images
      expect(set.map((i) => [i.filename, i.size, i.appearances?.[0].value ?? 'any'])).toEqual([
        [`AppIcon${n}.png`, '1024x1024', 'any'],
        [`AppIcon${n}-dark.png`, '1024x1024', 'dark'],
      ])
      for (const i of set) {
        const b = fs.readFileSync(path.join(ROOT, CAT, `AppIcon${n}.appiconset`, i.filename))
        expect([b.readUInt32BE(16), b.readUInt32BE(20), b[24], b[25]], i.filename).toEqual([1024, 1024, 8, 2])
        sums.add(createHash('md5').update(b).digest('hex'))
      }
    }
    expect(sums.size).toBe(4)
  })
  it('the widgets’, the watch’s and Android’s lantern and stars, of the proportions the code draws them in', () => {
    const swift = read('web/ios/App/MuslimWidgets/Theme.swift')
    const java = read('web/android/app/src/main/java/com/alkhammashtalal/imuslim/widget/SeasonSpot.java')
    for (const [n, w, h] of [['ramadan', 84, 261], ['fitr', 90, 130], ['adha', 90, 130]] as const) {
      for (const t of ['MuslimWidgets', 'MuslimWatch']) {
        const b = fs.readFileSync(path.join(ROOT, `web/ios/App/${t}/Assets.xcassets/season-${n}.imageset/season-${n}.png`))
        expect([b.readUInt32BE(16), b.readUInt32BE(20)], `${t} ${n}`).toEqual([w, h])
      }
      expect(fs.existsSync(path.join(ROOT, `web/android/app/src/main/res/drawable-nodpi/season_${n}.webp`))).toBe(true)
    }
    expect([(261 / 84).toFixed(3), (130 / 90).toFixed(3)]).toEqual(['3.107', '1.444'])
    expect(swift).toContain('kind == "ramadan" ? 3.107 : 1.444')
    expect(java).toContain('LAMP = 3.107f, STAR = 1.444f')
  })
})

describe('the widgets', () => {
  it('the iPhone’s: every frame says how much room its own view leaves at that corner, by the padding in it; all of them under muslimLook; the tinted, the clear and StandBy without it', () => {
    const dir = 'web/ios/App/MuslimWidgets'
    const all = ['Views', 'MoreViews', 'NameViews', 'PagedViews'].map((f) => read(`${dir}/${f}.swift`)).join('\n')
    const frames = [...all.matchAll(/InsetFrame\(color:[^\n]*(?:\n[^\n]*shamsa:[^\n]*)?/g)].map((m) => m[0])
    expect(frames).toHaveLength(23)
    // the medallions' and the quiet card's own; every other names its room
    expect(frames.filter((f) => !f.includes('season:'))).toHaveLength(3)
    for (const f of frames.filter((x) => !x.includes('season:'))) expect(f).toContain('shamsa:')
    const more = read(`${dir}/MoreWidgets.swift`)
    expect(more).toContain('.modifier(SeasonLook(kind: entry.data?.season(at: entry.date)))')
    expect(more).toContain('content.environment(\\.mwSeason, mode == .fullColor && showsBackground ? kind : nil)')
  })
  it('the slim ornament stays inside the room it is given, whatever the room (Theme.swift SeasonMark.box, the same sums here)', () => {
    const swift = read('web/ios/App/MuslimWidgets/Theme.swift')
    expect(swift).toContain('let w = min(10, room - 8.5)')
    expect(swift).toContain('if lamp { return hung(7.5, w) }')
    expect(swift).toContain('let d = min(12, room - 6.5)')
    expect(swift).toContain('return CGRect(x: 11.9 - d / 2, y: 11.9 - d / 2, width: d, height: d)')
    // and never a speck: under eight points of width a lantern, under ten a star, is left out
    expect(swift).toContain('guard w >= 8 else { return nil }')
    expect(swift).toContain('guard d >= 10 else { return nil }')
    for (const room of [14, 15, 16, 17, 18, 20, 22]) {
      const w = Math.min(10, room - 8.5)
      if (w >= 8) expect(7.5 + w, `lamp ${room}`).toBeLessThanOrEqual(room - 1)
      // the star on the corner: clear of the words' own corner (as far in from the top as from the side, less a little)
      const d = Math.min(12, room - 6.5)
      if (d >= 10) expect(Math.hypot(room - 11.9, Math.max(0, Math.min(room, 13) - 11.9)), `star ${room}`).toBeGreaterThan(room >= 18 ? d / 2 : 0)
    }
  })
  it('where the corner holds words it hangs between the two ends of the head, eight points clear of both; on the medium ones with a medallion, on its lapis; and every paper card says its own place', () => {
    const dir = 'web/ios/App/MuslimWidgets'
    const theme = read(`${dir}/Theme.swift`)
    expect(theme).toContain('return gap >= w * 1.4 + 16 ? .at(x: end + gap / 2, w: w) : other')
    expect(theme).toContain('return free >= 11 + w * 1.4 + 8 ? .hang(w) : other')
    // the same sums: the lantern (w) and the star (1.4 w) in the narrowest gap it takes
    for (const w of [8, 8.5, 9, 11, 12]) expect((w * 1.4 + 16 - w * 1.4) / 2, `between ${w}`).toBeGreaterThanOrEqual(8)
    // by the box itself, not by the board: on every phone and iPad, on the lapis whole and inset as «السماء» insets it (LookMat: 7 each side),
    // the star's side nearest the paper is six of the phone's points past the gold line, and the middle of a head is the box's own middle
    expect(theme).toContain('static func besideMedallion(_ size: CGSize, _ s: CGFloat) -> SeasonSpot { .at(x: (size.width - size.height) / s + 18, w: 13) }')
    expect(theme).toContain('.frame(width: geo.size.width - 2 * m, height: geo.size.height - 2 * m)')
    const scale = (w: number, h: number) => Math.min(w / 380, h / 179)
    for (const [w, h] of [[364, 170], [360, 169], [348, 157], [345, 158], [338, 158], [329, 155], [321, 148], [378.5, 170], [342, 155]] as const)
      for (const inset of [0, 7 * scale(w, h)]) {
        const W = w - 2 * inset, H = h - 2 * inset, k = scale(W, H)
        const line = (W - H) / k, x = (W - H) / k + 18
        expect((x - (13 * 1.4) / 2 - line) * k, `${w} by ${h}, inset ${inset}`).toBeGreaterThanOrEqual(6)
        expect(W / k, 'wider than the board').toBeGreaterThanOrEqual(380 - 1e-9)
      }
    // no head is measured on the board's width
    for (const f of ['Views', 'NameViews', 'PagedViews']) expect(read(`${dir}/${f}.swift`)).not.toMatch(/\.between\((Board|board)\b/)
    const views = read(`${dir}/Views.swift`), more = read(`${dir}/MoreViews.swift`), names = read(`${dir}/NameViews.swift`), paged = read(`${dir}/PagedViews.swift`)
    expect((views + names).match(/season: \.besideMedallion\(size, s\)\)/g)).toHaveLength(2)
    expect((views + names).match(/return \.between\(/g)).toHaveLength(4)
    expect(paged.match(/return \.between\(/g)).toHaveLength(1)
    expect(more.match(/PaperCard\(board:[^\n]*\n?[^\n]*season:/g)).toHaveLength(5)
    // Ramadan's own widget has the largest
    expect(more).toContain('season: medium ? .hang(16) : .corner(title: block.title, .bold, 12.5, 12, or: .hang(10))')
    // and never a speck on a small phone: by the phone's own points
    expect(theme).toContain('static func seen(_ kind: String, width: CGFloat) -> Bool { kind == "ramadan" ? width * ratio(kind) >= 23.2 : width >= 8.5 }')
    expect(theme).toContain('let b = Self.box(kind, spot), Self.seen(kind, width: b.width * s) {')
  })
  it('as seen on every size (27 December 2026): none where both corners hold words, in the large sun widgets too, and no star of any sky behind it', () => {
    const dir = 'web/ios/App/MuslimWidgets'
    const theme = read(`${dir}/Theme.swift`)
    // a title that reaches it: none there; and from under «النص بالعربية» it goes to the free corner
    expect(read(`${dir}/Views.swift`)).toContain('return Board.small.width - 18 - MWInk.width(data.labels.nextPrayer, font: MWFont.plexName(.semibold), 12) >= 17 + 8 ? .slim(18) : .none')
    expect(read(`${dir}/NameViews.swift`)).toContain('if note && !large { return .hang(11) }')
    // the check that reads all this off the pictures, with the coordinator's limits, and the languages and widgets without one named in it
    const gap = read('web/scripts/season-gap.py')
    expect(gap).toContain('LEAST, HIGH, WIDE, FAR = 6.0, 22.0, 8.5, 30.0')
    expect(gap).toContain("BARE = {'next-small': 'vi', 'wird-small': 'ru sw so tl ml vi', 'fastlist-small': 'fr es ru so am tl pt it'}")
    // the sun path's «الشمسة» has none (SunPathLook.swift), and the one place where two stars of a night sky are taken for a word is named
    expect(gap).toContain("'sun-shamsa-small', 'sun-shamsa-medium', 'sun-shamsa-large'}")
    expect(gap).toContain("TWO_STARS = {'sun-lapis-medium': (316, 28, 340, 48), 'sun-gilded-medium': (316, 28, 340, 48)}")
    expect(gap).toContain("TWO_STARS.get(w, ()) if moment == 'night' and lang not in FROM_THE_RIGHT else ()")
    expect(gap).toContain("FROM_THE_RIGHT = {'ar', 'ur', 'fa', 'ps', 'ku'}")
    // by night the small «الصيام» is that calendar; by day its ornament is still asked for in all 32
    expect(gap).toContain("BARE_AT_NIGHT = {'fasting-small': BARE['fastlist-small']}")
    expect(gap).toContain("or (moment == 'night' and lang in BARE_AT_NIGHT.get(w, '').split())")
    // every sky, not the ones that remember to ask
    expect(theme).toContain('let places = (clear + SeasonMark.sky(season, in: geo.size, s: s)).map')
    expect(theme).toContain('let w = min(1, 44 * s / box.width), h = min(1, 66 * s / box.height)')
    // the small day and its weather: the temperature in one corner, the day’s name in the other
    expect(read(`${dir}/MoreViews.swift`)).toMatch(/nextLine\(data, s\)[\s\S]{0,400}season: \.none\)/)
    // the adhkar’s band: clear of its gold edge, of the name and of «1 / 12», and no star where it hangs; none in the two low bands
    expect(read(`${dir}/PagedViews.swift`)).toContain('guard large else { return .none }')
    expect(read(`${dir}/PagedViews.swift`)).toContain('guard let c = c else { return .at(x: 20, w: 10) }')
    expect(read(`${dir}/PagedViews.swift`)).toContain('if season != nil && large && counted { return [.rect(0, 0, 1, 1)] }')
    // «مسار الشمس»: the sky look has the place’s name there; A and B from the medium up, their night’s stars kept off it
    expect(read(`${dir}/SunPathWidget.swift`)).toContain('SunPathMediumView(data: entry.data, date: entry.date).sunPathBackground(entry)')
    expect(read(`${dir}/SunPathLook.swift`)).toContain('.seasonInSky(size != .small && entry.look != .shamsa ? entry.data : nil')
    expect(read(`${dir}/ManuscriptSun.swift`).match(/avoid: b\.hung\)/g)).toHaveLength(2)
  })
  it('the watch: no star behind the system’s clock nor under the date, and a first line that would reach the clock says the time alone', () => {
    const h = read('web/ios/App/MuslimWatch/HomeScreen.swift')
    expect(h).toContain('c.append(CGRect(x: rtl ? 0 : 226, y: 8, width: 102, height: 60))')
    expect(h).toContain('CGRect(x: 40, y: 310, width: 248, height: 74)')
    expect(h).toContain('Self.wide(adhan, 17 * k) <= room ? adhan : f.time.text')
  })

  let javac = true
  try {
    execFileSync('javac', ['-version'], { stdio: 'ignore' })
  } catch {
    javac = false
  }
  it.skipIf(!javac)('Android’s: over four thousand corners, sky and paper, with words at every padding and height, the ornament never touches one; whole where nothing stands', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'season-spot-'))
    const pkg = 'web/android/app/src/main/java/com/alkhammashtalal/imuslim/widget'
    execFileSync('javac', ['-d', dir, path.join(ROOT, pkg, 'SeasonSpot.java'), path.join(import.meta.dirname, 'java/SeasonSpotMain.java')], { stdio: 'pipe' })
    const r = JSON.parse(execFileSync('java', ['-cp', dir, 'com.alkhammashtalal.imuslim.widget.SeasonSpotMain'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }))
    expect(r).toMatchObject({ runs: 4000, touched: 0, whole: 2, shamsa: 14, covered: true })
    expect(r.none).toBeLessThan(600)
  }, 120_000)
  it('Android’s painter hangs it last, after everything is drawn, by the app’s own windows', () => {
    const p = read('web/android/app/src/main/java/com/alkhammashtalal/imuslim/widget/WidgetPainter.java')
    expect(p).toMatch(/mawaqif\(data\);\s*\}\s*season\(kind, data, now\);\s*out\.description/)
    expect(p).toContain('data.optJSONArray("season")')
  })
})

describe('Android’s icon', () => {
  it('changed only after the app is left, never under a recitation, an adhan or another screen of its own; the new entry on before the old goes off', () => {
    const j = read('web/android/app/src/main/java/com/alkhammashtalal/imuslim/AppIconPlugin.java')
    const set = /public void set\(PluginCall call\) \{[\s\S]*?\n {4}\}/.exec(j)![0]
    expect(set).not.toMatch(/[^.]\bapply\(/)
    // when, and by whose leaving: android-icon-0072.test.ts runs the plugin itself
    expect(j).toMatch(/handleOnStop\(\) \{[\s\S]*?if \(started == 0 && left && atHome\(\) && !settled\(app\)\) MAIN\.postDelayed\(CHANGE, LEFT_MS\)/)
    expect(j).toMatch(/handleOnStart\(\) \{\s*started\+\+;\s*MAIN\.removeCallbacks\(CHANGE\);/)
    expect(j).toContain('if (started == 0 && !settled(app) && quiet(app)) apply(app);')
    for (const w of ['numActivities > 1', 'FLAG_FOREGROUND_SERVICE', 'getNextAlarmClock()']) expect(j).toContain(w)
    expect(j.indexOf('COMPONENT_ENABLED_STATE_ENABLED, PackageManager.DONT_KILL_APP')).toBeLessThan(j.indexOf('COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP'))
    const manifest = read('web/android/app/src/main/AndroidManifest.xml')
    for (const [, alias] of [...j.matchAll(/\{ "[A-Za-z]*", "(Icon[A-Za-z]+)" \}/g)]) expect(manifest).toContain(`android:name=".${alias}"`)
    expect(read('web/android/app/src/main/java/com/alkhammashtalal/imuslim/MainActivity.java')).toContain('registerPlugin(AppIconPlugin.class);')
  })
})

// (last: it takes the modules anew)
describe('the icon, on the phone', () => {
  it('the switch: both systems, or one of them alone', async () => {
    const { iconInBuild } = await import('../../web/src/native/occasion-icon')
    const of = (v: string) => {
      vi.stubEnv('VITE_OCC_ICON', v)
      return ['ios', 'android'].filter((p) => iconInBuild(p))
    }
    expect([of('on'), of('ios'), of('android'), of('off'), of('')]).toEqual([['ios', 'android'], ['ios'], ['android'], [], []])
  })
  it('the person’s own is kept before it is taken down, let go only once it is up again, and put back as it was where the phone refuses', async () => {
    vi.resetModules()
    vi.stubEnv('VITE_OCC_ICON', 'on')
    const did: string[] = []
    let icon = 'ivory'
    let allows = true
    let slow: Promise<void> | null = null
    vi.doMock('../../web/src/storage/device', () => {
      const m = new Map([['muslim.occasions.icon.v1', JSON.stringify({ wish: 'on' })]])
      return { deviceStorage: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => (did.push(`keep ${v}`), void m.set(k, v)), removeItem: (k: string) => void m.delete(k) } }
    })
    vi.doMock('../../web/src/native/app-icon', async (real) => ({
      ...((await real()) as object),
      currentAppIcon: async () => icon,
      setAppIcon: async (i: string) => {
        did.push(`set ${i}`)
        const yes = allows
        if (slow) await slow
        if (yes) icon = i
        return yes
      },
    }))
    const { followOccasion, keptIcon, ownIconChosen, wishIcon } = await import('../../web/src/native/occasion-icon')
    allows = false
    expect(await followOccasion('ramadan')).toBe('refused')
    expect(did).toEqual(['keep {"wish":"on","own":"ivory"}', 'set ramadan', 'keep {"wish":"on"}'])
    allows = true
    did.length = 0
    await followOccasion('ramadan')
    expect(did).toEqual(['keep {"wish":"on","own":"ivory"}', 'set ramadan'])
    did.length = 0
    allows = false
    expect(await followOccasion(null)).toBe('refused')
    expect([did, keptIcon()]).toEqual([['set ivory'], { wish: 'on', own: 'ivory' }])
    allows = true
    did.length = 0
    expect(await followOccasion(null)).toBeNull()
    expect(did).toEqual(['set ivory', 'keep {"wish":"on"}'])
    // chosen by hand in the occasion: the occasions leave the icon alone from then on
    await followOccasion('eid')
    icon = 'classic'
    ownIconChosen()
    expect(await followOccasion('eid')).toBeNull()
    expect([icon, keptIcon()]).toEqual(['classic', { wish: 'off' }])
    // turned off, or on again, while the phone is still at a change: the last answer stands, whatever the phone says, and is followed after it
    for (const allowed of [true, false])
      for (const last of [false, true]) {
        icon = 'ivory'
        await wishIcon(true, null)
        let answer = () => {}
        slow = new Promise<void>((r) => (answer = r))
        allows = allowed
        const first = followOccasion('ramadan')
        await vi.waitFor(() => expect(did.at(-1)).toBe('set ramadan'))
        expect(await followOccasion('ramadan'), 'a second look meanwhile').toBe('refused')
        const second = [wishIcon(!last, 'ramadan'), wishIcon(last, 'ramadan')]
        answer()
        await first
        slow = null
        allows = true
        await Promise.all(second)
        await followOccasion('ramadan')
        expect([icon, keptIcon()], `${allowed} ${last}`).toEqual(last ? ['ramadan', { wish: 'on', own: 'ivory' }] : ['ivory', { wish: 'off' }])
        await wishIcon(false, 'ramadan')
        expect([icon, keptIcon()]).toEqual(['ivory', { wish: 'off' }])
        did.length = 0
      }
    vi.doUnmock('../../web/src/storage/device')
    vi.doUnmock('../../web/src/native/app-icon')
    vi.unstubAllEnvs()
    vi.resetModules()
  })
})
