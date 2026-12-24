import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { latinParts } from '../../web/src/v2/sources/latin-runs'
import { BAND_INK, BAR_INK, DAILY_INK, HEAD_INK, LIB_INK, OCC_INK, QURAN_INK, SOURCES_INK } from '../../web/src/v2/ink-frames-rules8'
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
    expect(SOURCES_INK).toEqual({ '.sr-row': 'y' })
    expect(DAILY_INK).toEqual({ '.dt-btn': 'both', '.dt-now-tag': 'both', '.dt-source': 'y' })
    expect(QURAN_INK).toEqual({ '.rd-shortcut': 'y' })
  })

  it('each screen watches its own (use-ink.ts: the measure read lazily, nothing before the first screen)', () => {
    const home = read('web/src/v2/home/mihrab/MihrabHome.tsx')
    expect(home).toContain('const ink = useInk(false, HEAD_INK)')
    expect(home).toContain('<header className="mh-head" ref={ink}>')
    expect(home).toContain('const occInk = useInk(true, OCC_INK)')
    expect(home).toContain('<a ref={occInk} className="mh-occ"')
    const band = read('web/src/v2/home/mihrab/TitleBand.tsx')
    expect(band).toContain('const ink = useInk(true, BAND_INK)')
    expect(band).toContain('<h2 ref={hRef}')
    const app = read('web/src/App.tsx')
    expect(app).toContain('const barInk = useInk(true, BAR_INK)')
    expect(app).toContain('className="v2-lang-pill" ref={barInk}')
    expect(read('web/src/library/Library.tsx')).toContain('const ink = useInk(false, LIB_INK)')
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
    // the frames module brings no measure of its own: a type only
    expect(read('web/src/v2/ink-frames-rules8.ts')).not.toMatch(/^import (?!type)/m)
  })
})

describe('«ضوء الوقت» on the prayer times', () => {
  it('the widget’s state (day-clock.ts useDaySky) on the screen, with the layers of «هو الله» read lazily', () => {
    const pt = read('web/src/v2/daily/PrayerTimes.tsx')
    expect(pt).toContain('const light = lightOf(useDaySky().state)')
    expect(pt).toContain('<Screen title={s.timesTitle} light={light}>')
    const screen = read('web/src/v2/daily/Screen.tsx')
    expect(screen).toContain("import { TimeLayer } from './names/time-layers-lazy'")
    expect(screen).toContain('<div className="dt-screen" data-light={light}>')
    expect(screen).toContain('<TimeLayer part="paper" light={light} rtl={rtl} ground />')
    expect(screen).toContain("{light === 'night' && <TimeLayer part=\"stars\" whole={STARS_CLEAR} />}")
  })

  it('the backdrop covers the phone screen with its status area; by night the words off the cards in the paper’s colour; nothing moves', () => {
    const css = read('web/src/v2/daily/times-light.css')
    // the screen under the status area and the home indicator (premium-empty.css .pe), the light held from the very top
    expect(css).toMatch(/\.dt-screen\[data-light\] \{[^}]*margin-top: calc\(-1 \* env\(safe-area-inset-top\)\);[^}]*padding-top: env\(safe-area-inset-top\);/)
    expect(css).toMatch(/\.dt-light \{\s*position: sticky;\s*top: calc\(-1 \* env\(safe-area-inset-top\)\);/)
    expect(css).toMatch(/\.dt-screen\[data-light='night'\] \{\s*--text: #f3ead6;/)
    expect(css).not.toMatch(/(transition|animation)[a-z-]*\s*:/)
    expect(css).not.toMatch(/:is\(|:where\(/)
  })
})

describe('the library’s links at least 8 pt apart', () => {
  it('the editions’ lines and the reader’s own editions', () => {
    const css = read('web/src/library/library-books.css')
    expect(css).toMatch(/\.lib-others li \+ li \{\s*margin-top: 6px;/)
    expect(css).toMatch(/\.lib-mine \{[^}]*gap: 6px 8px;/)
  })
})
