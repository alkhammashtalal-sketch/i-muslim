// The council's third round over «حبر» (the coordinator's order of 25 December 2026, INK-FIXES-3.md), in the way of ink-b6b-1224.test.ts:
//   د the qibla's own face (theme/qibla/DialInk.tsx), the approved board's: what turns and what stays upright, eight-pointed stars and
//     flowers of five petals, the app's own drawing of the Kaaba, the mark that covers nothing, the small raised «°»; the bearing, the
//     turn, the arc and the facing as the page gives them;
//   و no word of the downloads that may be read of the Revelation, «تابع» written; the names soon, their order and their book at the
//     end; the reciters' photos on paper by night.
// The look itself is web/e2e/ink-screens-1224.spec.ts (37: the words by their ink).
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
  it('«°» is no «٥»: two fifths of the number, raised, in the dark gold, in the heart and in the line under the dial', () => {
    expect(dial({ bearing: 243.8 })).toMatch(/٢٤٤<tspan font-size="8\.80" dy="-7\.92" fill="#7e6230">°<\/tspan>/)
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
