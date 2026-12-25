import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { DEFAULTS, DESIGN_KEYS, OPTIONS, STEPS, choose, defOf, designOf, draftOf, fits, optionsOf, rebase, startOf } from '../../web/src/v2/home/builder/model'
import { builderText, BUILDER_KEYS, fillB } from '../../web/src/v2/home/builder/strings'
import SO_PACK from '../../web/src/i18n/packs/so.json'
import { registerPack } from '../../web/src/i18n/pack-core'
import { LOOKS, skinOf } from '../../web/src/v2/home/sections/registry'
import { toStored } from '../../web/src/settings'

// add-on 0072-add256 «صمّم صفحتك»: the design, its seven steps, compatibility and the base change, what is kept.

describe('the steps and their options (add256 §2)', () => {
  it('has the seven steps in order', () => {
    expect(STEPS).toEqual(['base', 'hero', 'next', 'ask', 'tiles', 'name', 'cards'])
  })
  it('every option is a registered skin of its section, named in Arabic and English', () => {
    const all: [string, readonly string[]][] = [
      ['crest', OPTIONS.crest],
      ['hero', [...OPTIONS.heroPaper, ...OPTIONS.heroSky]],
      ['next', OPTIONS.next],
      ['ask', OPTIONS.ask],
      ['tiles', OPTIONS.tiles],
      ['name', OPTIONS.name],
      ['cards', OPTIONS.cards],
    ]
    for (const [sec, ids] of all)
      for (const id of ids) {
        expect(skinOf(sec as never, id), `${sec}/${id}`).toBeTruthy()
        expect(builderText('ar').names[id], id).toBeTruthy()
        expect(builderText('en').names[id], id).toBeTruthy()
      }
  })
  it('the header: on paper the crests and the shapes with the Codex heroes; on the sky the Sky heroes', () => {
    expect(optionsOf('hero', 'paper', 'crest')).toEqual(['crest-dawn', 'crest-crown', 'crest-icon'])
    expect(optionsOf('hero', 'paper', 'arch')).toEqual(['mihrab-lobed', 'mihrab-iwan', 'mihrab-band', 'codex1-hero'])
    // decision 411/5: ٢ and ٣ each followed by its first form (build 34's), kept as a choice
    expect(optionsOf('hero', 'sky')).toEqual(['sky1-hero', 'sky2-hero', 'sky2-hero-first', 'sky3-hero', 'sky3-hero-first'])
  })
  it('each step’s default comes first (add256 §2)', () => {
    expect(OPTIONS.next[0]).toBe(DEFAULTS.paper.next)
    expect(OPTIONS.tiles[0]).toBe(DEFAULTS.paper.tiles)
    expect(OPTIONS.name[0]).toBe(DEFAULTS.paper.name)
    expect(OPTIONS.cards[0]).toBe(DEFAULTS.paper.cards)
  })
})

describe('the defaults and the drawn look', () => {
  it('the paper default is «الافتراضي», the sky default «السماء الممتدّة»', () => {
    expect(defOf(DEFAULTS.paper).skins).toEqual(LOOKS.mihrab.skins)
    expect(defOf(DEFAULTS.sky).skins).toEqual(LOOKS.sky1.skins)
    expect(defOf(DEFAULTS.sky).base).toBe('sky')
  })
  it('the band and the page’s sky follow the hero', () => {
    expect(defOf(choose(DEFAULTS.paper, 'hero', 'codex1-hero')).skins.band).toBe('none')
    expect(defOf(choose(DEFAULTS.paper, 'hero', 'mihrab-iwan')).skins.band).toBe('band-kaaba')
    expect(defOf(choose(DEFAULTS.sky, 'hero', 'sky2-hero')).skins.base).toBe('sky-page2')
    expect(defOf(choose(DEFAULTS.sky, 'hero', 'sky3-hero')).skins.base).toBe('sky-page3')
    expect(defOf(choose(DEFAULTS.sky, 'hero', 'sky2-hero-first')).skins.base).toBe('sky-page2')
    expect(defOf(choose(DEFAULTS.sky, 'hero', 'sky3-hero-first')).skins.base).toBe('sky-page3')
  })
  it('the crest goes with a mihrab hero only', () => {
    const c = choose(DEFAULTS.paper, 'hero', 'codex1-hero')
    expect(c.crest).toBe('none')
    const back = choose(c, 'crest', 'crest-icon')
    expect(back.hero).toBe('mihrab-lobed')
    expect(back.crest).toBe('crest-icon')
  })
})

describe('compatibility and the base change (add256 §3)', () => {
  it('every skin declares its base, and fits says whether it may stand on one', () => {
    expect(fits('next', 'next-glass-strip', 'paper')).toBe(false)
    expect(fits('next', 'next-glass-strip', 'sky')).toBe(true)
    expect(fits('next', 'next-simple', 'sky')).toBe(false)
    expect(fits('next', 'nope', 'paper')).toBe(false)
  })
  it('keeps every compatible choice, replaces the others with the new base’s default, and names them', () => {
    const d = { ...DEFAULTS.paper, next: 'next-simple', tiles: 'tiles-shamsa' }
    const r = rebase(d, 'sky')
    expect(r.design.base).toBe('sky')
    for (const k of DESIGN_KEYS) if (k !== 'crest') expect(r.design[k]).toBe(DEFAULTS.sky[k])
    expect(r.design.crest).toBe('none')
    expect(r.changed).toEqual(['hero', 'next', 'ask', 'tiles', 'name', 'cards'])
    // back to paper: the sky's choices replaced again
    const back = rebase({ ...r.design, tiles: 'tiles-squircle' }, 'paper')
    expect(back.design).toEqual({ ...DEFAULTS.paper })
  })
  it('the same base changes nothing', () => {
    expect(rebase(DEFAULTS.paper, 'paper')).toEqual({ design: DEFAULTS.paper, changed: [] })
  })
})

describe('what is kept (add256 §5)', () => {
  it('a stored design is read back, unknown skins fall to the base’s default, a broken one is dropped', () => {
    expect(designOf({ ...DEFAULTS.paper, next: 'next-simple' })?.next).toBe('next-simple')
    expect(designOf({ base: 'paper', next: 'next-glass-strip' })?.next).toBe(DEFAULTS.paper.next)
    expect(designOf({ base: 'moon' })).toBeNull()
    expect(designOf('x')).toBeNull()
    expect(draftOf({ d: DEFAULTS.sky, step: 3 })).toEqual({ d: DEFAULTS.sky, step: 3 })
    expect(draftOf({ d: DEFAULTS.sky, step: 99 })?.step).toBe(0)
    expect(startOf(null, null)).toEqual({ d: DEFAULTS.paper, step: 0 })
    expect(startOf(null, DEFAULTS.sky)).toEqual({ d: DEFAULTS.sky, step: 0 })
  })
  it('the settings keep «تصميمي», whether it is the look, and the draft; nothing for a reader who never built one', () => {
    const base = { lang: 'ar' as const, fontSize: 'md' as const, simple: false, content: 'ar' }
    expect(toStored(base)).toEqual(base)
    const s = toStored({ ...base, mine: DEFAULTS.sky, mineOn: true, draft: { d: DEFAULTS.paper, step: 2 } })
    expect(s.mine).toEqual(DEFAULTS.sky)
    expect(s.mineOn).toBe(true)
    expect(s.draft).toEqual({ d: DEFAULTS.paper, step: 2 })
    expect(toStored({ ...base, mineOn: true }).mineOn).toBeUndefined()
  })
})

describe('the lines (add256 §6)', () => {
  it('Arabic and English by hand, the eight and the 22 packs translated (so yo ha am ku ps ml by Opus, stage E2)', () => {
    expect(builderText('ar').title).toBe('صمّم صفحتك')
    expect(builderText('ar').readyTitle).toBe('صفحتك جاهزة')
    expect(builderText('ur').title).not.toBe(builderText('en').title)
    // a later language's lines live in its pack (web/src/i18n/packs/so.json), registered as the app does on choosing it
    registerPack('so', SO_PACK as never)
    expect(builderText('so').title).not.toBe(builderText('en').title)
    expect(BUILDER_KEYS.length).toBe(45)
    expect(fillB(builderText('ar').optionAria, { name: 'س', state: 'محدد', n: '٣', total: '٧' })).toBe('س، محدد، الخطوة ٣ من ٧')
  })
})

// thumbs255 (add256 §4 in «مظهر يومك»): the looks of add255, «تصميمي» and the entry card's two pages are drawn live from
// their skins (builder/Thumbs.tsx), never a picture with Arabic text; the earlier looks keep their pictures for now.
describe('«مظهر يومك»: the new looks drawn live (thumbs255)', () => {
  const WEB = path.resolve(__dirname, '../../web')
  const src = (f: string) => fs.readFileSync(path.join(WEB, f), 'utf8')
  it('LookSettings draws the add255 looks, «تصميمي» and the entry card with Thumb, and keeps no picture of them', () => {
    const s = src('src/v2/home/sky/LookSettings.tsx')
    expect(s).toMatch(/isNewLook\(id\) \? <Thumb def=\{lookOf\(id, variantSkins\(id, arch, crest\)\)\} section="page"/)
    expect(s).toMatch(/<Thumb def=\{defOf\(designOf\(mine\) \?\? DEFAULTS\.paper\)\} section="page"/)
    expect(s).toMatch(/<Thumb def=\{lookOf\('mihrab'\)\} section="page"/)
    expect(s).toMatch(/<Thumb def=\{lookOf\('sky1'\)\} section="page"/)
    expect(s).not.toMatch(/thumb-(mihrab|codex|sky\d)/)
    // the drawings are made only while the settings show
    expect(s).toMatch(/\{open && page && createPortal\(<ThumbFactory page=\{page\} \/>, document\.body\)\}/)
    for (const id of ['mihrab', 'codex1', 'codex2', 'codex3', 'sky1', 'sky2', 'sky3', 'original', 'drawn']) expect(fs.existsSync(path.join(WEB, `public/sky/thumb-${id}.webp`)), id).toBe(false)
  })
  it('the entry card and the grid draw the same page for the two bases as the builder’s first step (one drawing each)', () => {
    expect(defOf(DEFAULTS.paper).skins).toEqual(LOOKS.mihrab.skins)
    expect(defOf(DEFAULTS.sky).skins).toEqual(LOOKS.sky1.skins)
  })
  it('Thumbs takes a look, not the builder’s design, so «مظهر يومك» needs no builder screen; its styles travel with it', () => {
    const t = src('src/v2/home/builder/Thumbs.tsx')
    expect(t).not.toMatch(/from '\.\/model'/)
    expect(t).toMatch(/import '\.\/thumbs\.css'/)
    expect(src('src/v2/home/builder/thumbs.css')).toMatch(/\.bd-factory \{/)
  })
  // the gate of 25 Dec 2026: the question box's measuring copy was absolute at −10,000 px, so in a right-to-left page every
  // drawing of a page with that box made the page 10,000 px wide, and the builder's row of choices jumped back to its start
  it('nothing kept off the screen’s left widens the page: a box at −10,000 px is fixed (an absolute one counts in the page’s width)', () => {
    const all = (dir: string): string[] =>
      fs.readdirSync(path.join(WEB, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? all(`${dir}/${e.name}`) : /\.(tsx?|jsx?|css)$/.test(e.name) ? [`${dir}/${e.name}`] : []))
    const far = all('src').flatMap((f) => {
      const t = src(f)
      // the block the offset stands in: from the brace before it to the brace after it
      return [...t.matchAll(/-\d{4,}px/g)].map((m) => ({ f, block: t.slice(t.lastIndexOf('{', m.index), t.indexOf('}', m.index)) }))
    })
    expect(far.map((x) => x.f).sort()).toEqual(['src/v2/home/AskCard.tsx', 'src/v2/home/builder/thumbs.css'])
    for (const x of far) expect(x.block, x.f).toMatch(/position: '?fixed/)
  })
})
