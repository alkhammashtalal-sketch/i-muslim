// «حبر»'s seventh batch (the coordinator's order of 25 Dec; the board final-review-1224/reader-ink), in the way of
// ink-b6b-1224.test.ts:
//   1 the Quran's reading (quran/SuraView.tsx, quran/mushaf/MushafReader.tsx) keeps its elements in both looks, so its dress is a style
//     sheet alone (theme/reader/read-ink.css, sheets-ink.css): not a letter of the Mushaf, not a size, a line or a width of it, is
//     named there; the marker keeps its box; what is on the paper by night, or on the night by day, has tokens-ink.css's own values;
//     the colours of the tajweed always stand on the paper.
// The look itself, the contrast on the screen, 320 points and «مزخرف» untouched are web/e2e/ink-screens-1224.spec.ts.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')

/** The CSS as [selector, declarations] pairs, the conditional groups (@media, @supports, @container) opened. */
function rules(css: string): { sel: string; decl: [string, string][] }[] {
  const out: { sel: string; decl: [string, string][] }[] = []
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@(media|supports|container)[^{]+\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g, '$2')
  for (const m of src.matchAll(/([^{}]+)\{([^{}]*)\}/g))
    out.push({ sel: m[1].trim().replace(/\s+/g, ' '), decl: m[2].split(/;(?![^(]*\))/).map((d) => d.trim()).filter(Boolean).map((d) => [d.slice(0, d.indexOf(':')).trim(), d.slice(d.indexOf(':') + 1).trim()]) })
  return out
}
/** A selector's list, its own commas left alone. */
const each = (sel: string) => sel.split(/,(?![^(]*\))/).map((x) => x.trim())
const P = ":root[data-style='ink']:not([data-ink-home])"
const READ = 'web/src/theme/reader/read-ink.css'
const SHEETS = 'web/src/theme/reader/sheets-ink.css'
const FILES = [READ, SHEETS]

describe('1. the Quran’s reading', () => {
  it('every rule is under the root’s «حبر», and never on the home or in «مزخرف»', () => {
    for (const f of FILES) for (const { sel } of rules(read(f))) for (const one of each(sel)) expect(one.replace("[data-quran-latn]", '').startsWith(P), `${f}: ${one}`).toBe(true)
  })
  it('not a letter of the Mushaf, not its font, its size, its line or its width, is named', () => {
    // the elements that hold the words of the Quran, in the page, the ayat, the prints, the panel and the recitation
    const text = /\.(mushaf-text|ayah-line|basmala|mushaf|mushaf-uthmani|qcf-(?:page|line|word|end)|mw|mw-end|mg|mp-(?:line|body|bsm|hdr|fallback-text)|sacred(?:-reader)?|ayah-qcf|ayah-own|ayah|ayw|ma-(?:w|end|glyphs|qcf|hafs)|np-ayah(?:-next)?|rd-first)(?![\w-])(?:\[[^\]]*\]|:[\w-]+(?:\([^)]*\))?)*$/
    const quiet = new Set(['color', 'background', 'outline-color', 'opacity'])
    const said: string[] = []
    for (const f of FILES) for (const { sel, decl } of rules(read(f))) for (const one of each(sel)) if (text.test(one)) for (const [k] of decl) if (!k.startsWith('--') && !quiet.has(k)) said.push(`${one.replace(P, '').trim()} ${k}`)
    expect(said).toEqual([])
    // the word alone in its sheet stands on the paper by night, for the tajweed's colours: a ground and its room, no size
    const plate = rules(read(SHEETS)).filter(({ sel }) => /\.word-big/.test(sel))
    expect(plate.flatMap(({ decl }) => decl.map(([k]) => k)).filter((k) => !k.startsWith('--'))).toEqual(['background', 'color', 'padding', 'border-radius'])
  })
  it('the ayah’s marker: the Complex’s own, from its font as it is, in the box it has in both looks', () => {
    const css = rules(read(READ))
    const of = (end: RegExp) => css.filter(({ sel }) => each(sel).some((x) => end.test(x)))
    // no rule on the box itself (Ornaments.tsx Mkp writes its side)
    expect(of(/\.mkp$/)).toEqual([])
    expect(of(/\.mkp > svg$/).flatMap((r) => r.decl)).toEqual([['visibility', 'hidden']])
    const n = Object.fromEntries(of(/:is\(\.is-reading, \.ayah-sheet, \.rdd-preview, \.mp-fallback, \.aq-reply, \.dhikr-ayat\) \.mkp \.mkp-n$/)[0].decl)
    expect(n['font-family']).toMatch(/^'KFGQPC Hafs'/)
    expect(n['font-size']).toBe('calc(28px * var(--rd-quran-scale, 1))')
    expect(read('web/src/components/Ornaments.tsx')).toMatch(/<span className="mkp" style=\{\{ width: size, height: size \}\}>/)
    // the font draws the Arabic digits alone in its ring: with «123» chosen the ring is its own sign, empty, under the app's digits
    const latn = css.filter(({ sel }) => sel.replaceAll(':not([data-quran-latn])', '').includes('[data-quran-latn]'))
    expect(latn).toHaveLength(2)
    expect(Object.fromEntries(latn[0].decl).content).toBe("'\\06DD'")
    expect(read('web/src/quran/reader-display.ts')).toMatch(/if \(import\.meta\.env\.VITE_THEME_INK === 'on'\) \{\n\s+if \(d\.digits === 'latn'\) root\.dataset\.quranLatn = ''\n\s+else delete root\.dataset\.quranLatn\n\s+\}/)
  })
  it('the paper by night and the night by day have the values of the root’s two', () => {
    const tok = rules(read('web/src/theme/tokens-ink.css'))
    const root = (ink: string) => Object.fromEntries(tok.find(({ sel }) => sel === `${P}[data-ink='${ink}']`)!.decl)
    const blocks = rules(read(READ)).filter(({ decl }) => decl.some(([k, v]) => k === '--bg' && v.startsWith('#')))
    expect(blocks).toHaveLength(2)
    for (const [i, ink] of (['day', 'night'] as const).entries()) for (const [k, v] of blocks[i].decl) expect(v, `${ink} ${k}`).toBe(root(ink)[k])
    // and the sheets over a print keep the root's own: its names are given to what stands round the page, never to a sheet
    for (const { sel } of blocks) for (const one of each(sel)) if (one.includes('.mr')) expect(one).toMatch(/> :not\(dialog\)$/)
    // the names said again there are those that tokens-ink.css makes of them
    const alias = Object.fromEntries(tok.find(({ sel }) => sel === P)!.decl)
    const again = rules(read(READ)).find(({ decl }) => decl.some(([k, v]) => k === '--card' && v === 'var(--bg)'))!
    for (const [k, v] of again.decl) expect(v, k).toBe(alias[k])
    // a print's paper is the same two
    const paper = (sel: string) => Object.fromEntries(rules(read(READ)).find((r) => r.sel === sel)!.decl)
    expect([paper(`${P} :is(.mr, .mp)`)['--mp-paper'], paper(`${P} :is(.mr, .mp)`)['--mp-ink']]).toEqual([root('day')['--bg'], root('day')['--text']])
    expect([paper(`${P} :is(.mr, .mp).paper-night`)['--mp-paper'], paper(`${P} :is(.mr, .mp).paper-night`)['--mp-ink']]).toEqual([root('night')['--bg'], root('night')['--text']])
  })
  it('the tajweed’s colours stand on the paper by night too, where each reads: on the night’s ground none would', () => {
    const lum = (h: string) => {
      const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
    }
    const ratio = (a: string, b: string) => {
      const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
      return (x + 0.05) / (y + 0.05)
    }
    const shown = (JSON.parse(read('web/src/quran/tajweed-rules.json')).rules as { color: string; show?: boolean }[]).filter((r) => r.show !== false)
    expect(shown.length).toBeGreaterThan(15)
    for (const { color } of shown) {
      expect(ratio(color, '#f4efe5'), color).toBeGreaterThanOrEqual(4.5)
      expect(ratio(color, '#132238'), color).toBeLessThan(3)
    }
    const css = rules(read(SHEETS))
    // the panel's ayah when it is coloured (AyahSheet.tsx says so), and the word in its sheet
    expect(Object.fromEntries(css.find(({ sel }) => sel.endsWith('dialog.sheet .rd-ayah-box.is-coloured, ' + P + "[data-ink='night'] dialog.sheet .word-big"))!.decl).background).toBe('#f4efe5')
    expect(read('web/src/quran/AyahSheet.tsx')).toContain("${import.meta.env.VITE_THEME_INK === 'on' && uthmaniOn ? ' is-coloured' : ''}")
    expect(css.find(({ sel }) => sel.endsWith('.rdd-tajweed-key .tj-swatch + span'))!.decl).toEqual([['color', 'var(--text) !important']])
    // the sura's page itself: its light is the day's when it is coloured (SuraView.tsx), and «حبر» lays the paper under it
    expect(read('web/src/quran/SuraView.tsx')).toMatch(/'dhuhr'/)
    expect(read('web/src/quran/read/ReaderParts.tsx')).toContain('{ink !== light && <PaperByNight />}')
  })
  it('no shadow but a hairline drawn inside or a flat ring, no gradient, no motion but the frame’s with the bars, no letter-spacing, nothing under 13 px', () => {
    for (const f of FILES)
      for (const { sel, decl } of rules(read(f)))
        for (const [k, v] of decl) {
          const at = `${f} ${sel} { ${k}: ${v} }`
          if (k === 'box-shadow') expect(v, at).toMatch(/^(none|inset 0 0 0 [\d.]+px |0 0 0 3px )/)
          expect(v, at).not.toMatch(/gradient/)
          // (the frame round the reading goes with the two bars, in their own time: quran/read/read.css .rdr-top)
          if (k === 'transition' && /\.rdf\b/.test(sel)) expect(v, at).toMatch(/^(none|((top|bottom|opacity) 0\.18s ease(,\s*|$))+)$/)
          else expect(k, at).not.toMatch(/^(animation|transition|letter-spacing|word-spacing)/)
          if (k !== 'font-size') continue
          const rem = /^([\d.]+)rem$/.exec(v)
          // (the rest are the marker's, in its box of 28, 30, 24 and 22 points)
          if (rem) expect(Number(rem[1]) * 16, at).toBeGreaterThanOrEqual(13)
          else expect(sel, at).toMatch(/\.mkp(::before| \.mkp-n)$/)
        }
  })
  it('a sheet’s framed words are centred by their ink, and the ayah of a panel has the manuscript’s frame, in «حبر» alone; without the switch it is the element it was', () => {
    expect(read('web/src/components/Sheet.tsx')).toContain("{import.meta.env.VITE_THEME_INK === 'on' ? <InSheet>{children}</InSheet> : <div className=\"sheet-body\">{children}</div>}")
    const own = read('web/src/v2/in-style.tsx')
    expect(own).toContain('<div className="sheet-body" ref={ink ? setBody : undefined}>')
    expect(own).toContain('{SheetFrames && ink && body && (')
    expect(own).toContain('const ink = useSyncExternalStore(subscribe, isInkPage, isInkPage)')
    const frames = read('web/src/theme/reader/SheetFrames.tsx')
    expect(frames).toContain('<InkFramed root={body} of=".rd-ayah-box" full />')
    expect(frames).toContain('useEffect(() => watchNudge(body, SHEET_FRAMES), [body])')
    // Sheet.tsx is read before the first screen: what it asks of «حبر» is in in-style.tsx, there already, and brings nothing with it
    // but the look's own file, which the style gives it before it is shown (ink-runtime.ts waits for ink-styles.ts), and no other name
    expect([...own.matchAll(/^import (?!type)[^\n]* from '([^']+)'/gm)].map((m) => m[1])).toEqual(['react'])
    expect(own.replace(/^\s*(\/\/|\/?\*).*$/gm, '')).not.toMatch(/import\(/)
    expect(read('web/src/theme/ink-styles.ts')).toContain("drawSheets(lazy(() => import('./reader/SheetFrames')))")
    expect(read('web/src/theme/ink-runtime.ts')).toContain("if (loadStylePrefs().style === 'ink') await loadInkStyles().catch(() => undefined)")
  })
  it('the reciter has the thin ring of «القرّاء», not the ornate one; without the switch the line folds to the one it was', () => {
    expect(read('web/src/v2/reading/NowPlaying.tsx')).toContain("{import.meta.env.VITE_ART_KIT === 'on' && !(import.meta.env.VITE_THEME_INK === 'on' && ink) ? (")
  })
  it('a print by night: its first paper is the night’s in «حبر», in the page, its two previews and the key of its colours', () => {
    const night = "import.meta.env.VITE_THEME_INK === 'on' && inkNight && prefs.paper === 'cream'"
    expect(read('web/src/quran/mushaf/MushafReader.tsx').split(night)).toHaveLength(4)
    expect(read('web/src/quran/mushaf/MushafSheets.tsx').split(`prefs.paper === 'night' || (${night})`)).toHaveLength(4)
  })
})

describe('the two pages by the newer boards of 24 December (islamic-art-1224/screens)', () => {
  it('the frame round the Quran’s reading: one gold line in the lines’ own margin, still behind the ayat, the page’s one ornament; the bar has no line of its own', () => {
    const css = rules(read(READ))
    const of = (end: string) => Object.fromEntries(css.find(({ sel }) => sel === `${P} ${end}`)!.decl)
    expect([of('.rdf').left, of('.rdf').right, of('.rdf')['pointer-events']]).toEqual(['8px', '8px', 'none'])
    expect(of('.rdf > i').border).toBe('1px solid var(--gold)')
    // the ayat are gone 4 points past --rdr-over (quran/read/read.css): under the rosette's foot, 26 + 17 below the bar
    expect(of('.scroll.is-reading[data-bars]')['--rdr-over']).toBe('calc(var(--rdr-bar, 57px) + 41px)')
    expect(read('web/src/quran/read/read.css')).toContain('transparent calc(var(--rdr-over) + 4px)')
    expect(read('web/src/theme/reader/FrameInk.tsx')).toMatch(/const UNDER = 26\nconst OVER = 10\nconst AWAY = 4/)
    expect(of('.rdr-top')['--rdr-line']).toBe('transparent')
    expect(css.some(({ sel }) => /\.sura-head::before/.test(sel))).toBe(false)
  })
  it('its rosette alone, a picture of its own cut from the divider, kept offline too; the sura’s name in a cartouche that takes no room, so no line of the Quran moves for it', () => {
    const css = rules(read(READ))
    const of = (end: string) => Object.fromEntries(css.find(({ sel }) => sel === `${P} ${end}`)!.decl)
    expect(of('.rdf > b').background).toBe("url('../kit/art/rosette.webp') center / auto 34px no-repeat")
    const art = fs.readFileSync(path.join(ROOT, 'web/src/theme/kit/art/rosette.webp'))
    expect(art.toString('ascii', 0, 4) + art.toString('ascii', 8, 12)).toBe('RIFFWEBP')
    expect(read('web/vite.config.ts')).toContain(".concat(env.VITE_THEME_INK === 'on' ? INK_ART : [])")
    expect(read('docs/COMPONENTS.csv')).toMatch(/^asset,Illumination rosette \(rosette\.webp\),scripts\/art\/divider-cuts\.py/m)
    // the name's own box and what is under it, as before the cartouche
    const name = of('.is-reading .sura-head-name')
    expect([name['font-size'], name['line-height'], name.height, name.padding, name.position]).toEqual(['2.125rem', '3.28125rem', 'auto', '0', 'relative']) // (2.625rem × 1.25)
    expect([of('.is-reading .sura-meta')['margin-top'], of('.is-reading .sura-meta').position]).toEqual(['-10px', 'relative'])
    const car = of('.is-reading .sura-head-name::before')
    expect([car.position, car['pointer-events'], car.width, car.height, car.background]).toEqual(['absolute', 'none', '18.75rem', '3.5rem', 'var(--gold)'])
    // the ink's own middle in it (theme/reader/FrameInk.tsx), given back by the drawing, which stays
    expect([name.top, name.left]).toEqual(['calc(0px - var(--car-y, 0px))', 'calc(0px - var(--car-x, 0px))'])
    expect(car.transform).toBe('translate(calc(-50% + var(--car-x, 0px)), calc(-50% + var(--car-y, 0px)))')
    expect(read('web/src/theme/reader/FrameInk.tsx')).toContain("import { afterFonts, inkBox } from '../../v2/ink-centre'")
  })
  it('«رمضان»: in a build with the occasions’ look what is left stands in the night mihrab, drawn once for both looks; without it the arc on the page', () => {
    const own = read('web/src/theme/ramadan/RamadanInk.tsx')
    expect(own).toContain("const Mihrab = import.meta.env.VITE_OCC_LANTERNS === 'on' ? lazy(() => import('../../v2/occasions-art/RamadanMihrab').then((m) => ({ default: m.Mihrab }))) : null")
    expect(own).toContain('{Mihrab && at && <Arch v={v} />}')
    expect(own).toContain('{!Mihrab && at && (')
    expect(read('web/src/v2/occasions-art/RamadanMihrab.tsx')).toContain('export function Mihrab({ v }: { v: RamadanView }) {')
  })
})
