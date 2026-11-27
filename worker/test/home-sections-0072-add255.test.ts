import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { HOME_LOOKS, HOME_LOOK_DEFAULT, MIHRAB_ARCHES, MIHRAB_CRESTS, NEW_LOOKS, archOf, crestOf, homeLookOf, isNewLook, variantSkins } from '../../web/src/v2/home/sky/look'
import { toStored } from '../../web/src/settings'
import { qiblaDegText, looksText, LOOKS_KEYS } from '../../web/src/v2/home/mihrab/strings'
import SO_PACK from '../../web/src/i18n/packs/so.json'
import { registerPack } from '../../web/src/i18n/pack-core'
import { LOOKS, SECTION_IDS, SKINS, chunksOf, fitsBase, isLegacyLook, lookOf, overridesOf, skinOf, skinsOf } from '../../web/src/v2/home/sections/registry'

// add-on 0072-add255 §1: the home as sections with interchangeable skins; a look is a list of skins plus a base.

describe('the section registry (add255 §1)', () => {
  it('has the ten sections of the order (and the hero’s ornament, add255 §3), each with at least one skin, every skin declaring its base', () => {
    expect(SECTION_IDS).toEqual(['base', 'hero', 'crest', 'band', 'next', 'ask', 'tiles', 'name', 'cards', 'footer', 'nav'])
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
    // lazily, and waiting for the connection on a first visit offline (whenOnline, lazy-screens.tsx; the regression of 27 Nov)
    expect(app).toMatch(/lazy\(whenOnline\(\(\) => import\('\.\/v2\/home\/mihrab\/MihrabHome'\)\)\)/)
    expect(app).not.toMatch(/from '\.\/v2\/home\/mihrab\//)
  })
})

// add-on 0072-add255 §3: every other look and its variants, built from section skins
const CHUNK_FILE: Record<string, string> = {
  codex: 'codex/Codex1.tsx',
  codex2: 'codex/Codex2.tsx',
  codex3: 'codex/Codex3.tsx',
  glass: 'glass/Sky1.tsx',
  arc: 'glass/arc.tsx',
  sky2: 'glass/Sky2.tsx',
  sky3: 'glass/Sky3.tsx',
}
const HOME = path.resolve(__dirname, '../../web/src/v2/home')
describe('the other looks (add255 §3)', () => {
  it('the six looks of today’s boards, after the default and before the earlier ones; the older ones all kept', () => {
    expect(HOME_LOOKS).toEqual(['mihrab', 'codex1', 'codex2', 'codex3', 'sky1', 'sky2', 'sky3', 'sky', 'original', 'drawn', 'khalil', 'zaman', 'maghribi', 'viewer'])
    expect(NEW_LOOKS).toEqual(['mihrab', 'codex1', 'codex2', 'codex3', 'sky1', 'sky2', 'sky3'])
    for (const id of ['sky', 'original', 'drawn', 'khalil', 'zaman', 'maghribi', 'viewer'] as const) expect(isNewLook(id)).toBe(false)
  })
  it('Codex on paper, Sky on the sky: every skin of a look fits its base (glass needs sky behind it)', () => {
    for (const id of ['codex1', 'codex2', 'codex3'] as const) {
      expect(LOOKS[id].base, id).toBe('paper')
      for (const s of SECTION_IDS) expect(fitsBase(skinOf(s, LOOKS[id].skins[s])!, 'paper'), `${id}.${s}`).toBe(true)
    }
    for (const id of ['sky1', 'sky2', 'sky3'] as const) {
      expect(LOOKS[id].base, id).toBe('sky')
      for (const s of SECTION_IDS) expect(fitsBase(skinOf(s, LOOKS[id].skins[s])!, 'sky'), `${id}.${s}`).toBe(true)
    }
    // every glass skin declares the sky
    for (const k of SKINS) if (/glass|squircle|sky\d-hero|sky-page/.test(k.id)) expect(k.base, k.id).toBe('sky')
  })
  it('each look has its own chunk; no new skin is in the main bundle', () => {
    expect(chunksOf(LOOKS.codex1)).toContain('codex')
    expect(chunksOf(LOOKS.codex2)).toContain('codex2')
    expect(chunksOf(LOOKS.codex3)).toContain('codex3')
    expect(chunksOf(LOOKS.sky1)).toContain('glass')
    expect(chunksOf(LOOKS.sky2)).toContain('sky2')
    expect(chunksOf(LOOKS.sky3)).toContain('sky3')
    for (const id of NEW_LOOKS) expect(isLegacyLook(LOOKS[id]), id).toBe(false)
    for (const k of SKINS) if (!k.legacy && !k.none && k.id !== 'paper' && k.id !== 'sky') expect(k.chunk, k.id).not.toBe('main')
  })
  it('every skin of a look chunk is drawn by that chunk (its PARTS or its body skins)', () => {
    for (const k of SKINS) {
      const f = CHUNK_FILE[k.chunk]
      if (!f) continue
      const src = fs.readFileSync(path.join(HOME, f), 'utf8')
      expect(src.includes(`'${k.id}'`), `${k.id} in ${f}`).toBe(true)
    }
    const home = fs.readFileSync(path.join(HOME, 'mihrab/MihrabHome.tsx'), 'utf8')
    for (const [c, f] of Object.entries(CHUNK_FILE)) expect(home, c).toContain(`${c}: whenOnline(() => import('../${f.replace(/\.tsx$/, '')}'))`)
  })
  it('the builder can list the skins by its steps: the hero’s two tabs, and the Codex and Sky heroes', () => {
    expect(skinsOf('hero').filter((k) => k.tab === 'arch').map((k) => k.id)).toEqual(['mihrab-lobed', 'mihrab-iwan', 'mihrab-band'])
    expect(skinsOf('crest').filter((k) => k.tab === 'crest').map((k) => k.id)).toEqual(['crest-dawn', 'crest-icon', 'crest-crown'])
    expect(skinsOf('hero').map((k) => k.id)).toEqual(expect.arrayContaining(['codex1-hero', 'codex2-hero', 'codex3-hero', 'sky1-hero', 'sky2-hero', 'sky3-hero']))
    expect(skinsOf('next').map((k) => k.id)).toEqual(expect.arrayContaining(['next-glyphs', 'next-gilded', 'next-simple', 'next-glass-strip', 'next-glass-arc', 'next-glass-ring', 'next-lattice']))
    expect(skinsOf('tiles').map((k) => k.id)).toEqual(expect.arrayContaining(['tiles-stars', 'tiles-shamsa', 'tiles-khatam', 'tiles-squircle', 'tiles-glass']))
    expect(skinsOf('name').map((k) => k.id)).toEqual(expect.arrayContaining(['name-niche', 'name-panel', 'name-arch', 'name-lapis', 'name-lapis-2']))
    expect(skinsOf('cards').map((k) => k.id)).toEqual(expect.arrayContaining(['cards-surah', 'cards-codex1', 'cards-codex2', 'cards-glass', 'cards-glass-stack']))
  })
})

describe('the default look’s sub-options (add255 §3): «شكل المحراب» and «زينة الرأس»', () => {
  it('three shapes and three ornaments; unknown values fall to the defaults', () => {
    expect(MIHRAB_ARCHES).toEqual(['lobed', 'iwan', 'band'])
    expect(MIHRAB_CRESTS).toEqual(['dawn', 'icon', 'crown'])
    expect(archOf('nope')).toBe('lobed')
    expect(crestOf(undefined)).toBe('dawn')
  })
  it('they choose the hero’s skins of the default look only', () => {
    expect(variantSkins('mihrab', 'iwan', 'crown')).toEqual({ hero: 'mihrab-iwan', crest: 'crest-crown' })
    expect(lookOf('mihrab', variantSkins('mihrab', 'band', 'icon')).skins).toMatchObject({ hero: 'mihrab-band', crest: 'crest-icon', band: 'band-kaaba' })
    expect(variantSkins('codex1', 'iwan', 'crown')).toEqual({})
    expect(lookOf('mihrab', variantSkins('mihrab', undefined, undefined)).skins.hero).toBe('mihrab-lobed')
  })
  it('kept with the settings, the defaults never written (a reader who chose keeps the choice)', () => {
    const base = { lang: 'ar', fontSize: 'md', simple: false, content: 'ar' } as const
    expect(toStored({ ...base, arch: 'lobed', crest: 'dawn' } as never)).not.toHaveProperty('arch')
    expect(toStored({ ...base, arch: 'lobed', crest: 'dawn' } as never)).not.toHaveProperty('crest')
    expect(toStored({ ...base, arch: 'iwan', crest: 'crown', look: 'codex2' } as never)).toMatchObject({ arch: 'iwan', crest: 'crown', look: 'codex2' })
  })
  it('names in Arabic and English by hand, the eight and the 22 packs beside them (so yo ha am ku ps ml by Opus, stage E2)', () => {
    expect(looksText('ar').archIwan).toBe('إيوان')
    expect(looksText('ar').crestCrown).toBe('تاج المخطوطة')
    expect(looksText('ur').archIwan).not.toBe(looksText('en').archIwan)
    // a later language's lines live in its pack (web/src/i18n/packs/so.json), registered as the app does on choosing it
    registerPack('so', SO_PACK as never)
    expect(looksText('so').archIwan).not.toBe(looksText('en').archIwan)
    expect(LOOKS_KEYS).toEqual(['archTitle', 'crestTitle', 'archLobed', 'archIwan', 'archBand', 'crestDawn', 'crestIcon', 'crestCrown', 'codex1', 'codex2', 'codex3', 'sky1', 'sky2', 'sky3'])
  })
})

describe('stage C fix 1: «القبلة ٢٤٤°» keeps the degree with its number, as on the board', () => {
  it('one isolate in the line’s direction round the number and its «°»', () => {
    expect(qiblaDegText('القبلة {deg}°', '٢٤٤', true)).toBe('القبلة \u2067٢٤٤°\u2069')
    expect(qiblaDegText('Qibla {deg}°', '244', false)).toBe('Qibla \u2066244°\u2069')
    expect(qiblaDegText('{deg} from north', '244', false)).toBe('\u2066244\u2069 from north')
  })
})
