import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { latinParts } from '../../web/src/v2/sources/latin-runs'
import { BAND_INK, BAR_INK, DAILY_INK, HEAD_INK, LANG_INK, LIB_INK, OCC_INK, PAGE_INK, QURAN_INK, SOURCES_INK } from '../../web/src/v2/ink-frames-rules8'
import { css74 } from '../../web/android-css74'
import data from '../../data/sources.json'
import library from '../../data/library.json'

// Item rules8-1224: CLAUDE.md §8 breaches older than the recent work (the audits on ramadan-148), the parts a unit test
// can hold: no Latin inside an Arabic line (latin-runs.tsx: the words letter for letter, each Latin name in its own
// isolate); the frames centred by their ink and who watches them (ink-frames-rules8.ts, the measure read lazily); the
// prayer times' «ضوء الوقت» on the widget's state; the library's links 8 pt apart. The screens: e2e/rules8-1224.spec.ts.
const read = (f: string) => fs.readFileSync(path.resolve(__dirname, '../..', f), 'utf8')
const AR = /[؀-ۿ]/

describe('no Latin inside an Arabic line: each Latin name in its own element, the words unchanged', () => {
  it('cuts a photo credit, a licence and a source line at their Latin names', () => {
    expect(latinParts('Hudhayfah Ammar، CC BY-SA 2.0، عبر فليكر')).toEqual([
      { text: 'Hudhayfah Ammar', latin: true },
      { text: '، ', latin: false },
      { text: 'CC BY-SA 2.0', latin: true },
      { text: '، عبر فليكر', latin: false },
    ])
    expect(latinParts('ألوان التجويد: QUL، Tarteel / Quran Foundation').filter((p) => p.latin).map((p) => p.text)).toEqual(['QUL', 'Tarteel / Quran Foundation'])
    expect(latinParts('موقع المؤلف وIslamHouse.com')).toEqual([
      { text: 'موقع المؤلف و', latin: false },
      { text: 'IslamHouse.com', latin: true },
    ])
    expect(latinParts('موسوعة القرآن الكريم (QuranEnc)').map((p) => p.text)).toEqual(['موسوعة القرآن الكريم (', 'QuranEnc', ')'])
    // a text without Arabic script stays one part, as it is
    expect(latinParts('Tajweed colours: QUL, Tarteel / Quran Foundation')).toEqual([{ text: 'Tajweed colours: QUL, Tarteel / Quran Foundation', latin: false }])
  })

  it('every registry and library text in Arabic script: the parts joined are the text, letter for letter, and no part mixes the two', () => {
    const texts: string[] = []
    const walk = (v: unknown) => {
      if (typeof v === 'string') texts.push(v)
      else if (Array.isArray(v)) v.forEach(walk)
      else if (v && typeof v === 'object') Object.values(v).forEach(walk)
    }
    walk(data)
    walk(library)
    const mixed = texts.filter((t) => AR.test(t) && /[A-Za-z]{2}/.test(t))
    expect(mixed.length).toBeGreaterThan(20)
    for (const t of mixed) {
      const parts = latinParts(t)
      expect(parts.map((p) => p.text).join('')).toBe(t)
      for (const p of parts) if (!p.latin) expect(/[A-Za-z]{2}/.test(p.text), `«${p.text}» in «${t}»`).toBe(false)
    }
  })

  it('the sources page, its sheet and the library draw them through it', () => {
    const src = read('web/src/v2/sources/Sources.tsx')
    expect(src).toContain('<LatinRuns text={text(src.credit, lang)} />')
    expect(src).toContain('<LatinRuns text={takeText(src, lang)} />')
    const sheet = read('web/src/v2/sources/SourceInfoSheet.tsx')
    expect(sheet).toContain('<LatinRuns text={text(v, lang)} />')
    expect(sheet).toContain('<LatinRuns key="take" text={takeText(source, lang)} />')
    const lib = read('web/src/library/Library.tsx')
    expect(lib).toContain('<LatinRuns text={publisher.text} />')
    expect(lib).toContain('<LatinRuns text={author.text} />')
  })
})

describe('the audits’ frames centred by their ink, each watched where it is drawn', () => {
  it('names the frames and their axes', () => {
    expect(HEAD_INK).toEqual({ '.mh-lang': 'both' })
    expect(OCC_INK).toEqual({ '.mh-occ': 'both' })
    expect(BAND_INK).toEqual({ '.mh-band-h': 'y' })
    expect(BAR_INK).toEqual({ '.v2-lang-pill': 'both' })
    expect(LIB_INK).toEqual({ '.lib-actions .sr-btn': 'both' })
    expect(LANG_INK).toEqual({ '.lp-text': 'y', '.lp-badge': 'y' })
    expect(SOURCES_INK).toEqual({ '.sr-row': 'y' })
    expect(DAILY_INK).toEqual({ '.dt-btn': 'both', '.dt-now-tag': 'both', '.dt-source': 'y' })
    expect(QURAN_INK).toEqual({ '.rd-shortcut': 'y' })
    // on every page, one watch on the shell; an element that a page's own list names too has one axis in the two, or it stood in one place or
    // another by whichever ran last («أضف هدفًا», 1.5 px beside itself)
    const ornate = ":root:not([data-style='ink']) "
    expect(Object.fromEntries(Object.entries(PAGE_INK).filter(([sel]) => !sel.startsWith(ornate)))).toEqual({ '.grade-badge': 'y', '.tool-badge': 'y', '.badge': 'y', '.v2-pill': 'y', '.tool-btn': 'both', '.segmented button': 'both' })
    const own = Object.fromEntries(Object.entries(PAGE_INK).filter(([sel]) => sel.startsWith(ornate)).map(([sel, axes]) => [sel.slice(ornate.length), axes]))
    expect(own).toEqual({
      '.rdd-mushaf': 'y', '.ms-row': 'y', '.btn-quiet': 'both', '.rd-primary': 'both', '.rd-secondary': 'both', '.rd-source': 'y', '.rd-chip': 'both', '.rd-tabs > button': 'both',
      '.v2-chip': 'both', '.dt-chip': 'both', '.tool-chip': 'both', '.tool-badge-tr': 'y', '.dt-linkrow > span:not(.wd-seal)': 'y', '.rmh-seg button': 'both', '.nm-list a': 'y', '.lsn-frame .stepper .btn': 'both',
    })
    // the other lists of the app, as they are written: a selector that ends in one of these classes says the same axes
    const lists = (fs.readdirSync(path.resolve(__dirname, '../../web/src'), { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f) && !f.endsWith('ink-frames-rules8.ts')).map((f) => read(`web/src/${f}`)).filter((t) => /InkAxes|useInk|watchInk|watchNudge|INK\b|FRAMES\b/.test(t))
    expect(lists.length).toBeGreaterThan(20)
    // (written each on its line, or several on one; in one kind of quotes or the other)
    const said = lists.flatMap((t) => [...t.matchAll(/(?:'([^'\n]+)'|"([^"\n]+)"): '(both|y)'/g)].map((m) => [m[1] ?? m[2], m[3]] as const))
    for (const sel of ['.suhoor-min .dt-chip', '.tool-chip']) expect(said.map(([x]) => x)).toContain(sel)
    const last = (sel: string) => (/\./.test(sel.split(' ').at(-1)!) ? sel.split(' ').at(-1)! : sel)
    for (const [sel, axes] of Object.entries(PAGE_INK).map(([a, b]) => [a.replace(ornate, ''), b] as const)) for (const [other, theirs] of said) if (last(other) === last(sel)) expect(theirs, `${other} beside ${sel}`).toBe(axes)
  })

  it('a grade drawn as a plain word stays on the line of the words beside it, and the store holds the longest page', () => {
    const nudge = read('web/src/v2/ink-nudge.ts')
    const framed = nudge.match(/const FRAMED = new Set\(\[([^\]]*'ink'\]\) [^\]]*)\]\)/)![1]
    for (const sel of ["'.grade-badge'", "'.tool-badge'", "'.badge'", "'.v2-pill'", "'.lp-badge'", '":root:not([data-style=\'ink\']) .tool-badge-tr"']) expect(framed).toContain(sel)
    // each is a selector of the shell's own list or of the languages': another list's word is moved as it says
    for (const m of framed.matchAll(/'(\.[\w-]+)'(?=,)|"([^"]+)"/g)) expect([...Object.keys(PAGE_INK), ...Object.keys(LANG_INK)]).toContain(m[1] ?? m[2])
    expect(nudge).toContain('framed && !drawsFrame(el) ? null : planOf(')
    expect(Number(read('web/src/v2/ink-centre.ts').match(/const DRAWN_MAX = (\d+)/)![1])).toBeGreaterThanOrEqual(2000)
  })

  it('a class written where no frame is asks for no pass: the bar that hides as the page is scrolled, the ayah a recitation comes to', async () => {
    const { nearFrame } = await import('../../web/src/v2/ink-nudge')
    const at = (o: { stands?: string[]; holds?: string[] }) => ({ closest: (s: string) => (o.stands?.some((x) => s.split(', ').includes(x)) ? {} : null), querySelector: (s: string) => (o.holds?.some((x) => s.split(', ').includes(x)) ? {} : null) }) as unknown as Element
    const sels = '.nm-list a, .v2-pill'
    expect(nearFrame(at({}), sels)).toBe(false)
    expect(nearFrame(at({ stands: ['.v2-pill'] }), sels)).toBe(true)
    expect(nearFrame(at({ holds: ['.nm-list a'] }), sels)).toBe(true)
    // a selector the engine cannot read: a pass, as before
    expect(nearFrame({ closest: () => { throw new SyntaxError('not a valid selector') } } as unknown as Element, sels)).toBe(true)
    const nudge = read('web/src/v2/ink-nudge.ts')
    expect(nudge).toMatch(/new MutationObserver\(\(list\) => \{\n\s+if \(list\.some\(\(m\) => m\.type !== 'attributes' \|\| m\.attributeName !== 'class' \|\| nearFrame\(m\.target as Element, sels\)\)\) soon\(\)/)
  })

  it('a field’s line is measured once for a face, and once more when a face comes late (a line of the stand-in’s is another height)', async () => {
    const { lineOf } = await import('../../web/src/v2/ink-nudge')
    const kept = { document: globalThis.document, window: globalThis.window }
    let over = 3
    let boxes = 0
    const heard: (() => void)[] = []
    const g = globalThis as Record<string, unknown>
    g.window = { devicePixelRatio: 2 }
    g.document = {
      body: { appendChild: () => void boxes++ },
      createElement: () => ({ style: {}, getBoundingClientRect: () => ({ top: 10, height: 25 }), remove: () => undefined }),
      createRange: () => ({ selectNodeContents: () => undefined, getBoundingClientRect: () => ({ top: 10 + over }) }),
      fonts: { addEventListener: (e: string, f: () => void) => void (e === 'loadingdone' && heard.push(f)) },
    }
    try {
      expect([lineOf('16px Plex', '25px')?.over, lineOf('16px Plex', '25px')?.over, boxes]).toEqual([3, 3, 1])
      over = 0
      expect([lineOf('16px Plex', '25px')?.over, heard.length]).toEqual([3, 1])
      heard[0]()
      expect([lineOf('16px Plex', '25px')?.over, lineOf('16px Plex', '25px')?.over, boxes, heard.length]).toEqual([0, 0, 2, 1])
    } finally {
      Object.assign(g, kept)
    }
  })
  it('a section’s title is centred in its cartouche as it is drawn: its box is as far under the band’s as the picture is', () => {
    const band = read('web/src/v2/home/mihrab/TitleBand.tsx')
    const [, up, more] = band.match(/viewBox=\{`0 -(\d+) \$\{W\} \$\{hh \+ (\d+)\}`\}/)!
    expect([up, more]).toEqual(['2', '4'])
    const rule = read('web/src/v2/home/mihrab/mihrab.css').match(/\n\.mh-band-h \{([^}]*)\}/)![1]
    expect(rule).toMatch(new RegExp(`\\n\\s*top: ${up}px;`))
    expect(rule).toMatch(/height: 100%;/)
  })

  it('each screen watches its own (use-ink.ts: the measure read lazily, nothing before the first screen)', () => {
    const home = read('web/src/v2/home/mihrab/MihrabHome.tsx')
    expect(home).toContain('const ink = useInk(false, HEAD_INK)')
    expect(home).toContain('<header className="mh-head" ref={ink}>')
    expect(home).toContain('const occInk = useInk(true, OCC_INK)')
    expect(home).toContain('<a ref={occInk} className="mh-occ"')
    const band = read('web/src/v2/home/mihrab/TitleBand.tsx')
    // every section's by the app's one measure; an occasion's title is set by its own (occasions-art/occ-air.ts)
    expect(band).toContain('const ink = useInk(true, aired ? OCC_BAND_INK : BAND_INK)')
    expect(band).toContain('const OCC_BAND_INK: Record<string, InkAxes> = {}')
    expect(band).toContain('<h2 ref={hRef}')
    const app = read('web/src/App.tsx')
    expect(app).toContain('const barInk = useInk(true, BAR_INK)')
    expect(app).toContain('className="v2-lang-pill" ref={barInk}')
    expect(app).toContain('const pageInk = useInk(false, PAGE_INK)')
    expect(app).toContain('<div ref={pageInk} className={`shell')
    expect(read('web/src/library/Library.tsx')).toContain('const ink = useInk(false, LIB_INK)')
    expect(read('web/src/v2/lang/LangPicker.tsx')).toContain('const ink = useInk(true, LANG_INK)')
    expect(read('web/src/v2/lang/LangPicker.tsx')).toContain('<div ref={ink} role="search"')
    expect(read('web/src/v2/sources/Sources.tsx')).toContain('const ink = useInk(true, SOURCES_INK)')
    // the day's screens all through their frame (Screen.tsx), so the qibla's file stays as it was (qibla-premium-140)
    const screen = read('web/src/v2/daily/Screen.tsx')
    expect(screen).toContain('const ink = useInk(true, DAILY_INK)')
    expect(screen).toContain('<header className="dt-head" ref={ink}>')
    // the Quran's tiles, an icon over its words, move together: watchInk and the tile's padding reading --ink-y
    const q = read('web/src/quran/QuranIndex.tsx')
    expect(q).toMatch(/import\('\.\.\/v2\/ink-centre'\)[\s\S]*?m\.watchInk\(tiles, QURAN_INK\)/)
    expect(q).not.toMatch(/from '\.\.\/v2\/ink-centre'/)
    // over reading.css, which stays as it was (reciters-premium-140)
    expect(q).toContain("import './quran-ink.css'")
    expect(read('web/src/quran/quran-ink.css')).toMatch(/\.rd-shortcuts \.rd-shortcut \{\s*padding: calc\(8px \+ var\(--ink-y, 0px\)\) 4px calc\(8px - var\(--ink-y, 0px\)\);/)
    // and reading.css's 2 px at the tiles' sides to 360 px wide, kept over it
    expect(read('web/src/v2/reading/reading.css')).toMatch(/@media \(max-width: 360px\) \{\s*\.rd-shortcut \{[^}]*padding: 8px 2px;/)
    expect(read('web/src/quran/quran-ink.css')).toMatch(/@media \(max-width: 360px\) \{\s*\.rd-shortcuts \.rd-shortcut \{\s*padding-right: 2px;\s*padding-left: 2px;/)
    // the frames module brings no measure of its own: a type only
    expect(read('web/src/v2/ink-frames-rules8.ts')).not.toMatch(/^import (?!type)/m)
  })
})

describe('«ضوء الوقت» on the prayer times', () => {
  it('the widget’s state (day-clock.ts useDaySky) on the screen, with the layers of «هو الله» read lazily', () => {
    const pt = read('web/src/v2/daily/PrayerTimes.tsx')
    expect(pt).toContain('const sky = useDaySky().state')
    // no state (no city yet): the paper plain, never the night
    expect(pt).toContain("const light = sky ? lightOf(sky) : 'dhuhr'")
    expect(pt).toContain('<Screen title={s.timesTitle} light={light}>')
    const screen = read('web/src/v2/daily/Screen.tsx')
    expect(screen).toContain("import { TimeLayer } from './names/time-layers-lazy'")
    // the light behind the page's scroller, which carries the light's inks (soft-top-1225.test.ts)
    expect(screen).toContain('<div className="dt-light" data-light={light} aria-hidden="true" data-testid="screen-light">')
    expect(screen).toMatch(/className=\{`dt-screen[^`]*\$\{light \? ' dt-lit' : ''\}`\} data-light=\{light\}/)
    expect(screen).toContain('<TimeLayer part="paper" light={light} rtl={rtl} ground />')
    expect(screen).toContain("{light === 'night' && <TimeLayer part=\"stars\" whole={STARS_CLEAR} />}")
  })

  it('by night the iPhone’s clock and battery light over the lapis, dark again after, as the journey’s page (Journey.tsx)', () => {
    const pt = read('web/src/v2/daily/PrayerTimes.tsx')
    expect(pt).toContain("useClockOver(!TimesPremium && light === 'night' ? 'night' : null)")
  })

  it('the links and small lines off the cards in inks of their light, the day’s inks kept on the cards, the sheets and the buttons', () => {
    const css = read('web/src/v2/daily/times-light.css')
    // time-light.css's own: the night's link, and the two inks of a lit day time
    const own = read('web/src/v2/daily/names/time-light.css')
    for (const v of ['--azure: #bcd0f7;', '--gold-dark: #5a4213;', '--muted: #4e4336;']) expect(own).toContain(v)
    expect(css).toMatch(/\.dt-lit\[data-light='night'\] \{[^}]*--azure: #bcd0f7;[^}]*--focus: #bcd0f7;/)
    expect(css).toMatch(/\[data-light='fajr'\],\s*\.dt-lit\[data-light='morning'\],\s*\.dt-lit\[data-light='asr'\],\s*\.dt-lit\[data-light='maghrib'\] \{\s*--gold-dark: #5a4213;\s*--muted: #4e4336;/)
    const paper = css.match(/\.dt-lit\[data-light\] \.dt-card,\s*\.dt-lit\[data-light\] dialog,\s*\.dt-lit\[data-light\] \.v2-icon-btn,\s*\.dt-lit\[data-light\] \.dt-btn,\s*\.dt-lit\[data-light\] \.dt-chip \{([^}]*)\}/)![1]
    // every ink a light changes is given back there as tokens.css has it
    const tokens = read('web/src/styles/tokens.css')
    for (const v of ['text', 'muted', 'gold-dark', 'primary', 'azure']) {
      const day = tokens.match(new RegExp(`\\n  --${v}: (#[0-9a-f]{6});`))![1]
      expect(paper, v).toContain(`--${v}: ${day};`)
    }
  })

  it('its sheet reaches this frame alone: the premium pages carry `.dt-screen` and `data-light` too, and must not get its status area', () => {
    const css = read('web/src/v2/daily/times-light.css').replace(/\/\*[^]*?\*\//g, '')
    const selectors = [...css.matchAll(/(?:^|[}{])\s*([^{}@]+)\{/g)].flatMap((m) => m[1].split(',').map((x) => x.trim()))
    expect(selectors.length).toBeGreaterThan(15) // the sheet is read, not an empty list
    for (const sel of selectors) expect(sel).toMatch(/^(\.dt-lit\[data-light|\.dt-light(\[data-light='night'\])?$|:root \.column > \.dt-light\.dt-light\[)/)
    // the class is this frame's and nobody else's
    const page = read('web/src/v2/polish/empty/PremiumPage.tsx')
    expect(page).toContain('`dt-screen pe pe-enter')
    expect(page).not.toContain('dt-lit')
  })

  it('the backdrop covers the phone screen with its status area; by night the words off the cards in the paper’s colour; nothing moves', () => {
    const css = read('web/src/v2/daily/times-light.css')
    // the light the shell's column whole, its safe areas too, behind the page's scroller: never moved by it, and with more
    // weight than app.css's «every child of .column» (0,5,0), which would put it in the flow
    expect(css).toMatch(/:root \.column > \.dt-light\.dt-light\[data-light\]\[aria-hidden\] \{\s*position: absolute;\s*z-index: 0;/)
    expect(css).toMatch(/\.dt-light \{\s*inset: 0;\s*pointer-events: none;/)
    expect(read('web/src/styles/app.css')).toMatch(/\.column > :not\(\.folio-art\):not\(\.orn-defs\):not\(\.v2-sky\):not\(\.v2-nav\) \{\s*position: relative;\s*z-index: 1;/)
    expect(css).not.toMatch(/position: sticky/)
    // nothing of the page reaches under the clock any more
    expect(css).not.toMatch(/margin-top|padding-top/)
    expect(css).toMatch(/\.dt-lit\[data-light='night'\] \{\s*--text: #f3ead6;/)
    expect(css).not.toMatch(/(transition|animation)[a-z-]*\s*:/)
    expect(css).not.toMatch(/:is\(|:where\(/)
  })
})

describe('the library’s links at least 8 pt apart', () => {
  it('the editions’ lines and the reader’s own editions', () => {
    const css = read('web/src/library/library-books.css')
    // and 44 px from one edition to the next, each touched on 44 (docs/V2_UI_SPEC.md; the review of gate-rest-1225)
    // (21, not 20: the line is 23.8 px, and at 43.8 from one to the next the second's box took the last of the first's 44)
    // (and at every size of the text: the line is 1.7 of the letters in both lists)
    expect(css).toMatch(/\.lib-others li \+ li \{\s*margin-top: 21px;\s*margin-top: max\(8px, calc\(44\.2px - 1\.7em\)\);/)
    expect(css).toMatch(/\.lib-mine\.is-many \{\s*row-gap: 21px;\s*\}/)
    expect(css).toMatch(/@supports \(row-gap: max\(1px, 2px\)\) \{\s*\.lib-mine\.is-many \{\s*row-gap: max\(8px, calc\(44\.2px - 1\.7em\)\);/)
    for (const list of ['lib-mine', 'lib-others']) expect(css).toMatch(new RegExp(`\\.${list} \\{[^}]*font-size: 0\\.875rem;\\s*line-height: 1\\.7;`))
    expect(css).toMatch(/\.lib-mine a::after,\s*\.lib-others a::after \{[^}]*min-height: 44px;/)
    expect(read('web/src/library/Library.tsx')).toContain("mine.length > 1 ? ' is-many' : ''")
    expect(css).toMatch(/\.lib-mine \{[^}]*gap: 6px 8px;/)
  })
  it('… and 21 px in the Android app’s own file, as Android 10’s web view reads it (Chrome 74: no max(), and nothing in an @supports it does not pass)', () => {
    // the build's two steps: the minifier, then android-css74.ts
    const { transform } = createRequire(path.resolve(__dirname, '../../web/package.json'))('lightningcss') as { transform: (o: object) => { code: Uint8Array } }
    const { code } = transform({ filename: 'library-books.css', code: Buffer.from(read('web/src/library/library-books.css')), minify: true, targets: { chrome: 74 << 16 } })
    const css = css74(new TextDecoder().decode(code)).replace(/@supports \([^{]*max\([^{]*\{(?:[^{}]*\{[^{}]*\})*\}/g, '')
    /** The last of a rule's own values that it reads. */
    const reads = (rule: string, what: string) => [...css.matchAll(new RegExp(`(?:^|\\})${rule}\\{([^}]*)\\}`, 'g'))].flatMap((m) => m[1].split(';').filter((d) => d.startsWith(`${what}:`) && !/\b(?:max|min|clamp)\(/.test(d))).at(-1)
    expect(reads('\\.lib-mine\\.is-many', 'row-gap')).toBe('row-gap:21px')
    expect(reads('\\.lib-others li\\+li', 'margin-top')).toBe('margin-top:21px')
  })
})
