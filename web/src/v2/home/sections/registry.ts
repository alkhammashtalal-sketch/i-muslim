// The home as sections with interchangeable skins (add-on 0072-add255 §1, Talal 26 November 14:25): one page made of
// sections, each drawn by one skin from this registry; a look is a named list of skins (one per section) plus a base.
// Behaviour and data live once, outside the skins: the add253 card gestures, the add254 tile order and its saved order
// (yourday/, daily/shortcuts/), the prayer data (daily/day-clock.ts), the qibla heading (sky/qibla-gem.ts), the sky.
// Every skin declares its base (paper, sky or both), so «صمّم صفحتك» (add-on 0072-add256, not built yet) can offer only
// what fits, and draw each option from the real skin. Every skin is selectable per section in code: lookOf(look,
// overrides) puts any registered skin of a section in place of the look's own.
// Pure: no React (the renderers are in HomeSections.tsx and each look's own chunk). Tested in
// worker/test/home-sections-0072-add255.test.ts.
import type { HomeLook } from '../sky/look'
import NAME_DOME from '../../../config/name-dome.json'

// `crest`: the hero's ornament over the mihrab (add255 §3 «زينة الرأس», the builder's second tab of «الرأس», add256 §2):
// drawn only by a mihrab hero; 'none' under every other hero.
export const SECTION_IDS = ['base', 'hero', 'crest', 'band', 'next', 'ask', 'tiles', 'name', 'cards', 'footer', 'nav'] as const
export type SectionId = (typeof SECTION_IDS)[number]
export type Base = 'paper' | 'sky'
export type SkinBase = Base | 'both'

/** One skin of one section. `chunk`: the lazily loaded chunk that draws it ('main' for the skins the app always has:
 *  today's looks, wrapped as they are). `legacy`: a skin that wraps today's page exactly (pixel-identical). `none`: the
 *  section is not drawn by this skin (the look has no such part, or another skin of the look draws it). */
export type SkinDef = { id: string; section: SectionId; base: SkinBase; chunk: 'main' | 'mihrab' | 'codex' | 'codex2' | 'codex3' | 'glass' | 'arc' | 'sky2' | 'sky3'; legacy?: true; none?: true; tab?: 'crest' | 'arch' }
/** The chunks a skin may need, in the order they load. */
export type Chunk = SkinDef['chunk']

const skin = (section: SectionId, id: string, base: SkinBase, chunk: SkinDef['chunk'], extra: Partial<SkinDef> = {}): SkinDef => ({ id, section, base, chunk, ...extra })

/** Every skin, by section. Today's looks are wrapped, never redrawn: their skins render the same components in the same
 *  order as before add255 (App.tsx and Home.tsx), so they stay pixel-identical. */
export const SKINS: readonly SkinDef[] = [
  // base: the page under everything
  skin('base', 'paper', 'paper', 'main'),
  skin('base', 'sky', 'sky', 'main'),
  // the sky behind the whole page (board PremiumSky's .skyall); glass needs sky behind it
  skin('base', 'sky-page', 'sky', 'glass'),
  skin('base', 'sky-page2', 'sky', 'sky2'),
  skin('base', 'sky-page3', 'sky', 'sky3'),
  // hero: the top of the page
  // the mihrab's shape (add255 §3 «شكل المحراب»): المفصّص (the default), إيوان, إطار مزخرف
  skin('hero', 'mihrab-lobed', 'paper', 'mihrab', { tab: 'arch' }),
  skin('hero', 'mihrab-iwan', 'paper', 'mihrab', { tab: 'arch' }),
  skin('hero', 'mihrab-band', 'paper', 'mihrab', { tab: 'arch' }),
  // المخطوطة المذهّبة ١ (board PremiumCodex): the sky over the folio, on paper
  skin('hero', 'codex1-hero', 'paper', 'codex'),
  // المخطوطة المذهّبة ٢ (board PremiumCodex2): the gilded window over the sky, on paper
  skin('hero', 'codex2-hero', 'paper', 'codex2'),
  // المخطوطة المذهّبة ٣ (board PremiumCodex3): the sky through the 14-lobed arch with its pearls and finial, on paper
  skin('hero', 'codex3-hero', 'paper', 'codex3'),
  // السماء الممتدّة ١ (board PremiumSky): the header and the date over the sky
  skin('hero', 'sky1-hero', 'sky', 'glass'),
  // السماء الممتدّة ٢ و٣ (boards PremiumSky2, PremiumSky3): the big arc over the ridges
  skin('hero', 'sky2-hero', 'sky', 'sky2'),
  skin('hero', 'sky3-hero', 'sky', 'sky3'),
  // decision 411/5: the two heroes as build 34 drew them (the sun's glow over the prayers' names), kept as choices
  skin('hero', 'sky2-hero-first', 'sky', 'sky2'),
  skin('hero', 'sky3-hero-first', 'sky', 'sky3'),
  skin('hero', 'legacy-sky', 'sky', 'main', { legacy: true }),
  skin('hero', 'legacy-instrument', 'sky', 'main', { legacy: true }),
  skin('hero', 'none', 'both', 'main', { none: true }),
  // the ornament over the mihrab (add255 §3 «زينة الرأس», board Crest): فجر ذهبي (the default), مثل الأيقونة, تاج المخطوطة
  skin('crest', 'crest-dawn', 'paper', 'mihrab', { tab: 'crest' }),
  skin('crest', 'crest-icon', 'paper', 'mihrab', { tab: 'crest' }),
  skin('crest', 'crest-crown', 'paper', 'mihrab', { tab: 'crest' }),
  skin('crest', 'none', 'both', 'main', { none: true }),
  // the gold band under the hero, with the qibla in its centre
  skin('band', 'band-kaaba', 'paper', 'mihrab'),
  skin('band', 'none', 'both', 'main', { none: true }),
  // the next prayer
  skin('next', 'next-glyphs', 'paper', 'mihrab'),
  skin('next', 'next-simple', 'paper', 'codex'),
  skin('next', 'next-glass-arc', 'sky', 'glass'),
  skin('next', 'next-gilded', 'paper', 'codex2'),
  skin('next', 'next-lattice', 'paper', 'codex3'),
  skin('next', 'next-glass-ring', 'sky', 'sky2'),
  // decision 411/5: «الصلاة القادمة» of ٢ as build 34 drew it (the prayer's time running under the Kaaba), kept as a choice
  skin('next', 'next-glass-ring-first', 'sky', 'sky2'),
  skin('next', 'next-glass-strip', 'sky', 'sky3'),
  skin('next', 'legacy-line', 'both', 'main', { legacy: true }),
  // the question box (AskCard's behaviour, its voice session included, lives once; a skin only frames it)
  skin('ask', 'ask-capsule', 'paper', 'mihrab'),
  skin('ask', 'ask-codex1', 'paper', 'codex'),
  skin('ask', 'ask-glass', 'sky', 'glass'),
  skin('ask', 'ask-codex2', 'paper', 'codex2'),
  skin('ask', 'ask-corners', 'paper', 'codex3'),
  skin('ask', 'ask-glass-bar', 'sky', 'arc'),
  skin('ask', 'ask-glass-chip', 'sky', 'arc'),
  skin('ask', 'legacy-card', 'both', 'main', { legacy: true }),
  // «يومك»'s tiles, the Name of the day, and the day's cards (YourDay's order and gestures live once)
  skin('tiles', 'tiles-stars', 'paper', 'mihrab'),
  skin('tiles', 'tiles-shamsa', 'paper', 'codex'),
  skin('tiles', 'tiles-glass', 'sky', 'glass'),
  skin('tiles', 'tiles-khatam', 'paper', 'codex2'),
  skin('tiles', 'tiles-squircle', 'sky', 'arc'),
  skin('tiles', 'legacy-yourday', 'both', 'main', { legacy: true }),
  skin('name', 'name-niche', 'paper', 'mihrab'),
  // add-on 0072-add263 §2: «محراب الاسم» as build 33 drew it (the card over the niche, the arch above it and the niche's
  // foot under it), kept as a choice (no design is thrown away); 'name-niche' now holds the card inside the niche
  skin('name', 'name-niche-first', 'paper', 'mihrab'),
  // add-on 0072-add265 §5 (Talal: the card and the dome as one): the card itself in the shape of a dome, nothing behind
  // it; two arches for his choice (mihrab/NameDome.tsx)
  skin('name', 'name-dome-pointed', 'paper', 'mihrab'),
  skin('name', 'name-dome-four', 'paper', 'mihrab'),
  skin('name', 'name-panel', 'paper', 'codex'),
  skin('name', 'name-lapis', 'sky', 'glass'),
  skin('name', 'name-arch', 'paper', 'codex2'),
  skin('name', 'name-lapis-2', 'sky', 'arc'),
  skin('name', 'legacy-yourday', 'both', 'main', { legacy: true }),
  skin('cards', 'cards-surah', 'paper', 'mihrab'),
  skin('cards', 'cards-codex1', 'paper', 'codex'),
  skin('cards', 'cards-glass', 'sky', 'glass'),
  skin('cards', 'cards-codex2', 'paper', 'codex2'),
  skin('cards', 'cards-glass-stack', 'sky', 'arc'),
  // decision 411/5 (Talal 1 December 03:03, «السماء الممتدّة ٢ و٣»): the glass cards with the two pages under each, as
  // build 34 drew them, kept as a choice; 'cards-glass-stack' is now the glass card alone (no card under a card)
  skin('cards', 'cards-glass-stack-first', 'sky', 'arc'),
  skin('cards', 'legacy-yourday', 'both', 'main', { legacy: true }),
  // the page's foot
  skin('footer', 'footer-colophon', 'paper', 'mihrab'),
  skin('footer', 'footer-codex', 'paper', 'codex'),
  skin('footer', 'footer-glass', 'sky', 'glass'),
  skin('footer', 'legacy-footer', 'both', 'main', { legacy: true }),
  // the bar at the bottom: the app's own in every look
  skin('nav', 'app-nav', 'both', 'main', { legacy: true }),
]

export type SkinIds = Record<SectionId, string>
export type LookDef = { id: HomeLook; base: Base; skins: SkinIds }

/** The flag for the Name's skin in the default look (config/name-dome.json, add265 §5): Talal's pick (dome 1) since decision 408
 *  (votes/add265); the other domes and niches stay looks. Only a name skin of the default's own chunk is taken. */
export const NAME_DEFAULT: string = ['name-niche', 'name-dome-pointed', 'name-dome-four'].includes(NAME_DOME.default) ? NAME_DOME.default : 'name-niche'

const LEGACY_BODY = { tiles: 'legacy-yourday', name: 'legacy-yourday', cards: 'legacy-yourday', footer: 'legacy-footer', nav: 'app-nav' } as const
const legacy = (id: HomeLook, hero: string): LookDef => ({
  id,
  base: 'sky',
  skins: { base: 'sky', hero, crest: 'none', band: 'none', next: 'legacy-line', ask: 'legacy-card', ...LEGACY_BODY },
})

/** The looks of «مظهر يومك», each a list of skins. */
export const LOOKS: Record<HomeLook, LookDef> = {
  // add255 §2: «السماء في المحراب», the default
  mihrab: {
    id: 'mihrab',
    base: 'paper',
    skins: { base: 'paper', hero: 'mihrab-lobed', crest: 'crest-dawn', band: 'band-kaaba', next: 'next-glyphs', ask: 'ask-capsule', tiles: 'tiles-stars', name: NAME_DEFAULT, cards: 'cards-surah', footer: 'footer-colophon', nav: 'app-nav' },
  },
  // add255 §3: المخطوطة المذهّبة ١ (board PremiumCodex), on paper
  codex1: {
    id: 'codex1',
    base: 'paper',
    skins: { base: 'paper', hero: 'codex1-hero', crest: 'none', band: 'none', next: 'next-simple', ask: 'ask-codex1', tiles: 'tiles-shamsa', name: 'name-panel', cards: 'cards-codex1', footer: 'footer-codex', nav: 'app-nav' },
  },
  // add255 §3: المخطوطة المذهّبة ٢ (board PremiumCodex2), on paper; its band is the default look's, its foot the colophon
  codex2: {
    id: 'codex2',
    base: 'paper',
    skins: { base: 'paper', hero: 'codex2-hero', crest: 'none', band: 'band-kaaba', next: 'next-gilded', ask: 'ask-codex2', tiles: 'tiles-khatam', name: 'name-arch', cards: 'cards-codex2', footer: 'footer-colophon', nav: 'app-nav' },
  },
  // add255 §3: المخطوطة المذهّبة ٣ (board PremiumCodex3), on paper; the default look was drawn from it, so its band,
  // tiles, Name, cards and foot are the default's own skins
  codex3: {
    id: 'codex3',
    base: 'paper',
    skins: { base: 'paper', hero: 'codex3-hero', crest: 'none', band: 'band-kaaba', next: 'next-lattice', ask: 'ask-corners', tiles: 'tiles-stars', name: NAME_DEFAULT, cards: 'cards-surah', footer: 'footer-colophon', nav: 'app-nav' },
  },
  // add255 §3: السماء الممتدّة ١ (board PremiumSky), on the sky
  sky1: {
    id: 'sky1',
    base: 'sky',
    skins: { base: 'sky-page', hero: 'sky1-hero', crest: 'none', band: 'none', next: 'next-glass-arc', ask: 'ask-glass', tiles: 'tiles-glass', name: 'name-lapis', cards: 'cards-glass', footer: 'footer-glass', nav: 'app-nav' },
  },
  // add255 §3: السماء الممتدّة ٢ و٣ (boards PremiumSky2, PremiumSky3), on the sky; their foot is ١'s
  sky2: {
    id: 'sky2',
    base: 'sky',
    skins: { base: 'sky-page2', hero: 'sky2-hero', crest: 'none', band: 'none', next: 'next-glass-ring', ask: 'ask-glass-bar', tiles: 'tiles-squircle', name: 'name-lapis-2', cards: 'cards-glass-stack', footer: 'footer-glass', nav: 'app-nav' },
  },
  sky3: {
    id: 'sky3',
    base: 'sky',
    skins: { base: 'sky-page3', hero: 'sky3-hero', crest: 'none', band: 'none', next: 'next-glass-strip', ask: 'ask-glass-chip', tiles: 'tiles-squircle', name: 'name-lapis-2', cards: 'cards-glass-stack', footer: 'footer-glass', nav: 'app-nav' },
  },
  // today's looks, wrapped as they are (add222: no look is ever removed)
  sky: legacy('sky', 'legacy-sky'),
  viewer: legacy('viewer', 'legacy-sky'),
  drawn: legacy('drawn', 'legacy-sky'),
  khalil: legacy('khalil', 'legacy-instrument'),
  zaman: legacy('zaman', 'legacy-instrument'),
  maghribi: legacy('maghribi', 'legacy-instrument'),
  original: { ...legacy('original', 'none'), base: 'paper' },
}

export const skinOf = (section: SectionId, id: string): SkinDef | undefined => SKINS.find((s) => s.section === section && s.id === id)
export const skinsOf = (section: SectionId): SkinDef[] => SKINS.filter((s) => s.section === section)
/** Whether a skin may stand on a base (add256 §3: the others show faded with «مع أساس …»). */
export const fitsBase = (s: SkinDef, base: Base) => s.base === 'both' || s.base === base

/** A look with some sections' skins replaced (any registered skin of that section; an unknown id is ignored). */
export function lookOf(look: HomeLook, overrides: Partial<SkinIds> = {}): LookDef {
  const def = LOOKS[look]
  const skins = { ...def.skins }
  for (const id of SECTION_IDS) {
    const want = overrides[id]
    if (want && skinOf(id, want)) skins[id] = want
  }
  const base = (skins.base === 'paper' ? 'paper' : skins.base === 'sky' || skins.base.startsWith('sky-page') ? 'sky' : def.base) as Base
  return { ...def, base, skins }
}

/** The chunks a look needs (one per look: the default's own, never the instruments' nor the sky's). */
export const chunksOf = (def: LookDef) => [...new Set(SECTION_IDS.map((s) => skinOf(s, def.skins[s])?.chunk ?? 'main'))]

/** Whether the look is one of today's, wrapped as it is (every skin in the main bundle): App.tsx then renders the home
 *  exactly as before add255, element for element. */
export const isLegacyLook = (def: LookDef) => chunksOf(def).every((c) => c === 'main')

/** Whether every section of «يومك» is drawn by today's YourDay as it is (no skin context needed). */
export const isLegacyBody = (def: LookDef) => (['tiles', 'name', 'cards'] as const).every((s) => def.skins[s] === 'legacy-yourday')

/** For tests and «صمّم صفحتك»: overrides read from the address (?skin.hero=…&skin.tiles=…); only in a test or dev build
 *  is this consulted by App.tsx. */
export function overridesOf(search: string): Partial<SkinIds> {
  const p = new URLSearchParams(search)
  const out: Partial<SkinIds> = {}
  for (const id of SECTION_IDS) {
    const v = p.get(`skin.${id}`)
    if (v && skinOf(id, v)) out[id] = v
  }
  return out
}
