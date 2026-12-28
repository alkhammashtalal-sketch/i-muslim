// Add-on 0072-add174 §5, idea #7: the bookmarks, the last place read, the wird, the khatma and the memorisation plan in
// the person's own iCloud (NSUbiquitousKeyValueStore), item by item, the newest of each; the switch in Settings; the
// store's limits; Android's Auto Backup instead; «احذف نشاطي» over every key of the one list CLOUD_KEYS.
// The merge runs against a fake iCloud store and the real storage layer (a fake Preferences), as icloud-0072.test.ts.
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createDeviceStorage, STAMPS_KEY, type PrefsApi } from '../../web/src/storage/device'
import {
  CLOUD_KEYS,
  CLOUD_TOTAL,
  fitted,
  MAX_CLOUD_VALUE,
  mergeKey,
  mergeOnce,
  resumeCloud,
  roomFor,
  startCloud,
  SYNC_KEY,
  syncOn,
  unsilenceForTests,
  type CloudApi,
  type CloudKey,
  type Entry,
} from '../../web/src/storage/cloud'
import { bytes, fitEntry, storeBudget } from '../../web/src/storage/cloud-fit'
import { eraseCloud } from '../../web/src/storage/erase-cloud'
import { ACTIVITY_FIELDS, cloudAfter, planErase, SETTINGS_KEYS } from '../../web/src/storage/erase'
import { SYNC_TEXT } from '../../web/src/storage/sync-strings'
import { BACKUP_TEXT } from '../../web/src/storage/backup-strings'
import { registerPack } from '../../web/src/i18n/pack-core'
import { ALL_LANGS } from '../../shared/langs'

const ROOT = path.resolve(__dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')

class FakeLocal implements Storage {
  m = new Map<string, string>()
  get length() {
    return this.m.size
  }
  key(i: number) {
    return [...this.m.keys()][i] ?? null
  }
  getItem(k: string) {
    return this.m.get(k) ?? null
  }
  setItem(k: string, v: string) {
    this.m.set(k, String(v))
  }
  removeItem(k: string) {
    this.m.delete(k)
  }
  clear() {
    this.m.clear()
  }
}
class FakePrefs implements PrefsApi {
  m = new Map<string, string>()
  async get({ key }: { key: string }) {
    return { value: this.m.get(key) ?? null }
  }
  async set({ key, value }: { key: string; value: string }) {
    this.m.set(key, value)
  }
  async remove({ key }: { key: string }) {
    this.m.delete(key)
  }
  async keys() {
    return { keys: [...this.m.keys()] }
  }
}
/** NSUbiquitousKeyValueStore as the plugin shows it, with the plugin's refusals (64 KB a value, 1 MB in all). */
class FakeCloud implements CloudApi {
  m = new Map<string, string>()
  signedIn = true
  calls: string[] = []
  sets: string[] = []
  listener: ((e: { reason: 'server' | 'initial' | 'quota' | 'account' | 'unknown'; keys: string[] }) => void) | null = null
  async available() {
    this.calls.push('available')
    return { available: this.signedIn }
  }
  async getAll() {
    this.calls.push('getAll')
    return { values: Object.fromEntries(this.m) }
  }
  async set({ key, value }: { key: string; value: string }) {
    this.calls.push('set')
    let total = bytes(key) + bytes(value)
    for (const [k, v] of this.m) if (k !== key) total += bytes(k) + bytes(v)
    if (bytes(value) > MAX_CLOUD_VALUE || total > 1024 * 1024) return { ok: false }
    this.sets.push(key)
    this.m.set(key, value)
    return { ok: true }
  }
  async addListener(_e: 'change', f: FakeCloud['listener'] & object) {
    this.listener = f
    return { remove: async () => void (this.listener = null) }
  }
  put(key: string, c: number, v: string | null, d = 'zz', x: Record<string, { c: number; t: number }> = {}, a: Record<string, number> = {}) {
    this.m.set(key, JSON.stringify({ c, t: c, d, v, x, a }))
  }
  entry(key: string) {
    return JSON.parse(this.m.get(key) ?? 'null') as Entry | null
  }
}
async function phone(seed: Record<string, string> = {}) {
  const local = new FakeLocal()
  for (const [k, v] of Object.entries(seed)) local.setItem(k, v)
  const d = createDeviceStorage({ native: () => true, prefs: async () => new FakePrefs(), local: () => local })
  await d.hydrate()
  return d
}
type Phone = Awaited<ReturnType<typeof phone>>
const NOW = Date.parse('2026-11-15T10:00:00Z')
const merge = (p: Phone, cloud: FakeCloud, now = NOW) => mergeOnce({ storage: p.storage, cloud, setApplying: () => {}, now: () => now })
/** A phone that has met iCloud before (counter `clock`), its keys stamped at `c`. */
const stamped = (p: Phone, dev: string, clock: number, keys: Record<string, number>, extra: Record<string, unknown> = {}) =>
  p.storage.setItem(
    STAMPS_KEY,
    JSON.stringify({ dev, clock, init: true, contact: true, keys: Object.fromEntries(Object.entries(keys).map(([k, c]) => [k, { c, t: c, d: dev }])), own: Object.fromEntries(Object.keys(keys).map((k) => [k, true])), ...extra }),
  )
const get = (p: Phone, k: string) => JSON.parse(p.storage.getItem(k) ?? 'null')
const card = (lastReview: string | undefined, reps: number, due = '2026-12-01T00:00:00.000Z') => ({ due, stability: 1, difficulty: 5, reps, lapses: 0, state: 2, ...(lastReview ? { last_review: lastReview } : {}) })
const bm = (sura: number, aya: number, at: string) => ({ sura, aya, first: 'ٱلَّذِينَ يُؤۡمِنُونَ بِٱلۡغَيۡبِ', more: true, at })

describe('what idea #7 adds to iCloud, and its keys in the one list', () => {
  it('the bookmarks and the khatma, the last place read, the wird and its cards, the memorisation’s cards by juz; the notes and «حالي اليوم» stay on the device', () => {
    expect(CLOUD_KEYS['muslim.reading.v1']).toBe('reading')
    expect(CLOUD_KEYS['imuslim.reader.v1']).toBe('fields')
    expect(CLOUD_KEYS['muslim.wird.v1']).toBe('plan')
    expect(CLOUD_KEYS['muslim.wird.cards.v1']).toBe('cards')
    for (let j = 1; j <= 30; j++) expect(CLOUD_KEYS[`imuslim.hifz.j${String(j).padStart(2, '0')}.v1` as CloudKey]).toBe('cards')
    expect(Object.keys(CLOUD_KEYS)).not.toContain('muslim.today.state.v1')
    expect(Object.keys(CLOUD_KEYS)).not.toContain('imuslim.hifz.v1') // the quiet line's day, on this device
    expect(Object.keys(CLOUD_KEYS)).not.toContain(SYNC_KEY) // the switch is this device's
    expect(SETTINGS_KEYS).toContain(SYNC_KEY) // kept by «احذف نشاطي», like the other settings
  })

  it('«احذف نشاطي» covers every key idea #7 copies: erased in iCloud (null), the reader with its place marked erased', () => {
    const o = { withLangPlace: false }
    const after = cloudAfter(planErase(new Map(), o, '2026-11-15T10:00:00.000Z'), o)
    for (const k of ['muslim.reading.v1', 'muslim.wird.v1', 'muslim.wird.cards.v1', 'imuslim.hifz.j01.v1', 'imuslim.hifz.j30.v1'] as CloudKey[]) expect(after(k), k).toBeNull()
    expect(JSON.parse(after('imuslim.reader.v1')!)).toEqual({ at: { last: '2026-11-15T10:00:00.000Z', lastPage: '2026-11-15T10:00:00.000Z' } })
    expect(ACTIVITY_FIELDS['imuslim.reader.v1']({ mode: 'ayah', last: { sura: 2, aya: 5 }, lastPage: 3 }, 'T')).toEqual({ mode: 'ayah', at: { last: 'T', lastPage: 'T' } })
  })
})

describe('item by item, the newest of each: never the whole key', () => {
  it('the reader: the place read on one phone and the paper chosen on the other both stay, whichever write is newer', async () => {
    const cloud = new FakeCloud()
    // phone B read 2:255 at 09:00 (its write, counter 20), and changed nothing else since
    cloud.put('imuslim.reader.v1', 20, JSON.stringify({ mode: 'mushaf', paper: 'white', last: { sura: 2, aya: 255 }, lastPage: 42, at: { last: '2026-11-15T09:00:00.000Z', lastPage: '2026-11-15T09:00:00.000Z', paper: '2026-11-01T00:00:00.000Z' } }), 'B')
    // phone A chose the cream paper at 09:30 (counter 21, newer), its place is older (2:1 on the 1st)
    const a = await phone({ 'imuslim.reader.v1': JSON.stringify({ mode: 'mushaf', paper: 'cream', last: { sura: 2, aya: 1 }, lastPage: 2, at: { last: '2026-11-01T00:00:00.000Z', lastPage: '2026-11-01T00:00:00.000Z', paper: '2026-11-15T09:30:00.000Z' } }) })
    stamped(a, 'A', 21, { 'imuslim.reader.v1': 21 })
    await merge(a, cloud)
    const r = get(a, 'imuslim.reader.v1')
    expect(r.paper).toBe('cream')
    expect(r.last).toEqual({ sura: 2, aya: 255 })
    expect(r.lastPage).toBe(42)
    // and what A sends is the same merge, newer than B's, so B takes it whole at its next launch
    const up = cloud.entry('imuslim.reader.v1')!
    expect(up.c).toBeGreaterThan(21)
    expect(JSON.parse(up.v!)).toMatchObject({ paper: 'cream', last: { sura: 2, aya: 255 } })
  })

  it('the reader: a field with no time (from before 1.3) gives way to one with a time, and is never dropped when only one side has it', () => {
    const local = JSON.stringify({ mode: 'ayah', translit: true })
    const there: Entry = { c: 9, t: 9, d: 'B', v: JSON.stringify({ mode: 'mushaf', at: { mode: '2026-11-10T00:00:00.000Z' }, edition: 'hafs' }) }
    const m = mergeKey('imuslim.reader.v1', { v: local, ver: { c: 3, t: 3, d: 'A' } }, there, false, NOW)
    expect(JSON.parse(m.v!)).toEqual({ mode: 'mushaf', translit: true, edition: 'hafs', at: { mode: '2026-11-10T00:00:00.000Z' } })
  })

  it('the reader: the erase’s mark removes a place read before it on the other phone; a place read after it stays', () => {
    const erased: Entry = { c: 41, t: NOW, d: 'me', v: JSON.stringify({ mode: 'mushaf', at: { last: '2026-11-15T10:00:00.000Z', lastPage: '2026-11-15T10:00:00.000Z' } }) }
    const before = JSON.stringify({ mode: 'mushaf', last: { sura: 3, aya: 7 }, lastPage: 50, at: { last: '2026-11-15T08:00:00.000Z', lastPage: '2026-11-15T08:00:00.000Z' } })
    expect(JSON.parse(mergeKey('imuslim.reader.v1', { v: before, ver: { c: 40, t: 1, d: 'B' } }, erased, false, NOW).v!).last).toBeUndefined()
    const after = before.replaceAll('2026-11-15T08:00:00.000Z', '2026-11-15T11:00:00.000Z')
    const kept = JSON.parse(mergeKey('imuslim.reader.v1', { v: after, ver: { c: 40, t: 1, d: 'B' } }, erased, false, NOW).v!)
    expect(kept.last).toEqual({ sura: 3, aya: 7 })
    expect(kept.lastPage).toBe(50)
  })

  it('the memorisation’s cards: each page the later review of the two; a card added on each phone in one juz both stay', async () => {
    const cloud = new FakeCloud()
    cloud.put('imuslim.hifz.j01.v1', 30, JSON.stringify({ v: 1, cards: { '2': card('2026-11-14T08:00:00.000Z', 4), '3': card('2026-11-10T08:00:00.000Z', 2), '5': card(undefined, 0, '2026-11-14T09:00:00.000Z') } }), 'B', {}, { '2': 10, '3': 10, '5': 29 })
    const a = await phone({ 'imuslim.hifz.j01.v1': JSON.stringify({ v: 1, cards: { '2': card('2026-11-12T08:00:00.000Z', 3), '3': card('2026-11-13T08:00:00.000Z', 3), '7': card(undefined, 0, '2026-11-13T09:00:00.000Z') } }) })
    stamped(a, 'A', 31, { 'imuslim.hifz.j01.v1': 31 }, { a: { 'imuslim.hifz.j01.v1': { '2': 10, '3': 10, '7': 31 } }, ownItems: { 'imuslim.hifz.j01.v1': ['2', '3', '7'] } })
    await merge(a, cloud)
    const cards = get(a, 'imuslim.hifz.j01.v1').cards
    expect(Object.keys(cards).sort()).toEqual(['2', '3', '5', '7'])
    expect(cards['2'].reps).toBe(4) // B reviewed page 2 last
    expect(cards['3'].reps).toBe(3) // A reviewed page 3 last
  })

  it('the cards: a deletion beats an older value; a card added again after the deletion stays', () => {
    const there: Entry = { c: 50, t: 50, d: 'B', v: JSON.stringify({ v: 1, cards: {} }), x: { '9': { c: 50, t: NOW } }, a: {} }
    const local = JSON.stringify({ v: 1, cards: { '9': card('2026-11-15T07:00:00.000Z', 6) } })
    expect(JSON.parse(mergeKey('muslim.wird.cards.v1', { v: local, ver: { c: 40, t: 40, d: 'A' }, a: { '9': 40 } }, there, false, NOW).v!).cards).toEqual({})
    expect(Object.keys(JSON.parse(mergeKey('muslim.wird.cards.v1', { v: local, ver: { c: 51, t: 51, d: 'A' }, a: { '9': 51 } }, there, false, NOW).v!).cards)).toEqual(['9'])
  })

  it('the khatma: one round keeps the furthest progress; «ابدأ من جديد» (a newer round) is not undone by the other phone’s old progress', () => {
    const r = (ward: object) => JSON.stringify({ bookmarks: [], notes: [], ward, favReciters: [] })
    const there = (ward: object, c: number): Entry => ({ c, t: c, d: 'B', v: r(ward) })
    const ward = (local: object, cloudWard: object, lc: number, cc: number) => JSON.parse(mergeKey('muslim.reading.v1', { v: r(local), ver: { c: lc, t: lc, d: 'A' } }, there(cloudWard, cc), false, NOW).v!).ward
    // the same round: the furthest, whichever is newer
    expect(ward({ days: 30, done: 9, reminder: true, since: 'S1' }, { days: 30, done: 7, reminder: false, since: 'S1' }, 5, 6).done).toBe(9)
    // a new round on A (done 0 since S2) against B's older round at 29: A's round
    expect(ward({ days: 30, done: 0, reminder: true, since: '2026-11-15T09:00:00.000Z' }, { days: 30, done: 29, reminder: true, since: '2026-10-01T00:00:00.000Z' }, 5, 6)).toMatchObject({ done: 0, since: '2026-11-15T09:00:00.000Z' })
    // a round started after 1.3 is newer than one from before it (no since)
    expect(ward({ days: 30, done: 1, reminder: false, since: '2026-11-15T09:00:00.000Z' }, { days: 30, done: 20, reminder: false }, 5, 6).done).toBe(1)
    // two rounds from before 1.3 of one length: the furthest, as before
    expect(ward({ days: 30, done: 4, reminder: false }, { days: 30, done: 8, reminder: false }, 5, 6).done).toBe(8)
  })

  it('the memorisation plan: the same plan keeps the furthest day memorised; another plan is the newer write', () => {
    const plan = (o: object) => JSON.stringify({ v: 1, what: { kind: 'juz', n: 30 }, lines: 5, after: { new: 'fajr', review: 'asr', khatma: 'isha' }, withKhatma: true, from: [78, 1], ends: [[78, 10], [78, 20]], done: 0, start: '2026-11-01', ...o })
    const m = (local: string, cloudV: string, lc: number, cc: number) => JSON.parse(mergeKey('muslim.wird.v1', { v: local, ver: { c: lc, t: lc, d: 'A' } }, { c: cc, t: cc, d: 'B', v: cloudV }, false, NOW).v!)
    // B newer (changed the review prayer) but behind: A's furthest day stays, B's prayer is taken
    expect(m(plan({ done: 2, doneOn: '2026-11-14' }), plan({ done: 1, doneOn: '2026-11-10', after: { new: 'fajr', review: 'maghrib', khatma: 'isha' } }), 5, 6)).toMatchObject({ done: 2, doneOn: '2026-11-14', after: { review: 'maghrib' } })
    // another plan (a new juz) newer: the new plan
    expect(m(plan({ done: 2 }), plan({ what: { kind: 'juz', n: 29 }, done: 0, start: '2026-11-15' }), 5, 6)).toMatchObject({ what: { n: 29 }, done: 0 })
  })

  it('the bookmarks: a deletion at a higher counter beats an older add; a bookmark made on each phone both stay', async () => {
    const cloud = new FakeCloud()
    cloud.put('muslim.reading.v1', 20, JSON.stringify({ bookmarks: [bm(3, 7, '2026-11-14T00:00:00.000Z')], ward: { days: 30, done: 0, reminder: false }, favReciters: [] }), 'B', { '2:255': { c: 20, t: NOW } }, { '3:7': 19 })
    const a = await phone({ 'muslim.reading.v1': JSON.stringify({ bookmarks: [bm(2, 255, '2026-11-01T00:00:00.000Z'), bm(18, 10, '2026-11-13T00:00:00.000Z')], notes: [{ sura: 1, aya: 1, text: 'خاصة' }], ward: { days: 30, done: 0, reminder: false }, favReciters: [] }) })
    stamped(a, 'A', 15, { 'muslim.reading.v1': 15 }, { a: { 'muslim.reading.v1': { '2:255': 10, '18:10': 15 } }, ownItems: { 'muslim.reading.v1': ['2:255', '18:10'] } })
    await merge(a, cloud)
    expect((get(a, 'muslim.reading.v1').bookmarks as { sura: number; aya: number }[]).map((b) => `${b.sura}:${b.aya}`).sort()).toEqual(['18:10', '3:7'])
    expect(JSON.parse(cloud.entry('muslim.reading.v1')!.v!).notes).toBeUndefined()
  })
})

describe('Apple’s limits: 64 KB an entry here, 1 MB and 1024 keys in all', () => {
  it('keys: 50 (B16’s occasions and fasting log), each far under Apple’s key length', () => {
    // the privacy page says what these are (site/public/**/privacy.html, «الإعدادات واللغة»; docs/PRIVACY.md): a new key is looked for there too
    expect(Object.keys(CLOUD_KEYS)).toHaveLength(50)
    expect(Object.keys(CLOUD_KEYS).length).toBeLessThan(1024)
    for (const k of Object.keys(CLOUD_KEYS)) expect(bytes(k)).toBeLessThanOrEqual(64)
    expect(CLOUD_TOTAL).toBeLessThan(1024 * 1024)
  })

  it('an entry is measured in UTF-8 bytes, as the plugin refuses it: Arabic bookmarks over 64 KB go without their oldest, every tombstone kept', () => {
    const many = Array.from({ length: 900 }, (_, i) => bm(1 + (i % 114), 1 + Math.floor(i / 114), new Date(NOW - i * 60_000).toISOString()))
    const v = JSON.stringify({ bookmarks: many, ward: { days: 30, done: 0, reminder: false }, favReciters: [] })
    expect(v.length).toBeLessThan(MAX_CLOUD_VALUE * 2)
    expect(bytes(v)).toBeGreaterThan(MAX_CLOUD_VALUE) // over by its bytes
    const x = { '9:9': { c: 3, t: NOW } }
    const e = fitEntry('muslim.reading.v1', { c: 5, t: 5, d: 'A', v, x, a: Object.fromEntries(many.map((b) => [`${b.sura}:${b.aya}`, 4])) })!
    expect(bytes(JSON.stringify(e))).toBeLessThanOrEqual(MAX_CLOUD_VALUE)
    const kept = JSON.parse(e.v!).bookmarks as { at: string }[]
    expect(kept.length).toBeGreaterThan(100)
    expect(kept.length).toBeLessThan(900)
    // the newest kept, the oldest left out; their adds go with them, the tombstones all stay
    expect(kept[0].at).toBe(many[0].at)
    expect(Math.min(...kept.map((b) => Date.parse(b.at)))).toBeGreaterThan(Date.parse(many[899].at))
    expect(Object.keys(e.a!)).toHaveLength(kept.length)
    expect(e.x).toEqual(x)
    // a key with no items to leave out stays on the device
    expect(fitEntry('imuslim.settings.v1', { c: 1, t: 1, d: 'A', v: JSON.stringify({ s: 'ب'.repeat(40_000) }) })).toBeUndefined()
  })

  it('a cut list goes once: the next launch finds it the same and sends nothing; the bookmarks left out stay on the phone', async () => {
    const many = Array.from({ length: 900 }, (_, i) => bm(1 + (i % 114), 1 + Math.floor(i / 114), new Date(NOW - i * 60_000).toISOString()))
    const cloud = new FakeCloud()
    cloud.put('muslim.welcome.v1', 2, '1')
    const a = await phone({ 'muslim.reading.v1': JSON.stringify({ bookmarks: many, notes: [], ward: { days: 30, done: 0, reminder: false }, favReciters: [] }) })
    const r1 = await merge(a, cloud)
    expect(r1.sent).toContain('muslim.reading.v1')
    const r2 = await merge(a, cloud, NOW + 1000)
    expect(r2.sent).not.toContain('muslim.reading.v1')
    expect(get(a, 'muslim.reading.v1').bookmarks).toHaveLength(900)
  })

  it('the whole store: a send that would take it over 960 KB is not made', async () => {
    const room = storeBudget({ a: 'x'.repeat(900 * 1024) })
    expect(room('b', 'y'.repeat(50 * 1024))).toBe(true)
    expect(room('c', 'z'.repeat(20 * 1024))).toBe(false)
    expect(room('a', 'x')).toBe(true) // a smaller value always fits
    // through cloud.ts: a small store passes unmeasured; a large one is measured by cloud-fit.ts
    expect((await roomFor({ a: 'x' }, [['b', 'y']]))('b', 'y')).toBe(true)
    const big = await roomFor({ a: 'ب'.repeat(400 * 1024) }, [['b', 'y'.repeat(200 * 1024)]])
    expect(big('b', 'y'.repeat(200 * 1024))).toBe(false) // 800 KB of Arabic letters + 200 KB > 960 KB
  })

  it('fitted: a short entry goes as it is unmeasured; a long one is measured and cut in cloud-fit.ts, which the code before the first screen does not load', async () => {
    expect(await fitted('muslim.goals.v1', '[]', {}, {})).toEqual({ v: '[]', x: {}, a: {} })
    const many = Array.from({ length: 900 }, (_, i) => bm(1 + (i % 114), 1 + Math.floor(i / 114), new Date(NOW - i * 60_000).toISOString()))
    const f = (await fitted('muslim.reading.v1', JSON.stringify({ bookmarks: many }), {}, {}))!
    expect(JSON.parse(f.v!).bookmarks.length).toBeLessThan(900)
    expect(read('web/src/storage/cloud.ts')).toMatch(/const fitModule = \(\) => import\('\.\/cloud-fit'\)/)
    expect(read('web/src/storage/cloud.ts')).not.toMatch(/from '\.\/cloud-fit'/)
    expect(read('web/src/storage/cloud.ts')).not.toMatch(/TextEncoder/)
  })

  it('the plugin refuses, whatever the page sends: a key over 128, a value over 64 KB, the 1025th key, and a write past 1 MB', () => {
    const swift = read('web/ios/App/App/CloudStorePlugin.swift')
    expect(swift).toContain('static let maxValue = 64 * 1024')
    expect(swift).toContain('static let maxTotal = 1024 * 1024')
    expect(swift).toContain('static let maxKeys = 1024')
    expect(swift).toMatch(/all\[key\] == nil && all\.count >= CloudStorePlugin\.maxKeys\) \|\| total > CloudStorePlugin\.maxTotal/)
  })
})

describe('the switch «مزامنة آي كلاود»: on by default with iCloud, off in Settings', () => {
  afterEach(() => unsilenceForTests())

  it('on unless the person turned it off', async () => {
    const p = await phone()
    expect(syncOn(p.storage)).toBe(true)
    p.storage.setItem(SYNC_KEY, '{"on":false}')
    expect(syncOn(p.storage)).toBe(false)
    p.storage.setItem(SYNC_KEY, '{"on":true}')
    expect(syncOn(p.storage)).toBe(true)
  })

  it('off: nothing is asked of iCloud or sent, but each write is stamped; on again: what was written meanwhile goes up item by item, and what came down opens the app again', async () => {
    vi.useFakeTimers()
    try {
      const cloud = new FakeCloud()
      cloud.put('muslim.reading.v1', 30, JSON.stringify({ bookmarks: [bm(3, 7, '2026-11-14T00:00:00.000Z')], ward: { days: 30, done: 0, reminder: false }, favReciters: [] }), 'B', {}, { '3:7': 30 })
      const p = await phone({ [SYNC_KEY]: '{"on":false}', 'muslim.reading.v1': JSON.stringify({ bookmarks: [], notes: [], ward: { days: 30, done: 0, reminder: false }, favReciters: [] }) })
      stamped(p, 'A', 12, { 'muslim.reading.v1': 12 })
      let wrote: (k: string) => void = () => {}
      let reloads = 0
      const r = await startCloud({ cloud, storage: p.storage, onWrite: (f) => (wrote = f), ios: true, ready: () => true, now: () => NOW, reload: () => reloads++ })
      expect(r).toBeNull()
      expect(cloud.calls).toEqual([])
      // a bookmark while off: stamped here, not sent
      p.storage.setItem('muslim.reading.v1', JSON.stringify({ bookmarks: [bm(2, 255, '2026-11-15T09:59:00.000Z')], notes: [], ward: { days: 30, done: 0, reminder: false }, favReciters: [] }))
      wrote('muslim.reading.v1')
      await vi.advanceTimersByTimeAsync(2000)
      expect(cloud.sets).toEqual([])
      const st = JSON.parse(p.storage.getItem(STAMPS_KEY)!)
      expect(st.keys['muslim.reading.v1'].c).toBe(13)
      expect(st.ownItems['muslim.reading.v1']).toEqual(['2:255'])
      // another phone's copy coming down while off: not merged
      cloud.listener?.({ reason: 'initial', keys: [] })
      await vi.advanceTimersByTimeAsync(10)
      expect(cloud.calls.filter((c) => c === 'getAll')).toHaveLength(0)
      // on again
      p.storage.setItem(SYNC_KEY, '{"on":true}')
      await resumeCloud()
      const ids = (get(p, 'muslim.reading.v1').bookmarks as { sura: number; aya: number }[]).map((b) => `${b.sura}:${b.aya}`).sort()
      expect(ids).toEqual(['2:255', '3:7'])
      expect((JSON.parse(cloud.entry('muslim.reading.v1')!.v!).bookmarks as { sura: number }[]).map((b) => b.sura).sort()).toEqual([2, 3])
      expect(reloads).toBe(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('off: «احذف نشاطي» still erases iCloud’s copy (so nothing erased comes back when it is turned on), and copies nothing of what stays', async () => {
    const cloud = new FakeCloud()
    cloud.put('muslim.reading.v1', 30, JSON.stringify({ bookmarks: [bm(3, 7, '2026-11-14T00:00:00.000Z')] }), 'B')
    cloud.put('imuslim.reader.v1', 30, JSON.stringify({ last: { sura: 3, aya: 7 } }), 'B')
    const p = await phone({ [SYNC_KEY]: '{"on":false}' })
    const o = { withLangPlace: false }
    const plan = planErase(new Map([['imuslim.reader.v1', JSON.stringify({ mode: 'ayah', last: { sura: 1, aya: 1 } })]]), o, '2026-11-15T10:00:00.000Z')
    await eraseCloud({ after: cloudAfter(plan, o), cloud, storage: p.storage, ios: true, now: () => NOW })
    expect(cloud.entry('muslim.reading.v1')!.v).toBeNull()
    expect(cloud.sets).not.toContain('imuslim.reader.v1') // its choices are not copied while off
    expect(cloud.sets).toContain('muslim.wird.v1')
    for (const k of cloud.sets) expect(cloud.entry(k)!.v, k).toBeNull()
  })
})

describe('the stores write what the merge needs', () => {
  it('the reader keeps each field’s time; the khatma its round; an emptied juz or hadith list stays as an empty key (a removed key would erase it whole in iCloud)', () => {
    const prefs = read('web/src/quran/prefs.ts')
    expect(prefs).toMatch(/JSON\.stringify\(v\) !== JSON\.stringify\(cur\[k as keyof Prefs\]\)\) at\[k\] = now/)
    const store = read('web/src/v2/reading/store.ts')
    // a new round (another length, or progress back to the start) takes a new `since`; the rule moved into newRound
    // with D4 (defaults-cond-140 2aca783f4, khatmaBegins reads it too), applied to the khatma as it is before the patch
    expect(store).toMatch(/const newRound = \(w: Ward, patch: Partial<Ward>\) => \(patch\.days !== undefined && patch\.days !== w\.days\) \|\| \(patch\.done === 0 && w\.done !== 0\)/)
    expect(store).toMatch(/ward: \{ \.\.\.data\.ward, \.\.\.patch, \.\.\.\(newRound\(data\.ward, patch\) \? \{ since: now\(\) \} : \{\}\) \}/)
    expect(read('web/src/quran/mushaf/hifz-store.ts')).toMatch(/if \(cards \|\| was\.length\) deviceStorage\.setItem\(k, JSON\.stringify\(\{ v: 1, cards: cards \?\? \{\} \}\)\)/)
    expect(read('web/src/v2/wird/forty-store.ts')).not.toMatch(/removeItem\(CARDS_KEY\)/)
  })
})

describe('Android: no iCloud; Auto Backup restores the data on a new phone', () => {
  it('backup on; the person’s data (SharedPreferences) in; only what is downloaded again left out: the offline copy, the recitations, the alert sounds', () => {
    const manifest = read('web/android/app/src/main/AndroidManifest.xml')
    expect(manifest).toMatch(/android:allowBackup="true"/)
    expect(manifest).toMatch(/android:fullBackupContent="@xml\/backup_rules"/)
    expect(manifest).toMatch(/android:dataExtractionRules="@xml\/data_extraction_rules"/)
    const excl = (xml: string) => [...xml.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<exclude domain="(\w+)" path="([^"]+)" \/>/g)].map((m) => `${m[1]}:${m[2]}`)
    const want = ['file:muslim-offline/', 'file:Application Support/recitations/', 'file:sounds/']
    const full = read('web/android/app/src/main/res/xml/backup_rules.xml')
    expect(excl(full)).toEqual(want)
    const d = read('web/android/app/src/main/res/xml/data_extraction_rules.xml')
    for (const part of ['cloud-backup', 'device-transfer']) expect(excl(d.match(new RegExp(`<${part}>[\\s\\S]*?</${part}>`))![0]), part).toEqual(want)
    for (const xml of [full, d]) expect(xml.replace(/<!--[\s\S]*?-->/g, '')).not.toMatch(/<include|domain="sharedpref"|domain="database"/)
    // the alert sounds are where the rules say (files/sounds), downloaded again when missing
    expect(read('web/android/app/src/main/java/com/alkhammashtalal/imuslim/AlertSoundsPlugin.java')).toContain('new File(getContext().getFilesDir(), "sounds")')
  })

  it('the line under «بياناتك» on Android says what Auto Backup does and does not: Google backup on, a new phone or a reinstall, no live sync, the downloads not in it', () => {
    expect(SYNC_TEXT.ar.android).toBe(
      'لا مزامنة بين الأجهزة في أندرويد. وإن كان النسخ الاحتياطي من جوجل مفعّلًا في إعدادات الجهاز، حفظ النظام بياناتك في حسابك على جوجل مرة في اليوم على الأكثر، وأعادها حين تثبّت التطبيق من جديد أو على جوال جديد بالحساب نفسه. وليست مزامنة حية: ما تغيّره على جوال لا يظهر على غيره. والتلاوات والمصاحف وأصوات التنبيه المنزّلة لا تدخل فيها، فتُنزَّل من جديد.',
    )
    const tsx = read('web/src/storage/SyncSettings.tsx')
    expect(tsx).toMatch(/const p = platform\(\)/)
    expect(tsx).toMatch(/if \(p === 'android'\)/)
    expect(tsx).not.toMatch(/registerPlugin|CloudStore/) // no iCloud on Android: the switch is the iPhone's
  })
})

describe('the words: «بياناتك» and the switch say what the code does, in the 32 languages', () => {
  const loadPacks = () => {
    for (const f of fs.readdirSync(path.join(ROOT, 'web/src/i18n/packs'))) registerPack(f.replace(/\.json$/, ''), JSON.parse(read(`web/src/i18n/packs/${f}`)))
  }
  it('the Arabic as written; the iPhone’s copy said under the switch, not in the general line', () => {
    expect(SYNC_TEXT.ar.label).toBe('مزامنة آي كلاود')
    expect(SYNC_TEXT.ar.on).toBe(
      'تُنسخ علاماتك وآخر موضع قرأته، والورد والختمة وخطة الحفظ ومراجعتها، وبعض إعداداتك، إلى حسابك في آي كلاود، فتجدها حين تفتح التطبيق على أجهزتك الأخرى بالحساب نفسه وعلى جوالك الجديد. ولا تُنسخ الملاحظات إليه.',
    )
    expect(SYNC_TEXT.ar.off).toBe('المزامنة مطفأة على هذا الجهاز: لا يُنسخ منه شيء إلى آي كلاود، ولا يؤخذ منه شيء. وما نُسخ قبلُ يبقى في حسابك، إلا ما تمسحه بـ«احذف نشاطي».')
    expect(SYNC_TEXT.ar.noAccount).toBe('آي كلاود غير مفعّل على هذا الجهاز، فلا يُنسخ إليه شيء.')
    expect(BACKUP_TEXT.ar.hint).toBe(
      'تُحفظ علاماتك وملاحظاتك وورْدك وإعداداتك على هذا الجهاز. وقد تدخل كلها في النسخة الاحتياطية التي يصنعها نظام جوالك إن فعّلتها. ويمكنك أن تحفظ نسخة منها في ملف، وتستعيدها منه على هذا الجهاز أو غيره.',
    )
    expect(BACKUP_TEXT.ar.hint).not.toMatch(/آي كلاود/)
  })

  it('every language has every line, none left in English but English, no «!»; iCloud in the language’s own letters where the others write it so', () => {
    loadPacks()
    const keys = ['label', 'on', 'off', 'noAccount', 'android'] as const
    for (const l of ALL_LANGS) {
      for (const k of keys) {
        expect(SYNC_TEXT[l][k], `${l}.${k}`).toBeTruthy()
        if (l !== 'en') expect(SYNC_TEXT[l][k], `${l}.${k}`).not.toBe(SYNC_TEXT.en[k])
        expect(SYNC_TEXT[l][k], `${l}.${k}`).not.toMatch(/!/)
      }
      expect(BACKUP_TEXT[l].hint, l).not.toMatch(/iCloud|آي كلاود|آئی کلاؤڈ|苹果云/)
    }
    for (const l of ['ar', 'ur', 'fa', 'ps', 'ku', 'bn', 'hi', 'ru', 'uz', 'zh', 'ja', 'th', 'am', 'ta', 'ml'] as const) for (const k of ['label', 'on', 'off', 'noAccount'] as const) expect(SYNC_TEXT[l][k], `${l}.${k}`).not.toMatch(/iCloud/)
  })
})
