import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { HOME_LOOKS, HOME_LOOK_DEFAULT, RETIRED_LOOKS, homeLookOf, lookChange, lookHistoryOf } from '../../web/src/v2/home/sky/look'
import { toStored } from '../../web/src/settings'
import { DEFAULTS, OPTIONS, designOf, draftOf, defOf } from '../../web/src/v2/home/builder/model'
import { LOOKS, SKINS, skinOf } from '../../web/src/v2/home/sections/registry'
import { SKY_TEXT, lookName } from '../../web/src/v2/home/sky/strings'
import { registerPack } from '../../web/src/i18n/pack-core'
import { BASE_LANGS, PACK_LANGS } from '../../shared/langs'

// Talal's review of 16 December 2026 (relay/w1/topics/talal-1216-review.md §3 and §7 rule 7): four looks removed
// completely, each with its silent move to the default and a test of it; the six that stay renamed in every language.

const ROOT = path.resolve(__dirname, '../..')
const WEB = path.join(ROOT, 'web')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')

/** Every look the app has ever offered (sky/look.ts's history: add220, add222, add226, add236, add255). A look added to
 *  HOME_LOOKS is added here too, so that removing it later is caught below. */
const EVER_SHIPPED = ['mihrab', 'codex1', 'codex2', 'codex3', 'sky1', 'sky2', 'sky3', 'sky', 'original', 'drawn', 'khalil', 'zaman', 'maghribi', 'viewer'] as const
/** Every part «صمّم صفحتك» has ever offered (builder/model.ts OPTIONS since add256 and decision 411/5). */
const PARTS_EVER: Record<keyof typeof OPTIONS, readonly string[]> = {
  crest: ['crest-dawn', 'crest-crown', 'crest-icon'],
  heroPaper: ['mihrab-lobed', 'mihrab-iwan', 'mihrab-band', 'codex1-hero', 'codex2-hero', 'codex3-hero'],
  heroSky: ['sky1-hero', 'sky2-hero', 'sky2-hero-first', 'sky3-hero', 'sky3-hero-first'],
  next: ['next-glyphs', 'next-lattice', 'next-simple', 'next-glass-strip', 'next-glass-arc', 'next-glass-ring', 'next-glass-ring-first'],
  ask: ['ask-capsule', 'ask-codex1', 'ask-codex2', 'ask-corners', 'ask-glass-bar'],
  tiles: ['tiles-stars', 'tiles-shamsa', 'tiles-khatam', 'tiles-squircle'],
  name: ['name-dome-pointed', 'name-dome-four', 'name-niche', 'name-niche-first', 'name-panel', 'name-arch', 'name-lapis'],
  cards: ['cards-surah', 'cards-codex1', 'cards-codex2', 'cards-glass', 'cards-glass-stack', 'cards-glass-stack-first'],
}
/** The parts removed with «المخطوطة المذهّبة ٢» and «٣», by the design key that holds them. */
const RETIRED_PARTS = { hero: ['codex2-hero', 'codex3-hero'], next: ['next-gilded', 'next-lattice'], ask: ['ask-codex2', 'ask-corners'], tiles: ['tiles-khatam'], name: ['name-arch'], cards: ['cards-codex2'] } as const

/** §7 rule 7: one migration case per removed look. The guard below fails for a look removed without one. */
const MIGRATION: Record<(typeof RETIRED_LOOKS)[number], () => void> = {
  codex2: () => expect(homeLookOf('codex2')).toBe(HOME_LOOK_DEFAULT),
  codex3: () => expect(homeLookOf('codex3')).toBe(HOME_LOOK_DEFAULT),
  original: () => expect(homeLookOf('original')).toBe(HOME_LOOK_DEFAULT),
  drawn: () => expect(homeLookOf('drawn')).toBe(HOME_LOOK_DEFAULT),
}

describe('§7 rule 7: a look is removed only with its silent move to the default and a test of it', () => {
  it('every look ever shipped is either offered or retired, never both, never neither', () => {
    for (const id of HOME_LOOKS) expect(EVER_SHIPPED, `${id}: add it to EVER_SHIPPED`).toContain(id)
    for (const id of EVER_SHIPPED) {
      const on = (HOME_LOOKS as readonly string[]).includes(id)
      const off = (RETIRED_LOOKS as readonly string[]).includes(id)
      expect(on !== off, `${id}: offered=${on} retired=${off}`).toBe(true)
    }
  })
  it('every retired look has its migration case, and it holds', () => {
    for (const id of RETIRED_LOOKS) {
      expect(MIGRATION[id], `${id}: no migration case`).toBeTypeOf('function')
      MIGRATION[id]()
    }
  })
  it('every part ever offered by «صمّم صفحتك» is either offered or a retired part, and a retired one is not registered', () => {
    const retired = Object.values(RETIRED_PARTS).flat() as string[]
    for (const [k, ids] of Object.entries(PARTS_EVER)) {
      const now = OPTIONS[k as keyof typeof OPTIONS] as readonly string[]
      for (const id of now) expect(ids, `${id}: add it to PARTS_EVER`).toContain(id)
      for (const id of ids) expect(now.includes(id) !== retired.includes(id), `${k}.${id}`).toBe(true)
    }
    for (const id of retired) expect(SKINS.some((s) => s.id === id), id).toBe(false)
  })
})

describe('the four looks are gone completely (Talal 16 December: «لازم تتشال بالكامل»)', () => {
  it('from the list, the registry and the grid', () => {
    expect(RETIRED_LOOKS).toEqual(['codex2', 'codex3', 'original', 'drawn'])
    for (const id of RETIRED_LOOKS) {
      expect(HOME_LOOKS as readonly string[]).not.toContain(id)
      expect(Object.keys(LOOKS)).not.toContain(id)
    }
    // the grid is HOME_LOOKS itself, in both settings pages
    expect(read('web/src/v2/home/sky/LookSettings.tsx')).toMatch(/\{HOME_LOOKS\.map\(\(id\) =>/)
    expect(read('web/src/v2/polish/settings/SettingsPremium.tsx')).toMatch(/for \(const id of HOME_LOOKS\)/)
  })
  it('their chunks, style sheets and pictures', () => {
    for (const f of ['src/v2/home/codex/Codex2.tsx', 'src/v2/home/codex/Codex3.tsx', 'src/v2/home/codex/codex2.css', 'src/v2/home/codex/codex3.css', 'src/v2/home/codex/codex2.gen.json', 'src/v2/home/codex/codex3.gen.json', 'public/sky/thumb-original.webp', 'public/sky/thumb-drawn.webp'])
      expect(fs.existsSync(path.join(WEB, f)), f).toBe(false)
    expect(SKINS.some((s) => (s.chunk as string) === 'codex2' || (s.chunk as string) === 'codex3')).toBe(false)
    expect(read('web/src/v2/home/mihrab/MihrabHome.tsx')).not.toMatch(/codex[23]/)
    // «السماء المرسومة»: its drawing and every rule of it
    expect(read('web/src/v2/home/sky/full/SkyFull.tsx')).not.toMatch(/sfd-|look === 'drawn'/)
    for (const f of ['web/src/v2/home/sky/full/sky-full.css', 'web/src/v2/home/wcard/wcard.css']) expect(read(f), f).not.toMatch(/data-look='drawn'|\.sfd-/)
    // «الأصلي»: App.tsx no longer names it
    expect(read('web/src/App.tsx')).not.toMatch(/look !== 'original'/)
  })
  it('their names, in every language table', () => {
    for (const f of [...fs.readdirSync(path.join(WEB, 'src/i18n/packs')).map((x) => `web/src/i18n/packs/${x}`), 'web/src/anylang/ready-ui/ko.json', ...fs.readdirSync(path.join(ROOT, 'scripts/anylang/ui-human-1.3.1')).map((x) => `scripts/anylang/ui-human-1.3.1/${x}`)]) {
      const p = JSON.parse(read(f)) as Record<string, Record<string, string>>
      const looks = p['web/src/v2/home/mihrab/strings.ts#LOOKS_TEXT'] ?? {}
      const sky = p['web/src/v2/home/sky/strings.ts#SKY_TEXT'] ?? {}
      const b = p['web/src/v2/home/builder/strings.ts#BUILDER_TEXT'] ?? {}
      expect(looks, f).not.toHaveProperty('codex2')
      expect(looks, f).not.toHaveProperty('codex3')
      expect(sky, f).not.toHaveProperty(['names.original'])
      expect(sky, f).not.toHaveProperty(['names.drawn'])
      for (const id of Object.values(RETIRED_PARTS).flat()) expect(b, `${f} ${id}`).not.toHaveProperty([`names.${id}`])
    }
  })
})

describe('the silent move (§3: a reader on a removed look, its history, its «تصميمي»)', () => {
  const base = { lang: 'ar' as const, fontSize: 'md' as const, simple: false, content: 'ar' }
  it('a saved removed look opens on the default, which is then not written', () => {
    for (const id of RETIRED_LOOKS) {
      const look = homeLookOf(id)
      expect(look).toBe('mihrab')
      expect(toStored({ ...base, look })).toEqual(base)
    }
    // settings.ts reads the stored look through homeLookOf, so the move needs no step of its own
    expect(read('web/src/settings.ts')).toMatch(/s\.look = homeLookOf\(stored\.look\)/)
  })
  it('«الشكل السابق» and «وقبله» drop a removed look', () => {
    expect(lookHistoryOf(['codex2', 'sky', 'original', 'drawn', 'codex3', 'khalil'])).toEqual(['sky', 'khalil'])
    expect(lookHistoryOf(['original', 'drawn'])).toEqual([])
    // what the sheet then shows: the first two living looks
    const h = lookHistoryOf(['drawn', 'sky1', 'codex3', 'viewer'])
    expect(h[0]).toBe('sky1')
    expect(h[1]).toBe('viewer')
    expect(lookChange(homeLookOf('codex2'), h, 'sky')).toEqual({ look: 'sky', lookHistory: ['mihrab', 'sky1', 'viewer'] })
    expect(read('web/src/settings.ts')).toMatch(/s\.lookHistory = lookHistoryOf\(stored\.lookHistory\)/)
  })
  it('a «تصميمي» with a removed part takes the default’s part in its place, the rest kept', () => {
    // all of «المخطوطة المذهّبة ٢»'s parts: the paper default, part for part
    const all = { base: 'paper', hero: 'codex2-hero', crest: 'none', next: 'next-gilded', ask: 'ask-codex2', tiles: 'tiles-khatam', name: 'name-arch', cards: 'cards-codex2' }
    expect(designOf(all)).toEqual(DEFAULTS.paper)
    // one removed part among living ones: that part alone is the default's
    const mixed = { ...DEFAULTS.paper, hero: 'codex3-hero', crest: 'none', ask: 'ask-codex1', next: 'next-lattice', cards: 'cards-codex1' }
    const d = designOf(mixed)!
    expect(d).toEqual({ ...DEFAULTS.paper, ask: 'ask-codex1', cards: 'cards-codex1' })
    // the crest comes back with the default's mihrab
    expect(d.crest).toBe('crest-dawn')
    // a draft left midway is read the same way
    expect(draftOf({ d: mixed, step: 3 })).toEqual({ d, step: 3 })
    // and drawn as the default's look with those parts
    expect(defOf(d).skins.hero).toBe('mihrab-lobed')
    for (const [k, ids] of Object.entries(RETIRED_PARTS)) for (const id of ids) expect(skinOf(k as never, id), id).toBeUndefined()
  })
})

describe('the names (§3), in every completed language', () => {
  const NAMES_AR = { mihrab: 'الافتراضي', codex1: 'المخطوطة المذهّبة', sky1: 'السماء الممتدّة', sky2: 'مسار الشمس', sky3: 'مسار الشمس بألوانها', viewer: 'النجوم' } as const
  it('Arabic as Talal named them; no number left on «المخطوطة المذهّبة» and «السماء الممتدّة»', () => {
    for (const [id, name] of Object.entries(NAMES_AR)) expect(lookName('ar', id as never)).toBe(name)
    expect(lookName('en', 'mihrab')).toBe('Default')
    expect(lookName('en', 'sky2')).toBe('The sun’s path')
    expect(lookName('en', 'viewer')).toBe('The stars')
  })
  it('in all 32: the default named by the language’s own «الافتراضي», the others in the language, none numbered', () => {
    const packs = path.join(WEB, 'src/i18n/packs')
    for (const f of fs.readdirSync(packs)) registerPack(f.replace(/\.json$/, ''), JSON.parse(fs.readFileSync(path.join(packs, f), 'utf8')))
    const langs = [...BASE_LANGS, ...PACK_LANGS]
    expect(langs.length).toBe(32)
    for (const l of langs) {
      // (its place to break in a narrow cell, a soft hyphen, is not a letter: ru, 26 December 2026)
      expect(lookName(l as never, 'mihrab').replace(/\u00ad/g, ''), l).toBe((SKY_TEXT as Record<string, { isDefault: string }>)[l].isDefault)
      // «الافتراضي» never the word for «الأصلي» (the builder's first-form parts): ha and ps read «original» before
      expect(lookName(l as never, 'mihrab'), `${l}: default ≠ original`).not.toBe((SKY_TEXT as Record<string, { original: string }>)[l].original)
      for (const id of ['codex1', 'sky1'] as const) expect(lookName(l as never, id), `${l} ${id}`).not.toMatch(/\s[0-9١٢٣۱۲۳১২৩१२३]$/)
      if (l !== 'en') for (const id of ['sky2', 'sky3', 'viewer'] as const) expect(lookName(l as never, id), `${l} ${id}`).not.toBe(lookName('en', id))
      // six distinct names
      expect(new Set(HOME_LOOKS.map((id) => lookName(l as never, id))).size, l).toBe(HOME_LOOKS.length)
    }
  })
  it('no line under the default in the grid: its name is «الافتراضي» itself', () => {
    expect(read('web/src/v2/home/sky/LookSettings.tsx')).not.toMatch(/id === HOME_LOOK_DEFAULT && <span className="v2-look-default">/)
    expect(read('web/src/v2/polish/settings/SettingsPremium.tsx')).not.toMatch(/sp-look-def/)
  })
})
