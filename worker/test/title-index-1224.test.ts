// The iPhone's search (QUEUE 24 December 11:43 item 3): titles alone, each opening its place; web/src/native/title-index.ts
// and web/ios/App/App/TitleIndexPlugin.swift. What the phone does with them is for the simulator (relay report).
import fs from 'node:fs'
import path from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import type { Lang, SuraSummary } from '../../shared/api'
import { ALL_LANGS, PACK_LANGS } from '../../shared/langs'
import { registerPack } from '../../web/src/i18n/pack-core'
import { foldArabic } from '../../web/src/quran/format'
import { parseRoute } from '../../web/src/quran/route'
import { latinWords, SURA_LATIN } from '../../web/src/native/sura-latin'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const T = await import('../../web/src/native/title-index')
const { widgetPath } = await import('../../web/src/native/NativeDevice')
const SURAS: SuraSummary[] = Array.from({ length: 114 }, (_, i) => ({ n: i + 1, name: i === 17 ? 'الكَهْف' : `سورة-${i + 1}`, ayat: 1, page: 1 }))
beforeAll(() => {
  for (const code of PACK_LANGS) registerPack(code, JSON.parse(read(`web/src/i18n/packs/${code}.json`)))
})
const all = (lang: Lang) => [...T.suraItems(lang, SURAS), ...T.adhkarItems(lang), ...T.pageItems(lang)]
/** What someone types finds a title when each of its words begins a word of the title or of a keyword, letters folded. */
const finds = (lang: Lang, q: string) => {
  const w = (s: string) => foldArabic(s.toLowerCase()).split(/[^\p{L}\p{N}]+/u).filter(Boolean)
  return all(lang).filter((x) => w(q).every((p) => [x.title, ...x.keywords].flatMap(w).some((y) => y.startsWith(p)))).map((x) => x.url)
}

describe('the titles handed to the phone’s search', () => {
  it('«الكهف», «أذكار النوم», «القبلة» are found in Arabic and in English, whatever the app’s language', () => {
    for (const lang of ['ar', 'en', 'ur', 'fr'] as Lang[]) {
      for (const q of ['الكهف', 'سورة الكهف', 'Kahf', 'al-kahf', 'Surah 18']) expect(finds(lang, q), `${lang} ${q}`).toContain('imuslim://quran/18')
      for (const q of ['أذكار النوم', 'اذكار النوم', 'sleep adhkar']) expect(finds(lang, q), `${lang} ${q}`).toContain('imuslim://mawaqif/sleep')
      for (const q of ['أذكار الصباح', 'اذكار المساء', 'morning adhkar']) expect(finds(lang, q), `${lang} ${q}`).toContain('imuslim://today/adhkar')
      for (const q of ['القبلة', 'qibla']) expect(finds(lang, q), `${lang} ${q}`).toContain('imuslim://today/qibla')
    }
  })
  it('as people type them, the index’s own words not folded here: ه for ة with «ال», no hamza', () => {
    const typed = (q: string) => all('ar').filter((x) => q.split(' ').every((p) => [x.title, ...x.keywords].some((s) => s.split(/[^\p{L}\p{N}]+/u).some((y) => y.startsWith(p))))).map((x) => x.url)
    for (const [q, url] of [['القبله', 'today/qibla'], ['القبلة', 'today/qibla'], ['المكتبه', 'books'], ['المسبحه', 'today/tasbih'], ['اذكار النوم', 'mawaqif/sleep'], ['الاذكار', 'today/adhkar']]) expect(typed(q), q).toContain(`imuslim://${url}`)
  })
  it('in all 32 languages: every title said, one item to a place, and every link a page of the app', () => {
    const screens = [...read('web/src/v2/daily/TodayView.tsx').matchAll(/^  (\w+): \w+,/gm)].map((m) => m[1])
    for (const lang of ALL_LANGS as Lang[]) {
      const items = all(lang)
      expect(new Set(items.map((x) => x.url)).size, lang).toBe(items.length)
      for (const x of items) {
        expect(x.title.trim(), `${lang} ${x.url}`).toBe(x.title)
        expect(x.title.length, `${lang} ${x.url} ${x.title}`).toBeGreaterThan(1)
        expect(x.title, `${lang} ${x.url}`).not.toMatch(/undefined|\{\w+\}/)
        if (x.url === 'imuslim://ask') continue
        const r = parseRoute(widgetPath(x.url)!)
        expect(r.view, x.url).not.toBe('chat')
        if (r.view === 'today') expect(screens, x.url).toContain(r.tool) // a page of its own, not a blank one
      }
    }
  })
  it('a name whose word may be divided on the home («Масжид|лар», a soft hyphen or a zero-width space) is handed over whole, and found as it is typed', () => {
    for (const lang of ALL_LANGS as Lang[]) for (const x of all(lang)) expect([x.title, ...x.keywords].filter((w) => /[\u00AD\u200B]/.test(w)), `${lang} ${x.url}`).toEqual([])
    expect(finds('uz' as Lang, 'Масжидлар')).toContain('imuslim://today/mosques')
  })
  it('titles alone: a name, never a text (no title or keyword as long as a sentence; no source of texts read)', () => {
    for (const x of [...all('ar'), ...all('en')]) for (const s of [x.title, ...x.keywords]) expect(s.split(/\s+/).length, s).toBeLessThanOrEqual(7)
    const from = [...read('web/src/native/title-index.ts').matchAll(/ from '([^']+)'/g)].map((m) => m[1])
    expect(from.sort()).toEqual(
      ['@capacitor/core', '../../../shared/api', '../../../data/mawaqif.json', '../i18n', '../i18n/pack-core', '../lessons/registry', '../quran/api', '../quran/format', '../v2/daily/mawaqif/strings-mawaqif', '../v2/daily/ramadan/strings-ramadan', '../v2/daily/shortcuts/strings-shortcuts', '../v2/daily/strings-today', '../v2/daily/adhkar/strings-virtue', './quick-actions', './sura-latin'].sort(),
    )
    // of the situations' file, their names; of the reader's server, the suras' list
    expect(read('web/src/native/title-index.ts')).not.toMatch(/segments|getSura\(|hadeeth|\.text\b/)
  })
  it('whole, what a sura, a situation and a page hand over: a name and the words to find it by; to the system the same two', () => {
    const at = (lang: Lang, url: string) => all(lang).find((x) => x.url === `imuslim://${url}`)
    expect(at('ar', 'quran/18')).toEqual({ url: 'imuslim://quran/18', title: 'سورة الكَهْف', keywords: ['الكَهْف', 'كهف', 'الكهف', 'سورة الكَهْف', 'سوره الكهف', 'Surah 18', 'Al-Kahf', 'Kahf', 'AlKahf'] })
    expect(at('ar', 'mawaqif/sleep')).toEqual({ url: 'imuslim://mawaqif/sleep', title: 'أذكار • النوم', keywords: ['أذكار النوم', 'اذكار النوم', 'Sleep Adhkar'] })
    expect(at('ar', 'today/qibla')).toEqual({ url: 'imuslim://today/qibla', title: 'القبلة', keywords: ['القبلة', 'قبله', 'القبله', 'Qibla'] })
    expect(['prayer', 'wudu', 'hajj'].map((x) => at('en', `today/lesson/${x}`)?.title)).toEqual(['Teach me the prayer', 'Teach me ablution', 'Teach me Hajj and Umrah'])
    const swift = read('web/ios/App/App/TitleIndexPlugin.swift').replace(/\/\/.*$/gm, '')
    expect([...swift.matchAll(/^\s*\w+\.(\w+) = /gm)].map((m) => m[1])).toEqual(['title', 'keywords', 'expirationDate'])
    expect(swift).toMatch(/activity\.activityType == CSSearchableItemActionType,[\s\S]*?url\.scheme == "imuslim" else \{ return nil \}/)
  })
  it('the mark changes with the language or any word, and only then', () => {
    const ar = T.pageItems('ar')
    expect(T.markOf('ar', ar)).toBe(T.markOf('ar', T.pageItems('ar')))
    expect(T.markOf('ar', ar)).not.toBe(T.markOf('en', T.pageItems('en')))
    expect(T.markOf('ar', ar.map((x, i) => (i ? x : { ...x, title: `${x.title}.` })))).not.toBe(T.markOf('ar', ar))
    expect(T.markOf('ar', all('ar')).length).toBeLessThan(250) // the index's client state holds 250 bytes
  })
  it('the 114 suras in Latin letters, each once, and as people type them', () => {
    expect(SURA_LATIN).toHaveLength(114)
    expect(new Set(SURA_LATIN).size).toBe(114)
    expect([SURA_LATIN[0], SURA_LATIN[1], SURA_LATIN[17], SURA_LATIN[35], SURA_LATIN[54], SURA_LATIN[66], SURA_LATIN[111], SURA_LATIN[113]]).toEqual(['Al-Fatihah', 'Al-Baqarah', 'Al-Kahf', 'Ya-Sin', 'Ar-Rahman', 'Al-Mulk', 'Al-Ikhlas', 'An-Nas'])
    expect(latinWords(18)).toEqual(['Al-Kahf', 'Kahf', 'AlKahf'])
    expect(latinWords(36)).toEqual(['Ya-Sin', 'YaSin'])
  })
})

describe('the iPhone’s side', () => {
  const swift = read('web/ios/App/App/TitleIndexPlugin.swift')
  it('registered, in the project, and a tapped title opens as a link, the app closed or not', () => {
    expect(read('web/ios/App/App/AppViewController.swift')).toContain('bridge?.registerPluginInstance(TitleIndexPlugin())')
    expect(read('web/ios/App/App.xcodeproj/project.pbxproj').match(/TitleIndexPlugin\.swift/g)).toHaveLength(6)
    const scene = read('web/ios/App/App/SceneDelegate.swift')
    expect(scene).toContain('connectionOptions.userActivities.compactMap(TitleIndex.url).first { QuickActions.deliver(url) }')
    expect(scene).toContain('if let url = TitleIndex.url(userActivity) { return QuickActions.deliver(url) }')
  })
  it('a title tapped over an open lesson or dhikr opens its page at its start; the list emptied with its mark', () => {
    const go = /const goNative = useCallback\(\n([\s\S]*?)\[noBrief\]/.exec(read('web/src/App.tsx'))![1]
    expect(go).toMatch(/if \(location\.search\) history\.replaceState\(history\.state, '', location\.pathname \+ location\.hash\)\n\s+goTo\(path\)/)
    // …and leaving it, home does not carry its ?step= to the next page opened (in the apps; a browser's ?lang= stays)
    expect(read('web/src/v2/daily/Screen.tsx')).toMatch(/if \(isNative\(\) && location\.search\) history\.replaceState\(history\.state, '', location\.pathname\)\n\s+navigate\('\/'\)/)
    expect(read('web/src/v2/daily/TodayView.tsx')).toMatch(/if \(none\) navigate\('\/'\)/)
    expect(swift).toContain('index.deleteAllSearchableItems { error in')
  })
  it('the titles do not expire in a month, and the mark lives with the index, not in the backup', () => {
    expect(swift).toContain('item.expirationDate = .distantFuture')
    expect(swift).toContain('fetchLastClientState')
    expect(swift.replace(/\/\/.*$/gm, '')).not.toContain('UserDefaults')
  })
  it('asked for in the iPhone app alone, after the start, in a chunk of its own', () => {
    const d = read('web/src/native/NativeDevice.tsx')
    expect(d).toMatch(/if \(platform\(\) !== 'ios' \|\| !isLang\(lang\)\) return\n\s+const t = setTimeout\(\(\) => void import\('\.\/title-index'\)[^\n]*WARM_AFTER_MS\)/)
    expect(d).not.toMatch(/from '\.\/title-index'/)
  })
})
