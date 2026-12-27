// Add-on 0072-add25: the person's data kept on the device, no account. In the iOS/Android apps every key of the
// inventory lives in @capacitor/preferences (UserDefaults / SharedPreferences), loaded into memory before the first
// render, with localStorage kept as a full copy; the one-time move from 1.0's localStorage; and the backup file.
// These run the storage layer against a fake Preferences and a fake localStorage (the simulator run is in
// relay/w1/0072-storage/README.md).
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { BLANK_KEY, createDeviceStorage, CURRENT_KEY, ERROR_KEY, isUserKey, JOURNAL_KEY, MOVED_KEY, plainPrefs, type PrefsApi } from '../../web/src/storage/device'
import { BACKUP_FORMAT, inBackup, makeBackup, NOT_IN_BACKUP, parseBackup, restoreBackup } from '../../web/src/storage/backup'
import { BACKUP_TEXT } from '../../web/src/storage/backup-strings'
import { nativeEntryHtml } from '../../web/native-build'

const ROOT = path.resolve(__dirname, '../..')
const SRC = path.join(ROOT, 'web/src')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const LANGS = ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'] as const

/** The inventory (README): the keys of web/src that hold the person's data (muslim.review.v1 since bb8ddc2;
 *  muslim.extraReminders.v1, the optional reminders of add-on 0072-add30 §5, native/alert-prefs.ts; muslim.fajrAlarm.v1,
 *  the Fajr alarm's switch and sound, native/fajr-alarm.ts, add-on 0072-add34 §ب6; muslim.prayer.minutes.v1, each
 *  prayer's own minutes, v2/daily/store.ts, add-on 0072-add69 §3; imuslim.qf.sync.v1, the Content Sync copy's file list and
 *  time of the Quran Foundation recitations downloaded, quran/downloads.ts, add-on 0072-add71 §1; muslim.preAlert.v1, the
 *  alert before the five prayers, native/alert-prefs.ts, add-on 0072-add68 §3; imuslim.hifz.v1, the memorisation plan's
 *  FSRS cards on this device only, quran/mushaf/hifz-store.ts, add-on 0072-add130 §1.1; muslim.home.cards.v1, «يومك» as cards, v2/home/yourday/model.ts,
 *  add-on 0072-add161 §2; «يومك وحفظك», add-on 0072-add163 §٢: muslim.wird.v1 the memorisation plan, muslim.wird.cards.v1
 *  the hadiths' review cards, muslim.qada.v1 the count of fasts to make up, muslim.today.state.v1 «حالي اليوم» on the
 *  device only, v2/wird/model.ts and forty-store.ts; imuslim.hifz.j01.v1 … j30.v1 the pages' review cards one key a
 *  juz for iCloud, quran/mushaf/hifz-keys.ts; muslim.icloud.v1, «مزامنة آي كلاود», this iPhone's switch for the iCloud
 *  copy, storage/cloud.ts SYNC_KEY, add-on 0072-add174 §5). */
const JUZ_KEYS = Array.from({ length: 30 }, (_, i) => `imuslim.hifz.j${String(i + 1).padStart(2, '0')}.v1`)
const INVENTORY = [
  'ask.pending',
  // Ramadan 1.4.0: «منبّه السحور» (native/suhoor.ts, suhoor-device.ts) and «أهدافي»'s one move into the first row
  'muslim.suhoor.v1',
  'muslim.suhoor.used',
  'muslim.shortcuts.goalsRow.v1',
  // «كل شيء يعمل من أول فتح» (1.4.0, defaults-140): the keys the person touched, the install's kind, the welcome journey's
  // record (native/first-run-defaults.ts, permission-journey.ts)
  'muslim.touched.v1',
  'muslim.firstRun.v1',
  'muslim.journey.v1',
  // the server's Hijri offset last read well (v2/daily/store.ts GLOBAL_OFFSET_KEY)
  'muslim.hijri.global.v1',
  // …and when it was read, with the occasions' kill switches (occasions-148, v2/daily/store.ts SERVER_HIJRI_KEY)
  'muslim.hijri.server.v1',
  'imuslim.downloads.queue.v1',
  'imuslim.downloads.v1',
  'imuslim.hifz.v1',
  ...JUZ_KEYS,
  // «المسلم الجديد» and «أول 30 يومًا» on this device only (add-on 0072-add160 §ج2; starter/new-muslim/store.ts)
  'imuslim.newmuslim.v1',
  // «ذكّرني كل يوم» of «أول 30 يومًا» in the premium design, an alert choice kept by «احذف نشاطي» (B17,
  // relay/w1/topics/newmuslim-premium.md; starter/new-muslim/premium/nm-remind-prefs.ts)
  'imuslim.newmuslim.remind.v1',
  // «ذكّرني قبلها» of «الشمس فوق الكعبة» in the premium Qibla screen, an alert choice kept by «احذف نشاطي» (B20,
  // relay/w1/topics/qibla-premium.md; v2/polish/qibla/qibla-remind-prefs.ts)
  'imuslim.qibla.remind.v1',
  'imuslim.qf.sync.v1',
  'imuslim.reader.v1',
  'imuslim.recitation.options.v1',
  'imuslim.reciter.v1',
  'imuslim.settings.v1',
  'imuslim.starter.v1',
  'imuslim.voiceChat.v1',
  'muslim.adhan.v1',
  'muslim.adhkar.v1',
  // the adhkar's reading mode: today's place in each list and the dhikrs without a number said (relay/w1/topics/
  // adhkar-focus.md G3.7, focus-model.ts FOCUS_KEY), and the vibration switch (G4.4, focus/haptics.ts HAPTICS_KEY)
  'muslim.adhkar.focus.v1',
  'muslim.haptics.v1',
  'muslim.adhkarReminders.v1',
  // the adhkar widget's categories in the order set in its settings, read back from the App Group (add-on 0072-add247
  // §1.4, native/widget-adhkar.ts ADHKAR_ORDER_KEY)
  'muslim.adhkarWidget.order.v1',
  'muslim.alertSound.v1',
  'muslim.cards.size.v1',
  'muslim.cards.style.v1',
  'muslim.cards.urdu.v1',
  'muslim.extraReminders.v1',
  'muslim.fajrAlarm.v1',
  'muslim.goals.v1',
  'muslim.mosques.v1', // «مسجدي» and «جامع الجمعة» (B18, web/src/daily/saved-mosques.ts)
  'muslim.ask.recent.v1', // «أسئلتك الأخيرة» (B19, web/src/v2/polish/ask/ask-store.ts)
  'muslim.ask.saved.v1', // «احفظ الإجابة» (B19)
  'muslim.ask.prefs.v1', // «احفظ أسئلتي الأخيرة» and «أعد السؤال تلقائيًا» (B19)
  'imuslim.downloads.wifiOnly.v1', // «التنزيل على الواي فاي فقط» and the queue that waits for Wi-Fi (B22, web/src/v2/polish/reciters/wifi-only.ts)
  'muslim.style.v1', // «نمط التصميم» and «المظهر», the «حبر» style's choice on this device (VITE_THEME_INK, web/src/theme/ink-prefs.ts), a setting kept by «احذف نشاطي»
  'muslim.home.cards.v1',
  // B16 (VITE_POLISH_CALENDAR): «مناسباتي» and «صيامي», on the phone and in the iCloud copy (native/my-calendar.ts)
  'muslim.myEvents.v1',
  'muslim.myFasts.v1',
  'muslim.icloud.v1',
  'muslim.hijri.offset.v1',
  'muslim.lang.v1',
  // the gentle reminders of the calendar's seasons (add-on 0072-add160 §ب10, native/alert-prefs.ts)
  'muslim.occasions.v1',
  // «مظهر المناسبات» and the day the Eid's gold last fell (islamic-art-1224.md; web/src/v2/occasions-art/look.ts)
  'muslim.occasions.look.v1',
  // «أيقونة المناسبات» (Talal 27 December 2026; web/src/native/occasion-icon.ts)
  'muslim.occasions.icon.v1',
  'muslim.occasions.glitter.v1',
  'muslim.eid.late.v1',
  'muslim.place.v1',
  // when a located place was last read, and the one a refresh replaced (the GPS refresh on open, sky-0072 v11)
  'muslim.place.gpsAt.v1',
  'muslim.place.previous.v1',
  // another city after a journey, waiting for the person's answer, and the one answered «ليس الآن» (add-on 0072-add174 §2)
  'muslim.place.pending.v1',
  'muslim.place.declined.v1',
  'muslim.prayed.v1',
  'muslim.preAlert.v1',
  'muslim.prayer.v1',
  'muslim.prayer.minutes.v1',
  'muslim.qada.v1',
  'muslim.push.v1',
  // the last ayah read in each sura (the reading screen, reader-1224; web/src/quran/read/places.ts)
  'muslim.reader.places.v1',
  'muslim.reading.v1',
  'muslim.review.v1',
  'muslim.shortcuts.order.v1',
  'muslim.sources.v1',
  // «قصة وفائدة» (add-on 0072-add246 §4, native/alert-prefs.ts)
  'muslim.storyNotif.v1',
  'muslim.tasbih.v1',
  'muslim.today.state.v1',
  // «يتوفر إصدار جديد»: the server's last reply and the person's «لاحقًا» on this device (build 44, native/update-rules.ts)
  'muslim.update.v1',
  'muslim.welcome.v1',
  'muslim.wird.cards.v1',
  'muslim.wird.v1',
  // the wird's gentle reminder after the chosen prayer (add-on 0072-add174 §4, native/alert-prefs.ts)
  'muslim.wirdReminder.v1',
]

class FakeLocal implements Storage {
  m = new Map<string, string>()
  /** A value longer than this is refused, as a full localStorage does (QuotaExceededError). */
  quota = Infinity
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
    if (String(v).length > this.quota) throw new Error('QuotaExceededError')
    this.m.set(k, String(v))
  }
  removeItem(k: string) {
    this.m.delete(k)
  }
  clear() {
    this.m.clear()
  }
}

/** UserDefaults / SharedPreferences as the plugin shows them. `failSetAt`: the n-th set (1-based) rejects;
 *  `corrupt`: a key read back with another value; `hang`: nothing ever answers. */
class FakePrefs implements PrefsApi {
  m = new Map<string, string>()
  sets = 0
  failSetAt = 0
  failAllSets = false
  /** Writes that never come back (the app killed before UserDefaults got them). */
  hangSets = false
  corrupt: string | null = null
  hang = false
  private wait<T>(v: T): Promise<T> {
    return this.hang ? new Promise<T>(() => {}) : Promise.resolve(v)
  }
  async get({ key }: { key: string }) {
    const v = this.m.get(key) ?? null
    return this.wait({ value: key === this.corrupt && v !== null ? v + 'x' : v })
  }
  async set({ key, value }: { key: string; value: string }) {
    this.sets++
    if (this.failAllSets || this.sets === this.failSetAt) throw new Error('UserDefaults refused')
    if (this.hangSets) return new Promise<void>(() => {})
    await this.wait(undefined)
    this.m.set(key, value)
  }
  async remove({ key }: { key: string }) {
    await this.wait(undefined)
    this.m.delete(key)
  }
  async keys() {
    return this.wait({ keys: [...this.m.keys()] })
  }
}

const app = (prefs: FakePrefs, local: FakeLocal | null, timeoutMs = 200) =>
  createDeviceStorage({ native: () => true, prefs: async () => prefs, local: () => local, timeoutMs })

/** What a 1.0 user's localStorage looks like after some weeks (the shapes of build 16, 4a2b510), with a key that is
 *  not the app's. */
const before1Reading = () =>
  JSON.stringify({ bookmarks: [{ sura: 18, aya: 10, first: 'إِذۡ', more: true, at: '2026-10-20T19:02:11.000Z' }], notes: [{ sura: 2, aya: 255, text: 'ملاحظة', first: 'ٱللَّهُ', more: true, at: '2026-10-21T21:40:00.000Z' }], ward: { days: 30, done: 7, reminder: true }, favReciters: [] })

function oneZeroUser(): FakeLocal {
  const l = new FakeLocal()
  const put = (k: string, v: unknown) => l.setItem(k, typeof v === 'string' ? v : JSON.stringify(v))
  put('imuslim.settings.v1', { lang: 'ar', fontSize: 'lg', simple: true, content: 'ar' })
  put('muslim.welcome.v1', '1')
  put('muslim.reading.v1', {
    bookmarks: [{ sura: 18, aya: 10, first: 'إِذۡ أَوَى ٱلۡفِتۡيَةُ إِلَى ٱلۡكَهۡفِ', more: true, at: '2026-10-20T19:02:11.000Z' }],
    notes: [{ sura: 2, aya: 255, text: 'أحفظها قبل النوم — مع أولادي', first: 'ٱللَّهُ لَآ إِلَٰهَ إِلَّا هُوَ', more: true, at: '2026-10-21T21:40:00.000Z' }],
    ward: { days: 30, done: 7, reminder: true },
    favReciters: [7, 102],
  })
  put('muslim.goals.v1', [{ id: 'g1', title: 'قراءة سورة الملك', createdAt: '2026-10-18', doneDays: ['2026-10-18', '2026-10-19', '2026-10-21'], target: 40 }])
  put('muslim.tasbih.v1', { day: '2026-10-24', total: 1033, word: 1, limit: 33, n: 12, custom: '', vibrate: true, after: false, step: 0 })
  put('muslim.place.v1', { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' })
  put('muslim.prayer.v1', { method: 'UmmAlQura', asr: 'shafi' })
  put('muslim.hijri.offset.v1', '0')
  put('imuslim.reader.v1', { mode: 'mushaf', last: { sura: 36, aya: 12 } })
  put('imuslim.reciter.v1', '102')
  put('imuslim.recitation.options.v1', { rate: 1, after: 'next' })
  put('muslim.sources.v1', { pins: { tafsir: 'saadi', hadith: 'best' }, picks: {}, declined: [], tipSeen: true })
  put('imuslim.starter.v1', { read: ['shahada', 'salah'], done: ['shahada'] })
  put('muslim.adhkar.v1', { day: '2026-10-24', n: { 'morning-3': 2 } })
  put('muslim.lang.v1', { prev: 'en', requested: ['swahili'] })
  put('imuslim.downloads.v1', { '102': { '36': 3_456_789, '67': 1_234_567 } })
  put('ask.pending', [{ id: 'q_abc', q: 'ما أركان الإسلام', at: Date.now() }])
  put('workbox-something', 'not ours')
  return l
}
const snapshot = (l: FakeLocal) => new Map(l.m)

describe('1. the inventory: one storage for every file', () => {
  const files = (dir: string): string[] =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : /\.(ts|tsx)$/.test(e.name) ? [path.join(dir, e.name)] : []))
  const code = (f: string) => fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/ .*$/gm, '')
  const all = files(SRC)

  it('no file of web/src touches localStorage itself except the storage layer; sessionStorage only for the index tab', () => {
    const direct = all.filter((f) => /\blocalStorage\b/.test(code(f))).map((f) => path.relative(SRC, f))
    expect(direct).toEqual(['storage/device.ts'])
    const session = all.filter((f) => /\bsessionStorage\b/.test(code(f))).map((f) => path.relative(SRC, f))
    // and the screen to give back after iOS ends the page's process (Talal 16 Dec §1.3, native/page-resume.ts) with the
    // memory gate's probe (thumbs-probe.ts, TEST builds): the tab's own state, never the person's data
    expect(session).toEqual(['native/page-resume.ts', 'quran/QuranIndex.tsx', 'thumbs-probe.ts'])
    expect(all.filter((f) => /\bindexedDB\b/.test(code(f)))).toEqual([])
  })

  it('every key literal of web/src is in the inventory and is a user key (80: the calendar’s seasons, add160 §ب10; «المسلم الجديد», add160 §ج2; home cards and the adhan, add163 §١ §٣; «يومك وحفظك», add163 §٢; the cards’ font size and Urdu face, add163 §٤; the question after a journey and the wird’s reminder, add174 §2 §4; the iCloud switch, add174 §5; «قصة وفائدة», add246 §4; the adhkar widget’s order, add247 §1.4; 34 more); the session tab is not', () => {
    const keys = new Set<string>()
    for (const f of all) for (const m of fs.readFileSync(f, 'utf8').matchAll(/['"`](i?muslim\.[A-Za-z0-9_.-]+|ask\.pending)['"`]/g)) keys.add(m[1])
    keys.delete('muslim.index.by')
    for (const k of ['muslim.pageResume', 'muslim.pageResume.used', 'muslim.pageResume.at', 'muslim.probe.held']) keys.delete(k)
    expect([...keys].sort()).toEqual([...INVENTORY].sort())
    expect(INVENTORY).toHaveLength(106) // «أيقونة المناسبات» (27 December 2026) + the last ayah of each sura (reader-1224) + «نمط التصميم» (ink-foundation-140) + the Eid's word said late, once (eid-late.ts) + the occasions' look and gold (islamic-art-1224) + 90 + «مسجدي» (B18) + the new-Muslim reminder (B17) + the ask's three device keys (B19) + my occasions and my fasting (B16) + «التنزيل على الواي فاي فقط» (B22) + the Qibla sun reminder (B20) + the server's Hijri file read (occasions-148)
    for (const k of INVENTORY) expect(isUserKey(k)).toBe(true)
    for (const k of [MOVED_KEY, JOURNAL_KEY, ERROR_KEY, 'workbox-something', 'muslim', 'muslim:widgets', 'ask.pendingx']) expect(isUserKey(k)).toBe(false)
  })

  it('the native build starts from main-native.tsx, which loads the storage before main.tsx; the web keeps main.tsx', () => {
    const entry = read('web/src/main-native.tsx')
    expect(entry).toContain("import { hydrateStorage } from './storage/device'")
    expect(entry).toMatch(/hydrateStorage\(\)\s*(?:\.then\(\(\) => startCloud\(\)\)\s*)?\.catch\(\(\) => undefined\)\s*\.finally\(\(\) => import\('\.\/main\.tsx'\)\)/)
    expect(read('web/index.html')).toContain('<script type="module" src="/src/main.tsx"></script>')
    const swapped = nativeEntryHtml(read('web/index.html'))
    expect(swapped).toContain('<script type="module" src="/src/main-native.tsx"></script>')
    expect(swapped).not.toContain('/src/main.tsx')
    const vite = read('web/vite.config.ts')
    expect(vite).toContain('handler: (html) => nativeEntryHtml(html),')
    expect(vite).toContain('native && nativeEntry,')
    expect(read('web/src/main.tsx')).not.toMatch(/hydrateStorage/)
  })

  it('nothing in the storage layer or the backup touches the network', () => {
    for (const f of ['device.ts', 'backup.ts', 'BackupSettings.tsx']) {
      const src = code(path.join(SRC, 'storage', f))
      expect(src).not.toMatch(/fetch\(|\bapi\(|XMLHttpRequest|sendBeacon|WebSocket|\/api\//)
    }
  })
})

describe('2–3. the apps: Preferences, and the one-time move from 1.0', () => {
  it('a 1.0 user: every user key is moved, read back the same, marked; localStorage is left as it was', async () => {
    const local = oneZeroUser()
    const before = snapshot(local)
    const prefs = new FakePrefs()
    const d = app(prefs, local)
    const st = await d.hydrate()
    expect(st.mode).toBe('prefs')
    expect(st.moved).toBe(17)
    expect(st.error).toBeNull()
    for (const [k, v] of before) {
      if (isUserKey(k)) expect(prefs.m.get(k)).toBe(v)
      else expect(prefs.m.has(k)).toBe(false)
    }
    expect(JSON.parse(prefs.m.get(MOVED_KEY)!)).toMatchObject({ v: 1, keys: 17 })
    // the person's keys as they were; beside them only the layer's mark that the copy is current
    expect(new Map([...snapshot(local)].filter(([k]) => k !== CURRENT_KEY))).toEqual(before)
    expect(local.getItem(CURRENT_KEY)).toBe('1')
    expect(JSON.parse(d.storage.getItem('muslim.reading.v1')!).notes[0].text).toBe('أحفظها قبل النوم — مع أولادي')
    expect(d.status().early).toEqual([])
  })

  it('after a wiped web view the data is all there, from Preferences, and localStorage is written again', async () => {
    const prefs = new FakePrefs()
    await app(prefs, oneZeroUser()).hydrate()
    const wiped = new FakeLocal()
    const d = app(prefs, wiped)
    const st = await d.hydrate()
    expect(st.mode).toBe('prefs')
    expect(st.moved).toBeNull()
    const reading = JSON.parse(d.storage.getItem('muslim.reading.v1')!)
    expect(reading.bookmarks[0]).toMatchObject({ sura: 18, aya: 10 })
    expect(reading.ward.done).toBe(7)
    expect(JSON.parse(d.storage.getItem('muslim.goals.v1')!)[0].doneDays).toHaveLength(3)
    expect(d.storage.getItem('muslim.welcome.v1')).toBe('1')
    expect(wiped.getItem('muslim.tasbih.v1')).toBe(prefs.m.get('muslim.tasbih.v1'))
    expect([...wiped.m.keys()].filter(isUserKey)).toHaveLength(17)
    expect(wiped.getItem(CURRENT_KEY)).toBe('1')
  })

  it('writes go to memory, to Preferences in order and to localStorage; the next launch reads Preferences', async () => {
    const prefs = new FakePrefs()
    const local = oneZeroUser()
    const d = app(prefs, local)
    await d.hydrate()
    d.storage.setItem('muslim.welcome.v1', '1')
    d.storage.setItem('muslim.tasbih.v1', '{"n":1}')
    d.storage.setItem('muslim.tasbih.v1', '{"n":2}')
    d.storage.removeItem('ask.pending')
    d.storage.setItem('muslim.prayed.v1', '{"2026-10-25":["fajr"]}')
    expect(d.storage.getItem('muslim.tasbih.v1')).toBe('{"n":2}')
    await d.flush()
    expect(prefs.m.get('muslim.tasbih.v1')).toBe('{"n":2}')
    expect(prefs.m.has('ask.pending')).toBe(false)
    expect(local.getItem('muslim.prayed.v1')).toBe('{"2026-10-25":["fajr"]}')
    expect(local.getItem('ask.pending')).toBeNull()
    const next = app(prefs, new FakeLocal())
    await next.hydrate()
    expect(next.storage.getItem('muslim.tasbih.v1')).toBe('{"n":2}')
    expect(next.storage.getItem('muslim.prayed.v1')).toBe('{"2026-10-25":["fajr"]}')
    expect(next.storage.getItem('ask.pending')).toBeNull()
  })

  it('a move that fails halfway: the app runs on localStorage with nothing lost; the next launch moves it whole', async () => {
    const local = oneZeroUser()
    const prefs = new FakePrefs()
    prefs.failSetAt = 6 // five keys are in Preferences, then UserDefaults refuses
    const first = app(prefs, local)
    const st = await first.hydrate()
    expect(st.mode).toBe('local')
    expect(st.error).toMatch(/UserDefaults refused/)
    expect(prefs.m.size).toBe(5)
    expect(prefs.m.has(MOVED_KEY)).toBe(false)
    expect(local.getItem(ERROR_KEY)).toMatch(/UserDefaults refused/)
    // The app works as before, on localStorage: the person's data is there, and what they do is kept.
    expect(JSON.parse(first.storage.getItem('muslim.reading.v1')!).favReciters).toEqual([7, 102])
    const movedFirst = [...prefs.m.keys()][0]
    first.storage.removeItem(movedFirst)
    first.storage.setItem('muslim.goals.v1', '[]')
    await first.flush()
    expect(local.getItem('muslim.goals.v1')).toBe('[]')
    expect(Object.keys(JSON.parse(local.getItem(JOURNAL_KEY)!)).sort()).toEqual([movedFirst, 'muslim.goals.v1'].sort())
    expect(prefs.sets).toBe(6) // nothing written to Preferences while it runs on localStorage
    // The next launch: Preferences works again.
    prefs.failSetAt = 0
    const second = app(prefs, local)
    const st2 = await second.hydrate()
    expect(st2.mode).toBe('prefs')
    expect(st2.moved).toBe(16)
    expect(prefs.m.has(movedFirst)).toBe(false) // removed in the meantime: not brought back
    expect(prefs.m.get('muslim.goals.v1')).toBe('[]')
    expect(st2.replayed).toBe(2)
    expect(local.getItem(JOURNAL_KEY)).toBeNull()
    expect(local.getItem(ERROR_KEY)).toBeNull()
    for (const [k, v] of local.m) if (isUserKey(k)) expect(prefs.m.get(k)).toBe(v)
    // And after that, a wiped web view loses nothing.
    const third = app(prefs, new FakeLocal())
    await third.hydrate()
    expect(third.storage.getItem('muslim.goals.v1')).toBe('[]')
    expect(third.storage.getItem(movedFirst)).toBeNull()
  })

  it('a value that does not read back the same is not marked moved; the app stays on localStorage', async () => {
    const local = oneZeroUser()
    const prefs = new FakePrefs()
    prefs.corrupt = 'muslim.reading.v1'
    const st = await app(prefs, local).hydrate()
    expect(st.mode).toBe('local')
    expect(st.error).toMatch(/not the same after the move: muslim\.reading\.v1/)
    expect(prefs.m.has(MOVED_KEY)).toBe(false)
  })

  it('Preferences that never answers: the app starts on localStorage after the wait, and the move is never marked late', async () => {
    const local = oneZeroUser()
    const prefs = new FakePrefs()
    prefs.hang = true
    const t0 = Date.now()
    const d = app(prefs, local, 50)
    const st = await d.hydrate()
    expect(Date.now() - t0).toBeLessThan(1000)
    expect(st.mode).toBe('local')
    expect(st.error).toMatch(/no answer/)
    expect(d.storage.getItem('imuslim.reciter.v1')).toBe('102')
    expect(prefs.m.has(MOVED_KEY)).toBe(false)
  })

  it('Capacitor’s plugin Proxy answers `then` too: handed over raw it is taken for a promise and fails; wrapped, it works', async () => {
    // As @capacitor/core's registerPlugin: every property is a native method, `then` included («not implemented»).
    const fake = new FakePrefs()
    const proxy = new Proxy({} as PrefsApi, {
      get: (_, prop) =>
        prop === 'then'
          ? (_ok: unknown, no: (e: Error) => void) => no(new Error('"Preferences.then()" is not implemented on ios'))
          : (o: never) => (fake as unknown as Record<string, (o: never) => unknown>)[prop as string](o),
    })
    const raw = await app(fake, oneZeroUser()).hydrate.call(null)
    expect(raw.mode).toBe('prefs') // the fake itself is a plain object
    const local = oneZeroUser()
    const bad = createDeviceStorage({ native: () => true, prefs: async () => proxy, local: () => local })
    const st = await bad.hydrate()
    expect(st.mode).toBe('local')
    expect(st.error).toMatch(/then\(\)" is not implemented/)
    expect(local.getItem(ERROR_KEY)).toMatch(/then\(\)" is not implemented/)
    const good = createDeviceStorage({ native: () => true, prefs: async () => plainPrefs(proxy), local: () => local })
    expect((await good.hydrate()).mode).toBe('prefs')
    expect(fake.m.get('muslim.welcome.v1')).toBe('1')
    expect(read('web/src/storage/device.ts')).toContain("prefs: async () => plainPrefs((await import('@capacitor/preferences')).Preferences),")
  })

  it('a plugin missing from the app (Preferences rejects): localStorage, as before', async () => {
    const local = oneZeroUser()
    const d = createDeviceStorage({ native: () => true, prefs: async () => Promise.reject(new Error('"Preferences" plugin is not implemented on ios')), local: () => local })
    const st = await d.hydrate()
    expect(st.mode).toBe('local')
    expect(d.storage.getItem('muslim.welcome.v1')).toBe('1')
    d.storage.setItem('muslim.welcome.v1', '1')
    expect(local.getItem('muslim.welcome.v1')).toBe('1')
  })

  it('a write Preferences refuses later stays journaled: the next launch writes that key, and only it', async () => {
    const local = oneZeroUser()
    const prefs = new FakePrefs()
    const d = app(prefs, local)
    await d.hydrate()
    prefs.failAllSets = true
    d.storage.setItem('muslim.goals.v1', '[{"id":"g2","title":"x","createdAt":"2026-10-25","doneDays":[]}]')
    await d.flush()
    expect(d.status().failedWrites).toBe(1)
    expect(Object.keys(JSON.parse(local.getItem(JOURNAL_KEY)!))).toEqual(['muslim.goals.v1'])
    prefs.failAllSets = false
    const next = app(prefs, local)
    const st = await next.hydrate()
    expect(st).toMatchObject({ mode: 'prefs', moved: null, replayed: 1 })
    expect(prefs.m.get('muslim.goals.v1')).toContain('"g2"')
    expect(local.getItem(JOURNAL_KEY)).toBeNull()
  })

  // The review's paths (Opus, 25 October): the system reclaims localStorage, and Preferences fails on that same launch.
  const settled = async () => {
    const prefs = new FakePrefs()
    await app(prefs, oneZeroUser()).hydrate()
    return { prefs, before: new Map([...prefs.m].filter(([k]) => isUserKey(k))) }
  }
  const blankLaunchWrites = (d: ReturnType<typeof app>) => {
    // What an empty app writes by itself (the settings' defaults), and what the person might press (the welcome).
    d.storage.setItem('imuslim.settings.v1', '{"lang":"ar","fontSize":"md","simple":false,"content":"ar"}')
    d.storage.setItem('muslim.welcome.v1', '1')
    d.storage.removeItem('muslim.reading.v1')
  }

  it('localStorage reclaimed and Preferences silent on that launch: nothing of that launch reaches Preferences; the next launch has everything', async () => {
    const { prefs, before } = await settled()
    const wiped = new FakeLocal()
    prefs.hang = true
    const blank = app(prefs, wiped, 50)
    const st = await blank.hydrate()
    expect(st).toMatchObject({ mode: 'local', blank: true })
    expect(st.error).toMatch(/no answer/)
    blankLaunchWrites(blank)
    expect(wiped.getItem(JOURNAL_KEY)).toBeNull()
    prefs.hang = false
    const next = app(prefs, wiped)
    const st2 = await next.hydrate()
    expect(st2).toMatchObject({ mode: 'prefs', moved: null, replayed: 0 })
    for (const [k, v] of before) {
      expect(prefs.m.get(k)).toBe(v)
      expect(next.storage.getItem(k)).toBe(v)
    }
    expect(JSON.parse(next.storage.getItem('muslim.reading.v1')!).notes[0].text).toBe('أحفظها قبل النوم — مع أولادي')
    expect(JSON.parse(next.storage.getItem('imuslim.settings.v1')!).fontSize).toBe('lg')
  })

  it('localStorage reclaimed and Preferences rejecting on that launch: the same, nothing lost', async () => {
    const { prefs, before } = await settled()
    const wiped = new FakeLocal()
    const blank = createDeviceStorage({ native: () => true, prefs: async () => Promise.reject(new Error('bridge not ready')), local: () => wiped })
    const st = await blank.hydrate()
    expect(st).toMatchObject({ mode: 'local', blank: true, error: 'bridge not ready' })
    blankLaunchWrites(blank)
    const next = app(prefs, wiped)
    expect((await next.hydrate()).mode).toBe('prefs')
    expect([...prefs.m].filter(([k]) => isUserKey(k)).length).toBe(before.size)
    for (const [k, v] of before) expect(next.storage.getItem(k)).toBe(v)
  })

  it('the app killed after a write, before Preferences got it: the next launch takes the newer value from localStorage', async () => {
    const local = oneZeroUser()
    const prefs = new FakePrefs()
    const d = app(prefs, local)
    await d.hydrate()
    prefs.hangSets = true
    const newer = '{"day":"2026-10-25","total":1040,"word":1,"limit":33,"n":19,"custom":"","vibrate":true,"after":false,"step":0}'
    d.storage.setItem('muslim.tasbih.v1', newer)
    d.storage.removeItem('ask.pending')
    // killed here: Preferences has the old values, localStorage the new ones and the journal
    expect(prefs.m.get('muslim.tasbih.v1')).not.toBe(newer)
    expect(Object.keys(JSON.parse(local.getItem(JOURNAL_KEY)!)).sort()).toEqual(['ask.pending', 'muslim.tasbih.v1'])
    prefs.hangSets = false
    const next = app(prefs, local)
    const st = await next.hydrate()
    expect(st).toMatchObject({ mode: 'prefs', replayed: 2 })
    expect(next.storage.getItem('muslim.tasbih.v1')).toBe(newer)
    expect(prefs.m.get('muslim.tasbih.v1')).toBe(newer)
    expect(prefs.m.has('ask.pending')).toBe(false)
    expect(local.getItem('muslim.tasbih.v1')).toBe(newer)
    expect(local.getItem(JOURNAL_KEY)).toBeNull()
  })

  it('a later write of the same key still on its way keeps it journaled when the earlier one is confirmed', async () => {
    const local = oneZeroUser()
    const prefs = new FakePrefs()
    const d = app(prefs, local)
    await d.hydrate()
    d.storage.setItem('muslim.welcome.v1', '1')
    await d.flush()
    expect(local.getItem(JOURNAL_KEY)).toBeNull()
    d.storage.setItem('muslim.hijri.offset.v1', '1')
    prefs.hangSets = true
    d.storage.setItem('muslim.hijri.offset.v1', '2')
    await new Promise((r) => setTimeout(r, 10))
    expect(JSON.parse(local.getItem(JOURNAL_KEY)!)).toHaveProperty(['muslim.hijri.offset.v1'])
    prefs.hangSets = false
    const next = app(prefs, local)
    await next.hydrate()
    expect(next.storage.getItem('muslim.hijri.offset.v1')).toBe('2')
  })

  it('localStorage full and then a Preferences write refused: the next launch deletes nothing and keeps what Preferences had', async () => {
    const local = oneZeroUser()
    const prefs = new FakePrefs()
    const d = app(prefs, local)
    await d.hydrate()
    const keysBefore = [...prefs.m.keys()].filter(isUserKey).sort()
    const oldReading = prefs.m.get('muslim.reading.v1')
    local.quota = 100 // the reading data and the journal no longer fit
    prefs.failAllSets = true
    d.storage.setItem('muslim.reading.v1', JSON.stringify({ bookmarks: [], notes: [{ sura: 1, aya: 1, text: 'x'.repeat(500), first: '', more: false, at: '' }], ward: { days: 30, done: 8, reminder: true }, favReciters: [] }))
    await d.flush()
    expect(d.status().failedWrites).toBe(1)
    local.quota = Infinity
    prefs.failAllSets = false
    const next = app(prefs, local)
    const st = await next.hydrate()
    expect(st.mode).toBe('prefs')
    expect([...prefs.m.keys()].filter(isUserKey).sort()).toEqual(keysBefore)
    expect(prefs.m.get('muslim.reading.v1')).toBe(oldReading)
    expect(next.storage.getItem('muslim.reading.v1')).toBe(oldReading)
  })

  it('the move deletes nothing: Preferences keys absent from localStorage stay (a reclaimed localStorage before the first move)', async () => {
    const prefs = new FakePrefs()
    prefs.m.set('muslim.reading.v1', '{"bookmarks":[{"sura":1,"aya":1}],"notes":[],"ward":{"days":30,"done":0,"reminder":false},"favReciters":[]}')
    const d = app(prefs, new FakeLocal())
    const st = await d.hydrate()
    expect(st).toMatchObject({ mode: 'prefs', moved: 0 })
    expect(prefs.m.has('muslim.reading.v1')).toBe(true)
    expect(JSON.parse(d.storage.getItem('muslim.reading.v1')!).bookmarks).toHaveLength(1)
  })

  // The second review's path (Opus, 26 October): the blank state must outlive the launch it began in.
  const silent = (prefs: FakePrefs, local: FakeLocal) => {
    prefs.hang = true
    return app(prefs, local, 50)
  }
  const addBookmark = (d: ReturnType<typeof app>) => {
    const r = JSON.parse(d.storage.getItem('muslim.reading.v1') ?? '{"bookmarks":[],"notes":[],"ward":{"days":30,"done":0,"reminder":false},"favReciters":[]}')
    r.bookmarks = [{ sura: 1, aya: 1, first: 'بِسۡمِ', more: false, at: '2026-10-26T01:00:00.000Z' }, ...r.bookmarks]
    d.storage.setItem('muslim.reading.v1', JSON.stringify(r))
  }

  it('L1 reclaimed + silent, L2 silent again, L3 good: the blank launches never reach Preferences; bookmarks and notes all there', async () => {
    const { prefs, before } = await settled()
    const wiped = new FakeLocal()
    const l1 = silent(prefs, wiped)
    expect(await l1.hydrate()).toMatchObject({ mode: 'local', blank: true })
    expect(wiped.getItem(BLANK_KEY)).not.toBeNull()
    blankLaunchWrites(l1)
    const l2 = silent(prefs, wiped)
    expect(await l2.hydrate()).toMatchObject({ mode: 'local', blank: true })
    addBookmark(l2)
    expect(wiped.getItem(JOURNAL_KEY)).toBeNull()
    prefs.hang = false
    const l3 = app(prefs, wiped)
    expect(await l3.hydrate()).toMatchObject({ mode: 'prefs', replayed: 0, moved: null })
    for (const [k, v] of before) expect(prefs.m.get(k)).toBe(v)
    const r = JSON.parse(l3.storage.getItem('muslim.reading.v1')!)
    expect(r.bookmarks).toHaveLength(1)
    expect(r.bookmarks[0].sura).toBe(18)
    expect(r.notes[0].text).toBe('أحفظها قبل النوم — مع أولادي')
    expect(wiped.getItem(BLANK_KEY)).toBeNull()
    expect(wiped.getItem(CURRENT_KEY)).toBe('1')
    // and the copy in localStorage is the person's data again
    expect(wiped.getItem('muslim.reading.v1')).toBe(before.get('muslim.reading.v1'))
  })

  it('a stale copy in localStorage (its write failed when full): a launch on it journals nothing, so the newer whole object in Preferences stays', async () => {
    const local = oneZeroUser()
    const prefs = new FakePrefs()
    const d = app(prefs, local)
    await d.hydrate()
    expect(local.getItem(CURRENT_KEY)).toBe('1')
    local.quota = 400 // the next reading data does not fit; Preferences takes it
    addBookmark(d)
    await d.flush()
    const newer = prefs.m.get('muslim.reading.v1')!
    expect(JSON.parse(newer).bookmarks).toHaveLength(2)
    expect(local.getItem(CURRENT_KEY)).toBeNull()
    local.quota = Infinity
    const down = silent(prefs, local)
    expect(await down.hydrate()).toMatchObject({ mode: 'local', blank: true })
    addBookmark(down) // on the stale copy: one bookmark
    expect(local.getItem(JOURNAL_KEY)).toBeNull()
    prefs.hang = false
    const next = app(prefs, local)
    expect(await next.hydrate()).toMatchObject({ mode: 'prefs', replayed: 0 })
    expect(prefs.m.get('muslim.reading.v1')).toBe(newer)
    expect(JSON.parse(next.storage.getItem('muslim.reading.v1')!).notes[0].text).toBe('أحفظها قبل النوم — مع أولادي')
  })

  it('a write localStorage refused (full) leaves the journal at once: a kill before Preferences confirms replays nothing stale', async () => {
    const local = oneZeroUser()
    const prefs = new FakePrefs()
    const d = app(prefs, local)
    await d.hydrate()
    local.quota = 100
    prefs.hangSets = true // Preferences got it (as far as the next launch knows, maybe not)
    const big = JSON.stringify({ bookmarks: [], notes: [{ sura: 3, aya: 3, text: 'y'.repeat(300), first: '', more: false, at: '' }], ward: { days: 30, done: 9, reminder: false }, favReciters: [] })
    d.storage.setItem('muslim.reading.v1', big)
    expect(local.getItem(JOURNAL_KEY)).toBeNull()
    local.quota = Infinity
    prefs.hangSets = false
    prefs.m.set('muslim.reading.v1', big) // UserDefaults had written it before the kill
    const next = app(prefs, local)
    expect(await next.hydrate()).toMatchObject({ mode: 'prefs', replayed: 0 })
    expect(next.storage.getItem('muslim.reading.v1')).toBe(big)
  })

  it('reclaimed before the first move, with a partial copy in Preferences: blank launches never write over it', async () => {
    const prefs = new FakePrefs()
    const partial = before1Reading()
    prefs.m.set('muslim.reading.v1', partial)
    const wiped = new FakeLocal()
    const l1 = createDeviceStorage({ native: () => true, prefs: async () => Promise.reject(new Error('no bridge')), local: () => wiped })
    expect(await l1.hydrate()).toMatchObject({ mode: 'local', blank: true })
    blankLaunchWrites(l1)
    addBookmark(l1)
    const l2 = app(prefs, wiped)
    expect(await l2.hydrate()).toMatchObject({ mode: 'prefs' })
    expect(prefs.m.get('muslim.reading.v1')).toBe(partial)
    expect(prefs.m.get('muslim.welcome.v1')).toBe('1') // a key Preferences lacked is taken
  })

  it('a 1.0 user whose first launch of 1.1 cannot reach Preferences: what they do then is in the move of the next launch', async () => {
    const local = oneZeroUser()
    const prefs = new FakePrefs()
    const first = silent(prefs, local)
    expect(await first.hydrate()).toMatchObject({ mode: 'local', blank: true })
    expect(local.getItem(BLANK_KEY)).toBeNull() // not reclaimed: 1.0's localStorage is the person's data
    addBookmark(first)
    prefs.hang = false
    const next = app(prefs, local)
    expect(await next.hydrate()).toMatchObject({ mode: 'prefs', moved: 17 })
    expect(JSON.parse(prefs.m.get('muslim.reading.v1')!).bookmarks).toHaveLength(2)
  })

  it('a move that fails after it started from localStorage: that launch journals, and the next move carries its writes', async () => {
    const local = oneZeroUser()
    const prefs = new FakePrefs()
    prefs.failSetAt = 3
    const first = app(prefs, local)
    expect(await first.hydrate()).toMatchObject({ mode: 'local', blank: false })
    expect(local.getItem(CURRENT_KEY)).toBe('1')
    first.storage.removeItem('muslim.goals.v1')
    expect(Object.keys(JSON.parse(local.getItem(JOURNAL_KEY)!))).toEqual(['muslim.goals.v1'])
    prefs.failSetAt = 0
    const next = app(prefs, local)
    expect(await next.hydrate()).toMatchObject({ mode: 'prefs', moved: 16, replayed: 1 })
    expect(prefs.m.has('muslim.goals.v1')).toBe(false)
  })

  it('a fresh install: nothing to move, marked, and the first write is kept', async () => {
    const prefs = new FakePrefs()
    const d = app(prefs, new FakeLocal())
    expect((await d.hydrate()).moved).toBe(0)
    d.storage.setItem('muslim.welcome.v1', '1')
    await d.flush()
    expect(prefs.m.get('muslim.welcome.v1')).toBe('1')
  })

  it('before the storage is ready, a read is counted as early (main-native.tsx keeps this list empty)', async () => {
    const local = oneZeroUser()
    const d = app(new FakePrefs(), local)
    expect(d.storage.getItem('muslim.welcome.v1')).toBe('1')
    expect(d.status()).toMatchObject({ mode: 'waiting', early: ['muslim.welcome.v1'] })
  })

  it('the web: localStorage itself, unchanged, errors included', async () => {
    const local = oneZeroUser()
    const g = globalThis as { localStorage?: Storage }
    const was = g.localStorage
    g.localStorage = local
    try {
      const d = createDeviceStorage({ native: () => false, prefs: async () => Promise.reject(new Error('never asked')), local: () => local })
      expect((await d.hydrate()).mode).toBe('web')
      d.storage.setItem('muslim.welcome.v1', '0')
      expect(local.getItem('muslim.welcome.v1')).toBe('0')
      g.localStorage = { getItem: () => { throw new Error('SecurityError') } } as unknown as Storage
      expect(() => d.storage.getItem('x')).toThrow('SecurityError')
    } finally {
      g.localStorage = was
    }
  })
})

describe('5. «نسخة احتياطية من بياناتي» and «استعادة»', () => {
  const entries = () => new Map([...oneZeroUser().m].filter(([k]) => isUserKey(k)))

  it('the file: this app’s format, the person’s data, without what belongs to this device alone', () => {
    const b = makeBackup(entries(), new Date('2026-10-25T10:00:00Z'))
    expect(b.format).toBe(BACKUP_FORMAT)
    expect(b.v).toBe(1)
    expect(Object.keys(b.data)).not.toContain('imuslim.downloads.v1')
    expect(Object.keys(b.data)).not.toContain('ask.pending')
    expect([...NOT_IN_BACKUP].sort()).toEqual(['ask.pending', 'imuslim.downloads.queue.v1', 'imuslim.downloads.v1', 'imuslim.qf.sync.v1', 'muslim.ask.recent.v1', 'muslim.ask.saved.v1', 'muslim.firstRun.v1', 'muslim.journey.v1', 'muslim.review.v1', 'muslim.update.v1'])
    expect(Object.keys(b.data)).not.toContain('workbox-something')
    expect(Object.keys(b.data)).toHaveLength(15)
    const back = parseBackup(JSON.stringify(b, null, 1))
    expect(back.ok && back.data).toEqual(b.data)
  })

  it('strict: anything that is not exactly such a file is refused, and nothing is touched', () => {
    const good = makeBackup(entries())
    const bad = (o: unknown) => parseBackup(typeof o === 'string' ? o : JSON.stringify(o))
    expect(bad('')).toEqual({ ok: false, reason: 'size' })
    expect(bad('x'.repeat(2 * 1024 * 1024 + 1))).toEqual({ ok: false, reason: 'size' })
    expect(bad('{not json')).toEqual({ ok: false, reason: 'json' })
    expect(bad([])).toEqual({ ok: false, reason: 'shape' })
    expect(bad({ ...good, format: 'other' })).toEqual({ ok: false, reason: 'shape' })
    expect(bad({ ...good, v: 2 })).toEqual({ ok: false, reason: 'shape' })
    expect(bad({ ...good, extra: 1 })).toEqual({ ok: false, reason: 'shape' })
    expect(bad({ ...good, created: 'yesterday' })).toEqual({ ok: false, reason: 'shape' })
    expect(bad({ ...good, data: {} })).toEqual({ ok: false, reason: 'shape' })
    expect(bad({ ...good, data: { ...good.data, 'evil.key': '1' } })).toEqual({ ok: false, reason: 'key' })
    expect(bad({ ...good, data: { ...good.data, 'storage.moved.v1': '1' } })).toEqual({ ok: false, reason: 'key' })
    expect(bad({ ...good, data: { ...good.data, 'imuslim.downloads.v1': '{}' } })).toEqual({ ok: false, reason: 'key' })
    expect(bad({ ...good, data: { ...good.data, 'muslim.welcome.v1': 1 } })).toEqual({ ok: false, reason: 'value' })
    expect(bad({ ...good, data: { ...good.data, 'muslim.goals.v1': '[{' } })).toEqual({ ok: false, reason: 'value' })
    expect(bad({ ...good, data: { ...good.data, 'muslim.goals.v1': '"' + 'x'.repeat(600_000) + '"' } })).toEqual({ ok: false, reason: 'value' })
  })

  it('restoring on another phone: the file’s keys are written and kept in Preferences; the rest stays', async () => {
    const file = JSON.stringify(makeBackup(entries()))
    const prefs = new FakePrefs()
    const phone = app(prefs, new FakeLocal())
    await phone.hydrate()
    phone.storage.setItem('imuslim.downloads.v1', '{"7":{"1":10}}')
    const p = parseBackup(file)
    expect(p.ok).toBe(true)
    if (!p.ok) return
    await restoreBackup(p.data, phone.storage, phone.flush)
    expect(JSON.parse(prefs.m.get('muslim.reading.v1')!).bookmarks).toHaveLength(1)
    expect(prefs.m.get('imuslim.downloads.v1')).toBe('{"7":{"1":10}}')
    for (const k of Object.keys(p.data)) expect(inBackup(k)).toBe(true)
  })

  it('its texts in the ten languages, without exclamation marks; the section only in the app', () => {
    for (const l of LANGS) {
      const t = BACKUP_TEXT[l]
      for (const v of Object.values(t)) {
        expect(v.length).toBeGreaterThan(0)
        expect(v).not.toMatch(/[!！]/)
      }
    }
    expect(BACKUP_TEXT.ar.backup).toBe('نسخة احتياطية من بياناتي')
    expect(BACKUP_TEXT.ar.restore).toBe('استعادة من نسخة')
    expect(read('web/src/components/Sheets.tsx')).toContain('{isNative() && <BackupSettings lang={lang} />}')
    // Off while this launch runs on localStorage: a restore then would not be kept (second Opus review).
    const ui = read('web/src/storage/BackupSettings.tsx')
    expect(ui).toContain("const ready = storageStatus().mode === 'prefs'")
    expect(ui.match(/disabled=\{busy \|\| !ready\}/g)).toHaveLength(2)
    expect(ui).toContain("if (!pending || storageStatus().mode !== 'prefs') return")
    expect(BACKUP_TEXT.ar.later).toBe('تعذّر تحميل بياناتك في هذا التشغيل، فالنسخ والاستعادة متاحان حين تفتح التطبيق مرة أخرى.')
  })
})

describe('2, 4. the plugin and the backups of the phone', () => {
  it('@capacitor/preferences at Capacitor 8, in both apps', async () => {
    const pkg = JSON.parse(read('web/package.json')) as { dependencies: Record<string, string> }
    expect(pkg.dependencies['@capacitor/preferences']).toBe('8.0.1')
    const { IOS_PLUGINS } = await import('../../web/capacitor.config')
    expect(IOS_PLUGINS).toContain('@capacitor/preferences')
    expect(read('web/ios/App/CapApp-SPM/Package.swift')).toContain('.package(name: "CapacitorPreferences", path: "../../../node_modules/@capacitor/preferences")')
    expect(read('web/android/capacitor.settings.gradle')).toContain("project(':capacitor-preferences').projectDir = new File('../node_modules/@capacitor/preferences/android')")
    expect(read('docs/COMPONENTS.csv')).toMatch(/^library,@capacitor\/preferences 8\.0\.1,/m)
  })

  it('Android Auto Backup keeps the SharedPreferences: allowed, and the rules only leave out the three downloaded folders (the alert sounds since add-on 0072-add174 §5)', () => {
    const manifest = read('web/android/app/src/main/AndroidManifest.xml')
    expect(manifest).toContain('android:allowBackup="true"')
    expect(manifest).toContain('android:dataExtractionRules="@xml/data_extraction_rules"')
    expect(manifest).toContain('android:fullBackupContent="@xml/backup_rules"')
    for (const f of ['backup_rules.xml', 'data_extraction_rules.xml']) {
      const x = read(`web/android/app/src/main/res/xml/${f}`).replace(/<!--[\s\S]*?-->/g, '')
      // An <include> would back up only what it names; none, so everything but the excluded folders is kept.
      expect(x).not.toMatch(/<include\b/)
      expect(x).not.toMatch(/domain="sharedpref"/)
      expect([...x.matchAll(/<exclude domain="([a-z]+)" path="([^"]+)" \/>/g)].map((m) => `${m[1]}:${m[2]}`).every((e) => ['file:muslim-offline/', 'file:Application Support/recitations/', 'file:sounds/'].includes(e))).toBe(true)
    }
  })
})
