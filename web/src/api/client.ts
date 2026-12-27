import type { AskRequest, AskResponse, Lang, PassageResponse, PendingResponse, ReportRequest } from '../../../shared/api'
import { api } from './base'
import { noteAskTrouble } from '../native/review'
import { deviceStorage } from '../storage/device'

// Production talks to the Worker. Demo data exists only for local development (VITE_ASK_MODE=mock) and is
// loaded through a dynamic import that the production build removes.
export const USE_MOCK: boolean = __ASK_MOCK__

export const ALIFTA_URL = 'https://www.alifta.gov.sa'

export type DemoKind = 'answer' | 'referral' | 'abstain' | 'rate' | 'cap' | 'server'

export class NetworkError extends Error {}

/** A signal that aborts after `ms`: AbortSignal.timeout where the engine has it (Safari 16, Chrome 103), else the same
 *  by a controller and a timer. The app's iOS target is 15.0, where AbortSignal.timeout is missing and every question
 *  failed («اسأل»; add-on 0072-add152 §4). The Android build's polyfill (webview74-polyfills.js) stays as it is. */
export function timeoutSignal(ms: number): AbortSignal {
  if (typeof AbortSignal.timeout === 'function') return AbortSignal.timeout(ms)
  const c = new AbortController()
  setTimeout(() => c.abort(new DOMException('The operation timed out.', 'TimeoutError')), ms)
  return c.signal
}

const ASK_TIMEOUT_MS = 45_000

// Questions in review (add-ons 0071-add3 §1 and 0071-add4 §3; worker/src/queue.ts): the server keeps each with an id until
// its answer is made, and the answer for a week. Their ids stay on this device until the answers come, so leaving the
// screen, closing the app or losing the connection loses nothing: the app asks by the id when it is back. Each poll waits
// on the server for the answer (up to POLL_WAIT_MS); a poll that fails is tried again with growing waits, in silence.
// Nothing here is shown as waiting: no place in line, no time. But not without end: REVIEW_MAX_MS after it was asked a question
// the server still has no answer for ends as an error of ours, with the button to ask again, whatever server answers; the line
// «أراجع النصوص المطابقة…» stood for a week over a model that was gone (the independent review of 27 December 2026).
const PENDING_KEY = 'ask.pending'
const PENDING_KEEP_MS = 7 * 86_400_000
const POLL_WAIT_MS = 20_000
/** Half an hour: longer than the line a full server has ever made (a question behind 130 others waited 17 minutes on the
 *  real queue under a still clock), or a live question would be dropped here and asked twice there. */
export const REVIEW_MAX_MS = 30 * 60_000
export type PendingAsk = { id: string; q: string; at: number }

/** The questions of this device still in review, oldest first. */
export function pendingAsks(): PendingAsk[] {
  try {
    const all = JSON.parse(deviceStorage.getItem(PENDING_KEY) ?? '[]') as PendingAsk[]
    return Array.isArray(all) ? all.filter((p) => p && typeof p.id === 'string' && typeof p.q === 'string' && p.at > Date.now() - PENDING_KEEP_MS) : []
  } catch {
    return []
  }
}
function savePending(all: PendingAsk[]) {
  try {
    if (all.length) deviceStorage.setItem(PENDING_KEY, JSON.stringify(all))
    else deviceStorage.removeItem(PENDING_KEY)
  } catch {
    // A private window: the answer still comes while the app is open.
  }
}
const keepPending = (p: PendingAsk) => savePending([...pendingAsks().filter((x) => x.id !== p.id), p])
const dropPending = (id: string) => savePending(pendingAsks().filter((x) => x.id !== id))

/** The answer of a question in review, by its id: final once the server has made it (a 404: the id is past its week), or once it has
 *  none after REVIEW_MAX_MS. Without a connection the app goes on asking, as long as it is open: the answer may be there. */
export async function awaitAnswer(id: string): Promise<AskResponse> {
  noteAskTrouble() // a question in review is a wait
  const asked = pendingAsks().find((p) => p.id === id)?.at ?? Date.now()
  const none = (): AskResponse => {
    dropPending(id)
    return { type: 'error', code: 'server', message: '' }
  }
  for (let fails = 0, silent = 0; ; ) {
    const began = Date.now()
    try {
      const res = await fetch(api(`/api/ask/job/${encodeURIComponent(id)}?wait=${POLL_WAIT_MS}`), {
        cache: 'no-store',
        signal: timeoutSignal(POLL_WAIT_MS + 15_000),
      })
      if (res.status === 404) return none()
      const body = (await res.json()) as AskResponse | PendingResponse
      if (body && typeof body === 'object' && 'type' in body) {
        if (body.type === 'pending') {
          if (Date.now() - asked >= REVIEW_MAX_MS) return none()
          fails = silent = 0
          continue
        }
        dropPending(id)
        return body
      }
    } catch {
      // No connection, or an answer that did not arrive whole: asked again below.
    }
    fails++
    const wait = Math.min(1000 * 2 ** Math.min(fails - 1, 4), 15_000)
    // (the polls' own time, not the clock's: a phone asleep with the app behind has asked nothing)
    if (navigator.onLine !== false && (silent += wait + Math.min(Date.now() - began, POLL_WAIT_MS + 15_000)) >= REVIEW_MAX_MS) return none()
    await new Promise((r) => setTimeout(r, wait))
  }
}

/** An answer slower than this is a wait: no rating is asked after it (add-on 0072-add26 §5, native/review.ts). */
const ASK_SLOW_MS = 8_000

/** `onStage`: told 'review' when the search is done and the texts are in review (the question waits for the model).
 *  An error, a wait in review or a slow answer is noted for the rating's rules (only inside the app). */
export async function ask(req: AskRequest, demo?: DemoKind, onStage?: (stage: 'review') => void): Promise<AskResponse> {
  const started = Date.now()
  let fine = false
  try {
    const res = await askOnce(req, demo, (stage) => {
      noteAskTrouble()
      onStage?.(stage)
    })
    fine = res.type !== 'error'
    return res
  } finally {
    if (!fine || Date.now() - started > ASK_SLOW_MS) noteAskTrouble()
  }
}

async function askOnce(req: AskRequest, demo?: DemoKind, onStage?: (stage: 'review') => void): Promise<AskResponse> {
  if (__ASK_MOCK__) {
    const m = await import('../mock/client')
    try {
      return await m.mockAsk(req, demo)
    } catch {
      throw new NetworkError('demo')
    }
  }
  let res: Response
  try {
    res = await fetch(api('/api/ask'), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      // canWait: this app knows «in review» and asks by the id. v 2: it draws a disputed matter as an answer card with its
      // fatwas (add-on 0072-add157 §4.1).
      body: JSON.stringify({ ...req, canWait: true, v: 2 }),
      signal: timeoutSignal(ASK_TIMEOUT_MS),
    })
  } catch {
    throw new NetworkError('fetch failed')
  }
  // The Worker answers every outcome (also 400/429/500/503) with an AskResponse body, or «in review» with an id.
  let body: AskResponse | PendingResponse | null = null
  try {
    body = (await res.json()) as AskResponse | PendingResponse
  } catch {
    // fall through
  }
  if (!body || typeof body !== 'object' || !('type' in body)) return { type: 'error', code: 'server', message: '' }
  if (body.type !== 'pending') return body
  keepPending({ id: body.id, q: req.q, at: Date.now() })
  onStage?.('review')
  return awaitAnswer(body.id)
}

export async function getPassage(id: string, lang: Lang): Promise<PassageResponse | null> {
  if (__ASK_MOCK__) return (await import('../mock/client')).getMockPassage(id, lang)
  try {
    const res = await fetch(api(`/api/passage/${encodeURIComponent(id)}`))
    return res.ok ? ((await res.json()) as PassageResponse) : null
  } catch {
    return null
  }
}

/** Throws when the report could not be delivered, so the sheet can say so instead of thanking. */
export async function sendReport(report: ReportRequest): Promise<void> {
  if (__ASK_MOCK__) {
    await new Promise((r) => setTimeout(r, 400))
    return
  }
  const res = await fetch(api('/api/report'), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(report),
  })
  if (!res.ok) throw new Error(`report failed: ${res.status}`)
}
