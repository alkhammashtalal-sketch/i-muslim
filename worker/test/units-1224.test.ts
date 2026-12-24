// Distances and sizes in the language's own words: the engine has no Central Kurdish unit at all («١٢ km»), and the short
// megabyte is «MB» in Urdu, Persian and Pashto, Latin letters inside an Arabic-script line (CLAUDE.md §8). The hours and
// minutes of the same fault (U4) are in suhoor-148.test.ts and spoken-time-1224.test.ts.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { INTERFACE_LANGS } from '../../shared/langs'
import type { Lang } from '../../shared/api'
import { registerPack, type Pack } from '../../web/src/i18n/pack-core'
import { numberLocale } from '../../web/src/i18n/digits'
import { unitText, type Unit } from '../../web/src/i18n/units'
import { sizeLabel } from '../../web/src/native/offline-data'
import { formatBytes } from '../../web/src/quran/downloads'
import { distanceText } from '../../web/src/v2/daily/format'
import { QIRAAT } from '../../web/src/quran/qiraat-strings'

for (const l of ['fa', 'ps', 'ku'] as const) registerPack(l, JSON.parse(fs.readFileSync(path.join(__dirname, `../../web/src/i18n/packs/${l}.json`), 'utf8')) as Pack)

const UNITS: Unit[] = ['meter', 'kilometer', 'megabyte', 'gigabyte']
const ARABIC_SCRIPT = ['ar', 'ur', 'fa', 'ps', 'ku'] as Lang[]

describe('a number with its unit', () => {
  it('no Latin letter in the five languages of the Arabic script, short or long, one or many', () => {
    for (const l of ARABIC_SCRIPT)
      for (const u of UNITS)
        for (const d of ['short', 'long'] as const)
          for (const n of [1, 2, 5, 12, 45, 790]) {
            const s = unitText(n, u, l, d)
            expect(s, `${l} ${u} ${d}`).not.toMatch(/[A-Za-z]/)
            expect(s.replace(/[\p{Nd}\p{P}\s]/gu, '').length, `${l} ${u} ${d}: ${s}`).toBeGreaterThan(0)
          }
  })

  it('in every other language the engine’s own words, letter for letter', () => {
    for (const l of INTERFACE_LANGS.filter((x) => !ARABIC_SCRIPT.includes(x as Lang)))
      for (const u of UNITS) expect(unitText(12, u, l), `${l} ${u}`).toBe(new Intl.NumberFormat(numberLocale(l), { style: 'unit', unit: u, unitDisplay: 'short' }).format(12))
  })

  it('the places that show one: a distance, a download, the meanings’ file, the readings’ file', () => {
    for (const l of ARABIC_SCRIPT) {
      for (const s of [distanceText(420, l), distanceText(3400, l), formatBytes(90e6, l), formatBytes(1.2e9, l), sizeLabel(6_612_345, l), QIRAAT[l].sizeNote.replace('{mb}', '')]) expect(s, l).not.toMatch(/[A-Za-z]/)
    }
    expect(distanceText(3400, 'ar')).toBe('٣٫٤ كم')
    expect(formatBytes(90e6, 'ar')).toBe('٩٠ م.ب')
  })
})
