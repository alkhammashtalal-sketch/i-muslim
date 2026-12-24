// «اسأل» in the premium design (relay/w1/topics/ask-premium.md B19, addenda 14 Dec 19:05 and 19:15), behind
// VITE_POLISH_ASK: what it keeps on this device, and only here. Nothing in this file reaches a network: no request
// carries the recent list or a saved answer (the follow-up of a conversation never reads a restored turn, App.tsx), and
// none of it goes to iCloud (storage/cloud.ts CLOUD_KEYS) or to «نسخة احتياطية من بياناتي» (storage/backup.ts).
//   - «أسئلتك الأخيرة» (item ب, approved by Talal 18:46): the last 20 questions asked, newest first, each with its reply
//     when the reply may be kept; «امسحها», the settings' switch (off erases them) and «احذف نشاطي» (storage/erase.ts
//     ACTIVITY_KEYS) erase them all.
//   - «احفظ الإجابة» (item أ): an answer kept whole (the reply, the question, the time) to open with no connection.
//   - A reply is kept exactly as it was received: its JSON as the app read it, a string never rebuilt or regenerated;
//     opened again it is read back from that string, and only the «إجابة محفوظة» badge is drawn over it (t.fromCache).
//   - Only an answer of level أ or ب is kept (CLAUDE.md §3.8: ج and د are never cached): a referral, a disputed matter,
//     an abstain, a hadith's grade and an error never are; their question alone stays in the recent list, and pressing
//     it asks again. No «احفظ» is offered on them (the answer card alone carries the button).
//   - The two switches (keep the recent questions; ask again by itself when the connection is back) are preferences,
//     kept by «احذف نشاطي» as the other settings (decision 104).
import type { AskResponse } from '../../../../../shared/api'
import { incompleteHadith } from '../../../../../shared/incomplete-hadiths'
import { deviceStorage, type KeyValue } from '../../../storage/device'

export const RECENT_KEY = 'muslim.ask.recent.v1'
export const SAVED_KEY = 'muslim.ask.saved.v1'
export const ASK_PREFS_KEY = 'muslim.ask.prefs.v1'
/** «آخر 20 سؤالًا» */
export const RECENT_MAX = 20
/** The saved answers the device keeps at most (the oldest goes first past it). */
export const SAVED_MAX = 100
/** And their store's size at most, in UTF-8 bytes (about 1.5 MB): past it the oldest go first, as many as needed. */
export const SAVED_BYTES = 1_500_000
const bytes = (s: string) => new TextEncoder().encode(s).length
/** The list cut to SAVED_MAX entries and SAVED_BYTES bytes, the newest kept (the list is newest first). */
export function capSaved(list: Kept[]): Kept[] {
  const out = list.slice(0, SAVED_MAX)
  while (out.length && bytes(JSON.stringify(out)) > SAVED_BYTES) out.pop()
  return out
}
/** The window event after any change here (the start screen, the saved tab and the save button read again). */
export const ASK_STORE_EVENT = 'muslim:ask-store'

/** A question kept: `raw` is the reply's JSON exactly as received, present only when the reply may be kept. */
export type Kept = { id: string; q: string; at: number; lang: string; raw?: string }
export type AskPrefs = { keepRecent: boolean; autoRetry: boolean }
export const ASK_PREFS_DEFAULT: AskPrefs = { keepRecent: true, autoRetry: true }

/** Whether a reply may be kept on the device: an answer of level أ or ب, not a disputed matter (CLAUDE.md §3.8, rule 11). */
export function keepable(res: AskResponse | null | undefined): boolean {
  return !!res && res.type === 'answer' && !res.disputed && (res.level === 'A' || res.level === 'B')
}

const norm = (q: string) => q.trim().replace(/\s+/g, ' ')
const tell = () => {
  try {
    globalThis.dispatchEvent?.(new Event(ASK_STORE_EVENT))
  } catch {}
}

function readList(key: string, storage: Pick<KeyValue, 'getItem'>): Kept[] {
  try {
    const v = JSON.parse(storage.getItem(key) ?? '[]') as unknown
    if (!Array.isArray(v)) return []
    return v.filter(
      (x): x is Kept =>
        !!x && typeof x === 'object' && typeof x.id === 'string' && typeof x.q === 'string' && typeof x.at === 'number' && typeof x.lang === 'string' && (x.raw === undefined || typeof x.raw === 'string'),
    )
  } catch {
    return []
  }
}
function writeList(key: string, list: Kept[], storage: KeyValue) {
  try {
    if (list.length) storage.setItem(key, JSON.stringify(list))
    else storage.removeItem(key)
  } catch {}
  tell()
}

// ---- the switches ----
export function loadAskPrefs(storage: Pick<KeyValue, 'getItem'> = deviceStorage): AskPrefs {
  try {
    const o = JSON.parse(storage.getItem(ASK_PREFS_KEY) ?? 'null') as Partial<AskPrefs> | null
    return { keepRecent: o?.keepRecent !== false, autoRetry: o?.autoRetry !== false }
  } catch {
    return { ...ASK_PREFS_DEFAULT }
  }
}
/** A switch changed; turning «احفظ أسئلتي الأخيرة» off erases the list (addendum 19:05: «تُمسح من امسحها أو من الإعدادات»). */
export function saveAskPrefs(p: AskPrefs, storage: KeyValue = deviceStorage) {
  try {
    storage.setItem(ASK_PREFS_KEY, JSON.stringify({ keepRecent: p.keepRecent, autoRetry: p.autoRetry }))
  } catch {}
  if (!p.keepRecent) clearRecent(storage)
  else tell()
}

// ---- «أسئلتك الأخيرة» ----
export const loadRecent = (storage: Pick<KeyValue, 'getItem'> = deviceStorage) => readList(RECENT_KEY, storage)

/** A question asked (its reply not yet come): first in the list, the same question asked before moved up with its
 *  reply dropped until the new one comes; never more than 20. Nothing when the switch is off. */
export function noteAsked(q: string, lang: string, storage: KeyValue = deviceStorage, now = Date.now()): string | null {
  if (!loadAskPrefs(storage).keepRecent) return null
  const text = norm(q)
  if (!text) return null
  const id = `${now.toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`
  const rest = loadRecent(storage).filter((x) => norm(x.q) !== text)
  writeList(RECENT_KEY, [{ id, q: text, at: now, lang }, ...rest].slice(0, RECENT_MAX), storage)
  return id
}

/** The reply of a question asked: its JSON as received kept beside the question when it may be kept; otherwise the
 *  question stays alone. The entry is the newest one of the same question (or a new one when it was not noted). */
export function noteAnswer(q: string, lang: string, res: AskResponse, storage: KeyValue = deviceStorage, now = Date.now()) {
  if (!loadAskPrefs(storage).keepRecent) return
  const text = norm(q)
  if (!text) return
  const list = loadRecent(storage)
  const i = list.findIndex((x) => norm(x.q) === text)
  const base: Kept = i >= 0 ? list[i] : { id: `${now.toString(36)}-a`, q: text, at: now, lang }
  const next: Kept = { id: base.id, q: base.q, at: base.at, lang: base.lang, ...(keepable(res) ? { raw: JSON.stringify(res) } : {}) }
  const rest = list.filter((_, j) => j !== i)
  writeList(RECENT_KEY, [next, ...rest].slice(0, RECENT_MAX), storage)
}

/** «امسحها»: the whole list. */
export function clearRecent(storage: KeyValue = deviceStorage) {
  try {
    storage.removeItem(RECENT_KEY)
  } catch {}
  tell()
}

// ---- «احفظ الإجابة» ----
export const loadSaved = (storage: Pick<KeyValue, 'getItem'> = deviceStorage) => readList(SAVED_KEY, storage)

/** Keeps an answer: `raw` is its JSON as received (the string itself, never rebuilt). Null when it may not be kept. */
export function saveAnswer(q: string, lang: string, raw: string, storage: KeyValue = deviceStorage, now = Date.now()): string | null {
  let res: AskResponse
  try {
    res = JSON.parse(raw) as AskResponse
  } catch {
    return null
  }
  if (!keepable(res)) return null
  const have = loadSaved(storage)
  const same = have.find((x) => x.raw === raw && norm(x.q) === norm(q))
  if (same) return same.id
  const id = `${now.toString(36)}-s${have.length}`
  const next = capSaved([{ id, q: norm(q), at: now, lang, raw }, ...have])
  // an answer larger than the whole store alone is not kept (nothing else is dropped for it)
  if (!next.length || next[0].id !== id) return null
  writeList(SAVED_KEY, next, storage)
  return id
}
/** The saved entry holding this answer of this question, if any. */
export const savedOf = (q: string, raw: string, storage: Pick<KeyValue, 'getItem'> = deviceStorage) => loadSaved(storage).find((x) => x.raw === raw && norm(x.q) === norm(q)) ?? null
export function removeSaved(id: string, storage: KeyValue = deviceStorage) {
  writeList(
    SAVED_KEY,
    loadSaved(storage).filter((x) => x.id !== id),
    storage,
  )
}

/** A kept reply without a hadith whose text the source has incomplete (shared/incomplete-hadiths.json), nor a generated
 *  sentence that cites it; null when it quoted nothing else (the question is then asked again). What is stored stays. */
export function withoutIncomplete(res: AskResponse): AskResponse | null {
  if (res.type !== 'answer' || !res.quotes.some((q) => incompleteHadith(q.id))) return res
  const quotes = res.quotes.filter((q) => !incompleteHadith(q.id))
  if (!quotes.length) return null
  const { direct, ...rest } = res
  const cites = (x: { cites: string[] }) => x.cites.some(incompleteHadith)
  return { ...rest, ...(direct && !cites(direct) ? { direct } : {}), quotes, explanation: res.explanation.filter((x) => !cites(x)) }
}

/** A kept reply read back for its card: the received reply, the «إجابة محفوظة» badge drawn over it. Null when unreadable. */
export function openKept(raw: string | undefined): AskResponse | null {
  if (!raw) return null
  try {
    const res = JSON.parse(raw) as AskResponse
    const shown = keepable(res) ? withoutIncomplete(res) : null
    return shown && ({ ...shown, fromCache: true } as AskResponse)
  } catch {
    return null
  }
}

// ---- opening a kept answer from another page («محفوظاتي»'s tab) ----
export type OpenDetail = { q: string; raw: string }
let pendingOpen: OpenDetail | null = null
/** «اسأل» opens this question with its kept reply as it mounts (AskPremium.tsx takeOpen), then forgets it. */
export function openInAsk(k: Pick<Kept, 'q' | 'raw'>, go: (path: string) => void) {
  if (!k.raw) return
  pendingOpen = { q: k.q, raw: k.raw }
  go('/ask')
}
export function takeOpen(): OpenDetail | null {
  const p = pendingOpen
  pendingOpen = null
  return p
}
/** «إجاباتك المحفوظة» from the offline card opens «محفوظاتي» on the answers' tab: read once by the page as it mounts. */
let wantAnswers = false
export const wantSavedAnswers = () => void (wantAnswers = true)
export function takeSavedAnswers(): boolean {
  const w = wantAnswers
  wantAnswers = false
  return w
}

// ---- «أعد السؤال تلقائيًا» ----
type RetryTurn = { id: number; status: string; demo?: unknown }
/** The questions to ask again now the connection is back (item د): each one left without a reply (no connection), once
 *  only (`done` remembers them for as long as the app is open), never a demo question. */
export function retryIds(turns: readonly RetryTurn[], done: Set<number>): number[] {
  const ids = turns.filter((x) => (x.status === 'network' || x.status === 'offline') && !x.demo && !done.has(x.id)).map((x) => x.id)
  for (const id of ids) done.add(id)
  return ids
}
