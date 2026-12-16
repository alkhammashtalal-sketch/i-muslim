// «صمّم صفحتك» (add-on 0072-add256, Talal 26 November 15:24 «موافق», board Builder): the reader builds the home section
// by section from the registry's skins (sections/registry.ts, add255 §1). Pure: the design, its seven steps, the
// compatibility of each skin with the base (§3), the base change, and what is kept in the settings (§5). No React.
// Tested in worker/test/home-builder-0072-add256.test.ts.
import { LOOKS, fitsBase, lookOf, skinOf, type Base, type LookDef, type SkinIds } from '../sections/registry'

/** The reader's design: the base and one skin per section the builder offers. The band, the foot and the bar follow
 *  from these (the band from the hero's own look, the foot from the base, the bar is the app's). */
export type Design = { base: Base; hero: string; crest: string; next: string; ask: string; tiles: string; name: string; cards: string }
export type DesignKey = Exclude<keyof Design, 'base'>
export const DESIGN_KEYS: readonly DesignKey[] = ['hero', 'crest', 'next', 'ask', 'tiles', 'name', 'cards']

/** Each base's default design: the paper's is «السماء في المحراب» (add255 §2), the sky's «السماء الممتدّة ١» (add255 §3). */
const fromLook = (id: 'mihrab' | 'sky1', base: Base): Design => {
  const s = LOOKS[id].skins
  return { base, hero: s.hero, crest: s.crest, next: s.next, ask: s.ask, tiles: s.tiles, name: s.name, cards: s.cards }
}
export const DEFAULTS: Record<Base, Design> = { paper: fromLook('mihrab', 'paper'), sky: fromLook('sky1', 'sky') }

/** The seven steps (add256 §2), in order. `section`: the design key a step chooses (the base for the first). */
export type StepId = 'base' | 'hero' | 'next' | 'ask' | 'tiles' | 'name' | 'cards'
export const STEPS: readonly StepId[] = ['base', 'hero', 'next', 'ask', 'tiles', 'name', 'cards']

/** The options of each step, from the registry, in the order add256 §2 names them (the parts of «المخطوطة المذهّبة ٢»
 *  and «٣» removed with those looks on 16 December, sky/look.ts). The hero step on paper has two tabs
 *  («زينة الرأس»: the crests; «شكل المحراب»: the mihrab's shapes, then the Codex heroes); on the sky, the Sky heroes. */
export const OPTIONS = {
  crest: ['crest-dawn', 'crest-crown', 'crest-icon'],
  heroPaper: ['mihrab-lobed', 'mihrab-iwan', 'mihrab-band', 'codex1-hero'],
  // decision 411/5: each of ٢ and ٣ followed by its first form (build 34's), kept as a choice
  heroSky: ['sky1-hero', 'sky2-hero', 'sky2-hero-first', 'sky3-hero', 'sky3-hero-first'],
  next: ['next-glyphs', 'next-simple', 'next-glass-strip', 'next-glass-arc', 'next-glass-ring', 'next-glass-ring-first'],
  ask: ['ask-capsule', 'ask-codex1', 'ask-glass-bar'],
  tiles: ['tiles-stars', 'tiles-shamsa', 'tiles-squircle'],
  name: ['name-dome-pointed', 'name-dome-four', 'name-niche', 'name-niche-first', 'name-panel', 'name-lapis'],
  // decision 411/5: «السماء الممتدّة ٢ و٣»'s glass cards, and their first form (two pages under each card) kept as a choice
  cards: ['cards-surah', 'cards-codex1', 'cards-glass', 'cards-glass-stack', 'cards-glass-stack-first'],
} as const

/** A step's options on a base (the hero's tab on paper: 'crest' or 'arch'). */
export function optionsOf(step: Exclude<StepId, 'base'>, base: Base, tab: 'crest' | 'arch' = 'arch'): readonly string[] {
  if (step === 'hero') return base === 'sky' ? OPTIONS.heroSky : tab === 'crest' ? OPTIONS.crest : OPTIONS.heroPaper
  return OPTIONS[step]
}

/** Whether a skin fits the base (add256 §3); an unknown id never does. */
export function fits(key: DesignKey, id: string, base: Base) {
  const s = skinOf(key, id)
  return !!s && fitsBase(s, base)
}

/** The crest is drawn only by a mihrab hero: under any other hero it is 'none'; under a mihrab hero, a crest. */
const crestFor = (hero: string, crest: string) => (hero.startsWith('mihrab-') ? (crest.startsWith('crest-') ? crest : 'crest-dawn') : 'none')

/** The design with one section's skin chosen (on its base; the crest follows the hero). */
export function choose(d: Design, key: DesignKey, id: string): Design {
  if (!skinOf(key, id)) return d
  const out = { ...d, [key]: id }
  // a crest chosen under another hero brings the default mihrab back with it
  if (key === 'crest' && !d.hero.startsWith('mihrab-')) out.hero = DEFAULTS.paper.hero
  out.crest = crestFor(out.hero, key === 'crest' ? id : out.crest)
  return out
}

/** The base changed (add256 §3): every compatible choice kept, each other one replaced by the new base's default.
 *  `changed`: the sections replaced, in the steps' order (the crest goes with the hero, never named alone). */
export function rebase(d: Design, base: Base): { design: Design; changed: DesignKey[] } {
  if (d.base === base) return { design: d, changed: [] }
  const out: Design = { ...d, base }
  const changed: DesignKey[] = []
  for (const k of DESIGN_KEYS) {
    if (k === 'crest') continue
    const keep = fits(k, d[k], base) && (k !== 'hero' || (base === 'sky' ? OPTIONS.heroSky : OPTIONS.heroPaper).includes(d[k] as never))
    if (!keep) {
      out[k] = DEFAULTS[base][k]
      changed.push(k)
    }
  }
  out.crest = crestFor(out.hero, d.crest)
  return { design: out, changed }
}

/** The look a design draws (registry.lookOf): the base's default look with every section's skin in place. The band
 *  comes from the hero's own look (the Kaaba band under the mihrab, none under Codex 1 and the sky), the
 *  page's sky from the Sky hero, the foot from the base. */
export function defOf(d: Design): LookDef {
  const look = d.base === 'paper' ? 'mihrab' : 'sky1'
  const band = d.hero === 'codex1-hero' || d.base === 'sky' ? 'none' : 'band-kaaba'
  const base = d.base === 'paper' ? 'paper' : d.hero.startsWith('sky2-hero') ? 'sky-page2' : d.hero.startsWith('sky3-hero') ? 'sky-page3' : 'sky-page'
  const footer = d.base === 'paper' ? 'footer-colophon' : 'footer-glass'
  const skins: Partial<SkinIds> = { base, hero: d.hero, crest: d.crest, band, next: d.next, ask: d.ask, tiles: d.tiles, name: d.name, cards: d.cards, footer }
  return lookOf(look, skins)
}

/** The section a step shows in the preview (its testid on the page, for the ring and the scroll). */
export const STEP_TARGET: Record<StepId, string> = { base: 'page', hero: 'hero', next: 'next', ask: 'ask', tiles: 'tiles', name: 'name', cards: 'cards' }

/** A stored design → the design, or null (an older or broken value: dropped). Unknown skins fall back to the base's
 *  default, so a design kept by a later app still opens, and a part of a removed look (16 December: the parts of
 *  «المخطوطة المذهّبة ٢» and «٣», sky/look.ts RETIRED_LOOKS) silently takes the default's part in its place. */
export function designOf(x: unknown): Design | null {
  if (!x || typeof x !== 'object') return null
  const o = x as Record<string, unknown>
  if (o.base !== 'paper' && o.base !== 'sky') return null
  const base = o.base
  let d: Design = { ...DEFAULTS[base] }
  for (const k of DESIGN_KEYS) if (typeof o[k] === 'string' && fits(k, o[k] as string, base)) d = { ...d, [k]: o[k] as string }
  d.crest = crestFor(d.hero, d.crest)
  return d
}

/** The draft kept when the reader leaves midway (§5): the design and the step reached. */
export type Draft = { d: Design; step: number }
export function draftOf(x: unknown): Draft | null {
  if (!x || typeof x !== 'object') return null
  const o = x as Record<string, unknown>
  const d = designOf(o.d)
  if (!d) return null
  const step = typeof o.step === 'number' && Number.isInteger(o.step) && o.step >= 0 && o.step <= STEPS.length ? o.step : 0
  return { d, step }
}

/** Where the builder starts: the draft, else the saved design, else the paper's default. */
export const startOf = (draft: Draft | null, mine: Design | null): Draft => draft ?? { d: mine ?? DEFAULTS.paper, step: 0 }
