// The reader's language's method 2 file as a React hook (m2-cache.ts reads it).
import { useEffect, useState } from 'react'
import { LOADED, loadMethod2 } from './m2-cache'
import type { Method2File } from './m2-model'

export { loadMethod2, peekMethod2, SALAF_LANGS } from './m2-cache'
export { anyMachine, lineBeside, m2Line, salafIn, type LineBeside, type Method2File } from './m2-model'

/** The reader's language's file, once it is read (the Arabic shows at once; the marked line joins it). */
export function useMethod2(lang: string): Method2File | null {
  const [got, setGot] = useState<{ lang: string; file: Method2File | null } | null>(null)
  useEffect(() => {
    let alive = true
    if (!LOADED.has(lang)) void loadMethod2(lang).then((file) => alive && setGot({ lang, file }))
    return () => {
      alive = false
    }
  }, [lang])
  return LOADED.get(lang) ?? (got?.lang === lang ? got.file : null)
}
