// «اسأل» in the premium design (relay/w1/topics/ask-premium.md B19 and its addenda 19:05 and 19:15; web/src/v2/polish/ask),
// behind VITE_POLISH_ASK, client only (nothing of worker/src on the /api/ask path changes):
//   - off (the switch unset, as here), «اسأل» as it was: every branch reads VITE_POLISH_ASK === 'on' where it is written,
//     the premium modules only lazily, and the answer's cards and the ayah's recitation render the same markup as on
//     ramadan-148 (be0eb2883), the base files rendered beside today's;
//   - «احفظ الإجابة»: kept exactly as received (the reply's JSON string, never rebuilt), and opened again it is the same
//     card with the «إجابة محفوظة» badge alone; ج and د never kept, nor a disputed matter, an abstain, a grade, an error;
//   - «أسئلتك الأخيرة»: the last 20, newest first, on this device only (not iCloud, not the backup file), erased by
//     «امسحها», by the settings' switch and by «احذف نشاطي» (the two switches kept as settings);
//   - «أعد السؤال تلقائيًا»: a question left without a reply asked again once when the connection is back;
//   - no request carries the recent list or a saved answer;
//   - the new words in all 32 languages (the packs' own block), no exclamation mark; one line in each privacy page.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'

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
const store = new MemStorage()
vi.stubGlobal('localStorage', store)
vi.stubGlobal('sessionStorage', new MemStorage())
vi.stubGlobal('location', new URL('https://example.invalid/'))
vi.stubGlobal('__ASK_MOCK__', false) // the build's constant (vite.config.ts define)
// «اصنع كروت»'s sheet is put in the page's body (a portal the server renderer has not): the same nothing on both sides
vi.mock('../../web/src/v2/cards/LazyCardsSheet', () => ({ CardsSheet: () => null }))

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')

// the base files of ramadan-148, rendered beside today's: written outside web/src (so no other test that reads the source
// meets them), their relative imports pointed at today's files, removed after
const BASE = 'be0eb2883'
const TMP = path.join(ROOT, 'web/.ask140-base')
fs.mkdirSync(TMP, { recursive: true })
const baseCopy = (f: string, as: string) => {
  const dir = path.dirname(path.join(ROOT, f))
  const src = execFileSync('git', ['show', `${BASE}:${f}`], { cwd: ROOT, encoding: 'utf8' }).replace(/(from |import\(|import )'(\.{1,2}\/[^']+)'/g, (_, k, rel) => `${k}'${path.resolve(dir, rel)}'`)
  // outside web/src the JSX is compiled to React.createElement (web/tsconfig.json covers src only): React in scope
  fs.writeFileSync(path.join(TMP, as), `import React from 'react'\n${src}`)
}
baseCopy('web/src/components/Cards.tsx', 'Cards.tsx')
baseCopy('web/src/listen/Listen.tsx', 'Listen.tsx')
afterAll(() => fs.rmSync(TMP, { recursive: true, force: true }))

const { createElement: h } = await import('../../web/node_modules/react')
const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')
const { I18nContext, STRINGS } = await import('../../web/src/i18n')
const Cards = await import('../../web/src/components/Cards')
const CardsB = await import('../../web/.ask140-base/Cards')
const { ListenAyah } = await import('../../web/src/listen/Listen')
const { Saved } = await import('../../web/src/v2/reading/Saved')
const ListenAyahB = (await import('../../web/.ask140-base/Listen')).ListenAyah
const S = await import('../../web/src/v2/polish/ask/ask-store')
const { ASK_PREMIUM_TEXT } = await import('../../web/src/v2/polish/ask/strings-ask-premium')
const { planErase } = await import('../../web/src/storage/erase')
const { inBackup, NOT_IN_BACKUP } = await import('../../web/src/storage/backup')
const { CLOUD_KEYS } = await import('../../web/src/storage/cloud')
const { isUserKey } = await import('../../web/src/storage/device')
const { LANG_REGISTRY, PACK_LANGS } = await import('../../shared/langs')
const kaaba = JSON.parse(read('web/e2e/fixtures/answer-kaaba.json'))

type Lang = keyof typeof STRINGS
const ctx = (lang: Lang) => ({ lang, t: STRINGS[lang], content: lang, world: null })
const render = (lang: Lang, node: unknown) => renderToStaticMarkup(h(I18nContext.Provider, { value: ctx(lang) }, node as never))
const noop = () => undefined
const answerProps = (res: unknown) => ({ res, question: 'لماذا يعبد المسلمون الكعبة؟', anchor: 'a1', onFullText: noop, onReport: noop, onHowFound: noop })

const REFERRAL_C = { type: 'referral', level: 'C', message: 'هذا السؤال يحتاج فتوى من جهة مختصة', link: 'https://www.alifta.gov.sa' }
const REFERRAL_D = { ...REFERRAL_C, level: 'D' }
const ABSTAIN = { type: 'abstain', message: 'لم أجد نصًا في المصادر المعتمدة يطابق سؤالك، ولا أُنشئ نصوصًا من عندي.', link: 'https://www.alifta.gov.sa' }

beforeEach(() => store.clear())

describe('off: «اسأل» as it was (ramadan-148)', () => {
  it('every branch reads VITE_POLISH_ASK === "on" where it is written; the premium modules only lazily, from three files', () => {
    const hits = execFileSync('git', ['grep', '-lE', "(from |import\\()'[./]+(v2/)?polish/ask/", '--', 'web/src'], { cwd: ROOT, encoding: 'utf8' }).trim().split('\n')
    // (and the same page in «حبر», a chunk that AskPremium.tsx alone asks for, behind VITE_THEME_INK; and «محفوظاتي»'s, whose
    // answers it draws from the same store, a chunk that Quran.tsx alone asks for, behind both switches)
    expect(hits.filter((f) => !f.startsWith('web/src/v2/polish/ask/')).sort()).toEqual(['web/src/App.tsx', 'web/src/components/Sheets.tsx', 'web/src/quran/Quran.tsx', 'web/src/theme/ask/AskInk.tsx', 'web/src/theme/reader/SavedInk.tsx'])
    for (const f of ['web/src/App.tsx', 'web/src/components/Sheets.tsx', 'web/src/quran/Quran.tsx']) {
      const src = read(f)
      expect(src, f).not.toMatch(/^import [^\n]*polish\/ask/m)
      for (const line of src.split('\n').filter((l) => /import\('\.\/v2\/polish\/ask|import\('\.\.\/v2\/polish\/ask/.test(l))) expect(line, f).toMatch(/import\.meta\.env\.VITE_POLISH_ASK === 'on'/)
    }
    expect(read('web/src/App.tsx')).toMatch(/const AskPremium = import\.meta\.env\.VITE_POLISH_ASK === 'on' \? lazy\(\(\) => import\('\.\/v2\/polish\/ask\/AskPremium'\)\) : null/)
    expect(read('web/src/App.tsx')).toMatch(/const premiumAsk = import\.meta\.env\.VITE_POLISH_ASK === 'on' && /)
    // the card and the recitation reach the premium context only through the switch
    expect(read('web/src/components/Cards.tsx')).toMatch(/const P = import\.meta\.env\.VITE_POLISH_ASK === 'on' \? useContext\(/)
    expect(read('web/src/listen/Listen.tsx')).toMatch(/const AskPremiumCard = import\.meta\.env\.VITE_POLISH_ASK === 'on' \? createContext/)
    expect(read('web/src/listen/Listen.tsx')).toMatch(/if \(import\.meta\.env\.VITE_POLISH_ASK === 'on'\) Object\.assign\(ListenAyah/)
  })
  it('nothing on the /api/ask path of the Worker changes (client only)', () => {
    // the one file outside the ask path that may change: the interface strings the Worker translates for the world
    // languages (the looks removed and renamed by Talal's word of 16 December, talal-1216-review.md §3)
    // and the QF_PAGES switch of 13 Dec (/api/qf/* alone, next's; qf-pages-next.test.ts), held to its own lines below
    const ALLOWED = ['worker/src/config/anylang-ui-source.json', 'worker/src/index.ts', 'worker/src/qf-extras.ts']
    // and one text-safety rule (24 December 2026, topics/legacy-1224.md §6): a hadith whose text HadeethEnc has
    // incomplete is never chosen. Its own files, and in these three only the lines of that rule.
    const RULE = ['shared/incomplete-hadiths.json', 'shared/incomplete-hadiths.ts']
    // …and, of the same day, a hadith's benefits hidden (65405), in hadith.ts and hadith-quiz.ts
    const RULE_IN = ['worker/src/ask.ts', 'worker/src/hadith-quiz.ts', 'worker/src/hadith.ts', 'worker/src/retrieve.ts']
    // …and the model that takes the runtime model's place when Cloudflare stops it (24 December 2026,
    // topics/final-review-1224.md أ2; model-swap.test.ts): the callers of a model and its prices, never ask.ts (method2: a
    // glossary with no reviewer left is not kept as «nothing usable»). While the
    // model is there the request is the one of before (llm.test.ts, «sends one call …»).
    const SWAP = [
      ...['anylang/content', 'anylang/method2', 'anylang/models', 'anylang/probe', 'anylang/rich', 'anylang/spend', 'anylang/warm', 'explain', 'index', 'limits', 'llm', 'model-swap'].map((f) => `worker/src/${f}.ts`),
      ...['anylang', 'limits', 'llm'].map((f) => `worker/src/config/${f}.json`),
    ]
    // …and the end of a question whose model never answers, and whose turn comes first (27 December 2026,
    // ask-review-ends-1227.test.ts, queue-fair-1227.test.ts): when a turn runs and when no more, never what is asked or answered in it (held to its own lines below)
    const QUEUE = ['worker/src/queue.ts', 'worker/src/queue-do.ts']
    const changed = execFileSync('git', ['diff', '--name-only', BASE, '--', 'worker/src', 'shared'], { cwd: ROOT, encoding: 'utf8' }).trim().split('\n').filter(Boolean)
    // …and what the ask path never reads (24 December 2026): the Hijri file as the server sends it, and the hadiths no new
    // «شارك كبطاقة» offers; and the site's own push, which gives a prayer's day its zone (25 December, times-dateline-1225)
    // and the night's announcement, laid over the Hijri file (HIJRI_ANNOUNCED; announce-1224.test.ts); and the version reply,
    // which carries the app's own link (27 December, share-link-1227.test.ts), and Kurdish in the languages of «معناه»
    const APART = ['shared/hijri-announced.ts', 'shared/hijri-months.ts', 'shared/app-files.ts', 'worker/src/app-files.ts', 'worker/src/app-version.ts', 'worker/src/config/app-version.json', 'worker/src/hijri-announced.ts', 'worker/src/hijri-file.ts', 'worker/src/push/schedule.ts', 'shared/unshared-hadiths.json', 'shared/unshared-hadiths.ts']
    for (const f of ['ask', 'retrieve', 'hadith', 'hadith-quiz']) expect(read(`worker/src/${f}.ts`), f).not.toMatch(/hijri-months|hijri-file|hijri-announced|app-files|app-version|push\/|unshared-hadiths/)
    expect(changed.filter((f) => ![...ALLOWED, ...RULE, ...RULE_IN, ...APART, ...SWAP, ...QUEUE].includes(f))).toEqual([])
    const lines = (f: string) => execFileSync('git', ['diff', '-U0', BASE, '--', f], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter((l) => /^[-+](?![-+])/.test(l))
    for (const l of lines('worker/src/queue-do.ts')) expect(l).toMatch(/TRIES_MAX|^-import \{ Gate, Jobs, |answered\(|waiters\.(get|delete)\(id\)|^[-+]\s*(\/\*\* The polls waiting .*|\})?$/)
    for (const l of lines('worker/src/queue.ts')) expect(l).toMatch(/TRIES_MAX|GAVE_UP|BEHIND_AFTER|\bbehind\b|^-export type JobInput|^-.* ORDER BY seq LIMIT 1|^[-+]\s*(\/\/|\/\*\*|\*)|SELECT id, attempts FROM jobs WHERE state = 'running'|UPDATE jobs SET state = 'waiting', next_at = \? WHERE id|^[-+]\s*\}?$/)
    expect(lines('worker/src/index.ts')).toEqual([
      '+  /** Another runtime model, its price, and another reviewer, without a deploy of the code (src/model-swap.ts). */',
      '+  LLM_MODEL?: string',
      '+  LLM_MODEL_PRICE?: string',
      '+  REVIEW_MODEL?: string',
      "+  /** The Supreme Court's announcements, written in their evening by scripts/announce.mjs (src/hijri-announced.ts). */",
      '+  HIJRI_ANNOUNCED?: string',
      "+  /** 'off': the QCF pages alone off (QUEUE F1; src/qf-extras.ts), the reciters and their sync as they are. Unset: as before. */",
      '+  QF_PAGES?: string',
    ])
    for (const l of lines('worker/src/qf-extras.ts')) expect(l).toMatch(/^[-+]\/\/|pagesOff\(env\)|const pagesOff|\/\/ QF_PAGES|^-  if \(p === '\/api\/qf\/extras'\)/)
    expect(read('worker/src/ask.ts')).not.toMatch(/qf-extras|QF_PAGES/)
    const ruled = execFileSync('git', ['diff', '-U0', BASE, '--', ...RULE_IN], { cwd: ROOT, encoding: 'utf8' }).split('\n')
    const added = ruled.filter((l) => /^\+(?!\+\+)/.test(l)).map((l) => l.slice(1).trim())
    expect(added).toEqual([
      // ask.ts
      "import { incompleteHadith } from '../../shared/incomplete-hadiths'",
      // (whose turn it is, 27 December 2026: queue-fair-1227.test.ts)
      "import { bump, newCallRefusal, overBurst, type NewCallRefusal } from './limits'",
      'if ([...plan.ids, ...block].some(incompleteHadith)) return null // a plan kept from before the rule: made again',
      'const input: JobInput = { body, isEval, base: held.base ?? null, retrieved: held.retrieved ?? null, ...(!isEval && (await overBurst(env, request)) ? { behind: true } : {}) }',
      "const offered = [...(r.hadiths ?? []).map((h) => h.id), ...prevIds.filter((i) => i.startsWith('hadith:') && !incompleteHadith(i) && !(r.hadiths ?? []).some((h) => h.id === i))]",
      // hadith-quiz.ts
      "import { benefitsHidden } from '../../shared/incomplete-hadiths'",
      '',
      'if (wrong.length !== 3 || w.length !== 3 || wrong.some((x) => benefitsHidden(x.id))) continue',
      // hadith.ts
      "import { benefitsHidden, incompleteHadith } from '../../shared/incomplete-hadiths'",
      'hints: (benefitsHidden(r.id) ? [] : list<string>(r.hints))',
      'if (!row || !dayEligible(row) || incompleteHadith(row.id)) return null',
      ".filter((r) => r && r.class === 'sahih' && !isMawquf(r) && !incompleteHadith(r.id))",
      // retrieve.ts
      "import { incompleteHadith } from '../../shared/incomplete-hadiths'",
      'function fuse(b0: SearchBase, ul0: UnderstoodLists, opts: RetrieveOptions): RetrieveResult {',
      '// A hadith whose text the source has incomplete is never chosen (shared/incomplete-hadiths.json).',
      'const whole = (ids: string[]) => ids.filter((id) => !incompleteHadith(id))',
      'const b: SearchBase = {',
      '...b0,',
      'hbest: b0.hbest.filter(([id]) => !incompleteHadith(id)),',
      'hadith: whole(b0.hadith),',
      'hadithEn: whole(b0.hadithEn),',
      'hadithPhrase: whole(b0.hadithPhrase),',
      '...(b0.hadithLex ? { hadithLex: whole(b0.hadithLex) } : {}),',
      '}',
      'const ul: UnderstoodLists = { ...ul0, hadithTerms: whole(ul0.hadithTerms), hadithPhrase: whole(ul0.hadithPhrase) }',
    ])
    // the six lines the rules are written into, the queue's two, and no other, are replaced
    expect(ruled.filter((l) => /^-(?!--)/.test(l))).toHaveLength(8)
  })
  for (const lang of ['ar', 'en', 'ur'] as Lang[]) {
    it(`${lang}: the answer, the referral, the disputed matter, the apology and the ayah's recitation render as on ramadan-148`, () => {
      const res = { ...kaaba, answer_lang: lang }
      expect(render(lang, h(Cards.AnswerCard, answerProps(res) as never))).toBe(render(lang, h(CardsB.AnswerCard, answerProps(res) as never)))
      expect(render(lang, h(Cards.ReferralCard, { res: REFERRAL_C } as never))).toBe(render(lang, h(CardsB.ReferralCard, { res: REFERRAL_C } as never)))
      expect(render(lang, h(Cards.DisputedCard, { res: { ...kaaba, disputed: true } } as never))).toBe(render(lang, h(CardsB.DisputedCard, { res: { ...kaaba, disputed: true } } as never)))
      expect(render(lang, h(Cards.AbstainCard, { link: ABSTAIN.link, res: ABSTAIN } as never))).toBe(render(lang, h(CardsB.AbstainCard, { link: ABSTAIN.link, res: ABSTAIN } as never)))
      expect(render(lang, h(ListenAyah, { id: '2:144' }))).toBe(render(lang, h(ListenAyahB, { id: '2:144' })))
      expect(render(lang, h(Cards.AnswerCard, answerProps(res) as never))).not.toContain('ak-save')
    })
  }
  it('off, the screens never touch the new keys: the cards, the recitation and «محفوظاتي» rendered with the store watched', () => {
    const touched: string[] = []
    const watch = (k: string) => void (/^muslim\.ask\./.test(k) && touched.push(k))
    const { getItem, setItem, removeItem } = store
    store.getItem = (k) => (watch(k), getItem(k))
    store.setItem = (k, v) => (watch(k), setItem(k, v))
    store.removeItem = (k) => (watch(k), removeItem(k))
    try {
      for (const lang of ['ar', 'en'] as Lang[]) {
        render(lang, h(Cards.AnswerCard, answerProps({ ...kaaba, answer_lang: lang }) as never))
        render(lang, h(Cards.ReferralCard, { res: REFERRAL_C } as never))
        render(lang, h(Cards.AbstainCard, { link: ABSTAIN.link, res: ABSTAIN } as never))
        render(lang, h(ListenAyah, { id: '2:144' }))
        render(lang, h(Saved))
      }
      expect(touched).toEqual([])
      // the watch sees the store's own reads (so the empty list above means something)
      S.loadRecent()
      expect(touched).toEqual([S.RECENT_KEY])
    } finally {
      Object.assign(store, { getItem, setItem, removeItem })
    }
    // and no ask-store code runs off: the store module is reached only by App.tsx's two calls, each behind the switch
    const app = read('web/src/App.tsx')
    const calls = app.split('\n').filter((l) => l.includes("import('./v2/polish/ask/ask-store')"))
    expect(calls).toHaveLength(2)
    for (const l of calls) expect(l).toMatch(/if \(import\.meta\.env\.VITE_POLISH_ASK === 'on' && !demo\) void import\('\.\/v2\/polish\/ask\/ask-store'\)/)
    // the keys' literals live in the store, and in the erase and backup lists that name every key (never read there)
    const hits = execFileSync('git', ['grep', '-l', '-E', 'muslim\\.ask\\.(recent|saved|prefs)\\.v1', '--', 'web/src'], { cwd: ROOT, encoding: 'utf8' }).trim().split('\n').sort()
    expect(hits).toEqual(['web/src/storage/backup.ts', 'web/src/storage/erase.ts', 'web/src/v2/polish/ask/ask-store.ts'])
    // with the switch off, VITE_POLISH_ASK is unset in this run, as in a default build
    expect(import.meta.env.VITE_POLISH_ASK).toBeUndefined()
  })
})

describe('«احفظ الإجابة»: exactly as received; never ج or د', () => {
  it('the kept string is the reply\'s own JSON, opened again the same card with «إجابة محفوظة» alone', () => {
    const res = structuredClone(kaaba)
    const raw = JSON.stringify(res)
    const id = S.saveAnswer('لماذا يعبد المسلمون الكعبة؟', 'ar', raw, store)
    expect(id).toBeTruthy()
    const kept = S.loadSaved(store)
    expect(kept).toHaveLength(1)
    expect(kept[0].raw).toBe(raw) // byte for byte
    expect(store.getItem(S.SAVED_KEY)).toContain(JSON.stringify(raw).slice(1, 200))
    const opened = S.openKept(kept[0].raw)!
    expect(opened).toEqual({ ...res, fromCache: true })
    expect(JSON.stringify({ ...opened, fromCache: res.fromCache })).toBe(raw)
    // the same card, but for the badge the reply's own field draws
    const a = render('ar', h(Cards.AnswerCard, answerProps(opened) as never))
    const b = render('ar', h(Cards.AnswerCard, answerProps({ ...res, fromCache: true }) as never))
    expect(a).toBe(b)
    expect(a).toContain(STRINGS.ar.fromCache)
    // saved twice: one entry; removed: none
    expect(S.saveAnswer('لماذا يعبد المسلمون الكعبة؟', 'ar', raw, store)).toBe(id)
    expect(S.loadSaved(store)).toHaveLength(1)
    S.removeSaved(id!, store)
    expect(S.loadSaved(store)).toHaveLength(0)
  })
  it('100 at most: the 101st pushes the oldest out, the newest first', () => {
    const raw = JSON.stringify(kaaba)
    for (let i = 0; i < 105; i++) S.saveAnswer(`سؤال محفوظ ${i}`, 'ar', raw, store, 1_000 + i)
    const kept = S.loadSaved(store)
    expect(S.SAVED_MAX).toBe(100)
    expect(kept).toHaveLength(100)
    expect(kept[0].q).toBe('سؤال محفوظ 104')
    expect(kept.at(-1)!.q).toBe('سؤال محفوظ 5')
    expect(kept.every((k) => k.raw === raw)).toBe(true)
  })
  it('about 1.5 MB at most: past it the oldest go first; one answer larger than the store alone is not kept', () => {
    const bytes = (x: string) => new TextEncoder().encode(x).length
    // each answer ~ 240 KB in UTF-8 (Arabic letters are two bytes each)
    const big = (i: number) => JSON.stringify({ ...kaaba, considered: [...kaaba.considered, 'ا'.repeat(120_000) + i] })
    for (let i = 0; i < 10; i++) expect(S.saveAnswer(`سؤال كبير ${i}`, 'ar', big(i), store, 2_000 + i), `answer ${i}`).toBeTruthy()
    const kept = S.loadSaved(store)
    expect(S.SAVED_BYTES).toBe(1_500_000)
    expect(bytes(store.getItem(S.SAVED_KEY)!)).toBeLessThanOrEqual(S.SAVED_BYTES)
    expect(kept.length).toBeGreaterThanOrEqual(5)
    expect(kept.length).toBeLessThan(10)
    // the newest stay, in order, the oldest went
    expect(kept.map((k) => k.q)).toEqual(Array.from({ length: kept.length }, (_, j) => `سؤال كبير ${9 - j}`))
    expect(kept.every((k, j) => k.raw === big(9 - j))).toBe(true)
    // one answer larger than the whole store: not kept, and nothing else dropped for it
    const huge = JSON.stringify({ ...kaaba, considered: ['ب'.repeat(800_000)] })
    expect(S.saveAnswer('سؤال ضخم', 'ar', huge, store)).toBeNull()
    expect(S.loadSaved(store).map((k) => k.q)).toEqual(kept.map((k) => k.q))
  })
  it('ج and د (referrals) are never kept, nor a disputed matter, an abstain, a grade, an error, nor level ج on an answer', () => {
    const never = [REFERRAL_C, REFERRAL_D, ABSTAIN, { ...kaaba, disputed: true }, { ...kaaba, level: 'C' }, { ...kaaba, level: 'D' }, { type: 'grade', level: 'A' }, { type: 'error', code: 'network' }]
    for (const res of never) {
      expect(S.keepable(res as never), JSON.stringify(res).slice(0, 60)).toBe(false)
      expect(S.saveAnswer('q', 'ar', JSON.stringify(res), store)).toBeNull()
      expect(S.openKept(JSON.stringify(res))).toBeNull()
      S.noteAsked('سؤال', 'ar', store)
      S.noteAnswer('سؤال', 'ar', res as never, store)
      expect(S.loadRecent(store)[0].raw).toBeUndefined()
    }
    expect(S.loadSaved(store)).toEqual([])
    expect(S.keepable(kaaba)).toBe(true)
    expect(S.keepable({ ...kaaba, level: 'A' })).toBe(true)
  })
  it('only the answer card offers «احفظ» (the referral, disputed and apology cards have no place for it)', () => {
    const src = read('web/src/components/Cards.tsx')
    expect(src.match(/P\.save/g)).toHaveLength(1)
    expect(read('web/src/v2/polish/ask/AskPremium.tsx')).toMatch(/if \(turn\.status !== 'done' \|\| !S\.keepable\(turn\.res\)\) return null/)
  })
})

describe('«أسئلتك الأخيرة»: 20, on this device only, erased', () => {
  it('newest first, the same question moved up, never more than 20; its reply beside it when it may be kept', () => {
    for (let i = 0; i < 25; i++) S.noteAsked(`سؤال ${i}`, 'ar', store, 1_000 + i)
    let list = S.loadRecent(store)
    expect(list).toHaveLength(S.RECENT_MAX)
    expect(S.RECENT_MAX).toBe(20)
    expect(list[0].q).toBe('سؤال 24')
    expect(list.at(-1)!.q).toBe('سؤال 5')
    S.noteAsked('  سؤال   10 ', 'ar', store, 5_000)
    list = S.loadRecent(store)
    expect(list).toHaveLength(20)
    expect(list[0].q).toBe('سؤال 10')
    expect(list.filter((x) => x.q === 'سؤال 10')).toHaveLength(1)
    S.noteAnswer('سؤال 10', 'ar', kaaba, store)
    expect(S.loadRecent(store)[0].raw).toBe(JSON.stringify(kaaba))
  })
  it('«امسحها» and the settings\' switch erase them; off, nothing is kept', () => {
    S.noteAsked('أ', 'ar', store)
    S.clearRecent(store)
    expect(store.getItem(S.RECENT_KEY)).toBeNull()
    S.noteAsked('ب', 'ar', store)
    S.saveAskPrefs({ keepRecent: false, autoRetry: true }, store)
    expect(store.getItem(S.RECENT_KEY)).toBeNull()
    expect(S.noteAsked('ج', 'ar', store)).toBeNull()
    S.noteAnswer('ج', 'ar', kaaba, store)
    expect(store.getItem(S.RECENT_KEY)).toBeNull()
    expect(S.loadAskPrefs(store)).toEqual({ keepRecent: false, autoRetry: true })
    S.saveAskPrefs({ keepRecent: true, autoRetry: true }, store)
    expect(S.noteAsked('د', 'ar', store)).toBeTruthy()
    // the defaults: both on
    store.clear()
    expect(S.loadAskPrefs(store)).toEqual({ keepRecent: true, autoRetry: true })
  })
  it('«احذف نشاطي» erases the recent and the saved; the two switches stay as settings', () => {
    S.noteAsked('أ', 'ar', store)
    S.saveAnswer('أ', 'ar', JSON.stringify(kaaba), store)
    S.saveAskPrefs({ keepRecent: true, autoRetry: false }, store)
    const plan = planErase(new Map(store.m), { withLangPlace: false })
    expect(plan.remove).toEqual(expect.arrayContaining([S.RECENT_KEY, S.SAVED_KEY]))
    expect(plan.keep).toContain(S.ASK_PREFS_KEY)
  })
  it('on this device only: user keys, never in iCloud\'s copy nor in the backup file', () => {
    for (const k of [S.RECENT_KEY, S.SAVED_KEY, S.ASK_PREFS_KEY]) {
      expect(isUserKey(k), k).toBe(true)
      expect(Object.keys(CLOUD_KEYS), k).not.toContain(k)
    }
    expect(NOT_IN_BACKUP.has(S.RECENT_KEY) && NOT_IN_BACKUP.has(S.SAVED_KEY)).toBe(true)
    expect(inBackup(S.RECENT_KEY) || inBackup(S.SAVED_KEY)).toBe(false)
  })
})

describe('no request carries the recent list or a saved answer', () => {
  it('the premium modules never reach the network', () => {
    const dir = path.join(ROOT, 'web/src/v2/polish/ask')
    for (const f of fs.readdirSync(dir).filter((x) => /\.tsx?$/.test(x))) {
      const src = fs.readFileSync(path.join(dir, f), 'utf8')
      expect(src, f).not.toMatch(/\bfetch\(|XMLHttpRequest|sendBeacon|api\/client|WebSocket/)
    }
  })
  it('a question asked with a full recent list and saved answers: the request has neither', async () => {
    for (let i = 0; i < 20; i++) S.noteAsked(`سؤال قديم رقم ${i} MARK`, 'ar', store)
    S.noteAnswer('سؤال قديم رقم 19 MARK', 'ar', kaaba, store)
    S.saveAnswer('سؤال قديم رقم 19 MARK', 'ar', JSON.stringify(kaaba), store)
    const bodies: string[] = []
    vi.stubGlobal('fetch', async (_url: unknown, init?: { body?: string }) => {
      bodies.push(String(init?.body ?? ''))
      return new Response(JSON.stringify(kaaba), { status: 200, headers: { 'content-type': 'application/json' } })
    })
    const { ask } = await import('../../web/src/api/client')
    await ask({ q: 'ما الصلاة؟', lang: 'ar', simple: false })
    expect(bodies.length).toBeGreaterThan(0)
    for (const b of bodies) {
      expect(b).not.toContain('MARK')
      expect(b).not.toContain('سؤال قديم')
      expect(Object.keys(JSON.parse(b)).sort()).toEqual(['canWait', 'lang', 'q', 'simple', 'v'])
    }
    // the follow-up of a conversation never reads a restored turn (App.tsx)
    expect(read('web/src/App.tsx')).toMatch(/prevTurnOf\(import\.meta\.env\.VITE_POLISH_ASK === 'on' \? turnsRef\.current\.filter\(\(x\) => !x\.restored\) : turnsRef\.current, id\)/)
  })
})

describe('«أعد السؤال تلقائيًا»: once, when the connection is back', () => {
  it('each question left without a reply, once; never a demo, never one answered or still asking', () => {
    const done = new Set<number>()
    const turns = [
      { id: 1, status: 'network' },
      { id: 2, status: 'offline' },
      { id: 3, status: 'done' },
      { id: 4, status: 'loading' },
      { id: 5, status: 'network', demo: 'kaaba' },
    ]
    expect(S.retryIds(turns, done)).toEqual([1, 2])
    expect(S.retryIds(turns, done)).toEqual([]) // the next «online»: nothing again
    expect(S.retryIds([...turns, { id: 6, status: 'network' }], done)).toEqual([6])
  })
  it('on the browser\'s «online» only, while the page is open, and only with the switch on', () => {
    const src = read('web/src/v2/polish/ask/AskPremium.tsx')
    expect(src).toMatch(/window\.addEventListener\('online', on\)/)
    expect(src).toMatch(/window\.removeEventListener\('online', on\)/)
    expect(src).toMatch(/if \(!S\.loadAskPrefs\(\)\.autoRetry\) return/)
    expect(src).toMatch(/S\.retryIds\(now, RETRIED\)/)
  })
})

describe('the words: 32 languages, the packs\' own block, no exclamation mark', () => {
  const KEY = 'web/src/v2/polish/ask/strings-ask-premium.ts#ASK_PREMIUM_TEXT'
  const keys = Object.keys(ASK_PREMIUM_TEXT.en)
  it('every key in every language; {n} kept; no «!»', () => {
    expect(keys.length).toBe(22)
    const all = LANG_REGISTRY.map((l) => l.code)
    expect(all.length).toBe(32)
    for (const l of all) {
      const s = (ASK_PREMIUM_TEXT as Record<string, Record<string, string>>)[l]
      expect(s, l).toBeTruthy()
      for (const k of keys) {
        expect(typeof s[k] === 'string' && s[k].trim().length > 0, `${l}.${k}`).toBe(true)
        expect(s[k], `${l}.${k}`).not.toMatch(/[!！¡]/)
      }
      expect(s.savedCount, l).toContain('{n}')
      expect(s.tabAnswers, l).toContain('{n}')
    }
  })
  it('the 22 packs hold the block, after the others, with the same keys', () => {
    for (const l of PACK_LANGS) {
      const pack = JSON.parse(read(`web/src/i18n/packs/${l}.json`))
      expect(Object.keys(pack[KEY] ?? {}).sort(), l).toEqual([...keys].sort())
      expect(Object.keys(pack).at(-1), l).toBe(KEY)
    }
  })
})

describe('the privacy policy: one line in each of the ten pages', () => {
  const pages = ['privacy.html', ...['en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'].map((l) => `${l}/privacy.html`)]
  it('the line is under «what stays on your device», once', () => {
    const device = (h: string) => h.slice(h.indexOf('id="p-device"'), h.indexOf('</section>', h.indexOf('id="p-device"')))
    for (const p of pages) {
      const html = read(`site/public/${p}`)
      const dev = device(html)
      const before = execFileSync('git', ['show', `${BASE}:site/public/${p}`], { cwd: ROOT, encoding: 'utf8' })
      // its own section alone: the page's head has lines of its own (the link preview's tags, add-on 0072-add285)
      expect(dev.split('\n').length - device(before).split('\n').length, p).toBe(1)
      expect((dev.match(/<li>/g) ?? []).length - (device(before).match(/<li>/g) ?? []).length, p).toBe(1)
      // and on the whole page two more since: «المنبّهات» and «الإضافة إلى صورك» among the device's permissions (28 December, site.test.ts)
      expect((html.match(/<li>/g) ?? []).length - (before.match(/<li>/g) ?? []).length, p).toBe(3)
      expect(dev, p).toMatch(/«[^»]+»/)
      expect(html, p).not.toMatch(/<li><strong>[^<]*<\/strong>[^<]*!/)
    }
    const ar = read('site/public/privacy.html')
    expect(ar).toContain('أسئلتك الأخيرة وإجاباتك المحفوظة في «اسأل»:</strong> تبقى على جهازك فقط')
    // what clears what: «امسحها» and the switch the recent questions only; the saved answers one by one, or «احذف نشاطي»
    expect(ar).toContain('يمسحان الأسئلة الأخيرة وحدها')
    expect(ar).toContain('تُحذف واحدةً واحدةً من «الإجابات» في «محفوظاتي»، أو كلها مع «احذف نشاطي»')
    expect(read('site/public/en/privacy.html')).toContain('clear the recent questions only; the answers you keep are removed one by one from «Answers» in «Saved», or all together with «Delete my activity»')
    for (const p of pages) expect(read(`site/public/${p}`), p).toMatch(/<time datetime="2026-12-28">/)
  })
})

describe('the look: motion on the tokens (≤ 200 ms) and «تقليل الحركة»; 13 px and 44 px', () => {
  const css = read('web/src/v2/polish/ask/ask-premium.css')
  it('transitions and animations on the shared tokens only, never endless; a reduced-motion block', () => {
    for (const m of css.matchAll(/(?:transition|animation):\s*([^;]+);/g)) {
      expect(m[1], m[0]).not.toMatch(/\d+m?s\b/)
      expect(m[1], m[0]).not.toMatch(/infinite/)
    }
    expect(css).not.toMatch(/animation-iteration-count/)
  })
  it('the search\'s star stands still and turns 45° once, in 160 ms, when the server reaches the review (§11)', () => {
    expect(css).toMatch(/\.ak-star \{\s*transition: transform var\(--motion-base\) var\(--ease-enter\);\s*\}/)
    expect(css).toMatch(/\.ak-lod\[data-stage='review'\] \.ak-star \{\s*transform: rotate\(45deg\);\s*\}/)
    expect(css).toMatch(/\.ak-steps li\.is-on span \{\s*animation: ak-line var\(--motion-base\)/)
    expect(read('web/src/v2/motion/motion.css')).toMatch(/--motion-base: 160ms;/)
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*\.ak-star \{\s*transition: none;\s*\}\s*\.ak-steps li\.is-on span \{\s*animation: none;/)
  })
  it('no text under 13 px (0.8125rem) and every button at least 44 px', () => {
    for (const m of css.matchAll(/font-size:\s*([\d.]+)(rem|px)/g)) {
      const px = m[2] === 'rem' ? Number(m[1]) * 16 : Number(m[1])
      expect(px, m[0]).toBeGreaterThanOrEqual(13)
    }
    for (const sel of ['.ak-pill', '.ak-hbtn', '.ak-clr', '.ak-save', '.ak .composer .send', '.ak-sw', '.ak .v2-chip', '.ak .v2-actions-row .how-found-link']) {
      const block = css.slice(css.indexOf(`${sel} {`), css.indexOf('}', css.indexOf(`${sel} {`)))
      expect(block, sel).toMatch(/(min-height|height): 4[4-9]px/)
    }
  })
})
