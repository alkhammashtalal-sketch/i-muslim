// The unit's word in Kurdish on Android (review-unit-sizes-1224): its web view has no Central Kurdish, so the numbers are
// Iraqi Arabic's (digits.ts) and the engine's word with them was Arabic, «٣٫٤ كم», «٤٢٠ مترًا», «٩٠ م.ب». The engine is
// this one with those languages taken out of it, on phones in five languages.
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Pack } from '../../web/src/i18n/pack-core'

const LACK = /^(ckb|ku|ps|yo|ha|so|bs)\b/
const real = { NumberFormat: Intl.NumberFormat, DateTimeFormat: Intl.DateTimeFormat, PluralRules: Intl.PluralRules }
/** An Intl constructor as the web view has it: a language it lacks is written in the phone's own. */
function lacking<T extends { supportedLocalesOf(l: string | string[]): string[]; prototype: object }>(R: T, phone: string): T {
  const f = function (l?: string | string[], o?: unknown) {
    const tag = Array.isArray(l) ? l[0] : l
    return new (R as unknown as new (l: string, o: unknown) => object)(!tag || LACK.test(tag) ? phone : tag, o)
  } as unknown as T
  f.supportedLocalesOf = (l) => R.supportedLocalesOf([l].flat().filter((x) => !LACK.test(x)))
  f.prototype = R.prototype
  return f
}
afterEach(() => void Object.assign(Intl, real))

describe('Kurdish where the engine has no Kurdish', () => {
  it('its own words with Arabic digits, whatever the phone’s language', async () => {
    for (const phone of ['en-US', 'ar-SA', 'fr-FR', 'de-DE', 'ru-RU']) {
      Object.assign(Intl, { NumberFormat: lacking(real.NumberFormat, phone), DateTimeFormat: lacking(real.DateTimeFormat, phone), PluralRules: lacking(real.PluralRules, phone) })
      vi.resetModules()
      const { registerPack } = await import('../../web/src/i18n/pack-core')
      registerPack('ku', JSON.parse(fs.readFileSync(path.join(__dirname, '../../web/src/i18n/packs/ku.json'), 'utf8')) as Pack)
      const { distanceText } = await import('../../web/src/v2/daily/format')
      const { formatBytes } = await import('../../web/src/quran/downloads')
      const { sizeLabel } = await import('../../web/src/native/offline-data')
      expect(distanceText(3400, 'ku'), phone).toBe('٣٫٤\u00a0کیلۆمەتر')
      expect(distanceText(420, 'ku'), phone).toBe('٤٢٠\u00a0مەتر')
      expect(formatBytes(90e6, 'ku'), phone).toBe('٩٠\u00a0مێگابایت')
      expect(formatBytes(1.2e9, 'ku'), phone).toMatch(/گیگابایت$/)
      expect(sizeLabel(6_612_345, 'ku'), phone).toMatch(/مێگابایت$/)
      // Arabic itself, which the engine has, is as it was
      expect(distanceText(3400, 'ar'), phone).toBe('٣٫٤ كم')
      Object.assign(Intl, real)
    }
  })
})
