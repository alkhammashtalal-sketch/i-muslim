// The unclear question that helps instead of closing (add-ons 0072-add262 and 0072-add265; Talal's vote on the page
// «السؤال غير الواضح»: all three shapes approved). The engine (worker/src/clarify.ts, fix «clarify») keeps the abstain
// as it is and may add `clarify`: the chosen fatwas' own subtopics (aspects), stored questions (choices) and near ayat
// and hadiths from D1 (near), all stored text the model only chose by label, and the `prev` a follow-up is sent with.
// This file reads that reply into the card's parts and nothing else: what it cannot trust is dropped, and a reply with
// nothing left is today's abstain, byte for byte (an older worker, or the fix off).
import type { ClarifyAspect, ClarifyChoice, Quote } from '../../../../shared/api'

/** The engine's own caps (worker/src/clarify.ts): 3 questions, 4 near texts, 4 aspects. */
export const MAX_CHOICES = 3
export const MAX_NEAR = 4
export const MAX_ASPECTS = 4
/** A follow-up is at most what the engine reads (worker/src/followup.ts, 500 characters). */
export const MAX_CLARIFY_CHARS = 500

export type ClarifyPrev = { q: string; ids: string[]; clarify: true }
export type ClarifyView = { aspects: ClarifyAspect[]; choices: ClarifyChoice[]; near: Quote[]; prev: ClarifyPrev }

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)
const text = (x: unknown): string | null => (typeof x === 'string' && x.trim() ? x : null)
const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : [])
const SRC = new Set(['fatwa', 'hadith', 'suggestion'])

/** The order of the near texts by their strength, as the answer card orders its quotes (worker bySourceStrength): the
 *  ayat, then the hadiths by their tier; within each, the engine's order. */
const rank = (q: Quote) => (q.kind === 'ayah' ? 0 : 1 + Number(q.hadith?.tier || 3) / 10)

/** The card's parts from an abstain's `clarify`, or null when there is none to show: then the screen is today's abstain.
 *  Only verified ayat and hadiths are near texts; only stored choices of a known source; at most the engine's caps. */
export function clarifyView(res: unknown): ClarifyView | null {
  if (!isObj(res) || res.type !== 'abstain' || !isObj(res.clarify)) return null
  const c = res.clarify
  const p = isObj(c.prev) ? c.prev : null
  const q = text(p?.q)
  if (!p || !q || p.clarify !== true || q.length > MAX_CLARIFY_CHARS) return null
  const seen = new Set<string>()
  const once = (k: string) => !seen.has(k) && (seen.add(k), true)
  const choices = list(c.choices)
    .filter((x): x is ClarifyChoice => isObj(x) && !!text(x.id) && !!text(x.text) && SRC.has(x.src as string) && typeof x.lang === 'string')
    .filter((x) => once(`c:${x.text.trim()}`))
    .slice(0, MAX_CHOICES)
  const aspects = list(c.aspects)
    .filter((x): x is ClarifyAspect => isObj(x) && !!text(x.id) && !!text(x.text) && x.src === 'fatwa-category')
    .filter((x) => once(`a:${x.text.trim()}`))
    .slice(0, MAX_ASPECTS)
  const near = list(c.near)
    .filter((x): x is Quote => isObj(x) && !!text(x.id) && !!text(x.text) && (x.kind === 'ayah' || x.kind === 'hadith') && x.verified === true && typeof x.ref === 'string' && typeof x.url === 'string')
    .filter((x) => once(`n:${x.id}`))
    .map((x, i) => ({ x, i }))
    .sort((a, b) => rank(a.x) - rank(b.x) || a.i - b.i)
    .map(({ x }) => x)
    .slice(0, MAX_NEAR)
  if (!choices.length && !aspects.length && !near.length) return null
  return { aspects, choices, near, prev: { q, ids: [], clarify: true } }
}

/** What a tapped aspect or question, or a written clarification, is sent with: the abstained question kept as `prev`,
 *  marked clarify, so the engine searches the two together (worker/src/ask.ts); every step of /api/ask as usual. */
export function clarifyRequest(view: ClarifyView, q: string): { q: string; prev: ClarifyPrev } | null {
  const t = q.replace(/\s+/g, ' ').trim().slice(0, MAX_CLARIFY_CHARS)
  return t ? { q: t, prev: { q: view.prev.q, ids: [], clarify: true } } : null
}

/** The sources the questions came from, in a fixed order, each once (the line under «هل تقصد؟»). */
export function choiceSources(choices: readonly ClarifyChoice[]): ClarifyChoice['src'][] {
  return (['fatwa', 'hadith', 'suggestion'] as const).filter((s) => choices.some((c) => c.src === s))
}
