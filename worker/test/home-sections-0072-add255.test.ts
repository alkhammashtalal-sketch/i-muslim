import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { HOME_LOOKS, HOME_LOOK_DEFAULT, homeLookOf } from '../../web/src/v2/home/sky/look'
import { LOOKS, SECTION_IDS, SKINS, chunksOf, fitsBase, isLegacyLook, lookOf, overridesOf, skinOf, skinsOf } from '../../web/src/v2/home/sections/registry'

// add-on 0072-add255 §1: the home as sections with interchangeable skins; a look is a list of skins plus a base.

describe('the section registry (add255 §1)', () => {
  it('has the ten sections of the order, each with at least one skin, every skin declaring its base', () => {
    expect(SECTION_IDS).toEqual(['base', 'hero', 'band', 'next', 'ask', 'tiles', 'name', 'cards', 'footer', 'nav'])
    for (const s of SECTION_IDS) expect(skinsOf(s).length).toBeGreaterThan(0)
    for (const k of SKINS) expect(['paper', 'sky', 'both']).toContain(k.base)
    // no two skins of one section share an id
    for (const s of SECTION_IDS) expect(new Set(skinsOf(s).map((k) => k.id)).size).toBe(skinsOf(s).length)
  })
  it('every look names a registered skin for every section, and a base', () => {
    for (const id of HOME_LOOKS) {
      const def = LOOKS[id]
      expect(def.id).toBe(id)
      for (const s of SECTION_IDS) expect(skinOf(s, def.skins[s]), `${id}.${s}`).toBeTruthy()
      expect(['paper', 'sky']).toContain(def.base)
    }
  })
  it('the default is «السماء في المحراب», on paper, every skin of its own fitting the paper', () => {
    expect(HOME_LOOK_DEFAULT).toBe('mihrab')
    expect(HOME_LOOKS[0]).toBe('mihrab')
    expect(homeLookOf(undefined)).toBe('mihrab')
    const def = LOOKS.mihrab
    expect(def.base).toBe('paper')
    for (const s of SECTION_IDS) expect(fitsBase(skinOf(s, def.skins[s])!, 'paper')).toBe(true)
    expect(chunksOf(def)).toContain('mihrab')
    expect(isLegacyLook(def)).toBe(false)
  })
  it('today’s looks are wrapped as they are: every skin in the main bundle, so App.tsx renders them as before', () => {
    for (const id of ['sky', 'original', 'drawn', 'khalil', 'zaman', 'maghribi', 'viewer'] as const) {
      expect(isLegacyLook(LOOKS[id]), id).toBe(true)
      expect(chunksOf(LOOKS[id])).toEqual(['main'])
    }
  })
  it('any registered skin is selectable per section in code; an unknown one is ignored', () => {
    for (const s of SECTION_IDS)
      for (const k of skinsOf(s)) {
        const def = lookOf('sky', { [s]: k.id })
        expect(def.skins[s]).toBe(k.id)
      }
    expect(lookOf('mihrab', { hero: 'nope' }).skins.hero).toBe('mihrab-lobed')
    expect(lookOf('sky', { hero: 'mihrab-lobed' }).skins.hero).toBe('mihrab-lobed')
    expect(isLegacyLook(lookOf('sky', { tiles: 'tiles-stars' }))).toBe(false)
    expect(lookOf('mihrab', { base: 'sky' }).base).toBe('sky')
  })
  it('reads overrides from the address (?skin.<section>=<skin>), known skins only', () => {
    expect(overridesOf('?skin.hero=legacy-sky&skin.tiles=tiles-stars&skin.cards=x&other=1')).toEqual({ hero: 'legacy-sky', tiles: 'tiles-stars' })
  })
  it('the look loads in its own chunk: App.tsx imports MihrabHome lazily, never statically', () => {
    const app = fs.readFileSync(path.resolve(__dirname, '../../web/src/App.tsx'), 'utf8')
    expect(app).toMatch(/lazy\(\(\) => import\('\.\/v2\/home\/mihrab\/MihrabHome'\)\)/)
    expect(app).not.toMatch(/from '\.\/v2\/home\/mihrab\//)
  })
})
