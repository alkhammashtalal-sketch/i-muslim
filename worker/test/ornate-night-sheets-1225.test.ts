// A sheet opened from a page of «مزخرف» by night (25 December 2026; found while the ink council's fourth round was worked on). A page that
// carries the light of its time gives its words the night's ink on the page's own box, as custom properties; a sheet
// (components/Sheet.tsx, v2/answer/SourceSheets.tsx) is drawn inside that box and inherits them, while its ground is the app's own
// paper by night as by day: cream on ivory, 1.1 to 1.7:1, in the sheets of the times, the goals, the mosques, Ramadan and a name, and in
// a source's over the adhkar's reading mode (whose own sheet is a lapis one). So each such page gives its sheets the day's ink back, as
// the older times page did (v2/daily/times-light.css). What a phone paints is web/e2e/ink-screens-1224.spec.ts's, test 41.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(import.meta.dirname, '../..')
const SRC = path.join(ROOT, 'web/src')
const sheets = (fs.readdirSync(SRC, { recursive: true }) as string[]).filter((f) => f.endsWith('.css')).map((f) => f.split(path.sep).join('/'))
type Rule = { file: string; sel: string; decl: Record<string, string> }
const rules: Rule[] = sheets.flatMap((file) =>
  [...fs.readFileSync(path.join(SRC, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, sel, decl]) =>
    sel
      .replace(/\s+/g, ' ')
      .replace(/"/g, "'")
      .split(/,(?![^(]*\))/)
      .map((x) => ({ file, sel: x.trim(), decl: Object.fromEntries(decl.split(';').map((d) => [d.slice(0, d.indexOf(':')).trim(), d.slice(d.indexOf(':') + 1).replace(/\s+/g, ' ').trim()])) })),
  ),
)
/** A selector's declarations in a sheet, the last said last. */
const says = (file: string, sel: string) => Object.assign({}, ...rules.filter((r) => r.file === file && r.sel === sel).map((r) => r.decl)) as Record<string, string>
const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const ratio = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}
/** The two grounds of a sheet, in every look but «حبر»: its paper, and the white of its cards (styles/tokens.css). */
const tokens = says('styles/tokens.css', ':root')
const GROUNDS = [tokens['--bg'], tokens['--card']]

/** The pages that write their words in the paper's colour by night, and the rule that gives their sheets the day's ink. */
const HAVE = {
  '.pe': ['v2/polish/empty/premium-empty.css', ".pe[data-light='night'] dialog"],
  '.nc': ['v2/daily/names/time-light.css', ".nc[data-light='night'] dialog"],
  '.fx': ['v2/daily/adhkar/focus/focus.css', ".fx[data-light='night'] dialog:not(.fx-sheet)"],
  '.dt-lit': ['v2/daily/times-light.css', '.dt-lit[data-light] dialog'],
} as const
/** And those that need none, each with why. */
const NONE = {
  '.jr': 'the first opening’s page opens no sheet',
  '.sura': 'the reading’s sheets stand beside the text, on the shell (quran/SuraView.tsx)',
  '.reader-state': 'the same',
  '.rdr-top': 'the same',
  '.rdr-foot': 'the same',
  '.lp': 'the lessons’ one sheet, the cards’, is put in <body> (v2/cards/LazyCardsSheet.tsx)',
  '.sp': 'the settings’ sheets come after the page’s <main> (v2/polish/settings/SettingsPremium.tsx)',
} as const

describe('a sheet opened by night from a page of «مزخرف»', () => {
  it('is in the day’s ink on every page that writes its own words in the paper’s colour', () => {
    const lit = rules.filter((r) => !r.file.startsWith('theme/') && r.sel.includes("[data-light='night']"))
    const value = (r: Rule, name: string): string => {
      const v = r.decl[name] ?? ''
      const inner = v.match(/^var\((--[\w-]+)\)$/)?.[1]
      return inner ? value(r, inner) : v
    }
    const pale = lit.filter((r) => /^#[0-9a-f]{6}$/i.test(value(r, '--text')) && lum(value(r, '--text')) > 0.5)
    const pages = [...new Set(pale.map((r) => r.sel.match(/(\.[\w-]+)\[data-light='night'\]/)![1]))].sort()
    expect(pages).toEqual([...Object.keys(HAVE), ...Object.keys(NONE)].sort())
  })
  it.each(Object.entries(HAVE))('%s: every ink of a sheet’s words 4.5 and over on its paper and on its white', (_, [file, sel]) => {
    const own = says(file, sel)
    const of = (name: string): string => {
      const v = own[name] ?? tokens[name]
      const inner = v?.match(/^var\((--[\w-]+)\)$/)?.[1]
      return inner ? of(inner) : v
    }
    expect(own['--text'], 'the sheet has its own ink').toBeTruthy()
    for (const name of ['--text', '--muted', '--gold-dark', '--azure', '--primary', ...Object.keys(own).filter((k) => /^--(pe-(ink|muted|lapis|gold-d|green)|nc-ink)$/.test(k))])
      for (const ground of GROUNDS) expect(ratio(of(name), ground), `${name} ${of(name)} on ${ground}`).toBeGreaterThanOrEqual(4.5)
  })
  it('the settings’ sheets are after the page’s own box, and the cards’ is in <body>', () => {
    const page = fs.readFileSync(path.join(SRC, 'v2/polish/settings/SettingsPremium.tsx'), 'utf8')
    const end = page.lastIndexOf('</main>')
    expect(end).toBeGreaterThan(0)
    for (const x of ['<PinSheet', '<Sheet']) expect(page.indexOf(x), x).toBeGreaterThan(end)
    expect(fs.readFileSync(path.join(SRC, 'v2/cards/LazyCardsSheet.tsx'), 'utf8')).toMatch(/createPortal\([\s\S]*document\.body,\s*\)/)
  })
  it('«حبر» keeps its own colours in a name’s sheets', () => {
    const ink = says('theme/names/name-ink.css', '.nci .nc[data-light] dialog')
    for (const name of Object.keys(says(HAVE['.nc'][0], HAVE['.nc'][1])).filter((k) => /^--(text|muted|gold|gold-dark|primary|azure|border|hairline)$/.test(k))) expect(ink[name], name).toBe('inherit')
  })
})
