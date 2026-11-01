import { useEffect, useState, useSyncExternalStore } from 'react'
import rulesFile from './tajweed-rules.json'
import index from '../../public/qul/index.json'
import { loadPrefs, savePrefs } from './prefs'

// The tajweed colours and the word-by-word meanings (add-ons 0072-add65 §3-§4, 0072-add66), laid on the King Fahd
// Complex's Uthmanic Hafs words (uthmani.ts) by scripts/ingest/qul-tajweed.mjs: only ayat whose letters agree with
// QUL's word by word, and only offsets into the Complex's own words, which are never changed. The files are built from
// data/raw (outside git, CLAUDE.md §7); where they are not served, the word sheet shows the word plain, with no meaning.

export type TajweedRule = { key: string; ar: string; latn: string; color: string; show?: boolean }
export const RULES = rulesFile.rules as TajweedRule[]
/** One span of a rule in an ayah: the word's index, its start and end in the word (UTF-16), and the rule's index. */
export type Span = [word: number, start: number, end: number, rule: number]
type SuraTajweed = { s: number; a: Record<string, Span[]>; split?: number[] }
type SuraWbw = { s: number; a: Record<string, (string | null)[]> }
type Index = { v?: string; tajweed?: { ayat: number; name?: string; url?: string; resource?: number | null; rules?: number[] }; wbw?: { by?: string; langs?: Record<string, { resource: number; url: string; bytes: number }> } }
export const QUL_INDEX = index as Index
export const WBW_LANGS = Object.keys(QUL_INDEX.wbw?.langs ?? {})

/** A word cut into its pieces, each with its rule (or none), joined back exactly into the word. */
export type Piece = { text: string; rule: number | null }
export function pieces(word: string, spans: Span[] | undefined, w: number): Piece[] {
  const mine = (spans ?? []).filter((s) => s[0] === w && RULES[s[3]]?.show !== false).sort((x, y) => x[1] - y[1])
  const out: Piece[] = []
  let at = 0
  for (const [, s, e, r] of mine) {
    if (s < at || e > word.length || s >= e) continue // a span that does not fit this word is left out, never forced
    if (s > at) out.push({ text: word.slice(at, s), rule: null })
    out.push({ text: word.slice(s, e), rule: r })
    at = e
  }
  if (at < word.length || out.length === 0) out.push({ text: word.slice(at), rule: null })
  return out
}
/** The rules of a word, each once, in their order in it. */
export function wordRules(spans: Span[] | undefined, w: number): TajweedRule[] {
  const seen: number[] = []
  for (const s of (spans ?? []).filter((x) => x[0] === w).sort((x, y) => x[1] - y[1])) if (!seen.includes(s[3]) && RULES[s[3]]?.show !== false) seen.push(s[3])
  return seen.map((i) => RULES[i])
}

const cache = new Map<string, Promise<unknown>>()
function load<T>(url: string): Promise<T> {
  let p = cache.get(url) as Promise<T> | undefined
  if (!p) {
    // Only JSON is taken: the Worker answers a missing file with the app's page (single-page fallback).
    p = fetch(`${url}?v=${QUL_INDEX.v ?? ''}`).then(async (r) => {
      if (!r.ok || !/json/.test(r.headers.get('content-type') ?? '')) throw new Error(`${url}: not here`)
      return (await r.json()) as T
    })
    p.catch(() => cache.delete(url))
    cache.set(url, p)
  }
  return p
}
const done = new Map<string, unknown>()
const remember = <T>(url: string) => load<T>(url).then((d) => (done.set(url, d), d))

export const tajweedUrl = (sura: number) => `/qul/tajweed/${sura}.json`
export const wbwUrl = (lang: string, sura: number) => `/qul/wbw/${lang}/${sura}.json`

/** A sura's tajweed spans by ayah: undefined while loading, null if not served (or none built). */
export function useSuraTajweed(sura: number, on = true): Record<string, Span[]> | null | undefined {
  const served = !!QUL_INDEX.tajweed?.ayat
  const d = useLoaded<SuraTajweed>(on && served ? tajweedUrl(sura) : null)
  if (!on || !served) return null
  if (d === undefined) return undefined
  return d?.a ?? null
}
/** Whether QUL's (and QF's) word split of an ayah is the Complex's, so a word's position is the same in both. */
export function useSplitAgrees(sura: number, aya: number, on = true): boolean {
  const served = !!QUL_INDEX.tajweed?.ayat
  const d = useLoaded<SuraTajweed>(on && served ? tajweedUrl(sura) : null)
  return !!d?.split?.includes(aya)
}
/** An ayah's word meanings in a language that has them (null: none). */
export function useAyahWbw(sura: number, aya: number, lang: string): (string | null)[] | null | undefined {
  const d = useLoaded<SuraWbw>(WBW_LANGS.includes(lang) ? wbwUrl(lang, sura) : null)
  if (!WBW_LANGS.includes(lang)) return null
  if (d === undefined) return undefined
  return d?.a[String(aya)] ?? null
}

function useLoaded<T>(url: string | null): T | null | undefined {
  const [s, setS] = useState<{ url: string | null; d: T | null | undefined }>(() => ({ url, d: url ? (done.get(url) as T | undefined) : null }))
  useEffect(() => {
    if (!url || done.has(url)) return
    let alive = true
    remember<T>(url).then(
      (d) => alive && setS({ url, d }),
      () => alive && setS({ url, d: null }),
    )
    return () => {
      alive = false
    }
  }, [url])
  if (!url) return null
  if (done.has(url)) return done.get(url) as T
  return s.url === url ? s.d : undefined
}

// «التجويد الملوّن» (add66 §5): off by default; kept with the reader's preferences (copied to iCloud on the iPhone).
let colored = loadPrefs().tajweed === true
const listeners = new Set<() => void>()
export function setTajweedColors(on: boolean) {
  colored = on
  savePrefs({ tajweed: on })
  for (const f of listeners) f()
}
export function useTajweedColors(): boolean {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f)
      return () => void listeners.delete(f)
    },
    () => colored,
    () => colored,
  )
}
/** Whether the colours are served here (the index says so and al-Fatiha's file answers): the switch shows only then. */
let present: Promise<boolean> | null = null
export function useTajweedServed(): boolean {
  const [on, setOn] = useState(done.has(tajweedUrl(1)))
  useEffect(() => {
    let alive = true
    present ??= QUL_INDEX.tajweed?.ayat
      ? remember(tajweedUrl(1)).then(
          () => true,
          () => false,
        )
      : Promise.resolve(false)
    present.then((v) => {
      if (!v) present = null // offline at first: asked again next time, not hidden for the whole visit
      if (alive) setOn(v)
    })
    return () => {
      alive = false
    }
  }, [])
  return on
}
