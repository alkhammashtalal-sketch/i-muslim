// «حبر»'s fifth batch (relay/w1/topics/design-system-ink.md §4; all-pages-1224.md; the boards reciters.png and settings.png of
// 24 Dec, ink-2-downloads.png, ink-language.png and ink-about.png), web/src/theme/{reciters,settings,lang,about}, in the way of
// ink-b3-1224.test.ts:
//   1 nothing the ornate screen says is missing from «حبر», found by the machine: both drawings of the same state are
//     rendered in every interface language: every text and every name for a screen reader of the one is in the other, at
//     least as many times. No list of strings is written here; and nothing new is said, but where a line below names it;
//   2 the settings are one page in both styles: its dress adds a head and a way back, no choice and no key of storage;
//   3 the style sheets: every rule under a class of its own, no shadow, no gradient, nothing under 13 px, no letter-spacing,
//     no colour but the root's names;
//   4 each screen comes in by one lazy way behind its switches, beside its ornate drawing;
//   5 the locked first screens keep their look: the home's mark is put back as the settings close.
// The look itself, the contrast on the screen, 320 points and «مزخرف» untouched are web/e2e/ink-screens-1224.spec.ts.
import fs from 'node:fs'
import path from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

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
const store = new MemStorage()
// the downloads' index is read as its module loads (quran/downloads.ts)
const have = (a: number, b: number) => Object.fromEntries(Array.from({ length: b - a + 1 }, (_, i) => [String(a + i), 9_000_000]))
const DL = 'imuslim.downloads.v1'
store.setItem(DL, JSON.stringify({ 54: have(1, 36), 92: have(67, 78) }))
vi.stubGlobal('localStorage', store)
vi.stubGlobal('sessionStorage', new MemStorage())
vi.stubGlobal('location', new URL('https://example.invalid/quran/reciters'))
vi.stubGlobal('navigator', { onLine: true, language: 'ar', languages: ['ar'], userAgent: 'node' })
const root = { dataset: { style: 'ink', ink: 'day' } as Record<string, string>, dir: 'rtl', style: { setProperty: () => undefined, removeProperty: () => undefined }, hasAttribute: () => false }
vi.stubGlobal('document', { documentElement: root, visibilityState: 'visible', addEventListener: () => undefined, removeEventListener: () => undefined, querySelector: () => null })
vi.stubGlobal('window', Object.assign(new EventTarget(), { location: globalThis.location, localStorage: store, matchMedia: () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }), setTimeout, clearTimeout }))
vi.stubGlobal('__APP_VERSION__', '1.4.0')
vi.stubGlobal('__API_BASE__', '')
vi.stubGlobal('__ROOTS_DATA__', ['qul'])
vi.stubGlobal('__ASK_MOCK__', false)
vi.mock('../../web/src/v2/daily/day-clock', () => ({ useDaySky: () => ({ state: 'morning' }) }))
vi.mock('../../web/src/v2/daily/names/time-layers-lazy', () => ({ TimeLayer: () => null }))
// each page hands its two drawings to in-style.tsx: caught here, so what is compared is what the page gives
let given: { ink: { props: { title: string; children: unknown } }; ornate: unknown; locked?: boolean } | null = null
vi.mock('../../web/src/v2/in-style', async (orig) => ({ ...(await orig<object>()), InStyle: (p: never) => ((given = p), null) }))
// the switches as the build has them when each page's file is read
vi.stubEnv('VITE_THEME_INK', 'on')
vi.stubEnv('VITE_POLISH_RECITERS', 'on')

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')

const { createElement: h } = await import('../../web/node_modules/react')
const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')
const { I18nContext, STRINGS } = await import('../../web/src/i18n')
const { registerPack } = await import('../../web/src/i18n/pack-core')
const { INTERFACE_LANGS, PACK_LANGS } = await import('../../shared/langs')
const { HOME_CARDS } = await import('../../web/src/v2/home/yourday/strings')
const { default: RecitersPremium } = await import('../../web/src/v2/polish/reciters/RecitersPremium')
const { default: DownloadsPremium } = await import('../../web/src/v2/polish/reciters/DownloadsPremium')
const { default: RecitersInk } = await import('../../web/src/theme/reciters/RecitersInk')
const { default: DownloadsInk } = await import('../../web/src/theme/reciters/DownloadsInk')
const { LangPicker } = await import('../../web/src/v2/lang/LangPicker')
const { default: LangInk } = await import('../../web/src/theme/lang/LangInk')
const { About } = await import('../../web/src/components/About')
const { default: AboutInk } = await import('../../web/src/theme/about/AboutInk')
const { Sources } = await import('../../web/src/v2/sources/Sources')
const { default: SourcesInk } = await import('../../web/src/theme/about/SourcesInk')
import type { Lang } from '../../shared/api'
import type { Pack } from '../../web/src/i18n/pack-core'

beforeAll(() => {
  for (const l of PACK_LANGS) registerPack(l, JSON.parse(read(`web/src/i18n/packs/${l}.json`)) as Pack)
})
beforeEach(() => {
  given = null
})

const LANGS = INTERFACE_LANGS as readonly Lang[]
const render = (lang: Lang, node: unknown) => {
  root.dir = lang === 'ar' || lang === 'ur' ? 'rtl' : 'ltr'
  return renderToStaticMarkup(h(I18nContext.Provider, { value: { lang, t: STRINGS[lang], content: lang, world: null } as never }, node as never))
}
const decode = (s: string) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, x) => String.fromCodePoint(parseInt(x, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
const flat = (s: string) => s.replace(/[\s\u00a0\u202f]+/g, ' ').trim()
/** What a page says: its runs of text, its whole text as it is read, and the names it gives a screen reader. */
function says(html: string) {
  const runs = [...html.matchAll(/>([^<]+)</g)].map((m) => flat(decode(m[1]))).filter((x) => x && !/^[·✦|–—-]$/.test(x))
  const text = flat(decode(html.replace(/<(\/?)(small|b|i|em|span|bdi|a|strong|svg|path|circle|g)\b[^>]*>/g, '').replace(/<[^>]+>/g, ' \u0001 ')))
  const names = [...html.matchAll(/aria-label="([^"]*)"/g)].map((m) => flat(decode(m[1]))).filter(Boolean)
  return { runs, text, names }
}
const times = (hay: string, needle: string) => hay.split(needle).length - 1
/** The runs and the names of `was` that `now` does not have as many times (in its text, or as a name). */
function missing(was: string, now: string): string[] {
  const a = says(was)
  const b = says(now)
  const said = `${b.text} \u0001 ${b.names.join(' \u0001 ')}`
  const out: string[] = []
  for (const r of new Set([...a.runs, ...a.names])) {
    const n = a.runs.filter((x) => x === r).length || 1
    if (times(said, r) < n) out.push(`«${r}» ${n} → ${times(said, r)}`)
  }
  return out
}
/** The runs of `now` that are nowhere in `was`. */
const added = (was: string, now: string) => {
  const a = says(was)
  const all = `${a.text} \u0001 ${a.names.join(' \u0001 ')}`
  return [...new Set(says(now).runs)].filter((r) => !all.includes(r))
}
/** Both drawings of a screen, in every language: what the second leaves out, and what it says of its own. */
function compare(what: string, pair: (lang: Lang) => [was: string, now: string], min = 6): string[] {
  const bad: string[] = []
  for (const lang of LANGS) {
    const [was, now] = pair(lang)
    expect(says(was).runs.length, `${what} ${lang}: the ornate screen speaks`).toBeGreaterThan(min)
    for (const m of missing(was, now)) bad.push(`${what} ${lang}: ${m}`)
    for (const a of added(was, now)) bad.push(`${what} ${lang}: new «${a}»`)
  }
  return bad
}

describe('1. nothing missing, nothing new', () => {
  it('«القرّاء»: every text and name of the ornate page, in every language', () => {
    expect(compare('reciters', (lang) => [render(lang, h(RecitersPremium)), render(lang, h(RecitersInk))], 40)).toEqual([])
  })
  it('«التنزيلات», with suras of two reciters on the device: the same', () => {
    expect(compare('downloads', (lang) => [render(lang, h(DownloadsPremium)), render(lang, h(DownloadsInk))], 6)).toEqual([])
  })
  /** The page's two drawings, as it gives them. */
  const both = (Page: unknown, Ink: unknown) => (lang: Lang): [string, string] => {
    given = null
    render(lang, h(Page as never))
    const { ink, ornate } = given!
    return [render(lang, ornate), render(lang, h(Ink as never, ink.props as never))]
  }
  it('«اللغة»: the same', () => {
    expect(compare('language', both(() => h(LangPicker, { content: 'ar', onPick: () => undefined }), LangInk), 100)).toEqual([])
    // the picker the welcome opens is a locked first screen (CLAUDE.md §8)
    expect(given!.locked).toBe(true)
  })
  it('«عن التطبيق»: the same, and what the app has on its home and in its bar: «شارك تطبيق مسلم», and the page’s name in the head', () => {
    const bad = compare('about', both(About, AboutInk), 60)
    const own = (l: Lang) => [`about ${l}: new «${HOME_CARDS[l].shareApp}»`, `about ${l}: new «${STRINGS[l].about}»`]
    expect(bad.filter((x) => !LANGS.some((l) => own(l).includes(x)))).toEqual([])
    for (const l of LANGS) expect(bad, l).toContain(own(l)[0])
  })
  it('«المصادر»: the same', () => {
    expect(compare('sources', both(Sources, SourcesInk), 40)).toEqual([])
  })
  it('no «·» nor «✦» between two numbers whose zero is a dot (the council of 24 December, item 2)', () => {
    for (const lang of ['ar', 'ur', 'fa', 'ps', 'ku'] as Lang[])
      for (const C of [RecitersInk, DownloadsInk]) expect(says(render(lang, h(C))).text, lang).not.toMatch(/[٠-٩۰-۹][^·✦،.\u0001]{0,24} [·✦] [^·✦،.\u0001]{0,3}[٠-٩۰-۹]/)
  })
  it('one filled button on a page, whatever the state', () => {
    const filled = (html: string) => html.match(/class="(ik-btn(?![^"]*is-line)|btn btn-primary|dl-btn is-primary)[^"]*"/g)?.length ?? 0
    for (const C of [RecitersInk, DownloadsInk]) expect(filled(render('ar', h(C)))).toBeLessThanOrEqual(1)
  })
})

describe('2. the settings: one page, two dresses', () => {
  const page = read('web/src/v2/polish/settings/SettingsPremium.tsx')
  const skin = read('web/src/theme/settings/skin.tsx')
  it('the dress keeps nothing and says nothing: no storage, no string, no row of its own', () => {
    expect(skin).not.toMatch(/localStorage|deviceStorage|setItem|saveStylePrefs|saveSettings/)
    expect(skin.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '')).not.toMatch(/[\u0600-\u06ff]/)
  })
  it('it is read where the switch is written, and the page of the build without it has its one class', () => {
    expect(page).toContain("import.meta.env.VITE_THEME_INK === 'on'")
    expect(page).toMatch(/className=\{skin === null \? 'sp-dialog sp-ornate' : 'sp-dialog sp-inked'\}/)
  })
  it('«نمط التصميم» by a picture of the times page itself in each style: six, small, recorded, asked for by the page’s sheet alone', () => {
    const css = read('web/src/theme/settings/settings-ink.css')
    const list = ['day', 'night', 'ornate'].flatMap((k) => ['ar', 'en'].map((l) => `style-${k}-${l}.webp`))
    expect([...new Set([...css.matchAll(/url\('\.\/art\/([^']+)'\)/g)].map((m) => m[1]))].sort()).toEqual(list.sort())
    expect(fs.readdirSync(path.join(ROOT, 'web/src/theme/settings/art')).sort()).toEqual(list.sort())
    for (const f of list) expect(fs.statSync(path.join(ROOT, 'web/src/theme/settings/art', f)).size, f).toBeLessThan(32_000)
    expect(read('docs/COMPONENTS.csv')).toContain('web/src/theme/settings/art/style-{day,night,ornate}-{ar,en}.webp')
  })
  it('«المظهر» is one row that opens to its four choices, folded at first, with every word it had', () => {
    const src = read('web/src/theme/StyleSettings.tsx')
    expect(src).toMatch(/const \[open, setOpen\] = useState\(false\)/)
    expect(src).toMatch(/aria-expanded=\{open\} aria-controls=\{`\$\{lookId\}-four`\}/)
    expect(src).toMatch(/<div id=\{`\$\{lookId\}-four`\} hidden=\{!open\}>/)
    for (const w of ['s.appearanceTitle', 'label[prefs.appearance]', 's.autoSub', 's.note']) expect(src, w).toContain(w)
  })
  it('the home’s mark is lifted while it is open and put back as it closes, and by nothing else but the first opening, which covers it too (ink-b6b-1224.test.ts)', () => {
    expect(skin).toMatch(/coverHome\(true\)[\s\S]*return \(\) => \{\n\s+coverHome\(false\)/)
    const users = ['web/src/theme/settings/skin.tsx', 'web/src/theme/journey/JourneyInk.tsx']
    const walk = (d: string): string[] => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : /\.tsx?$/.test(e.name) ? [`${d}/${e.name}`] : []))
    for (const f of walk('web/src')) if (!users.includes(f) && f !== 'web/src/theme/ink-runtime.ts') expect(read(f), f).not.toMatch(/coverHome/)
  })
  it('a conversation asked on the home, at the home’s own address, is a page of the style: the mark is off while it shows, whatever opens over it', () => {
    const ask = read('web/src/theme/ask/AskInk.tsx')
    expect(ask).toMatch(/useLayoutEffect\(\(\) => \{\n\s+askedOnHome\(true\)\n\s+return \(\) => askedOnHome\(false\)\n\s+\}, \[\]\)/)
    const run = read('web/src/theme/ink-runtime.ts')
    // its own word, apart from the settings' and the first opening's: closing one of those over it does not bring the mark back
    expect(run).toMatch(/if \(covered\) return false\n/)
    // the welcome over it keeps the home's look
    expect(run).toContain("if (asked && !document.querySelector('.wl')) return false")
    expect(run).toMatch(/export function askedOnHome\(on: boolean\) \{\n\s+asked = on\n/)
    expect(run.match(/\basked = /g)).toHaveLength(2)
  })
})

const SHEETS = ['reciters/reciters-ink.css', 'reciters/downloads-ink.css', 'settings/settings-ink.css', 'lang/lang-ink.css', 'about/about-ink.css', 'about/sources-ink.css'].map((f) => `web/src/theme/${f}`)
/** The CSS as [selector, declarations] pairs, the conditional groups (@media, @supports) opened. */
function rules(css: string): { sel: string; decl: [string, string][] }[] {
  const out: { sel: string; decl: [string, string][] }[] = []
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@(media|supports)[^{]+\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g, '$2')
  for (const m of src.matchAll(/([^{}]+)\{([^{}]*)\}/g))
    out.push({ sel: m[1].trim().replace(/\s+/g, ' '), decl: m[2].split(/;(?![^(]*\))/).map((d) => d.trim()).filter(Boolean).map((d) => [d.slice(0, d.indexOf(':')).trim(), d.slice(d.indexOf(':') + 1).trim()]) })
  return out
}
describe('3. the style sheets', () => {
  it('every rule names a class of the kit or of its screen', () => {
    const own = /(^|[\s>+~(\]]|dialog)\.(ik|rci|dli|lgi|abi|sri|sp-inked)(-[a-z-]+)?(?![\w-])/
    for (const f of SHEETS) for (const { sel } of rules(read(f))) for (const one of sel.split(',').map((x) => x.trim())) expect(own.test(one), `${f}: ${one}`).toBe(true)
  })
  it('no shadow but a hairline drawn inside, no gradient, no motion, no letter-spacing, nothing under 13 px', () => {
    for (const f of SHEETS)
      for (const { sel, decl } of rules(read(f)))
        for (const [k, v] of decl) {
          const at = `${f} ${sel} { ${k}: ${v} }`
          if (k === 'box-shadow') expect(v, at).toMatch(/^(none|inset 0 (0 0 )?[\d.]+(px)? ?(0 )?)/)
          expect(v, at).not.toMatch(/gradient/)
          expect(k, at).not.toMatch(/^(animation|transition|letter-spacing)/)
          if (k === 'font-size') {
            // in the phone's own unit; a heading may be held to the screen's width, never under 13 px
            const n = /^(?:min\()?([\d.]+)rem(?:, [\d.]+vw\))?$/.exec(v)
            expect(n, at).not.toBeNull()
            expect(Number(n![1]) * 16, at).toBeGreaterThanOrEqual(13)
          }
        }
  })
  it('no colour but the root’s names', () => {
    for (const f of SHEETS) for (const { sel, decl } of rules(read(f))) for (const [k, v] of decl) expect(v, `${f} ${sel} { ${k} }`).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/i)
  })
})

describe('4. the one way in', () => {
  it('each page beside its ornate drawing, lazily, its switches written in the line', () => {
    const quran = read('web/src/quran/Quran.tsx')
    for (const [X, f] of [['RecitersInk', 'RecitersInk'], ['DownloadsInk', 'DownloadsInk']]) {
      expect(quran).toContain(`const ${X} = import.meta.env.VITE_THEME_INK === 'on' && import.meta.env.VITE_POLISH_RECITERS === 'on' ? lazy(() => import('../theme/reciters/${f}')) : null`)
      expect(quran).toContain(`return ${X} ? <InStyle ink={<${X} />} ornate={ornate} /> : ornate`)
    }
    const plain: [string, string, string, string][] = [
      ['web/src/v2/lang/LangPicker.tsx', 'LangInk', '../../theme/lang/LangInk', 'ornate={page} locked /> : page'],
      ['web/src/components/About.tsx', 'AboutInk', '../theme/about/AboutInk', 'ornate={page} /> : page'],
      ['web/src/v2/sources/Sources.tsx', 'SourcesInk', '../../theme/about/SourcesInk', 'ornate={page} /> : page'],
    ]
    for (const [f, X, from, end] of plain) {
      expect(read(f), f).toContain(`const ${X} = import.meta.env.VITE_THEME_INK === 'on' ? lazy(() => import('${from}')) : null`)
      expect(read(f), f).toContain(end)
    }
  })
})
