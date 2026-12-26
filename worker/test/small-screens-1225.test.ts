// The words of the settings and of the reading options whole on the smallest phones, in every language (CLAUDE.md §8 «لا تلاصق ولا
// قص»; the row 4.3 of the delivery's table). What is drawn is measured in e2e/new-screens-langs-1225.spec.ts, in the 32 languages at
// 320, 375 and 390; here, the rules it stands on, and the digits of the words we write.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { DIGITS } from '../../web/src/i18n/digits'
import { INTERFACE_LANGS } from '../../shared/langs'

const SRC = path.resolve(import.meta.dirname, '../../web/src')
const read = (f: string) => fs.readFileSync(path.join(SRC, f), 'utf8')
/** One rule's declarations, by its selector as it is written. */
const rule = (css: string, sel: string) => {
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const at = bare.split('}').find((r) => r.split('{')[0].trim().replace(/\s+/g, ' ') === sel)
  return (at?.split('{')[1] ?? '').replace(/\s+/g, ' ').trim()
}

describe('a word is never wider than the box it stands in', () => {
  it('the reading options: a row’s name and its value each keep their longest word, and part only where the two do not stand on one line', () => {
    const css = read('quran/read/read.css')
    expect(rule(css, '.rdr-row.has-value')).toBe('flex-wrap: wrap; row-gap: 4px;')
    expect(rule(css, '.has-value > .rdr-row-main, .has-value > .rdr-row-value')).toBe('flex: 1 1 0; min-width: min-content; max-width: max-content;')
    expect(read('quran/read/ReaderParts.tsx')).toContain("className={x.value ? 'rdr-row has-value' : 'rdr-row'}")
  })

  it('the buttons at the settings’ foot: a column holds its longest word, whole, and one column where two do not fit', () => {
    const css = read('components/settings-fit.css')
    expect(rule(css, '.actions.is-whole')).toBe('grid-template-columns: repeat(2, minmax(min-content, 1fr));')
    expect(rule(css, '.actions.is-whole.is-one')).toBe('grid-template-columns: minmax(0, 1fr);')
    // (larger-text.css lets every button break its words anywhere: a column would then be as narrow as one letter)
    expect(rule(css, '.actions.is-whole .btn')).toBe('overflow-wrap: break-word;')
    // but in the one column that is all the phone has, at 200 % («конфиденциальности» at 320): broken, not out of its button
    expect(rule(css, '.actions.is-whole.is-one .btn')).toBe('overflow-wrap: anywhere;')
    expect(read('components/Sheets.tsx').match(/<Actions>/g)).toHaveLength(1)
  })

  it('the adhan’s three choices beside each prayer, and the builder’s entry at 320', () => {
    const css = read('components/settings-fit.css')
    expect(rule(css, '.adhan-simple .segmented')).toBe('flex-wrap: wrap; row-gap: 10px;')
    expect(rule(css, '.adhan-simple .segmented button')).toBe('flex: 1 1 0; min-width: min-content; max-width: max-content;')
    expect(read('native/AdhanSettings.tsx')).toContain('className="row adhan-simple"')
    expect(css).toMatch(/@media \(max-width: 340px\) \{\s*\.v2-build-entry \{\s*padding: 20px 12px;\s*\}\s*\.v2-build-row \{\s*gap: 8px;/)
    // read with the settings' sheet and with their page (its alerts hold the adhan's rows), never at the first screen (boot-css-listed-1225)
    for (const f of ['native/AdhanSettings.tsx', 'components/Actions.tsx']) expect(read(f), f).toContain('settings-fit.css')
  })
})

describe('the words of the lists and titles, whole in the 32 languages (the scan of 26 December 2026)', () => {
  it('the muezzins: the name and the mosque keep their longest word, and «استمع» goes under them where the two do not stand side by side', () => {
    const css = read('components/settings-fit.css')
    expect(rule(css, '.sound-row.is-muezzin')).toBe('flex-wrap: wrap; justify-content: flex-end;')
    expect(rule(css, '.sound-row.is-muezzin > .muezzin-pick')).toBe('flex: 1 1 0; min-width: min-content;')
    expect(rule(css, '.sound-row.is-muezzin > .muezzin-pick > .muezzin-text')).toMatch(/^max-width: calc\(100vw - \d+px\); overflow-wrap: break-word;$/)
    const tsx = read('native/AdhanSettings.tsx')
    expect(tsx.match(/className="sound-row is-muezzin"/g)).toHaveLength(2)
    expect(tsx.match(/className="sound-pick muezzin-pick"/g)).toHaveLength(2)
  })
  it('a page’s title: drawn smaller where a word is wider than the head, measured without the head’s own padding', () => {
    for (const f of ['v2/daily/Screen.tsx', 'v2/occasions-art/RamadanMihrab.tsx']) expect(read(f), f).toMatch(/<h1 key=\{[\w.]+\} ref=\{wholeWords\}>/)
    expect(rule(read('v2/daily/today.css'), '.dt-head h1')).toContain('min-width: 0;')
    expect(read('styles/larger-text.css')).not.toContain('.dt-head h1')
    expect(read('v2/longest-word.ts')).toContain('const room = el.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0)')
  })
  it('a name with a long word has its place to break, a soft hyphen, and no other mark', () => {
    // (a pack is a table of tables: every text in it, however deep)
    const texts = (x: unknown, at: string): [string, string][] => (typeof x === 'string' ? [[at, x]] : x && typeof x === 'object' ? Object.entries(x).flatMap(([k, v]) => texts(v, `${at}.${k}`)) : [])
    let broken = 0
    for (const l of INTERFACE_LANGS) {
      const f = path.join(SRC, 'i18n/packs', `${l}.json`)
      if (!fs.existsSync(f)) continue
      for (const [k, v] of texts(JSON.parse(fs.readFileSync(f, 'utf8')), l))
        if (v.includes('\u00ad')) {
          broken++
          // between two letters, wherever it stands
          for (const part of v.matchAll(/\u00ad/g)) expect(`${v.slice(Math.max(0, part.index - 3), part.index)}|${v.slice(part.index + 1, part.index + 2)}`, k).toMatch(/\p{L}\p{M}*\|\p{L}/u)
        }
    }
    expect(broken).toBeGreaterThan(14)
  })
  it('two credits one under the other, a word alone in its button, and the answer’s last part with no card of its own', () => {
    expect(rule(read('v2/daily/tools.css'), '.dhikr-hisn .src a')).toContain('padding: 4px 0;')
    expect(rule(read('v2/hadith/hadith.css'), '.hd-fold.is-word')).toBe('justify-content: center;')
    expect(rule(read('v2/answer/answer.css'), '.v2-more-help')).toBe('align-items: flex-start; padding: 8px 0 0; border-width: 1px 0 0; border-radius: 0;')
  })
})

describe('the foot of the library, of the tools’ pages and of «عن التطبيق», and the space over a row of buttons', () => {
  it('they reach the phone’s bottom edge, their room under the floating bar grown by the home indicator’s; a sura being read does not', () => {
    expect(rule(read('styles/v2-shell.css'), '.has-v2-nav .scroll.reader:not(.is-reading), .has-v2-nav .tool.scroll, .has-v2-nav main.page')).toBe(
      'margin-bottom: calc(-1 * env(safe-area-inset-bottom)); padding-bottom: calc(var(--v2-nav-h, 60px) + 44px + env(safe-area-inset-bottom));',
    )
  })
  it('a row of buttons stands as far from the words over it as its buttons from each other', () => {
    const css = read('v2/daily/today.css')
    expect(rule(css, '.dt-body + .dt-btn-row')).toBe('margin-top: 10px;')
    expect(rule(css, '.dt-btn-row')).toContain('gap: 10px;')
  })
})

describe('the Ramadan table’s first view stands whole (daily/ramadan/narrow.ts)', () => {
  it('narrow, the fast’s title has two lines, and on the smallest phones its columns are closer', () => {
    const css = read('v2/occasions-art/ramadan-mihrab.css')
    expect(rule(css, '.rmh .rm-table[data-narrow] thead th:last-child')).toBe('white-space: normal;')
    expect(css).toMatch(/@media \(max-width: 340px\) \{\s*\.rmh \.rm-table\[data-narrow\] th,\s*\.rmh \.rm-table\[data-narrow\] td \{\s*padding-left: 4px;\s*padding-right: 4px;/)
    expect(read('v2/occasions-art/RamadanMihrab.tsx')).toContain('data-narrow={narrow || undefined}')
  })
})

describe('the interface’s faces (main.tsx)', () => {
  it('are asked for with the first drawing, never before the language’s own words, which it waits for', () => {
    const main = read('main.tsx')
    const at = main.indexOf('document.fonts?.load(')
    expect(at).toBeGreaterThan(main.indexOf('const start = () =>'))
    expect(at).toBeLessThan(main.indexOf('createRoot('))
    expect(main.indexOf('document.fonts', at + 1)).toBe(-1)
  })
})

describe('the digits of the words we write (0072-add152: each language’s own)', () => {
  const files: string[] = []
  const walk = (d: string) => {
    for (const f of fs.readdirSync(path.join(SRC, d), { withFileTypes: true })) {
      const p = path.join(d, f.name)
      if (f.isDirectory()) walk(p)
      else if (/\.(ts|tsx|json)$/.test(f.name)) files.push(p)
    }
  }
  walk('.')
  it('Urdu, Persian and Pashto tables hold no Arabic digit (٢٦ for ۲۶)', () => {
    const langs = new Set<string>(INTERFACE_LANGS)
    const arab = new RegExp(`[${DIGITS.arab}]`)
    const hits: string[] = []
    let seen = 0
    for (const f of files) {
      let lang = ''
      read(f)
        .split('\n')
        .forEach((line, i) => {
          const m = line.match(/^\s*["']?([a-z]{2})["']?\s*:\s*[{["'`(]/)
          if (m && langs.has(m[1])) lang = m[1]
          if (!['ur', 'fa', 'ps'].includes(lang) || /^\s*(\/\/|\*|\/\*)/.test(line)) return
          seen++
          if (arab.test(line)) hits.push(`${f}:${i + 1}: ${line.trim().slice(0, 120)}`)
        })
    }
    expect(seen).toBeGreaterThan(1000)
    expect(hits).toEqual([])
  })
})
