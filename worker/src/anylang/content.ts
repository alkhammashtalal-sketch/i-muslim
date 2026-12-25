// POST /api/anylang/text {kind, id, lang}: an explanation in a world language, translated by method 2 on its first
// request and kept for everyone (add-on 0072-add179 §1 «المحتوى»; anylang_text, by its key). The Arabic is ours, read
// here by its id; the app never sends a text to translate. Never the ayah's or the hadith's own text (CLAUDE.md §1, §4):
//   muyassar  quran:<s>:<a>          al-Tafsir al-Muyassar of the ayah (D1 passages.extra), never the ayah itself
//   passage   aqeedah:<book>:<nnn>   a passage of the creed books (D1 passages.text)
//   salaf     <n>                    «من أقوال السلف», the scholar's saying (data/salaf-daily.json)
// An ayah ({…}, ﴿…﴾) or a quotation ("…", «…», “…”; for the scholars' words, the ayat alone) inside the text is not
// translated: it becomes a {Qn} slot, kept by the checks, and goes back in Arabic, between «», after the translation;
// a text whose marks do not pair is not translated at all. The review (method2.ts): the reviewer translates the Arabic
// into English itself, in a fresh call, and back-translates ours in another; the two must agree (chrF ≥ itemPass). For
// al-Muyassar the back-translation must not carry six words in a row of the ayah's Sahih International meaning (a
// translated ayah inside the commentary), as «اشرح لي بلغتي» checks (explain.ts).
// Answers 200 { kind, id, lang, status, text?, mark? }: status stored | made | pending | capped | failed | unavailable;
// the app shows the Arabic always, and the translation, marked «ترجمة آلية», when there is one.
import cfg from '../config/anylang.json'
import salaf from '../../../data/salaf-daily.json'
import type { Env } from '../index'
import { isPaidWorldLang, worldLang } from '../../../shared/world-langs'
import { worldEnglish } from '../../../shared/world-names'
import { splitPassage } from '../../../web/src/trust/sacred'
import { glossaryFor, translateReviewed } from './method2'
import { refEnglish } from './ref'
import { dropPending, failedOut, holdPending, isLongText, noteFailed, refusal, takePending } from './spend'
import { modelNow } from '../model-swap'

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } })

export type Kind = 'muyassar' | 'passage' | 'salaf'
const ID: Record<Kind, RegExp> = { muyassar: /^quran:\d{1,3}:\d{1,3}$/, passage: /^aqeedah:[a-z]{1,20}:\d{3}$/, salaf: /^\d{1,3}$/ }
export const isKind = (k: unknown): k is Kind => typeof k === 'string' && k in ID

type Source = { ar: string; ayahEn: string | null }
async function loadArabic(env: Env, kind: Kind, id: string): Promise<Source | null> {
  if (kind === 'salaf') {
    const c = (salaf.cards as { n: number; text: string }[]).find((x) => String(x.n) === id)
    return c ? { ar: c.text, ayahEn: null } : null
  }
  const row = await env.DB.prepare('SELECT text, text_en, extra FROM passages WHERE id = ?').bind(id).first<{ text: string; text_en: string | null; extra: string }>()
  if (!row) return null
  if (kind === 'muyassar') {
    const m = (JSON.parse(row.extra || '{}') as { muyassar?: string }).muyassar
    return m ? { ar: m, ayahEn: row.text_en } : null
  }
  return { ar: row.text, ayahEn: null }
}

/** The text with its ayat (and, but for the scholars' words, its quotations) as {Qn} slots; null when the marks do
 *  not pair. */
export function withSlots(text: string, kind: Kind): { masked: string; quotes: string[] } | null {
  const { parts, paired } = splitPassage(text)
  if (!paired) return null
  const quotes: string[] = []
  const masked = parts
    .map((p) => {
      if (p.kind === 'plain' || (kind === 'salaf' && p.kind === 'speech')) return p.kind === 'speech' ? `«${p.text}»` : p.text
      quotes.push(p.text)
      return `{Q${quotes.length}}`
    })
    .join('')
  return { masked, quotes }
}
export const fillSlots = (text: string, quotes: readonly string[]) => text.replace(/\{Q(\d+)\}/g, (m, n) => (quotes[Number(n) - 1] !== undefined ? `«${quotes[Number(n) - 1]}»` : m))

const words = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean)
/** Six words in a row of the ayah's English meaning inside a back-translation. */
export function carriesAyah(back: string, ayahEn: string | null): boolean {
  if (!ayahEn) return false
  const mine = ` ${words(back).join(' ')} `
  const w = words(ayahEn)
  for (let i = 0; i + 6 <= w.length; i++) if (mine.includes(` ${w.slice(i, i + 6).join(' ')} `)) return true
  return false
}

export async function handleText(request: Request, env: Env, url: URL): Promise<Response | null> {
  if (url.pathname !== '/api/anylang/text' || request.method !== 'POST') return null
  const body = (await request.json().catch(() => null)) as { kind?: unknown; id?: unknown; lang?: unknown } | null
  const kind = body?.kind
  const id = typeof body?.id === 'string' ? body.id : ''
  const lang = typeof body?.lang === 'string' ? body.lang : ''
  if (!isKind(kind) || !ID[kind].test(id) || !isPaidWorldLang(lang)) return json({ error: 'bad_input' }, 400)
  const head = { kind, id, lang }
  let hit: { text: string } | null = null
  try {
    hit = await env.DB.prepare('SELECT text FROM anylang_text WHERE kind = ? AND id = ? AND lang = ?').bind(kind, id, lang).first<{ text: string }>()
  } catch {
    return json({ ...head, status: 'capped' })
  }
  if (hit) return json({ ...head, status: 'stored', text: hit.text })

  const key = `text:${kind}:${id}:${lang}`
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
    const src = await loadArabic(env, kind, id)
    if (!src || src.ar.length > cfg.contentMaxChars) return json({ ...head, status: 'unavailable' })
    const slots = withSlots(src.ar, kind)
    if (!slots) return json({ ...head, status: 'unavailable' })
    // al-Muyassar and a creed passage are long texts: they wait for the warm-up's phases 1 and 2 (anylang.json onDemandLong)
    const refused = await refusal(env, request, 'anytext', isLongText(kind, id))
    if (refused) return json({ ...head, status: 'capped', why: refused })
    const w = worldLang(lang)!
    const target = { code: w.code, english: worldEnglish(w.code), script: w.script }
    // the reviewer's own English of the Arabic: the reference the back-translation must agree with, kept for every
    // language (ref.ts: read first, made and kept once)
    const refEn = await refEnglish(env, kind, id, slots.masked)
    if (!refEn) return failed()
    const glossary = await glossaryFor(env, target)
    const r = await translateReviewed(env, target, 'content', [slots.masked], [refEn], glossary)
    const out = r.out[0]
    const back = r.back[0] ?? ''
    if (!out || (kind === 'muyassar' && carriesAyah(back, src.ayahEn))) return failed()
    const text = fillSlots(out, slots.quotes)
    await env.DB.prepare('INSERT OR REPLACE INTO anylang_text (kind, id, lang, text, back, score, model, reviewer, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(kind, id, lang, text, back, r.score[0], modelNow(env, cfg.translateModel), modelNow(env, cfg.reviewModel), new Date().toISOString())
      .run()
    return json({ ...head, status: 'made', text })
  } finally {
    if (!held) await dropPending(env, key)
  }
}
