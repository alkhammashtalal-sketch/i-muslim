import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { arcGradient } from '../../web/src/v2/home/glass/arc'
import { sky1Gradient } from '../../web/src/v2/home/glass/Sky1'
import { groundOf, spanAt, spansOf } from '../../web/src/v2/home/mihrab/under-clock'
import { groundAt } from '../../web/src/v2/home/sky/clock-ground'

// The phone's clock, signal and battery (25 December 2026: black on the lapis of «يومك», by day and at night). One owner
// tells the phone, web/src/native/status-bar.ts; what is at the screen's top says what it is. The rules here; that it
// reads, on the pixels of every look and page: web/e2e/clock-1225.spec.ts.
const ROOT = path.resolve(__dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const files = (dir: string, re: RegExp): string[] =>
  fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${dir}/${e.name}`, re) : re.test(e.name) ? [`${dir}/${e.name}`] : []))

const phone = vi.hoisted(() => ({ os: 'ios' as 'ios' | 'android' | 'web', said: [] as string[], bars: [] as unknown[] }))
vi.mock('../../web/src/native/platform', () => ({ platform: () => phone.os, isNative: () => phone.os !== 'web', isAndroid: () => phone.os === 'android' }))
vi.mock('../../web/node_modules/@capacitor/status-bar/dist/plugin.cjs.js', () => ({ Style: { Dark: 'DARK', Light: 'LIGHT' }, Animation: { None: 'NONE' }, StatusBar: { setStyle: async (o: { style: string }) => void phone.said.push(o.style) } }))
vi.mock('../../web/src/native/android/bars', () => ({ androidBars: async (o: unknown) => void phone.bars.push(o) }))

/** The module new each time: it keeps who speaks. */
let clockOver: typeof import('../../web/src/native/status-bar').clockOver
let OVER: typeof import('../../web/src/native/status-bar').OVER
/** Until the phone has been told nothing new for a while (a fixed wait passed or fell with what else the machine was doing). */
const settled = async () => {
  const n = () => phone.said.length + phone.bars.length
  for (let still = 0, was = -1; still < 4; still = n() === was ? still + 1 : 0) {
    was = n()
    await new Promise((r) => setTimeout(r, 5))
  }
}
beforeEach(async () => {
  phone.os = 'ios'
  phone.said.length = phone.bars.length = 0
  vi.resetModules()
  ;({ clockOver, OVER } = await import('../../web/src/native/status-bar'))
  // (asked for at the first word: read here first, so that a word reaches it in the same turn)
  await Promise.all([import('../../web/node_modules/@capacitor/status-bar/dist/plugin.cjs.js'), import('../../web/src/native/android/bars')])
})
afterEach(() => void vi.restoreAllMocks())

describe('one owner for the clock', () => {
  it('white over the night, black over the paper, and the paper once nothing speaks', async () => {
    const home = clockOver('night')
    await settled()
    home.to('paper')
    await settled()
    home.to('night')
    await settled()
    home.drop()
    await settled()
    expect(phone.said).toEqual(['DARK', 'LIGHT', 'DARK', 'LIGHT'])
  })
  it('the welcome over a layer, a layer over a page, a page over the style: whoever goes, the one under it holds', async () => {
    const style = clockOver('night', OVER.style)
    const page = clockOver('paper')
    const layer = clockOver('night', OVER.layer)
    const welcome = clockOver('paper', OVER.welcome)
    await settled()
    // what is under it changes and the phone hears nothing
    page.to('night')
    page.to('paper')
    layer.to('night')
    await settled()
    expect(phone.said).toEqual(['LIGHT'])
    welcome.drop()
    await settled()
    layer.drop()
    await settled()
    page.drop()
    await settled()
    style.drop()
    await settled()
    expect(phone.said).toEqual(['LIGHT', 'DARK', 'LIGHT', 'DARK', 'LIGHT'])
  })
  it('of two of one rank the later one, and dropped twice it takes nobody else’s away', async () => {
    const a = clockOver('night', OVER.layer)
    const b = clockOver('paper', OVER.layer)
    await settled()
    b.drop()
    b.drop()
    await settled()
    expect(phone.said).toEqual(['LIGHT', 'DARK'])
    a.drop()
    await settled()
    expect(phone.said.at(-1)).toBe('LIGHT')
  })
  it('a page that goes and the next that comes are one change: the phone is told only what holds in the end', async () => {
    const lapis = clockOver('night')
    await settled()
    lapis.drop()
    const next = clockOver('night')
    await settled()
    expect(phone.said).toEqual(['DARK'])
    next.to('paper')
    next.to('night')
    await settled()
    expect(phone.said).toEqual(['DARK'])
  })
  it('Android: the bars besides, the foot as the top unless it says otherwise, with the ground’s own colour; nothing in the browser', async () => {
    phone.os = 'android'
    const home = clockOver('night', OVER.page, { foot: 'paper', top: '#16295a' })
    await settled()
    home.to('paper', { foot: 'paper', top: '#f1e6cc' })
    await settled()
    home.drop()
    clockOver('night', OVER.layer)
    await settled()
    expect(phone.said).toEqual(['DARK', 'LIGHT', 'DARK'])
    expect(phone.bars).toEqual([
      { ground: 'night', foot: 'paper', top: '#16295a', bottom: undefined },
      { ground: 'paper', foot: 'paper', top: '#f1e6cc', bottom: undefined },
      { ground: 'night', foot: 'night', top: undefined, bottom: undefined },
    ])
    phone.os = 'web'
    clockOver('paper', OVER.welcome)
    await settled()
    expect(phone.said).toHaveLength(3)
  })
  it('Android: a page that names no colour stands on the style’s where they are alike, and on none of it where they are not', async () => {
    phone.os = 'android'
    // «حبر» by day under every page (theme/ink-runtime.ts), then a layer of paper, one of the night, and its own night
    const ink = clockOver('paper', OVER.style, { top: '#F4EFE5', bottom: '#F4EFE5' })
    await settled()
    const paper = clockOver('paper', OVER.layer)
    await settled()
    paper.drop()
    const dark = clockOver('night', OVER.layer, { foot: 'paper' })
    await settled()
    dark.drop()
    ink.to('night', { top: '#0D1828', bottom: '#0D1828' })
    await settled()
    ink.drop()
    await settled()
    expect(phone.bars).toEqual([
      { ground: 'paper', foot: 'paper', top: '#F4EFE5', bottom: '#F4EFE5' },
      { ground: 'night', foot: 'paper', top: undefined, bottom: '#F4EFE5' },
      { ground: 'night', foot: 'night', top: '#0D1828', bottom: '#0D1828' },
      { ground: 'paper', foot: 'paper', top: undefined, bottom: undefined },
    ])
  })
  it('nobody else tells the phone: no other file sets the style or Android’s bars', () => {
    const setters = files('web/src', /\.tsx?$/).filter((f) => /StatusBar\.setStyle|androidBars\(/.test(read(f)))
    expect(setters.sort()).toEqual(['web/src/native/android/bars.ts', 'web/src/native/status-bar.ts'])
  })
  it('the iPhone: Capacitor’s own «default» at every return of the view is not followed (AppViewController.swift)', () => {
    const vc = read('web/ios/App/App/AppViewController.swift')
    expect(vc).toMatch(/override func setStatusBarStyle\(_ statusBarStyle: UIStatusBarStyle\) \{\n\s+if statusBarStyle == \.default \{ return \}\n\s+super\.setStatusBarStyle\(statusBarStyle\)\n\s+\}/)
  })
})

/** Every layer that covers the whole screen, by the rule that lays it, and the file that says what is at its top. */
const LAYERS: Record<string, string> = {
  '.mr': 'web/src/quran/mushaf/MushafReader.tsx',
  '.cv': 'web/src/v2/cards/CardViewer.tsx',
  '.fx': 'web/src/v2/daily/adhkar/focus/AdhkarFocus.tsx',
  '.bd-root': 'web/src/v2/home/builder/Builder.tsx',
  '.sky-viewer': 'web/src/v2/home/sky/SkyViewer.tsx',
  '.sv3': 'web/src/v2/home/sky/viewer/SkyWhole.tsx',
  '.jr': 'web/src/v2/journey/Journey.tsx',
  'dialog.sp-dialog.sp-ornate': 'web/src/v2/polish/settings/SettingsPremium.tsx',
  '.tb-focus': 'web/src/v2/polish/tasbih/TasbihPremium.tsx',
  '.up-page': 'web/src/v2/update/UpdatePrompt.tsx',
  '.wl': 'web/src/v2/welcome/Welcome.tsx',
  '.voicemode': 'web/src/voice/VoiceMode.tsx',
}
/** «حبر»'s: the style itself says its day or its night (theme/ink-runtime.ts), over the page under them with coverHome. */
const INK_LAYERS: Record<string, string | null> = {
  '.ik-page.ji': 'web/src/theme/journey/JourneyInk.tsx',
  'dialog.sp-inked': 'web/src/theme/settings/skin.tsx',
  // over a page of the style, whose word it keeps
  '.sb-focus': null,
}
/** What lies over the whole screen and is no page: a veil over the page, the light behind it, the home's band. */
const VEILS = ['.v2-tip-backdrop', '.bd-scrim', ":root[data-style='ink']:not([data-ink-home]) body > .ink-light", ':root .column > .mh-ground.mh-ground[data-decor]']

describe('every layer over the whole screen speaks', () => {
  it('no rule lays another one over the screen that is not named here', () => {
    const found: string[] = []
    for (const f of files('web/src', /\.css$/))
      for (const m of read(f).replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g))
        if (/position:\s*fixed/.test(m[2]) && (/inset:\s*0\s*(;|$)/.test(m[2].trim()) || /inset:\s*0 0 auto/.test(m[2]) || (/top:\s*0\b/.test(m[2]) && /bottom:\s*0\b/.test(m[2])) || /height:\s*100/.test(m[2]))) found.push(m[1].trim().replace(/\s+/g, ' '))
    expect(found.sort()).toEqual([...Object.keys(LAYERS), ...Object.keys(INK_LAYERS), ...VEILS].sort())
  })
  it.each(Object.entries(LAYERS))('%s says what is at its top', (rule, file) => {
    const src = read(file)
    const rank = rule === '.wl' ? 'welcome' : 'layer'
    expect(src).toMatch(new RegExp(`useClockOver\\([^\\n]*OVER\\.${rank}\\b|<ClockOver [^\\n]*rank=\\{OVER\\.${rank}\\}`))
  })
  it.each(Object.entries(INK_LAYERS).filter((x): x is [string, string] => !!x[1]))('%s: «حبر»’s own word, over the page’s', (_, file) => {
    expect(read(file)).toContain('coverHome(true)')
    expect(read('web/src/theme/ink-runtime.ts')).toContain('const rank = covered ? OVER.layer : OVER.style')
  })
  it('the painted qibla, its lapis going up with the page: inside its own drawing, so «حبر»’s keeps its own word', () => {
    const src = read('web/src/v2/polish/qibla/QiblaPremium.tsx')
    expect(src).toMatch(/<ClockOverTop top=\{top\} page=\{light === 'night' \? 'night' : 'paper'\} \/>\n\s+<div className="qp-top" ref=\{top\}>/)
    expect(src).not.toContain('useClockOver')
  })
  it('the painted head, lapis by day too, speaks wherever it is drawn', () => {
    expect(read('web/src/v2/polish/header/PaintedHeader.tsx')).toContain("useClockOver('night', OVER.page, light === 'night' ? 'night' : 'paper')")
  })
})

/** A gradient as the browser computes it: every colour rgb(), «180deg» left out by WebKit and kept by Chrome. */
const computed = (g: string, deg = '') => `linear-gradient(${deg}${g.replace(/#([0-9a-f]{6})/gi, (_, h: string) => `rgb(${[0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).join(', ')})`).replace(/\) 0(?=,)/g, ') 0px')})`
const page = (image: string, color = 'rgba(0, 0, 0, 0)', height = 3400) => ({ top: 0, height, color, image })
const LAPIS = { top: 0, height: 640, color: 'rgb(22, 41, 90)', image: 'url("/art/lapis3x.webp")' }
const PAPER = page('url("/art/paper3x.webp")', 'rgb(241, 230, 204)')
const over = (g: Parameters<typeof spansOf>[0], y: number) => spanAt(spansOf(g, 3400), y)?.ground

describe('«يومك»: read from the page’s own grounds', () => {
  it('the default look: the lapis at the top, the paper once the hero has passed, and back', () => {
    const g = [LAPIS, PAPER]
    expect(spansOf(g, 3400)).toEqual([
      { top: 0, ground: 'night', colour: '#16295a' },
      { top: 640, ground: 'paper', colour: '#f1e6cc' },
    ])
    expect([-80, 0, 300, 639, 640, 2000].map((y) => over(g, y))).toEqual(['night', 'night', 'night', 'night', 'paper', 'paper'])
  })
  it('the skies: white at the top at every hour; dark once the sky below it is light, day and night, in both engines’ words', () => {
    for (const deg of ['', '180deg, '])
      for (const sky of ['fajr', 'noon', 'maghrib', 'dusk', 'night'] as const)
        for (const g of [sky1Gradient(sky), arcGradient(2, sky), arcGradient(3, sky)]) {
          const spans = spansOf([page(computed(g, deg))], 3400)
          expect(spans[0], `${sky} ${g.slice(0, 40)}`).toMatchObject({ top: 0, ground: 'night' })
          expect(spans.at(-1)!.ground, `${sky} at the foot`).toBe('paper')
          expect(spans).toHaveLength(2)
        }
  })
  it('a ground that is more see-through than not is not one; none at all says nothing', () => {
    expect(spansOf([page('none', 'rgba(22, 41, 90, 0.3)'), PAPER], 3400)[0].ground).toBe('paper')
    expect(spansOf([page('none')], 3400)).toEqual([])
    expect(spanAt([], 0)).toBeUndefined()
  })
  it('the two inks part where white and black read alike', () => {
    expect(groundOf([117, 117, 117])).toBe('night')
    expect(groundOf([118, 118, 118])).toBe('paper')
  })
  it('the home says it as it opens, as it moves, as it is resized, and again when its grounds change', () => {
    const src = read('web/src/v2/home/mihrab/status-ground.ts')
    expect(src).toMatch(/const move = \(\) => \{\n\s+const y = sc\.scrollTop\n\s+say\(y\)/)
    expect(src).toMatch(/const resized = \(\) => \{[\s\S]*?read\(\)\n\s+move\(\)/)
    expect(src).toContain('clock?.drop()')
    expect(read('web/src/v2/home/mihrab/MihrabHome.tsx')).toContain('{home && !preview && <StatusGround of={`${S.base} ${S.hero} ${sky}`} />}')
  })
})

describe('a sky that is drawn: read from the drawing', () => {
  const same = (l: number) => [l, l] as const
  it('each 8 px by its own light, and the first and the last past the drawing’s ends', () => {
    // a photographed dawn: light clouds at the top, the dark blue under them, the paper at the foot
    const dawn = [same(0.4), same(0.4), same(0.1), same(0.05), same(0.8)]
    expect([-60, 0, 15, 16, 31, 32, 900].map((y) => groundAt(dawn, y))).toEqual(['paper', 'paper', 'paper', 'night', 'night', 'paper', 'paper'])
  })
  it('two sides unlike each other: the letters whose worse side is the better', () => {
    const worst = (white: boolean, [a, b]: readonly [number, number]) => Math.min(...[a, b].map((l) => (white ? 1.05 / (l + 0.05) : (l + 0.05) / 0.05)))
    for (const sides of [[0.02, 0.3], [0.05, 0.5], [0.3, 0.12], [0.18, 0.18], [0.179, 0.18]] as const)
      expect(groundAt([sides], 0), `${sides}`).toBe(worst(true, sides) > worst(false, sides) ? 'night' : 'paper')
  })
  it('not drawn yet, or not to be read: nothing is said for it', () => {
    expect(groundAt([], 0)).toBeNull()
  })
  it('the home’s photographed sky reads it at each drawing and as the page moves; the whole sky at each drawing by day', () => {
    const full = read('web/src/v2/home/sky/full/SkyFull.tsx')
    expect(full).toMatch(/lights\.current = night \? \[\] : lightsOf\(/)
    expect(full).toContain('sayClock({ y: st, capped })')
    expect(read('web/src/v2/home/sky/viewer/SkyWhole.tsx')).toMatch(/if \(L\.isDay && !movingRef\.current\) setDayTop\(groundAt\(lightsOf\(/)
  })
})
