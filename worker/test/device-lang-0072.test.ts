// Add-on 0072-add160 §ج1 (chosen by the coordinator on Talal's behalf, add-on 0072-add163 §٧): on the first open, with
// nothing saved, the phone's language when it is one of the app's 32; else Arabic in an Arabic-speaking region and
// English elsewhere. The welcome page itself is untouched (web/e2e/v2-0072-first-screen-lock.spec.ts); a saved
// language always wins (web/src/settings.ts reads firstRunLanguage only when nothing is saved).
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { ARAB_REGIONS, firstRunLanguage, inArabRegion, regionOf } from '../../web/src/v2/lang/first-run'
import { INTERFACE_LANGS, LANG_REGISTRY } from '../../shared/langs'

const ROOT = path.resolve(import.meta.dirname, '../..')

describe('the first open: the choice table', () => {
  // [device tags, time zone, expected interface, expected content]
  const TABLE: [string[], string | undefined, string, string][] = [
    [['ar-SA'], 'Asia/Riyadh', 'ar', 'ar'],
    [['ur-PK'], 'Asia/Karachi', 'ur', 'ur'],
    [['fr-FR'], 'Europe/Paris', 'fr', 'fr'],
    [['de-DE'], 'Europe/Berlin', 'de', 'de'],
    [['ja-JP'], 'Asia/Tokyo', 'ja', 'ja'],
    [['es-MX'], 'America/Mexico_City', 'es', 'es'],
    // one of the 32 wins over the region
    [['fr-MA'], 'Africa/Casablanca', 'fr', 'fr'],
    [['en-AE'], 'Asia/Dubai', 'en', 'en'],
    [['zh-Hans-CN'], 'Asia/Shanghai', 'zh', 'zh'],
    [['fil-PH'], 'Asia/Manila', 'tl', 'tl'],
    [['ckb-IQ'], 'Asia/Baghdad', 'ku', 'ku'],
    [['in-ID'], 'Asia/Jakarta', 'id', 'id'],
    [['uz-Latn-UZ'], 'Asia/Tashkent', 'uz', 'uz'],
    // not one of the 32: the region decides
    [['nl-NL'], 'Europe/Amsterdam', 'en', 'nl'], // Dutch has the meanings alone (add-on 0072-add62 §2): kept, in English
    [['nl-EG'], 'Africa/Cairo', 'ar', 'ar'],
    [['nl'], 'Africa/Cairo', 'ar', 'ar'], // no region in the tag: the time zone
    [['nl'], 'Europe/Amsterdam', 'en', 'nl'],
    [['nl-NL'], 'Africa/Cairo', 'en', 'nl'], // the device's region setting before where its clock is
    [['ko-KR'], 'Asia/Seoul', 'en', 'ko'], // Korean's meanings since add216 §1: English interface, ko content (decision 239 (أ))
    [['ko-SA'], 'Asia/Riyadh', 'ar', 'ar'],
    [['he-IL'], 'Asia/Jerusalem', 'en', 'en'],
    [['nl', 'ar-EG'], undefined, 'ar', 'ar'], // the first tag with a region
    // nothing known: English
    [[], undefined, 'en', 'en'],
  ]
  for (const [tags, tz, lang, content] of TABLE) {
    it(`${JSON.stringify(tags)} in ${tz ?? 'no zone'} → ${lang} (${content})`, () => {
      expect(firstRunLanguage(tags, tz)).toEqual({ lang, content })
    })
  }
  it('every one of the 32 opens in itself, in any region', () => {
    expect(INTERFACE_LANGS.length).toBe(32)
    for (const l of LANG_REGISTRY) {
      expect(firstRunLanguage([`${l.tag}-SA`], 'Asia/Riyadh')).toEqual({ lang: l.code, content: l.code })
      expect(firstRunLanguage([l.tag], 'Europe/Amsterdam')).toEqual({ lang: l.code, content: l.code })
    }
  })
  it('the Arabic-speaking regions: the 22 of the Arab League', () => {
    expect(ARAB_REGIONS.size).toBe(22)
    expect(regionOf('nl-EG')).toBe('EG')
    expect(regionOf('zh-Hans-CN')).toBe('CN')
    expect(regionOf('es-419')).toBeNull()
    expect(regionOf('en')).toBeNull()
    expect(inArabRegion(['en'], 'Asia/Riyadh')).toBe(true)
    expect(inArabRegion(['en'], 'Europe/London')).toBe(false)
    expect(inArabRegion(undefined, undefined)).toBe(false)
  })
})

describe('the first open: where it is read', () => {
  const settings = fs.readFileSync(path.join(ROOT, 'web/src/settings.ts'), 'utf8')
  it('only when nothing is saved, with the phone\'s time zone', () => {
    expect(settings).toMatch(/if \(!saved\) stored = \{ \.\.\.stored, \.\.\.firstRunLanguage\([^\n]*deviceTimeZone\(\)\) \}/)
  })
})
