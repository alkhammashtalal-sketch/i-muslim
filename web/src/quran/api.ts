import type { PassageResponse, SuraResponse, SuraSummary, TafsirText } from '../../../shared/api'
import { SERVED } from '../v2/lang/served'
import { api } from '../api/base'

// The reader always reads live data from D1 (no demo data): text must match the source.
async function getJson<T>(url: string): Promise<T | null> {
  const res = await fetch(url)
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return (await res.json()) as T
}

let surasMemo: Promise<SuraSummary[]> | null = null
export function getSuras(): Promise<SuraSummary[]> {
  surasMemo ??= getJson<SuraSummary[]>(api('/api/suras')).then((s) => s ?? [])
  surasMemo.catch(() => (surasMemo = null))
  return surasMemo
}

// ml: the meaning in the reader's content language, a human translation (command 22; reply 0032 A): every served
// language but Arabic (the original) and English (Sahih International, `en=1`), the same list as worker/src/meaning.ts
// (reply 0033 §أ1: data/served-langs.json; checked in worker/test/lang-picker.test.ts).
export const ML: readonly string[] = SERVED.map((l) => l.code).filter((c) => c !== 'ar' && c !== 'en')
const mlOf = (lang?: string) => (lang && ML.includes(lang) ? lang : null)

const suraMemo = new Map<string, Promise<SuraResponse | null>>()
export function getSura(n: number, en: boolean, lang?: string): Promise<SuraResponse | null> {
  const ml = mlOf(lang)
  const key = `${n}|${en ? 1 : 0}|${ml ?? ''}`
  let p = suraMemo.get(key)
  if (!p) {
    const q = [en ? 'en=1' : '', ml ? `ml=${ml}` : ''].filter(Boolean).join('&')
    p = getJson<SuraResponse>(api(`/api/sura/${n}${q ? `?${q}` : ''}`))
    p.catch(() => suraMemo.delete(key))
    suraMemo.set(key, p)
  }
  return p
}

const passageMemo = new Map<string, Promise<PassageResponse | null>>()
export function getAyah(sura: number, aya: number, lang?: string): Promise<PassageResponse | null> {
  const id = `quran:${sura}:${aya}`
  const ml = mlOf(lang)
  const key = `${id}|${ml ?? ''}`
  let p = passageMemo.get(key)
  if (!p) {
    p = getJson<PassageResponse>(api(`/api/passage/${id}${ml ? `?ml=${ml}` : ''}`))
    p.catch(() => passageMemo.delete(key))
    passageMemo.set(key, p)
  }
  return p
}

// Tafsir Ibn Kathir for one ayah (reply 0071 §5), asked only when the reader chooses it: its entries are long, so the
// panel's own passage request does not carry it. null when the server has none (or is an older one).
const katheerMemo = new Map<string, Promise<TafsirText | null>>()
export function getKatheer(sura: number, aya: number): Promise<TafsirText | null> {
  const id = `quran:${sura}:${aya}`
  let p = katheerMemo.get(id)
  if (!p) {
    p = getJson<PassageResponse>(api(`/api/passage/${id}?with=katheer`)).then((r) => r?.tafsir?.find((x) => x.key === 'katheer') ?? null)
    p.catch(() => katheerMemo.delete(id))
    katheerMemo.set(id, p)
  }
  return p
}

/** Ibn Kathir abridged in English, from Quran Foundation through our server (add-on 0071-add14; worker/src/qf.ts). */
export type QfTafsir = {
  id: string
  covers: string[]
  blocks: { type: 'h' | 'p'; text: string }[]
  resource: { id: number; name: string }
  source: { name: string; url: string }
}
const katheerEnMemo = new Map<string, Promise<QfTafsir | null>>()
/** null where the server has no Quran Foundation keys (404: every environment but v11 today); a QF failure throws. */
export function getKatheerEn(sura: number, aya: number): Promise<QfTafsir | null> {
  const id = `quran:${sura}:${aya}`
  let p = katheerEnMemo.get(id)
  if (!p) {
    p = getJson<QfTafsir>(api(`/api/qf/katheer-en/${sura}/${aya}`)).then((r) => (r && Array.isArray(r.blocks) && r.blocks.length ? r : null))
    p.catch(() => katheerEnMemo.delete(id))
    katheerEnMemo.set(id, p)
  }
  return p
}

// «بسّط لي» / «اشرح لي بلغتي» (rule 12). The button shows only while the server says the feature is on.
/** `anylang`: the Worker explains in the world languages too (add-on 0072-add179 §1); before its deploy it does not say so,
 *  and a world language's reader gets the English explanation, labelled as English's is. */
/** `anyrich`: and the names', the lessons' and the adhkar's explanations on request (worker/src/anylang/rich.ts). */
export type ExplainStatus = { enabled: boolean; mode?: 'mock' | 'live'; anylang?: boolean; anyrich?: boolean }
let explainStatus: Promise<ExplainStatus> | null = null
export function getExplainStatus(): Promise<ExplainStatus> {
  explainStatus ??= fetch(api('/api/explain')).then(
    async (r) => (r.ok ? ((await r.json()) as ExplainStatus) : { enabled: false }),
    () => {
      // No connection («بلا إنترنت», B11 of 1.3): hidden now, and asked again at the next sheet, not for the whole run.
      explainStatus = null
      return { enabled: false }
    },
  )
  return explainStatus
}

/** The limits /api/explain may answer with (reply 0037 §5): the day's requests, the day's 60 new answers, 6 in a
 *  minute, and the month's budget. */
const EXPLAIN_LIMITS = ['rate_limited', 'answers_limited', 'burst', 'monthly_cap'] as const
type ExplainLimit = (typeof EXPLAIN_LIMITS)[number]
export type ExplainResult =
  | { text: string; fromCache: boolean; mock: boolean; source?: { name: string; url: string } }
  | { error: ExplainLimit | 'unavailable' }
export async function postExplain(id: string, lang: string): Promise<ExplainResult> {
  try {
    const r = await fetch(api('/api/explain'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, lang }) })
    const body = (await r.json().catch(() => ({}))) as { text?: string; fromCache?: boolean; mock?: boolean; source?: { name: string; url: string }; error?: string }
    if (r.ok && body.text) return { text: body.text, fromCache: !!body.fromCache, mock: !!body.mock, source: body.source }
    if (EXPLAIN_LIMITS.includes(body.error as ExplainLimit)) return { error: body.error as ExplainLimit }
    return { error: 'unavailable' }
  } catch {
    return { error: 'unavailable' }
  }
}
