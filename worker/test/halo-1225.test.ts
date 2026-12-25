import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextOf, phaseOf, skyOf, THEMES, type SkyKey, type Times } from '../../web/src/v2/home/mihrab/sunpath'

// The halo of the prayers' names on the home's path (the council's second round, item 4: white letters over the pale horizon of dawn
// and dusk). WebKit, the iPhone's engine, draws the shadow of a word in an SVG by the phone's own pixels and only the last of its
// shades: «العشاء» over the dusk stood at 1.5 to 1 on the iPhone (its pictures of 25 December 2026) and at 11 in Chrome. There the same
// shades are a filter's, on a copy of the word under it. In the other engines nothing changed. The contrast itself is measured
// in both engines by web/e2e/halo-1225.spec.ts.
const WEB = path.resolve(import.meta.dirname, '../../web')
const rq = createRequire(path.join(WEB, 'package.json'))
const { createElement: h } = rq('react') as typeof import('react')
const { renderToStaticMarkup } = rq('react-dom/server') as typeof import('react-dom/server')

const at = (hm: string) => new Date(`2027-03-08T${hm}:00+03:00`)
const T: Times = { fajr: at('04:52'), sunrise: at('06:08'), dhuhr: at('12:04'), asr: at('15:27'), maghrib: at('17:59'), isha: at('19:59') }
const NAMES = { fajr: 'الفجر', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' }
const TIMES = { fajr: '٤:٥٢', dhuhr: '١٢:٠٤', asr: '٣:٢٧', maghrib: '٥:٥٩', isha: '٧:٥٩' }
const HOURS: [SkyKey, string][] = [['fajr', '05:30'], ['noon', '10:00'], ['maghrib', '17:20'], ['dusk', '19:30'], ['night', '21:00']]

/** The hero as `engine` draws it: the module asks once what engine it is in. */
async function hero(engine: 'webkit' | 'other', hm: string) {
  vi.resetModules()
  vi.stubGlobal('CSS', { supports: (p: string, v: string) => engine === 'webkit' && p === 'font' && v === '-apple-system-body' })
  const { Hero } = await import('../../web/src/v2/home/mihrab/Hero')
  const now = at(hm)
  return renderToStaticMarkup(h(Hero, { data: { sky: skyOf(T, now), day: phaseOf(T, now) === 'day', times: T, now, next: nextOf(T, now), names: NAMES, at: TIMES }, header: null, date: null, still: true }))
}
const words = (html: string) => [...html.matchAll(/<text ([^>]*)>(.*?)<\/text>/g)].map((m) => ({ a: Object.fromEntries([...m[1].matchAll(/([\w-]+)="([^"]*)"/g)].map((x) => [x[1], x[2]])), says: m[2] }))
const shadow = (radii: number[], c: string) => radii.map((r) => `0 0 ${r}px ${c}`).join(', ')
const HALO: Record<SkyKey, [number[], string]> = {
  fajr: [[2, 2, 4, 4, 4, 4, 8], 'rgba(10,20,50,.95)'],
  dusk: [[2, 2, 4, 4, 4, 4, 8], 'rgba(20,15,45,.95)'],
  noon: [[1.6, 1.6, 5], THEMES.noon.halo],
  maghrib: [[1.6, 1.6, 5], THEMES.maghrib.halo],
  night: [[1.6, 1.6, 5], THEMES.night.halo],
}

describe('the halo of the prayers’ names on the path', () => {
  afterEach(() => vi.unstubAllGlobals())
  for (const [sky, hm] of HOURS) {
    const [radii, color] = HALO[sky]
    it(`${sky}: a text-shadow, and one word a name, where the engine draws it as written`, async () => {
      const html = await hero('other', hm)
      const w = words(html)
      expect(html).toContain(`data-sky="${sky}"`)
      expect(w.map((x) => x.a['data-label'])).toEqual(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'])
      for (const x of w) expect(x.a.style, x.says).toBe(`text-shadow:${shadow(radii, color)}`)
      expect(html).not.toMatch(/<filter[^>]*hl"|data-halo/)
    })
    it(`${sky}: in WebKit the same shades by a filter, on a copy of each word right under it`, async () => {
      const html = await hero('webkit', hm)
      const w = words(html)
      expect(w.map((x) => x.a['data-halo'] ?? x.a['data-label'])).toEqual(['fajr', 'fajr', 'dhuhr', 'dhuhr', 'asr', 'asr', 'maghrib', 'maghrib', 'isha', 'isha'])
      const f = html.match(/<filter id="([^"]+)"([^>]*)>(.*?)<\/filter>/)!
      for (let i = 0; i < w.length; i += 2) {
        const [under, word] = [w[i], w[i + 1]]
        expect(under.a['data-halo']).toBe(word.a['data-label'])
        expect(under.says).toBe(word.says)
        for (const k of ['x', 'y', 'text-anchor', 'font-family', 'font-weight', 'font-size']) expect(under.a[k], `${word.says} ${k}`).toBe(word.a[k])
        expect(under.a.filter).toBe(`url(#${f[1]})`)
        expect(word.a.style).toBeUndefined()
        expect(word.a.filter).toBeUndefined()
        expect(word.a.fill).toMatch(/^#/)
      }
      // the blur of a CSS shadow of r is a Gaussian of r / 2; each shade in the halo's colour and as strong, as many times as it is asked for
      expect(f[2]).toContain('color-interpolation-filters="sRGB"')
      expect([...f[3].matchAll(/stdDeviation="([^"]+)"/g)].map((m) => Number(m[1]))).toEqual([...new Set(radii)].map((r) => r / 2))
      const [r, g, b, a] = color.match(/[\d.]+/g)!.map(Number)
      const shades = [...f[3].matchAll(/<feColorMatrix values="([^"]+)" result="([^"]+)"/g)]
      expect(new Set(shades.map((m) => m[1]))).toEqual(new Set([`0 0 0 0 ${r / 255} 0 0 0 0 ${g / 255} 0 0 0 0 ${b / 255} 0 0 0 ${a} 0`]))
      expect([...f[3].matchAll(/<feMergeNode in="([^"]+)"/g)].map((m) => m[1])).toEqual(radii.map((x) => shades[[...new Set(radii)].indexOf(x)][2]))
    })
  }
  it('no other word in a drawing of the app takes a CSS shadow: the iPhone would not show it', () => {
    const files = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(d, e.name)) : [path.join(d, e.name)]))
    const src = files(path.join(WEB, 'src'))
    const inWords = src.filter((f) => f.endsWith('.tsx') && /<text\b[^>]*text-?[sS]hadow/.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(WEB, f))
    expect(inWords).toEqual(['src/v2/home/mihrab/Hero.tsx'])
    const inSheets = src
      .filter((f) => f.endsWith('.css'))
      .flatMap((f) => [...fs.readFileSync(f, 'utf8').matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => /text-shadow\s*:\s*(?!none)/.test(m[2]) && /(?:^|[\s>+~,])text(?:[\s.:[,]|$)/m.test(m[1].replace(/\/\*[\s\S]*?\*\//g, ''))).map((m) => `${path.relative(WEB, f)}: ${m[1].trim()}`))
    expect(inSheets).toEqual([])
  })
})
