// The widget extension's App Intent titles (add-on 0072-add247 §1): the eight LocalizedStringResource keys of
// web/ios/App/MuslimWidgets/PageIntents.swift, whose English defaults alone would show the widget's settings sheet in
// English to every reader, are in the extension's String Catalog (MuslimWidgets/Localizable.xcstrings) in every
// language the app serves its interface in: the ten in web/src/native/widget-adhkar.ts, the 22 packs, ko and
// ak ff lg ln om rn in theirs, each value as the landed table has it, under the language's Apple tag.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { langTag } from '../../shared/langs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const { ADHKAR_WIDGET_STRINGS, ADHKAR_WIDGET_TABLE_ID } = await import('../../web/src/native/widget-adhkar')

const KEYS = ['widget.page.turn.title', 'widget.page.kind', 'widget.page.item', 'widget.page.step', 'widget.adhkar.category', 'widget.adhkar.config.title', 'widget.adhkar.config.desc', 'widget.adhkar.config.cats']
const flat = (o: unknown, p = ''): Record<string, string> =>
  typeof o === 'string' ? { [p]: o } : Object.assign({}, ...Object.entries(o as object).map(([k, v]) => flat(v, p ? `${p}.${k}` : k)))

// the landed tables, by Apple tag
const landed: Record<string, Record<string, string>> = {}
for (const l of ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'] as const) landed[langTag(l)] = flat(ADHKAR_WIDGET_STRINGS[l])
const files = [
  ...fs.readdirSync(path.join(ROOT, 'web/src/i18n/packs')).filter((f) => f.endsWith('.json')).map((f) => `web/src/i18n/packs/${f}`),
  'web/src/anylang/ready-ui/ko.json',
  ...['ak', 'ff', 'lg', 'ln', 'om', 'rn'].map((c) => `scripts/anylang/ui-human-1.3.1/${c}.json`),
]
for (const f of files) landed[langTag(path.basename(f, '.json'))] = JSON.parse(read(f))[ADHKAR_WIDGET_TABLE_ID]

type Catalog = { sourceLanguage: string; version: string; strings: Record<string, { localizations: Record<string, { stringUnit: { state: string; value: string } }> }> }
const CATALOG = 'web/ios/App/MuslimWidgets/Localizable.xcstrings'
const cat = JSON.parse(read(CATALOG)) as Catalog
const pbx = read('web/ios/App/App.xcodeproj/project.pbxproj')

describe('the widget extension’s String Catalog (add247 §1)', () => {
  it('the eight keys of PageIntents.swift, each with its English default', () => {
    const swift = read('web/ios/App/MuslimWidgets/PageIntents.swift')
    expect(cat.sourceLanguage).toBe('en')
    // and the two of «مسار الشمس» (add-on 0072-add255 §4, Arabic and English until translated; widget-sunpath-0072-add255.test.ts)
    expect(Object.keys(cat.strings).filter((k) => !k.startsWith('widget.sunpath.')).sort()).toEqual([...KEYS].sort())
    for (const k of KEYS) {
      const m = swift.match(new RegExp(`LocalizedStringResource\\("${k.replace(/\./g, '\\.')}",\\s*defaultValue:\\s*"([^"]+)"`))
      expect(m?.[1], k).toBe(cat.strings[k].localizations.en.stringUnit.value)
    }
  })
  it('every served UI language (ar, en, the eight, 22 packs, ko, ak ff lg ln om rn), the value as the landed table has it', () => {
    expect(Object.keys(landed)).toHaveLength(39)
    for (const k of KEYS) {
      const loc = cat.strings[k].localizations
      expect(Object.keys(loc).sort(), k).toEqual(Object.keys(landed).sort())
      for (const [tag, t] of Object.entries(landed)) {
        expect(t?.[k]?.trim(), `${tag} ${k}`).toBeTruthy()
        expect(loc[tag].stringUnit, `${tag} ${k}`).toEqual({ state: 'translated', value: t[k] })
      }
    }
  })
  it('in the widget target’s resources, and every language among the project’s regions', () => {
    const ref = pbx.match(/(\w+) \/\* Localizable\.xcstrings \*\/ = \{isa = PBXFileReference; lastKnownFileType = text\.json\.xcstrings; path = Localizable\.xcstrings;/)
    expect(ref).toBeTruthy()
    const build = pbx.match(new RegExp(`(\\w+) /\\* Localizable\\.xcstrings in Resources \\*/ = \\{isa = PBXBuildFile; fileRef = ${ref![1]} `))
    expect(build).toBeTruthy()
    // the widget extension's Resources phase (the one with the fonts), not the app's
    const phases = [...pbx.matchAll(/\/\* Resources \*\/ = \{\s*isa = PBXResourcesBuildPhase;[\s\S]*?\);/g)].map((m) => m[0])
    const widget = phases.find((p) => p.includes('Amiri-Regular.ttf in Resources'))!
    expect(widget).toContain(`${build![1]} /* Localizable.xcstrings in Resources */`)
    expect(phases.filter((p) => p.includes('Localizable.xcstrings'))).toHaveLength(1)
    const regions = pbx.slice(pbx.indexOf('knownRegions'), pbx.indexOf('mainGroup'))
    for (const tag of Object.keys(landed)) expect(regions, tag).toMatch(new RegExp(`\\s"?${tag}"?,\\n`))
  })
})
