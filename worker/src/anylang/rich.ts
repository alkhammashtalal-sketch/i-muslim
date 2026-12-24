// The explanations that hold an ayah's or a hadith's words, in a world language on request (decision 143 of 1.3: «ما لا مسار
// له عند الطلب: شرح الأسماء، وبقية الدروس، والأذكار غير النبوية»; add-on 0072-add178 §3.4, §3.5, §3.7; add-on 0072-add179 §1):
//   POST /api/anylang/names    { id: "<n>.<tier>.<i>[.basis]", lang, support? }   a name's explanation, item by item
//   POST /api/anylang/lessons  { id: "binbaz:…" | "binothaimeen:…" | "view:…", lang, support? }   a scholar's words in a lesson
//   POST /api/anylang/adhkar   { id: "mq:<situation>-<index>:note", lang, support? }   the scholars' note under a dhikr
// The Arabic is ours, read here by its id (config/anylang-rich.json, data/names-quoted.json); the app never sends a text.
// The ayah's and the hadith's own words are never machine translated (CLAUDE.md §1, §4): each run of them in the text
// (scripts/anylang/rich-build.mjs: the reviewed explanation's run finder, scripts/names/sharh-runs.mjs, rule A) is a {Qn}
// slot the model never sees, and comes back as the reviewed explanation shows it:
//   - a whole ayah, where the reader's language has a human translation of the meanings (QuranEnc, source ط or أ): that
//     translation, verbatim, inside the sentence, its translator named;
//   - anything else stays Arabic between « », with the support language's human text beside it, labelled with its language
//     and translator: the span the independent review passed (en, id, tr), else the whole ayah's meaning or the whole hadith
//     in HadeethEnc in the support language, else HadeethEnc's or Sahih International's English (decision 135 (ب));
//   - a run with none of these: the text is not shown in that language (decision 145: no Arabic with no meaning beside it).
// Method 2 as for the other explanations (content.ts, method2.ts): the runtime model translates with the language's
// glossary, the checks, then another model reviews (its own English of the Arabic the reference, and its back-translation
// of ours in a fresh call). Stored once for everyone (anylang_text, kinds name, lesson, dhikr, by its key) with the slots
// in it, so one translation serves every support language; the quotes are put in at each read, by primary key.
// Answers 200 { kind, id, lang, support, status, tr?, quotes?, mark?, label? }; status stored | made | pending | capped |
// failed | unavailable. `tr` never comes without `mark: "machine"` and `label: "ترجمة آلية"`, nor a kept Arabic quote
// without its `beside`. 400 for an id or a language that is not one of these.
import cfg from '../config/anylang.json'
import rich from '../config/anylang-rich.json'
import quotedData from '../../../data/names-quoted.json'
import served from '../../../data/served-langs.json'
import type { Env } from '../index'
import { meaningLang } from '../meaning'
import { meaningExcluded } from '../../../shared/meaning-exclusions'
import { isPaidWorldLang, supportOf, worldLang } from '../../../shared/world-langs'
import { worldEnglish } from '../../../shared/world-names'
import { carriesAyah } from './content'
import { glossaryFor, translateReviewed } from './method2'
import { refEnglish } from './ref'
import { dropPending, failedOut, holdPending, isLongText, noteFailed, refusal, takePending } from './spend'
import { fnv, placeholders } from './text'
import { modelNow } from '../model-swap'

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } })

export type RichKind = 'name' | 'lesson' | 'dhikr'
export const RICH_PATHS: Record<string, RichKind> = { '/api/anylang/names': 'name', '/api/anylang/lessons': 'lesson', '/api/anylang/adhkar': 'dhikr' }
const ID: Record<RichKind, RegExp> = {
  name: /^\d{1,2}\.(meaning|easy|deep)\.\d{1,2}(\.basis)?$/,
  lesson: /^(binbaz:\d{1,6}:\d{1,6}-\d{1,6}|binothaimeen:[0-9a-f-]{36}:\d{1,6}-\d{1,6}|view:[0-9a-f]{8}:\d{1,2}:(ruling|quote))$/,
  dhikr: /^mq:[a-z0-9-]{1,40}-\d{1,3}:note$/,
}
/** The label every machine translation carries (CLAUDE.md §4, §12). */
export const MARK = { mark: 'machine', label: 'ترجمة آلية' } as const
/** The longest hadith of HadeethEnc shown whole beside a kept run (a longer one is a whole page beside a few words). */
export const WHOLE_HADITH_MAX = 700

export type Span = { text: string; source: string; translator: string }
/** `spans`: the human span the independent review passed for this run in a language (`l`: en, id, tr). */
export type Run = { t: string; k: 'ayah' | 'hadith'; src: string | null; whole: boolean; also?: string[]; spans?: (Span & { l: string })[] }
/** A quote as the app shows it: a human translation in the reader's language inside the sentence, or the Arabic kept with
 *  the support language's human text beside it (`whole`: the whole ayah or hadith, not a span of it). */
export type RichQuote =
  | { kind: 'human'; text: string; source: string; translator: string; lang: string }
  | { kind: 'arabic'; text: string; source: string; beside: { text: string; source: string; translator: string; lang: string; whole: boolean } }

/** FNV-1a (text.ts; kept importable from here). */
export { fnv }

type QuotedItem = { kind: string; text?: string; quotes?: { text: string }[] }
const QUOTED = (quotedData as unknown as { entries: Record<string, Record<string, QuotedItem[] | string>> }).entries
const NAMES = rich.name as unknown as Record<string, { h: string; runs: Run[] }>
const TEXTS = { lesson: rich.lesson, dhikr: rich.dhikr } as unknown as Record<'lesson' | 'dhikr', Record<string, { ar: string; runs: Run[] }>>

/** A name's unit's Arabic as the card has it now (data/names-quoted.json), or null. */
export function nameArabic(id: string): string | null {
  const m = /^(\d{1,2})\.(meaning|easy|deep)\.(\d{1,2})(\.basis)?$/.exec(id)
  if (!m) return null
  const list = QUOTED[m[1]]?.[m[2]]
  const it = Array.isArray(list) ? list[Number(m[3])] : undefined
  if (!it) return null
  if (it.kind === 'quote') return m[4] ? null : it.quotes?.[0]?.text ?? null
  if (it.kind === 'simple') return m[4] ? it.quotes?.[0]?.text ?? null : it.text ?? null
  return null
}

/** The Arabic and its runs, or null: not one of ours, or a card changed since the runs were found (rebuild the file). */
export function richSource(kind: RichKind, id: string): { ar: string; runs: Run[] } | null {
  if (kind === 'name') {
    const e = NAMES[id]
    const ar = nameArabic(id)
    return e && ar && fnv(ar) === e.h ? { ar, runs: e.runs } : null
  }
  return TEXTS[kind][id] ?? null
}

/** The text with each run a {Qn} slot, in order; null when a run is not where the file says. */
export function maskRuns(ar: string, runs: readonly Run[]): string | null {
  let out = ''
  let at = 0
  for (let k = 0; k < runs.length; k++) {
    const i = ar.indexOf(runs[k].t, at)
    if (i < 0) return null
    out += `${ar.slice(at, i)}{Q${k + 1}}`
    at = i + runs[k].t.length
  }
  return out + ar.slice(at)
}
export const fillRich = (text: string, quotes: readonly RichQuote[]) => text.replace(/\{Q(\d+)\}/g, (m, n) => (quotes[Number(n) - 1] ? `«${quotes[Number(n) - 1].text}»` : m))

/** The human texts the quotes are made of, read by primary key (the injected reader keeps the rule testable). */
export type Human = { text: string; translator: string }
export type Reader = { ayah: (lang: string, id: string) => Promise<Human | null>; hadith: (lang: string, id: string) => Promise<Human | null> }
const ayahId = (id: string) => /^quran:(\d{1,3}):(\d{1,3})$/.exec(id)
export function d1Reader(env: Env): Reader {
  return {
    async ayah(lang, id) {
      const m = ayahId(id)
      if (!m) return null
      if (lang === 'en') {
        const r = await env.DB.prepare('SELECT text_en FROM passages WHERE id = ?').bind(id).first<{ text_en: string | null }>()
        return r?.text_en?.trim() ? { text: r.text_en.trim(), translator: 'Sahih International' } : null
      }
      const ml = meaningLang(lang)
      if (!ml) return null
      // a meaning that belongs to another ayah is not quoted (shared/meaning-exclusions.json, decisions-1.3 #202 (ب))
      if (meaningExcluded(ml, Number(m[1]), Number(m[2]))) return null
      const r = await env.DB.prepare('SELECT text, translator FROM ayah_translations WHERE lang = ? AND sura = ? AND aya = ?').bind(ml, Number(m[1]), Number(m[2])).first<{ text: string; translator: string }>()
      // the footnote marks «[509]» out, as the reviewed explanation quotes it (scripts/names/sharh-check.mjs humanOf)
      return r?.text ? { text: r.text.replace(/\[\d+\]/g, '').replace(/\s+/g, ' ').trim(), translator: r.translator } : null
    },
    async hadith(lang, id) {
      const r = await env.DB.prepare('SELECT text FROM hadiths WHERE id = ? AND lang = ?').bind(id, lang).first<{ text: string }>()
      return r?.text?.trim() ? { text: r.text.trim(), translator: 'HadeethEnc' } : null
    },
  }
}

/** One run as the reader of `lang` with the support language `support` is shown it, or null (nothing to stand beside it). */
export async function quoteOf(run: Run, lang: string, support: string, read: Reader): Promise<RichQuote | null> {
  if (!run.src) return null
  const src = run.src
  const span = (l: string) => {
    const s = run.spans?.find((x) => x.l === l)
    return s ? { text: s.text, source: s.source, translator: s.translator, lang: l, whole: false } : null
  }
  if (run.k === 'ayah') {
    if (run.whole) {
      const own = await read.ayah(lang, src)
      if (own) return { kind: 'human', text: own.text, source: src, translator: own.translator, lang }
    }
    const whole = async (l: string) => {
      const h = await read.ayah(l, src)
      return h ? { text: h.text, source: src, translator: h.translator, lang: l, whole: true } : null
    }
    const beside = span(support) ?? (await whole(support)) ?? span('en') ?? (await whole('en'))
    return beside ? { kind: 'arabic', text: run.t, source: src, beside } : null
  }
  const id = src.replace(/^hadith:/, '')
  const whole = async (l: string) => {
    const h = await read.hadith(l, id)
    return h && h.text.length <= WHOLE_HADITH_MAX ? { text: h.text, source: src, translator: h.translator, lang: l, whole: true } : null
  }
  const beside = span(support) ?? (await whole(support)) ?? span('en') ?? (await whole('en'))
  return beside ? { kind: 'arabic', text: run.t, source: src, beside } : null
}

export async function quotesOf(runs: readonly Run[], lang: string, support: string, read: Reader): Promise<RichQuote[] | null> {
  const out: RichQuote[] = []
  for (const r of runs) {
    const q = await quoteOf(r, lang, support, read)
    if (!q) return null
    out.push(q)
  }
  return out
}

const AR_WORD = /[ء-ي]+/g
const arWords = (s: string) => s.normalize('NFD').replace(/[ً-ٰٟـ]/g, '').match(AR_WORD) ?? []
/** In a language written in Arabic letters: three words in a row of the Arabic carried over untranslated (the reviewed
 *  explanation's check 2, sharh-check.mjs), the slots aside. */
export function carriesArabic(masked: string, out: string): boolean {
  const src = ` ${arWords(masked.replace(/\{Q\d+\}/g, ' | ')).join(' ')} `
  const w = arWords(out.replace(/\{Q\d+\}/g, ' '))
  for (let i = 0; i + 3 <= w.length; i++) if (src.includes(` ${w.slice(i, i + 3).join(' ')} `)) return true
  return false
}

const SUPPORT = new Set((served.langs as { code: string }[]).map((l) => l.code).filter((c) => c !== 'ar'))

export async function handleRich(request: Request, env: Env, url: URL, read: Reader = d1Reader(env)): Promise<Response | null> {
  const kind = RICH_PATHS[url.pathname]
  if (!kind || request.method !== 'POST') return null
  const body = (await request.json().catch(() => null)) as { id?: unknown; lang?: unknown; support?: unknown } | null
  const id = typeof body?.id === 'string' ? body.id : ''
  const lang = typeof body?.lang === 'string' ? body.lang : ''
  if (!ID[kind].test(id) || !isPaidWorldLang(lang)) return json({ error: 'bad_input' }, 400)
  const support = typeof body?.support === 'string' && SUPPORT.has(body.support) ? body.support : supportOf(lang)
  const head = { kind, id, lang, support }
  const src = richSource(kind, id)
  if (!src || src.ar.length > cfg.contentMaxChars) return json({ ...head, status: 'unavailable' })
  const masked = maskRuns(src.ar, src.runs)
  if (!masked || /[﴿﴾]/.test(masked)) return json({ ...head, status: 'unavailable' })
  const want = placeholders(masked).join('|')

  let hit: { text: string } | null = null
  try {
    hit = await env.DB.prepare('SELECT text FROM anylang_text WHERE kind = ? AND id = ? AND lang = ?').bind(kind, id, lang).first<{ text: string }>()
  } catch {
    return json({ ...head, status: 'capped' })
  }
  // the quotes first: a text whose ayah or hadith would stand with no meaning beside it is not shown, nor paid for
  let quotes: RichQuote[] | null
  try {
    quotes = await quotesOf(src.runs, lang, support, read)
  } catch {
    return json({ ...head, status: 'capped' })
  }
  if (!quotes) return json({ ...head, status: 'unavailable' })
  // a stored text whose slots are not this text's (its runs changed since) is made again
  if (hit && placeholders(hit.text).join('|') === want) return json({ ...head, status: 'stored', tr: fillRich(hit.text, quotes), quotes, ...MARK })

  const key = `rich:${kind}:${id}:${lang}`
  // failed twice already (or its count unreadable): held for good, never paid for again (decision 220 (ج))
  const gone = await failedOut(env, key)
  if (gone) return json({ ...head, status: gone === 'failed_twice' ? 'unavailable' : 'capped', why: gone })
  if (!(await takePending(env, key))) return json({ ...head, status: 'pending' })
  let held = false
  const failed = async () => {
    held = true
    await noteFailed(env, key)
    await holdPending(env, key)
    return json({ ...head, status: 'failed' })
  }
  try {
    // a name's full explanation is a long text: it waits for the warm-up's phases 1 and 2 (anylang.json onDemandLong)
    const refused = await refusal(env, request, 'anytext', isLongText(kind, id))
    if (refused) return json({ ...head, status: 'capped', why: refused })
    const w = worldLang(lang)!
    const target = { code: w.code, english: worldEnglish(w.code), script: w.script }
    // the reviewer's own English of the Arabic (its slots kept): the reference the back-translation must agree with,
    // kept for every language (ref.ts: read first, made and kept once; the warm-up's own references read here too)
    const refEn = await refEnglish(env, kind, id, masked)
    if (!refEn || placeholders(refEn).join('|') !== want) return failed()
    const glossary = await glossaryFor(env, target)
    const r = await translateReviewed(env, target, 'content', [masked], [refEn], glossary)
    const out = r.out[0]
    const back = r.back[0] ?? ''
    if (!out || placeholders(out).join('|') !== want) return failed()
    if (w.script === 'Arab' && carriesArabic(masked, out)) return failed()
    // no ayah's meaning written into the sentence around its slot (as «اشرح لي بلغتي» checks, explain.ts)
    for (const run of src.runs) if (run.k === 'ayah' && run.src && carriesAyah(back, (await read.ayah('en', run.src))?.text ?? null)) return failed()
    await env.DB.prepare('INSERT OR REPLACE INTO anylang_text (kind, id, lang, text, back, score, model, reviewer, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(kind, id, lang, out, back, r.score[0], modelNow(env, cfg.translateModel), modelNow(env, cfg.reviewModel), new Date().toISOString())
      .run()
    return json({ ...head, status: 'made', tr: fillRich(out, quotes), quotes, ...MARK })
  } finally {
    if (!held) await dropPending(env, key)
  }
}
