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
