// The app-wide link check (add-on 0072-add157 §2.4; scripts/links/check-links.mjs) and the disputed views it guards
// (§2.1–3; data/disputed-views.json). Held here:
//   - the checker itself, on a fake web: a 404, a quote not on its page, a binbaz.org.sa link that lands on another
//     fatwa, a binothaimeen.net page read through the site's API, ≤ 2 requests a second per host, and the folding that
//     lets an edition's marks pass but not a changed word;
//   - every link the app shows, against the cached snapshot (data/link-snapshot.json): checked, HTTP 200, and each
//     attached quote found on its page — so a broken link, or a new one nobody has opened, fails here;
//   - live, with LINKS_LIVE=1: the same links opened now (gently: ≤ 2 requests a second per host);
//   - the disputed views: each ruling is its scholar's own words (a slice of his quote), from the fixed sources only
//     (binbaz.org.sa, binothaimeen.net), in the fixed order (Ibn Baz, Ibn Uthaymeen, then those they report), each
//     lesson box and the «الشافي» card reached, and every fatwa newly quoted listed for the coordinator.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { apiFor, checkLinks, collectLinks, fold, problemsAgainst, quoteKey, readSnapshot } from '../../scripts/links/check-links.mjs'
import disputedData from '../../data/disputed-views.json'
import wudu from '../../web/src/lessons/wudu-data.json'
import prayer from '../../web/src/lessons/prayer-data.json'
import { enrichedOf, NAME_ENTRIES } from '../src/names-day'

type Link = { url: string; quotes: string[]; from: string[] }
type View = { ruling: string; by: string; via?: string; quote: string; site: string; number?: string; id?: string; title: string; series?: string; url: string }
type Place = { key: string; where: string[]; topic?: { ar: string; en: string }; views: View[] }
const disputed = disputedData as unknown as { places: Place[] }
const ROOT = path.resolve(import.meta.dirname, '../..')
const LIVE = process.env.LINKS_LIVE === '1'

describe('the checker, on a fake web', () => {
  const page = (body: string) => ({ status: 200, final: undefined as string | undefined, text: `<html><body>${body}</body></html>` })
  it('a 404, a missing quote, another fatwa and a page read through its API are each caught', async () => {
    const web: Record<string, { status: number; final?: string; text?: string }> = {
      'https://a.example/ok': page('<p>الحَمْدُ لِلّٰهِ ربِّ العالمين</p>'),
      'https://a.example/gone': { status: 404 },
      'https://shamela.ws/book/1/2': page('<p>قال: «إنما الأعمالُ بالنيات»</p>'),
      'https://binbaz.org.sa/fatwas/8104/slug': { status: 200, final: 'https://binbaz.org.sa/fatwas/4592/other', text: '' },
      'https://binothaimeen.net/ar/voice_library/lessonDetails/x/y/01234567-89ab-cdef-0123-456789abcdef': page('<div id="root"></div>'),
      'https://shekhapi.binothaimeen.net/lessons/audios/show/01234567-89ab-cdef-0123-456789abcdef/0/1?getManySectionsWithAllParent=categories_tree&getAllPaths=1': {
        status: 200,
        text: JSON.stringify({ data: { title: { ar: 'حكم التسمية' }, objective: { content: { ar: '<p>التسمية قبل الوضوء ليست بواجبة إنما هي سنة</p>' } } } }),
      },
    }
    const asked: { url: string; at: number }[] = []
    const fetcher = async (url: string) => {
      asked.push({ url, at: Date.now() })
      const r = web[url]
      if (!r) throw new Error(`no such page ${url}`)
      return { ...r, final: r.final ?? url }
    }
    const links: Link[] = [
      { url: 'https://a.example/ok', quotes: [], from: ['t'] },
      { url: 'https://a.example/gone', quotes: [], from: ['t'] },
      { url: 'https://shamela.ws/book/1/2', quotes: ['إنما الأعمال بالنيات', 'إنما الأعمال بالنية'], from: ['t'] },
      { url: 'https://binbaz.org.sa/fatwas/8104/slug', quotes: [], from: ['t'] },
      { url: 'https://binothaimeen.net/ar/voice_library/lessonDetails/x/y/01234567-89ab-cdef-0123-456789abcdef', quotes: ['ليست بواجبة إنما هي سنة'], from: ['t'] },
    ]
    const r = await checkLinks(links, { fetcher, gapMs: 120 })
    expect(r['https://a.example/ok'].ok).toBe(true)
    expect(r['https://a.example/gone']).toMatchObject({ ok: false, status: 404 })
    // the marks of an edition pass («الأعمالُ» and «الأعمال»), a changed word does not («بالنية»)
    expect(r['https://shamela.ws/book/1/2'].quotes).toEqual({ [quoteKey('إنما الأعمال بالنيات')]: true, [quoteKey('إنما الأعمال بالنية')]: false })
    expect(r['https://shamela.ws/book/1/2'].ok).toBe(false)
    expect(r['https://binbaz.org.sa/fatwas/8104/slug']).toMatchObject({ ok: false, error: expect.stringContaining('another fatwa') })
    expect(r['https://binothaimeen.net/ar/voice_library/lessonDetails/x/y/01234567-89ab-cdef-0123-456789abcdef'].ok).toBe(true)
    // one host, one request at a time, at least the gap apart
    const a = asked.filter((x) => x.url.startsWith('https://a.example/'))
    expect(a[1].at - a[0].at).toBeGreaterThanOrEqual(110)
  })

  it('folds an edition’s marks only', () => {
    expect(fold('الصَّوابُ في التَّداوي أنَّه مُستحبٌّ')).toBe(fold('الصواب في التداوي انه مستحب'))
    expect(fold('إلى')).toBe(fold('الي'))
    expect(fold('سنة')).not.toBe(fold('سنن'))
    expect(apiFor('https://binothaimeen.net/ar/voice_library/lessonDetails/a/b/63306ae6-25e7-4679-b447-7791acf88ba5?CategoryTree=true')).toContain('/show/63306ae6-25e7-4679-b447-7791acf88ba5/')
    expect(apiFor('https://binbaz.org.sa/fatwas/8104/x')).toBeNull()
  })
})

describe('every link the app shows (add-on 0072-add157 §2.4)', () => {
  const links = collectLinks(ROOT) as Link[]
  it('gathers the app’s links: the names, the salaf, the fatwas, the lessons, the sources page, the hadiths', () => {
    const urls = links.map((l) => l.url)
    expect(urls.length).toBeGreaterThan(400)
    for (const host of ['shamela.ws', 'binbaz.org.sa', 'binothaimeen.net', 'hadeethenc.com', 'sunnah.com', 'quran.ksu.edu.sa', 'www.alifta.gov.sa'])
      expect(urls.some((u) => new URL(u).host === host), host).toBe(true)
    // the quotes go with their links: the names' and the salaf's words, the named fatwas, the disputed views
    const quoted = links.filter((l) => l.quotes.length)
    for (const f of ['data/names-enriched.json', 'data/salaf-daily.json', 'data/fatwas.json', 'data/disputed-views.json', 'web/src/lessons/wudu-data.json'])
      expect(quoted.some((l) => l.from.includes(f)), f).toBe(true)
    for (const p of disputed.places) for (const v of p.views) expect(links.find((l) => l.url === v.url)?.quotes, v.url).toContain(v.quote)
  })

  it('each is open (HTTP 200) and holds its quote, by the cached snapshot', () => {
    const problems = problemsAgainst(links, readSnapshot())
    expect(problems.map((p: { url: string; why: string }) => `${p.url} — ${p.why}`)).toEqual([])
  })

  it('the links held (reported, not replaced: CLAUDE.md §2) are few, each with its reason and date', () => {
    const held = (readSnapshot() as { held?: Record<string, string> }).held ?? {}
    expect(Object.keys(held).length).toBeLessThanOrEqual(8)
    for (const [u, why] of Object.entries(held)) expect(why, u).toMatch(/\d{1,2} [A-Z][a-z]{2} 20\d\d/)
  })

  it.runIf(LIVE)('each is open and holds its quote, live (LINKS_LIVE=1)', async () => {
    const r = await checkLinks(links)
    const bad = Object.entries(r).filter(([, x]) => !(x as { ok: boolean }).ok)
    expect(bad.map(([u, x]) => `${u} ${JSON.stringify(x)}`)).toEqual([])
  }, 1_800_000)
})

describe('the matters of more than one view (add-on 0072-add157 §2.1–3)', () => {
  it('each view: its scholar’s own words for the ruling, from the fixed sources, with its link, in the fixed order', () => {
    expect(disputed.places.length).toBeGreaterThanOrEqual(14)
    for (const p of disputed.places) {
      expect(p.views.length, p.key).toBeGreaterThanOrEqual(2)
      const rank = (v: View) => (v.by === 'ابن باز' ? 0 : v.by === 'ابن عثيمين' ? 1 : 2)
      expect(p.views.map(rank), p.key).toEqual([...p.views.map(rank)].sort())
      for (const v of p.views) {
        expect(v.quote, `${p.key}: ${v.ruling}`).toContain(v.ruling)
        expect(['binbaz.org.sa', 'binothaimeen.net']).toContain(v.site)
        if (v.site === 'binbaz.org.sa') expect(v.url).toMatch(new RegExp(`^https://binbaz\\.org\\.sa/fatwas/${v.number}/.+`))
        else expect(v.url).toMatch(new RegExp(`^https://binothaimeen\\.net/ar/voice_library/lessonDetails/.+/${v.id}(\\?CategoryTree=true)?$`))
        // a view reported by another scholar names who reports it
        if (rank(v) === 2) expect(v.via, `${p.key}: ${v.by}`).toMatch(/^كما حكاه (ابن باز|ابن عثيمين)$/)
      }
    }
  })

  it('every «فيها أكثر من قول» box of the two lessons and of the five prayers has its views', () => {
    const topics = new Set<string>()
    for (const d of [wudu, prayer] as unknown as { steps: { khilaf?: { topic: { ar: string } } }[] }[]) for (const s of d.steps) if (s.khilaf) topics.add(s.khilaf.topic.ar)
    for (const t of ['التعوذ في الركعات بعد الأولى', 'الصلاة على النبي ﷺ بعد التشهد الأول', 'قراءة المأموم الفاتحة']) topics.add(t)
    const keys = new Set(disputed.places.map((p) => p.key))
    expect([...topics].filter((t) => !keys.has(t))).toEqual([])
  })

  it('«الشافي» keeps Ibn Baz 8104 and carries the matter with Ibn Uthaymeen beside him', () => {
    const e = NAME_ENTRIES.find((x) => x.name === 'الشافي')!
    const k = enrichedOf(e.n).khilaf!
    expect(k.topic.ar).toBe('حكم التداوي')
    expect(k.views[0]).toMatchObject({ ruling: 'الصواب في التداوي أنه مستحب ومشروع', by: 'ابن باز', number: '8104' })
    expect(k.views[1]).toMatchObject({ by: 'ابن عثيمين', site: 'binothaimeen.net' })
    // Ibn Baz's words in «معنى الاسم عند العلماء» stay with their link
    expect(enrichedOf(e.n).meaning!.map((q) => q.text)).toContain('الصواب في التداوي أنه مستحب ومشروع')
    // only the names that have a matter carry one
    expect(NAME_ENTRIES.filter((x) => enrichedOf(x.n).khilaf).map((x) => x.name)).toEqual(['الشافي'])
  })

  it('every fatwa newly quoted is listed for the coordinator (relay/…/disputed-157/named-fatwas.md), when the relay is here', () => {
    const f = path.join(ROOT, 'relay/w1/0072-review-queue/disputed-157/named-fatwas.md')
    if (!fs.existsSync(f)) return
    const md = fs.readFileSync(f, 'utf8')
    for (const p of disputed.places) for (const v of p.views) expect(md, v.url).toContain(v.number ?? v.id!)
  })
})
