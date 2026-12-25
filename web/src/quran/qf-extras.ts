import { useEffect, useState } from 'react'
import { api } from '../api/base'

// Quran Foundation's extras (add-on 0072-add71): the ten reciters and the QCF V2 pages, each shown only while our
// server says so (GET /api/qf/extras; worker/src/qf-extras.ts, the flag QF_EXTRAS). The app never calls Quran
// Foundation itself and holds no key. Asked lazily, never at launch: by the reciters' list, the reciter picker, a saved
// QF reciter, the downloads, or «صفحة» with the QCF fonts in the app. A 404 (the flag off, the default) or no
// connection: nothing changes anywhere. A fault of the server is no «off» either (worker/src/qf-extras.ts: 503 where its
// keys are missing): the prints' downloads went for the whole visit after one 429.

/** `wbw`: the word meanings in Persian and Tamil are served (worker/src/qf-wbw.ts, flag QF_WBW), for the sources page. */
export type QfExtras = { reciters: boolean; pages: boolean; sync: boolean; wbw: boolean }
const NONE: QfExtras = { reciters: false, pages: false, sync: false, wbw: false }
let status: Promise<QfExtras> | null = null
let known: QfExtras | null = null
const listeners = new Set<() => void>()

export function getQfExtras(): Promise<QfExtras> {
  status ??= fetch(api('/api/qf/extras'))
    .then(async (r) => {
      // What the server says (a 404 with the flag off): known. No connection, or a fault of its own (429, 5xx): unknown, asked
      // again next time. Its body is read whatever it is: an answer left unread stays an open request until the browser clears it.
      const body = (await r.json().catch(() => null)) as Partial<QfExtras> | null
      if (!r.ok && r.status !== 404) {
        status = null
        return NONE
      }
      const j = r.ok ? body : null
      const v: QfExtras = { reciters: j?.reciters === true, pages: j?.pages === true, sync: j?.sync === true, wbw: j?.wbw === true }
      known = v
      for (const f of listeners) f()
      return v
    })
    .catch(() => {
      status = null
      return NONE
    })
  return status
}

/** The extras as last known (NONE before the first answer); asks once when `ask`. */
export function useQfExtras(ask = true): QfExtras {
  const [v, setV] = useState<QfExtras>(known ?? NONE)
  useEffect(() => {
    const f = () => setV(known ?? NONE)
    listeners.add(f)
    if (ask) void getQfExtras()
    return () => void listeners.delete(f)
  }, [ask])
  return v
}

/** The extras' last answer, or null before the first. */
export const knownQfExtras = () => known
