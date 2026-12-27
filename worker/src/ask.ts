// POST /api/ask — CLAUDE.md §5 «مسار السؤال», §3 rules 1–12.
// Religious text in a reply always comes from D1 by id. Neither the question nor the IP is stored or logged.
import { incompleteHadith } from '../../shared/incomplete-hadiths'
import type {
  AbstainResponse,
  Clarify,
  FatwaQuote,
  ExplainMode,
  AnswerResponse,
  AskResponse,
  ErrorResponse,
  Lang,
  PendingResponse,
  Quote,
  ReferralResponse,
  Sentence,
} from '../../shared/api'
import ar from '../../web/src/i18n/ar'
import bn from '../../web/src/i18n/bn'
import en from '../../web/src/i18n/en'
import es from '../../web/src/i18n/es'
import fr from '../../web/src/i18n/fr'
import hi from '../../web/src/i18n/hi'
import id from '../../web/src/i18n/id'
import ms from '../../web/src/i18n/ms'
import tr from '../../web/src/i18n/tr'
import ur from '../../web/src/i18n/ur'
import { authorized } from './admin'
import gateConfig from './config/gate.json'
import limits from './config/limits.json'
import llmConfig from './config/llm.json'
import messages from './config/messages.json'
import uiLater from './config/ui-later.json'
import { isRegistered } from '../../shared/langs'
import { gate, type GateNeutral, type GateRule } from './gate'
import { topicOf, type Topic } from './topics'
import { isFollowUp, prevOf, searchTextOf, type Prev } from './followup'
import type { Env } from './index'
import { sameBytes, sha256Hex } from './lib/keys.ts'
import { stripTags, tokenize } from './lib/normalize.ts'
import { bump, newCallRefusal, overBurst, type NewCallRefusal } from './limits'
import { callLlm, defaultSettings, llmMode, type LlmResult, type LlmSettings } from './llm'
import { blockIds, blockMessages, BLOCK_MAX } from './hadith-block'
import { meaningLang, meaningsOf } from './meaning'
import { MUYASSAR_NAME, MUYASSAR_URL, SAADI_NAME } from './passage'
import { systemPrompt, userPrompt, type PromptPassage } from './prompt'
import { findNear, findQuoted, findQuotedTr, gradeAnswer, gradeQuestionOf, gradeQuestionTr, type Found } from './hadith-grade'
import retrievalConfig from './config/retrieval.json'
import { fixesKey, fixesOf, type Fixes } from './fixes'
import { understandMessages, understoodOf, type Understood } from './understand'
import { evidenceIds, evidenceMessages } from './evidence'
import { fatwaIdOf, fatwaIdsOf, fatwaMessages, fatwaMessagesC, fatwaQuote, findFatwas, type FatwaRow } from './fatwa'
import { d1Lookup, guardReferralFatwa, guardSentences, logGuard, type GuardNote } from './fatwa-guard'
import { hadithRetrievalOn, retrieve, searchBase, type RetrieveResult, type SearchBase } from './retrieve'
import { callFailed, NeedModel, QUEUE_NAME, queueOn, type JobInput } from './queue'
import { verify } from './verify'
import { clarifyAspects, clarifyCandidates, clarifyChosen, clarifyMessages } from './clarify'

export const ALIFTA_URL = 'https://www.alifta.gov.sa'
// Every language of the registry (shared/langs.ts): the ten, and the later ones whose few texts the Worker sends are in
// config/ui-later.json (written from their packs by scripts/i18n/worker-ui.mjs; English where a pack has none yet).
type UiText = Pick<typeof en, (typeof UI_KEYS)[number]>
const UI_KEYS = ['errRateLimited', 'errAnswersLimited', 'errBurst', 'errMonthlyCap', 'errBadInput', 'errServer', 'referralTitle', 'abstainBody'] as const
const UI_TEN: Record<string, UiText> = { ar, en, ur, id, ms, tr, fr, es, bn, hi }
const UI_LATER = uiLater as Record<string, Partial<UiText>>
const UI = new Proxy({} as Record<Lang, UiText>, { get: (_, lang: string) => UI_TEN[lang] ?? { ...en, ...UI_LATER[lang] } })
const DISPUTED = messages.disputed as Record<Lang, string>

/** searchBase: the search's own lists before the fix «understand» asks the model for its words (src/retrieve.ts);
 *  without it (tests), retrieve() runs them itself, as before. */
export type AskDeps = { retrieve: typeof retrieve; callLlm: typeof callLlm; searchBase?: typeof searchBase }
const DEFAULT_DEPS: AskDeps = { retrieve, callLlm, searchBase }

type Row = { id: string; kind: string; ref: string; url: string; text: string; text_en: string | null; extra: string }
/** What the cache and the FAQ store: ids, hashes of the texts used, and the generated sentences. Never quote text. */
type Plan = {
  v: 1
  level: 'A' | 'B'
  ids: string[]
  hashes: Record<string, string>
  direct?: Sentence
  explanation: Sentence[]
  considered: string[]
  /** The hadiths' block (0048-add8): the ids its own call kept, shown after the ayat under «من السنة». */
  block?: string[]
  mode?: ExplainMode
  answerLang?: string // decided by the model from the question; the question is part of the cache key, so it is stable per key
}

const json = (data: AskResponse | PendingResponse | { ok: boolean }, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } })

const EXPLAIN_MODES: ExplainMode[] = ['on_demand', 'generated', 'tafsir_only']
// Rule 12: on_demand is the default (also when the variable is missing or unknown).
/** Raise with every change to retrieval, the lexicons, the prompt or the model settings: cached answers made
 *  before it are no longer served (they stay in the table, unread). 2: live model and the «أركان الإسلام» fix. 3: the levels A and B defined (reply 0028). */
export const CACHE_VERSION = 3
/** With HADITH_RETRIEVAL on (reply 0048), a key of its own: answers made without the hadiths are not served with them,
 *  and those made with them not without (switching off again finds version 3's as they were). 5: the first two seats
 *  for the ayat and the creed passages (0048-add4 ب), so the answers measured before them are not served. 6: the hadiths
 *  a block of their own beside the passages (0048-add8). 7: combination B promoted to next (add-on 0071-add3 §2), so
 *  «اسأل»'s answers are made again with it. 8: the lexicon's entries for the manner of prayer, shortening and combining
 *  it, and fasting Friday alone (add-on 0072-add158 §1.3: «كيف أصلي؟», s155-01, s155-06), so no answer made before them
 *  is served. */
export const CACHE_VERSION_HADITH = 8
/** The grade answers' own keys (0048-add7): raised with a change in how a grade question is read or answered. */
export const CACHE_VERSION_GRADE = 1
/** «هل حديث كذا صحيح؟» (0048-add7): env.HADITH_GRADE === 'on', apart from HADITH_RETRIEVAL. */
export const hadithGradeOn = (env: Env, override?: boolean) => override ?? env.HADITH_GRADE === 'on'

const explainModeOf = (env: Env): ExplainMode => (EXPLAIN_MODES.includes(env.EXPLAIN_MODE as ExplainMode) ? (env.EXPLAIN_MODE as ExplainMode) : 'on_demand')

function error(lang: Lang, code: ErrorResponse['code']): Response {
  const t = UI[lang]
  const message = {
    rate_limited: t.errRateLimited,
    answers_limited: t.errAnswersLimited,
    burst: t.errBurst,
    monthly_cap: t.errMonthlyCap,
    bad_input: t.errBadInput,
    server: t.errServer,
  }[code]
  const status = { rate_limited: 429, answers_limited: 429, burst: 429, monthly_cap: 503, bad_input: 400, server: 500 }[code]
  return json({ type: 'error', code, message }, status)
}
const referral = (lang: Lang, level: 'C' | 'D'): ReferralResponse => ({
  type: 'referral',
  level,
  message: UI[lang].referralTitle,
  link: ALIFTA_URL,
})
const abstain = (lang: Lang): AbstainResponse => ({ type: 'abstain', message: UI[lang].abstainBody, link: ALIFTA_URL })

async function loadRows(env: Env, ids: string[]): Promise<Map<string, Row>> {
  if (!ids.length) return new Map()
  const { results } = await env.DB.prepare(
    `SELECT id, kind, ref, url, text, text_en, extra FROM passages WHERE id IN (${ids.map(() => '?').join(',')})`,
  )
    .bind(...ids)
    .all<Row>()
  return new Map(results.map((r) => [r.id, r]))
}

const extraOf = (r: Row) =>
  JSON.parse(r.extra || '{}') as {
    muyassar?: string
    saadi?: string
    grade?: string
    // A HadeethEnc hadith (reply 0048, worker/src/hadith-index.ts): its own fields as stored.
    hadith?: string
    // A hadith of Riyad al-Salihin (decision 420, scripts/index/riyad-passages.mjs): its number and chapter.
    riyad?: number
    bab?: number
    attribution?: string | null
    title?: string | null
    class?: string
    tier?: string
  }

/** A quote built from D1. `verified` = displayed text equals D1 byte for byte, and equals the text the answer was built on. */
async function quoteOf(r: Row, expectedHash?: string): Promise<Quote> {
  const text = r.text
  const sameAsBuilt = expectedHash ? (await sha256Hex(r.text)) === expectedHash : true
  const e = extraOf(r)
  return {
    id: r.id,
    kind: r.kind as Quote['kind'],
    text,
    ...(r.text_en ? { text_en: r.text_en } : {}),
    ref: r.ref,
    url: r.url,
    verified: sameBytes(text, r.text) && sameAsBuilt,
    ...(e.grade ? { grade: e.grade } : {}),
    ...(r.kind === 'ayah' && e.muyassar ? { tafsirExcerpt: e.muyassar } : {}),
    ...(r.kind === 'hadith' && e.hadith
      ? { hadith: { id: e.hadith, class: e.class ?? '', tier: e.tier ?? '', attribution: e.attribution ?? null, title: e.title ?? null } }
      : {}),
    ...(r.kind === 'hadith' && e.riyad && e.bab ? { riyad: { n: e.riyad, bab: e.bab, attribution: e.attribution ?? null } } : {}),
  }
}

/** The order of the sources by their strength (V2_UI_SPEC §7.1, reply 0048): the Quran, then the sahih and hasan
 *  hadith by tier, then the rest, each in the model's order. Without a hadith the order stays the model's own. */
function bySourceStrength(quotes: Quote[]): Quote[] {
  if (!quotes.some((q) => q.kind === 'hadith')) return quotes
  const rank = (q: Quote) => (q.kind === 'ayah' ? 0 : q.kind === 'hadith' ? 1 + Number(q.hadith?.tier || 3) / 10 : 2)
  return quotes.map((q, i) => ({ q, i })).sort((a, b) => rank(a.q) - rank(b.q) || a.i - b.i).map((x) => x.q)
}

/** The fatwa guard (add-on 0072-add69 §2; src/fatwa-guard.ts) on a plan's generated sentences: a fatwa number not in
 *  our index is removed with its sentence, a link in such a sentence is the stored one. Run on every card (the cache
 *  and the FAQ too) and on a new plan before it is cached. No read unless a sentence names a fatwa. */
async function guardPlan(env: Env, plan: Plan): Promise<Plan> {
  if (!plan.direct && !plan.explanation.length) return plan
  const g = await guardSentences(d1Lookup(env), { ...(plan.direct ? { direct: plan.direct } : {}), explanation: plan.explanation })
  logGuard('answer', g.note)
  const { direct: _d, ...rest } = plan
  return { ...rest, ...(g.direct ? { direct: g.direct } : {}), explanation: g.explanation }
}

async function card(env: Env, unguarded: Plan, lang: Lang, fromCache: boolean, reviewed?: { at: string }, ml: string = lang, guarded = false): Promise<AnswerResponse | null> {
  const plan = guarded ? unguarded : await guardPlan(env, unguarded)
  const block = (plan.block ?? []).filter((i) => !plan.ids.includes(i))
  if ([...plan.ids, ...block].some(incompleteHadith)) return null // a plan kept from before the rule: made again
  const rows = await loadRows(env, [...plan.ids, ...block])
  if ([...plan.ids, ...block].some((i) => !rows.has(i))) return null
  const main = bySourceStrength(await Promise.all(plan.ids.map((i) => quoteOf(rows.get(i)!, plan.hashes[i]))))
  // The block after the ayat, before the rest (0048-add8 §4: «الآيات، ثم الأحاديث المختارة … ثم التفسير والشرح وكتب العقيدة»).
  const blockQuotes = (await Promise.all(block.map((i) => quoteOf(rows.get(i)!, plan.hashes[i])))).map((q) => ({ ...q, block: true }))
  const quotes = [...main.filter((q) => q.kind === 'ayah'), ...blockQuotes, ...main.filter((q) => q.kind !== 'ayah')]
  if (quotes.some((q) => !q.verified)) return null
  // The meaning in the reader's language (command 22): read from D1 when the card is built, like text_en, so cached
  // answers (which keep ids and hashes only) get it too. In the reader's content language when it differs from the
  // interface language (reply 0033 §أ1: Persian content with an English interface), which the cache key does not hold.
  const meanings = await meaningsOf(env, quotes.filter((q) => q.kind === 'ayah').map((q) => q.id), ml)
  for (const q of quotes) if (meanings.has(q.id)) q.meaning = meanings.get(q.id)
  const tafsir = quotes
    .filter((q) => q.kind === 'ayah')
    .flatMap((q) => [
      { name: MUYASSAR_NAME, ref: `${MUYASSAR_NAME} – ${q.ref}`, url: MUYASSAR_URL },
      { name: SAADI_NAME, ref: `${SAADI_NAME} – ${q.ref}`, url: q.url },
    ])
  return {
    type: 'answer',
    level: plan.level,
    ...(plan.direct ? { direct: plan.direct } : {}),
    quotes,
    explanation: plan.explanation,
    ...(tafsir.length ? { tafsir } : {}),
    machineTranslated: !['ar', 'en'].includes((plan.answerLang ?? lang).split('-')[0].toLowerCase()),
    answer_lang: plan.answerLang ?? lang,
    ...(reviewed ? { reviewed } : {}),
    fromCache,
    considered: plan.considered,
    explain_mode: plan.mode ?? 'generated',
  }
}

/** Fix «evidence»: the referral with the texts its general ruling rests on: `chosen` when the answer's call chose them,
 *  else one small call of its own on what retrieval offers (after the new-call limits; refused, the referral as before). */
async function withEvidence(
  env: Env,
  deps: AskDeps,
  refuse: () => Promise<NewCallRefusal | null>,
  q: string,
  lang: Lang,
  ml: string,
  retrieval: { hadith: boolean; phrase: boolean; hadithLex?: boolean } | null,
  base: ReferralResponse,
  chosen?: string[],
  level: 'C' | 'D' = 'D',
): Promise<ReferralResponse> {
  let ids = chosen ?? []
  if (!chosen && retrieval) {
    const r = await deps.retrieve(env, q, lang, 'new', retrieval)
    const offered = [...r.passages.map((p) => p.id), ...(r.hadiths ?? []).map((h) => h.id)].slice(0, 8)
    if (r.abstain || !offered.length) return base
    if (await refuse()) return base
    const rows = await loadRows(env, offered)
    const list = offered.filter((i) => rows.has(i) && ['ayah', 'hadith'].includes(rows.get(i)!.kind)).map((i) => ({ id: i, text: rows.get(i)!.text, textEn: rows.get(i)!.text_en }))
    if (!list.length) return base
    const res = await deps.callLlm(env, evidenceMessages(q, list, level), list.map((x) => x.id), lang, llmConfig.maxTokensBlock, defaultSettings())
    ids = evidenceIds(res.raw, list.map((x) => x.id))
  }
  if (!ids.length) return base
  const rows = await loadRows(env, ids)
  const quotes = await Promise.all(ids.filter((i) => rows.has(i)).map((i) => quoteOf(rows.get(i)!)))
  const meanings = await meaningsOf(env, quotes.filter((x) => x.kind === 'ayah').map((x) => x.id), ml)
  for (const x of quotes) if (meanings.has(x.id)) x.meaning = meanings.get(x.id)
  return quotes.length ? { ...base, evidence: quotes } : base
}

/** What the evaluation runner reads of the fix «fatwa-ref»: the fatwas offered to the model, the one it chose, and
 *  why none was asked for (the search failed, the new-call limits) or none came back (the call failed). */
type FatwaNote = { offered: string[]; chosen: string | null; scores?: Record<string, number>; error?: string; guard?: GuardNote }

/** Fix «fatwa-ref» (reply 0072 item 13, 0069-add6 §2 ب; src/fatwa.ts): the referral, then one published fatwa on a general
 *  question of the same matter, chosen by one small call among the general fatwas found (after the new-call limits);
 *  none found, refused, or none fits, and the referral is as before. Never cached: a referral is not (rule 8). */
async function withFatwa(
  env: Env,
  deps: AskDeps,
  refuse: () => Promise<NewCallRefusal | null>,
  q: string,
  lang: Lang,
  base: ReferralResponse,
): Promise<{ res: ReferralResponse; note: FatwaNote }> {
  const note: FatwaNote = { offered: [], chosen: null }
  let rows: Awaited<ReturnType<typeof findFatwas>>['rows']
  try {
    const found = await findFatwas(env, q)
    rows = found.rows
    note.scores = found.scores
  } catch (e) {
    console.log(JSON.stringify({ evt: 'fatwa_search_failed', error: String(e instanceof Error ? e.message : e).slice(0, 120) }))
    return { res: base, note: { ...note, error: 'search' } }
  }
  if (!rows.length) return { res: base, note }
  note.offered = rows.map((r) => r.id)
  if (await refuse()) return { res: base, note: { ...note, error: 'limits' } }
  const r = await deps.callLlm(env, fatwaMessages(q, rows), note.offered, lang, llmConfig.maxTokensBlock, defaultSettings())
  if (r.raw === null) note.error = r.error ?? 'llm_failed'
  note.chosen = fatwaIdOf(r.raw, note.offered)
  const row = rows.find((x) => x.id === note.chosen)
  if (!row) return { res: base, note }
  // The guard (add-on 0072-add69 §2): the fatwa read again by its key, its number and site checked, its link the stored
  // one; it does not match, and the referral is as before.
  const g = await guardReferralFatwa(d1Lookup(env), fatwaQuote(row))
  logGuard('referral', g.note)
  if (g.note.quoteDropped || g.note.relinked) note.guard = g.note
  return { res: g.quote ? { ...base, fatwa: g.quote } : base, note }
}

/** What the evaluation runner reads of a level C's fatwas (add-on 0072-add158 §1.3): offered, chosen, why none. */
type FatwasNote = { offered: string[]; chosen: string[]; error?: string; guard?: GuardNote[] }

/** Level C (add-on 0072-add158 §1.3, Talal 16 October: «حتى الأشياء اللي محتاجة فتوى … تدوّر له فتوى … وتعطيها»): the
 *  published fatwas of our index on the very matter (src/fatwa.ts findFatwas: the general ones, by meaning and words),
 *  chosen by one small call that only chooses (fatwaMessagesC: the same matter, a general question, every view kept),
 *  each read again by its key through the guard of add-on 0072-add69 §2 (its number, site and link ours) before it is
 *  shown verbatim. None found, the index not bound (an env before it), the new-call limits refused, or none fits: none,
 *  and the referral is as before. Never cached (rule 8). */
async function withFatwasC(env: Env, deps: AskDeps, refuse: () => Promise<NewCallRefusal | null>, q: string, lang: Lang): Promise<{ fatwas: FatwaQuote[]; note: FatwasNote }> {
  const note: FatwasNote = { offered: [], chosen: [] }
  let rows: FatwaRow[]
  try {
    rows = (await findFatwas(env, q)).rows
  } catch (e) {
    console.log(JSON.stringify({ evt: 'fatwa_search_failed', error: String(e instanceof Error ? e.message : e).slice(0, 120) }))
    return { fatwas: [], note: { ...note, error: 'search' } }
  }
  if (!rows.length) return { fatwas: [], note }
  note.offered = rows.map((r) => r.id)
  if (await refuse()) return { fatwas: [], note: { ...note, error: 'limits' } }
  const r = await deps.callLlm(env, fatwaMessagesC(q, rows), note.offered, lang, llmConfig.maxTokensBlock, defaultSettings())
  if (r.raw === null) note.error = r.error ?? 'llm_failed'
  note.chosen = fatwaIdsOf(r.raw, note.offered)
  const fatwas: FatwaQuote[] = []
  for (const id of note.chosen) {
    const g = await guardReferralFatwa(d1Lookup(env), fatwaQuote(rows.find((x) => x.id === id)!))
    logGuard('referral', g.note)
    if (g.note.quoteDropped || g.note.relinked) (note.guard ??= []).push(g.note)
    if (g.quote) fatwas.push(g.quote)
  }
  return { fatwas, note }
}

/** A level C the gate holds (add-on 0072-add158 §1.3; fix «all-evidence»): a disputed topic of config/disputed-topics.json
 *  with all its texts and named fatwas (disputedReply); else the referral, with the texts the matter rests on (one small
 *  call that only chooses, evidenceMessages level C) and, with the fix «fatwa-ref», the published fatwas of our index
 *  on it (withFatwasC). Nothing generated, nothing chosen between views; with nothing found, the referral as before.
 *  To an app that knows it (`v` 2) every fatwa; to the apps before it the first, which they draw (`fatwa`). */
async function gateCReply(
  env: Env,
  deps: AskDeps,
  refuse: () => Promise<NewCallRefusal | null>,
  a: { q: string; searchQ: string; prevQ?: string | null; lang: Lang; ml: string; v2: boolean; fixes: Fixes; retrieval: { hadith: boolean; phrase: boolean; hadithLex: boolean } },
): Promise<{ res: AskResponse; note: { reason: string; fatwas?: FatwasNote } }> {
  const topic = topicOf(a.q, a.prevQ)
  if (topic) {
    const d = await disputedReply(env, a.lang, topic.evidence, topic.fatwas, a.ml, a.v2, topic)
    if (d) return { res: d, note: { reason: 'gate-topic' } }
  }
  let res = await withEvidence(env, deps, refuse, a.searchQ, a.lang, a.ml, a.retrieval, referral(a.lang, 'C'), undefined, 'C')
  let fnote: FatwasNote | undefined
  if (a.fixes.has('fatwa-ref')) {
    const f = await withFatwasC(env, deps, refuse, a.searchQ, a.lang)
    fnote = f.note
    if (f.fatwas.length) res = { ...res, ...(a.v2 ? { fatwas: f.fatwas } : { fatwa: f.fatwas[0] }) }
  }
  return { res, note: { reason: 'gate', ...(fnote ? { fatwas: fnote } : {}) } }
}

/** What the evaluation runner reads of the fix «clarify»: the route the abstain came by, how many of each were offered,
 *  the labels' result, the call's tokens, and why none was asked for or none came back. */
type ClarifyNote = { route: 'threshold' | 'answerable' | 'card'; offered: { questions: number; aspects: number }; chosen: { choices: string[]; near: string[]; aspects?: string[] }; usage?: { in: number; out: number }; error?: string }

/** Fix «clarify» (add-on 0072-add262 §1; src/clarify.ts): the abstain as it is, then, from what its own search found,
 *  stored questions and near texts chosen by one small call by label (after the new-call limits). The choices' text is
 *  the stored text itself; the near texts are quotes built from D1 like every quote, `verified`. No candidate, refused,
 *  the call failed, or none chosen: the abstain as before. Never cached (an abstain is not, rule 8). `searchQ`: the
 *  question as searched (with the one before it for a follow-up); `asked`: this question alone, the `prev` a choice
 *  comes back with (one step only). */
async function withClarify(
  env: Env,
  deps: AskDeps,
  refuse: () => Promise<NewCallRefusal | null>,
  searchQ: string,
  asked: string,
  lang: Lang,
  ml: string,
  r: RetrieveResult,
  route: ClarifyNote['route'],
): Promise<{ res: AbstainResponse; note: ClarifyNote }> {
  const base = abstain(lang)
  const note: ClarifyNote = { route, offered: { questions: 0, aspects: 0 }, chosen: { choices: [], near: [] } }
  const c = await clarifyCandidates(env, searchQ, lang, r)
  note.offered = { questions: c.questions.length, aspects: c.aspects.length }
  if (c.fatwaError) note.error = `fatwa_search: ${c.fatwaError}`
  if (!c.questions.length && !c.aspects.length) return { res: base, note }
  if (await refuse()) return { res: base, note: { ...note, error: 'limits' } }
  const res = await deps.callLlm(env, clarifyMessages(searchQ, c), [...c.questions.map((x) => x.id), ...c.aspects.map((x) => x.id)], lang, llmConfig.maxTokensClarify, defaultSettings())
  note.usage = res.usage
  if (res.raw === null) return { res: base, note: { ...note, error: res.error ?? 'llm_failed' } }
  const chosen = clarifyChosen(res.raw, c)
  const rows = await loadRows(env, chosen.near)
  const near = await Promise.all(chosen.near.filter((i) => rows.has(i)).map((i) => quoteOf(rows.get(i)!)))
  const meanings = await meaningsOf(env, near.filter((x) => x.kind === 'ayah').map((x) => x.id), ml)
  for (const x of near) if (meanings.has(x.id)) x.meaning = meanings.get(x.id)
  const shown = near.filter((x) => x.verified)
  // The chosen fatwas' own subtopics, the aspects of «يسأل ليفهم ثم يجيب» (add-on 0072-add265); no call of their own.
  const aspects = clarifyAspects(chosen.choices, c.categories, asked)
  note.chosen = { choices: chosen.choices.map((x) => x.id), near: shown.map((x) => x.id), ...(aspects.length ? { aspects: aspects.map((x) => x.id) } : {}) }
  if (!chosen.choices.length && !shown.length) return { res: base, note }
  const clarify: Clarify = { choices: chosen.choices, ...(aspects.length ? { aspects } : {}), ...(shown.length ? { near: shown } : {}), prev: { q: asked, ids: [], clarify: true } }
  return { res: { ...base, clarify }, note }
}

async function disputedReferral(env: Env, lang: Lang, ids: string[], ml: string = lang): Promise<ReferralResponse> {
  const rows = await loadRows(env, ids)
  const quotes = await Promise.all(ids.filter((i) => rows.has(i)).map((i) => quoteOf(rows.get(i)!)))
  const meanings = await meaningsOf(env, quotes.filter((q) => q.kind === 'ayah').map((q) => q.id), ml)
  for (const q of quotes) if (meanings.has(q.id)) q.meaning = meanings.get(q.id)
  return { type: 'referral', level: 'C', message: DISPUTED[lang], link: ALIFTA_URL, disputed: true, quotes }
}

/** A disputed topic's fatwas from D1 by their keys, in the topic's order, as their sites give them (src/fatwa.ts
 *  fatwaQuote). None when the table is not there yet (an env before migration 0018): the texts are shown without them. */
export async function loadFatwas(env: Env, ids: string[]): Promise<FatwaQuote[]> {
  if (!ids.length) return []
  try {
    const r = await env.DB.prepare(
      `SELECT id, site, scholar, number, title, question, answer, topic, series, url FROM fatwas WHERE id IN (${ids.map(() => '?').join(',')})`,
    )
      .bind(...ids)
      .all<FatwaRow>()
    const byId = new Map(r.results.map((x) => [x.id, x]))
    return ids.filter((i) => byId.has(i)).map((i) => fatwaQuote(byId.get(i)!))
  } catch (e) {
    console.log(JSON.stringify({ evt: 'topic_fatwas_failed', error: String(e instanceof Error ? e.message : e).slice(0, 120) }))
    return []
  }
}

/** Fix «all-evidence» (add-on 0072-add157 §4.1; rule 11): a disputed matter with all its texts — the ayat and hadiths by id
 *  from D1, and the scholars' published fatwas verbatim (a topic's named ones by id, or `found`, those a level C found in
 *  the fatwas' index, add-on 0072-add158 §1.3) — under the fixed sentence, nothing generated and nothing chosen.
 *  An app that knows it (`v` 2) has it as an answer card marked disputed; the apps before it, as the disputed referral
 *  they already show (its texts; the fatwas they do not draw). Never cached (rule 8). Null when nothing is found. */
async function disputedReply(env: Env, lang: Lang, ids: string[], fatwaIds: string[], ml: string, v2: boolean, topic?: Topic, found: FatwaQuote[] = []): Promise<AskResponse | null> {
  const [rows, named] = await Promise.all([loadRows(env, ids), loadFatwas(env, fatwaIds)])
  // A level C the model gives: the published fatwas found for it (withFatwasC), after any the topic names.
  const fatwas = [...named, ...found.filter((f) => !named.some((x) => x.id === f.id))]
  const quotes = bySourceStrength(await Promise.all(ids.filter((i) => rows.has(i)).map((i) => quoteOf(rows.get(i)!))))
  if (!quotes.length && !fatwas.length) return null
  const meanings = await meaningsOf(env, quotes.filter((q) => q.kind === 'ayah').map((q) => q.id), ml)
  for (const q of quotes) if (meanings.has(q.id)) q.meaning = meanings.get(q.id)
  const more = { ...(fatwas.length ? { fatwas } : {}), ...(topic ? { topic: topic.id } : {}) }
  if (!v2) return { type: 'referral', level: 'C', message: DISPUTED[lang], link: ALIFTA_URL, disputed: true, quotes, ...more }
  return {
    type: 'answer',
    level: 'C',
    disputed: true,
    message: DISPUTED[lang],
    quotes,
    explanation: [],
    machineTranslated: false,
    answer_lang: lang,
    fromCache: false,
    explain_mode: 'on_demand',
    ...more,
  }
}

// The per-device daily counter lives in limits.ts with the other limits; kept importable from here.
export { bump }

type AskBody = {
  q?: unknown
  lang?: unknown
  simple?: unknown
  explain_mode?: unknown
  ml?: unknown
  hadith?: unknown; grade?: unknown; fixes?: unknown; gradeNear?: { min?: unknown; margin?: unknown }; minScore?: unknown
  llm?: { model?: unknown; reasoning_effort?: unknown; thinking?: unknown; max_tokens?: unknown }
  canWait?: unknown
  /** The question before this one in the same conversation and the ids its card showed (fix «followup»). */
  prev?: unknown
  /** The ask protocol the app knows: 2 draws a disputed matter as an answer card with its fatwas (fix «all-evidence»). */
  v?: unknown
}
/** Who asks (the evaluation runner, with the admin routes open and the token, or a reader) and the request whose limits
 *  are counted: none in the queue's turn, where they were counted when the question came. `queued`: the queue is on,
 *  so a burst waits its turn instead of being refused. */
type AskCtx = { isEval: boolean; request: Request | null; queued: boolean }

export async function handleAsk(request: Request, env: Env, deps: AskDeps = DEFAULT_DEPS): Promise<Response> {
  const body = (await request.json().catch(() => null)) as AskBody | null
  const isEval = env.ADMIN_ENABLED === 'true' && (await authorized(request, env))
  // A client that does not know «in review» (canWait; the apps released before the queue) is answered in the reply, as
  // before; its model calls still take their places in the window (src/llm.ts).
  if (!queueOn(env) || body?.canWait !== true) return askOnce(env, body, { isEval, request, queued: false }, deps)
  // The queue (src/queue.ts; add-ons 0071-add3 §1 and 0071-add4): all that needs no model at once, the search among it;
  // at the first model call the question goes to the queue with what the search found, and the reader is told it is
  // in review (its id to ask by). Nothing is refused for the minute's limit.
  const held: { base?: SearchBase; retrieved?: RetrieveResult } = {}
  const now: AskDeps = {
    retrieve: async (...a) => (held.retrieved = await deps.retrieve(...a)),
    searchBase: async (...a) => (held.base = await (deps.searchBase ?? searchBase)(...a)),
    callLlm: () => {
      throw new NeedModel()
    },
  }
  try {
    return await askOnce(env, body, { isEval, request, queued: true }, now)
  } catch (e) {
    if (!(e instanceof NeedModel)) throw e
  }
  const input: JobInput = { body, isEval, base: held.base ?? null, retrieved: held.retrieved ?? null, ...(!isEval && (await overBurst(env, request)) ? { behind: true } : {}) }
  try {
    const stub = env.ASK_JOBS!.get(env.ASK_JOBS!.idFromName(QUEUE_NAME))
    const res = await stub.fetch('https://queue/enqueue', { method: 'POST', body: JSON.stringify(input) })
    if (!res.ok) throw new Error(`enqueue ${res.status}`)
    const { id } = (await res.json()) as { id: string }
    return json({ type: 'pending', id, stage: 'review' } satisfies PendingResponse)
  } catch (e) {
    // The queue cannot take it: answered now, as without the queue (its limits were counted above).
    console.log(JSON.stringify({ evt: 'queue_enqueue_failed', error: String(e instanceof Error ? e.message : e).slice(0, 120) }))
    return askQueued(env, input, [], deps)
  }
}

/** A question's turn in the queue (src/queue-do.ts): the same path, with the search's lists as the request found them,
 *  and every failed model call (no reply) noted in `failed`, so the queue runs the turn again (callFailed). */
export async function askQueued(env: Env, job: JobInput, failed: string[], deps: AskDeps = DEFAULT_DEPS): Promise<Response> {
  const retrieved = job.retrieved as RetrieveResult | null
  const base = job.base as SearchBase | null
  const turn: AskDeps = {
    retrieve: retrieved ? async () => retrieved : deps.retrieve,
    searchBase: base ? async () => base : deps.searchBase,
    callLlm: async (...a) => {
      const r = await deps.callLlm(...a)
      if (r.raw === null && callFailed(r.error)) failed.push(r.error!)
      return r
    },
  }
  return askOnce(env, job.body as AskBody | null, { isEval: job.isEval, request: null, queued: true }, turn)
}

async function askOnce(env: Env, body: AskBody | null, ctx: AskCtx, deps: AskDeps): Promise<Response> {
  // 1. Input.
  const lang: Lang = isRegistered(body?.lang) ? body!.lang : 'ar'
  // The ayat's meanings in the reader's content language (reply 0033 §أ1), when it is a served translation; the
  // answer itself stays in the interface language.
  const ml = meaningLang(typeof body?.ml === 'string' ? body.ml : null) ?? lang
  const q = typeof body?.q === 'string' ? body.q.trim() : ''
  const simple = body?.simple === true
  if (!q || q.length > limits.maxQuestionChars) return error(lang, 'bad_input')

  // 1b. Daily limit per device on every request (the evaluation runner may skip it only while the admin routes are open).
  if (!env.IP_SALT) return error(lang, 'server')
  const { isEval, request } = ctx
  // Before every new model call (limits.ts); in the queue's turn they were counted when the question came.
  const refuse = () => (request ? newCallRefusal(env, request, isEval, !ctx.queued) : Promise.resolve(null))
  if (!isEval && request) {
    const ip = request.headers.get('cf-connecting-ip') ?? 'unknown'
    if ((await bump(env, env.IP_SALT, ip, 'ask')) > limits.dailyPerDevice) return error(lang, 'rate_limited')
  }

  // 2. Normalized copy, for search keys only.
  const nq = tokenize(q).join(' ')
  if (!nq) return error(lang, 'bad_input')

  // HadeethEnc's hadiths (reply 0048): env.HADITH_RETRIEVAL; the evaluation runner may turn them on for its own
  // requests only (admin routes open, with the token), to measure before the switch.
  const withHadith = hadithRetrievalOn(env, isEval && typeof body?.hadith === 'boolean' ? body.hadith : undefined)
  // Reply 0071 §2: the fixes on (env.ASK_FIXES), or those the evaluation runner names for its own requests.
  const fixes = fixesOf(env, isEval ? body?.fixes : undefined)
  // Fix «followup» (add-on 0072-add157 §4.3; src/followup.ts): the earlier question and its texts, for a question that
  // leans on it; a new question in the same conversation is read alone, with its own cache key as before.
  const prev: Prev | null = fixes.has('followup') ? prevOf(body?.prev) : null
  // Fix «clarify» (add-on 0072-add262 §1): a choice tapped on an abstain's suggestions comes back with the abstain's own
  // `prev` (marked clarify), and is searched with the question before it, through every step below. Only that mark: the
  // apps send a `prev` with no ids after any reply that showed no text (a referral too), read as before.
  const follow = prev && (isFollowUp(q) || (fixes.has('clarify') && prev.clarify === true)) ? prev : null
  const searchQ = searchTextOf(q, follow, !!follow)
  const v2 = typeof body?.v === 'number' && body.v >= 2

  // 2b. «هل حديث كذا صحيح؟» (CLAUDE.md §9, Talal 14 October 09:25): HadeethEnc's grade as written, or a referral;
  // before the gate, since a hadith's own words may hold a gate phrase. No model. Its own switch, HADITH_GRADE
  // (0048-add7), apart from the hadiths in the answers; the evaluation runner may turn it on for its own requests.
  // Its own cache keys (grade|…), so a grade answer is never served as an answer, nor one as the other; a referral is
  // not kept (C is never cached, rule 8).
  const withGrade = hadithGradeOn(env, isEval && typeof body?.grade === 'boolean' ? body.grade : undefined)
  if (withGrade) {
    // Reply 0071 §2.5: the question in the reader's language (fix «grade-tr»), and the nearest hadith by meaning when
    // no wording matches (fix «grade-near»); each with the grade keys of its own, so neither is served without it.
    const tr = fixes.has('grade-tr')
    const nearOn = fixes.has('grade-near')
    const uOn = fixes.has('understand')
    const quote = gradeQuestionOf(q)
    // A quote not in Arabic letters (English, Urdu, …), or none: the frame in the reader's language, when a fix reads it.
    const quoteTr = (tr || uOn) && (quote === null || !/[\u0621-\u064A]/.test(quote)) ? gradeQuestionTr(q, lang) : null
    if (quote !== null || quoteTr !== null) {
      const gfix = [tr ? 'tr' : '', nearOn ? 'near' : '', uOn ? 'u' : ''].filter(Boolean).join(',')
      const gradeKey = await sha256Hex(`grade|v${CACHE_VERSION_GRADE}|${nq}|${lang}${gfix ? `|f:${gfix}` : ''}`)
      const hit = await env.DB.prepare('SELECT answer FROM cache WHERE key = ?').bind(gradeKey).first<{ answer: string }>()
      if (hit) return json({ ...(JSON.parse(hit.answer) as AskResponse), fromCache: true } as AskResponse)
      let found: Found | null = quote !== null ? (await findQuoted(env, quote)).found : null
      if (!found && quoteTr && tr) found = (await findQuotedTr(env, quoteTr.quote, lang, quoteTr.filler)).found
      // Fix «understand» (reply 0071 §2.3): the Arabic words the model gives for the hadith the question names, through
      // the same textual rule (findQuoted). A new model call, so the new-call limits come first.
      if (!found && uOn) {
        const refusedU = await refuse()
        if (refusedU) return error(lang, refusedU)
        const u = await understand(env, deps, q, lang)
        if (u.quote) found = (await findQuoted(env, u.quote)).found
      }
      let near: { score: number; second: number } | null = null
      if (!found && nearOn) {
        const g = retrievalConfig.gradeNear
        const ok = (x: unknown, d: number) => (isEval && typeof x === 'number' && x >= 0 && x <= 1 ? x : d)
        const r = await findNear(env, quote ?? quoteTr!.quote, ok(body?.gradeNear?.min, g.min), ok(body?.gradeNear?.margin, g.margin))
        found = r.found
        near = { score: r.score, second: r.second }
      }
      const evalNote = isEval ? { eval: { grade: { how: found?.how ?? null, near } } } : {}
      // Not in HadeethEnc in these words: our line for this path (0048-add9 أ), no ruling, no hint of weakness.
      if (!found) return json({ ...referral(lang, 'C'), message: (messages.gradeNotFound as Record<string, string>)[lang] ?? messages.gradeNotFound.en, ...evalNote } as AskResponse)
      const answer = await gradeAnswer(env, found, lang)
      await env.DB.prepare('INSERT OR REPLACE INTO cache (key, lang, level, answer) VALUES (?, ?, ?, ?)').bind(gradeKey, lang, 'a', JSON.stringify(answer)).run()
      return json({ ...answer, ...evalNote } as AskResponse)
    }
  }

  // 3. Level gate (no model). C and D never reach the cache or the model.
  // Arabic and English phrases always, and the reader's language's own (decision 29 of 1.3, A8).
  const g = gate(q, gateConfig.rules as GateRule[], fixes.has('level'), lang, gateConfig.neutral as GateNeutral)
  if (g) {
    // Fix «evidence» (reply 0071 §4.4): a personal case keeps its referral, with the text its general ruling rests on.
    // Fix «fatwa-ref» (reply 0072 item 13): and with a published fatwa on a general question of the same matter.
    if (g.level === 'D' && (fixes.has('evidence') || fixes.has('fatwa-ref'))) {
      let res = referral(lang, 'D')
      if (fixes.has('evidence')) res = await withEvidence(env, deps, refuse, q, lang, ml, { hadith: withHadith, phrase: fixes.has('phrase') }, res)
      if (!fixes.has('fatwa-ref')) return json(res)
      const f = await withFatwa(env, deps, refuse, q, lang, res)
      return json(isEval ? ({ ...f.res, eval: { verdict: 'referral', reason: 'gate', fatwa: f.note } } as unknown as AskResponse) : f.res)
    }
    // Level C (add-on 0072-add158 §1.3, fix «all-evidence»): the published fatwa and the texts, not an empty referral.
    if (g.level === 'C' && fixes.has('all-evidence')) {
      const c = await gateCReply(env, deps, refuse, { q, searchQ, prevQ: follow?.q, lang, ml, v2, fixes, retrieval: { hadith: withHadith, phrase: fixes.has('phrase'), hadithLex: fixes.has('hadith-lex') } })
      return json(isEval ? ({ ...c.res, eval: { verdict: 'referral', ...c.note } } as unknown as AskResponse) : c.res)
    }
    return json(referral(lang, g.level))
  }

  // The evaluation runner may compare modes, only while the admin routes are open and with the token.
  const explainMode =
    isEval && EXPLAIN_MODES.includes(body?.explain_mode as ExplainMode) ? (body!.explain_mode as ExplainMode) : explainModeOf(env)
  // ...and compare model settings (command 15). Such runs neither read nor write the cache.
  const settings = isEval && body?.llm ? evalSettings(body.llm) : null
  const evalMax = isEval && Number.isInteger(body?.llm?.max_tokens) ? Math.min(Math.max(Number(body!.llm!.max_tokens), 50), llmConfig.maxTokens) : null

  // Rule 11: a disputed topic (config/disputed-topics.json, add-on 0072-add157 §4.1) → the texts with references, nothing
  // generated. With the fix «all-evidence», the topic's own fatwas and texts; without it, what retrieval finds, as before.
  const topic = topicOf(q, follow?.q)
  if (topic) {
    if (fixes.has('all-evidence')) {
      const d = await disputedReply(env, lang, topic.evidence, topic.fatwas, ml, v2, topic)
      if (d) return json(d)
    }
    const r = await deps.retrieve(env, searchQ, lang, 'new', { hadith: withHadith, phrase: fixes.has('phrase') })
    return json(await disputedReferral(env, lang, r.ranked.slice(0, 5).map((x) => x.id), ml))
  }

  // 4. Cache (A/B only), then approved FAQ.
  // The model mode is part of the key, so answers made in mock mode are never served once live mode is on; and
  // CACHE_VERSION, so answers made before a change in retrieval, the lexicon, the prompt or the model are not.
  // The fixes too (reply 0071 §2), only when some are on, so the keys made without them stay as they were.
  const fk = fixesKey(fixes)
  // A follow-up's key holds the earlier question and its texts (fix «followup»); any other key is as it was.
  const pk = follow ? `|p:${await sha256Hex(`${tokenize(follow.q).join(' ')}|${follow.ids.join(',')}`)}` : ''
  const cacheKey = await sha256Hex(`${nq}|${lang}|${simple ? 1 : 0}|${explainMode}|${llmMode(env)}|v${withHadith ? CACHE_VERSION_HADITH : CACHE_VERSION}${fk ? `|f:${fk}` : ''}${pk}`)
  const cached = settings ? null : await env.DB.prepare('SELECT answer FROM cache WHERE key = ?').bind(cacheKey).first<{ answer: string }>()
  if (cached) {
    const c = await card(env, JSON.parse(cached.answer) as Plan, lang, true, undefined, ml)
    if (c) {
      await env.DB.prepare('UPDATE cache SET hits = hits + 1 WHERE key = ?').bind(cacheKey).run()
      return json(c)
    }
    await env.DB.prepare('DELETE FROM cache WHERE key = ?').bind(cacheKey).run()
  }
  const faq = await env.DB.prepare(
    'SELECT answer, approved_by, approved_at FROM faq WHERE question_key = ? AND lang = ? AND approved_by IS NOT NULL AND approved_at IS NOT NULL',
  )
    .bind(await sha256Hex(nq), lang)
    .first<{ answer: string; approved_by: string; approved_at: string }>()
  if (faq) {
    // approved_by must exist (rule 9) but is never sent: no names in the app (rule 14).
    const c = await card(env, JSON.parse(faq.answer) as Plan, lang, false, { at: faq.approved_at }, ml)
    if (c) return json(c)
  }

  // 5a. Fix «understand» (reply 0071 §2.3): the search words, from a small model call of its own, before retrieval;
  // the new-call limits come first, and are not counted twice for this answer.
  // Its words add lists of their own to the search's (src/retrieve.ts), so the search runs first and at once, never
  // waiting for the model's turn (add-on 0071-add4 §2); the answer is the same as with them searched together.
  // Reply 0071 §2.6: another threshold tried by the evaluation runner, for its own requests only.
  const tryMin = isEval && typeof body?.minScore === 'number' ? { minScore: body.minScore } : {}
  const searchOpts = { hadith: withHadith, phrase: fixes.has('phrase'), hadithLex: fixes.has('hadith-lex'), ...tryMin }
  let understood: (Understood & { error?: string }) | undefined
  let base: SearchBase | undefined
  if (fixes.has('understand')) {
    base = deps.searchBase ? await deps.searchBase(env, searchQ, lang, searchOpts) : undefined
    const refusedU = await refuse()
    if (refusedU) return error(lang, refusedU)
    understood = await understand(env, deps, q, lang, settings, follow?.q)
    // A question in another language names a disputed topic through the Arabic words «understand» gives for it.
    if (fixes.has('all-evidence') && !/[\u0600-\u06FF]/.test(q) && understood.terms.length) {
      const ut = topicOf(understood.terms.join(' '))
      const d = ut ? await disputedReply(env, lang, ut.evidence, ut.fatwas, ml, v2, ut) : null
      if (d) return json(isEval ? ({ ...d, eval: { understood, verdict: 'referral', reason: 'topic' } } as unknown as AskResponse) : d)
    }
  }

  // 5. Retrieval; below the threshold → apology without calling the model.
  const r = await deps.retrieve(env, searchQ, lang, 'new', { ...searchOpts, ...(understood ? { understood } : {}), ...(base ? { base } : {}) })
  // Fix «hadith-answer» (reply 0071 §2.1, measured on v11: the block kept the very hadith and the answer abstained): with
  // the hadiths on, a question whose passages fall under the threshold goes on to the block when it has candidates.
  const hadithAlone = fixes.has('hadith-answer') && withHadith && (r.hadiths?.length ?? 0) > 0
  // A follow-up keeps the texts its earlier card showed among those offered (fix «followup»): «وما الدليل؟» is answered
  // from them even when the search on the two questions finds nothing above the threshold.
  const prevIds = follow?.ids ?? []
  if ((r.abstain || r.passages.length === 0) && !hadithAlone && !prevIds.length) {
    if (fixes.has('clarify')) {
      const cl = await withClarify(env, deps, refuse, searchQ, q, lang, ml, r, 'threshold')
      return json(isEval ? ({ ...cl.res, eval: { verdict: 'abstain', reason: 'threshold', clarify: cl.note, ...(understood ? { understood } : {}) } } as unknown as AskResponse) : cl.res)
    }
    return json(isEval && understood ? ({ ...abstain(lang), eval: { understood } } as unknown as AskResponse) : abstain(lang))
  }
  const found = r.abstain ? [] : r.passages.map((p) => p.id)
  const considered = [...found, ...prevIds.filter((i) => !i.startsWith('hadith:') && !found.includes(i))]

  // 8. A new model call (reply 0037 §5): the global monthly budget in dollars, then 6 a minute and 60 a day per device
  // (limits.ts). Only the generated answer stops; the cache, the FAQ, referrals and apologies above keep working.
  // «اسأل» is not part of the any-language layer's lifetime $35 (add-on 0072-add211 §2; anylang/spend.ts): its calls are
  // never counted in that total nor refused by it, only by this $50 monthly budget.
  const refused = understood ? null : await refuse()
  if (refused) return error(lang, refused)

  // 6. One model call.
  const rows = await loadRows(env, considered)
  const sent = considered.filter((i) => rows.has(i))
  const passages: PromptPassage[] = sent.map((i) => {
    const row = rows.get(i)!
    const e = extraOf(row)
    return {
      id: row.id,
      kind: row.kind,
      ref: row.ref,
      text: row.text,
      textEn: row.text_en,
      ...(e.muyassar ? { muyassar: e.muyassar } : {}),
      ...(e.saadi ? { saadi: stripTags(e.saadi) } : {}),
    }
  })
  // The hadiths' block (0048-add8): its own small call, made beside this one and blind to it, on the hadiths retrieval
  // offered; this call and its instructions are as they were.
  const offered = [...(r.hadiths ?? []).map((h) => h.id), ...prevIds.filter((i) => i.startsWith('hadith:') && !incompleteHadith(i) && !(r.hadiths ?? []).some((h) => h.id === i))]
  const hrows = offered.length ? await loadRows(env, offered) : new Map<string, Row>()
  const candidates = offered.filter((i) => hrows.get(i)?.kind === 'hadith')
  const blockCall = candidates.length
    ? deps.callLlm(
        env,
        blockMessages(
          q,
          candidates.map((i) => ({ id: i, text: hrows.get(i)!.text, textEn: hrows.get(i)!.text_en, grade: extraOf(hrows.get(i)!).grade })),
          follow?.q,
          fixes.has('same-matter'),
        ),
        candidates,
        lang,
        llmConfig.maxTokensBlock,
        settings ?? defaultSettings(),
      )
    : null
  // No passage to send (fix «hadith-answer» past the threshold): no answer call, the block alone decides.
  const result: LlmResult = sent.length
    ? await deps.callLlm(
        env,
        [
          { role: 'system', content: systemPrompt(lang, simple, explainMode, fixes.has('level'), fixes.has('same-matter'), !!follow) },
          { role: 'user', content: userPrompt(q, passages, follow?.q) },
        ],
        sent,
        lang,
        evalMax ?? (explainMode === 'on_demand' ? llmConfig.maxTokensSelectOnly : llmConfig.maxTokens),
        settings ?? defaultSettings(),
      )
    : { raw: { level: 'A', answerable: false, disputed: false, answer_lang: lang, used_passages: [] }, usage: { in: 0, out: 0 }, mode: llmMode(env) }
  const blockRes = blockCall ? await blockCall : null
  const kept = blockRes ? blockIds(blockRes.raw, candidates).slice(0, BLOCK_MAX) : []
  // The evaluation runner reads the call's tokens and finish reason (admin routes open, with the token, only).
  const out = (data: AskResponse, verdict: object = {}) =>
    json(isEval ? ({ ...data, eval: { ...evalInfo(result, sent), block: { offered: candidates, kept, ...(blockRes ? { finish: blockRes.finish ?? null, error: blockRes.error ?? null } : {}) }, ...(understood ? { understood } : {}), ...verdict } } as unknown as AskResponse) : data)
  if (result.raw === null) {
    console.log(JSON.stringify({ evt: 'llm_failed', code: result.error ?? 'unknown' }))
    return out(abstain(lang))
  }

  // 7. Verify, build the card from D1, cache A/B.
  const sacred = Object.fromEntries(sent.filter((i) => ['ayah', 'hadith'].includes(rows.get(i)!.kind)).map((i) => [i, rows.get(i)!.text]))
  const v = verify(result.raw, sent, sacred, explainMode, lang)
  if (v.kind === 'abstain') {
    // Fix «hadith-answer»: the passages do not answer, and the block kept hadiths whose own words do; they answer alone,
    // shown from D1 with their grade and takhrij, nothing written. Without kept hadiths, the apology as before.
    if (fixes.has('hadith-answer') && kept.length) {
      const lv = (result.raw as { level?: unknown } | null)?.level
      const al = (result.raw as { answer_lang?: unknown } | null)?.answer_lang
      const plan: Plan = {
        v: 1,
        level: lv === 'A' || lv === 'B' ? lv : 'B',
        ids: kept,
        hashes: Object.fromEntries(await Promise.all(kept.map(async (i) => [i, await sha256Hex(hrows.get(i)!.text)] as const))),
        explanation: [],
        considered: [...considered, ...candidates],
        answerLang: typeof al === 'string' && al ? al : lang,
        mode: explainMode,
      }
      const c = await card(env, plan, lang, false, undefined, ml)
      if (c) {
        if (!settings) await env.DB.prepare('INSERT OR REPLACE INTO cache (key, lang, level, answer) VALUES (?, ?, ?, ?)').bind(cacheKey, lang, plan.level.toLowerCase(), JSON.stringify(plan)).run()
        return out(c, { verdict: 'answer', reason: 'hadith_block' })
      }
    }
    if (fixes.has('clarify')) {
      const cl = await withClarify(env, deps, refuse, searchQ, q, lang, ml, r, 'answerable')
      return out(cl.res, { verdict: 'abstain', reason: v.reason, clarify: cl.note })
    }
    return out(abstain(lang), { verdict: 'abstain', reason: v.reason })
  }
  if (v.kind === 'referral') {
    if (!v.disputed && v.level === 'D' && (fixes.has('evidence') || fixes.has('fatwa-ref'))) {
      let res = referral(lang, 'D')
      if (fixes.has('evidence')) {
        // The model's own choice among the passages sent, for the general ruling; none, and the referral is as before.
        const used = (result.raw as { used_passages?: unknown } | null)?.used_passages
        const chosen = Array.isArray(used) ? used.map(String).filter((i) => sent.includes(i) && ['ayah', 'hadith'].includes(rows.get(i)!.kind)) : []
        res = await withEvidence(env, deps, refuse, q, lang, ml, null, res, chosen.slice(0, 3))
      }
      if (!fixes.has('fatwa-ref')) return out(res, { verdict: 'referral' })
      const f = await withFatwa(env, deps, refuse, q, lang, res)
      return out(f.res, { verdict: 'referral', fatwa: f.note })
    }
    // Fix «all-evidence»: a matter of scholarly difference (the model's «disputed», or its level C, which is that: «a
    // matter of scholarly difference or ijtihad») shows its texts — the passages the model chose and the hadiths the
    // block kept, all of them — under the fixed sentence; nothing generated (add-on 0072-add157 §4.1: «الجواب بكل
    // الأدلة المعتبرة في المسألة بمراجعها، والخلاف صريحًا»). A disputed one with none chosen shows those sent, as before;
    // With the fix «fatwa-ref», the published fatwas of our index on the matter beside them (add-on 0072-add158 §1.3,
    // withFatwasC), so a level C is not an empty referral when we hold a fatwa on it. With no text and no fatwa, a level
    // C stays referred as before, and a personal case (D) always does.
    if ((v.disputed || v.level === 'C') && fixes.has('all-evidence')) {
      const used = (result.raw as { used_passages?: unknown } | null)?.used_passages
      const chosen = Array.isArray(used) ? [...new Set(used.map(String).filter((i) => sent.includes(i)))] : []
      const first = chosen.length ? chosen : v.disputed ? sent : []
      const ids = [...first.slice(0, 5), ...kept.filter((i) => !first.includes(i))]
      const f = fixes.has('fatwa-ref') ? await withFatwasC(env, deps, refuse, searchQ, lang) : null
      const d = ids.length || f?.fatwas.length ? await disputedReply(env, lang, ids, [], ml, v2, undefined, f?.fatwas ?? []) : null
      if (d) return out(d, { verdict: 'referral', reason: v.disputed ? 'disputed' : 'level-c', ...(f ? { fatwas: f.note } : {}) })
      if (f) return out(referral(lang, v.level), { verdict: 'referral', reason: 'level-c-none', fatwas: f.note })
    }
    return out(v.disputed ? await disputedReferral(env, lang, sent, ml) : referral(lang, v.level), { verdict: 'referral' })
  }

  const block = kept.filter((i) => !v.ids.includes(i))
  const hashes = Object.fromEntries(
    await Promise.all([...v.ids.map(async (i) => [i, await sha256Hex(rows.get(i)!.text)] as const), ...block.map(async (i) => [i, await sha256Hex(hrows.get(i)!.text)] as const)]),
  )
  const unguarded: Plan = {
    v: 1,
    level: v.level,
    ids: v.ids,
    hashes,
    ...(v.direct ? { direct: v.direct } : {}),
    explanation: v.explanation,
    considered,
    ...(block.length ? { block } : {}),
    answerLang: v.answerLang,
    mode: explainMode,
  }
  // The fatwa guard before the cache too, so what is kept holds no fatwa number that is not ours (card guards again).
  const plan = await guardPlan(env, unguarded)
  const c = await card(env, plan, lang, false, undefined, ml, true)
  if (!c) {
    if (fixes.has('clarify')) {
      const cl = await withClarify(env, deps, refuse, searchQ, q, lang, ml, r, 'card')
      return out(cl.res, { verdict: 'abstain', reason: 'card_failed', clarify: cl.note })
    }
    return out(abstain(lang), { verdict: 'abstain', reason: 'card_failed' })
  }
  if (settings) return out(c, { verdict: 'answer' })
  // Mock-mode rows are marked "<lang>~mock" (as in explain_cache) so they can be cleared when the model goes live.
  await env.DB.prepare('INSERT OR REPLACE INTO cache (key, lang, level, answer) VALUES (?, ?, ?, ?)')
    .bind(cacheKey, llmMode(env) === 'mock' ? `${lang}~mock` : lang, v.level.toLowerCase(), JSON.stringify(plan))
    .run()
  return out(c, { verdict: 'answer' })
}

/** Fix «understand»: the search words for a question (src/understand.ts); none when the call fails. */
async function understand(env: Env, deps: AskDeps, q: string, lang: Lang, settings?: LlmSettings | null, prev?: string | null): Promise<Understood & { error?: string }> {
  const r = await deps.callLlm(env, understandMessages(q, prev), [], lang, llmConfig.maxTokensUnderstand, settings ?? defaultSettings())
  // A failed call (no reply: Workers AI's limit 3021, a timeout) is noted for the evaluation runner, which asks again.
  return r.raw === null && r.error ? { ...understoodOf(r.raw), error: r.error } : understoodOf(r.raw)
}

const EVAL_MODELS: Record<string, string> = { flash: llmConfig.model, pro: llmConfig.altModel }
function evalSettings(o: { model?: unknown; reasoning_effort?: unknown; thinking?: unknown }): LlmSettings {
  const d = defaultSettings()
  return {
    model: EVAL_MODELS[String(o.model)] ?? d.model,
    reasoningEffort: ['none', 'low', 'high', 'max'].includes(String(o.reasoning_effort)) ? String(o.reasoning_effort) : d.reasoningEffort,
    thinking: typeof o.thinking === 'boolean' ? o.thinking : d.thinking,
  }
}
/** What the evaluation runner reads about the call: tokens, finish reason, and passage ids the model returned that
 *  were not among those sent (rule 6 drops them; counted to measure how often the model invents ids). */
function evalInfo(r: LlmResult, sent: string[]) {
  const raw = r.raw as { used_passages?: unknown } | null
  const used = Array.isArray(raw?.used_passages) ? raw.used_passages.map(String) : []
  return { model: r.model ?? null, usage: r.usage, finish: r.finish ?? null, error: r.error ?? null, idsNotSent: used.filter((i) => !sent.includes(i)).length }
}
