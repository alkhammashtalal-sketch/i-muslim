import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { LOOKS, skinOf } from '../../web/src/v2/home/sections/registry'
import { OPTIONS, defOf, choose, DEFAULTS } from '../../web/src/v2/home/builder/model'
import { builderText } from '../../web/src/v2/home/builder/strings'

// Decision 411/5 (Talal, 1 December 03:03): «السماء الممتدّة ٢ و٣» (looks `sky2`, `sky3`) mended by add265's rules with the
// least change, and their first forms (build 34's) kept as choices. The looks draw the mended skins; each first form is a
// registered skin of its section, offered in «صمّم صفحتك» right after its mended skin, named from strings every
// language already has («… · الأصلي»), so no new translation.
const HOME = path.resolve(import.meta.dirname, '../../web/src/v2/home')
const FIRSTS: [section: 'hero' | 'next' | 'cards', mended: string, first: string, file: string][] = [
  ['hero', 'sky2-hero', 'sky2-hero-first', 'glass/Sky2.tsx'],
  ['hero', 'sky3-hero', 'sky3-hero-first', 'glass/Sky3.tsx'],
  ['next', 'next-glass-ring', 'next-glass-ring-first', 'glass/Sky2.tsx'],
  ['cards', 'cards-glass-stack', 'cards-glass-stack-first', 'glass/arc.tsx'],
]

describe('«السماء الممتدّة ٢ و٣»: the mended skins are the looks’ own, the first forms stay choices (decision 411/5)', () => {
  it('the two looks keep their ids and draw the mended skins', () => {
    expect(LOOKS.sky2.skins).toMatchObject({ hero: 'sky2-hero', next: 'next-glass-ring', cards: 'cards-glass-stack' })
    expect(LOOKS.sky3.skins).toMatchObject({ hero: 'sky3-hero', next: 'next-glass-strip', cards: 'cards-glass-stack' })
  })
  for (const [section, mended, first, file] of FIRSTS)
    it(`${first}: registered in ${section}, drawn by its chunk, offered after ${mended}, named in every language`, () => {
      const a = skinOf(section, mended)
      const b = skinOf(section, first)
      expect(b).toBeTruthy()
      expect(b?.base).toBe(a?.base)
      expect(b?.chunk).toBe(a?.chunk)
      expect(fs.readFileSync(path.join(HOME, file), 'utf8')).toContain(`'${first}'`)
      const opts = (section === 'hero' ? OPTIONS.heroSky : OPTIONS[section]) as readonly string[]
      expect(opts.indexOf(first)).toBe(opts.indexOf(mended) + 1)
      for (const lang of ['ar', 'en', 'ur', 'hi', 'bn', 'tr', 'ru', 'id']) {
        const t = builderText(lang)
        expect(t.names[first], `${lang} ${first}`).toBeTruthy()
        expect(t.names[first]).not.toBe(t.names[mended])
        expect(t.names[mended], `${lang} ${mended}`).toBeTruthy()
      }
    })
  it('a first hero keeps its page’s sky', () => {
    expect(defOf(choose(DEFAULTS.sky, 'hero', 'sky2-hero-first')).skins.base).toBe('sky-page2')
    expect(defOf(choose(DEFAULTS.sky, 'hero', 'sky3-hero-first')).skins.base).toBe('sky-page3')
  })
  it('the pages under the cards are drawn by the first form alone; the Kaaba bounds the next prayer’s text but in the first', () => {
    const arc = fs.readFileSync(path.join(HOME, 'glass/arc.tsx'), 'utf8')
    expect(arc).toMatch(/const pages = skins\.cards === STACK_FIRST/)
    expect(arc).toMatch(/\{pages && <span className="g2-page is-2"/)
    const sky2 = fs.readFileSync(path.join(HOME, 'glass/Sky2.tsx'), 'utf8')
    expect(sky2).toMatch(/stop=\{first \? undefined : '\.g2-kaaba'\}/)
  })
})
