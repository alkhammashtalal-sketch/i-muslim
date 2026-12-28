// «الإعدادات» in the premium design with its search (relay/w1/topics/settings-premium.md B21 and its addendum 15 Dec
// 02:40; web/src/v2/polish/settings), behind VITE_POLISH_SETTINGS:
//   - off (the switch unset, as here), the settings are SettingsSheet exactly as on ramadan-148 (e0c456d37): the same
//     markup in ar, en and ur, in a browser and in the app; App.tsx reads the switch where it is written and reaches the
//     premium page only lazily; AlertSettings without `part` draws what it drew;
//   - on, every row of the base SettingsSheet is in the premium page (the inventory), in a browser and in the app;
//   - the search folds Arabic (diacritics, hamza forms, ta marbuta), Urdu and Persian letters, Latin accents; it marks
//     the letters as written;
//   - the count's Arabic forms (نتيجة واحدة، نتيجتان، ٣ نتائج، ١١ نتيجة …);
//   - every result of the page's own rows taps its row's very function, and that function does the row's work; the
//     suggestions find their row in all 32 languages; the new words in all 32.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { beforeArList } from './ar-list-1225'

class MemStorage {
  m = new Map<string, string>()
  getItem = (k: string) => this.m.get(k) ?? null
  setItem = (k: string, v: string) => void this.m.set(k, String(v))
  removeItem = (k: string) => void this.m.delete(k)
  clear = () => this.m.clear()
  key = (i: number) => [...this.m.keys()][i] ?? null
  get length() {
    return this.m.size
  }
}
vi.stubGlobal('localStorage', new MemStorage())
vi.stubGlobal('sessionStorage', new MemStorage())
vi.stubGlobal('location', new URL('https://example.invalid/'))
// a page's window, enough for the modules the settings read when they load (install.ts listens for the install prompt)
vi.stubGlobal('window', Object.assign(new EventTarget(), { location: globalThis.location, localStorage: globalThis.localStorage, matchMedia: () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }), setTimeout, clearTimeout }))
const pushed: string[] = []
vi.stubGlobal('history', { pushState: (_: unknown, __: string, url: string) => void pushed.push(url), replaceState: (_: unknown, __: string, url: string) => void pushed.push(url) })
vi.stubGlobal('__ASK_MOCK__', false)
vi.stubGlobal('__APP_VERSION__', '1.4.0')
vi.stubGlobal('__API_BASE__', '')
vi.stubGlobal('__ROOTS_DATA__', ['qul'])

// The live previews draw with the page off screen (useSyncExternalStore without a server snapshot): a still stand-in,
// the same for the base and the branch.
vi.mock('../../web/src/v2/home/builder/Thumbs', () => ({
  Thumb: ({ w, h }: { w: number; h: number }) => `[thumb ${w}x${h}]`,
  ThumbFactory: () => null,
  thumbCacheSize: () => 0,
  restyle: () => undefined,
}))

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const BASE = 'c574a026e'
// three tables of words that differ from it by the reading critic's list alone (25 December 2026, ar-list-1225.ts)
const WORDS = ['web/src/storage/sync-strings.ts', 'web/src/v2/answer/strings.ts', 'web/src/anylang/strings.ts']

// the base's SettingsSheet and AlertSettings, their imports pointed at the branch's files (but AlertSettings, the base's)
const TMP = path.join(ROOT, 'web/.settings140-base')
fs.mkdirSync(TMP, { recursive: true })
const copyBase = (f: string, out: string, swap: Record<string, string> = {}) => {
  const dir = path.dirname(path.join(ROOT, f))
  const src = execFileSync('git', ['show', `${BASE}:${f}`], { cwd: ROOT, encoding: 'utf8' }).replace(/(from |import\(|import )'(\.{1,2}\/[^']+)'/g, (_, k, rel) => `${k}'${swap[rel] ?? path.resolve(dir, rel)}'`)
  fs.writeFileSync(path.join(TMP, out), `import React from 'react'\n${src}`)
}
copyBase('web/src/native/AlertSettings.tsx', 'AlertSettings.tsx')
copyBase('web/src/components/Sheets.tsx', 'Sheets.tsx', { '../native/AlertSettings': path.join(TMP, 'AlertSettings') })
afterAll(() => fs.rmSync(TMP, { recursive: true, force: true }))

const { createElement: h } = await import('../../web/node_modules/react')
const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')
const { Capacitor } = await import('../../web/node_modules/@capacitor/core')
const { I18nContext, STRINGS } = await import('../../web/src/i18n')
const { registerPack } = await import('../../web/src/i18n/pack-core')
const { PACK_LANGS, LANG_REGISTRY } = await import('../../shared/langs')
const { SettingsSheet } = await import('../../web/src/components/Sheets')
const SettingsSheetB = (await import('../../web/.settings140-base/Sheets')).SettingsSheet
const { AlertSettings } = await import('../../web/src/native/AlertSettings')
const AlertSettingsB = (await import('../../web/.settings140-base/AlertSettings')).AlertSettings
const SP = await import('../../web/src/v2/polish/settings/SettingsPremium')
const Q = await import('../../web/src/v2/polish/settings/settings-search')
const { SETTINGS_PREMIUM_TEXT } = await import('../../web/src/v2/polish/settings/strings-settings-premium')
const { plural } = await import('../../web/src/v2/daily/format')
const { ANSWER } = await import('../../web/src/v2/answer/strings')
const { ALARM_TEXT } = await import('../../web/src/native/alarm-strings')
const { RECITATION } = await import('../../web/src/quran/recitation-strings')
const { BACKUP_TEXT } = await import('../../web/src/storage/backup-strings')
const { RECITERS } = await import('../../web/src/quran/recitation')
const { HOME_LOOKS } = await import('../../web/src/v2/home/sky/look')
const { lookName } = await import('../../web/src/v2/home/sky/strings')
for (const code of PACK_LANGS) registerPack(code, JSON.parse(read(`web/src/i18n/packs/${code}.json`)))

type Lang = keyof typeof STRINGS
const ctx = (lang: Lang) => ({ lang, t: STRINGS[lang], content: lang, world: null })
const render = (lang: Lang, node: unknown) => renderToStaticMarkup(h(I18nContext.Provider, { value: ctx(lang) }, node as never))
const renderIn = render
/** Without what one more component changes in the markup and nobody sees: React's own ids (counted along the tree, each
 *  written here by its order) and its marks of a boundary whose chunk is still on its way. */
const bare = (s: string) => {
  const ids = new Map<string, string>()
  return s
    .replace(/<!--\$!--><template[^>]*><\/template><!--\/\$-->/g, '')
    .replace(/_R_\w+_/g, (id) => ids.get(id) ?? (ids.set(id, `_R${ids.size}_`), ids.get(id)!))
}
const decode = (s: string) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, x) => String.fromCodePoint(parseInt(x, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
/** Runs `f` as in the app (Capacitor's native platform mocked). */
const asApp = <T>(f: () => T): T => {
  const a = vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true)
  const b = vi.spyOn(Capacitor, 'getPlatform').mockReturnValue('ios')
  try {
    return f()
  } finally {
    a.mockRestore()
    b.mockRestore()
  }
}
const noop = () => undefined
const SETTINGS = { lang: 'ar', content: 'ar', fontSize: 'md', simple: true, look: 'mihrab' } as never
const props = (o: Record<string, unknown> = {}) => ({
  open: true,
  onClose: noop,
  settings: SETTINGS,
  update: noop,
  onClear: noop,
  onSources: noop,
  onAbout: noop,
  onInstall: noop,
  onLanguage: noop,
  onReciters: noop,
  onDownloads: noop,
  onBuild: noop,
  ...o,
})

describe('off: the settings as they were (ramadan-148)', () => {
  it('App.tsx reads VITE_POLISH_SETTINGS === "on" where it is written, and reaches the premium page only lazily', () => {
    const app = read('web/src/App.tsx')
    expect(app).toMatch(
      /const SettingsSheet =\n {2}import\.meta\.env\.VITE_POLISH_SETTINGS === 'on'\n {4}\? lazy\(whenOnline\(\(\) => import\('\.\/v2\/polish\/settings\/SettingsPremium'\)\.then\(\(m\) => \(\{ default: m\.SettingsPremium \}\)\)\)\)\n {4}: lazy\(whenOnline\(\(\) => import\('\.\/components\/Sheets'\)\.then\(\(m\) => \(\{ default: m\.SettingsSheet \}\)\)\)\)\n/,
    )
    const uses = app.match(/import\.meta\.env\.VITE_POLISH_SETTINGS[^\n]*/g) ?? []
    expect(uses).toEqual(["import.meta.env.VITE_POLISH_SETTINGS === 'on'"])
    const hits = execFileSync('git', ['grep', '-lE', "(from |import\\()'[^']*polish/settings", '--', 'web/src'], { cwd: ROOT, encoding: 'utf8' }).trim().split('\n')
    expect(hits.filter((f) => !f.startsWith('web/src/v2/polish/settings/'))).toEqual(['web/src/App.tsx'])
    // App.tsx differs from the base by that switch alone
    // …and by Talal's word of 16 December (talal-1216-review.md §3): «الأصلي» removed, so App.tsx no longer names it
    const base = execFileSync('git', ['show', `${BASE}:web/src/App.tsx`], { cwd: ROOT, encoding: 'utf8' }).replaceAll("look !== 'original' && !isNewLook(look)", '!isNewLook(look)')
    const strip = app.replace(/\/\/ «الإعدادات» in the premium design[\s\S]*?\n {4}: (lazy\(whenOnline\(\(\) => import\('\.\/components\/Sheets'\)\.then\(\(m\) => \(\{ default: m\.SettingsSheet \}\)\)\)\))\n/, 'const SettingsSheet = $1\n')
      // and the return after an ended page process (Talal 16 Dec §1.3, native/page-resume.ts), set aside as its own
      .replace("import { followsEnd, keepScrolls, keepSheet, pageReady, restoreScrolls, resumeAfterEnd, sayDrawn } from './native/page-resume'\n", '')
      .replace(/ {2}\/\/ After iOS ended the page's process[^\n]*\n {2}const \[sheet, setSheet\] = useState<SheetName>\([^\n]*\n/, '  const [sheet, setSheet] = useState<SheetName>(null)\n')
      .replace(/ {2}\/\/ And the reload that follows an ended process[\s\S]*?sayDrawn\(pageReady\(\)\.then\(\(\) => restoreScrolls\(resumeAfterEnd\(\)\)\)\)\n {2}\}, \[\]\)\n/, '  const [welcome, setWelcome] = useState(launchWelcome)\n')
      // and «المناسبات» (Talal 21 Dec, QUEUE 08:10ب; occasions-148, occasions/engine.ts): the import and the one block that asks
      // the engine at the launch, a screen change and the way back, set aside as their own
      .replace("import { refreshOccasions } from './occasions/occasion-store'\n", '')
      .replace(/ {2}\/\/ «المناسبات» \(occasions-148[\s\S]*?document\.removeEventListener\('resume', back\)\n {4}\}\n {2}\}, \[\]\)\n\n/, '')
      // «القرّاء» and «التنزيلات» in the premium design (premium-night-1224): their switch, the app's header kept off them, and
      // the two pages with no margin round them
      .replace(/ {2}\/\/ «القرّاء» and «التنزيلات» in the premium design[\s\S]*?const premiumReciters = [^\n]*\n/, '')
      .replace('!premiumLibrary && !premiumReciters && !premiumAsk', '!premiumLibrary && !premiumAsk')
      .replace(/ {10}\) : premiumReciters \? \(\n {12}<Suspense fallback=\{null\}>\n[\s\S]*? {12}<\/Suspense>\n/, '')
      // the bar's language button centred by its ink (rules8-1224, CLAUDE.md §8): two imports, the hook, and its ref
      .replace("import { useInk } from './v2/use-ink'\nimport { BAR_INK, PAGE_INK } from './v2/ink-frames-rules8'\n", '')
      .replace(/ {2}\/\/ the bar's language button centred by its ink[^\n]*\n {2}const barInk = useInk\(true, BAR_INK\)\n/, '')
      // and the grades', the badges' and the reader's choices' on every page (27 December 2026): the hook and the shell's ref
      .replace(/ {2}\/\/ the grades, the badges and the reader's choices[^\n]*\n {2}const pageInk = useInk\(false, PAGE_INK\)\n/, '')
      .replace('<div ref={pageInk} className={`shell', '<div className={`shell')
      .replace('className="v2-lang-pill" ref={barInk} onClick', 'className="v2-lang-pill" onClick')
      // the Quran's reading screen (reader-1224, approved by Talal 24 December 2026): a sura being read has its own bar and
      // player in the places given here, instead of the app's header, its short sky and the floating bar; and its own line
      // of «no connection», under that bar (CLAUDE.md §8: nothing but paper or sky behind the clock)
      .replace(/ {2}\/\/ A sura being read \(approved by Talal 24 December[\s\S]*?const inReading = inLibrary && route\.view === 'quran' && !!route\.sura\n/, '')
      .replace('const showNav = !inReading && ', 'const showNav = ')
      .replace("tall on the home page, short elsewhere; the reading's own ground. */}", 'tall on the home page, short elsewhere. */}')
      .replace(/\{inReading \? <div id="reading-ground"[^\n]*? \/> : (<div className=\{`v2-sky[^\n]*? \/>)\}\n/, '$1\n')
      .replace('{!inReading && !inToday && !inLang', '{!inToday && !inLang')
      .replace(/ {10}\{inReading && <div id="reading-(?:top|foot)"[^\n]*\n/g, '')
      .replace("className={`scroll reader${inReading ? ' is-reading' : ''}`}", 'className="scroll reader"')
      .replace(/ {10}\{\/\* \(in a sura being read it is the reading's own, under its bar[\s\S]*?\*\/\}\n/, '')
      // (and of every page with its own head to the phone's top edge, which says it under that head: offline-line/own.ts, 27 December 2026)
      .replace("import { useOfflineLineOwned } from './offline-line/own'\n", '')
      .replace('  const ownLine = useOfflineLineOwned()\n', '')
      .replace('{!online && !premiumAsk && !inReading && !ownLine && (', '{!online && !premiumAsk && (')
      // the name Android's back button finds «سؤال جديد» by (play-back-1210, native/android/back.ts)
      .replace('aria-label={t.newChat} data-testid="new-chat">', 'aria-label={t.newChat}>')
      // and the answer it clears in either design of «اسأل» (24 Dec): the shell's mark, and the event App.tsx hears
      .replace(' data-answer={turns.length > 0 || undefined}>', '>')
      .replace(/ {4}\/\/ Android's back button on an answer[^\n]*\n {4}const answerBack = [^\n]*\n {4}window\.addEventListener\('muslim:answer-back', answerBack\)\n/, '')
      .replace("      window.removeEventListener('muslim:answer-back', answerBack)\n", '')
      // and a path opened from outside the app without the open page's own query (spotlight-1224: a title in the phone's search)
      .replace(/ {6}\/\/ From outside the app \(a title in the phone's search[^\n]*\n[^\n]*\n {6}if \(location\.search\) history\.replaceState\([^\n]*\n/, '')
      // «أيقونة المناسبات» (Talal 27 Dec 15:30; native/occasion-icon.ts): its lazy part and the one place it is mounted
      .replace(/\/\/ «أيقونة المناسبات»[^\n]*\nconst OccasionIcon = [^\n]*\n/, '')
      .replace(/ {6}\{isNative\(\) && \(\n {8}<Suspense fallback=\{null\}>\n {10}<OccasionIcon [^\n]*\n {8}<\/Suspense>\n {6}\)\}\n/, '')
      // (the update prompt now reads the same at-rest value the engine does)
      .replace('atRest={atRest}', "atRest={!welcome && view === 'chat' && route.view === 'chat' && turns.length === 0 && !draft && !homeVoice && sheet === null && !building && aboutSource === null}")
      // the bar's «اسأل» lit on «اسأل» alone (the council of 24 December, item 4: a page of «اليوم» lights none of the three)
      .replace(/ {14}\{\/\* lit where the reader is and nowhere else[^\n]*\n/, '')
      .replace("aria-current={view === 'chat' && route.view === 'chat' ? 'page' : undefined} onClick={(e) => (e.preventDefault(), askFromBar())}", "aria-current={!inLibrary && view !== 'about' ? 'page' : undefined} onClick={(e) => (e.preventDefault(), askFromBar())}")
    expect(strip).toBe(base)
  })
  it('components/Sheets.tsx is the base file, byte for byte, but the two rows of Ramadan 1.4.0 and «نمط التصميم»', () => {
    // «منبّه السحور» and «ضبط التاريخ الهجري» (r140/spec.md §2 and §5, approved 24 December 11:36), after «المنبّه»
    // «حبر» (ink-foundation-140) adds «نمط التصميم» above «مظهر يومك» behind VITE_THEME_INK, folding to the element it
    // was without the flag (worker/test/ink-foundation-140.test.ts); with that fold undone the file is the base's
    const strip = read('web/src/components/Sheets.tsx')
      .replace(/\/\/ «منبّه السحور» and «ضبط التاريخ الهجري» \(Ramadan 1\.4\.0\)[^\n]*\nconst SuhoorSettings = [^\n]*\nconst HijriSettings = [^\n]*\n/, '')
      .replace(/ {6}\{\/\* «منبّه السحور» and «ضبط التاريخ الهجري»[\s\S]*?<\/Suspense>\n/, '')
      .replace(/\/\/ «نمط التصميم».*\n\/\/ VITE_THEME_INK=on only.*\nconst StyleSettings = .*\n/, '')
      .replace(/ {6}\{import\.meta\.env\.VITE_THEME_INK === 'on' && StyleSettings \? \(\n[\s\S]*?\n {6}\) : \(\n {8}(.*)\n {6}\)\}\n/, '      $1\n')
      // the buttons at the foot: the same six in the same grid, each column as wide as its longest word (small-screens-1225)
      .replace("import { Actions } from './Actions'\n", '')
      .replace(/ {6}<Actions>\n([\s\S]*?) {6}<\/Actions>\n/, '      <div className="actions">\n$1      </div>\n')
    expect(strip).toBe(execFileSync('git', ['show', `${BASE}:web/src/components/Sheets.tsx`], { cwd: ROOT, encoding: 'utf8' }))
  })
  for (const lang of ['ar', 'en', 'ur'] as Lang[]) {
    it(`${lang}: SettingsSheet renders the base's markup, in a browser and in the app`, () => {
      // the two rows of Ramadan 1.4.0 are chunks of their own: here, before they load, an empty boundary and nothing else
      // (and the foot's grid with its one class more: the same buttons, small-screens-1225)
      const render = (l: Lang, node: unknown) => bare(renderIn(l, node)).replace('<div class="actions is-whole">', '<div class="actions">')
      const web = render(lang, h(SettingsSheet, props()))
      expect(web).toBe(render(lang, h(SettingsSheetB, props())))
      expect(web).not.toContain('sp-')
      const app = asApp(() => render(lang, h(SettingsSheet, props())))
      expect(app).toBe(asApp(() => render(lang, h(SettingsSheetB, props()))))
      expect(app).toContain('data-testid="alert-settings"')
    })
    it(`${lang}: AlertSettings without a part draws what it drew`, () => {
      expect(render(lang, h(AlertSettings, { lang }))).toBe(render(lang, h(AlertSettingsB, { lang })))
    })
  }
  it('AlertSettings in parts: the alerts (its sound, its timing) and the reminders, together every row it draws whole', () => {
    const rowsOf = (s: string) => [...s.matchAll(/data-testid="([^"]+)"/g)].map((m) => m[1]).filter((x) => !/^alert-settings/.test(x))
    const whole = rowsOf(render('ar', h(AlertSettings, { lang: 'ar' })))
    const alerts = rowsOf(render('ar', h(AlertSettings, { lang: 'ar', part: 'alerts' })))
    const reminders = rowsOf(render('ar', h(AlertSettings, { lang: 'ar', part: 'reminders' })))
    expect([...alerts, ...reminders]).toEqual(whole)
    expect(alerts).toContain('alert-sound-system')
    expect(alerts).toContain('alert-pre')
    expect(reminders).toContain('alert-morning')
    expect(reminders).toContain('alert-story')
    expect(alerts).not.toContain('alert-morning')
    // the alerts in two again: «صوت تنبيه الصلاة» with the adhan's settings (the page's folded panel), then the rest
    const sound = rowsOf(render('ar', h(AlertSettings, { lang: 'ar', part: 'sound' })))
    const timing = rowsOf(render('ar', h(AlertSettings, { lang: 'ar', part: 'timing' })))
    expect([...sound, ...timing]).toEqual(alerts)
    expect(sound).toContain('alert-sound-system')
    expect(timing).toContain('alert-pre')
    expect(timing).not.toContain('alert-sound-system')
  })
})

/** The texts a markup shows, one by one (tags out, entities decoded, spaces folded). */
const texts = (html: string) =>
  decode(html.replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, '\n'))
    .split('\n')
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
const testids = (html: string) => new Set([...html.matchAll(/data-testid="([^"]+)"/g)].map((m) => m[1]))
/** The base's «مظهر يومك» section: its whole page, in the premium design one tap away (behind «كل التصاميم»). */
const lookSection = (html: string) => html.match(/<section class="v2-set-section v2-look-sheet"[\s\S]*?data-testid="home-look-settings">[\s\S]*?<\/section>(?=<section)/)?.[0] ?? ''

describe('on: every row of SettingsSheet is in the premium page', () => {
  for (const lang of ['ar', 'en', 'ur'] as Lang[])
    for (const where of ['web', 'app'] as const)
      it(`${lang}, ${where}: every text and every control of the base is there (with the demo)`, () => {
        const run = <T>(f: () => T) => (where === 'app' ? asApp(f) : f())
        const p = props({ onDemo: noop })
        const base = run(() => render(lang, h(SettingsSheetB, p)))
        const prem = run(() => render(lang, h(SP.SettingsPremium, p)))
        const look = lookSection(base)
        expect(look).not.toBe('')
        const baseRest = base.replace(look, '')
        const premTexts = new Set(texts(prem).map((s) => s.replace(/[«»]/g, '')))
        const premAll = texts(prem).join('\n')
        const A = ANSWER[lang]
        // the base's «القراءة» title: the font size is now its own card, titled «حجم الخط» (A.setFont, there)
        // and the version line, now in the reader's digits (SP.versionIn: «الإصدار ١٫٤٫٠», «Version 1.4.0»)
        const moved = new Set([A.setReading])
        const version = STRINGS[lang].versionLine.replace('{v}', '1.4.0')
        expect(premAll).toContain(STRINGS[lang].versionLine.replace('{v}', SP.versionIn(lang, '1.4.0')))
        moved.add(version)
        expect(texts(baseRest).length).toBeGreaterThan(where === 'app' ? 60 : 25)
        const missing = texts(baseRest).filter((s) => !moved.has(s) && !premTexts.has(s) && !premAll.includes(s))
        expect(missing).toEqual([])
        // every control the base names by its test id, but the font size's (the card's own three steps, sp-font-*)
        const ids = [...testids(baseRest)].filter((x) => !premAll.includes(x))
        const premIds = testids(prem)
        expect(ids.filter((x) => !premIds.has(x))).toEqual([])
        // the font size's three steps, the simple explanation's switch, the pins, the language
        for (const id of ['sp-font-sm', 'sp-font-md', 'sp-font-lg', 'settings-language', 'sp-look-all', 'sp-build', 'sp-look-current']) expect(premIds.has(id)).toBe(true)
        if (where === 'app') for (const id of ['alert-settings', 'alert-settings-reminders', 'backup-settings', 'erase-settings']) expect(premIds.has(id)).toBe(true)
        else for (const id of ['alert-settings', 'backup-settings', 'erase-settings', 'app-icon-settings']) expect(premIds.has(id)).toBe(false)
        // «التثبيت» in the browser only, as before
        expect(prem.includes('data-testid="sp-install"')).toBe(where === 'web')
        expect(base.includes(`>${decodeURIComponent(encodeURIComponent(STRINGS[lang].install))}<`) || where === 'app').toBe(true)
      })
  it('«مظهر يومك»: its whole page is LookSettings itself, untouched, in its own sheet behind «كل التصاميم»', () => {
    const src = read('web/src/v2/polish/settings/SettingsPremium.tsx')
    expect(src).toMatch(/<Sheet open=\{lookOpen\} onClose=\{\(\) => setLookOpen\(false\)\} title=\{sky\.section\}>\n\s*<LookSettings\n/)
    expect(src).toMatch(/onClick=\{\(\) => openLook\(\)\} data-testid="sp-look-all"/)
    expect(execFileSync('git', ['diff', '--stat', BASE, '--', 'web/src/native/FajrAlarmSettings.tsx', 'web/src/storage', ':!web/src/storage/erase.ts', ':!web/src/storage/backup.ts', 'web/src/trust', ':!web/src/trust/DisputedBadge.tsx', ':!web/src/trust/ReviewedBox.tsx', 'web/src/v2/answer', ':!web/src/v2/answer/answer.css', ':!web/src/v2/answer/HadithBox.tsx', ':!web/src/v2/answer/Clarify.tsx', ':!web/src/v2/answer/ReplyAyah.tsx', ':!web/src/v2/answer/TafsirBox.tsx', 'web/src/anylang', ':!web/src/anylang/ready-ui/ko.json', ':!web/src/anylang/ui-pack.ts', ':!web/src/anylang/WorldSettings.tsx', ':!web/src/anylang/DraftMtNote.tsx', ':!web/src/anylang/anylang.css', ...WORDS.map((f) => `:!${f}`)], { cwd: ROOT, encoding: 'utf8' })).toBe('')
    // AppIconSettings.tsx differs by the occasions' icon alone (Talal, 27 December 2026): an icon chosen while it is up stands, the one
    // up is asked of the phone at the press and again when the occasions change it, and the grid of four is the iPhone's, now that
    // Android's plugin answers too
    const icons = read('web/src/native/AppIconSettings.tsx')
      .replace(/^\/\/[^\n]*\n/gm, '')
      .replace("isOccIcon, setAppIcon, type AnyIconId, type AppIconId }", 'setAppIcon, type AppIconId }')
      .replace("import { onKeptIcon, ownIconChosen } from './occasion-icon'\nimport { isAndroid } from './platform'\n", '')
      .replace('useState<AnyIconId | null>', 'useState<AppIconId | null>')
      .replace('if (current === null || isAndroid()) return null', 'if (current === null) return null')
      .replace(/ {4}const read = \(\) => void (currentAppIcon\(\)[^\n]*)\n {4}read\(\)\n {4}\/\/[^\n]*\n {4}const off = onKeptIcon\(read\)\n([\s\S]*?) {6}off\(\)\n/, '    void $1\n$2')
      .replace('if (busy) return\n', 'if (busy || id === current) return\n')
      .replace(/ {4}\/\/ the one on the Home Screen now[^\n]*\n {4}const up = await currentAppIcon\(\)\n/, '')
      .replace('const ok = id === up || (await setAppIcon(id))', 'const ok = await setAppIcon(id)')
      .replace(/ {4}if \(ok\) \{\n {6}\/\/ while an occasion's[^\n]*\n {6}if \(up && isOccIcon\(up\)\) ownIconChosen\(\)\n {6}setCurrent\(id\)\n {4}\} else setFailed\(true\)\n/, '    if (ok) setCurrent(id)\n    else setFailed(true)\n')
    expect(icons).toBe(execFileSync('git', ['show', `${BASE}:web/src/native/AppIconSettings.tsx`], { cwd: ROOT, encoding: 'utf8' }).replace(/^\/\/[^\n]*\n/gm, ''))
    for (const f of WORDS) expect(beforeArList(f, read(f)), f).toBe(execFileSync('git', ['show', `${BASE}:${f}`], { cwd: ROOT, encoding: 'utf8' }))
    // ReviewedBox.tsx differs by how a version is written alone, the one way of every version (25 December 2026, version-text.ts)
    const reviewed = read('web/src/trust/ReviewedBox.tsx').replace("import { versionText } from '../v2/update/version-text'\n", '').replace(/versionText\((\w+\.version \?\? ''), lang\)/g, '$1')
    expect(reviewed).toBe(execFileSync('git', ['show', `${BASE}:web/src/trust/ReviewedBox.tsx`], { cwd: ROOT, encoding: 'utf8' }))
    // DisputedBadge.tsx and Clarify.tsx differ by the ayah in «حبر»'s own letters alone (24 December 2026, ReplyAyah.tsx), folding to the base without it
    const folded = read('web/src/trust/DisputedBadge.tsx')
      .replace("import { ReplyAyah } from '../v2/answer/ReplyAyah'\n", '')
      .replace(/ {14}\{import\.meta\.env\.VITE_THEME_INK === 'on' && q\.kind === 'ayah' \? \(\n {16}<ReplyAyah id=\{q\.id\} text=\{q\.text\} \/>\n {14}\) : \(\n([\s\S]*?) {14}\)\}\n/, (_m, p: string) => p.replace(/^ {2}/gm, ''))
    expect(folded).toBe(execFileSync('git', ['show', `${BASE}:web/src/trust/DisputedBadge.tsx`], { cwd: ROOT, encoding: 'utf8' }))
    const near = read('web/src/v2/answer/Clarify.tsx')
      .replace("import { ReplyAyah } from './ReplyAyah'\n", '')
      .replace(/ {8}\) : import\.meta\.env\.VITE_THEME_INK === 'on' \? \(\n {10}<ReplyAyah id=\{q\.id\} text=\{q\.text\} \/>\n/, '')
    expect(near).toBe(execFileSync('git', ['show', `${BASE}:web/src/v2/answer/Clarify.tsx`], { cwd: ROOT, encoding: 'utf8' }))
    // answer.css differs by the row of the sources' buttons: 8 points between two of them (CLAUDE.md §8), taken from their sides, and
    // each 44 wide at the least (25 December 2026); and by the answer's last part, «إن أردت تفصيلًا أكثر», a line over it and no longer a
    // card in the answer's card (26 December 2026); and by the question's box, whose field has no ring of its own in any web view, the
    // box's being the one (Android 10 drew its own orange one inside it, 27 December 2026)
    const row = execFileSync('git', ['diff', '-U0', BASE, '--', 'web/src/v2/answer/answer.css'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter((l) => /^[+-](?![+-])\s*(?!\/\*)\S/.test(l))
    expect(row).toEqual(['-  gap: 6px;', '+  gap: 8px;', '-  padding: 0 12px;', '+  padding: 0 11px;', '+  min-width: 44px;', '+  justify-content: center;', '+  padding: 8px 0 0;', '+  border-width: 1px 0 0;', '+  border-radius: 0;', '+  outline: none;', '-.composer:not(.is-home) textarea:focus-visible {', '-  outline: none;', '-}'])
    // DraftMtNote.tsx differs by the size of its words alone: 13 px in the language picker too (24 December 2026)
    const draft = execFileSync('git', ['diff', '-U0', BASE, '--', 'web/src/anylang/DraftMtNote.tsx'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter((l) => /^[+-](?![+-])/.test(l) && !/^[+-]\s*\/\//.test(l))
    expect(draft.map((l) => l.replace(/ = .*$/, '').replace(/\s+/g, ' '))).toEqual(['- const style', '+ const style'])
    // anylang.css: two rules added (that list, and the report's note), nothing of it changed
    const css = execFileSync('git', ['diff', '-U0', BASE, '--', 'web/src/anylang/anylang.css'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter((l) => /^[+-](?![+-])/.test(l))
    expect(css.filter((l) => l.startsWith('-'))).toEqual([])
    expect(css.filter((l) => l.includes('{'))).toEqual(['+.al-select {', '+.al-report textarea {'])
    // WorldSettings.tsx differs by one class alone: its list drawn as the app's own, not the browser's (visible-1224)
    expect(execFileSync('git', ['diff', '-U0', BASE, '--', 'web/src/anylang/WorldSettings.tsx'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter((l) => /^[+-](?![+-])/.test(l)).map((l) => l.slice(1).replace(' al-select', ''))).toEqual(Array(2).fill('        <select className="v2-set-value" value={content} onChange={(e) => onSupport(e.target.value)} data-testid="anylang-support">'))
    // DraftMtNote.tsx: its style line alone, 12.8 px to 13.1 in the language picker (gate-rest-1225)
    const note = execFileSync('git', ['diff', '-U0', BASE, '--', 'web/src/anylang/DraftMtNote.tsx'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter((l) => /^[+-](?![+-])\s*(?!\/\/)\S/.test(l))
    expect(note).toEqual([
      "-  const style = Tag === 'span' ? { display: 'block', fontSize: '0.8em', lineHeight: 1.5, opacity: 0.85 } : { margin: '0.8em 18px', fontSize: '0.82em', lineHeight: 1.5, opacity: 0.85, textAlign: 'center' as const }",
      "+  const style = { fontSize: '0.82em', lineHeight: 1.5, opacity: 0.85, ...(Tag === 'span' ? { display: 'block' } : { margin: '0.8em 18px', textAlign: 'center' as const }) }",
    ])
    // HadithBox.tsx differs by the rule of the incomplete hadiths alone (24 December 2026, incomplete-hadiths-140.test.ts):
    // one line replaced (the explanation open from the start for such a hadith), the rest its own component and import; and by the words
    // that a line's end does not part (25 December 2026, v2/hadith/adab.tsx: its import, and the text through it); and by the mark of a weak
    // hadith on the card of its grade (the same day: in «حبر» its words are regular where a sound one's are bold)
    const box = execFileSync('git', ['diff', '-U0', BASE, '--', 'web/src/v2/answer/HadithBox.tsx'], { cwd: ROOT, encoding: 'utf8' }).split('\n')
    expect(box.filter((l) => /^-(?!--)/.test(l))).toEqual(["-import { getHadith, type HadithPair } from '../hadith/api'", '-        {text}', '-  const [explain, setExplain] = useState(false)', '-    <article className="card v2-card hd-grade" data-testid="grade-card">'])
    expect(box.filter((l) => /^\+(?!\+\+)/.test(l))).toHaveLength(36)
    expect(box).toContain('+        {adab(text)}')
    expect(box).toContain("+import { getHadith, isWeak, type HadithPair } from '../hadith/api'")
    expect(box).toContain("+    <article className=\"card v2-card hd-grade\" data-testid=\"grade-card\" data-weak={isWeak(h) ? '' : undefined}>")
    // TafsirBox.tsx differs by the mark of Android's back button on its tip alone (24 December 2026, android-back-1210.test.ts)
    const tip = execFileSync('git', ['diff', '-U0', BASE, '--', 'web/src/v2/answer/TafsirBox.tsx'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter((l) => /^[-+](?![-+]{2})/.test(l))
    expect(tip).toHaveLength(2)
    expect(tip[1].slice(1).replace(' data-back', '')).toBe(tip[0].slice(1))
    // erase.ts differs from the base by the occasions' keys alone, each named in its group: the server's file kept
    // (occasions-148, NOT_ERASED), and «مظهر المناسبات» with the day the Eid's gold last fell (islamic-art-1224.md, 24
    // December 2026: a setting, and a mark of this device), the evening «غدًا عيد الفطر» was said late (eid-late.ts), and «حبر»'s one
    // kept setting (ink-foundation-140: «muslim.style.v1»); and the last ayah read in each sura, an activity erased (the reading
    // screen, reader-1224: in ACTIVITY_KEYS)
    const erase = execFileSync('git', ['diff', '-U0', BASE, '--', 'web/src/storage/erase.ts'], { cwd: ROOT, encoding: 'utf8' })
    expect(erase.split('\n').filter((l) => /^[+-](?![+-])/.test(l) && !/^\+\s*\/\//.test(l)).map((l) => l.replace(/, \/\/.*$/, ','))).toEqual(["+  'muslim.reader.places.v1',", "+  'muslim.occasions.look.v1',", "+  'muslim.occasions.icon.v1',", "+  'muslim.style.v1',", "+  'muslim.hijri.server.v1',", "+  'muslim.occasions.glitter.v1',", "+  'muslim.eid.late.v1',"])
    // LookSettings.tsx and the Korean names changed after, by Talal's word of 16 December (talal-1216-review.md §3: four
    // looks removed, six renamed, no line under the default), in worker/test/looks-retired-talal1216.test.ts; nothing else
    const look = execFileSync('git', ['diff', '-U0', BASE, '--', 'web/src/v2/home/sky/LookSettings.tsx'], { cwd: ROOT, encoding: 'utf8' })
    for (const line of look.split('\n').filter((l) => /^[-+](?![-+])/.test(l)))
      expect(line, 'LookSettings.tsx: only the default\'s line, its imports and the weather row').toMatch(/HOME_LOOK_DEFAULT|changesSkyOnly|WeatherSource|weather|16 December|^\+import \{ HOME_LOOKS, /)
  })
})

describe('the search', () => {
  it('folds Arabic: diacritics, tatweel, the hamza forms, alef maqsura, ta marbuta', () => {
    const same = [
      ['الأذان', 'الاذان', 'الأَذَان', 'الآذان', 'الإذان', 'الـأذان'],
      ['الصلاة', 'الصلاه', 'الصَّلَاة'],
      ['مسؤول', 'مسوول'],
      ['رئيس', 'رييس'],
      ['منبّه الفجر', 'منبه الفجر'],
      ['الشكل', 'الشَّكْلُ'],
      ['على', 'علي'],
    ]
    for (const g of same) for (const w of g) expect(Q.fold(w)).toBe(Q.fold(g[0]))
    expect(Q.fold('القارئ')).toBe(Q.fold('القاريء'.replace('ء', '')))
  })
  it('folds the Urdu and Persian letters with their Arabic twins, Latin accents and case, and keeps other scripts', () => {
    expect(Q.fold('قاری')).toBe(Q.fold('قاري'))
    expect(Q.fold('کتاب')).toBe(Q.fold('كتاب'))
    expect(Q.fold('پشتیبان‌گیری')).toBe(Q.fold('پشتیبانگیری'))
    // (a long name's place to break is no letter: the designs' names, 26 December 2026)
    expect(Q.fold('Die marokka\u00adnische Rete')).toBe('die marokkanische rete')
    expect(Q.fold('Récitateur')).toBe('recitateur')
    expect(Q.fold('İmsak')).toBe('imsak')
    expect(Q.fold('Cỡ chữ')).toBe(Q.fold('co chu'))
    expect(Q.fold('अक्षर का आकार')).toBe('अक्षर का आकार')
    expect(Q.fold('ഖാരിഅ്')).toBe('ഖാരിഅ്')
    // the independent review (3b): Urdu's do-chashmi he, bari ye and he with hamza; Turkish dotless i; the digits
    expect(Q.fold('ھ')).toBe(Q.fold('ه'))
    expect(Q.fold('یاد دہانیاں')).toBe(Q.fold('ياد دهانياں'))
    expect(Q.fold('ے')).toBe('ي')
    expect(Q.fold('ۀ')).toBe('ه')
    expect(Q.fold('Hatırlatıcı')).toBe('hatirlatici')
    expect(Q.fold('١٠ دقائق')).toBe(Q.fold('10 دقائق'))
    expect(Q.fold('۱۰ دقیقه')).toBe(Q.fold('10 دقيقه'))
    expect(Q.fold('٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹')).toBe('01234567890123456789')
    expect(Q.fold('০১২৩৪৫৬৭৮৯०१२३४५६७८९')).toBe('01234567890123456789')
    expect(Q.fold('১০ মিনিট')).toBe(Q.fold('10 মিনিট'))
    // one written letter, one folded letter: the gold marks fall on the letters as written
    expect(Q.marks('بعد ١٠ دقائق', '10')).toEqual([[4, 6]])
    expect(Q.marks('اپنے سوالات', 'اپني')).toEqual([[0, 4]])
  })
  it('finds with and without diacritics, and marks the letters as written (their marks with them)', () => {
    const rows = [
      { key: 'a', group: 'التنبيهات', title: 'صوت تنبيه الصلاة', sub: 'يُسمع عند دخول وقت الصلاة فقط', value: 'مطلع الأذان' },
      { key: 'b', group: 'التنبيهات', title: 'صوت المنبّه', value: 'الأذان مرة' },
      { key: 'c', group: 'التلاوة', title: 'القارئ' },
    ]
    for (const q of ['الأذان', 'الاذان', 'الأَذَان', 'اذان']) expect(Q.searchRows(rows, q).map((x) => x.row.key)).toEqual(['a', 'b'])
    const [a] = Q.searchRows(rows, 'الصلاه')
    expect(a.title.map(([s, e]) => rows[0].title.slice(s, e))).toEqual(['الصلاة'])
    expect(a.sub.map(([s, e]) => rows[0].sub!.slice(s, e))).toEqual(['الصلاة'])
    const [b] = Q.searchRows(rows, 'منبه')
    expect(b.title.map(([s, e]) => rows[1].title.slice(s, e))).toEqual(['منبّه'])
    expect(Q.pieces('صوت المنبّه', b.title)).toEqual([
      { text: 'صوت ال', hit: false },
      { text: 'منبّه', hit: true },
    ])
    expect(Q.searchRows(rows, 'القاري').map((x) => x.row.key)).toEqual(['c'])
    expect(Q.searchRows(rows, '   ')).toEqual([])
    expect(Q.searchRows(rows, 'لا شيء هنا')).toEqual([])
  })
  it('a row found by one of its names (a design) names it', () => {
    const [x] = Q.searchRows([{ key: 'look', group: 'مظهر يومك', title: 'مظهر يومك', words: ['السماء في المحراب', 'العنكبوت المغربي'] }], 'المغربي')
    expect(x.word).toBe('العنكبوت المغربي')
  })
  it('the count in Arabic: نتيجة واحدة، نتيجتان، ٣ نتائج، ١٠ نتائج، ١١ نتيجة، ١٠٠ نتيجة; none is «لا نتيجة»', () => {
    const c = SETTINGS_PREMIUM_TEXT.ar.count
    expect([1, 2, 3, 10, 11, 99, 100, 102].map((n) => plural(c, n, 'ar'))).toEqual(['نتيجة واحدة', 'نتيجتان', '٣ نتائج', '١٠ نتائج', '١١ نتيجة', '٩٩ نتيجة', '١٠٠ نتيجة', '١٠٢ نتيجة'])
    expect(plural(c, 0, 'ar')).toBe('لا نتيجة')
    expect(SETTINGS_PREMIUM_TEXT.ar.none).toBe('لا نتيجة')
    expect([1, 2].map((n) => plural(SETTINGS_PREMIUM_TEXT.en.count, n, 'en'))).toEqual(['1 result', '2 results'])
    expect([1, 3, 5].map((n) => plural(SETTINGS_PREMIUM_TEXT.ru.count, n, 'ru'))).toEqual(['1 результат', '3 результата', '5 результатов'])
  })
})

describe('every result taps its row: the same function, doing the row’s work', () => {
  const spies = () => {
    const s = {
      update: vi.fn(),
      onLanguage: vi.fn(),
      onBuild: vi.fn(),
      onReciters: vi.fn(),
      onDownloads: vi.fn(),
      onSources: vi.fn(),
      onAbout: vi.fn(),
      onInstall: vi.fn(),
      onClear: vi.fn(),
      onDemo: vi.fn(),
      onClose: vi.fn(),
      openLook: vi.fn(),
      setPinFor: vi.fn(),
    }
    return s
  }
  for (const lang of ['ar', 'en', 'ur'] as Lang[])
    for (const native of [false, true])
      it(`${lang}, ${native ? 'app' : 'web'}: each row found by its title, its tap the row's own`, () => {
        const s = spies()
        const rows = SP.buildRows({ lang, t: STRINGS[lang], settings: { ...(SETTINGS as object), lang, content: lang } as never, pins: { tafsir: 'best', hadith: 'best' }, reciter: RECITERS[0], native, ...s })
        const all = Object.values(rows)
        for (const r of all) {
          const hits = Q.searchRows(all, r.title)
          const hit = hits.find((x) => x.row.key === r.key)
          expect(hit, r.key).toBeTruthy()
          expect(hit!.row).toBe(r)
          expect(hit!.row.act).toBe(r.act)
          expect(hit!.row.href).toBe(r.href)
        }
        const tap = (k: string) => rows[k].act!()
        tap('language')
        expect(s.onLanguage).toHaveBeenCalledTimes(1)
        tap('pin-tafsir')
        tap('pin-hadith')
        expect(s.setPinFor.mock.calls).toEqual([['tafsir'], ['hadith']])
        tap('simple')
        expect(s.update).toHaveBeenCalledWith({ simple: false })
        pushed.length = 0
        tap('nm')
        expect(s.onClose).toHaveBeenCalledTimes(1)
        expect(pushed).toContain('/today/newmuslim')
        if (RECITERS.length > 1) {
          tap('reciter')
          tap('downloads')
          expect(s.onReciters).toHaveBeenCalledTimes(1)
          expect(s.onDownloads).toHaveBeenCalledTimes(1)
        }
        tap('sources')
        tap('about')
        tap('clear')
        expect([s.onSources, s.onAbout, s.onClear].map((f) => f.mock.calls.length)).toEqual([1, 1, 1])
        expect(!!rows.install).toBe(!native)
        if (!native) {
          tap('install')
          expect(s.onInstall).toHaveBeenCalledTimes(1)
        }
        tap('build')
        expect(s.onBuild).toHaveBeenCalledTimes(1)
        tap('look')
        tap('look-codex1')
        expect(s.openLook.mock.calls).toEqual([[], ['codex1']])
        tap('demo-answer')
        expect(s.onDemo).toHaveBeenCalledWith('answer')
        expect(rows.privacy.href).toMatch(/privacy/)
        expect(rows.contact.href).toMatch(/support/)
        expect(rows.clear.danger).toBe(true)
        expect(rows.privacy.end).toBe('ext')
        expect(rows.contact.end).toBe('ext')
        // the designs by name, each opening its tile in the whole page
        for (const id of HOME_LOOKS) expect(Q.searchRows(all, lookName(lang, id)).some((x) => x.row.key === `look-${id}`)).toBe(true)
      })
  it('the page draws its rows and its results with the one row function: a result calls the row’s `act`', () => {
    const src = read('web/src/v2/polish/settings/SettingsPremium.tsx')
    expect(src).toMatch(/\{hits\.map\(\(h\) => rowEl\(h\.row, h\)\)\}/)
    // a page row that unfolds in place: its result opens it and shows it with what it opened (the search closed)
    expect(src).toContain('const tap = hit && r.open ? () => (r.open!(), reveal(inList(), true)) : hit && r.searchOnly && !r.act ? () => reveal(inList()) : r.act')
    // the device components' rows: a switch turned in its result; a button pressed, then shown with what it opened, the
    // search closed (independent review 3a); a row of choices shown
    expect(src).toContain('act: sw ? () => control!.click() : control && !field ? () => (control.click(), reveal(el, true)) : () => reveal(el),')
    // the rows of the folded panel: their result unfolds it first
    expect(src).toContain('found.push(fold ? { ...r, act: () => (setSoundOpen(true), window.setTimeout(() => r.act?.(), 0)) } : r)')
  })
})

describe('the version line', () => {
  it('in the reader\'s digits and decimal mark, as the board writes it', () => {
    expect(SP.versionIn('ar', '1.4.0')).toBe('١٫٤٫٠')
    expect(SP.versionIn('en', '1.4.0')).toBe('1.4.0')
    expect(SP.versionIn('ar', '1.10.2')).toBe('١٫١٠٫٢')
  })
})

describe('the words', () => {
  const ALL = LANG_REGISTRY.filter((l) => l.status === 'built').map((l) => l.code) as Lang[]
  it('in all 32 languages, every key, none empty; Arabic and English as written', () => {
    expect(ALL.length).toBe(32)
    const keys = Object.keys(SETTINGS_PREMIUM_TEXT.ar).sort()
    for (const l of ALL) {
      const s = SETTINGS_PREMIUM_TEXT[l]
      expect(Object.keys(s).sort(), l).toEqual(keys)
      for (const k of keys) {
        const v = s[k as keyof typeof s]
        const flat = typeof v === 'string' ? [v] : Array.isArray(v) ? v : Object.values(v)
        for (const x of flat) expect(String(x).trim(), `${l}.${k}`).not.toBe('')
      }
      expect(s.aboutGroup, l).toContain('{app}')
      expect(s.suggest.length, l).toBe(4)
      if (l !== 'en') expect(s.search, l).not.toBe(SETTINGS_PREMIUM_TEXT.en.search)
    }
    expect(SETTINGS_PREMIUM_TEXT.ar.search).toBe('ابحث في الإعدادات')
    expect(SETTINGS_PREMIUM_TEXT.ar.suggest).toEqual(['الخط', 'الفجر', 'القارئ', 'نسخة'])
    expect(SETTINGS_PREMIUM_TEXT.ar.allLooks).toBe('كل التصاميم')
  })
  it('each suggestion finds its row in its own language: the font size, the Fajr alarm, the reciter, the backup', () => {
    for (const l of ALL) {
      const titles = [ANSWER[l].setFont, (ALARM_TEXT[l] ?? ALARM_TEXT.ar).alarm, RECITATION[l].reciter, (BACKUP_TEXT[l] ?? BACKUP_TEXT.ar).backup]
      SETTINGS_PREMIUM_TEXT[l].suggest.forEach((w, i) => expect(Q.fold(titles[i]).includes(Q.fold(w)), `${l}: «${w}» in «${titles[i]}»`).toBe(true))
    }
  })
  it('no exclamation mark in any of them (CLAUDE.md §11)', () => {
    for (const l of ALL) expect(JSON.stringify(SETTINGS_PREMIUM_TEXT[l]), l).not.toMatch(/[!！¡]/)
  })
})

// «نمط التصميم» and «المظهر» («حبر», relay/w1/topics/settings-premium.md addendum 15 Dec 07:05 §3, ink-foundation-140):
// in «عام» after the language and before the three cards, behind VITE_THEME_INK, and found by the search in every
// language by their titles, their values and their other words («النمط», «المظهر», «ليلي», «نهاري»).
describe('«حبر»: «نمط التصميم» and «المظهر» in «عام», and the search finds them', () => {
  const src = read('web/src/v2/polish/settings/SettingsPremium.tsx')
  it('placed after the language and before the three cards, only with VITE_THEME_INK, lazily', () => {
    const general = src.indexOf('<Group id="general"')
    const block = src.indexOf('data-sp-key="style"')
    const cards = src.indexOf('data-sp-key="look" data-testid="sp-look-card"')
    expect(general).toBeGreaterThan(0)
    expect(block).toBeGreaterThan(src.indexOf("{row('language')}", general))
    expect(block).toBeLessThan(src.indexOf('</Group>', general))
    expect(cards).toBeGreaterThan(block)
    expect(src).toContain("const StyleSettings = import.meta.env.VITE_THEME_INK === 'on' ? lazy(() => import('../../../theme/StyleSettings')) : null")
    expect(src).toMatch(/\{import\.meta\.env\.VITE_THEME_INK === 'on' && StyleSettings \? \(\n\s+<div className="sp-ink" data-sp-key="style">\n\s+<div data-sp-key="appearance">/)
  })
  it('in all 32 languages: each row found by its title, its value and each of its words, in «عام»', async () => {
    // the two rows are built in a build with VITE_THEME_INK=on alone (SettingsPremium.tsx buildRows)
    vi.stubEnv('VITE_THEME_INK', 'on')
    try {
    const { INK_TEXT } = await import('../../web/src/theme/strings-ink')
    const { inkSearch } = await import('../../web/src/theme/ink-search')
    const langs = LANG_REGISTRY.filter((l) => l.status === 'built').map((l) => l.code) as Lang[]
    expect(langs).toHaveLength(32)
    for (const lang of langs) {
      const ink = inkSearch(lang)
      const s = INK_TEXT[lang]
      expect(s?.searchStyle && s.searchAppearance, lang).toBeTruthy()
      const rows = SP.buildRows({ lang, t: STRINGS[lang], settings: { ...(SETTINGS as object), lang, content: lang } as never, pins: { tafsir: 'best', hadith: 'best' }, reciter: RECITERS[0], native: false, update: vi.fn(), onLanguage: vi.fn(), onBuild: vi.fn(), onReciters: vi.fn(), onDownloads: vi.fn(), onSources: vi.fn(), onAbout: vi.fn(), onInstall: vi.fn(), onClear: vi.fn(), onDemo: vi.fn(), onClose: vi.fn(), openLook: vi.fn(), setPinFor: vi.fn(), ink })
      const all = Object.values(rows)
      const general = rows.language.group
      for (const [key, part] of [['style', ink.style], ['appearance', ink.appearance]] as const) {
        expect(rows[key].group, `${lang} ${key}`).toBe(general)
        expect(rows[key].searchOnly, `${lang} ${key}`).toBe(true)
        for (const q of [part.title, ...(part.value ? [part.value] : []), ...part.words])
          expect(Q.searchRows(all, q).map((h) => h.row.key), `${lang} ${key} «${q}»`).toContain(key)
      }
      // B21's suggestions lead to their own rows: never to these two by their words (the automatic choice's value, «تلقائي مع
      // الفجر والمغرب», is found by «الفجر» as any value is)
      const bare = SP.buildRows({ lang, t: STRINGS[lang], settings: { ...(SETTINGS as object), lang, content: lang } as never, pins: { tafsir: 'best', hadith: 'best' }, reciter: RECITERS[0], native: false, update: vi.fn(), onLanguage: vi.fn(), onBuild: vi.fn(), onReciters: vi.fn(), onDownloads: vi.fn(), onSources: vi.fn(), onAbout: vi.fn(), onInstall: vi.fn(), onClear: vi.fn(), onDemo: vi.fn(), onClose: vi.fn(), openLook: vi.fn(), setPinFor: vi.fn(), ink: { style: { ...ink.style, value: '' }, appearance: { ...ink.appearance, value: undefined } } })
      for (const w of SETTINGS_PREMIUM_TEXT[lang].suggest) expect(Q.searchRows(Object.values(bare), w).map((h) => h.row.key), `${lang} «${w}»`).not.toContain('style')
      for (const w of SETTINGS_PREMIUM_TEXT[lang].suggest) expect(Q.searchRows(Object.values(bare), w).map((h) => h.row.key), `${lang} «${w}»`).not.toContain('appearance')
    }
    const ar = inkSearch('ar')
    for (const [q, key] of [['النمط', 'style'], ['المظهر', 'appearance'], ['ليلي', 'appearance'], ['نهاري', 'appearance'], ['حبر', 'style'], ['مزخرف', 'style']] as const)
      expect([...ar.style.words, ar.style.title].concat(key === 'appearance' ? [...ar.appearance.words, ar.appearance.title] : []).some((w) => w.includes(q)), q).toBe(true)
    } finally {
      vi.unstubAllEnvs()
    }
  })
  it('without the flag, no row of them, even with the search\'s words given', async () => {
    const { inkSearch } = await import('../../web/src/theme/ink-search')
    for (const ink of [undefined, inkSearch('ar')]) {
      const rows = SP.buildRows({ lang: 'ar', t: STRINGS.ar, settings: SETTINGS, pins: { tafsir: 'best', hadith: 'best' }, reciter: RECITERS[0], native: false, update: vi.fn(), onLanguage: vi.fn(), onBuild: vi.fn(), onReciters: vi.fn(), onDownloads: vi.fn(), onSources: vi.fn(), onAbout: vi.fn(), onInstall: vi.fn(), onClear: vi.fn(), onDemo: vi.fn(), onClose: vi.fn(), openLook: vi.fn(), setPinFor: vi.fn(), ink })
      expect(rows.style).toBeUndefined()
      expect(rows.appearance).toBeUndefined()
    }
  })
})

// The rows that came after the approved board stand in their own box under the cards (`sp-group-more`), and are «عام» still: found by the search
// with its globe, not with the «i» of a row that is not known (the review of 28 December, review-order-medal-1228.md).
it('the search knows the box of the moved rows as «عام»’s: its group and its icon', () => {
  const src = read('web/src/v2/polish/settings/SettingsPremium.tsx')
  expect(src).toContain('<section className="sp-group" data-sp-group={groups.general} data-testid="sp-group-more">')
  const body = src.slice(src.indexOf('const groupIcon'))
  const icon = (id: string) => /return ([^\n]+)/.exec(body)![1].split(' : ').map((x) => x.split(' ? ')).find(([when, then]) => !then || [...when.matchAll(/endsWith\('(\w+)'\)/g)].some((m) => id.endsWith(m[1])))!.at(-1)
  expect(['general', 'more', 'alerts', 'reminders', 'data', 'about'].map((g) => icon(`sp-group-${g}`))).toEqual(["'globe'", "'globe'", "'bell'", "'sun'", "'save'", "'info'"])
})
