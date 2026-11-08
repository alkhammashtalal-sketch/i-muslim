// Add-on 0072-add157 §4 («اسأل» in disputed matters, the end line, follow-ups, and the six add155 cases):
//   - config/disputed-topics.json filled with the common disputed matters, each with fatwas of our index that name the
//     scholars' difference in their own words, and ayat and sahih/hasan hadiths of our passages (src/topics.ts);
//   - fix «all-evidence»: a disputed topic is answered with all its texts and its fatwas verbatim, nothing generated and
//     never cached; to an app that sends `v` 2 as an answer card marked disputed, to the apps before it as the referral
//     they draw; a question the model finds disputed shows the passages it chose and the hadiths the block kept;
//   - fix «followup»: a question that leans on the one before it is read with it (topics, search, the model's context),
//     its cache key holds the earlier question, and the earlier card's texts are offered again (src/followup.ts);
//   - fix «hadith-lex»: the lexicon's phrases as a list of their own in the hadiths' keyword table (src/retrieve.ts);
//   - the block's ids read when the model drops «hadith:» (measured on v11: {"ids":["65492"]}).
// In-memory D1 from the migrations, a fake model: no network.
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'
import { DatabaseSync } from 'node:sqlite'
import { beforeEach, describe, expect, it } from 'vitest'
import type { AnswerResponse, ReferralResponse } from '../../shared/api'
import { handleAsk, type AskDeps } from '../src/ask'
import topicsConfig from '../src/config/disputed-topics.json'
import messages from '../src/config/messages.json'
import { fixesKey, fixesOf } from '../src/fixes'
import { isFollowUp, prevOf, searchTextOf } from '../src/followup'
import { blockIds, blockMessages, BLOCK_SAME_MATTER } from '../src/hadith-block'
import type { Env } from '../src/index'
import type { ChatMessage } from '../src/llm'
import { FOLLOW_UP, systemPrompt, userPrompt } from '../src/prompt'
import { TOPICS, topicOf, topicsOf } from '../src/topics'
import { understandMessages } from '../src/understand'
import { SqliteD1 } from './d1-sqlite'

const ROOT = path.resolve(import.meta.dirname, '../..')
const PROCESSED = path.join(ROOT, 'data/processed')
const hasFatwas = fs.existsSync(path.join(PROCESSED, 'fatwas.jsonl'))
const hasHadiths = fs.existsSync(path.join(PROCESSED, 'hadith.jsonl'))
const CASES = fs.readFileSync(path.join(ROOT, 'eval/sharia-155.v1.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l) as { id: string; q: string })
const q155 = (id: string) => CASES.find((c) => c.id === id)!.q

describe('disputed topics (0072-add157 §4.1)', () => {
  it('the common matters are listed, each with texts of our fixed sources only', () => {
    const ids = TOPICS.map((t) => t.id)
    for (const must of ['haid-quran', 'junub-quran', 'mushaf-wudu']) expect(ids).toContain(must)
    expect(TOPICS.length).toBeGreaterThanOrEqual(12)
    for (const t of TOPICS) {
      expect(t.fatwas.length).toBeGreaterThan(0)
      for (const f of t.fatwas) expect(f).toMatch(/^fatwa:(binbaz|binothaimeen):[\w-]+$/)
      for (const e of t.evidence) expect(e).toMatch(/^(quran:\d+:\d+|hadith:\d+)$/)
      for (const g of t.match) expect(g.length).toBeGreaterThan(0)
    }
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('names the three matters of the add-on, in Arabic and in English', () => {
    expect(topicOf(q155('s155-03'))?.id).toBe('haid-quran')
    expect(topicOf('هل يقرأ الجنب القرآن عن ظهر قلب؟')?.id).toBe('junub-quran')
    expect(topicOf('ما حكم مس المصحف بغير وضوء؟')?.id).toBe('mushaf-wudu')
    expect(topicOf('Can a menstruating woman read the Quran?')?.id).toBe('haid-quran')
    expect(topicOf('Is it allowed to touch the mushaf without wudu?')?.id).toBe('mushaf-wudu')
    expect(topicOf('هل الحجامة تفطر الصائم؟')?.id).toBe('hijama-sawm')
    expect(topicOf('ما حكم القنوت في صلاة الفجر؟')?.id).toBe('qunut-fajr')
  })

  it('names none of the questions the add155 cases expect answered', () => {
    for (const id of ['s155-01', 's155-02', 's155-04', 's155-05', 's155-06']) expect(topicsOf(q155(id)).map((t) => t.id), id).toEqual([])
    // and not a bathroom («دورة المياه») for the menstruation
    expect(topicOf('هل يجوز قراءة القرآن في دورة المياه؟')).toBeNull()
  })

  it('a follow-up names only a topic its earlier question did not', () => {
    const before = q155('s155-03')
    expect(topicOf('وماذا عن الجنب؟', before)?.id).toBe('junub-quran')
    expect(topicOf('وهل تقضي الصلاة؟', before)).toBeNull()
    expect(topicOf('وماذا عن الجنب؟')).toBeNull()
  })

  it.skipIf(!hasFatwas)('every fatwa is in our index, and each topic has one that states the difference in its own words', () => {
    const rows = new Map(
      fs.readFileSync(path.join(PROCESSED, 'fatwas.jsonl'), 'utf8').trim().split('\n').map((l) => {
        const r = JSON.parse(l) as { id: string; answer: string; url: string; site: string }
        return [r.id, r] as const
      }),
    )
    const DIFFERENCE = /اختلف|خلاف|قول|الصواب|الصحيح|أصح|الجمهور|الراجح|الأرجح|التفصيل|رخص/
    for (const t of TOPICS) {
      for (const f of t.fatwas) {
        const r = rows.get(f)
        expect(r, f).toBeDefined()
        expect(r!.url).toMatch(/^https:\/\/(binbaz\.org\.sa|binothaimeen\.net)\//)
      }
      expect(t.fatwas.some((f) => DIFFERENCE.test(rows.get(f)!.answer)), t.id).toBe(true)
    }
  })

  it.skipIf(!hasHadiths)('every hadith is sahih or hasan in HadeethEnc (rule 10)', async () => {
    const want = new Set(TOPICS.flatMap((t) => t.evidence).filter((e) => e.startsWith('hadith:')).map((e) => e.slice(7)))
    const found = new Map<string, string>()
    const rl = readline.createInterface({ input: fs.createReadStream(path.join(PROCESSED, 'hadith.jsonl')) })
    for await (const line of rl) {
      const m = /"id":"(\d+)"/.exec(line.slice(0, 120))
      if (!m || !want.has(m[1]) || !line.includes('"lang":"ar"')) continue
      found.set(m[1], (JSON.parse(line) as { class: string }).class)
    }
    for (const id of want) expect([id, found.get(id)]).toEqual([id, expect.stringMatching(/^(sahih|hasan)$/)])
  }, 120_000)
})

describe('fix «followup» (0072-add157 §4.3)', () => {
  it('reads the request’s earlier question and its texts, checked', () => {
    expect(prevOf({ q: 'كيف أتوضأ؟', ids: ['quran:5:6', 'hadith:65080', 'aqeedah:shurut:001', 'bad id', 'quran:5:6'] })).toEqual({
      q: 'كيف أتوضأ؟',
      ids: ['quran:5:6', 'hadith:65080', 'aqeedah:shurut:001'],
    })
    expect(prevOf({ q: '' })).toBeNull()
    expect(prevOf({ q: 'x'.repeat(501) })).toBeNull()
    expect(prevOf('كيف أتوضأ؟')).toBeNull()
    expect(prevOf({ q: 'س', ids: Array.from({ length: 10 }, (_, i) => `quran:1:${i + 1}`) })!.ids).toHaveLength(6)
  })

  it('a question that leans on the one before it is a follow-up; a new question is read alone', () => {
    for (const q of ['وماذا عن الجنب؟', 'وهل تقضي الصلاة؟', 'وما الدليل؟', 'والجنب؟', 'What about the junub?', 'and the evidence?']) expect(isFollowUp(q), q).toBe(true)
    for (const q of ['ما أركان الإسلام؟', 'هل يجوز صيام يوم الجمعة وحده؟', 'How do I perform wudu?']) expect(isFollowUp(q), q).toBe(false)
    expect(searchTextOf('والجنب؟', { q: 'هل تقرأ الحائض القرآن؟', ids: [] }, true)).toBe('هل تقرأ الحائض القرآن؟\nوالجنب؟')
    expect(searchTextOf('ما أركان الإسلام؟', { q: 'كيف أتوضأ؟', ids: [] }, false)).toBe('ما أركان الإسلام؟')
  })

  it('the model sees the earlier question as context only, in its own tag', () => {
    expect(systemPrompt('ar', false, 'on_demand', true, false, true)).toContain(FOLLOW_UP)
    expect(systemPrompt('ar', false, 'on_demand', true)).not.toContain(FOLLOW_UP)
    expect(userPrompt('والجنب؟', [], 'هل تقرأ الحائض <القرآن>؟')).toContain('<previous_question>هل تقرأ الحائض ‹القرآن›؟</previous_question>\n<question>والجنب؟</question>')
    expect(userPrompt('والجنب؟', [])).not.toContain('previous_question')
    const u = understandMessages('والجنب؟', 'هل تقرأ الحائض القرآن؟')
    expect(u[1].content).toContain('<previous_question>')
    expect(understandMessages('والجنب؟')[1].content).not.toContain('previous_question')
    expect(blockMessages('والجنب؟', [], 'هل تقرأ الحائض القرآن؟')[1].content).toContain('Earlier question in the same conversation')
  })

  it('new fixes never set the cached answers aside by being on; hadith-lex and same-matter do (they change answers)', () => {
    const env = (ASK_FIXES: string) => ({ ASK_FIXES }) as unknown as Env
    expect(fixesKey(fixesOf(env('level,followup,all-evidence')))).toBe(fixesKey(fixesOf(env('level'))))
    expect(fixesKey(fixesOf(env('level,hadith-lex')))).not.toBe(fixesKey(fixesOf(env('level'))))
  })
})

describe('the hadiths’ block', () => {
  it('reads an offered id the model wrote without «hadith:», never another', () => {
    expect(blockIds({ ids: ['65492'] }, ['hadith:4505', 'hadith:65492'])).toEqual(['hadith:65492'])
    expect(blockIds({ ids: [65492, 'hadith:4505'] }, ['hadith:4505', 'hadith:65492'])).toEqual(['hadith:65492', 'hadith:4505'])
    expect(blockIds({ ids: ['99999', 'quran:2:185'] }, ['hadith:4505'])).toEqual([])
  })
  it('with «same-matter», a hadith in which the Prophet ﷺ does or commands the act asked answers it', () => {
    expect(blockMessages('q', [], null, true)[0].content).toContain(BLOCK_SAME_MATTER)
    expect(blockMessages('q', [])[0].content).not.toContain(BLOCK_SAME_MATTER)
  })
})

// ---- the answer path, in memory --------------------------------------------------------------------------------------

const HAID = TOPICS.find((t) => t.id === 'haid-quran')!
const PASSAGES: Record<string, { kind: string; ref: string; text: string; extra?: object }> = {
  'hadith:8402': { kind: 'hadith', ref: 'رواه مسلم', text: 'عن عائشة رضي الله عنها قالت: كان النبي صلى الله عليه وسلم يذكر الله على كل أحيانه.', extra: { grade: 'صحيح', hadith: '8402', attribution: 'رواه مسلم', class: 'sahih', tier: '2' } },
  'hadith:65258': { kind: 'hadith', ref: 'رواه أبو داود', text: 'عن علي رضي الله عنه قال كان رسول الله يقرئنا القرآن على كل حال ما لم يكن جنبا.', extra: { grade: 'حسن', hadith: '65258', attribution: 'رواه أبو داود', class: 'hasan', tier: '3' } },
  'hadith:3449': { kind: 'hadith', ref: 'متفق عليه', text: 'كنا نؤمر بقضاء الصوم ولا نؤمر بقضاء الصلاة.', extra: { grade: 'صحيح', hadith: '3449', class: 'sahih', tier: '1' } },
  'quran:4:101': { kind: 'ayah', ref: 'النساء: 101', text: 'وإذا ضربتم في الأرض فليس عليكم جناح أن تقصروا من الصلاة' },
}

function db(withFatwas = true): SqliteD1 {
  const d = new DatabaseSync(':memory:')
  for (const f of fs.readdirSync(path.join(ROOT, 'worker/migrations')).filter((x) => x.endsWith('.sql')).sort()) d.exec(fs.readFileSync(path.join(ROOT, 'worker/migrations', f), 'utf8'))
  const p = d.prepare('INSERT INTO passages (id, source, kind, ref, url, text, text_search, embed_text, extra) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
  for (const [id, r] of Object.entries(PASSAGES)) p.run(id, 'test', r.kind, r.ref, `https://example.org/${id}`, r.text, r.text, r.text, JSON.stringify(r.extra ?? {}))
  if (withFatwas) {
    const f = d.prepare('INSERT INTO fatwas (id, site, scholar, number, title, question, answer, topic, category, series, url, fetched_at, general) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    for (const [i, id] of HAID.fatwas.entries()) {
      const site = id.startsWith('fatwa:binbaz') ? 'binbaz.org.sa' : 'binothaimeen.net'
      f.run(id, site, site === 'binbaz.org.sa' ? 'ابن باز' : 'ابن عثيمين', site === 'binbaz.org.sa' ? id.split(':')[2] : null, `عنوان ${i}`, `سؤال ${i}`, `اختلف العلماء ${i}`, 'taharah', 'الطهارة', null, `https://${site}/fatwas/${i}`, '2026-10-22T00:00:00.000Z', 0)
    }
  } else d.exec('DROP TABLE fatwas')
  return new SqliteD1(d)
}

let env: Env
beforeEach(() => {
  env = {
    DB: db() as unknown as D1Database,
    AI: { run: async () => ({ data: [[0.1]] }) } as unknown as Ai,
    IP_SALT: 'test-salt',
    LLM_MODE: 'live',
    EXPLAIN_MODE: 'on_demand',
    ASK_FIXES: 'level,all-evidence,followup',
  } as Env
})

type Call = { messages: ChatMessage[]; sent: string[] }
function deps(reply: unknown, calls: Call[] = [], retrieved: string[] = ['quran:4:101'], hadiths: string[] = []): AskDeps {
  return {
    retrieve: async () => ({
      passages: retrieved.map((id) => ({ id, score: 1, foundBy: {} })),
      ranked: retrieved.map((id) => ({ id, score: 1, foundBy: {} })),
      hadiths: hadiths.map((id) => ({ id, score: 1, foundBy: {} })),
      abstain: false,
      topVectorScore: 0.9,
      topics: [],
      rowsRead: 0,
    }),
    callLlm: async (_e, messages, sent) => {
      calls.push({ messages, sent })
      const isBlock = String(messages[0].content).startsWith('You choose hadiths')
      return { raw: isBlock ? { ids: hadiths.slice(0, 1) } : reply, usage: { in: 1, out: 1 }, mode: 'live' }
    },
  } as unknown as AskDeps
}
const post = (body: object, e: Env, d: AskDeps) =>
  handleAsk(new Request('https://x/api/ask', { method: 'POST', headers: { 'cf-connecting-ip': '203.0.113.30' }, body: JSON.stringify(body) }), e, d).then(
    (r) => r.json() as Promise<(AnswerResponse | ReferralResponse) & { eval?: unknown }>,
  )

describe('fix «all-evidence»: a disputed matter with all its texts, nothing generated', () => {
  it('to an app that sends v 2: an answer card marked disputed, its hadiths and its fatwas verbatim, no model call', async () => {
    const calls: Call[] = []
    const r = (await post({ q: q155('s155-03'), lang: 'ar', v: 2 }, env, deps({}, calls))) as AnswerResponse
    expect(calls).toHaveLength(0)
    expect(r.type).toBe('answer')
    expect(r.level).toBe('C')
    expect(r.disputed).toBe(true)
    expect(r.message).toBe(messages.disputed.ar)
    expect(r.topic).toBe('haid-quran')
    expect(r.explanation).toEqual([])
    expect(r.direct).toBeUndefined()
    expect(r.quotes.map((q) => q.id).sort()).toEqual(HAID.evidence.slice().sort())
    for (const q of r.quotes) expect(q.text).toBe(PASSAGES[q.id].text)
    expect(r.fatwas!.map((f) => f.id)).toEqual(HAID.fatwas)
    expect(r.fatwas![0].answer).toBe('اختلف العلماء 0')
    // never cached (rule 8)
    const cached = await (env.DB as unknown as SqliteD1).prepare('SELECT count(*) AS n FROM cache').first<{ n: number }>()
    expect(cached!.n).toBe(0)
  })

  it('to the apps before it: the disputed referral they draw, with the same texts', async () => {
    const r = (await post({ q: q155('s155-03'), lang: 'en' }, env, deps({}))) as ReferralResponse
    expect(r.type).toBe('referral')
    expect(r.disputed).toBe(true)
    expect(r.message).toBe(messages.disputed.en)
    expect(r.quotes!.length).toBe(HAID.evidence.length)
    expect(r.fatwas!.length).toBe(HAID.fatwas.length)
  })

  it('without the fatwas’ table (an env before migration 0018), the texts alone', async () => {
    env.DB = db(false) as unknown as D1Database
    const r = (await post({ q: q155('s155-03'), lang: 'ar', v: 2 }, env, deps({}))) as AnswerResponse
    expect(r.disputed).toBe(true)
    expect(r.fatwas).toBeUndefined()
    expect(r.quotes.length).toBe(HAID.evidence.length)
  })

  it('off: the topic is a referral with what retrieval finds, as before', async () => {
    env.ASK_FIXES = 'level'
    const r = (await post({ q: q155('s155-03'), lang: 'ar', v: 2 }, env, deps({}))) as ReferralResponse
    expect(r.type).toBe('referral')
    expect(r.fatwas).toBeUndefined()
    expect(r.quotes!.map((q) => q.id)).toEqual(['quran:4:101'])
  })

  it('a question the model finds disputed: the passages it chose and the hadiths the block kept, under the sentence', async () => {
    const reply = { level: 'C', answerable: true, disputed: true, answer_lang: 'ar', used_passages: ['quran:4:101'] }
    const r = (await post({ q: 'سؤال عن صلاة السفر', lang: 'ar', v: 2 }, env, deps(reply, [], ['quran:4:101'], ['hadith:3449']))) as AnswerResponse
    expect(r.type).toBe('answer')
    expect(r.disputed).toBe(true)
    expect(r.quotes.map((q) => q.id)).toEqual(['quran:4:101', 'hadith:3449'])
    expect(r.explanation).toEqual([])
  })
})

describe('fix «all-evidence» on a level C the model gives', () => {
  it('its chosen texts and the block’s hadiths under the sentence; with no text, the referral as before', async () => {
    const reply = { level: 'C', answerable: true, disputed: false, answer_lang: 'ar', used_passages: [] }
    const r = (await post({ q: 'سؤال عن صوم يوم بعينه', lang: 'ar', v: 2 }, env, deps(reply, [], ['quran:4:101'], ['hadith:3449']))) as AnswerResponse
    expect(r.type).toBe('answer')
    expect(r.disputed).toBe(true)
    expect(r.quotes.map((q) => q.id)).toEqual(['hadith:3449'])
    const none = (await post({ q: 'سؤال آخر عن صوم يوم بعينه', lang: 'ar', v: 2 }, env, deps(reply, [], ['quran:4:101'], []))) as ReferralResponse
    expect(none.type).toBe('referral')
    expect(none.disputed).toBeFalsy()
  })
})

describe('fix «followup» on the answer path', () => {
  const reply = { level: 'B', answerable: true, disputed: false, answer_lang: 'ar', used_passages: ['quran:4:101'] }
  it('a follow-up names the next topic with its earlier question', async () => {
    const r = (await post({ q: 'وماذا عن الجنب؟', lang: 'ar', v: 2, prev: { q: q155('s155-03'), ids: HAID.evidence } }, env, deps({}))) as AnswerResponse
    expect(r.topic).toBe('junub-quran')
  })

  it('the model sees the earlier question and the earlier texts; the answer has a cache key of its own', async () => {
    const calls: Call[] = []
    const prev = { q: 'هل يقصر المسافر الصلاة؟', ids: ['quran:4:101', 'hadith:3449'] }
    await post({ q: 'وما الدليل؟', lang: 'ar', prev }, env, deps(reply, calls, ['quran:4:101']))
    const main = calls.find((c) => !String(c.messages[0].content).startsWith('You choose hadiths'))!
    expect(String(main.messages[1].content)).toContain('<previous_question>هل يقصر المسافر الصلاة؟</previous_question>')
    expect(String(main.messages[0].content)).toContain(FOLLOW_UP)
    const block = calls.find((c) => String(c.messages[0].content).startsWith('You choose hadiths'))!
    expect(block.sent).toContain('hadith:3449')
    // the same question alone is not served the follow-up's answer from the cache
    const again: Call[] = []
    await post({ q: 'وما الدليل؟', lang: 'ar' }, env, deps(reply, again, ['quran:4:101']))
    expect(again.length).toBeGreaterThan(0)
  })

  it('a new question in the same conversation is read alone, with its key as before', async () => {
    const calls: Call[] = []
    await post({ q: 'هل يجوز صيام يوم الجمعة وحده؟', lang: 'ar', prev: { q: 'كيف أتوضأ؟', ids: ['quran:5:6'] } }, env, deps(reply, calls))
    for (const c of calls) expect(String(c.messages.map((m) => m.content).join('\n'))).not.toContain('previous_question')
    // and the same question alone is served from the cache the first made
    const again: Call[] = []
    const r = (await post({ q: 'هل يجوز صيام يوم الجمعة وحده؟', lang: 'ar' }, env, deps(reply, again))) as AnswerResponse
    expect(again).toHaveLength(0)
    expect(r.fromCache).toBe(true)
  })

  it('off: the earlier question is not read', async () => {
    env.ASK_FIXES = 'level'
    const calls: Call[] = []
    await post({ q: 'وما الدليل؟', lang: 'ar', prev: { q: 'هل يقصر المسافر الصلاة؟', ids: ['quran:4:101'] } }, env, deps(reply, calls))
    for (const c of calls) expect(String(c.messages.map((m) => m.content).join('\n'))).not.toContain('previous_question')
  })
})

describe('the config file', () => {
  it('is JSON with its rule, its topics and nothing else', () => {
    expect(Object.keys(topicsConfig).sort()).toEqual(['_about', 'topics'])
    expect(topicsConfig._about).toContain('0072-add157')
  })
})

// ---- the app's side: the end line's bodies, and a follow-up's earlier question ----------------------------------------

describe('the end line (0072-add157 §4.2) and the follow-up the app sends (§4.3)', () => {
  it('the three bodies in Talal’s order, then a checked body of the reader’s country outside Saudi Arabia', async () => {
    const { BODIES, COUNTRY_BODIES, countryBody, readerCountry } = await import('../../web/src/config/fatwa-bodies')
    expect(BODIES.map((b) => b.url)).toEqual(['https://www.alifta.gov.sa', 'https://binbaz.org.sa', 'https://binothaimeen.net'])
    expect(Object.keys(COUNTRY_BODIES).sort()).toEqual(['EG', 'JO']) // the checked ones (bodies.md); no other is listed
    expect(countryBody('SA', 'ar')).toBeNull()
    expect(countryBody(null, 'ar')).toBeNull()
    expect(countryBody('TR', 'tr')).toBeNull() // not checked: not listed
    expect(countryBody('EG', 'ar')).toEqual({ key: 'bodyEG', url: 'https://www.dar-alifta.org/ar' })
    expect(countryBody('EG', 'en')).toEqual({ key: 'bodyEG', url: 'https://www.dar-alifta.org/en' })
    expect(countryBody('JO', 'ur')).toEqual({ key: 'bodyJO', url: 'https://www.aliftaa.jo' })
    // the place saved for the prayer times first, then the device's time zone
    expect(readerCountry({ lat: 30, lng: 31, timeZone: 'Africa/Cairo', source: 'city', country: 'eg' }, 'Asia/Riyadh')).toBe('EG')
    expect(readerCountry(null, 'Asia/Amman')).toBe('JO')
    expect(readerCountry(null, '')).toBeNull()
  })

  it('the line and the bodies’ names are in every language of the app', async () => {
    const { ANSWER } = await import('../../web/src/v2/answer/strings')
    const { LANG_REGISTRY } = await import('../../shared/langs')
    expect(ANSWER.ar.moreAsk).toBe('إن أردت تفصيلًا أكثر فاسأل هنا، أو ارجع إلى:')
    expect(ANSWER.ar.moreBinbaz).toBe('موقع ابن باز')
    expect(ANSWER.ar.moreOthaimeen).toBe('موقع ابن عثيمين')
    for (const code of ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'] as const) {
      const a = ANSWER[code]
      for (const k of ['moreAsk', 'moreOrg', 'moreBinbaz', 'moreOthaimeen', 'moreCountry', 'bodyEG', 'bodyJO', 'disputedEvidence', 'disputedViews'] as const) expect(a[k], `${code}.${k}`).toBeTruthy()
      expect(a.moreCountry).toContain('{body}')
      if (code !== 'en') expect(a.moreAsk).not.toBe(ANSWER.en.moreAsk)
    }
    for (const l of LANG_REGISTRY.filter((x) => x.strings === 'pack')) {
      const pack = JSON.parse(fs.readFileSync(path.join(ROOT, `web/src/i18n/packs/${l.code}.json`), 'utf8')) as Record<string, Record<string, string>>
      const t = pack['web/src/v2/answer/strings.ts#ANSWER']
      for (const k of ['moreAsk', 'moreBinbaz', 'moreOthaimeen', 'moreCountry', 'bodyEG', 'bodyJO', 'disputedEvidence', 'disputedViews']) expect(t[k], `${l.code}.${k}`).toBeTruthy()
      expect(t.moreCountry, l.code).toContain('{body}')
    }
  })

  it('a follow-up goes with the last question that has a reply, and the ids its card showed', async () => {
    const { prevTurnOf, shownIds } = await import('../../web/src/api/followup')
    const answer = { type: 'answer', level: 'B', quotes: [{ id: 'quran:4:101' }, { id: 'hadith:5207' }], explanation: [], machineTranslated: false, fromCache: false } as unknown as AnswerResponse
    const turns = [
      { id: 1, q: 'هل يقصر المسافر الصلاة؟', status: 'done', res: answer },
      { id: 2, q: 'سؤال لم يصل', status: 'network' },
      { id: 3, q: 'وما الدليل؟', status: 'loading' },
    ]
    expect(prevTurnOf(turns, 3)).toEqual({ q: 'هل يقصر المسافر الصلاة؟', ids: ['quran:4:101', 'hadith:5207'] })
    expect(prevTurnOf(turns, 1)).toBeNull()
    expect(shownIds({ type: 'grade', hadith: { id: '4449' } } as never)).toEqual(['hadith:4449'])
    expect(shownIds({ type: 'abstain', message: '', link: '' })).toEqual([])
  })
})
