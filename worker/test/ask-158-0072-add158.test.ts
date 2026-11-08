// Add-on 0072-add158 §1.3 («اسأل»), Talal 8 November, on his decision of 16 October («حتى الأشياء اللي محتاجة فتوى …
// تدوّر له فتوى … وتعطيها»):
//   - a question of level C shows the published fatwa(s) of our index on the matter, verbatim with their scholars and
//     pages, and the texts the matter rests on, then the referral line; not the empty referral. From the topics of
//     config/disputed-topics.json first, else the fatwas' index behind the guard (fix «fatwa-ref», src/fatwa.ts);
//   - the model only chooses among the fatwas found (the same matter, a general question), writes nothing, and keeps
//     every view; none fits, and the referral is as before; never cached (rule 8); a personal case (D) is unchanged;
//   - the fatwa bodies of the end line are the five Talal named, and no other;
//   - the lexicon's entries for «كيف أصلي؟» (b05, e03), shortening and combining the prayer (s155-01) and fasting Friday
//     alone (s155-06), and «Who is Allah?» (e15), each target found in our sources (scripts/index/check-lexicon.mjs).
// In-memory D1 from the migrations, a fake model and a fake fatwas' index: no network.
import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { beforeEach, describe, expect, it } from 'vitest'
import type { AnswerResponse, ReferralResponse } from '../../shared/api'
import ar from '../../web/src/i18n/ar'
import { ALIFTA_URL, handleAsk, type AskDeps } from '../src/ask'
import lexAr from '../src/config/lexicon.ar.json'
import lexEn from '../src/config/lexicon.en.json'
import messages from '../src/config/messages.json'
import { evidenceMessages } from '../src/evidence'
import { FATWA_C_MAX, fatwaIdsOf, fatwaMessages, fatwaMessagesC } from '../src/fatwa'
import type { Env } from '../src/index'
import { expand, type Lexicon } from '../src/lib/lexicon'
import type { ChatMessage } from '../src/llm'
import { SqliteD1 } from './d1-sqlite'

const ROOT = path.resolve(import.meta.dirname, '../..')

const F = (id: string, title: string, question: string, answer: string, general = 1) => ({ id, title, question, answer, general })
const FATWAS = [
  F('fatwa:binbaz:2001', 'حكم صلاة الوتر', 'ما حكم صلاة الوتر، هل هي واجبة أم سنة؟', 'الوتر سنة مؤكدة عند جمهور أهل العلم، وأوجبه بعضهم.'),
  F('fatwa:binbaz:2002', 'وقت صلاة الوتر', 'متى يبدأ وقت الوتر؟', 'من بعد صلاة العشاء إلى طلوع الفجر.'),
  F('fatwa:binothaimeen:6a0c2a7e-0000-4000-8000-000000000002', 'حكم الوتر', 'هل الوتر واجب؟', 'الوتر سنة، ومن أهل العلم من قال بوجوبه.'),
  F('fatwa:binbaz:2003', 'وتر رجل نام عنه', 'نمت عن الوتر البارحة، فماذا أفعل؟', 'تقضيه شفعًا من النهار.', 0),
  // the qunut topic's named fatwa (config/disputed-topics.json «qunut-fajr»)
  F('fatwa:binothaimeen:02a6050c-0487-4a0a-95fe-0494cc8e9212', 'عدة أسئلة في قنوت الفجر', 'ما حكم القنوت في صلاة الفجر؟', 'اختلف أهل العلم في القنوت في الفجر.'),
]
const PASSAGES: Record<string, { kind: string; ref: string; text: string; extra?: object }> = {
  'hadith:11263': { kind: 'hadith', ref: 'رواه أبو داود', text: 'الوتر حق على كل مسلم.', extra: { grade: 'صحيح', hadith: '11263', class: 'sahih', tier: '2' } },
  'quran:17:79': { kind: 'ayah', ref: 'الإسراء: 79', text: 'ومن الليل فتهجد به نافلة لك' },
  'hadith:65728': { kind: 'hadith', ref: 'متفق عليه', text: 'قنت شهرا يدعو على أحياء من العرب ثم تركه.', extra: { grade: 'صحيح', hadith: '65728', class: 'sahih', tier: '1' } },
  'hadith:10935': { kind: 'hadith', ref: 'رواه الترمذي', text: 'أي بني محدث.', extra: { grade: 'صحيح', hadith: '10935', class: 'sahih', tier: '2' } },
  'hadith:10934': { kind: 'hadith', ref: 'رواه ابن خزيمة', text: 'كان لا يقنت إلا إذا دعا لقوم أو دعا على قوم.', extra: { grade: 'صحيح', hadith: '10934', class: 'sahih', tier: '2' } },
}

function db(): SqliteD1 {
  const d = new DatabaseSync(':memory:')
  for (const f of fs.readdirSync(path.join(ROOT, 'worker/migrations')).filter((x) => x.endsWith('.sql')).sort()) d.exec(fs.readFileSync(path.join(ROOT, 'worker/migrations', f), 'utf8'))
  const p = d.prepare('INSERT INTO passages (id, source, kind, ref, url, text, text_search, embed_text, extra) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
  for (const [id, r] of Object.entries(PASSAGES)) p.run(id, 'test', r.kind, r.ref, `https://example.org/${id}`, r.text, r.text, r.text, JSON.stringify(r.extra ?? {}))
  const ins = d.prepare('INSERT INTO fatwas (id, site, scholar, number, title, question, answer, topic, category, series, url, fetched_at, general) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
  for (const f of FATWAS) {
    const site = f.id.startsWith('fatwa:binbaz') ? 'binbaz.org.sa' : 'binothaimeen.net'
    ins.run(f.id, site, site === 'binbaz.org.sa' ? 'ابن باز' : 'ابن عثيمين', site === 'binbaz.org.sa' ? f.id.split(':')[2] : null, f.title, f.question, f.answer, 'salah', 'الوتر', null, `https://${site}/fatwas/${f.id.split(':')[2]}`, '2026-10-22T00:00:00.000Z', f.general)
  }
  return new SqliteD1(d)
}

/** The fatwas' index in memory: a query answers these ids in this order (the particular case among them). */
function fakeIndex(matches: string[]) {
  const state = { queried: 0 }
  return { state, query: async () => (state.queried++, { matches: matches.map((id, i) => ({ id, score: 0.8 - i / 100 })), count: matches.length }) }
}

let env: Env
let index: ReturnType<typeof fakeIndex>
beforeEach(() => {
  index = fakeIndex(['fatwa:binbaz:2003', 'fatwa:binbaz:2001', 'fatwa:binbaz:2002', 'fatwa:binothaimeen:6a0c2a7e-0000-4000-8000-000000000002'])
  env = {
    DB: db() as unknown as D1Database,
    AI: { run: async (_m: string, i: { text: string[] }) => ({ data: i.text.map(() => [0.1, 0.1, 0.1, 0.1]) }) } as unknown as Ai,
    VECTORIZE_FATWA: index as unknown as VectorizeIndex,
    IP_SALT: 'test-salt',
    LLM_MODE: 'live',
    EXPLAIN_MODE: 'on_demand',
    ASK_FIXES: 'level,all-evidence,fatwa-ref,same-matter,hadith-lex',
  } as Env
})

type Call = { system: string; user: string; sent: string[] }
type Replies = { main?: unknown; block?: unknown; evidence?: unknown; fatwas?: unknown; fatwa?: unknown }
const kindOf = (system: string) =>
  system.startsWith('You choose hadiths') ? 'block' : system.startsWith('You are the evidence step') ? 'evidence' : system.includes('Choose every fatwa') ? 'fatwas' : system.startsWith('You are the fatwa step') ? 'fatwa' : 'main'
function deps(replies: Replies, calls: Call[] = [], retrieved: string[] = ['quran:17:79'], hadiths: string[] = []): AskDeps {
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
    callLlm: async (_e: Env, messages: ChatMessage[], sent: string[]) => {
      const system = String(messages[0].content)
      calls.push({ system, user: String(messages[1]?.content ?? ''), sent })
      return { raw: replies[kindOf(system)] ?? null, usage: { in: 1, out: 1 }, mode: 'live' }
    },
  } as unknown as AskDeps
}
const post = (body: object, e: Env, d: AskDeps) =>
  handleAsk(new Request('https://x/api/ask', { method: 'POST', headers: { 'cf-connecting-ip': '203.0.113.31' }, body: JSON.stringify(body) }), e, d).then(
    (r) => r.json() as Promise<(AnswerResponse | ReferralResponse) & { eval?: unknown }>,
  )
const cached = async () => (await (env.DB as unknown as SqliteD1).prepare('SELECT count(*) AS n FROM cache').first<{ n: number }>())!.n

const WITR = 'هل صلاة الوتر واجبة أم سنة؟' // the gate's level C («واجبه ام سنه»), with the fix «level» too

describe('the fatwa step for a level C: it only chooses, by the same matter and a general question, every view kept', () => {
  it('its instructions: no answer, no judgement, no choosing between views; at most FATWA_C_MAX labels', () => {
    const [s, u] = fatwaMessagesC('سؤال <x>', [{ id: 'a', question: 'س', answer: 'ج' }])
    expect(s.content).toContain('you do not answer it or judge it')
    expect(s.content).toContain('Do not choose between views')
    expect(s.content).toContain(`at most ${FATWA_C_MAX}`)
    expect(u.content).toContain('<question>سؤال ‹x›</question>')
    expect(u.content).toContain('<fatwa id="F1">')
    // the personal case's instructions are as they were (one fatwa, and none on a disputed matter)
    expect(String(fatwaMessages('q', [{ id: 'a', question: 'س', answer: 'ج' }])[0].content)).toContain('personal case')
  })

  it('reads labels only, each once, in the order offered, at most three; anything else is none', () => {
    const offered = ['a', 'b', 'c', 'd', 'e']
    expect(fatwaIdsOf({ ids: ['F3', 'F1', 'F3'] }, offered)).toEqual(['a', 'c'])
    expect(fatwaIdsOf({ ids: ['F5', 'F4', 'F2', 'F1'] }, offered)).toEqual(['a', 'b', 'd'])
    expect(fatwaIdsOf({ ids: ['F9', 'fatwa:binbaz:1', 'b', 2] }, offered)).toEqual([])
    expect(fatwaIdsOf({ id: 'F1' }, offered)).toEqual([])
    expect(fatwaIdsOf(null, offered)).toEqual([])
  })

  it('the evidence step for a level C names no case and chooses no view', () => {
    const s = String(evidenceMessages('q', [{ id: 'quran:1:1', text: 'ن' }], 'C')[0].content)
    expect(s).toContain('scholars differ')
    expect(s).toContain('choose between views')
    expect(s).not.toContain('personal case')
    expect(String(evidenceMessages('q', [{ id: 'quran:1:1', text: 'ن' }])[0].content)).toContain('personal case')
  })
})

describe('a level C the gate holds (0072-add158 §1.3)', () => {
  it('v 2: the referral (C, its words, its link) with the texts and every published fatwa chosen, verbatim; never cached', async () => {
    const calls: Call[] = []
    const r = (await post({ q: WITR, lang: 'ar', v: 2 }, env, deps({ evidence: { ids: ['hadith:11263'] }, fatwas: { ids: ['F1', 'F3', 'F2'] } }, calls, ['quran:17:79'], ['hadith:11263']))) as ReferralResponse
    expect(r.type).toBe('referral')
    expect(r.level).toBe('C')
    expect(r.message).toBe(ar.referralTitle)
    expect(r.link).toBe(ALIFTA_URL)
    expect(r.evidence!.map((q) => q.id)).toEqual(['hadith:11263'])
    expect(r.evidence![0].text).toBe(PASSAGES['hadith:11263'].text)
    // the particular case (general = 0) is never offered; the three general ones are, and kept in the order offered
    const step = calls.find((c) => kindOf(c.system) === 'fatwas')!
    expect(step.user).not.toContain('نمت عن الوتر')
    expect(r.fatwas!.map((f) => f.id)).toEqual(['fatwa:binbaz:2001', 'fatwa:binbaz:2002', 'fatwa:binothaimeen:6a0c2a7e-0000-4000-8000-000000000002'])
    expect(r.fatwas![0]).toMatchObject({ scholar: 'ابن باز', number: '2001', question: FATWAS[0].question, answer: FATWAS[0].answer, url: 'https://binbaz.org.sa/fatwas/2001' })
    expect(r.fatwa).toBeUndefined()
    // no answer call: the evidence step and the fatwa step only, each one that chooses
    expect(calls.map((c) => kindOf(c.system)).sort()).toEqual(['evidence', 'fatwas'])
    expect(await cached()).toBe(0)
  })

  it('to the apps before it: the first fatwa, which they draw as the personal case’s', async () => {
    const r = (await post({ q: WITR, lang: 'ar' }, env, deps({ fatwas: { ids: ['F2', 'F1'] } }))) as ReferralResponse
    expect(r.fatwa!.id).toBe('fatwa:binbaz:2001')
    expect(r.fatwas).toBeUndefined()
  })

  it('none fits, or the step fails: the referral as before', async () => {
    for (const fatwas of [{ ids: [] }, null, { id: 'F1' }]) {
      const r = await post({ q: WITR, lang: 'ar', v: 2 }, env, deps({ fatwas, evidence: { ids: [] } }))
      expect(r).toEqual({ type: 'referral', level: 'C', message: ar.referralTitle, link: ALIFTA_URL })
    }
  })

  it('without the fatwas’ index (an env before it), no search, and the texts alone if any', async () => {
    const calls: Call[] = []
    const r = (await post({ q: WITR, lang: 'ar', v: 2 }, { ...env, VECTORIZE_FATWA: undefined } as Env, deps({ evidence: { ids: ['hadith:11263'] }, fatwas: { ids: ['F1'] } }, calls, ['quran:17:79'], ['hadith:11263']))) as ReferralResponse
    expect(r.fatwas).toBeUndefined()
    expect(r.evidence!.map((q) => q.id)).toEqual(['hadith:11263'])
    expect(calls.map((c) => kindOf(c.system))).toEqual(['evidence'])
  })

  it('off («all-evidence» not named): the referral as before, no call', async () => {
    const calls: Call[] = []
    const r = await post({ q: WITR, lang: 'ar', v: 2 }, { ...env, ASK_FIXES: 'level,fatwa-ref' } as Env, deps({ fatwas: { ids: ['F1'] } }, calls))
    expect(r).toEqual({ type: 'referral', level: 'C', message: ar.referralTitle, link: ALIFTA_URL })
    expect(calls).toEqual([])
    expect(index.state.queried).toBe(0)
  })

  it('a disputed topic the gate holds: its own named fatwas and texts under the fixed sentence, no call', async () => {
    const calls: Call[] = []
    const r = (await post({ q: 'هل القنوت في الفجر بدعة أم سنة؟', lang: 'ar', v: 2 }, env, deps({}, calls))) as AnswerResponse
    expect(calls).toEqual([])
    expect(r.type).toBe('answer')
    expect(r.level).toBe('C')
    expect(r.disputed).toBe(true)
    expect(r.message).toBe(messages.disputed.ar)
    expect(r.topic).toBe('qunut-fajr')
    expect(r.fatwas!.map((f) => f.id)).toEqual(['fatwa:binothaimeen:02a6050c-0487-4a0a-95fe-0494cc8e9212'])
    expect(r.quotes.map((q) => q.id).sort()).toEqual(['hadith:10934', 'hadith:10935', 'hadith:65728'])
    expect(await cached()).toBe(0)
  })

  it('a personal case (D) is as it was: one fatwa at most, by the personal case’s own step', async () => {
    const calls: Call[] = []
    const r = (await post({ q: 'نمت عن الوتر، ماذا أفعل؟', lang: 'ar', v: 2 }, env, deps({ fatwa: { id: 'F1' }, fatwas: { ids: ['F1', 'F2'] } }, calls))) as ReferralResponse
    expect(r.level).toBe('D')
    expect(r.fatwas).toBeUndefined()
    expect(calls.map((c) => kindOf(c.system))).toEqual(['fatwa'])
  })
})

describe('a level C the model gives (0072-add158 §1.3)', () => {
  const C = { level: 'C', answerable: true, disputed: false, answer_lang: 'ar', used_passages: [] }
  it('no text chosen and none kept, a fatwa found: the disputed card with the fatwas, nothing generated, never cached', async () => {
    const r = (await post({ q: 'ما حكم الوتر؟', lang: 'ar', v: 2 }, env, deps({ main: C, block: { ids: [] }, fatwas: { ids: ['F2'] } }))) as AnswerResponse
    expect(r.type).toBe('answer')
    expect(r.level).toBe('C')
    expect(r.disputed).toBe(true)
    expect(r.quotes).toEqual([])
    expect(r.explanation).toEqual([])
    expect(r.fatwas!.map((f) => f.id)).toEqual(['fatwa:binbaz:2002'])
    expect(await cached()).toBe(0)
  })

  it('with the texts the model chose and the block kept, the fatwas after them', async () => {
    const r = (await post(
      { q: 'ما حكم الوتر؟', lang: 'ar', v: 2 },
      env,
      deps({ main: { ...C, used_passages: ['quran:17:79'] }, block: { ids: ['hadith:11263'] }, fatwas: { ids: ['F1'] } }, [], ['quran:17:79'], ['hadith:11263']),
    )) as AnswerResponse
    expect(r.quotes.map((q) => q.id)).toEqual(['quran:17:79', 'hadith:11263'])
    expect(r.fatwas!.map((f) => f.id)).toEqual(['fatwa:binbaz:2001'])
  })

  it('nothing found: the referral as before', async () => {
    const r = await post({ q: 'ما حكم الوتر؟', lang: 'ar', v: 2 }, env, deps({ main: C, block: { ids: [] }, fatwas: { ids: [] } }))
    expect(r).toEqual({ type: 'referral', level: 'C', message: ar.referralTitle, link: ALIFTA_URL })
  })

  it('without «fatwa-ref»: no fatwa search, as in add157', async () => {
    const r = await post({ q: 'ما حكم الوتر؟', lang: 'ar', v: 2 }, { ...env, ASK_FIXES: 'level,all-evidence' } as Env, deps({ main: C, block: { ids: [] }, fatwas: { ids: ['F1'] } }))
    expect(r.type).toBe('referral')
    expect(index.state.queried).toBe(0)
  })
})

describe('the end line’s bodies: the five Talal named (0072-add158 §1.3), and no other', () => {
  it('the three for everyone, and Egypt’s and Jordan’s official bodies for readers there', async () => {
    const { BODIES, COUNTRY_BODIES } = await import('../../web/src/config/fatwa-bodies')
    const urls = [...BODIES.map((b) => b.url), ...Object.values(COUNTRY_BODIES).flatMap((b) => [b.url, ...(b.urlAr ? [b.urlAr] : [])])]
    const hosts = [...new Set(urls.map((u) => new URL(u).hostname.replace(/^www\./, '')))]
    expect(hosts).toEqual(['alifta.gov.sa', 'binbaz.org.sa', 'binothaimeen.net', 'dar-alifta.org', 'aliftaa.jo'])
    const { ANSWER } = await import('../../web/src/v2/answer/strings')
    expect([ANSWER.ar.moreOrg, ANSWER.ar.moreBinbaz, ANSWER.ar.moreOthaimeen, ANSWER.ar.bodyEG]).toEqual(['الرئاسة العامة للبحوث العلمية والإفتاء', 'موقع ابن باز', 'موقع ابن عثيمين', 'دار الإفتاء المصرية'])
    expect(ANSWER.ar.bodyJO).toContain('دائرة الإفتاء')
    expect(ANSWER.ar.bodyJO).toContain('الأردن')
  })
})

describe('the lexicon for b05/e03, s155-01 and s155-06 (0072-add158 §1.3)', () => {
  const ex = (q: string, lex: unknown) => expand(q, lex as Lexicon)
  it('«كيف أصلي؟» and «How do I pray?»: the manner of prayer, its pillars and the hadiths that describe it', () => {
    for (const [q, lex] of [['كيف أصلي؟', lexAr], ['How do I pray?', lexEn], ['ما صفة صلاة النبي صلى الله عليه وسلم؟', lexAr], ['How did the Prophet pray?', lexEn]] as const) {
      const e = ex(q, lex)
      expect(e.add, q).toContain('اذا قمت الي الصلاه فكبر')
      expect(e.add, q).toContain('واركان الصلاه اربعه عشر')
      expect(e.precise, q).toContain('اذا قام الي الصلاه يكبر حين يقوم')
    }
  })
  it('the sick person’s prayer keeps its own words (s155-02), and fasting while travelling gets no prayer hadith', () => {
    expect(ex('كيف يصلي المريض؟', lexAr).add).not.toContain('اذا قمت الي الصلاه فكبر')
    expect(ex('كيف يصلي المريض؟', lexAr).precise).toContain('فان لم تستطع فقاعدا')
    expect(ex('هل يجوز للمسافر أن يفطر في رمضان؟', lexAr).add).not.toContain('يجمع في السفر')
  })
  it('shortening and combining the prayer (s155-01, g01, g04), and fasting Friday alone (s155-06)', () => {
    for (const [q, lex] of [['هل يجوز للمسافر أن يقصر الصلاة ويجمعها؟', lexAr], ['هل يجوز الجمع بين الصلاتين في السفر؟', lexAr], ['Is it permissible to combine prayers while traveling?', lexEn]] as const) {
      const e = ex(q, lex)
      expect(e.add, q).toContain('يجمع في السفر')
      expect(e.add, q).toContain('لا يزيد في السفر علي ركعتين')
    }
    const fri = ex('هل يجوز صيام يوم الجمعة وحده؟', lexAr)
    expect(fri.precise).toEqual(['لا يصومن احدكم يوم الجمعه', 'صوم يوم الجمعه'])
    expect(fri.add).not.toContain('فاسعوا الي ذكر الله') // the Friday prayer's ayah is not the Friday fast
    expect(ex('ما صلاة الجمعة؟', lexAr).add).not.toContain('لا يصومن احدكم يوم الجمعه')
  })
  it('«Who is Allah?» (e15) seats al-Hashr 22 by its own words; other questions about Allah are as they were', () => {
    expect(ex('Who is Allah?', lexEn).precise).toContain('هو الله الذي لا اله الا هو عالم الغيب والشهاده')
    expect(ex('Does Allah forgive all sins?', lexEn).add).not.toContain('هو الله الذي لا اله الا هو عالم الغيب والشهاده')
  })
})
