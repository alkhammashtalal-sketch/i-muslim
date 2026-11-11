// The meaning word by word in Persian and Tamil from Quran Foundation (src/qf-wbw.ts; decisions 9 and 24 of
// relay/w1/0072-review-queue/decisions-1.3.md, item A7 of 1.3), against a mocked QF: off by default and off before the
// cache; the keys stay on the server; only words QF gives in the language asked (its English fallback is never served
// as Persian or Tamil); the text as it comes; the end marker is not a word; pages followed; six days of cache in all.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Env } from '../src/index'
import { CACHE_S, QF_CREDIT, resetToken } from '../src/qf'
import { handleQfExtras } from '../src/qf-extras'
import { handleQfWbw, QF_WBW_LANGS, wbwOn, wordsOf } from '../src/qf-wbw'

const ID = 'client-id-test'
const SECRET = 'qfcs_secret_test'
const ON = { QF_CLIENT_ID: ID, QF_CLIENT_SECRET: SECRET, QF_WBW: 'on' } as Env

const fa = (text: string) => ({ text, language_name: 'persian' })
const en = (text: string) => ({ text, language_name: 'english' })
/** QF's verses of a sura as its API writes them: words with their position and char type, the end marker last. */
function verse(key: string, words: ({ text: string; language_name: string } | null)[]) {
  return {
    verse_key: key,
    words: [
      ...words.map((t, i) => ({ id: i + 1, position: i + 1, char_type_name: 'word', translation: t })),
      { id: 99, position: words.length + 1, char_type_name: 'end', translation: en('(1)') },
    ],
  }
}

function fakeQf(pages: Record<string, unknown>[] | ((url: string) => Response)) {
  const calls: { url: string; headers: Record<string, string> }[] = []
  const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    const headers = Object.fromEntries(Object.entries((init?.headers as Record<string, string>) ?? {}).map(([k, v]) => [k.toLowerCase(), v]))
    calls.push({ url, headers })
    if (url.endsWith('/oauth2/token')) return new Response(JSON.stringify({ access_token: 'tok-1', expires_in: 3600 }), { status: 200 })
    if (typeof pages === 'function') return pages(url)
    const n = Number(new URL(url).searchParams.get('page'))
    return pages[n - 1] ? new Response(JSON.stringify(pages[n - 1])) : new Response('{}', { status: 404 })
  })
  return { fetcher: fetcher as unknown as typeof fetch, calls }
}

const get = (path: string, f: typeof fetch, e: Env = ON) => handleQfWbw(new Request(`https://x${path}`), e, new URL(`https://x${path}`), f)

beforeEach(() => resetToken())

describe('the flag (QF_WBW) and the keys', () => {
  it('off by default: 404 «off», nothing asked of QF, nothing cached', async () => {
    const q = fakeQf([])
    for (const e of [{ QF_CLIENT_ID: ID, QF_CLIENT_SECRET: SECRET } as Env, { ...ON, QF_WBW: 'off' } as Env, {} as Env]) {
      const r = (await get('/api/qf/wbw/fa/1', q.fetcher, e))!
      expect(r.status).toBe(404)
      expect(await r.json()).toEqual({ ok: false, error: 'off' })
      expect(r.headers.get('cache-control')).toBe('no-store')
    }
    expect(q.calls).toHaveLength(0)
    expect(wbwOn({ QF_WBW: 'on' } as Env)).toBe(false)
  })

  it('on without the keys is a fault (503), not «off»; other paths are not this route', async () => {
    const q = fakeQf([])
    expect((await get('/api/qf/wbw/fa/1', q.fetcher, { QF_WBW: 'on' } as Env))!.status).toBe(503)
    expect(await get('/api/qf/translit/1', q.fetcher)).toBeNull()
    expect(await handleQfWbw(new Request('https://x/api/qf/wbw/fa/1', { method: 'POST' }), ON, new URL('https://x/api/qf/wbw/fa/1'), q.fetcher)).toBeNull()
    expect(q.calls).toHaveLength(0)
  })

  it('only Persian and Tamil, only suras 1-114', async () => {
    const q = fakeQf([])
    expect(Object.keys(QF_WBW_LANGS).sort()).toEqual(['fa', 'ta'])
    for (const p of ['/api/qf/wbw/de/1', '/api/qf/wbw/en/1', '/api/qf/wbw/fa/0', '/api/qf/wbw/fa/115', '/api/qf/wbw/fa/x']) expect((await get(p, q.fetcher))!.status, p).toBe(404)
    expect(q.calls).toHaveLength(0)
  })
})

describe('the words', () => {
  it('a word is taken only in the language asked; QF\'s English fallback and an empty text are null; the end marker is not a word', () => {
    const v = verse('1:1', [fa('به نام'), en('Allah'), { text: '  ', language_name: 'persian' }, fa('مهربان')])
    expect(wordsOf(v, 'fa')).toEqual(['به نام', null, null, 'مهربان'])
    expect(wordsOf(v, 'ta')).toEqual([null, null, null, null])
    // by position, whatever the order QF lists them in; the text exactly as it came (no trimming, no tags removed)
    const shuffled = { verse_key: '1:2', words: [{ position: 2, char_type_name: 'word', translation: { text: 'ستایش <b>', language_name: 'Persian' } }, { position: 1, char_type_name: 'word', translation: fa(' الله ') }] }
    expect(wordsOf(shuffled, 'fa')).toEqual([' الله ', 'ستایش <b>'])
  })

  it('a sura: its pages followed, its words by ayah, credited to Quran Foundation, cached six days in all', async () => {
    const q = fakeQf([
      { verses: [verse('2:1', [fa('الف لام میم')]), verse('2:2', [fa('این'), fa('کتاب')])], pagination: { next_page: 2 } },
      { verses: [verse('2:3', [fa('کسانی که'), en('believe')])], pagination: { next_page: null } },
    ])
    const r = (await get('/api/qf/wbw/fa/2', q.fetcher))!
    expect(r.status).toBe(200)
    expect(await r.json()).toEqual({ s: 2, lang: 'fa', a: { '1': ['الف لام میم'], '2': ['این', 'کتاب'], '3': ['کسانی که', null] }, source: QF_CREDIT })
    expect(r.headers.get('cache-control')).toBe(`public, max-age=${CACHE_S}`)
    // three days at the edge and three in the browser: six, under the week of QF's terms (§3.1)
    expect(2 * CACHE_S).toBe(6 * 86_400)
    const api = q.calls.filter((c) => !c.url.endsWith('/oauth2/token'))
    expect(api).toHaveLength(2)
    const u = new URL(api[0].url)
    expect(u.pathname).toMatch(/\/content\/api\/v4\/verses\/by_chapter\/2$/)
    expect(u.searchParams.get('words')).toBe('true')
    expect(u.searchParams.get('language')).toBe('fa')
    expect(u.searchParams.get('per_page')).toBe('50')
    expect(api[1].url).toContain('page=2')
    expect(api[0].headers['x-client-id']).toBe(ID)
  })

  it('Tamil the same way', async () => {
    const q = fakeQf([{ verses: [verse('112:1', [{ text: 'கூறுவீராக', language_name: 'tamil' }, { text: 'அவன்', language_name: 'tamil' }])] }])
    expect(await (await get('/api/qf/wbw/ta/112', q.fetcher))!.json()).toMatchObject({ s: 112, lang: 'ta', a: { '1': ['கூறுவீராக', 'அவன்'] } })
  })

  it('QF answers in English alone (no word in the language): 503, never served as Persian', async () => {
    const q = fakeQf([{ verses: [verse('1:1', [en('In (the) name'), en('(of) Allah')])] }])
    const r = (await get('/api/qf/wbw/fa/1', q.fetcher))!
    expect(r.status).toBe(503)
    expect(r.headers.get('cache-control')).toBe('no-store')
  })

  it('QF down or rate-limited: 503, not cached; the secret never in an answer', async () => {
    for (const status of [429, 500]) {
      resetToken()
      const q = fakeQf(() => new Response('{}', { status }))
      const r = (await get('/api/qf/wbw/fa/1', q.fetcher))!
      expect(r.status).toBe(503)
      expect(r.headers.get('cache-control')).toBe('no-store')
      expect(await r.text()).not.toContain(SECRET)
    }
    resetToken()
    const ok = fakeQf([{ verses: [verse('1:1', [fa('به نام')])] }])
    const body = await (await get('/api/qf/wbw/fa/1', ok.fetcher))!.text()
    expect(body).not.toContain(SECRET)
    expect(body).not.toContain(ID)
  })
})

describe('/api/qf/extras says the words are on, only while they are', () => {
  const extras = (e: Env) => handleQfExtras(new Request('https://x/api/qf/extras'), e, new URL('https://x/api/qf/extras'), fakeQf([]).fetcher)
  it('extras off, words on: 200 with wbw and nothing else on', async () => {
    expect(await (await extras(ON))!.json()).toEqual({ reciters: false, pages: false, sync: false, wbw: true })
  })
  it('both off: 404 as before; extras on, words off: the answer of before, without the key', async () => {
    expect((await extras({ QF_CLIENT_ID: ID, QF_CLIENT_SECRET: SECRET } as Env))!.status).toBe(404)
    expect(await (await extras({ QF_CLIENT_ID: ID, QF_CLIENT_SECRET: SECRET, QF_EXTRAS: 'on' } as Env))!.json()).toEqual({ reciters: true, pages: true, sync: false })
    expect(await (await extras({ ...ON, QF_EXTRAS: 'on' } as Env))!.json()).toEqual({ reciters: true, pages: true, sync: false, wbw: true })
  })
})
