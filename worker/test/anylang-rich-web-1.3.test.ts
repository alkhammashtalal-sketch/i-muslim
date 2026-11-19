// The app's side of the explanations on request in a world language (decision 143 of 1.3; web/src/anylang/rich-client.ts,
// AnyRich.tsx, rich-ids.ts): nothing shown without its mark or with a kept Arabic quote that has nothing beside it, what is
// kept read with no request, a failure is «none» with no error, the ids the Worker knows, and the three screens that ask.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { askRich, keptRich, richPieces, showable, type RichDone } from '../../web/src/anylang/rich-client'
import { excerptId, fnv as webFnv, viewId } from '../../web/src/anylang/rich-ids'
import { fnv } from '../src/anylang/rich'
import rich from '../src/config/anylang-rich.json'
import disputed from '../../data/disputed-views.json'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const store = () => {
  const data = new Map<string, string>()
  return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) }
}
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const done: RichDone & { status: string } = {
  status: 'made',
  tr: 'Ia nag-ingon: «فَادْعُوهُ بِهَا» ug kini naglangkob sa pag-ampo.',
  quotes: [{ kind: 'arabic', text: 'فَادْعُوهُ بِهَا', source: 'quran:7:180', beside: { text: 'so invoke Him by them', source: 'quran:7:180', translator: 'Sahih International', lang: 'en', whole: false } }],
  mark: 'machine',
  label: 'ترجمة آلية',
}

describe('rich-client.ts', () => {
  it('shows only a marked translation whose every kept Arabic quote has its human text beside it', () => {
    expect(showable(done)).not.toBeNull()
    expect(showable({ ...done, mark: undefined })).toBeNull()
    expect(showable({ ...done, quotes: [{ ...done.quotes[0], beside: undefined }] })).toBeNull()
    expect(showable({ ...done, tr: 'the quote is missing' })).toBeNull()
  })
  it('asks once, keeps it by language, support language and id, then reads it with no request', async () => {
    const s = store()
    const asked: unknown[] = []
    const post = (async (_url: string, init: RequestInit) => {
      asked.push(JSON.parse(String(init.body)))
      return reply(done)
    }) as unknown as typeof fetch
    expect((await askRich('names', '1.deep.6', 'ceb', 'en', post, s)).tr).toBe(done.tr)
    expect(asked).toEqual([{ id: '1.deep.6', lang: 'ceb', support: 'en' }])
    expect((await askRich('names', '1.deep.6', 'ceb', 'en', post, s)).status).toBe('stored')
    expect(asked).toHaveLength(1)
    expect(keptRich('names', '1.deep.6', 'ceb', 'en', s)?.tr).toBe(done.tr)
    // another support language is another text (its quotes differ)
    expect(keptRich('names', '1.deep.6', 'ceb', 'fr', s)).toBeNull()
  })
  it('before the deploy (404), at a cap, failed, offline, or a text that cannot be shown: nothing kept, nothing thrown', async () => {
    for (const r of [() => reply({ error: 'not_found' }, 404), () => reply({ status: 'capped' }), () => reply({ status: 'failed' }), () => reply({ status: 'unavailable' }), () => reply({ ...done, mark: undefined }), () => Promise.reject(new Error('offline'))]) {
      const s = store()
      const res = await askRich('lessons', 'binbaz:21090:135-343', 'ceb', 'en', (async () => r()) as unknown as typeof fetch, s)
      expect(res.tr).toBeUndefined()
      expect(s.data.size).toBe(0)
    }
  })
  it('the pieces: ours around the quotes, each quote as the data has it', () => {
    expect(richPieces(done)).toEqual([{ text: 'Ia nag-ingon: ' }, { quote: done.quotes[0] }, { text: ' ug kini naglangkob sa pag-ampo.' }])
  })
})

describe('the ids (rich-ids.ts): the Worker’s', () => {
  it('the same FNV-1a, and every view’s id one the Worker has', () => {
    for (const s of ['', 'a', 'حكم التسمية في الوضوء']) expect(webFnv(s)).toBe(fnv(s))
    const lesson = rich.lesson as Record<string, unknown>
    for (const p of disputed.places) p.views.forEach((_, i) => expect(lesson[viewId(p.key, i, 'quote')] && lesson[viewId(p.key, i, 'ruling')], p.key).toBeTruthy())
  })
  it('every scholar’s excerpt the lessons draw by rulingQuote is one the Worker has', () => {
    const lesson = rich.lesson as Record<string, unknown>
    const files = ['web/src/lessons/wudu-data.json', 'web/src/lessons/prayer-data.json', 'web/src/lessons/hajj-data.json']
    let n = 0
    const walk = (o: unknown, key = ''): void => {
      if (Array.isArray(o)) return o.forEach((x) => walk(x, key))
      if (!o || typeof o !== 'object' || key === 'say') return
      const r = o as { src?: string; id?: string; start?: number; end?: number; text?: string }
      if ((r.src === 'binbaz' || r.src === 'binothaimeen') && r.text && r.id != null) {
        n++
        expect(lesson[excerptId({ src: r.src, id: r.id, start: r.start!, end: r.end! })], `${r.src}:${r.id}`).toBeTruthy()
      }
      for (const [k, v] of Object.entries(o)) walk(v, k)
    }
    for (const f of files) walk(JSON.parse(read(f)))
    expect(n).toBeGreaterThan(50)
  })
})

describe('the screens that ask (only in a world language)', () => {
  it('the name card: under each scholar’s quote, each plain sentence and the quote it simplifies', () => {
    const s = read('web/src/v2/daily/names/NameCard.tsx')
    expect(s).toContain('<AnyRich route="names" id={`${n}.${part}.${i}`} />')
    expect(s).toContain('<AnyRich route="names" id={`${n}.${part}.${i}.basis`} />')
  })
  it('the lessons: under every scholar’s excerpt and in every views box, through the host’s slot given in a world language alone', () => {
    for (const f of ['web/src/lessons/wudu/lesson.js', 'web/src/lessons/prayer/lesson.js', 'web/src/lessons/hajj/lesson.js']) {
      const s = read(f)
      expect(s, f).toMatch(/const rich = \(id\) => \(opts\.rich && !offscreen \? opts\.rich\(\{ id \}\) : null\)/)
      expect(s, f).toMatch(/rich\(excerptId\(/)
      expect((s.match(/viewsBlock\(/g) ?? []).length, f).toBe((s.match(/, TR, rich\)/g) ?? []).length)
    }
    expect(read('web/src/lessons/views.js')).toMatch(/rich \? rich\(viewId\(place\.key, i,/)
    const host = read('web/src/lessons/lesson-host.tsx')
    expect(host).toContain('const rich = world ? richSlot : undefined')
    expect(host).toContain('<AnyRich route="lessons" id={x.spec.id} />')
  })
  it('the adhkar of situations: under the note, by the hisn key’s index', () => {
    expect(read('web/src/v2/daily/mawaqif/Mawaqif.tsx')).toContain('<AnyRich route="adhkar" id={`mq:${sit.id}-${cur.index}:note`} />')
  })
  it('AnyRich draws nothing outside a world language, nor before the Worker says anyrich', () => {
    const s = read('web/src/anylang/AnyRich.tsx')
    expect(s).toContain('if (!world) return null')
    expect(s).toContain('setServed(!!s.anyrich)')
    expect(s).toContain("anyText('mark', lang)")
  })
})
