// A tile's word that is longer than its column is parted between two syllables where the web view would break it anywhere
// («Congratulatin | g» in the adhkar of «حبر», the Android walk of 27 December 2026).
import fs from 'node:fs'
import path from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { Lang } from '../../shared/api'
import { registerPack } from '../../web/src/i18n/pack-core'
import { INTERFACE_LANGS } from '../../shared/langs'
import { tileName } from '../../web/src/theme/adhkar/tile-words'
import { situations } from '../../web/src/v2/daily/mawaqif/mawaqif-model'

const root = path.resolve(__dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(root, f), 'utf8')
beforeAll(() => {
  for (const f of fs.readdirSync(path.join(root, 'web/src/i18n/packs')).filter((f) => f.endsWith('.json'))) registerPack(f.slice(0, -5) as never, JSON.parse(read(`web/src/i18n/packs/${f}`)))
})
const names = (l: Lang) => situations().map((x) => x.name[l])

describe('a tile’s long word', () => {
  it('every place written is in a name of its language, and nothing else of the name changes', () => {
    const source = read('web/src/theme/adhkar/tile-words.tsx')
    const rows = [...source.matchAll(/^ {2}\['([a-z]{2})', (['"])(.+)\2\],$/gm)].map((m) => [m[1], m[3].split(' ')] as const)
    expect(rows.length).toBe(14)
    for (const [lang, words] of rows) {
      const drawn = names(lang as Lang).map((n) => tileName(n, lang as Lang, true))
      for (const w of words) {
        expect(w, w).toMatch(/^[^|]{3,}\|[^|]{3,}$/)
        expect(drawn.some((n) => n.replace(/[\u00ad\u200b]/g, '|').includes(w)), `${lang}: ${w}`).toBe(true)
      }
      expect(drawn.map((n) => n.replace(/[\u00ad\u200b]/g, ''))).toEqual(names(lang as Lang))
    }
  })
  it('a long word of the Latin or the Cyrillic letter has its place in all 32 languages', () => {
    const none: string[] = []
    for (const lang of INTERFACE_LANGS as readonly Lang[])
      for (const n of names(lang)) for (const w of tileName(n, lang, true).split(/[\s/-]+/)) if (/^[\p{sc=Latin}\p{sc=Cyrillic}’']+$/u.test(w) && w.length >= (/\p{sc=Cyrillic}/u.test(w) ? 10 : 12)) none.push(`${lang}: ${w}`)
    expect(none).toEqual([])
  })
  it('Malayalam and Tamil: between two whole letters, never before a vowel’s sign, and with no hyphen', () => {
    for (const lang of ['ml', 'ta'] as Lang[])
      for (const n of names(lang).map((n) => tileName(n, lang, true))) {
        expect(n).not.toContain('\u00ad')
        expect(n, n).not.toMatch(/(?:^|\s)\u200b|\u200b(?:\p{M}|\s|$)|[\u0D4D]\u200b/u)
      }
    expect(names('ml').filter((n) => tileName(n, 'ml', true) !== n).length).toBeGreaterThan(5)
    // wider than the narrowest column in Android's Noto Sans alone (79.2, 76.0, 75.4; 88.1, 86.2, 84.3, 81.2): no browser check on a Mac sees them
    for (const [lang, words] of [['ml', 'സ്വപ്നങ്ങൾ ഇസ്തിഖാറ ശൗചാലയം'], ['ta', 'பள்ளிவாசல் கப்ருகளைச் இஸ்திகாரா பிறையைக் திறத்தல்']] as [Lang, string][])
      for (const w of words.split(' ')) {
        const name = names(lang).find((n) => n.split(' ').includes(w))
        expect(name, w).toBeTruthy()
        expect(tileName(name!, lang, true).split(' '), w).not.toContain(w)
      }
  })
  it('the same places in every engine, none in the Arabic letter, and the name as it is written where there is no page', () => {
    expect(tileName('Congratulating a marriage', 'en', true)).toBe('Congratu\u00adlating a marriage')
    expect(tileName('Congratulating a marriage', 'en')).toBe('Congratulating a marriage')
    for (const lang of ['ar', 'ur', 'fa', 'ps', 'ku'] as Lang[]) expect(names(lang).map((n) => tileName(n, lang, true)), lang).toEqual(names(lang))
    expect(read('web/src/theme/adhkar/adhkar-ink.css')).toMatch(/\.ai-tile-t \{[^}]*\n  hyphens: manual;/)
  })
  it('the word goes whole to its own line first; the link is named by the plain name', () => {
    const css = read('web/src/theme/adhkar/adhkar-ink.css')
    expect(css).toMatch(/\.ai-tile-w \{\s*display: inline-block;\s*max-width: 100%;/)
    expect(css).toMatch(/\[dir='rtl'\] \.ai-tile-t \{\s*overflow-wrap: normal;/)
    expect(read('web/src/theme/adhkar/AdhkarInk.tsx')).toContain('aria-label={tileName(x.name[lang], lang) === x.name[lang] ? undefined : x.name[lang]}')
  })
})
