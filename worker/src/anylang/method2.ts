// Method 2 at run time for the any-language layer (CLAUDE.md §1; add-on 0072-add179 §1): the strongest model we run
// translates (anylang.json translateModel, the runtime model of llm.json), with the language's glossary; every string
// passes its checks (text.ts: placeholders, the language's script, no Arabic letters inside, not English left, the
// glossary's names kept); then another model reviews (reviewModel) in a fresh call that sees only the translation: it
// names the language and translates it back into English, and the back-translation must score chrF ≥ itemPass against
// the English (a short label: ≥ 0.2, chrF being loose on two words). A string that fails is translated once more;
// failing again it is left out, and the reader sees the English. Each call is recorded, and none is made past the
// layer's lifetime cap (spend.ts paidCall).
import cfg from '../config/anylang.json'
import type { Env } from '../index'
import type { Usage } from '../llm'
import { canReview } from '../model-swap'
import { runModel } from './models'
import { BASE_TERMS, backMessages, glossaryMessages, itemsOf, sameLang, translateContentMessages, translateUiMessages, type GlossaryTerm, type Target } from './prompts'
import { paidCall } from './spend'
import { checkItem, chrf, maskArabic, unmaskArabic } from './text'

/** The glossary's terms whose form must appear wherever the English names them (names, not common words). */
const STRICT = new Set(['Allah', 'Quran', 'hadith', 'Sunnah', 'Islam', 'Muslim', 'zakah', 'Hajj', 'tafsir', 'fatwa'])
const wordIn = (term: string, s: string) => new RegExp(`(^|[^\\p{L}])${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^\\p{L}]|$)`, 'iu').test(s)

/** Each strict glossary term the English names must come back in its glossary form. */
export function termsKept(en: string, out: string, glossary: readonly GlossaryTerm[]): boolean {
  for (const g of glossary) if (STRICT.has(g.term) && wordIn(g.term, en) && g.form && !out.toLocaleLowerCase().includes(g.form.toLocaleLowerCase())) return false
  return true
}

const short = (en: string) => en.trim().split(/\s+/).length <= 3
export const passScore = (en: string) => (short(en) ? 0.2 : cfg.itemPass)

export type Reviewed = { out: (string | null)[]; back: (string | null)[]; score: (number | null)[]; ident: string | null; retried: number; usage: Usage; calls: number; failed: string | null }

export type Call = (model: string, messages: Parameters<typeof runModel>[2]) => ReturnType<typeof runModel>
// every call through paidCall (spend.ts): refused with no call once the layer's lifetime cap is reached, else recorded
const caller = (env: Env): Call => (model, messages) => paidCall(env, model, messages)

/** Translate and review a list: `srcs` the text given to the model (English for the interface, Arabic for content),
 *  `refs` the English each must mean (the source itself for the interface; the reviewed English, or null, for content). */
export async function translateReviewed(env: Env, t: Target, kind: 'ui' | 'content', srcIn: readonly string[], refIn: readonly (string | null)[], glossary: readonly GlossaryTerm[], call: Call = caller(env)): Promise<Reviewed> {
  // An interface string's Arabic (a narration's words, ﷺ, a name) never reaches either model: it is a slot {ARn} in the
  // source, the reference and the translation the reviewer reads, and goes back verbatim at the end (text.ts maskArabic).
  const masks = kind === 'ui' ? srcIn.map(maskArabic) : null
  const srcs = masks ? masks.map((m) => m.masked) : srcIn
  const refs = masks ? refIn.map((r) => (r === null ? null : maskArabic(r).masked)) : refIn
  const out: (string | null)[] = srcs.map(() => null)
  const back: (string | null)[] = srcs.map(() => null)
  const score: (number | null)[] = srcs.map(() => null)
  const usage = { in: 0, out: 0 }
  let calls = 0
  let ident: string | null = null
  let failed: string | null = null
  let retried = 0
  const add = (u: Usage) => {
    usage.in += u.in
    usage.out += u.out
    calls++
  }
  let todo = srcs.map((_, i) => i)
  for (let round = 0; round < 2 && todo.length; round++) {
    if (round === 1) retried = todo.length
    const items = todo.map((i) => srcs[i])
    const msgs = kind === 'ui' ? translateUiMessages(t, items, glossary) : translateContentMessages(t, items, glossary)
    const tr = await call(cfg.translateModel, msgs)
    add(tr.usage)
    const got = tr.ok ? itemsOf(tr.raw, items.length) : null
    if (!got) {
      failed = tr.ok ? 'translate: wrong item count' : `translate: ${tr.error}`
      continue
    }
    // the checks first; only what passes them goes to the review
    const checked = todo.map((i, j) => ({ i, text: got[j] })).filter(({ i, text }) => {
      const en = refs[i] ?? undefined
      const problem = checkItem(text, { src: srcs[i], english: en, script: t.script, lang: t.code })
      return !problem && (!en || termsKept(en, text, glossary))
    })
    if (!checked.length) continue
    const rv = await call(cfg.reviewModel, backMessages(checked.map((c) => c.text)))
    add(rv.usage)
    const backs = rv.ok ? itemsOf(rv.raw, checked.length) : null
    const said = rv.ok ? (rv.raw as { lang?: unknown })?.lang : null
    if (!backs || !sameLang(t.code, said)) {
      ident = typeof said === 'string' ? said : ident
      failed = !backs ? `review: ${rv.ok ? 'wrong item count' : rv.error}` : `review named ${String(said)}`
      continue
    }
    ident = String(said)
    const passed = new Set<number>()
    checked.forEach(({ i, text }, j) => {
      const en = refs[i]
      const s = en ? chrf(backs[j], en) : null
      if (s === null || s >= passScore(en!)) {
        out[i] = text.trim()
        back[i] = backs[j]
        score[i] = s === null ? null : Math.round(s * 1000) / 1000
        passed.add(i)
      }
    })
    todo = todo.filter((i) => !passed.has(i))
  }
  if (masks)
    out.forEach((o, i) => {
      if (o === null || !masks[i].segs.length) return
      const whole = unmaskArabic(o, masks[i].segs)
      // a slot lost or doubled: the string is left out (the English stays), never shown without its Arabic
      if (whole === null) {
        out[i] = null
        back[i] = null
        score[i] = null
      } else out[i] = whole
    })
  return { out, back, score, ident, retried, usage, calls, failed: out.some(Boolean) ? null : failed }
}

/** The language's glossary: kept in D1 once made; made by the runtime model, each term kept only when the reviewer's
 *  back-translation finds the term again. */
export async function glossaryFor(env: Env, t: Target, call: Call = caller(env)): Promise<GlossaryTerm[]> {
  try {
    const row = await env.DB.prepare('SELECT terms FROM anylang_glossary WHERE lang = ?').bind(t.code).first<{ terms: string }>()
    if (row) return JSON.parse(row.terms) as GlossaryTerm[]
  } catch {
    return []
  }
  const tr = await call(cfg.translateModel, glossaryMessages(t))
  const forms = tr.ok ? itemsOf(tr.raw, BASE_TERMS.length) : null
  const rv = forms ? await call(cfg.reviewModel, backMessages(forms)) : null
  const backs = forms && rv?.ok ? itemsOf(rv.raw, forms.length) : null
  const terms: GlossaryTerm[] = []
  // nothing usable: kept empty, so the language's next parts do not pay for it again (the translations go on without it)
  if (!forms || !backs) {
    // a model stopped by Cloudflare says nothing about the language: asked again when there is a reviewer
    if (!canReview(env)) return terms
    await env.DB.prepare('INSERT OR REPLACE INTO anylang_glossary (lang, terms, created) VALUES (?, ?, ?)').bind(t.code, '[]', new Date().toISOString()).run().catch(() => undefined)
    return terms
  }
  BASE_TERMS.forEach((b, i) => {
    const head = b.term.replace(/\s*\(.*\)$/, '').toLowerCase()
    const inner = b.term.match(/\((.*)\)/)?.[1]?.toLowerCase()
    const bk = backs[i].toLowerCase()
    const ok = !checkItem(forms[i], { src: '', script: t.script, lang: t.code }) && (bk.includes(head) || (inner && bk.includes(inner)) || chrf(bk, head) >= 0.4)
    if (ok) terms.push({ term: b.term.replace(/\s*\(.*\)$/, '') === 'the Prophet' ? 'the Prophet' : b.term.replace(/\s*\(.*\)$/, ''), form: forms[i].trim() })
  })
  await env.DB.prepare('INSERT OR REPLACE INTO anylang_glossary (lang, terms, created) VALUES (?, ?, ?)').bind(t.code, JSON.stringify(terms), new Date().toISOString()).run().catch(() => undefined)
  return terms
}
