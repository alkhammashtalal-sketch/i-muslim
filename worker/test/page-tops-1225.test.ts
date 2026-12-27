// The review of the daily pages' melting edge (top-melt-1225) and of the premium pages at the largest text and by night
// (premium-night-1224): relay/w1/0072-review-queue/review-tops-1225.md. What each finding's repair must hold: what
// passes under the clock melts on every Android phone; what is brought to a page's top stands clear of what covers it; a
// size written on Android is drawn as it was reckoned; the ground and the fade of a premium page are the page's own; Chrome 74
// keeps the plain size written for it. The clock over a painted head: clock-1225.test.ts.
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { css74, parse, plainValue, splitTop } from '../../web/android-css74'
import { CLEAR, SOFT, softTop } from '../../web/src/v2/daily/soft-top'
import { fitHint, hintSize } from '../../web/src/v2/fit-hint'
import { fitBar } from '../../web/src/v2/nav/bar-fit'
import { BIG, bigHeight, SMALL } from '../../web/src/v2/polish/header/header-geometry'

const WEB = path.resolve(import.meta.dirname, '../../web')
const read = (f: string) => fs.readFileSync(path.join(WEB, 'src', f), 'utf8')
const sheet = (f: string) => read(f).replace(/\/\*[\s\S]*?\*\//g, '')

type Nodes = ReturnType<typeof parse>
const decls = (body: string) =>
  splitTop(body, ';')
    .filter((d) => d.trim())
    .map((d) => [d.slice(0, d.indexOf(':')).trim(), d.slice(d.indexOf(':') + 1).trim().replace(/\s+/g, ' ')] as const)
/** Every value `prop` is given by `selector` in a sheet, in order; `within`: in that at-rule alone (none: outside any). */
function values(css: string, selector: string, prop: string, within = ''): string[] {
  const out: string[] = []
  const walk = (nodes: Nodes, at: string) => {
    for (const n of nodes) {
      if (n.kind === 'group') walk(n.children, n.prelude.trim())
      else if (n.kind === 'rule' && at === within && splitTop(n.prelude, ',').some((s) => s.trim() === selector)) out.push(...decls(n.body).flatMap(([p, v]) => (p === prop ? [v] : [])))
    }
  }
  walk(parse(css), '')
  return out
}
const CALM = '@media (prefers-reduced-motion: reduce)'
const empty = sheet('v2/polish/empty/premium-empty.css')

afterEach(() => {
  vi.unstubAllGlobals()
  vi.doUnmock('../../web/src/native/platform')
  vi.resetModules()
})

/** A daily page's scroller under a status area `area` high as the web view tells it, moved by `to`; its own style. */
function page(melt: typeof softTop, area: number) {
  const style = new Map<string, string>()
  let move = () => {}
  const sc = { scrollTop: 0, closest: () => ({}), style: { setProperty: (k: string, v: string) => void style.set(k, v) }, addEventListener: (_: string, f: () => void) => void (move = f), removeEventListener: () => {} }
  vi.stubGlobal('getComputedStyle', () => ({ paddingTop: `${area}px` }))
  melt(sc as unknown as HTMLElement)
  return { style, to: (y: number) => ((sc.scrollTop = y), move()) }
}

describe('what passes under the clock on an Android phone with an older web view', () => {
  it('melts too: the page stands under the bar there and is told of no status area (Android 14, web view 113)', async () => {
    const at = async (android: boolean) => {
      vi.resetModules()
      vi.doMock('../../web/src/native/platform', () => ({ isAndroid: () => android }))
      return page((await import('../../web/src/v2/daily/soft-top')).softTop, 0)
    }
    const phone = await at(true)
    expect(phone.style.get('mask-image') ?? '').toBe('')
    phone.to(300)
    expect(phone.style.get('mask-image')).toBe(`linear-gradient(transparent, #000 ${SOFT}px)`)
    phone.to(0)
    expect(phone.style.get('mask-image')).toBe('')
    // a browser's tab: none
    const tab = await at(false)
    tab.to(300)
    expect(tab.style.get('mask-image') ?? '').toBe('')
    // the bar's colour is the one the page's sky begins with, so nothing is left of the edge
    const sky = sheet('styles/tokens.css').match(/--sky: linear-gradient\(180deg, (#\w{6}) 0%/)![1]
    expect(read('native/android/bars.ts').toLowerCase()).toContain(`sky_top = '${sky}'`)
  })
})

describe('what is brought to a page’s top stands clear of what covers it', () => {
  it('a daily page: 8 under the melt at its deepest, from the first drawing, whatever the scroll does', () => {
    const { style, to } = page(softTop, 59)
    expect(style.get('scroll-padding-top')).toBe('32px')
    expect(CLEAR).toBe(SOFT + 8)
    to(800)
    expect(style.get('mask-image')).toBe(`linear-gradient(transparent, #000 ${SOFT}px)`)
    expect(style.get('scroll-padding-top')).toBe('32px')
  })

  it('a premium page: 8 under the small header, under the big one with «تقليل الحركة», where it does not shrink', () => {
    const at = (h: number) => [`calc(env(safe-area-inset-top) + ${h}px)`]
    expect(values(empty, '.pe', 'scroll-padding-top')).toEqual(at(SMALL + 8))
    // (with «تقليل الحركة» by the header's own height, which it writes on the page: BIG on a phone, more on a tablet)
    const big = `var(--ph-big, calc(env(safe-area-inset-top) + ${BIG}px))`
    expect(read('v2/polish/header/PaintedHeader.tsx')).toContain("el.closest<HTMLElement>('.pe')?.style.setProperty('--ph-big', `${hb}px`)")
    expect(values(empty, '.pe', 'scroll-padding-top', CALM)).toEqual([`calc(${big} + 8px)`])
    // the page's alone: a second one on what is brought there would add to it (a new question; «عند الإفطار» by the alert)
    expect(values(sheet('v2/polish/ask/ask-premium.css'), '.ak-turn', 'scroll-margin-top')).toEqual([])
    expect(values(sheet('v2/polish/times/times-premium.css'), '.pe .rp-iftar', 'scroll-margin-top')).toEqual(['0'])
    const mq = sheet('v2/polish/mawaqif/mawaqif-premium.css')
    expect(values(mq, '.mq-segwrap', 'top')).toEqual(at(SMALL))
    expect(values(mq, '.mq-segwrap', 'top', CALM)).toEqual([big])
    // held, its band goes 16 up under the head's foot, and the switch stays where it is: what the band takes the margin gives
    expect(values(mq, '.mq-segwrap[data-stuck]', 'top')).toEqual(at(SMALL - 16))
    expect(values(mq, '.mq-segwrap[data-stuck]', 'top', CALM)).toEqual([`calc(${big} - 16px)`])
    expect([values(mq, '.mq-segwrap', 'margin'), values(mq, '.mq-segwrap[data-stuck]', 'margin-top')]).toEqual([['10px -20px 0'], [`${10 - 16}px`]])
    expect([values(mq, '.mq-segwrap', 'padding'), values(mq, '.mq-segwrap[data-stuck]', 'padding-top')]).toEqual([['6px 20px 8px'], [`${6 + 16}px`]])
    // by night the big painting melts over its last 22%, and the band begins there
    const NIGHT = ".pe[data-light='night'] .mq-segwrap[data-stuck]"
    expect(sheet('v2/polish/header/painted-header.css')).toContain('mask-image: linear-gradient(180deg, #000 78%, transparent 100%)')
    expect(['top', 'margin-top', 'padding-top'].map((p) => values(mq, NIGHT, p, CALM))).toEqual([[`calc(${big} * 0.78)`], [`calc(10px - ${big} * 0.22)`], [`calc(6px + ${big} * 0.22)`]])
    // the big header is that high on the phones (each width with its own status area)
    for (const [w, safe] of [[320, 20], [360, 24], [375, 20], [375, 47], [390, 47], [393, 59], [402, 62], [412, 24], [430, 59], [440, 62]]) expect(bigHeight(w, safe), `${w} ${safe}`).toBe(safe + BIG)
    expect(read('v2/polish/header/PaintedHeader.tsx')).toMatch(/hd <= 0 \|\| reduced\(\) \? 0 :/)
  })

  it('a field typed in on a premium page: the page ends on the keyboard, no home indicator’s margin under it', () => {
    expect(values(empty, '.pe', 'margin-bottom')).toEqual(['calc(-1 * env(safe-area-inset-bottom))'])
    expect(values(empty, 'html[data-kb] .pe:not(.ak)', 'margin-bottom')).toEqual(['0'])
    expect(read('components/keyboard-viewport.ts')).toContain("root.setAttribute('data-kb', '')")
  })
})

describe('a size reckoned from sizes read is drawn as reckoned at Android’s text size', () => {
  // Android's web view: what is read has the phone's text size (`zoom`) in it, the root's 16 too, and what is written has it
  // put on. The iPhone's and a browser's: the root's own size carries it, and a size is drawn as written.
  const view = (os: 'android' | 'ios', zoom: number) => {
    const doc = {}
    const root = 16 * zoom
    const rem = os === 'android' ? 16 * zoom : root
    return { doc, root, drawn: (v: string) => parseFloat(v) * (v.endsWith('rem') ? rem : os === 'android' ? zoom : 1) }
  }

  it('the hint of a search, at 130, 150 and 200 %: the size that fits, on the field’s own line', () => {
    // (one canvas for all, as fit-hint.ts keeps it)
    let wide = 0
    for (const os of ['android', 'ios'] as const)
      for (const zoom of [1, 1.3, 1.5, 2]) {
        const v = view(os, zoom)
        const typed = 16 * zoom
        wide = 300 * zoom
        const props = new Map<string, string>()
        const field = { placeholder: 'x', clientWidth: 262, style: { setProperty: (k: string, x: string) => void props.set(k, x), removeProperty: (k: string) => void props.delete(k) } }
        vi.stubGlobal('document', { documentElement: v.doc, createElement: () => ({ getContext: () => ({ font: '', measureText: () => ({ width: wide }) }) }) })
        vi.stubGlobal('getComputedStyle', (el: unknown) => (el === v.doc ? { fontSize: `${v.root}px` } : { fontSize: `${typed}px`, lineHeight: `${typed * 1.5}px`, paddingLeft: '0px', paddingRight: '0px' }))
        fitHint(field as unknown as HTMLInputElement)
        const at = `${os} ${zoom}`
        const size = v.drawn(props.get('--hint')!)
        expect(size, at).toBeCloseTo(hintSize(typed, wide, 260), 3)
        expect((wide * size) / typed, at).toBeLessThanOrEqual(260.01)
        expect(v.drawn(props.get('--hint-line')!), at).toBeCloseTo(typed * 1.5, 1)
      }
  })

  it('the bottom bar’s three labels: within the bar at every text size (47 px past its room at 130 % on a phone 360 wide)', () => {
    for (const os of ['android', 'ios'] as const)
      for (const zoom of [1, 1.3, 1.5, 2]) {
        const v = view(os, zoom)
        // the labels' own widths at 14 px, Arabic; each with 28 of padding, an icon of 18 and 5 beside it
        const words = [25, 46, 59]
        const nav = {}
        const items = words.map((w) => ({ w, size: '', scrollWidth: w * zoom + 51, querySelector: () => ({ getBoundingClientRect: () => ({ width: 18 }) }), style: { removeProperty: () => {}, setProperty(_: string, x: string) { items.find((i) => i.style === this)!.size = x } } }))
        Object.assign(nav, { dataset: {}, clientWidth: 336, querySelectorAll: () => items })
        vi.stubGlobal('document', { documentElement: v.doc })
        vi.stubGlobal('getComputedStyle', (el: unknown) => (el === v.doc ? { fontSize: `${v.root}px` } : el === nav ? { paddingLeft: '5px', paddingRight: '5px', maxWidth: '336px', columnGap: '2px' } : { fontSize: `${14 * zoom}px`, paddingLeft: '14px', paddingRight: '14px', columnGap: '5px' }))
        fitBar(nav as unknown as HTMLElement)
        const wide = items.reduce((t, i) => t + 51 + (i.w * (i.size ? v.drawn(i.size) : 14 * zoom)) / 14, 4)
        expect(wide, `${os} ${zoom}`).toBeLessThanOrEqual(324)
        // and shrunk only where they do not fit
        expect(items.every((i) => !!i.size), `${os} ${zoom}`).toBe(zoom > 1)
      }
  })

  it('no text is given a size in px reckoned from one that was read', () => {
    for (const f of ['v2/fit-hint.ts', 'v2/longest-word.ts', 'v2/whole-words.ts', 'v2/nav/bar-fit.ts', 'v2/polish/ask/AskPremium.tsx']) {
      expect(read(f), f).toContain('inRem(')
      expect(read(f), f).not.toMatch(/(?:fontSize = |'--hint(?:-line)?', |'font-size', )`[^`]*px`/)
    }
  })
})

describe('the premium page’s own ground, fade and cartouche', () => {
  it('the ground under the floating bar is the page’s, by day and by night', () => {
    for (const night of ['', "[data-light='night']"]) {
      const page = values(empty, `.pe${night}`, 'background')
      expect(page).toHaveLength(1)
      expect(values(empty, `.polish-ground${night}`, 'background')).toEqual(page)
      // a picture of the build (public/, or beside the sheet)
      const art = page[0].match(/url\('([^']+)'\)/)![1]
      expect(fs.existsSync(art.startsWith('/') ? path.join(WEB, 'public', art) : path.join(WEB, 'src/v2/polish/empty', art)), art).toBe(true)
    }
  })

  it('the fade is whole at the bar’s own top: no row is read through the glass', () => {
    const css = sheet('v2/polish/polish-g1.css')
    const over = values(css, "html[data-polish='g1'] .polish-fade", 'height')[0].match(/\+ 22px \+ (\d+)px \+/)![1]
    for (const p of ['mask-image', '-webkit-mask-image']) expect(values(css, "html[data-polish='g1'] .polish-fade.on-pe", p)).toEqual([`linear-gradient(to bottom, transparent, #000 ${over}px)`])
  })

  it('the cartouche’s words are measured whole, the page’s long words broken in every web view', () => {
    expect(values(empty, '.pe-cart', 'overflow-wrap')).toEqual(['normal'])
    expect(values(empty, '.pe', 'overflow-wrap')).toEqual(['break-word', 'anywhere'])
  })
})

describe('Chrome 74 (the web view Android 10 came with)', () => {
  it('keeps the plain size a rule has of its own', () => {
    expect(css74('.a{font-size:17px;font-size:min(17px,7.5vw)}')).toBe('.a{font-size:17px;font-size:min(17px,7.5vw)}')
    // none of its own, or one it cannot read either: the nearest of the two, held to the other in those web views alone
    const held = '@supports not (top:max(1px,2px)){.a{max-width:260px}}'
    expect(css74('.a{width:min(62vw,260px)}')).toBe(`.a{width:62vw;width:min(62vw,260px)}${held}`)
    expect(css74('.a{width:100dvh;width:min(62vw,260px)}')).toBe(`.a{width:100vh;width:100dvh;width:62vw;width:min(62vw,260px)}${held}`)
    // before it, not after
    expect(css74('.a{width:min(62vw,260px);width:9px}')).toBe('.a{width:62vw;width:min(62vw,260px);width:9px}')
    // a colour is the page's, by night too
    const recited = values(css74(sheet('quran/quran.css')), '.frame.is-reciting .frame-inner', 'background')
    expect(recited).toEqual(['#f3ebd9', 'var(--quote-bg)', 'color-mix(in srgb, var(--gold) 14%, var(--quote-bg))'])
  })

  it('so in the sheets: the time of a prayer, the foot of the reading screen’s player, a book’s sheet, a goal’s amounts', () => {
    const NEW = /(?:^|[^\w-])(?:min|max|clamp)\(|\d(?:dvh|svh|lvh|cqi)\b/
    for (const [file, sel, prop, want] of [
      ['v2/polish/times/times-premium.css', '.tp-pr-at', 'font-size', '1.0625rem'],
      ['quran/read/read.css', '.rdr-foot', 'bottom', '14px'],
      ['library/premium/library-premium.css', '.lbp-sheet', 'max-height', '88vh'],
      ['v2/polish/goals/goals-premium.css', '.gp-amounts', 'grid-template-columns', 'repeat(4, minmax(0, 1fr))'],
    ]) {
      const read74 = values(css74(sheet(file)), sel, prop).filter((v) => !NEW.test(v))
      expect(read74.at(-1), `${file} ${sel}`).toBe(want)
    }
  })

  // the review of the last leftovers, 25 December 2026: the minifier keeps the last of two values in one rule, so the plain one was lost
  it('two tiles side by side where min() is not known: «اسأل»’s suggestions, the new Muslim’s pictures', () => {
    for (const [file, sel] of [
      ['v2/polish/ask/ask-premium.css', '.ak-sgs'],
      ['starter/new-muslim/premium/nm-premium.css', '.nmp-tiles'],
    ]) {
      const css = sheet(file)
      expect(values(css, sel, 'grid-template-columns'), file).toEqual(['1fr 1fr'])
      expect(values(css, sel, 'grid-template-columns', '@supports (width: min(1px, 2px))'), file).toEqual(['repeat(auto-fit, minmax(min(100%, max(8.4rem, calc(50% - 4px))), 1fr))'])
    }
  })

  it('the painting beside Ramadan’s table has a size of its own where clamp() is not known', () => {
    const css = sheet('v2/polish/times/times-premium.css')
    const known = '@supports (width: clamp(0px, 1px, 2px))'
    for (const [prop, want] of [['width', '118px'], ['height', '121px'], ['margin-inline-end', '14px']]) {
      expect(values(css, '.tp-rart', prop), prop).toEqual([want])
      expect(values(css, '.tp-rart', prop, known), prop).toEqual([`clamp(0px, var(--whole), ${want})`])
      // what it is at the usual text, by its own clamp()
      expect(plainValue(`clamp(0px, 4495.5px, ${want})`)).toBe(want)
    }
  })
})
