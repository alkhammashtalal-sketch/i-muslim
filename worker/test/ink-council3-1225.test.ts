// The council's third round over «حبر» (the coordinator's order of 25 December 2026, INK-FIXES-3.md), in the way of ink-b6b-1224.test.ts:
//   د the qibla's own face (theme/qibla/DialInk.tsx), the approved board's: what turns and what stays upright, eight-pointed stars and
//     flowers of five petals, the app's own drawing of the Kaaba, the mark that covers nothing, the small raised «°»; the bearing, the
//     turn, the arc and the facing as the page gives them;
//   و no word of the downloads that may be read of the Revelation, «تابع» written; the names soon, their order and their book at the
//     end; the reciters' photos on paper by night;
//   ز the way back from a reply; the answer's ayah with the reader's marker, its reference said once; no mark left hanging at a line's end; a
//     version written one way wherever it is; the openings of «عن التطبيق» and «المصادر»;
//   ح (its digits in markazi-digits-1225.test.ts) the headings in three sizes; a framed hadith in one type wherever it is, a weak one's and an
//     ayah's their own; what stands in a circle in its middle by its ink; the room between a name and what is under it; the stars' line;
//   ط the small frame round two lines or fewer, wherever a frame is, and its rules on a screen of two pixels a point; no flower of six petals
//     beside the divider's rosette; a filled button as wide as its column; the words the council wrote; the long takhrij with its hadith open.
// The look itself is web/e2e/ink-screens-1224.spec.ts (37: the words by their ink).
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'

const store = new Map<string, string>()
const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, String(v)), removeItem: (k: string) => void store.delete(k), clear: () => store.clear(), key: () => null, length: 0 }
vi.stubGlobal('localStorage', storage)
vi.stubGlobal('sessionStorage', storage)
vi.stubGlobal('location', new URL('https://example.invalid/today/qibla'))
vi.stubGlobal('navigator', { onLine: true, language: 'ar', languages: ['ar'], userAgent: 'node' })
const root = { dataset: { style: 'ink', ink: 'day' } as Record<string, string>, dir: 'rtl', style: { setProperty: () => undefined, removeProperty: () => undefined }, hasAttribute: () => false }
vi.stubGlobal('document', { documentElement: root, visibilityState: 'visible', addEventListener: () => undefined, removeEventListener: () => undefined, querySelector: () => null })
vi.stubGlobal('window', Object.assign(new EventTarget(), { location: globalThis.location, localStorage: storage, matchMedia: () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }), setTimeout, clearTimeout }))
vi.stubGlobal('__APP_VERSION__', '1.4.0')
vi.stubGlobal('__API_BASE__', '')
vi.stubEnv('VITE_THEME_INK', 'on')

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')

const { createElement: h } = await import('../../web/node_modules/react')
const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')
const { I18nContext, STRINGS } = await import('../../web/src/i18n')
const { registerPack } = await import('../../web/src/i18n/pack-core')
const { INTERFACE_LANGS, PACK_LANGS } = await import('../../shared/langs')
const { num } = await import('../../web/src/v2/daily/format')
const { TODAY } = await import('../../web/src/v2/daily/strings-today')
const { QIBLA_PREMIUM_TEXT } = await import('../../web/src/v2/polish/qibla/strings-qibla-premium')
const { default: DialInk } = await import('../../web/src/theme/qibla/DialInk')
import type { Lang } from '../../shared/api'
import type { Pack } from '../../web/src/i18n/pack-core'

beforeAll(() => {
  for (const l of PACK_LANGS) registerPack(l, JSON.parse(read(`web/src/i18n/packs/${l}.json`)) as Pack)
})
const render = (lang: Lang, node: unknown) => renderToStaticMarkup(h(I18nContext.Provider, { value: { lang, t: STRINGS[lang], content: lang, world: null } as never }, node as never))
const words = (html: string) => [...html.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)].map((m) => m[1].replace(/<[^>]+>/g, ''))

describe('د. the qibla’s own face in «حبر»', () => {
  const dial = (p: { bearing: number | null; heading?: number; live?: boolean; aligned?: boolean }, lang: Lang = 'ar') => render(lang, h(DialInk as never, { heading: 0, live: false, aligned: false, ...p } as never))
  const ring = (html: string) => /<g transform="rotate\((-?[\d.]+)\)" data-testid="qd-ring">([\s\S]*?)<\/g><g><text/.exec(html)!
  /** The angle from the top of a place about the middle, 0 to 360. */
  const angle = (x: number, y: number) => ((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360
  const apart = (a: number, b: number) => Math.abs((((a - b) % 360) + 540) % 360 - 180)

  it('the board’s own words and no more: the four sides, the degrees and where they are from, in every language', () => {
    for (const lang of INTERFACE_LANGS as readonly Lang[]) {
      const s = TODAY[lang]
      expect(words(dial({ bearing: 243.8 }, lang)), lang).toEqual([s.compass.n, s.compass.e, s.compass.s, s.compass.w, `${num(244, lang)}°`, s.fromNorthShort])
      const turning = dial({ bearing: 243.8, heading: 213.8, live: true }, lang)
      expect(words(turning).slice(4), lang).toEqual([`${num(30, lang)}°`, QIBLA_PREMIUM_TEXT[lang].sideRight])
      expect(words(dial({ bearing: 243.8, heading: 244, live: true, aligned: true }, lang)).slice(4), lang).toEqual([s.qiblaTitle])
    }
  })
  it('the ring, the ticks and the rays turn with the phone; the letters go round with them and stay upright, the heart stays', () => {
    const html = dial({ bearing: 243.8, heading: 200, live: true })
    expect(ring(html)[1]).toBe('-200.00')
    const letters = [...html.matchAll(/<g><text x="(-?[\d.]+)" y="(-?[\d.]+)"/g)].map((m) => [Number(m[1]), Number(m[2]) - 17 * 0.35])
    expect(letters).toHaveLength(4)
    letters.forEach(([x, y], i) => {
      expect(apart(angle(x, y), i * 90 - 200)).toBeLessThan(0.1)
      expect(Math.hypot(x, y)).toBeCloseTo(146, 0)
    })
    // no word stands in what turns, and none is turned
    expect(ring(html)[2]).not.toContain('<text')
    expect(html).not.toMatch(/<text[^>]*(transform|rotate)/)
  })
  it('stars of eight equal points alone (the interface’s rule 9), twelve white flowers of five petals, twenty-four beads of gold', () => {
    const html = dial({ bearing: null })
    const stars = [...html.matchAll(/<polygon points="([^"]+)"/g)].map((m) => m[1].split(' ').map((p) => p.split(',').map(Number)))
    expect(stars).toHaveLength(8 + 14)
    for (const p of stars) {
      expect(p).toHaveLength(16)
      const [cx, cy] = [0, 1].map((k) => p.reduce((a, q) => a + q[k], 0) / 16)
      const r = p.map(([x, y]) => Math.hypot(x - cx, y - cy))
      const out = r.filter((_, i) => i % 2 === 0)
      expect(Math.max(...out) - Math.min(...out)).toBeLessThan(0.05)
      expect(Math.max(...r.filter((_, i) => i % 2))).toBeLessThan(0.6 * Math.min(...out))
    }
    expect(html.match(/r="2\.1" fill="#f3ead6"/g)).toHaveLength(12 * 5)
    expect(html.match(/r="5\.2" fill="url\(/g)).toHaveLength(24)
  })
  it('the mark covers nothing: no ray within 9 degrees of the qibla, no small star within 13; every other stands', () => {
    const rays = (html: string) => [...ring(html)[2].matchAll(/<g><line x1="[^"]+" y1="[^"]+" x2="(-?[\d.]+)" y2="(-?[\d.]+)"/g)].map((m) => angle(Number(m[1]), Number(m[2])))
    const stars = (html: string) => [...ring(html)[2].matchAll(/<polygon points="(-?[\d.]+),(-?[\d.]+)[^"]*" fill="#e2c27c"/g)].map((m) => angle(Number(m[1]), Number(m[2])))
    for (const bearing of [243.8, 180, 90, 5, 358]) {
      const html = dial({ bearing })
      const all = Array.from({ length: 48 }, (_, i) => i * 7.5)
      expect(rays(html).length, String(bearing)).toBe(all.filter((a) => apart(a, bearing) > 9).length)
      for (const a of rays(html)) expect(apart(a, bearing)).toBeGreaterThan(9)
      for (const a of stars(html)) expect(apart(a, bearing)).toBeGreaterThan(9)
    }
    expect(rays(dial({ bearing: null }))).toHaveLength(48)
  })
  it('the arrow and the arc go to the app’s own drawing of the Kaaba, the short way; facing: neither arc nor degrees, ✓; no place: none of them', () => {
    const at = (html: string) => /<g transform="translate\((-?[\d.]+) (-?[\d.]+)\) scale\(1\.06\)" data-testid="qd-kaaba">/.exec(html)!.slice(1).map(Number)
    const right = dial({ bearing: 243.8, heading: 213.8, live: true })
    const [x, y] = at(right)
    expect(apart(angle(x, y), 30)).toBeLessThan(0.1)
    expect(right).toContain(`d="M0 -105 A105 105 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)}"`)
    expect(right).toContain('<g transform="rotate(30.00)">')
    expect(dial({ bearing: 120, heading: 240, live: true })).toMatch(/d="M0 -105 A105 105 0 0 0 /)
    const facing = dial({ bearing: 243.8, heading: 244, live: true, aligned: true })
    expect(facing).toContain('data-testid="qd-ok"')
    for (const no of ['qd-arc', 'qd-centre']) expect(facing).not.toContain(no)
    // before the compass runs: north up, the bearing itself, no arc
    const idle = dial({ bearing: 243.8 })
    expect(ring(idle)[1]).toBe('0.00')
    expect(idle).not.toContain('qd-arc')
    expect(idle).toContain('data-turn="-116"')
    const none = dial({ bearing: null })
    for (const no of ['qd-kaaba', 'qd-arc', 'qd-centre', 'qd-ok']) expect(none).not.toContain(no)
    for (const html of [right, facing, idle, none]) expect(html).toContain('data-testid="qp-dial-v4"')
    const src = read('web/src/theme/qibla/DialInk.tsx')
    expect(src).toContain("import { KaabaArt } from '../../v2/daily/Qibla'")
    expect(src).toContain('<KaabaArt id={id} />')
    expect(src).toContain("import { turnBy } from '../../daily/qibla'")
    expect(src).not.toMatch(/<rect|bearing - heading|requestPermission|deviceorientation/)
  })
  it('«°» is no «٥»: a third of the number, raised, in the dark gold, in the heart and in the line under the dial', () => {
    // (the number in the headings' face, 30 of the drawing's points, as every number that is a title: item 25; in Latin digits in the interface's)
    expect(dial({ bearing: 243.8 })).toMatch(/font-family="&#x27;Markazi Text&#x27;[^"]*" font-weight="600" font-size="30" fill="#1b3466">٢٤٤<tspan font-family="&#x27;IBM Plex Sans Arabic&#x27;[^"]*" font-size="9" dy="-8" fill="#7e6230">°<\/tspan>/)
    expect(dial({ bearing: 243.8 }, 'en')).toMatch(/font-family="&#x27;IBM Plex Sans Arabic&#x27;[^"]*" font-weight="700" font-size="22" fill="#1b3466">244<tspan [^>]*font-size="9" dy="-8"/)
    expect(read('web/src/theme/qibla/qibla-ink.css')).toMatch(/\.qb-deg \{\s+position: relative;\s+top: -0\.95em;\s+font-size: 0\.8125rem;\s+color: var\(--gold-dark\);\s+\}/)
    const page = read('web/src/theme/qibla/QiblaInk.tsx')
    for (const said of ['p.advice', 'p.noSensor']) expect(page).toContain(`<Degrees>{${said}}</Degrees>`)
    expect(page).toContain('{p.face ? <DialInk {...p.face} /> : p.dial}')
  })
})

describe('و. the downloads, the names, the reciters', () => {
  it('«على جهازك ٣٦ من ١١٤ سورة»: no «نُزّلت سورة» in Arabic, which may be read of the Revelation; the held download goes on with the word «تابع»', () => {
    for (const f of ['web/src/quran/download-strings.ts', 'web/src/v2/reading/display-strings.ts']) expect(read(f), f).not.toMatch(/نُزّل(ت)? /)
    expect(read('web/src/quran/download-strings.ts')).toContain("progress: 'على جهازك {n} من {m} سورة',")
    const page = read('web/src/theme/reciters/DownloadsInk.tsx')
    expect(page).toMatch(/<InkButton kind="line" className="dli-on" onClick=\{resumeAll\} disabled=\{!online\} testId="rcp-resume">\s+\{t\.resume\}\s+<\/InkButton>/)
    expect(page).not.toContain('InkPlay')
  })
  it('in the whole Arabic interface no word of downloading stands beside a sura, an ayah or the Quran: «سورة منزّلة» may be read of the Revelation', async () => {
    const walk = (d: string): string[] => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : /\.tsx?$/.test(e.name) ? [`${d}/${e.name}`] : []))
    const found: string[] = []
    let read_ = 0
    for (const f of walk('web/src')) {
      const src = read(f)
      if (!/نز[\u064b-\u0650\u0652]*\u0651|تنزيل/.test(src)) continue
      read_++
      const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
      for (const [, one, two, three] of code.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g))
        for (const said of (one ?? two ?? three ?? '').split(/[.؟!\n]/))
          // (its shadda is written: «المنزل» is a house)
          if (/نز[\u064b-\u0650\u0652]*\u0651|تنزيل/.test(said) && /سور|[آا]ي[ةا]|القر[آا]ن/.test(said)) found.push(`${f}: ${said.trim()}`)
    }
    expect(read_).toBeGreaterThan(8)
    expect(found).toEqual([])
    const [{ RECITERS_PREMIUM_TEXT }, { DOWNLOADS }, { DISPLAY }] = await Promise.all([import('../../web/src/v2/polish/reciters/strings-reciters-premium'), import('../../web/src/quran/download-strings'), import('../../web/src/v2/reading/display-strings')])
    // the ring's word: no form of the number, whatever it is
    expect([RECITERS_PREMIUM_TEXT.ar.ringLabel, RECITERS_PREMIUM_TEXT.en.ringLabel]).toEqual(['السور', 'Suras downloaded'])
    expect([DOWNLOADS.ar.downloaded, DISPLAY.ar.rangeDone]).toEqual(['جاهزة ✓', 'سور هذا النطاق كلها على جهازك ✓'])
  })
  it('«هو الله»: what the list is and why not the well-known one, the search, the names; then in what order they stand and their book', () => {
    const page = read('web/src/theme/names/NamesInk.tsx')
    const at = ['{intro}', '{why}', '{quote}', '<InkSearchBox', '{list}', '{order}', '{source}'].map((x) => page.indexOf(x))
    expect(at.every((x, i) => x > 0 && (!i || x > at[i - 1])), String(at)).toBe(true)
    // the parts it parts are the page's own, in the order it names them
    const own = read('web/src/v2/daily/names/Names.tsx')
    const parts = ['fill(s.namesIntro', '{ordered && (', 'data-testid="why-not-famous"', '{why && (', '<SourceLine name={s.bookName} detail={s.bookBy}'].map((x) => own.indexOf(x, own.indexOf('<section className="tool-card pad">')))
    expect(parts.every((x, i) => x > 0 && (!i || x > parts[i - 1])), String(parts)).toBe(true)
  })
  it('a reciter’s photo by night stands on the paper, not on white; by day as it was', () => {
    const css = read('web/src/theme/ink-components.css')
    const night = ":root[data-style='ink']:not([data-ink-home])[data-ink='night'] .rd-avatar.has-photo"
    const of = (sel: string) => css.slice(css.indexOf(`${sel} {`), css.indexOf('}', css.indexOf(`${sel} {`)))
    expect(of(night)).toMatch(/isolation: isolate;\s+background: #f4efe5;/)
    expect(of(`${night} > img`)).toContain('mix-blend-mode: multiply;')
    expect(css).not.toMatch(/data-ink='day'\][^{]*rd-avatar/)
  })
})

describe('ز. the answer, the sources, the hanging marks', () => {
  it('from a reply the way back stands first in the head, before the language, and goes where the pen does; the pen stays', () => {
    const src = read('web/src/theme/ask/AskInk.tsx')
    expect(src).toMatch(/\{last && \(\s+<InkIconButton className="ik-back" label=\{TODAY\[lang\]\.back\} onClick=\{p\.newChat\} testId="aq-back">[\s\S]{0,120}<\/InkIconButton>\s+\)\}\s+<button type="button" className="aq-lang ik-tap"/)
    expect(src).toContain('<InkIconButton label={t.newChat} onClick={p.newChat} testId="aq-new">')
  })
  it('the answer’s ayah has the reader’s own marker; under the frame its reference is not said a second time, where its tab says it', () => {
    const css = read('web/src/theme/reader/read-ink.css')
    expect(css.match(/:is\(\.is-reading, \.ayah-sheet, \.rdd-preview, \.mp-fallback, \.aq-reply, \.dhikr-ayat\) \.mkp/g)).toHaveLength(2)
    expect(read('web/src/components/Cards.tsx')).toMatch(/\{!\(import\.meta\.env\.VITE_THEME_INK === 'on' && up && many && q\.kind === 'ayah'\) && \(\s+<span className="ref" lang="ar">/)
  })
  it('a version is written one way, in the language’s digits and with no «v»: «الإصدار ١٫٧٫٠»', async () => {
    const { isVersion, versionText } = await import('../../web/src/v2/update/version-text')
    expect([versionText('v1.7.0', 'ar'), versionText('1.0.0', 'ar'), versionText('V1.36.0', 'ur'), versionText('v1.25.0', 'en')]).toEqual(['١٫٧٫٠', '١٫٠٫٠', '۱٫۳۶٫۰', '1.25.0'])
    expect(['v1.7.0', '4.1', '4.4.4'].every(isVersion)).toBe(true)
    expect(['WMM2025', 'en24v5.0 - 04/10/2026', '7'].some(isVersion)).toBe(false)
    // every place that writes one goes through it
    for (const f of ['v2/sources/Sources', 'v2/sources/SourceInfoSheet', 'v2/sources/ReportError', 'v2/hadith/HadithPage', 'v2/hadith/SharhM2', 'v2/daily/ToolParts', 'v2/daily/adhkar/Adhkar', 'quran/Meaning', 'quran/SuraView', 'trust/ReviewedBox', 'components/About'])
      expect(read(`web/src/${f}.tsx`), f).toMatch(/import \{ (isVersion, )?versionText \} from '[./]*(v2\/)?update\/version-text'/)
    for (const f of ['v2/sources/about-translations-model.ts', 'v2/cards/decks.ts']) expect(read(`web/src/${f}`), f).toContain("import { versionText } from '../update/version-text'")
    const said = [...'web/src/v2/sources/Sources.tsx web/src/v2/hadith/HadithPage.tsx web/src/quran/Meaning.tsx web/src/quran/SuraView.tsx web/src/trust/ReviewedBox.tsx web/src/components/About.tsx'.split(' ')].flatMap((f) => [...read(f).matchAll(/(?:versionLine|quranEncEdition), \{ v: ([^}]+) \}/g)].map((m) => `${f}: ${m[1]}`))
    expect(said.length).toBeGreaterThan(5)
    for (const x of said) expect(x).toMatch(/: versionText\(/)
  })
  it('no dot is left at a line’s end after a story’s grade, and no arrow stands in the midst of a virtue’s source line', () => {
    const step = read('web/src/theme/starter/step-ink.css')
    expect(step).toMatch(/\.ssi \.ss-meta > \[aria-hidden\] \{\s+display: none;/)
    expect(step).toMatch(/\[dir='rtl'\] \.ssi \.ss-meta \{\s+-webkit-clip-path: inset\(0 15px 0 0\);/)
    const all = read('web/src/theme/ink-components.css')
    expect(all).toMatch(/\.dhikr-virtue \.src::after,\n:root[^\n]*\.adhkar-times \.src::after \{\s+content: '';\s+display: inline-block;/)
    // the line whole is what is pressed
    expect(all).toMatch(/\.adhkar-times \.src > a::after \{\s+top: 0;\s+right: 0;\s+bottom: 0;\s+left: 0;/)
  })
  it('the openings: even lines, and never one word on the last', async () => {
    for (const f of ['about/about-ink.css', 'about/sources-ink.css']) expect(read(`web/src/theme/${f}`), f).toMatch(/text-wrap: balance;/)
    const { tied } = await import('../../web/src/theme/about/tied')
    expect(renderToStaticMarkup(tied(h('p', { className: 'x' }, 'ومعها ما يعينك في يومك.')) as never)).toBe('<p class="x">ومعها ما يعينك في\u00a0يومك.</p>')
    expect(tied(h('p', null, h('b', null, 'أ ب')))).toMatchObject({ props: { children: { type: 'b' } } })
  })
})

/** The rules of a sheet: each selector alone, with what it declares. */
const rulesOf = (f: string) =>
  [...read(f).replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, sel, decl]) =>
    sel
      .replace(/\s+/g, ' ')
      .split(/,(?![^(]*\))/)
      .map((x) => ({ sel: x.trim(), decl })),
  )
/** What a selector has of a property at the end of a sheet, its own rules alone. */
const has = (f: string, sel: string, prop: string) =>
  rulesOf(f)
    .filter((r) => r.sel === sel)
    .map((r) => new RegExp(`(?:^|;)\\s*${prop}:\\s*([^;]+)`).exec(r.decl)?.[1].trim())
    .filter(Boolean)
    .at(-1)
const sheets = (dir: string): string[] => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? sheets(`${dir}/${e.name}`) : e.name.endsWith('.css') ? [`${dir}/${e.name}`] : []))

describe('ح. the type, the middles, the room', () => {
  it('a heading in the headings’ face is 28, 34 or 40; larger, the one number or name a page is for', () => {
    // the next prayer, the ward’s name, the days of the five whole
    const heroes = ['.ti-next .ti-next-n 50', '.wi-name 46', '.gi-count-n 46']
    const all = sheets('web/src/theme').flatMap((f) =>
      rulesOf(f)
        .filter(({ sel, decl }) => /font-family: (var\(--font-display\)|'Markazi Text')/.test(decl) && !/\[dir='ltr'\]/.test(sel))
        .map(({ sel, decl }) => ({ sel, size: 16 * Number(/font-size: (?:min\()?([\d.]+)rem/.exec(decl)?.[1] ?? 0) }))
        .filter(({ size }) => size > 25),
    )
    expect(all.length).toBeGreaterThan(25)
    expect([...new Set(all.filter((x) => ![28, 34, 40].includes(x.size)).map((x) => `${x.sel} ${x.size}`))].sort()).toEqual(heroes.sort())
  })
  it('a hadith in the frame is Amiri’s bold, 22 on a line of 42, on every page; a weak one’s words are regular and an ayah’s are its own', () => {
    for (const [f, sel] of [
      ['hadith/hadith-ink.css', '.hdi .hd-text'],
      ['hadith/qudsi-ink.css', '.qdi .qd-text'],
      ['hadith/forty-ink.css', '.fti .wd-hadith-text'],
      ['hadith/riyad-ink.css', '.ryi-matn'],
      ['hadith/riyad-ink.css', '.ryi .ry-text'],
      ['plan/quote-ink.css', '.wqi .wd-hadith-text'],
      ['newmuslim/newmuslim-ink.css', '.ni-hadith'],
      ['mosques/mosques-ink.css', '.mo-virtue-ar'],
      ['ward/ward-ink.css', '.wi-hadith-t'],
      ['calendar/calendar-ink.css', '.cl .cp-ev-quote'],
      ['calendar/calendar-ink.css', '.cl .dt-hadith-text'],
      ['ask/ask-ink.css', '.ik-page.aq .aq-reply .sacred.hd-ans-text'],
      ['lessons/lessons-ink.css', ".li #main .lsn .li-frame .ar[data-ref^='hadith:']:not(.pm-big)"],
      ['lessons/lessons-ink.css', ".li #main .lsn .li-frame .ar[data-ref^='evidence:']"],
      // the tasbih’s, Friday’s, the seasons’, the two Eids’, a name’s: the tools’ own hadith
      ['kit/kit.css', '.ik-hadith:not(.is-ayah) .tool-text p'],
    ])
      expect(['font-size', 'font-weight', 'line-height'].map((k) => has(`web/src/theme/${f}`, sel, k)), sel).toEqual(['1.375rem', '700', '1.9'])
    for (const [f, sel] of [
      ['hadith/hadith-ink.css', '.hdi .hd-frame.is-weak > .hd-text'],
      ['hadith/riyad-ink.css', '.ryi-weak > .ryi-matn'],
      ['hadith/riyad-ink.css', '.ryi .ry-text[data-weak]'],
      ['ask/ask-ink.css', '.ik-page.aq .aq-reply .hd-grade[data-weak] .sacred.hd-ans-text'],
    ])
      expect(has(`web/src/theme/${f}`, sel, 'font-weight'), sel).toBe('400')
    // a weak one is said so by its own source, and has no gold frame in the book either
    expect(read('web/src/v2/riyad/RiyadBook.tsx')).toContain("data-weak={h.weak ? '' : undefined}>\n        {h.text}")
    expect(read('web/src/theme/hadith/RiyadInk.tsx')).toContain('<InkFramed of=".ry-text:not([data-weak])">')
    expect(read('web/src/v2/answer/HadithBox.tsx')).toContain("data-testid=\"grade-card\" data-weak={isWeak(h) ? '' : undefined}>")
    // the names’ sheet quotes an ayah in the tools’ own box
    expect(read('web/src/theme/names/NamesInk.tsx')).toContain('className="ik-hadith is-ayah"')
  })
  it('what stands in a circle is in its middle by its ink: the medallion’s name, the plan’s ring and the downloads’, a chosen day with no mark', async () => {
    const [{ NAME_FRAMES }, { PLAN_FRAMES }, { DOWNLOADS_FRAMES }] = await Promise.all([import('../../web/src/theme/names/frames'), import('../../web/src/theme/plan/frames'), import('../../web/src/theme/reciters/frames')])
    expect([NAME_FRAMES['.nc-disc'], PLAN_FRAMES['.pli-ring'], DOWNLOADS_FRAMES['.dli-ring']]).toEqual(['y', 'y', 'y'])
    expect(read('web/src/theme/names/NameInk.tsx')).toContain('frames={NAME_FRAMES}')
    const cal = 'web/src/theme/calendar/calendar-ink.css'
    for (const day of ['is-today', 'is-chosen'])
      for (const n of ['b', '.cl-g']) {
        expect(has(cal, `.cl-day.is-bare.${day} > ${n}`, 'top')).toBe('1.5px')
        expect(has(cal, `[dir='ltr'] .cl-day.is-bare.${day} > ${n}`, 'top')).toBe('2.25px')
      }
    expect(read('web/src/theme/calendar/CalendarInk.tsx')).toContain("!kind && !single && 'is-bare'")
  })
  it('where the canvas gives whole pixels «حبر» reads the words at ten times the size; where it gives a pixel’s parts, and in «مزخرف», once', async () => {
    const { finer } = await import('../../web/src/v2/ink-centre')
    const font = "normal 600 14px 'IBM Plex Sans', system-ui"
    const asked: string[] = []
    const g = {
      font,
      // «33» in Plex: 9.8 over its line and a fifth of a pixel under it
      measureText() {
        asked.push(this.font)
        return { actualBoundingBoxAscent: 98, actualBoundingBoxDescent: 2, actualBoundingBoxLeft: -6, actualBoundingBoxRight: 163 }
      },
    }
    const m = (up: number, down: number) => ({ actualBoundingBoxAscent: up, actualBoundingBoxDescent: down }) as TextMetrics
    const read = (x: TextMetrics) => {
      const k = { ascent: 10, descent: 1, left: 0, right: 17 }
      finer(k, g as never, '33', font, '14px', x)
      return k
    }
    const once = { ascent: 10, descent: 1, left: 0, right: 17 }
    expect(read(m(10, 1))).toEqual({ ascent: 9.8, descent: 0.2, left: -0.6, right: 16.3 })
    expect([asked, g.font]).toEqual([["normal 600 140px 'IBM Plex Sans', system-ui"], font])
    expect(read(m(9.8, 0.17))).toEqual(once)
    root.dataset.style = 'ornate'
    expect(read(m(10, 1))).toEqual(once)
    root.dataset.style = 'ink'
    // the home and the welcome are measured alike in both styles
    const other = root.hasAttribute
    root.hasAttribute = ((name: string) => name === 'data-ink-home') as typeof other
    expect(read(m(10, 1))).toEqual(once)
    root.hasAttribute = other
    expect(read(m(10, 1))).not.toEqual(once)
    expect(asked).toHaveLength(2)
    expect(fs.readFileSync(path.join(ROOT, 'web/src/v2/ink-centre.ts'), 'utf8')).toContain("if (!el.closest('.mh-page')) finer(")
  })
  it('a name and what is under it stand apart; the disc’s lines open where a mosque’s name is; the stars’ line is an edge by day', () => {
    for (const [f, sel] of [
      // (the mosques’ and the downloads’ own, every row’s since the fourth round)
      ['kit/kit.css', '.ik-row-t + .ik-row-s'],
      ['goals/goals-ink.css', '.gi-goal-t .ik-row-s'],
      ['reader/saved-ink.css', '.svi-first + .ik-row-s'],
    ])
      expect(has(`web/src/theme/${f}`, sel, 'margin-top'), sel).toBe('4px')
    expect(has('web/src/theme/reader/saved-ink.css', '.svi-first', 'margin-top')).toBe('8px')
    const disc = read('web/src/theme/mosques/MosquesInk.tsx')
    expect(disc).toContain('<g mask={names ? `url(#${open})` : undefined}>')
    expect(has('web/src/theme/kit/kit.css', ".ik-page:not([data-light='night']) .ik-star:not(.is-now) > .ilm-star-art", 'stroke')).toBe('var(--edge)')
  })
})

describe('ط. the small frame, the divider, the wide button, the words', () => {
  it('a frame says by itself whether its words take two lines: the kit’s two, the adhkar’s own; no page guesses by the letters', async () => {
    const { isShort, linesIn } = await import('../../web/src/theme/kit/lines')
    // the letters' boxes as an engine gives them: [top, bottom] of each piece of text, in lines 42 apart
    const el = (pieces: [number, number][][]) => {
      const nodes = pieces.map((rects) => ({ textContent: 'نص', rects }))
      return { nodes } as unknown as Element
    }
    vi.stubGlobal('NodeFilter', { SHOW_TEXT: 4 })
    Object.assign(globalThis.document, {
      createTreeWalker: (e: { nodes: unknown[] }) => {
        let i = 0
        return { nextNode: () => e.nodes[i++] ?? null }
      },
      createRange: () => {
        let at: { rects: [number, number][] }
        return { selectNodeContents: (n: typeof at) => (at = n), getClientRects: () => at.rects.map(([top, bottom]) => ({ top, bottom, width: 90, height: bottom - top })) }
      },
    })
    const line = (k: number): [number, number] => [k * 42, k * 42 + 38]
    expect(linesIn(el([[line(0)]]))).toBe(1)
    expect(linesIn(el([[line(0), line(1)]]))).toBe(2)
    // an ayah and its number in another face, half a point lower, and a word apart in the same line: still its lines
    expect(linesIn(el([[line(0), line(1)], [[51, 74]], [line(1)]]))).toBe(2)
    expect(linesIn(el([[line(0), line(1), line(2)]]))).toBe(3)
    const asked: boolean[] = []
    expect(isShort(el([[line(0), line(1)]]), (small) => asked.push(small))).toBe(true)
    // measured in the small frame's room, and given back
    expect(asked).toEqual([true, false])
    expect(isShort(el([[line(0), line(1), line(2)]]), () => undefined)).toBe(false)
    expect(isShort(el([]), () => undefined), 'no words yet').toBe(false)

    const pages = sheets('web/src/theme').map((f) => path.dirname(f))
    const tsx = [...new Set(pages)].flatMap((d) => fs.readdirSync(path.join(ROOT, d)).filter((f) => f.endsWith('.tsx')).map((f) => `${d}/${f}`))
    expect(tsx.length).toBeGreaterThan(40)
    for (const f of tsx) expect(read(f), f).not.toMatch(/<InkFrame small=\{[^}]*\.length/)
    for (const f of ['web/src/theme/salaf/SalafInk.tsx', 'web/src/theme/ward/WardInk.tsx', 'web/src/theme/newmuslim/NewMuslimInk.tsx', 'web/src/theme/adhkar/FocusInk.tsx']) expect(read(f), f).toContain('<InkFrame>')
    for (const f of ['adhkar/SituationInk.tsx', 'adhkar/FocusInk.tsx', 'ramadan/RamadanInk.tsx']) expect(read(`web/src/theme/${f}`), f).toMatch(/<BoxFrames of="/)
    expect(has('web/src/theme/adhkar/adhkar-ink.css', '.as .mq-card .mq-box[data-short]', 'min-height')).toBe('150px')
    expect(has('web/src/theme/kit/kit.css', '.ik-frame.is-small .ik-frame-in', 'min-height')).toBe('150px')
  })
  it('the small frame’s rules on two pixels a point are the corner’s own rows, each a mean of those round it; in a lesson’s frame too', () => {
    const css = read('web/src/theme/kit/frame-2x.css')
    expect(css).toContain('@media (-webkit-max-device-pixel-ratio: 2.49), (max-resolution: 2.49dppx) {')
    // as many rows as the picture's own stops, and no row as bright as its brightest, which lit up by night
    const own = /--h: ([^;]+);/.exec(read('web/src/v2/ornament/ornament.css'))![1]
    const hex = Math.max(...[...own.matchAll(/#(..)(..)(..) /g)].map((m) => [1, 2, 3].reduce((n, i) => n + parseInt(m[i], 16), 0)))
    for (const side of ['h', 'v']) {
      const stops = [...new RegExp(`--${side}: ([^;]+);`).exec(css)![1].matchAll(/rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\) calc\(([\d.]+) \* var\(--u\)\)/g)].map((m) => m.slice(1).map((x) => Number(x ?? 1)))
      expect(stops.length, side).toBeGreaterThan(15)
      expect(stops.map((x) => x[4]), side).toEqual(stops.map((x) => x[4]).sort((x, y) => x - y))
      for (const [r, g, b, a] of stops) expect((r + g + b) * a, side).toBeLessThan(hex * 0.9)
    }
    expect(css).not.toMatch(/gradient|url\(/)
    for (const f of ['web/src/theme/kit/art.tsx', 'web/src/theme/adhkar/BoxFrames.tsx']) expect(read(f), f).toMatch(/import '(\.|\.\.\/kit)\/frame-2x\.css'/)
    expect(read('web/src/theme/lessons/frame-shadow.css')).toContain("@import '../kit/frame-2x.css';")
  })
  it('the divider in «حبر» is its own cut, five petals to a flower, in the size and the place it had; the ornate look keeps the picture', () => {
    const art = read('web/src/theme/kit/art.tsx')
    expect(art).toContain("import dividerArt from './art/divider-five.webp'")
    expect(art).toContain('src={dividerArt} width={228} height={49}')
    expect(art).not.toMatch(/\bDivider\b[^A-Za-z]*(,|\})[^\n]*from '\.\.\/\.\.\/v2\/ornament'/)
    expect(read('web/src/v2/ornament/Divider.tsx')).toContain("import art from './art/divider.webp'")
    const webp = fs.readFileSync(path.join(ROOT, 'web/src/theme/kit/art/divider-five.webp'))
    expect([webp.toString('latin1', 0, 4), webp.toString('latin1', 8, 12)]).toEqual(['RIFF', 'WEBP'])
    expect([webp.readUIntLE(24, 3) + 1, webp.readUIntLE(27, 3) + 1], '690 × 148: 3 pixels a point').toEqual([690, 148])
    for (const f of ['docs/COMPONENTS.csv', 'docs/AI_USE.md']) expect(read(f), f).toContain('divider-five.webp')
    // offline with the art kit's (vite.config.ts)
    expect(read('web/vite.config.ts')).toContain("'assets/divider-*.webp'")
  })
  it('the headpiece too: at each side its one white flower of six petals is its own of five; and the kit draws neither picture of the ornate look’s', () => {
    const art = read('web/src/theme/kit/art.tsx')
    expect(art).toContain("import headArt from './art/headpiece-five.webp'")
    expect(art).toContain('src={headArt} width={430} height={205}')
    // the ring and the frame's corner have flowers of five alone (counted at eight times their size), so they are the ornament's own
    expect(art).toContain("import { Ring, Star, TextFrame } from '../../v2/ornament'")
    for (const f of sheets('web/src/theme').map((x) => path.dirname(x)).filter((d, i, all) => all.indexOf(d) === i))
      for (const x of fs.readdirSync(path.join(ROOT, f)).filter((n) => /\.(tsx?|css)$/.test(n))) expect(read(`${f}/${x}`).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''), `${f}/${x}`).not.toMatch(/<(?:Headpiece|Divider)\b|ornament\/art\/(?:headpiece|divider)\.webp/)
    expect(read('web/src/v2/ornament/Headpiece.tsx')).toContain("import art from './art/headpiece.webp'")
    const rows = read('docs/COMPONENTS.csv').split('\n')
    for (const [name, w, h] of [['headpiece-five', 1290, 616], ['divider-five', 690, 148], ['rosette', 124, 124]] as const) {
      const webp = fs.readFileSync(path.join(ROOT, `web/src/theme/kit/art/${name}.webp`))
      expect([webp.toString('latin1', 8, 12), webp.readUIntLE(24, 3) + 1, webp.readUIntLE(27, 3) + 1], name).toEqual(['WEBP', w, h])
      // the file its row speaks of, made by the script
      const row = rows.find((r) => r.includes(`web/src/theme/kit/art/${name}.webp`))!
      expect(row, name).toContain(`sha1 ${createHash('sha1').update(webp).digest('hex').slice(0, 8)}…`)
      expect(row, name).toContain('scripts/art/divider-cuts.py')
      expect(read('docs/AI_USE.md'), name).toContain(`web/src/theme/kit/art/${name}.webp`)
    }
  })
  it('a filled button is as wide as its column; in the lesson’s foot, beside the step’s number, as its words', () => {
    const kit = 'web/src/theme/kit/kit.css'
    expect([has(kit, '.ik-btn:not(.is-line)', 'width'), has(kit, '.ik-btn:not(.is-line)', 'box-sizing')]).toEqual(['100%', 'border-box'])
    expect(has('web/src/theme/lessons/lessons-ink.css', '.li-foot .ik-btn.li-next', 'width')).toBe('auto')
    // Friday's and the reminders': the page's own button, no kit's
    expect(has('web/src/theme/occasions/occasions-ink.css', '.oi .reminder-go .tool-btn', 'width')).toBe('100%')
  })
  it('the words as the council wrote them, in Arabic alone', async () => {
    const [{ VERIFY }, { DISPLAY }, { REMINDER_TEXT }, { STEPS, wayTo }] = await Promise.all([import('../../web/src/verify/strings'), import('../../web/src/v2/reading/display-strings'), import('../../web/src/native/reminder-strings'), import('../../web/src/starter/progress')])
    const { fmt } = await import('../../web/src/quran/format')
    expect(fmt(VERIFY.ar.tally, { pass: '٩', fail: '١', manual: '٢', n: '١٢' })).toBe('نجحت ٩، ورسبت ١، و٢ يحكم فيها الفريق، من ١٢')
    // (the choice's own name, «آية آية»: the fourth round's item 19)
    expect(DISPLAY.ar.fontHint).toBe('يغيّر خط «آية آية» وورقة الآية. أما «صفحة» فبخط مصحفها.')
    expect([REMINDER_TEXT.ar.openCalendar, REMINDER_TEXT.en.openCalendar]).toEqual(['افتح التقويم', 'Calendar'])
    expect(STEPS.map((s) => wayTo(s, 'ar'))).toEqual(STEPS.map((s) => (s.id === 'allah' ? 'من هو الله؟' : s.title.ar)))
    expect(STEPS.map((s) => wayTo(s, 'en'))).toEqual(STEPS.map((s) => s.title.en))
    expect(read('web/src/starter/StarterStep.tsx').match(/title: wayTo\((prev|next), lang\)/g)).toEqual(['title: wayTo(prev, lang)', 'title: wayTo(next, lang)'])
  })
  it('of the forty, one takhrij is of several lines: «حبر» shows it with its hadith open, and its grade and numbers always', async () => {
    const { forty } = JSON.parse(read('web/src/v2/wird/forty.json')) as { forty: { n: number; attribution: string }[] }
    expect(forty.filter((h) => h.attribution.length > 80).map((h) => h.n)).toEqual([1])
    const src = read('web/src/v2/wird/Forty.tsx')
    expect(src).toContain("const lineOf = (takhrij: string) => (takhrij.length > 80 ? 'dt-muted is-long' : 'dt-muted')")
    expect(src).toContain('{sahih && <span className="dt-muted">{sahih}</span>}')
    expect(has('web/src/theme/hadith/forty-ink.css', ".fti .wd-forty-head[aria-expanded='false'] .is-long", 'display')).toBe('none')
  })
})
