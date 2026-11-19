import { useEffect, useState } from 'react'
import { api } from '../api/base'
import { useAyahWbw, useSplitAgrees, WBW_LANGS } from './tajweed'

// The meaning of each word in the reader's language (item A7 of 1.3; decisions 9 and 24 of
// relay/w1/0072-review-queue/decisions-1.3.md), from fixed sources only and never a machine translation:
//  1. QUL's word-by-word resource in the language, where QUL has one with no restriction on its page (tajweed.ts,
//     web/public/qul/wbw/<lang>, built by scripts/ingest/qul-tajweed.mjs; the resources in its WBW_RESOURCES);
//  2. Persian and Tamil from Quran Foundation, through our Worker only (GET /api/qf/wbw/<lang>/<sura>,
//     worker/src/qf-wbw.ts, behind QF_WBW), for the ayat whose word split is QF's and QUL's (the Complex's);
//  3. English: QUL's English word. Any other language with no source of its own shows no word meanings at all (add-on
//     0072-add177 §2, Talal 15 November 20:44: «الكلمة بكلمة تُخفى في اللغات التي لا مصدر لها، ولا تظهر بالعربية أو
//     الإنجليزية بدلًا منها»), in place of decisions 9 and 24's English standing in.
// QF's answer is kept in this page's memory only (its own cache headers keep it six days at most: three at the edge,
// three in the browser); nothing is written to the app's storage.

/** The languages Quran Foundation gives word by word here (worker/src/qf-wbw.ts QF_WBW_LANGS). */
export const QF_WBW_LANGS = ['fa', 'ta'] as const
const isQfLang = (l: string) => (QF_WBW_LANGS as readonly string[]).includes(l)

export type WordMeanings = {
  words: (string | null)[]
  /** The language the words are in: the reader's, or English where no source has the reader's. */
  lang: string
  by: 'qul' | 'qf'
  /** English standing in for the reader's language: the sheet says so and shows the ayah's meaning beside it. */
  english: boolean
}

type QfSura = { s: number; lang: string; a: Record<string, (string | null)[]> }
const qfCache = new Map<string, Promise<QfSura | null>>()
const qfDone = new Map<string, QfSura | null>()
function loadQf(lang: string, sura: number): Promise<QfSura | null> {
  const key = `${lang}/${sura}`
  let p = qfCache.get(key)
  if (!p) {
    p = fetch(api(`/api/qf/wbw/${key}`))
      .then(async (r) => {
        // 404 (the flag off) or 503 (QF did not answer): none, and the English word stands in.
        if (!r.ok || !/json/.test(r.headers.get('content-type') ?? '')) return null
        const j = (await r.json().catch(() => null)) as QfSura | null
        return j && j.lang === lang && j.s === sura && j.a && typeof j.a === 'object' ? j : null
      })
      .catch(() => {
        qfCache.delete(key) // no connection: asked again next time
        return null
      })
      .then((d) => (qfDone.set(key, d), d))
    qfCache.set(key, p)
  }
  return p
}

/** A sura's Persian or Tamil words from QF: undefined while asked, null when none. */
function useQfSura(lang: string, sura: number, on: boolean): QfSura | null | undefined {
  const key = on ? `${lang}/${sura}` : null
  const [s, setS] = useState<{ key: string | null; d: QfSura | null | undefined }>(() => ({ key, d: key ? qfDone.get(key) : null }))
  useEffect(() => {
    if (!key || qfDone.has(key)) return
    let alive = true
    loadQf(lang, sura).then((d) => alive && setS({ key, d }))
    return () => {
      alive = false
    }
  }, [key, lang, sura])
  if (!key) return null
  if (qfDone.has(key)) return qfDone.get(key)
  return s.key === key ? s.d : undefined
}

/** An ayah's word meanings for the reader of `lang`: undefined while loading, null when there are none (Arabic, or no
 *  source has the ayah). `count`: the Complex's words in the ayah; a list of another length is never shown. */
export function useWordMeanings(sura: number, aya: number, lang: string, count: number | null, open = true): WordMeanings | null | undefined {
  const own = useAyahWbw(sura, aya, lang === 'ar' ? '' : lang)
  const enWords = useAyahWbw(sura, aya, lang === 'en' ? 'en' : '')
  const split = useSplitAgrees(sura, aya, open && isQfLang(lang))
  const qf = useQfSura(lang, sura, open && isQfLang(lang) && split)
  if (lang === 'ar' || count === null) return null
  const fits = (w: (string | null)[] | null | undefined): w is (string | null)[] => !!w && w.length === count && w.some((x) => x !== null)
  if (WBW_LANGS.includes(lang) && lang !== 'en') {
    if (own === undefined) return undefined
    if (fits(own)) return { words: own, lang, by: 'qul', english: false }
  }
  if (isQfLang(lang) && split) {
    if (qf === undefined) return undefined
    const w = qf?.a[String(aya)]
    if (fits(w)) return { words: w, lang, by: 'qf', english: false }
  }
  // no source in the reader's language: none (never English or Arabic in its place, add-on 0072-add177 §2)
  if (lang !== 'en') return null
  if (enWords === undefined) return undefined
  return fits(enWords) ? { words: enWords, lang: 'en', by: 'qul', english: false } : null
}
