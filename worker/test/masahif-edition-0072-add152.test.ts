// add-on 0072-add152 §3 أ3: in «المصاحف», the other riwayat's rows named their edition from the data's English `latn`
// («the Complex's computer font, version 1.0») in Bengali and every other language but Arabic and Urdu. The row now
// takes DISPLAY.mushafEdition in the reader's language, as «الخط والحجم» does, with the version in the language's digits.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { DISPLAY } from '../../web/src/v2/reading/display-strings'
import { digitsIn } from '../../web/src/i18n/digits'
import { fmt } from '../../web/src/quran/format'

const ROOT = path.resolve(import.meta.dirname, '../..')
const LANGS = ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'] as const

describe('«المصاحف»: the edition line of the other riwayat', () => {
  it('reads DISPLAY.mushafEdition, never the English latn', () => {
    const src = fs.readFileSync(path.join(ROOT, 'web/src/quran/mushaf/MushafSheets.tsx'), 'utf8')
    expect(src).not.toMatch(/m\.edition\.latn/)
    expect(src).toMatch(/fmt\(DISPLAY\[lang\]\.mushafEdition, \{ v: digitsIn\(m\.version, lang\) \}\)/)
  })
  it('has the edition in every language, Bengali in its own words and digits', () => {
    for (const l of LANGS) expect(DISPLAY[l].mushafEdition, l).toContain('{v}')
    for (const l of LANGS.filter((x) => x !== 'en')) expect(DISPLAY[l].mushafEdition, l).not.toBe(DISPLAY.en.mushafEdition)
    const bn = fmt(DISPLAY.bn.mushafEdition, { v: digitsIn('1.0', 'bn') })
    expect(bn).not.toMatch(/[A-Za-z]/)
    expect(bn).toContain('১.০')
  })
})
