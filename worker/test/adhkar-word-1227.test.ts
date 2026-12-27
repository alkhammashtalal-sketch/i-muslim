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
    const source = read('web/src/theme/adhkar/tile-words.ts')
    const rows = [...source.matchAll(/^ {2}([a-z]{2}): (['"])(.+)\2,$/gm)].map((m) => [m[1], m[3].split(' ')] as const)
    expect(rows.length).toBe(13)
    for (const [lang, words] of rows) {
      const drawn = names(lang as Lang).map((n) => tileName(n, lang as Lang, 'other'))
      for (const w of words) {
        expect(w, w).toMatch(/^[^|]{4,}\|[^|]{3,}$/)
        expect(drawn.some((n) => n.replace(/[\u00ad\u200b]/g, '|').includes(w)), `${lang}: ${w}`).toBe(true)
      }
      expect(drawn.map((n) => n.replace(/[\u00ad\u200b]/g, ''))).toEqual(names(lang as Lang))
    }
  })
  it('a long word of the Latin or the Cyrillic letter has its place in all 32 languages', () => {
    const none: string[] = []
    for (const lang of INTERFACE_LANGS as readonly Lang[])
      for (const n of names(lang)) for (const w of tileName(n, lang, 'other').split(/[\s/-]+/)) if (/^[\p{sc=Latin}\p{sc=Cyrillic}’']+$/u.test(w) && w.length >= (/\p{sc=Cyrillic}/u.test(w) ? 10 : 12)) none.push(`${lang}: ${w}`)
    expect(none).toEqual([])
  })
  it('WebKit, which has the rules, draws the name as it is written; the Kurdish word has its place in both', () => {
    expect(tileName('Congratulating a marriage', 'en', 'webkit')).toBe('Congratulating a marriage')
    expect(tileName('Congratulating a marriage', 'en', 'other')).toBe('Congratu\u00adlating a marriage')
    expect(names('ku').filter((n) => tileName(n, 'ku', 'webkit') !== n).length).toBeGreaterThan(0)
    expect(read('web/src/theme/adhkar/adhkar-ink.css')).toMatch(/\[dir='rtl'\] \.ai-tile-t \{\s*overflow-wrap: normal;/)
  })
})
