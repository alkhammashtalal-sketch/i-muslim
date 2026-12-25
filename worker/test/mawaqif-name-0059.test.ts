// Reply 0059: «أذكار المواقف» is named «أذكار», as its widget, in the ten languages (Talal 22:55: «خليها زي الودجت بس
// الأذكار بدون موقف بدون مواقف»). What does not change: the files and keys, the links imuslim://mawaqif/…, the widget
// and its «كل الأذكار», the adhkar page «الأذكار», and the Siri phrases (so automations people set keep working).
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { MAWAQIF } from '../../web/src/v2/daily/mawaqif/strings-mawaqif'
import { WIDGET_STRINGS } from '../../web/src/native/widget-strings'
import { TOOLS } from '../../web/src/v2/daily/strings-tools'
import { mawaqifRoute } from '../../web/src/v2/daily/mawaqif/mawaqif-model'
import { MQ_PREMIUM_TEXT } from '../../web/src/v2/polish/mawaqif/strings-mawaqif-premium'
import { PACK_LANGS } from '../../shared/langs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const LANGS = ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'] as const
const OLD = ['أذكار المواقف', 'Adhkar for moments', 'مواقع کے اذکار', 'Zikir berbagai situasi', 'Zikir pelbagai keadaan', 'Durumların zikirleri', 'Les adhkar des moments', 'Los adhkar de cada momento', 'বিভিন্ন মুহূর্তের যিকির', 'मौक़ों के अज़कार']

describe('«أذكار», as the widget (0059)', () => {
  it('the section\'s title is the widget\'s name in each of the ten languages', () => {
    for (const l of LANGS) expect(MAWAQIF[l].title, l).toBe(WIDGET_STRINGS[l].names.mawaqif.name)
    expect(MAWAQIF.ar.title).toBe('أذكار')
    expect(MAWAQIF.en.title).toBe('Adhkar')
  })
  it('so is the first tab of the adhkar screen, in every language of the app; the second names the supplications alone', () => {
    // (it had come back there under the old name: the reading critic, 24 December; the second beside it, «أذكار وأدعية», then said
    // «أذكار» again, and two in three of its sections' hadiths ask)
    for (const l of LANGS) expect(MQ_PREMIUM_TEXT[l].tabMawaqif, l).toBe(MAWAQIF[l].title)
    expect([MQ_PREMIUM_TEXT.ar.tabDuas, MQ_PREMIUM_TEXT.en.tabDuas]).toEqual(['أدعية', 'Supplications'])
    const packs = PACK_LANGS.map((l) => {
      const p = JSON.parse(fs.readFileSync(path.join(ROOT, `web/src/i18n/packs/${l}.json`), 'utf8')) as Record<string, Record<string, string>>
      return [l, p['web/src/v2/polish/mawaqif/strings-mawaqif-premium.ts#MQ_PREMIUM_TEXT'], p['web/src/v2/daily/mawaqif/strings-mawaqif.ts#MAWAQIF'].title] as const
    })
    expect(packs).toHaveLength(22)
    for (const [l, tabs, title] of [...LANGS.map((l) => [l, MQ_PREMIUM_TEXT[l], MAWAQIF[l].title] as const), ...packs]) {
      expect(tabs.tabMawaqif, l).toBe(title)
      expect(tabs.tabDuas.trim(), l).not.toBe('')
      expect(tabs.tabDuas.includes(title), l).toBe(false)
    }
  })
  it('no interface string of the app keeps the old name', () => {
    const files = ['web/src/v2/daily/mawaqif/strings-mawaqif.ts', 'web/src/native/widget-strings.ts', 'web/src/v2/polish/mawaqif/strings-mawaqif-premium.ts', 'web/src/offline-search/strings.ts', 'web/ios/App/MuslimWidgets/Views.swift']
    for (const f of files) {
      const code = fs.readFileSync(path.join(ROOT, f), 'utf8').split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*\*|\/\/\/)/.test(l)).join('\n')
      for (const o of OLD) expect(code.includes(`'${o}'`) || code.includes(`"${o}"`), `${f}: ${o}`).toBe(false)
    }
  })
  it('what stays: the adhkar page «الأذكار», the links, the Siri phrases', () => {
    expect(TOOLS.ar.adhkarTitle).toBe('الأذكار')
    expect(mawaqifRoute('/mawaqif', '')).toEqual({ page: 'grid' })
    expect(mawaqifRoute('/mawaqif/travel', '')).toMatchObject({ page: 'situation', id: 'travel' })
    const ar = fs.readFileSync(path.join(ROOT, 'web/ios/App/App/ar.lproj/AppShortcuts.strings'), 'utf8')
    expect(ar).toContain('"Travel prayer in ${applicationName}" = "دعاء السفر في ${applicationName}";')
    expect(MAWAQIF.ar.phrases[0]).toBe('دعاء السفر في مسلم')
  })
})
