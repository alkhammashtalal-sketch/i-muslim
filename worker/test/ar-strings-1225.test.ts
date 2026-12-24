// The reading critic's list on the interface's Arabic (24 and 25 December): what a rule keeps, not each word of it.
//   1. the time since a bookmark or a saved answer: the noun by its number, in the platform's own words;
//   2. how many languages the interface has: one sentence, in «عن التطبيق» and on the site's languages page, its number the list's;
//   3. the public pages: no note of the team's and no name of one of them;
//   4. the site's Arabic, kept twice: the same words in both.
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { STRINGS } from '../../web/src/i18n'
import { READING } from '../../web/src/v2/reading/strings'
import { arabicDigits, numFmt } from '../../web/src/quran/format'
import { WORLD_LANGS } from '../../shared/world-langs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')

describe('the time since: «قبل يومين», never «قبل ٢ أيام»', () => {
  beforeEach(() => void vi.useFakeTimers({ now: new Date(2026, 11, 25, 12) }))
  afterEach(() => void vi.useRealTimers())
  const at = (days: number) => new Date(2026, 11, 25 - days, 9).toISOString()
  it('the Arabic noun follows its number; the other languages as they were', async () => {
    const { whenLabel } = await import('../../web/src/v2/reading/ui')
    const ar = (days: number) => whenLabel(at(days), READING.ar, arabicDigits, 'ar')
    expect([0, 1, 2, 3, 10, 11, 13].map(ar)).toEqual(['اليوم', 'أمس', 'قبل يومين', 'قبل ٣ أيام', 'قبل ١٠ أيام', 'قبل ١١ يومًا', 'قبل ١٣ يومًا'])
    expect([14, 21, 77, 700].map(ar)).toEqual(['قبل أسبوعين', 'قبل ٣ أسابيع', 'قبل ١١ أسبوعًا', 'قبل ١٠٠ أسبوع'])
    const en = (days: number) => whenLabel(at(days), READING.en, numFmt('en'), 'en')
    expect([0, 1, 2, 13, 14, 77].map(en)).toEqual(['Today', 'Yesterday', '2 days ago', '13 days ago', '2 weeks ago', '11 weeks ago'])
  })
})

describe('the languages of the interface: one sentence in two places', () => {
  const n = WORLD_LANGS.length
  const AR = `واجهة التطبيق بـ${new Intl.NumberFormat('ar-u-nu-arab').format(n)} لغة: العربية والإنجليزية بمراجعة بشرية، والباقي ترجمة آلية، وما لم يُترجم منه بعد يظهر بالإنجليزية.`
  const EN = `The interface is in ${n} languages: Arabic and English are reviewed by people, the others are machine translations, and what is not translated yet shows in English.`
  it('«عن التطبيق» opens its paragraph with it, and the site’s page its list', () => {
    expect(STRINGS.ar.aboutLanguages.startsWith(`${AR} `)).toBe(true)
    expect(STRINGS.en.aboutLanguages.startsWith(`${EN} `)).toBe(true)
    expect(read('site/public/languages.html')).toContain(`<p class="lg-total">${AR}</p>`)
    expect(read('site/public/en/languages.html')).toContain(`<p class="lg-total">${EN}</p>`)
  })
  it('the other eight of the ten say the same number', () => {
    for (const l of ['ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'] as const) {
      const digits = STRINGS[l].aboutLanguages.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
      expect(digits.match(/\d+/)?.[0], l).toBe(String(n))
    }
  })
  it('the site’s list has every one of them but Arabic', () => {
    for (const f of ['site/public/languages.html', 'site/public/en/languages.html']) expect(read(f).match(/<li><span class="lg-n(ative|ame)"/g), f).toHaveLength(n - 1)
  })
})

describe('what is public', () => {
  it('no note to the team and no name of one of them on /verify, on the site or in the lessons', () => {
    const site = fs.readdirSync(path.join(ROOT, 'site/public'), { recursive: true, encoding: 'utf8' }).filter((f) => /\.(html|js|json)$/.test(f)).map((f) => `site/public/${f}`)
    for (const f of ['web/src/verify/data.json', 'web/src/verify/strings.ts', ...site]) expect(read(f), f).not.toMatch(/طلال|سالم الخديدي|لم يقرر/)
    for (const l of ['prayer', 'wudu', 'hajj']) expect(read(`web/src/lessons/${l}/lesson.js`), l).not.toMatch(/لاعتماد طلال|Talal’s approval/)
  })
  it('app.js says word for word what i18n/ar.json says', () => {
    const js = read('site/public/app.js')
    const at = js.indexOf('{"dir":"rtl","name":"العربية"')
    expect(at).toBeGreaterThan(0)
    // the object's end: its braces counted outside its texts
    let depth = 0
    let end = at
    for (let inText = false; end < js.length; end++) {
      const c = js[end]
      if (inText) {
        if (c === '\\') end++
        else if (c === '"') inText = false
      } else if (c === '"') inText = true
      else if (c === '{') depth++
      else if (c === '}' && --depth === 0) break
    }
    expect(JSON.parse(js.slice(at, end + 1))).toEqual(JSON.parse(read('site/public/i18n/ar.json')))
  })
})
