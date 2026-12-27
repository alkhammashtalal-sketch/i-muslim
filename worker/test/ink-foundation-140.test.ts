// «حبر»'s foundation (relay/w1/topics/design-system-ink.md §7 steps 1–7; QUEUE 15 Dec 03:45 §2), behind VITE_THEME_INK:
//   1 the switch: nothing of «حبر» reaches a build without it (the code behind the flag, lazily; the strings in the
//     flag's pack table; the style sheets and the font only in the lazy chunk);
//   2 tokens-ink.css: the names of tokens.css mapped as §2 lists them, every rule under data-style="ink";
//   3 the day-and-night engine: before and after Fajr, Maghrib, no place, a high latitude, no change while reading, the
//     four choices of «المظهر»; the style's choice touches no other data of the reader's;
//   4 the time's light and its still stars;
//   6 contrast: every text on every background of both variants ≥ 4.5:1, every icon ≥ 3:1.
// Steps 5 and 7 (the shared components, and the screens in both styles) are e2e/ink-foundation-140.spec.ts.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { dayObject, timesOf, type Ymd } from '../../web/src/daily/prayer'
import { createInkSwitch, inkStateAt, naturalAt, sunTimes, boundsOn, atLocal, themeColorOf, type Appearance, type DayMoments, type InkPlace, type InkStyle } from '../../web/src/theme/ink-engine'
import { readStylePrefs, STYLE_DEFAULT, STYLE_KEY, writeStylePrefs } from '../../web/src/theme/ink-prefs'
import { SETTINGS_KEYS } from '../../web/src/storage/erase'
import { inBackup } from '../../web/src/storage/backup'
import { dropFlagTables, FLAG_TABLES } from '../../web/flag-packs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const code = (f: string) => read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')

const RIYADH: InkPlace = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh' }
const OSLO: InkPlace = { lat: 59.9139, lng: 10.7522, timeZone: 'Europe/Oslo' }
const TROMSO: InkPlace = { lat: 69.6492, lng: 18.9553, timeZone: 'Europe/Oslo' }
/** The app's prayer-times engine for a place, as theme/ink-runtime.ts momentsOn reads it (Umm al-Qura, Shafi'i). */
const engine =
  (p: InkPlace) =>
  (day: Ymd): DayMoments => {
    const t = timesOf(dayObject(p, day, { method: 'UmmAlQura', asr: 'shafi' }))
    return { fajr: t.fajr, sunrise: t.sunrise, asr: t.asr, maghrib: t.maghrib }
  }
/** A prayer-times engine that cannot give the day's times (what a high latitude may leave). */
const none = (): DayMoments => ({ fajr: new Date(NaN), sunrise: new Date(NaN), asr: new Date(NaN), maghrib: new Date(NaN) })
const at = (iso: string) => new Date(iso)
const min = 60_000
const plus = (d: Date, m: number) => new Date(d.getTime() + m * min)
const DEC14 = { y: 2026, m: 12, d: 14 }

describe('3. the engine: «الحبر والورق» from Fajr to Maghrib, «الليل» from Maghrib to Fajr', () => {
  const t = engine(RIYADH)(DEC14)
  it('a minute before Fajr is night («السحر»), a minute after is day («الفجر»), from the app’s own prayer times', () => {
    expect(naturalAt(plus(t.fajr, -1), RIYADH, engine(RIYADH))).toEqual({ variant: 'night', light: 'sahar', source: 'prayer' })
    expect(naturalAt(plus(t.fajr, 1), RIYADH, engine(RIYADH))).toEqual({ variant: 'day', light: 'fajr', source: 'prayer' })
  })
  it('the day’s light: «الفجر» until sunrise, «الضحى» until Asr, «العصر» until Maghrib', () => {
    expect(naturalAt(plus(t.sunrise, -1), RIYADH, engine(RIYADH)).light).toBe('fajr')
    expect(naturalAt(plus(t.sunrise, 1), RIYADH, engine(RIYADH)).light).toBe('duha')
    expect(naturalAt(plus(t.asr, -1), RIYADH, engine(RIYADH)).light).toBe('duha')
    expect(naturalAt(plus(t.asr, 1), RIYADH, engine(RIYADH)).light).toBe('asr')
  })
  it('a minute before Maghrib is day, a minute after is night («أول الليل»); later «آخر الليل», then «السحر»', () => {
    expect(naturalAt(plus(t.maghrib, -1), RIYADH, engine(RIYADH))).toMatchObject({ variant: 'day', light: 'asr' })
    expect(naturalAt(plus(t.maghrib, 1), RIYADH, engine(RIYADH))).toMatchObject({ variant: 'night', light: 'early' })
    expect(naturalAt(at('2026-12-14T23:45:00+03:00'), RIYADH, engine(RIYADH))).toMatchObject({ variant: 'night', light: 'late' })
    expect(naturalAt(at('2026-12-15T04:30:00+03:00'), RIYADH, engine(RIYADH))).toMatchObject({ variant: 'night', light: 'sahar' })
    // past midnight the night is still yesterday's Maghrib to today's Fajr
    expect(naturalAt(at('2026-12-15T00:30:00+03:00'), RIYADH, engine(RIYADH)).variant).toBe('night')
  })
  it('no place: 06:00 and 18:00 on the phone’s own clock', () => {
    const local = (h: number, m: number) => new Date(2026, 11, 14, h, m)
    expect(naturalAt(local(5, 59), null, engine(RIYADH))).toMatchObject({ variant: 'night', source: 'clock' })
    expect(naturalAt(local(6, 1), null, engine(RIYADH))).toMatchObject({ variant: 'day', source: 'clock' })
    expect(naturalAt(local(17, 59), null, engine(RIYADH))).toMatchObject({ variant: 'day', light: 'asr', source: 'clock' })
    expect(naturalAt(local(18, 1), null, engine(RIYADH))).toMatchObject({ variant: 'night', light: 'early', source: 'clock' })
  })
  it('a high latitude without the day’s prayer times: the astronomical sunrise and sunset', () => {
    const june = { y: 2026, m: 6, d: 21 }
    const b = boundsOn(june, OSLO, none)
    expect(b.source).toBe('sun')
    // Oslo, 21 June 2026: sunrise 03:54, sunset 22:44 local (timeanddate.com's table, ±3 min)
    expect(Math.abs(b.dawn.getTime() - at('2026-06-21T03:54:00+02:00').getTime())).toBeLessThan(4 * min)
    expect(Math.abs(b.dusk.getTime() - at('2026-06-21T22:44:00+02:00').getTime())).toBeLessThan(4 * min)
    expect(naturalAt(at('2026-06-21T12:00:00+02:00'), OSLO, none)).toMatchObject({ variant: 'day', source: 'sun' })
    expect(naturalAt(at('2026-06-21T23:30:00+02:00'), OSLO, none)).toMatchObject({ variant: 'night', source: 'sun' })
    // the app's own engine gives Oslo's summer times (adhan's high-latitude rule): they are used first
    expect(boundsOn(june, OSLO, engine(OSLO)).source).toBe('prayer')
  })
  it('beyond the polar circle, where the Sun neither rises nor sets: 06:00 and 18:00 in the place’s zone', () => {
    expect(sunTimes({ y: 2026, m: 6, d: 21 }, TROMSO.lat, TROMSO.lng)).toBeNull()
    expect(sunTimes({ y: 2026, m: 12, d: 21 }, TROMSO.lat, TROMSO.lng)).toBeNull()
    for (const day of ['2026-06-21', '2026-12-21']) {
      expect(naturalAt(at(`${day}T05:59:00+0${day.includes('-06-') ? 2 : 1}:00`), TROMSO, none)).toMatchObject({ variant: 'night', source: 'clock' })
      expect(naturalAt(at(`${day}T06:01:00+0${day.includes('-06-') ? 2 : 1}:00`), TROMSO, none)).toMatchObject({ variant: 'day', source: 'clock' })
    }
    expect(atLocal({ y: 2026, m: 12, d: 21 }, 18, 'Europe/Oslo').toISOString()).toBe('2026-12-21T17:00:00.000Z')
    expect(atLocal({ y: 2026, m: 6, d: 21 }, 6, 'Asia/Riyadh').toISOString()).toBe('2026-06-21T03:00:00.000Z')
  })
  it('«المظهر»: auto follows the time; the phone’s setting, always day and always night decide it', () => {
    const noon = at('2026-12-14T12:00:00+03:00')
    const night = at('2026-12-14T21:00:00+03:00')
    const s = (a: Appearance, now: Date, dark = false) => inkStateAt('ink', a, now, RIYADH, engine(RIYADH), dark)
    expect(s('auto', noon)).toMatchObject({ variant: 'day', light: 'duha' })
    expect(s('auto', night)).toMatchObject({ variant: 'night', light: 'early' })
    expect(s('system', noon, true)).toMatchObject({ variant: 'night', light: 'early' })
    expect(s('system', night, false)).toMatchObject({ variant: 'day', light: 'duha' })
    expect(s('system', night, true)).toMatchObject({ variant: 'night', light: 'early' })
    expect(s('day', night)).toMatchObject({ variant: 'day', light: 'duha' })
    expect(s('day', noon)).toMatchObject({ variant: 'day', light: 'duha' })
    expect(s('night', noon)).toMatchObject({ variant: 'night', light: 'early' })
    expect(s('night', at('2026-12-15T04:30:00+03:00'))).toMatchObject({ variant: 'night', light: 'sahar' })
  })
  it('no change while reading: the switch moves only when asked (opening, return, a move between screens, the setting)', () => {
    let now = plus(t.maghrib, -10)
    let prefs: { style: InkStyle; appearance: Appearance } = { style: 'ink', appearance: 'auto' }
    const applied: string[] = []
    const sw = createInkSwitch({ now: () => now, prefs: () => prefs, place: () => RIYADH, moments: engine(RIYADH), systemDark: () => false, apply: (s, r) => applied.push(`${r}:${s.variant}`) })
    expect(sw.refresh('open').variant).toBe('day')
    // Maghrib comes while the page is read: nothing moves
    now = plus(t.maghrib, 20)
    expect(sw.shown()!.variant).toBe('day')
    expect(applied).toEqual(['open:day'])
    // the next screen
    expect(sw.refresh('navigate').variant).toBe('night')
    // the same state again is not applied twice
    sw.refresh('resume')
    expect(applied).toEqual(['open:day', 'navigate:night'])
    prefs = { style: 'ink', appearance: 'day' }
    sw.refresh('setting')
    prefs = { style: 'ornate', appearance: 'day' }
    sw.refresh('setting')
    expect(applied).toEqual(['open:day', 'navigate:night', 'setting:day', 'setting:day'])
    expect(sw.shown()!.style).toBe('ornate')
    // anything else (a timer) is refused
    expect(sw.refresh('tick' as never).style).toBe('ornate')
    expect(applied).toHaveLength(4)
  })
  it('the page applies it only on those moments: no timer moves it (theme/ink-runtime.ts)', () => {
    const src = code('web/src/theme/ink-runtime.ts')
    expect(src).not.toMatch(/setInterval|requestAnimationFrame|setTimeout/)
    for (const ev of ["'visibilitychange'", "'resume'", "'pageshow'", 'NAVIGATE', "'popstate'", "'hashchange'"]) expect(src).toContain(ev)
    expect([...new Set([...src.matchAll(/refresh\('([a-z]+)'\)|look\('([a-z]+)'\)/g)].map((m) => m[1] ?? m[2]))].sort()).toEqual(['navigate', 'open', 'resume', 'setting'])
    // the bars follow: theme-color, color-scheme and the phone's clock, through its one owner (native/status-bar.ts;
    // clock-1225.test.ts), under any page's own word and the welcome's
    expect(src).toContain("meta('theme-color')")
    expect(src).toContain("meta('color-scheme')")
    expect(src).toMatch(/const ground = night \? 'night' : 'paper'/)
    expect(src).toMatch(/clockOver\(ground, rank, ends\)/)
    // and Android's two strips in the page's own colour, never the other look's sky (27 Dec 2026)
    expect(src.match(/statusBar\((?:shown|s)\.variant === 'night', themeColorOf\((?:shown|s)\)\)/g)).toHaveLength(2)
    expect(src).not.toMatch(/StatusBar\.|capacitor/)
    expect(themeColorOf({ style: 'ink', variant: 'day', light: 'duha', source: 'prayer' })).toBe('#F4EFE5')
    expect(themeColorOf({ style: 'ink', variant: 'night', light: 'early', source: 'prayer' })).toBe('#0D1828')
    expect(themeColorOf({ style: 'ink', variant: 'night', light: 'late', source: 'prayer' })).toBe('#0A1322')
  })
})

describe('3. the choice: one key of its own, and nothing else of the reader’s touched', () => {
  it('read back safely; the default is «حبر» (Talal 10:13), with «المظهر» auto; «مزخرف» kept once chosen', () => {
    // «حبر» the default since Talal's 10:13 «نفذ 2» (QUEUE 10:18); «مزخرف» kept once chosen
    expect(STYLE_DEFAULT).toEqual({ style: 'ink', appearance: 'auto' })
    expect(readStylePrefs('{"style":"ornate","appearance":"auto"}')).toEqual({ style: 'ornate', appearance: 'auto' })
    expect(readStylePrefs(null)).toEqual(STYLE_DEFAULT)
    expect(readStylePrefs('not json')).toEqual(STYLE_DEFAULT)
    expect(readStylePrefs('{"style":"neon","appearance":"dusk"}')).toEqual(STYLE_DEFAULT)
    expect(readStylePrefs('{"style":"ink","appearance":"night"}')).toEqual({ style: 'ink', appearance: 'night' })
  })
  it('switching the style back and forth writes muslim.style.v1 alone: every other key byte for byte', () => {
    const m = new Map<string, string>([
      ['imuslim.settings.v1', '{"lang":"ar","content":"ar","fontSize":"lg","simple":true,"look":"sky"}'],
      ['muslim.reading.v1', '{"bookmarks":[{"sura":18,"aya":10}],"notes":[{"text":"أحفظها"}]}'],
      ['muslim.place.v1', '{"lat":24.7,"lng":46.6,"timeZone":"Asia/Riyadh","source":"city"}'],
      ['muslim.goals.v1', '[{"id":"g1","doneDays":["2026-12-14"]}]'],
      ['imuslim.hifz.v1', '{"cards":[1,2,3]}'],
      ['muslim.tasbih.v1', '{"total":1033}'],
    ])
    const before = new Map(m)
    const writes: string[] = []
    const s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => (writes.push(k), m.set(k, v)), removeItem: (k: string) => (writes.push(`-${k}`), m.delete(k)) }
    for (const p of [
      { style: 'ink', appearance: 'auto' },
      { style: 'ink', appearance: 'night' },
      { style: 'ornate', appearance: 'night' },
      { style: 'ink', appearance: 'system' },
    ] as const)
      writeStylePrefs(s, p)
    expect(new Set(writes)).toEqual(new Set([STYLE_KEY]))
    for (const [k, v] of before) expect(m.get(k), k).toBe(v)
    expect(JSON.parse(m.get(STYLE_KEY)!)).toEqual({ style: 'ink', appearance: 'system' })
  })
  it('a setting: kept by «احذف نشاطي», carried by the backup, in the storage inventory', () => {
    expect(STYLE_KEY).toBe('muslim.style.v1')
    expect(SETTINGS_KEYS).toContain(STYLE_KEY)
    expect(inBackup(STYLE_KEY)).toBe(true)
    expect(read('worker/test/storage-0072.test.ts')).toContain("'muslim.style.v1', //")
    // the settings block writes through the one module, never the storage itself
    const ui = code('web/src/theme/StyleSettings.tsx')
    expect(ui).not.toMatch(/deviceStorage|localStorage|setItem/)
    expect(ui.match(/saveStylePrefs\(/g)).toHaveLength(2)
  })
})

describe('1. the switch VITE_THEME_INK: off, nothing of «حبر» in the build', () => {
  const THEME = 'web/src/theme'
  const files = (d: string): string[] => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${d}/${e.name}`) : /\.(tsx?)$/.test(e.name) ? [`${d}/${e.name}`] : []))
  const all = files('web/src')
  it('the theme’s modules are reached from outside only by a lazy import with the switch on the same line', () => {
    let ways = 0
    for (const f of all.filter((f) => !f.startsWith(`${THEME}/`))) {
      const src = read(f)
      for (const m of src.matchAll(/^.*['"](\.\.?\/[^'"]*theme\/[^'"]*)['"].*$/gm)) {
        const line = m[0]
        if (/^\s*\/\//.test(line)) continue
        // a type alone (`import type`), which the build erases
        if (/^\s*import type /.test(line)) continue
        ways++
        // the switch on its line or the three before it (as worker/test/size-fix-140.test.ts reads a gate)
        const n = src.slice(0, m.index).split('\n').length
        expect(src.split('\n').slice(Math.max(0, n - 4), n).join('\n'), f).toMatch(/import\.meta\.env\.VITE_THEME_INK === 'on'/)
        expect(line, f).toMatch(/import\(/)
        expect(line, f).not.toMatch(/^\s*import\s/)
      }
    }
    // main.tsx (the runtime), Sheets.tsx (the settings block), Sources.tsx (the font's line), and B21's page
    // (v2/polish/settings/SettingsPremium.tsx: the same block, and its two rows' words for the search)
    // main.tsx's TEST build (VITE_SKY_TEST, the simulator's shots) the sixth
    // then the screens drawn in «حبر» (theme/<screen>/), one way each, from the screen's own file beside its ornate chunk
    // (v2/in-style.tsx): the times (v2/daily/PrayerTimes.tsx), the month (v2/daily/month/MonthPage.tsx), the adhkar's
    // reading mode, home and lists (v2/daily/adhkar/Adhkar.tsx) and a situation (v2/daily/mawaqif/Mawaqif.tsx)
    // second batch: the tasbih (v2/daily/tasbih/Tasbih.tsx), the calendar (v2/daily/Calendar.tsx) and the library
    // (library/premium/LibraryPremium.tsx)
    // third batch: «وِردي» (v2/reading/Ward.tsx), «أهدافي» (v2/daily/Goals.tsx), «المسلم الجديد» (starter/new-muslim/NewMuslim.tsx)
    // fourth batch: the mosques (v2/daily/Mosques.tsx), the qibla (v2/daily/Qibla.tsx), a conversation of
    // «اسأل» (v2/polish/ask/AskPremium.tsx)
    // fifth batch: «القرّاء» and «التنزيلات» (quran/Quran.tsx), «اللغة» (v2/lang/LangPicker.tsx), «عن التطبيق»
    // (components/About.tsx), «المصادر» (v2/sources/Sources.tsx), and the settings' dress (B21's page)
    // sixth batch, its second half: «رمضان» (v2/daily/ramadan/RamadanPage.tsx), the occasions and the reminders
    // (v2/daily/reminders/OccasionPage.tsx, ReminderPage.tsx), the first opening (v2/journey/Journey.tsx), «الخط والحجم»
    // (v2/reading/ReaderDisplay.tsx)
    // sixth batch, its first section: a hadith (v2/hadith/HadithPage.tsx), «رياض الصالحين» and a hadith of it
    // (v2/riyad/RiyadBook.tsx), «الأربعون» (v2/wird/Forty.tsx), the qudsi hadith (v2/home/qudsi/QudsiPage.tsx), «من أقوال السلف»
    // (v2/daily/salaf/SalafPage.tsx), «هو الله» and a name's page (v2/daily/names/Names.tsx, NamePage.tsx) with the ayah's own
    // font in a name's card and its sheet (NameCard.tsx, Names.tsx), «محفوظاتي» (quran/Quran.tsx), the Quran's search
    // (quran/mushaf/SearchPage.tsx), the memorised pages (quran/mushaf/HifzViews.tsx), «عن الترجمات»
    // (v2/sources/AboutTranslations.tsx), «خطتي» (v2/wird/WirdPlan.tsx) and «جلسة خمس دقائق» (v2/wird/FiveMinutes.tsx)
    // and the frame round the Quran's reading (quran/read/ReaderParts.tsx);
    // seventh batch: «اختبر حفظك» (v2/wird/SelfTest.tsx), «كلمات
    // القرآن» (v2/daily/words/WordByWord.tsx), a step of the starting path (starter/StarterStep.tsx), a book of the creed
    // (library/BookView.tsx) and «تحقّق بنفسك» (verify/Verify.tsx)
    const screens = 6 + 3 + 4 + 3 + 6 + 5 + (1 + 2 + 1 + 1 + 1 + 2 + 2 + 1 + 1 + 1 + 1 + 2) + (1 + 1 + 1 + 1 + 1) + 1
    expect(ways).toBe(6 + screens)
    expect(read('web/src/main.tsx')).toMatch(/import\.meta\.env\.VITE_THEME_INK === 'on'\n\s+\? import\('\.\/sky-test'\)\.then\(\(m\) => m\.applySkyTest\(\)\)\.then\(\(\) => import\('\.\/theme\/ink-runtime'\)\.then\(\(m\) => m\.startInk\(\), \(\) => undefined\)\)\n\s+: import\('\.\/sky-test'\)\.then\(\(m\) => m\.applySkyTest\(\)\)\n\s+\)\.finally\(start\)/)
    expect(read('web/src/main.tsx')).toMatch(/import\.meta\.env\.VITE_THEME_INK === 'on'\n\s+\? Promise\.all\(\[loadPack\(initialLang\(\)\), w0 && readyUi\(w0\) \? loadReadyUi\(w0\) : null, import\('\.\/theme\/ink-runtime'\)/)
  })
  it('off, each place folds to exactly what it was (the same element, the same call)', () => {
    const sheets = read('web/src/components/Sheets.tsx')
    const look = sheets.match(/\n {10}(<LookSettings [^\n]+)\n {8}<\/>\n {6}\) : \(\n {8}(<LookSettings [^\n]+)\n {6}\)\}/)
    expect(look).not.toBeNull()
    expect(look![1]).toBe(look![2])
    const src = read('web/src/v2/sources/Sources.tsx')
    const dua = src.match(/<\/Suspense>\n((?: {10}[^\n]*\n)+?) {8}<\/>\n {6}\) : \(\n((?: {8}[^\n]*\n)+?) {6}\)\}/)
    expect(dua).not.toBeNull()
    expect(dua![1].replace(/^ {2}/gm, '')).toBe(dua![2])
    // About, where the other fonts are named, names no font of «حبر»; its page is the element it was, whole
    const about = read('web/src/components/About.tsx')
    expect(about).not.toMatch(/InkCredit/)
    expect(about.match(/THEME_INK/g)).toHaveLength(2) // the line above the lazy way, and that way
    expect(about).toMatch(/\n {2}const page = \(\n {4}<main id="main" className="page" tabIndex=\{-1\}>/)
    const main = read('web/src/main.tsx')
    expect(main).toContain(': Promise.all([loadPack(initialLang()), w0 && readyUi(w0) ? loadReadyUi(w0) : null])\n  ).finally(start)')
  })
  it('the strings live in the flag’s pack table, dropped from all 22 packs without it', () => {
    const id = 'web/src/theme/strings-ink.ts#INK_TEXT'
    expect(FLAG_TABLES[id]).toEqual(['VITE_THEME_INK', 'on'])
    for (const f of fs.readdirSync(path.join(ROOT, 'web/src/i18n/packs')).filter((f) => f.endsWith('.json'))) {
      const src = read(`web/src/i18n/packs/${f}`)
      // the settings' and the font's line 17, the reading mode's «اضغط تمّ …» (the council of 24 Dec 2026, item 3), and «صُفّر العدّ» (its
      // fourth round, item 17)
      expect(Object.keys(JSON.parse(src)[id]), f).toHaveLength(19)
      expect(JSON.parse(dropFlagTables(src, {})!)[id], f).toBeUndefined()
    }
  })
  it('the style sheets and the font only in ink-styles.ts, which the runtime alone loads, lazily', () => {
    const styles = read(`${THEME}/ink-styles.ts`)
    expect([...styles.matchAll(/^import '([^']+)'$/gm)].map((m) => m[1])).toEqual([
      './fonts/markazi.css',
      './tokens-ink.css',
      './ink-components.css',
      // seventh batch: the Quran's reading and the sheets over it keep their elements in both looks (quran/read/, quran/mushaf/), so
      // their dress is here, read before the first sura opens
      './reader/read-ink.css',
      './reader/sheets-ink.css',
    ])
    for (const f of all) if (f !== `${THEME}/ink-runtime.ts`) expect(read(f), f).not.toMatch(/ink-styles/)
    expect(read(`${THEME}/ink-runtime.ts`)).toContain("import('./ink-styles')")
    for (const list of ['boot-css-web.ts', 'boot-css-native.ts']) expect(read(`web/src/styles/${list}`)).not.toMatch(/tokens-ink|ink-components|read-ink|sheets-ink|markazi/i)
  })
})

/** The CSS of a file as [selector, declarations] pairs (no nesting in these files). */
function rules(css: string): [string, Record<string, string>][] {
  const out: [string, Record<string, string>][] = []
  for (const m of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const decl: Record<string, string> = {}
    for (const d of m[2].split(';')) {
      const i = d.indexOf(':')
      if (i > 0) decl[d.slice(0, i).trim()] = d.slice(i + 1).trim()
    }
    out.push([m[1].trim().replace(/\s+/g, ' '), decl])
  }
  return out
}

describe('2. tokens-ink.css and the shared components: the names of tokens.css, under data-style="ink" alone', () => {
  const TOK = rules(read('web/src/theme/tokens-ink.css'))
  const COMP = rules(read('web/src/theme/ink-components.css'))
  const vars = (sel: string) => TOK.find(([s]) => s === sel)?.[1] ?? {}
  const DAY = ":root[data-style='ink']:not([data-ink-home])[data-ink='day']"
  const NIGHT = ":root[data-style='ink']:not([data-ink-home])[data-ink='night']"
  it('every rule is scoped under the root’s data-style="ink" (or is a class of «حبر»’s own)', () => {
    for (const [sel] of [...TOK, ...COMP]) for (const one of sel.split(',')) expect(one.trim(), sel).toMatch(/^(?::root\[data-style='ink'\]|\.ink-|body > \.ink-light\b)/)
  })
  it('a class of «حبر»’s own is named by no other code; the time’s light is the body’s own child (the home’s sky has a class ink-light)', () => {
    const own = new Set<string>()
    for (const [sel] of COMP) for (const m of sel.matchAll(/\.(ink-[a-z0-9-]+)/g)) own.add(m[1])
    const others: string[] = []
    const walk = (d: string) => {
      for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) {
        const f = `${d}/${e.name}`
        if (e.isDirectory()) walk(f)
        else if (f !== 'web/src/theme' && !f.startsWith('web/src/theme/') && /\.(tsx?|css)$/.test(f)) others.push(f)
      }
    }
    walk('web/src')
    const used = new Map<string, string[]>()
    for (const f of others) {
      const src = read(f)
      for (const c of own) if (new RegExp(`(?<![a-z0-9-])${c}(?![a-z0-9-])`).test(src)) used.set(c, [...(used.get(c) ?? []), f])
    }
    // the one shared name: the home's sky («السماء», sky-full.css, 72711a542, older than «حبر»); every rule of «حبر» on
    // its light names the body's own child, so the home's sky is never hidden (first-screen lock, 21 Dec)
    expect(Object.fromEntries(used)).toEqual({ 'ink-light': ['web/src/v2/home/sky/full/sky-full.css'] })
    for (const [sel] of COMP) for (const one of sel.split(',').map((x) => x.trim())) if (/\.ink-light\b/.test(one)) expect(one, sel).toMatch(/body > \.ink-light\b/)
  })
  it('the home and the welcome as they are in both styles: every rule stands aside on data-ink-home (Talal 10:16)', () => {
    for (const [sel] of [...TOK, ...COMP])
      for (const one of sel.split(',').map((x) => x.trim()))
        if (one.startsWith(':root')) expect(one, sel).toMatch(/^:root\[data-style='ink'\](?::not\(\[data-ink-home\]\)|( \.v2-nav)$)/)
    const rt = read('web/src/theme/ink-runtime.ts')
    expect(rt).toContain("return !!document.querySelector('.wl') || welcomeLang || (location.pathname === '/' && (location.hash === '' || location.hash === '#'))")
    // on the home the bars and meta tags are the home's own
    expect(rt).toMatch(/if \(s\.style !== 'ink' \|\| root\.hasAttribute\('data-ink-home'\)\) \{\n\s+meta\('theme-color'\)\?\.setAttribute\('content', ORIGINAL\.theme\)/)
  })
  it('the bottom bar keeps its own design in both styles and on every screen (Talal 10:21 «طيب عدل الشريط السفلي»), its ground by night in «حبر» the approved board’s', () => {
    // no component rule of «حبر» names the bar
    for (const [sel] of COMP) expect(sel).not.toMatch(/v2-nav/)
    expect(read('web/src/theme/ink-components.css').replace(/\/\*[\s\S]*?\*\//g, '')).not.toMatch(/v2-nav/)
    // the names its rules read (v2-shell.css, and the focus ring) are given back on itself with tokens.css's values
    const shell = read('web/src/styles/v2-shell.css').replace(/\/\*[\s\S]*?\*\//g, '')
    const read_ = new Set<string>()
    for (const m of shell.matchAll(/([^{}]+)\{([^{}]*)\}/g)) if (/\.v2-nav\b/.test(m[1])) for (const v of m[2].matchAll(/var\((--[a-z0-9-]+)/g)) read_.add(v[1])
    read_.delete('--v2-nav-h') // the bar's own height, set on the shell by App.tsx
    read_.add('--focus')
    const reset = TOK.filter(([s]) => s === ":root[data-style='ink'] .v2-nav")
    expect(reset.length).toBe(2) // the glass, and the nearly whole white where the engine has no backdrop-filter
    expect(Object.keys(reset[0][1]).sort()).toEqual([...read_].sort())
    const base = rules(read('web/src/styles/tokens.css'))
    const root = base.find(([s]) => s === ':root')![1]
    for (const [k, x] of Object.entries(reset[0][1])) expect(x, k).toBe(k === '--focus' ? root['--primary'] : root[k])
    expect(root['--focus']).toBe('var(--azure)')
    expect(root['--azure']).toBe(root['--primary'])
    const noBlur = base.filter(([s]) => s === ':root').find(([, d]) => d['--bar'] && d['--bar'] !== root['--bar'])![1]
    expect(reset[1][1]).toEqual({ '--bar': noBlur['--bar'] })
    expect(read('web/src/theme/tokens-ink.css')).toContain("@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {\n  :root[data-style='ink'] .v2-nav {")
    // and one thing more, by night, off the home: the warm white of the approved board (all-pages-1224/screens/
    // times-night.png), where the glass over the dark ground read as a grey (165, 172, 182); the coordinator's decision of
    // 24 Dec. Its ground alone, so neither its shape, its size, its words nor its day is touched
    expect(TOK.filter(([s]) => /v2-nav/.test(s)).slice(2)).toEqual([[":root[data-style='ink']:not([data-ink-home])[data-ink='night'] .v2-nav", { '--bar': '#f2f1ed' }]])
  })
  it('the day and the night as §2 gives them', () => {
    expect(vars(DAY)).toMatchObject({ '--bg': '#f4efe5', '--raised': '#fbf8f1', '--text': '#17202d', '--muted': '#6b655c', '--gold-dark': '#7e6230', '--gold': '#a3824b', '--hair': 'rgba(23, 32, 45, 0.13)', '--surface': 'rgba(23, 32, 45, 0.035)', '--warn': '#a4472d' })
    expect(vars(NIGHT)).toMatchObject({ '--bg': '#0d1828', '--raised': '#132238', '--text': '#eee6d4', '--muted': '#98a1b3', '--gold-dark': '#cdae72', '--gold': '#cdae72', '--gold-glow': '#e3c68c', '--hair': 'rgba(238, 230, 212, 0.13)', '--surface': 'rgba(238, 230, 212, 0.05)', '--warn': '#e08a6e' })
  })
  it('the existing names mapped: the cards to the ground, no shadow, the button in ink on the ground, the frames a hairline', () => {
    const map = vars(":root[data-style='ink']:not([data-ink-home])")
    for (const k of ['--card', '--field', '--chip', '--icon-btn', '--soft-box']) expect(map[k], k).toBe('var(--bg)')
    for (const k of ['--border', '--hairline', '--gold-line', '--ink-line']) expect(map[k], k).toBe('var(--hair)')
    expect(map['--sh1']).toBe('transparent')
    expect(map['--sh2']).toBe('transparent')
    expect(map['--primary']).toBe('var(--text)')
    expect(map['--on-primary']).toBe('var(--bg)')
    expect(map['--font-display']).toBe("'Markazi Text', var(--font-ui)")
    // every name it sets is one tokens.css already has, or one of «حبر»'s own
    const base = new Set([...read('web/src/styles/tokens.css').matchAll(/(--[a-z0-9-]+):/g)].map((m) => m[1]))
    // (--edge: the line round a control, 3:1 on the ground; --off: what is off; --star: the kit's small star, for the sheets' head)
    const own = new Set(['--raised', '--hair', '--edge', '--off', '--star', '--surface', '--gold-glow', '--sky-low', '--font-display'])
    for (const [, d] of TOK) for (const k of Object.keys(d)) if (k.startsWith('--')) expect(base.has(k) || own.has(k), k).toBe(true)
  })
  it('4. the time’s light: a warm glow by phase by day, the night’s gradients, and no star', () => {
    expect(vars(DAY)['--sky']).toContain('rgba(236, 221, 190, 0.32)')
    expect(vars(`${DAY}[data-ink-light='fajr']`)['--sky']).toContain('rgba(214, 222, 226, 0.45)')
    expect(vars(`${DAY}[data-ink-light='asr']`)['--sky']).toContain('rgba(232, 206, 160, 0.38)')
    for (const s of [vars(DAY)['--sky'], vars(`${DAY}[data-ink-light='fajr']`)['--sky']]) expect(s).toMatch(/^radial-gradient\(85% 100% at 50% 0%,/)
    expect(vars(NIGHT)['--sky']).toContain('#18294a')
    expect(TOK.find(([s]) => s.includes("[data-ink-light='late']"))![1]['--sky']).toContain('#14213b')
    expect(TOK.find(([s]) => s.includes("[data-ink-light='late']"))![1]['--bg']).toBe('#0a1322')
    expect(vars(`${NIGHT}[data-ink-light='sahar']`)['--sky-low']).toMatch(/at 50% 100%/)
    // eighteen still stars stood over it by night: on the ra of «ربِّ» one made it a zay, among a month's digits one was a zero,
    // and moved off the words they were a row under the phone's own clock (the council of 24 Dec 2026, first list, item 1;
    // second list, item 5). The layer is one empty box, and its sheet draws nothing in it
    expect(read('web/src/theme/ink-runtime.ts')).not.toMatch(/circle|createElementNS/)
    expect(COMP.filter(([x]) => /\.ink-light\s*[^\s,{]/.test(x)).map(([x]) => x)).toEqual([])
    // nothing of it moves: no animation or transition in «حبر»'s sheets
    for (const f of ['web/src/theme/tokens-ink.css', 'web/src/theme/ink-components.css', 'web/src/theme/style-settings.css']) expect(read(f), f).not.toMatch(/animation|transition|@keyframes/)
  })
})

// ---------- 6. contrast ----------
type RGBA = [number, number, number, number]
function parse(c: string): RGBA {
  const h = /^#([0-9a-f]{6})$/i.exec(c.trim())
  if (h) return [0, 2, 4].map((i) => parseInt(h[1].slice(i, i + 2), 16)).concat(1) as RGBA
  const r = /^rgba?\(([^)]+)\)$/.exec(c.trim())
  if (r) {
    const p = r[1].split(',').map((x) => Number(x.trim()))
    return [p[0], p[1], p[2], p[3] ?? 1]
  }
  throw new Error(`colour ${c}`)
}
const over = (top: RGBA, under: RGBA): RGBA => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])).concat(1) as RGBA
const lum = ([r, g, b]: RGBA) => {
  const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
}
const ratio = (a: RGBA, b: RGBA) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}
/** The time's light where a word can first stand: `y` points from the edge it shines from (20, the shortest status bar,
 *  the SE's; nothing is drawn above it), on a layer `h` high. CSS mixes a gradient's stops premultiplied, so towards its
 *  clear end the first stop's colour keeps its hue and loses its alpha. */
function lightAt(g: string, y: number, h: number): RGBA {
  const first = parse(/,\s*((?:rgba?\([^)]*\))|#[0-9a-f]{6})/i.exec(g)![1])
  const end = Number(/(\d+)%\)$/.exec(g)![1]) / 100
  const k = Math.max(0, 1 - y / h / end)
  return [first[0], first[1], first[2], first[3] * k]
}
const EDGE = 20

describe('6. contrast in both variants: text ≥ 4.5:1, icons ≥ 3:1 (WCAG)', () => {
  const TOK = rules(read('web/src/theme/tokens-ink.css'))
  const get = (sel: string) => TOK.find(([s]) => s === sel)?.[1] ?? {}
  const DAY = ":root[data-style='ink']:not([data-ink-home])[data-ink='day']"
  const NIGHT = ":root[data-style='ink']:not([data-ink-home])[data-ink='night']"
  /** Each variant and light: its grounds, solid (the ground, the raised layer, the track, the chosen surface over the
   *  ground, the warning's tint over the ground, the time's light at its strongest). */
  const variants = () => {
    const out: { name: string; v: Record<string, string>; grounds: Record<string, RGBA> }[] = []
    const day = get(DAY)
    const night = get(NIGHT)
    const late = TOK.find(([s]) => s.includes("[data-ink-light='late']"))![1]
    const sahar = get(`${NIGHT}[data-ink-light='sahar']`)
    const cases: [string, Record<string, string>][] = [
      ['day · الضحى', day],
      ['day · الفجر', { ...day, ...get(`${DAY}[data-ink-light='fajr']`) }],
      ['day · العصر', { ...day, ...get(`${DAY}[data-ink-light='asr']`) }],
      ['night · أول الليل', night],
      ['night · آخر الليل', { ...night, ...late }],
      ['night · السحر', { ...night, ...late, ...sahar }],
    ]
    for (const [name, v] of cases) {
      const bg = parse(v['--bg'])
      const grounds: Record<string, RGBA> = {
        ground: bg,
        raised: parse(v['--raised']),
        track: parse(v['--track']),
        surface: over(parse(v['--surface']), bg),
        'surface on raised': over(parse(v['--surface']), parse(v['--raised'])),
        // by night the light is the page's whole ground, strongest behind its opening words: its first colour itself
        light: name.startsWith('night') ? parse(/,\s*(#[0-9a-f]{6}) 0%/.exec(v['--sky'])![1]) : over(lightAt(v['--sky'], EDGE, 300), bg),
      }
      if (v['--sky-low']) grounds['light from below'] = over(lightAt(v['--sky-low'], EDGE, 300), bg)
      out.push({ name, v, grounds })
    }
    return out
  }
  const results: string[] = []
  it('every text colour on every ground', () => {
    const low: string[] = []
    for (const { name, v, grounds } of variants()) {
      for (const t of ['--text', '--muted', '--gold-dark', '--warn'])
        for (const [g, rgb] of Object.entries(grounds)) {
          const r = ratio(parse(v[t]), rgb)
          results.push(`${name} ${t} on ${g}: ${r.toFixed(2)}`)
          if (r < 4.5) low.push(`${name}: ${t} on ${g} ${r.toFixed(2)}:1`)
        }
      // the filled button: the ground's colour on the ink; a warning on its own tint
      const b = ratio(parse(v['--bg']), parse(v['--text']))
      if (b < 4.5) low.push(`${name}: the filled button ${b.toFixed(2)}:1`)
      const w = ratio(parse(v['--warn']), over(parse(v['--warn-bg']), parse(v['--bg'])))
      results.push(`${name} --warn on its tint: ${w.toFixed(2)}`)
      if (w < 4.5) low.push(`${name}: --warn on its tint ${w.toFixed(2)}:1`)
    }
    expect(low).toEqual([])
  })
  it('every icon colour (ink or muted, §4) on every ground ≥ 3:1; the ornament gold’s one mark on the ground ≥ 3:1', () => {
    const low: string[] = []
    for (const { name, v, grounds } of variants()) {
      for (const t of ['--text', '--muted', '--gold-dark'])
        for (const [g, rgb] of Object.entries(grounds)) {
          const r = ratio(parse(v[t]), rgb)
          results.push(`${name} icon ${t} on ${g}: ${r.toFixed(2)}`)
          if (r < 3) low.push(`${name}: ${t} on ${g} ${r.toFixed(2)}:1`)
        }
      // a control's edge (the council of 24 Dec 2026, item 7), and what is off, a switch or a bell, in its quiet grey (the
      // second list, item 6), on every ground
      for (const t of ['--edge', '--off'])
        for (const [g, rgb] of Object.entries(grounds)) {
          const r = ratio(parse(v[t]), rgb)
          results.push(`${name} ${t} on ${g}: ${r.toFixed(2)}`)
          if (r < 3) low.push(`${name}: ${t} on ${g} ${r.toFixed(2)}:1`)
        }
      // the one mark (a hairline, an arc, a point) stands on the ground or the raised layer, never on a tint
      for (const t of ['--gold', ...(v['--gold-glow'] ? ['--gold-glow'] : [])])
        for (const g of ['ground', 'raised'] as const) {
          const r = ratio(parse(v[t]), variants().find((x) => x.name === name)!.grounds[g])
          results.push(`${name} mark ${t} on ${g}: ${r.toFixed(2)}`)
          if (r < 3) low.push(`${name}: the mark ${t} on ${g} ${r.toFixed(2)}:1`)
        }
    }
    expect(low).toEqual([])
  })
  it('the bottom bar, as it is, over the night of «حبر»: its words ≥ 4.5:1, the chosen word ≥ 4.5:1, the pill ≥ 3:1 on the ground (Talal 10:21)', () => {
    // The bar's glass is white at 64 % over what passes under it (v2-shell.css), blurred and saturated: over a flat
    // ground both keep the ground's grey, so the white over the ground is what the words stand on. Black is the worst
    // anything can be under it; the ink's light text passing under only lightens it.
    const shell = read('web/src/styles/v2-shell.css').replace(/\/\*[\s\S]*?\*\//g, '')
    const words = parse(/\.v2-nav a \{[^}]*?color: (#[0-9a-f]{6});/.exec(shell)![1])
    const root = rules(read('web/src/styles/tokens.css')).find(([x]) => x === ':root')![1]
    const glass = parse(root['--bar'])
    // «حبر»'s night gives it the board's warm white instead (tokens-ink.css), whatever passes under it
    const board = parse(TOK.find(([s]) => s === ":root[data-style='ink']:not([data-ink-home])[data-ink='night'] .v2-nav")![1]['--bar'])
    const low: string[] = []
    const night = variants().filter((x) => x.name.startsWith('night'))
    for (const { name, grounds } of [...night, { name: 'black under the glass', grounds: { ground: [0, 0, 0, 1] as RGBA } }]) {
      const pill = over(name.startsWith('night') ? board : glass, grounds.ground)
      const w = ratio(words, pill)
      const edge = ratio(pill, grounds.ground)
      results.push(`bar ${name}: words ${w.toFixed(2)}, pill on the ground ${edge.toFixed(2)}`)
      if (w < 4.5) low.push(`${name}: the bar's words ${w.toFixed(2)}:1`)
      if (edge < 3) low.push(`${name}: the pill on the ground ${edge.toFixed(2)}:1`)
    }
    const chosen = ratio(parse(root['--on-primary']), parse(root['--primary']))
    results.push(`bar chosen word: ${chosen.toFixed(2)}`)
    expect(chosen).toBeGreaterThanOrEqual(4.5)
    expect(low).toEqual([])
  })
  it('the measures of §2 hold (ink 14.3, muted 5.0, the text gold 5.0, the ornament gold 3.1; night 14.4, 6.9, 8.4)', () => {
    // after the two above, which fill `results`
    const d = get(DAY)
    const n = get(NIGHT)
    const r = (a: string, b: string) => Math.round(ratio(parse(a), parse(b)) * 10) / 10
    expect(r(d['--text'], d['--bg'])).toBeGreaterThanOrEqual(14.2)
    expect(r(d['--muted'], d['--bg'])).toBeGreaterThanOrEqual(5.0)
    expect(r(d['--gold-dark'], d['--bg'])).toBeGreaterThanOrEqual(4.9)
    expect(r(d['--gold'], d['--bg'])).toBeGreaterThanOrEqual(3.0)
    expect(r(n['--text'], n['--bg'])).toBeGreaterThanOrEqual(14.3)
    expect(r(n['--muted'], n['--bg'])).toBeGreaterThanOrEqual(6.8)
    expect(r(n['--gold-dark'], n['--bg'])).toBeGreaterThanOrEqual(8.3)
    expect(r(n['--muted'], '#18294a')).toBeGreaterThanOrEqual(5.5)
    if (process.env.INK_CONTRAST_OUT) fs.writeFileSync(process.env.INK_CONTRAST_OUT, `${results.join('\n')}\n`)
  })
})

describe('2. Markazi Text: Arabic 400/500/600, self-hosted, its licence beside it, credited', () => {
  it('the package at 5.3.1 exactly, the licence text in the repository, the components register and About', () => {
    expect(JSON.parse(read('web/package.json')).dependencies['@fontsource/markazi-text']).toBe('5.3.1')
    expect(read('web/src/theme/fonts/OFL-markazi-text.txt')).toMatch(/SIL Open Font License, Version 1\.1/)
    expect(read('docs/COMPONENTS.csv')).toMatch(/^font,"Markazi Text \(@fontsource\/markazi-text 5\.3\.1[^\n]*SIL Open Font License 1\.1$/m)
    expect(read('web/src/theme/InkCredit.tsx')).toContain("import licenceUrl from './fonts/OFL-markazi-text.txt?url'")
  })
})

describe('the welcome over any screen keeps the home’s look while it shows (theme/ink-runtime.ts, review of 21 Dec)', () => {
  it('over «#about»: marked home as the welcome appears after the first render, that screen’s look once it has gone, and again on a return', async () => {
    // a small page: the root, the meta tags, the welcome present or not, and the MutationObservers to fire by hand
    class El {
      attrs = new Map<string, string>()
      dataset: Record<string, string> = {}
      children: El[] = []
      className = ''
      content = ''
      setAttribute(k: string, v: string) {
        this.attrs.set(k, v)
        if (k === 'content') this.content = v
      }
      getAttribute(k: string) {
        return this.attrs.get(k) ?? null
      }
      hasAttribute(k: string) {
        return this.attrs.has(k)
      }
      toggleAttribute(k: string, on: boolean) {
        if (on) this.attrs.set(k, '')
        else this.attrs.delete(k)
        return on
      }
      append(...c: El[]) {
        this.children.push(...c)
      }
      prepend(...c: El[]) {
        this.children.unshift(...c)
      }
    }
    const root = new El()
    const body = new El()
    const theme = new El()
    theme.setAttribute('content', '#9FC0E8')
    const scheme = new El()
    scheme.setAttribute('content', 'light')
    const page = { welcome: false }
    const observers: { fire: () => void; on: boolean }[] = []
    class MO {
      rec: { fire: () => void; on: boolean }
      constructor(f: () => void) {
        this.rec = { fire: f, on: false }
        observers.push(this.rec)
      }
      observe() {
        this.rec.on = true
      }
      disconnect() {
        this.rec.on = false
      }
    }
    const store = new Map<string, string>()
    vi.stubGlobal('MutationObserver', MO)
    const loc = { pathname: '/', hash: '#about' }
    const moves: (() => void)[] = []
    vi.stubGlobal('location', loc)
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k), key: () => null, length: 0 })
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    vi.stubGlobal('window', { addEventListener: (type: string, f: () => void) => void (type === 'popstate' && moves.push(f)), setTimeout, location: loc })
    vi.stubGlobal('document', {
      documentElement: root,
      body,
      visibilityState: 'visible',
      addEventListener: () => undefined,
      createElement: () => new El(),
      createElementNS: () => new El(),
      querySelector: (sel: string) =>
        sel === '.wl' ? (page.welcome ? new El() : null) : sel === 'meta[name="theme-color"]' ? theme : sel === 'meta[name="color-scheme"]' ? scheme : sel === 'body > .ink-light' ? (body.children.find((c) => c.className === 'ink-light') ?? null) : null,
    })
    try {
      vi.resetModules()
      const { startInk } = await import('../../web/src/theme/ink-runtime')
      const settle = async () => {
        for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0))
      }
      const fire = async () => {
        for (const o of observers) if (o.on) o.fire()
        await settle()
      }
      const INK = ['#F4EFE5', '#0D1828', '#0A1322']
      // «#about» before React draws: «حبر» (the default), not the home
      await startInk()
      expect(root.dataset.style).toBe('ink')
      expect(root.hasAttribute('data-ink-home')).toBe(false)
      expect(INK).toContain(theme.content)
      // the welcome comes with the first render: the home's look and bars at once
      page.welcome = true
      await fire()
      expect(root.hasAttribute('data-ink-home')).toBe(true)
      expect(theme.content).toBe('#9FC0E8')
      expect(scheme.content).toBe('light')
      // «ابدأ»: «#about» in «حبر»
      page.welcome = false
      await fire()
      expect(root.hasAttribute('data-ink-home')).toBe(false)
      expect(INK).toContain(theme.content)
      // the welcome again (a return): the home's look again; other changes of the page move nothing
      page.welcome = true
      await fire()
      expect(root.hasAttribute('data-ink-home')).toBe(true)
      await fire()
      expect(root.hasAttribute('data-ink-home')).toBe(true)
      expect(theme.content).toBe('#9FC0E8')
      // its «اللغة» opens the picker in its place (a locked first screen, CLAUDE.md §8): still the home's look
      loc.pathname = '/language'
      loc.hash = ''
      page.welcome = false
      await fire()
      expect(root.hasAttribute('data-ink-home')).toBe(true)
      expect(theme.content).toBe('#9FC0E8')
      // a choice: back to the welcome; then «ابدأ» to the home, and a move to «الكتب» in «حبر»
      loc.pathname = '/'
      page.welcome = true
      await fire()
      page.welcome = false
      await fire()
      expect(root.hasAttribute('data-ink-home')).toBe(true)
      loc.pathname = '/books'
      for (const f of moves) f()
      await settle()
      expect(root.hasAttribute('data-ink-home')).toBe(false)
      expect(INK).toContain(theme.content)
      // the picker opened from «حبر»'s screens (the settings, the header) is «حبر»'s
      loc.pathname = '/language'
      for (const f of moves) f()
      await settle()
      expect(root.hasAttribute('data-ink-home')).toBe(false)
    } finally {
      vi.unstubAllGlobals()
      vi.resetModules()
    }
  })
})

describe('the simulator shots and the launch measure (review of 21 Dec 2026): TEST builds alone', () => {
  it('screen-probe.ts is reached only from sky-test.ts, which only VITE_SKY_TEST builds load', () => {
    const users: string[] = []
    const walk = (d: string) => {
      for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) {
        const f = `${d}/${e.name}`
        if (e.isDirectory()) walk(f)
        else if (/\.tsx?$/.test(e.name) && /['"]\.{1,2}\/(?:[\w-]+\/)*screen-probe['"]/.test(read(f))) users.push(f)
      }
    }
    walk('web/src')
    expect(users).toEqual(['web/src/sky-test.ts'])
    expect(read('web/src/main.tsx')).toMatch(/if \(import\.meta\.env\.VITE_SKY_TEST\)\n\s+void \(/)
  })

  it('the contrast is WCAG AA (4.5:1, a large text 3:1), and the script refuses a build without TEST or without «حبر»', () => {
    const probe = read('web/src/screen-probe.ts')
    expect(probe).toMatch(/k < \(large \? 3 : 4\.5\)/)
    expect(probe).toMatch(/size >= 24 \|\| \(size >= 18\.66 && Number\(s\.fontWeight\) >= 700\)/)
    const sh = read('web/scripts/ink-sim-shots.sh')
    expect(sh).toMatch(/grep -rq "sky-test\.json" "\$APP\/public\/assets" \|\| \{/)
    expect(sh).toMatch(/grep -rq "data-ink-home" "\$APP\/public\/assets" \|\| \{/)
    // its own devices, never the person's simulators
    expect(sh).toMatch(/SET="\$WEB\/ios\/App\/build\/simset-ink"/)
  })
})
