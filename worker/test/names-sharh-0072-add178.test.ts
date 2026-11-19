// Add-on 0072-add178 §3.4 (tier 3 of the Beautiful Names, decision 39): the full explanation of each name in the reader's
// language by method 2, checked by scripts/names/sharh-check.mjs and read by the app through scripts/names/sharh-build.mjs.
import { describe, expect, it } from 'vitest'
import { checkAll, expand, itemFaults, runsFor, scope, stats, textId, unitFaults, LANGS } from '../../scripts/names/sharh-check.mjs'
import { runsOf, contentWords } from '../../scripts/names/sharh-runs.mjs'
import { buildAll, webOf } from '../../scripts/names/sharh-build.mjs'

type Card = { n: number; name: string; items: any[] }
const sc = scope()
const card = (n: number): Card => sc.names.find((c: Card) => c.n === n)!

describe('the names’ full explanation outside Arabic (add-on 0072-add178 §3.4)', () => {
  it('the scope is every quote and plain sentence of the 99 cards, with its basis; ayah and hadith items are not ours to translate', () => {
    expect(sc.names).toHaveLength(99)
    const items = sc.names.flatMap((c: Card) => c.items)
    expect(items.length).toBe(1038)
    expect(items.every((i: any) => i.kind === 'quote' || i.kind === 'simple')).toBe(true)
    expect(items.filter((i: any) => i.kind === 'simple').every((i: any) => i.basis)).toBe(true)
    expect(items.every((i: any) => i.ar && textId(i.ar) === i.tid)).toBe(true)
  })

  it('every language file passes the checker (the Arabic now, the runs, the name as pronounced, the scripts, the marks)', async () => {
    expect(await checkAll()).toEqual([])
  }, 120000)

  it('batch 1 is complete: all 99 names in en, id and tr, all drafts', () => {
    for (const lang of ['en', 'id', 'tr']) {
      const s = stats(lang)
      expect(s, lang).toMatchObject({ names: 99, items: 1038, reviewed: 0 })
    }
    expect(LANGS).toContain('en')
  })

  it('finds the runs of three words or more of an ayah or a hadith (rule A), and not a common collocation', async () => {
    const hadith = await runsOf('أنت الأول فليس قبلك شيء، وأنت الآخر فليس بعدك شيء')
    expect(hadith.some((r: any) => r.kind === 'hadith' && r.words >= 4)).toBe(true)
    const ayah = await runsOf('وإذا مرضت فهو يشفين')
    expect(ayah).toHaveLength(1)
    expect(ayah[0]).toMatchObject({ kind: 'ayah', whole: true })
    expect(await runsOf('الله عز وجل على أن لا')).toEqual([])
    expect(contentWords(['علي', 'ان', 'لا'])).toBe(0)
  })

  it('a whole ayah is its human translation in the language, verbatim; a part of one or a hadith run stays Arabic', async () => {
    const ar = 'وقال إبراهيم عليه السلام: وإذا مرضت فهو يشفين، فنسب المرض إلى نفسه أدبًا.'
    const en = await expand('en', ar, 'Ibrahim said: {1}, attributing the illness to himself.')
    expect(en.faults).toEqual([])
    expect(en.quotes[0]).toMatchObject({ kind: 'human', source: 'quran:26:80', translator: 'Sahih International' })
    expect(en.tr).toContain('«And when I am ill, it is He who cures me»')
    const part = await expand('en', 'ويعلمون يومئذ أن الله هو الحق من إنني أنا الله لا إله إلا أنا', 'x {1}')
    expect(part.quotes.every((q: any) => q.kind === 'arabic')).toBe(true)
    expect((await expand('en', ar, 'no placeholder')).faults.join()).toMatch(/placeholder \{1\} missing/)
  })

  it('the checker refuses a translation that drops the name, keeps Arabic outside a quote, or loses a run', async () => {
    const c = card(1)
    const row = (lang: string, i: number, tr: string, quotes: any[] = []) => ({ ...c.items[i], tr, quotes, mark: 'machine', label: 'ترجمة آلية', translator: 'x', status: 'draft', reviewer: null })
    const plain = c.items.findIndex((i: any) => i.kind === 'simple' && !i.basis?.ar?.includes('﴿'))
    const base = (await (async () => { const f = await itemFaults('en', row('en', plain, 'As-Samad is the One whom all creation turns to.', await expandQuotes(c.items[plain].ar)), c.items[plain], c); return f })())
    expect(base.join()).not.toMatch(/Arabic letters|name «/)
    const u = (tr: string, ar = c.items[plain].ar) => unitFaults('en', 'x', { ar, tr, quotes: [] }, c)
    expect((await u('The One whom all creation turns to.')).join()).toMatch(/not written «As-Samad»/)
    expect((await u('As-Samad is الذي يقصده.')).join()).toMatch(/Arabic letters/)
    expect((await u('As-Samad is the One whom all creation turns to!')).join()).toMatch(/exclamation/)
    expect((await u('')).join()).toMatch(/empty/)
    const ar = 'وإذا مرضت فهو يشفين'
    expect((await unitFaults('en', 'x', { ar, tr: 'Ibrahim said: when I am ill He cures me', quotes: [] }, card(4))).join()).toMatch(/1 run\(s\).*0 quote/)
    const human = { kind: 'human', text: 'a text that is not the ayah', source: 'quran:26:80', translator: 'x' }
    expect((await unitFaults('en', 'x', { ar, tr: 'He said «a text that is not the ayah»', quotes: [human] }, card(4))).join()).toMatch(/not a verbatim span/)
    const arabic = { kind: 'arabic', text: 'غير', source: 'quran:26:80' }
    expect((await unitFaults('en', 'x', { ar, tr: 'He said «غير»', quotes: [arabic] }, card(4))).join()).toMatch(/not the run/)
  })

  it('«الله» is the glossary’s, a stale Arabic or an unreviewed mark is refused, and a reviewed item needs its reviewer and back-translation', async () => {
    const c = card(2)
    const i = c.items.find((x: any) => x.kind === 'quote' && /الله/.test(x.ar.replace(/صلى الله عليه وسلم/g, '')))!
    const ok = { ...i, tr: 'x', quotes: [], mark: 'machine', label: 'ترجمة آلية', translator: 't', status: 'draft', reviewer: null }
    expect((await unitFaults('en', i.id, { ar: i.ar, tr: 'The Lord keeps what He made, and much more than that to keep.', quotes: [] }, c)).join()).toMatch(/glossary/)
    expect((await itemFaults('en', { ...ok, ar: 'غير' }, i, c)).join()).toMatch(/stale/)
    expect((await itemFaults('en', { ...ok, label: 'x' }, i, c)).join()).toMatch(/not marked/)
    expect((await itemFaults('en', { ...ok, status: 'reviewed', reviewer: 'opus' }, i, c)).join()).toMatch(/back-translation/)
    expect((await itemFaults('en', { ...ok, status: 'reviewed', reviewer: null, back: 'b' }, i, c)).join()).toMatch(/reviewer/)
  })

  it('the builder writes reviewed items only, keyed by tier and position, and nothing while every item is a draft', async () => {
    expect(webOf('en')).toBeNull()
    const files = await buildAll()
    expect(Object.keys(files)).toEqual(['index.json'])
    expect(files['index.json'].langs).toEqual({})
  }, 120000)
})

async function expandQuotes(ar: string) {
  const runs = await runsFor(ar)
  return runs.map((r: any) => ({ kind: 'arabic', text: r.text, source: r.id }))
}
