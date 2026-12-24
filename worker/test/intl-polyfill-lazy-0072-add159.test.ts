// The FormatJS polyfill is loaded only where it is needed (add-on 0072-add159): for Pashto, Hausa, Somali or Bosnian,
// when Intl.DateTimeFormat.supportedLocalesOf (or a stub's «M11») says the engine lacks the language; never for
// Arabic, English, Urdu or any other language, nor on an engine that has the four (Safari, Node). The polyfill and its
// data are chunks apart from the main one, awaited with the language's strings before its first screen.
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'

const installIntl = vi.fn(async () => undefined)
vi.mock('../../web/src/i18n/intl-polyfill-load', () => ({ installIntl }))

const { ensureIntl, intlNeeds, POLYFILL_LANGS } = await import('../../web/src/i18n/intl-polyfill')
const { numberLocale } = await import('../../web/src/i18n/digits')

const WEB = path.resolve(import.meta.dirname, '../../web')
const read = (p: string) => fs.readFileSync(path.join(WEB, p), 'utf8')

/** An engine like Chrome's: the four not listed but Bosnian, whose dates are a stub («M11»). */
function chromeLike(): typeof Intl {
  const Real = Intl.DateTimeFormat
  const missing = (l: string) => ['ps', 'ha', 'so'].includes(l.split('-')[0])
  const DTF = function (locales?: string | string[], options?: Intl.DateTimeFormatOptions) {
    const tag = typeof locales === 'string' ? locales : (locales?.[0] ?? '')
    if (tag.startsWith('bs')) return { format: () => 'M11', resolvedOptions: () => ({ locale: 'bs' }) }
    return new Real(locales, options)
  } as unknown as typeof Intl.DateTimeFormat
  const only = (C: { supportedLocalesOf(l: string[]): string[] }) => ({ supportedLocalesOf: (l: string[]) => C.supportedLocalesOf(l).filter((x) => !missing(x)) })
  Object.assign(DTF, only(Real))
  return { ...Intl, DateTimeFormat: DTF, NumberFormat: Object.assign(function () {}, only(Intl.NumberFormat)), PluralRules: Object.assign(function () {}, only(Intl.PluralRules)) } as unknown as typeof Intl
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('loaded only where needed', () => {
  it('the four languages only', () => {
    expect([...POLYFILL_LANGS]).toEqual(['ps', 'ha', 'so', 'bs'])
  })

  it.each(['ar', 'en', 'ur', 'fr', 'bn', 'hi', 'fa', 'ckb', 'yo', 'az', 'sw'])('%s: never, on any engine', (l) => {
    expect(intlNeeds(l)).toBeNull()
    expect(intlNeeds(l, chromeLike())).toBeNull()
  })

  it.each(['ps', 'ha', 'so', 'bs'])('%s: not on an engine that has it (Node, as Safari)', (l) => {
    expect(intlNeeds(l)).toBeNull()
  })

  it('on an engine without them: Pashto, Hausa and Somali unlisted, Bosnian a stub', () => {
    const I = chromeLike()
    for (const l of ['ps', 'ha', 'so']) expect(intlNeeds(l, I)).toEqual({ dates: true, numbers: true, plurals: true })
    expect(intlNeeds('bs', I)).toEqual({ dates: true, numbers: true, plurals: false })
  })

  it('ensureIntl for ar, en, ur and the four on this engine loads nothing', async () => {
    for (const l of ['ar', 'en', 'ur', 'ps', 'ha', 'so', 'bs']) await ensureIntl(l)
    expect(installIntl).not.toHaveBeenCalled()
    // Node has Pashto: its own tag, by the engine, as before.
    expect(numberLocale('ps', { ca: 'gregory' })).toBe('ps-u-ca-gregory-nu-arabext')
  })

  it('ensureIntl where the engine lacks the language: the polyfill once, then the language\'s own tag', async () => {
    vi.spyOn(Intl.DateTimeFormat, 'supportedLocalesOf').mockImplementation((l) => [l as string].flat().filter((x) => !x.startsWith('ha')))
    vi.spyOn(Intl.NumberFormat, 'supportedLocalesOf').mockImplementation((l) => [l as string].flat().filter((x) => !x.startsWith('ha')))
    await Promise.all([ensureIntl('ha'), ensureIntl('ha')])
    await ensureIntl('ha')
    expect(installIntl).toHaveBeenCalledTimes(1)
    expect(installIntl).toHaveBeenCalledWith('ha', { dates: true, numbers: true, plurals: false })
    expect(numberLocale('ha', { ca: 'gregory' })).toBe('ha-u-ca-gregory')
    expect(numberLocale('ha', { ca: 'islamic-umalqura' })).toBe('ha-u-ca-islamic-umalqura')
  })
})

describe('in its own chunks, before the first screen', () => {
  it('the main chunk names the polyfill only through a dynamic import', () => {
    const lazy = read('src/i18n/intl-polyfill.ts')
    expect(lazy).not.toMatch(/^import .*@formatjs/m)
    expect(lazy).toContain("import('./intl-polyfill-load')")
    expect(lazy).not.toMatch(/^import .*intl-polyfill-load/m)
    // Each language's data its own dynamic import, and only the four's.
    const load = read('src/i18n/intl-polyfill-load.ts')
    const data = [...load.matchAll(/import\('@formatjs\/intl-(\w+)\/locale-data\/([\w-]+)\.js'\)/g)].map((m) => m[2])
    expect([...new Set(data)].sort()).toEqual(['bs', 'ha', 'ps', 'so'])
    expect(data).toHaveLength(12)
    expect(load).not.toMatch(/locale-data\/\$\{/)
    expect(load).not.toMatch(/add-(all|golden)-tz/)
  })

  it('named intl-* in the build, out of the web\'s first-visit precache, kept once loaded', () => {
    const vite = read('vite.config.ts')
    expect(vite).toContain("'assets/intl-[name]-[hash].js'")
    expect(vite).toContain("'**/assets/intl-*'")
    expect(vite).toContain("cacheName: 'intl-polyfill'")
  })

  it('awaited with the language\'s strings: the first screen and the picker\'s choice', () => {
    expect(read('src/i18n/pack-load.ts')).toContain('await Promise.all([loadStrings(code), ensureIntl(code)])')
    // one line, or the two branches of VITE_THEME_INK («حبر» starts with them; the build without it folds to the second)
    expect(read('src/main.tsx')).toMatch(
      /void Promise\.all\(\[loadPack\(initialLang\(\)\), .*\]\)\.finally\(start\)|void \(\s*import\.meta\.env\.VITE_THEME_INK === 'on'\s*\? Promise\.all\(\[loadPack\(initialLang\(\)\), .*\]\)\s*: Promise\.all\(\[loadPack\(initialLang\(\)\), .*\]\)\s*\)\.finally\(start\)/,
    )
  })

  it('the five FormatJS packages at exact versions, in the components register', () => {
    const pkg = JSON.parse(read('package.json')) as { dependencies: Record<string, string> }
    const csv = fs.readFileSync(path.join(WEB, '../docs/COMPONENTS.csv'), 'utf8')
    for (const name of ['@formatjs/intl-getcanonicallocales', '@formatjs/intl-locale', '@formatjs/intl-numberformat', '@formatjs/intl-datetimeformat', '@formatjs/intl-pluralrules']) {
      expect(pkg.dependencies[name]).toMatch(/^\d+\.\d+\.\d+$/)
      expect(csv).toContain(`\nlibrary,${name} ${pkg.dependencies[name]} (npm),`)
    }
    expect(csv).toMatch(/CLDR.*(ps, ha, so, bs|Pashto, Hausa, Somali).*Unicode License/)
  })
})
