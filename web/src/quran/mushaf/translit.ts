import { useEffect, useState } from 'react'
import { api } from '../../api/base'

// Transliteration under the ayah (add-on 0072-add130 §1.2): Quran Foundation's resource 57 «Transliteration» through
// our server (GET /api/qf/translit/:sura, worker/src/qf.ts; CLAUDE.md §2 «ك»), shown as it comes, never edited, with
// the Arabic always above it. Kept for this visit only (their content is never stored a week).

const cache = new Map<number, Promise<Record<number, string> | null>>()
export function fetchTranslit(sura: number): Promise<Record<number, string> | null> {
  let p = cache.get(sura)
  if (!p) {
    p = fetch(api(`/api/qf/translit/${sura}`))
      .then(async (r) => {
        if (!r.ok) return null
        const j = (await r.json()) as { sura?: unknown; ayat?: { aya?: unknown; text?: unknown }[] }
        if (j?.sura !== sura || !Array.isArray(j.ayat)) return null
        const out: Record<number, string> = {}
        for (const a of j.ayat) if (Number.isInteger(a?.aya) && typeof a.text === 'string' && a.text) out[a.aya as number] = a.text
        return Object.keys(out).length ? out : null
      })
      .catch(() => null)
    p.then((v) => {
      if (!v) cache.delete(sura)
    })
    cache.set(sura, p)
  }
  return p
}

export function useTranslit(sura: number, on: boolean): Record<number, string> | null {
  const [v, setV] = useState<{ sura: number; lines: Record<number, string> | null } | null>(null)
  useEffect(() => {
    if (!on) return
    let alive = true
    fetchTranslit(sura).then((lines) => alive && setV({ sura, lines }))
    return () => {
      alive = false
    }
  }, [sura, on])
  return on && v?.sura === sura ? v.lines : null
}
