// «الأذكار» and the situations in the premium design (relay/w1/topics/mawaqif-premium.md B10; web/src/v2/polish/mawaqif),
// behind VITE_POLISH_EMPTY:
//   item 5 first: HadeethEnc's sections «المنزل» (303) and «المسجد» (306) moved from the adhkar page's buttons into the
//     pages of the home and of the mosque. For each section and each of four languages, the Worker's own answer of
//     /api/adhkar/<section> (an in-memory D1 loaded from data/processed as load-hadith.mjs loads it): every dhikr the
//     adhkar page showed (it drew one card per item of that answer, Adhkar.tsx CatCard) is shown on the situation's page
//     (SituationPremium.tsx MoreList), counted before and after, in the same order, and each card's words are the same
//     letter for letter; the hadith's text, its translation, its grade and takhrij are compared as bytes;
//   item 3: the 28 situations in five groups, in the topic's order, each once;
//   item 6: the adhkar page's sections drawn from the situations are no button of the premium screen, and stay in code;
//   item 1: «الآن» by partNow, no new time computation; item 4: the five sections by their current names;
//   the new words in every language; the motion within CLAUDE.md §11's 200 ms; everything behind the switch.
import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { SqliteD1 } from './d1-sqlite'
import { HAS_HADITH, hadithLines, hadithLinesOf } from './hadith-data'

class MemStorage {
  m = new Map<string, string>()
  getItem = (k: string) => this.m.get(k) ?? null
  setItem = (k: string, v: string) => void this.m.set(k, String(v))
  removeItem = (k: string) => void this.m.delete(k)
  clear = () => this.m.clear()
  key = (i: number) => [...this.m.keys()][i] ?? null
  get length() {
    return this.m.size
  }
}
vi.stubGlobal('localStorage', new MemStorage())
// the time light and its lazy layers are the page's decoration, not its words
vi.mock('../../web/src/v2/daily/day-clock', () => ({ useDaySky: () => ({ state: 'morning' }) }))
vi.mock('../../web/src/v2/daily/names/time-layers-lazy', () => ({ TimeLayer: () => null }))

const ROOT = path.resolve(import.meta.dirname, '../..')
const P = (...x: string[]) => path.join(ROOT, ...x)
const read = (f: string) => fs.readFileSync(P(f), 'utf8')

const { createElement: h } = await import('../../web/node_modules/react')
const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')
const { I18nContext, STRINGS } = await import('../../web/src/i18n')
const { handleAdhkar } = await import('../src/adhkar')
const { CATS } = await import('../../web/src/v2/daily/adhkar/adhkar-model')
const { CatCard } = await import('../../web/src/v2/daily/adhkar/Adhkar')
const { ADHKAR_SECTIONS, isSection, sectionItems, situations } = await import('../../web/src/v2/daily/mawaqif/mawaqif-model')
const { loadSayFiles } = await import('../../web/src/v2/daily/mawaqif/say-load')
const { TOOLS } = await import('../../web/src/v2/daily/strings-tools')
const M = await import('../../web/src/v2/polish/mawaqif/mawaqif-premium')
const { MoreList } = await import('../../web/src/v2/polish/mawaqif/SituationPremium')
const { AdhkarHome } = await import('../../web/src/v2/polish/mawaqif/AdhkarPremium')
const { MQ_PREMIUM_TEXT } = await import('../../web/src/v2/polish/mawaqif/strings-mawaqif-premium')
const { MOTION, MOTION_CAP } = await import('../../web/src/v2/motion/tokens')
const { LANG_REGISTRY, PACK_LANGS } = await import('../../shared/langs')
import type { Env } from '../src/index'

type Lang = keyof typeof STRINGS
const ctx = (lang: Lang) => ({ lang, t: STRINGS[lang], content: lang, world: null })
const render = (lang: Lang, node: unknown) => renderToStaticMarkup(h(I18nContext.Provider, { value: ctx(lang) }, node as never))
const decode = (s: string) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, x) => String.fromCodePoint(parseInt(x, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
/** The rendered cards, each its hadith's id and its text runs in order (tags dropped, entities decoded). */
function cards(html: string): { id: string; runs: string[]; html: string }[] {
  const parts = html.split(/(?=<section class="tool-card" data-hadith=")/).filter((x) => x.startsWith('<section class="tool-card"'))
  return parts.map((p) => ({
    id: /data-hadith="([^"]+)"/.exec(p)![1],
    runs: [...p.matchAll(/>([^<]+)</g)].map((m) => decode(m[1]).trim()).filter(Boolean),
    html: p,
  }))
}
/** The text of the first element of a class inside a card, its tags dropped and nothing trimmed (the bytes as shown). */
function textOf(html: string, cls: string): string | null {
  const at = html.indexOf(`class="${cls}"`)
  if (at < 0) return null
  // the element's tag name and its matching close, counted
  const open = html.lastIndexOf('<', at)
  const tag = /^<([a-z0-9]+)/.exec(html.slice(open))![1]
  let depth = 0
  const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'g')
  re.lastIndex = open
  let m: RegExpExecArray | null
  let end = -1
  while ((m = re.exec(html))) {
    depth += m[1] ? -1 : 1
    if (depth === 0) {
      end = m.index
      break
    }
  }
  const inner = html.slice(html.indexOf('>', open) + 1, end)
  return decode(inner.replace(/<[^>]+>/g, ''))
}

// ── item 5: the Worker's answer for the two sections, from data/processed ──
type Row = { id: string; lang: string; title: string | null; hadeeth: string; attribution?: string; grade?: string; class?: string; tier?: string; version?: string; categories?: unknown }
type Out = { id: string; title: string | null; text: string; grade: string | null; attribution: string | null; translation?: { lang: string; text: string; grade: string | null; attribution: string | null } }
const parse = (lines: string[]) => lines.filter((l) => l.trim()).map((l) => JSON.parse(l) as Row)
const cats = (v: unknown) => (Array.isArray(v) ? v.map(String) : typeof v === 'string' && v.startsWith('[') ? (JSON.parse(v) as unknown[]).map(String) : [])
const MOVED = ['303', '306'] as const
const LANGS: Lang[] = ['ar', 'en', 'ur', 'fr']

describe.skipIf(!HAS_HADITH)('item 5: «المنزل» and «المسجد» moved into the situations’ pages, every dhikr, letter for letter', () => {
  let env: Env
  beforeAll(() => {
    const arRows = parse(hadithLines('ar')).filter((r) => cats(r.categories).some((c) => (MOVED as readonly string[]).includes(c)))
    const all = parse(hadithLinesOf(arRows.map((r) => r.id)))
    const db = new DatabaseSync(':memory:')
    db.exec(read('worker/migrations/0008_hadiths.sql'))
    const ins = db.prepare('INSERT INTO hadiths (id, lang, title, text, attribution, grade, class, tier, version) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    const cat = db.prepare('INSERT OR REPLACE INTO hadith_categories (category, id, tier) VALUES (?, ?, ?)')
    for (const r of all) ins.run(r.id, r.lang, r.title ?? null, r.hadeeth, r.attribution ?? null, r.grade ?? null, r.class ?? null, String(r.tier ?? ''), r.version ?? null)
    for (const r of arRows) for (const c of cats(r.categories)) cat.run(c, r.id, String(r.tier ?? ''))
    env = { DB: new SqliteD1(db) } as unknown as Env
  }, 120_000)
  const served = async (c: string, lang: string) => {
    const res = await handleAdhkar(new Request(`https://x.test/api/adhkar/${c}?lang=${lang}`), env, new URL(`https://x.test/api/adhkar/${c}?lang=${lang}`))
    return ((await res!.json()) as { items: Out[] }).items
  }

  const counts: string[] = []
  for (const c of MOVED)
    for (const lang of LANGS)
      it(`${c} in ${lang}: the same dhikrs counted before and after, in order, their words and bytes unchanged`, async () => {
        const items = await served(c, lang)
        expect(items.length, `${c} has hadiths`).toBeGreaterThan(0)
        const say = await loadSayFiles(lang)
        const notesF = P('data/adhkar-notes', `${lang}.json`)
        const notes = lang !== 'ar' && fs.existsSync(notesF) ? JSON.parse(fs.readFileSync(notesF, 'utf8')) : null
        // before: the adhkar page's section, one card per item of the answer (Adhkar.tsx: state.items.map → CatCard)
        const before = cards(items.map((x) => render(lang, h(CatCard, { h: x as never, say, notes }))).join(''))
        // after: the situation page's «أذكار أخرى في الموضوع» (SituationPremium.tsx MoreInTopic → MoreList)
        const after = cards(render(lang, h(MoreList, { items: items as never, say, notes })))
        counts.push(`${c} ${lang}: before ${before.length}, after ${after.length}, served ${items.length}`)
        expect(after.length).toBe(before.length)
        expect(after.length).toBe(items.length)
        expect(after.map((x) => x.id)).toEqual(items.map((x) => x.id))
        expect(after.map((x) => x.id)).toEqual(before.map((x) => x.id))
        for (let i = 0; i < items.length; i++) {
          const it = items[i]
          expect(after[i].runs, `${c} ${lang} ${it.id}`).toEqual(before[i].runs)
          // the hadith as HadeethEnc has it, byte for byte, in the card
          const shown = textOf(after[i].html, 'tool-text')
          expect(Buffer.from(shown ?? '', 'utf8').equals(Buffer.from(it.text, 'utf8')), `${c} ${lang} ${it.id} text bytes`).toBe(true)
          const all = after[i].runs.join('\n')
          if (it.grade) expect(all).toContain(it.grade)
          if (it.attribution) expect(all).toContain(it.attribution.trim())
          if (lang !== 'ar' && it.translation?.text) {
            const tr = textOf(after[i].html, 'tool-tr')
            expect(tr, `${c} ${lang} ${it.id} translation`).not.toBeNull()
            expect(Buffer.from(tr!, 'utf8').includes(Buffer.from(it.translation.text, 'utf8')), `${c} ${lang} ${it.id} translation bytes`).toBe(true)
          }
        }
      })

  it('the counts (for the report)', () => {
    if (counts.length) fs.writeFileSync(path.join(process.env.TMPDIR ?? '/tmp', 'mawaqif-premium-140-counts.txt'), `${counts.join('\n')}\n`)
    expect(counts.length).toBe(MOVED.length * LANGS.length)
  })
})

describe('item 5: where the two sections go', () => {
  it('the home’s page carries 303 and the mosque’s 306; the switch’s list has neither, so each is shown once', () => {
    expect(M.MORE_OF).toEqual({ home: '303', mosque: '306' })
    expect(M.DUAS_CATS).not.toContain('303')
    expect(M.DUAS_CATS).not.toContain('306')
    // still sections of the adhkar page's data, unchanged
    expect(CATS).toContain('303')
    expect(CATS).toContain('306')
  })
  it('the situation page renders the moved section with the adhkar page’s card and its line, and only behind the switch', () => {
    const sp = read('web/src/v2/polish/mawaqif/SituationPremium.tsx')
    expect(sp).toMatch(/<CatCard key=\{h\.id\} h=\{h\} say=\{say\} notes=\{notes\} \/>/)
    expect(sp).toMatch(/getAdhkar\(cat, content\)/)
    expect(sp).toMatch(/\{s\.adhkarNote\}/)
    expect(sp).toMatch(/\{more && <MoreInTopic cat=\{more\} \/>\}/)
    // the adhkar page's own category list draws the same card
    const ad = read('web/src/v2/daily/adhkar/Adhkar.tsx')
    expect(ad).toMatch(/<CatCard h=\{h\} say=\{say\} notes=\{notes\} \/>/)
  })
})

describe('item 3: the 28 situations in five groups, in order', () => {
  it('the groups and their order are the topic’s', () => {
    expect(M.MQ_GROUPS.map((g) => [g.key, [...g.ids]])).toEqual([
      ['groupDay', ['waking', 'home', 'toilet', 'mosque', 'adhan', 'food', 'clothes', 'sleep']],
      ['groupSky', ['travel', 'rain', 'wind', 'crescent']],
      ['groupFasting', ['fasting', 'iftar']],
      ['groupStates', ['distress', 'anger', 'pain', 'calamity', 'fear', 'debt', 'istikhara', 'dream']],
      ['groupPeople', ['sneeze', 'sick', 'condolence', 'majlis', 'graves', 'marriage']],
    ])
    expect(M.MQ_GROUPS.find((g) => g.key === 'groupFasting')).toHaveProperty('wide', true)
  })
  it('every situation of the table in exactly one group, none left out, none made up', () => {
    const list = situations()
    expect(list.length).toBe(28)
    const grouped = M.groupsOf(list).flatMap((g) => g.items.map((s) => s.id))
    expect(grouped.length).toBe(28)
    expect(new Set(grouped).size).toBe(28)
    expect([...grouped].sort()).toEqual(list.map((s) => s.id).sort())
  })
  it('the home draws the groups in order, each card the situation’s own name and icon', () => {
    for (const lang of ['ar', 'en', 'ur'] as Lang[]) {
      const html = render(lang, h(AdhkarHome, { choice: 'mawaqif', onChoice: () => {}, onOpen: () => {} }))
      const groups = [...html.matchAll(/data-testid="mq-group-(\w+)"/g)].map((m) => m[1])
      expect(groups).toEqual(M.MQ_GROUPS.map((g) => g.key))
      const tiles = [...html.matchAll(/class="mq-ptile" href="\/mawaqif\/(\w+)"/g)].map((m) => m[1])
      expect(tiles).toEqual(M.MQ_GROUPS.flatMap((g) => [...g.ids]))
      for (const s of situations()) expect(decode(html)).toContain(s.name[lang])
      // the group names in the reader's language
      for (const g of M.MQ_GROUPS) expect(decode(html)).toContain(MQ_PREMIUM_TEXT[lang][g.key])
    }
  })
})

describe('item 6: the duplicate sections are no button here, and stay in the code', () => {
  it('the sections drawn from the situations are the five, still in code and still opened by an old link', () => {
    expect(M.HIDDEN_SECTIONS).toEqual(['travel', 'sleep', 'toilet', 'food', 'fasting'])
    for (const k of M.HIDDEN_SECTIONS) {
      expect(isSection(k)).toBe(true)
      expect(sectionItems(k).length, k).toBeGreaterThan(0)
    }
    expect(Object.keys(ADHKAR_SECTIONS)).toEqual(M.HIDDEN_SECTIONS)
    const ad = read('web/src/v2/daily/adhkar/Adhkar.tsx')
    expect(ad).toMatch(/function SectionCards/)
    expect(ad).toMatch(/if \(asked && isSection\(asked\) && sectionsShown\(\)\.includes\(asked\)\) return asked/)
  })
  it('the premium home offers no button for them: no chip, no section; their situations are cards', () => {
    for (const choice of ['mawaqif', 'duas'] as const) {
      const html = render('ar', h(AdhkarHome, { choice, onChoice: () => {}, onOpen: () => {} }))
      expect(html).not.toMatch(/tool-chip/)
      for (const k of M.HIDDEN_SECTIONS) expect(html).not.toMatch(new RegExp(`data-testid="chip-${k}"`))
      // the buttons the home has: the three times, the switch's two, and the sections or the situations
      const buttons = [...html.matchAll(/data-testid="(mq-time-\w+|mq-tab-\w+|mq-cat-\d+)"/g)].map((m) => m[1])
      expect(buttons.filter((b) => b.startsWith('mq-time-'))).toEqual(['mq-time-morning', 'mq-time-evening', 'mq-time-night'])
      expect(buttons.filter((b) => b.startsWith('mq-tab-'))).toEqual(['mq-tab-mawaqif', 'mq-tab-duas'])
    }
    expect(M.premiumChoices(situations()).filter((c) => (M.HIDDEN_SECTIONS as string[]).includes(c))).toEqual([])
  })
})

describe('item 4: «أذكار وأدعية», the five sections by their current names', () => {
  it('465, 313, 302, 307, 308 in order, each named as the adhkar page names it', () => {
    expect([...M.DUAS_CATS]).toEqual(['465', '313', '302', '307', '308'])
    for (const lang of ['ar', 'en', 'ur'] as Lang[]) {
      const html = render(lang, h(AdhkarHome, { choice: 'duas', onChoice: () => {}, onOpen: () => {} }))
      const rows = [...html.matchAll(/data-testid="mq-cat-(\d+)"[^>]*>([\s\S]*?)<\/button>/g)].map((m) => [m[1], decode(m[2].replace(/<[^>]+>/g, '')).trim()])
      expect(rows).toEqual(M.DUAS_CATS.map((c) => [c, TOOLS[lang].cat[c]]))
    }
  })
})

describe('item 1: «الآن» by the adhkar page’s own function', () => {
  it('the home reads nowPart and nothing else of the clock', () => {
    const src = read('web/src/v2/polish/mawaqif/AdhkarPremium.tsx')
    expect(src).toMatch(/useState\(\(\) => nowPart\(\)\)/)
    expect(src).not.toMatch(/new Date|dayTimes|getHours|savedPlace/)
    // without a saved place the clock decides (adhkar-model.ts); one card is marked, the morning's or the evening's, and none from noon to
    // Asr, for the evening's time is in from the zawal (the council of 25 December 2026)
    for (const [at, marked] of [[8, 'morning'], [13, null], [17, 'evening']] as const) {
      vi.useFakeTimers({ now: new Date(2026, 11, 15, at), toFake: ['Date'] })
      const html = render('ar', h(AdhkarHome, { choice: 'mawaqif', onChoice: () => {}, onOpen: () => {} }))
      vi.useRealTimers()
      expect((html.match(/data-testid="mq-now"/g) ?? []).length, String(at)).toBe(marked ? 1 : 0)
      expect(/data-testid="mq-time-(\w+)" aria-current="time"/.exec(html)?.[1] ?? null, String(at)).toBe(marked)
    }
  })
})

describe('the new words, in every language (CLAUDE.md §4)', () => {
  const keys = Object.keys(MQ_PREMIUM_TEXT.ar) as (keyof (typeof MQ_PREMIUM_TEXT)['ar'])[]
  it('every key, non-empty, in all the languages; the later ones from their packs, not English', () => {
    for (const l of LANG_REGISTRY.map((x) => x.code) as Lang[]) for (const k of keys) expect(MQ_PREMIUM_TEXT[l][k], `${l}.${k}`).toMatch(/\S/)
    const table = 'web/src/v2/polish/mawaqif/strings-mawaqif-premium.ts#MQ_PREMIUM_TEXT'
    for (const l of PACK_LANGS) {
      const pack = JSON.parse(read(`web/src/i18n/packs/${l}.json`)) as Record<string, Record<string, string>>
      expect(Object.keys(pack[table] ?? {}).sort(), l).toEqual([...keys].sort())
      expect(pack[table].groupDay, l).not.toBe(MQ_PREMIUM_TEXT.en.groupDay)
    }
  })
  it('labels only: no dhikr, hadith or ayah among them', () => {
    const src = read('web/src/v2/polish/mawaqif/strings-mawaqif-premium.ts')
    expect(src).not.toMatch(/[ًٌٍَُِّْ]/) // no diacritised text
  })
})

describe('motion within 200 ms (CLAUDE.md §11), on the shared tokens', () => {
  it('every duration in the style sheet is a token, the tokens at most 200 ms', () => {
    expect(Math.max(...Object.values(MOTION))).toBeLessThanOrEqual(MOTION_CAP)
    expect(MOTION_CAP).toBe(200)
    const css = read('web/src/v2/polish/mawaqif/mawaqif-premium.css')
    for (const m of css.matchAll(/(?:animation|transition)\s*:([^;]+);/g)) {
      for (const part of m[1].split(',')) {
        const ms = [...part.matchAll(/(\d+)ms/g)].map((x) => Number(x[1]))
        // a literal time is only a delay (the glow's hold), never a duration
        if (ms.length) expect(part, part).toMatch(/var\(--motion-(fast|base|slow)\)/)
      }
    }
  })
  it('the view transition and its fallback, and nothing moves with «تقليل الحركة»', () => {
    const css = read('web/src/v2/polish/mawaqif/mawaqif-premium.css')
    expect(css).toMatch(/view-transition-name: mq-icon/)
    expect(css).toMatch(/\.mq-grow \{/)
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*\.mq-tc\.mq-glow,\s*\.mq-grow \{\s*animation: none/)
    const mo = read('web/src/v2/polish/mawaqif/motion-mawaqif.ts')
    expect(mo).toMatch(/startViewTransition/)
    expect(mo).toMatch(/reduced\(\)/)
  })
})

describe('behind the switch: off, the page is as it was', () => {
  const files = ['web/src/App.tsx', 'web/src/v2/daily/adhkar/Adhkar.tsx', 'web/src/v2/daily/mawaqif/Mawaqif.tsx']
  it('every premium branch reads VITE_POLISH_EMPTY === "on" where it is written, and the chunks are only imported lazily', () => {
    for (const f of files) {
      const src = read(f)
      expect(src, f).not.toMatch(/^import [^\n]*polish\/mawaqif/m)
      for (const m of src.matchAll(/import\('([^']*polish\/mawaqif[^']*)'\)/g)) expect(src.slice(Math.max(0, m.index! - 140), m.index), `${f} ${m[1]}`).toMatch(/import\.meta\.env\.VITE_POLISH_EMPTY === 'on' \?/)
    }
    const ad = read('web/src/v2/daily/adhkar/Adhkar.tsx')
    expect(ad).toMatch(/if \(import\.meta\.env\.VITE_POLISH_EMPTY === 'on'\) return premiumCat\(\)/)
    expect(ad).toMatch(/if \(import\.meta\.env\.VITE_POLISH_EMPTY === 'on'\) \{\n\s+\/\/ B10/)
    expect(read('web/src/App.tsx')).toMatch(/const premiumAdhkar = import\.meta\.env\.VITE_POLISH_EMPTY === 'on' &&/)
  })
})
