// «ترجمة فورية» (add-ons 0072-add242 §2, add243 §1, §2, §5): the row's main button, registered in the slot of
// instant-slot.ts by instant-boot.ts only in the iPhone app on iOS 18 or later, and drawn only where the device can
// translate the pair (ar → the reader's language; LanguageAvailability, native/ondevice-translate.ts). Elsewhere it
// draws nothing, and the row keeps «ما فهمت؟» and «راسلنا».
//   - InstantButton: in the row above the Arabic. A press translates the Arabic standing in on the device (the system's
//     own download sheet the first time), or shows the translation kept on the device (instant-cache.ts).
//   - InstantResult (./InstantResult.tsx, light, in every build): under the Arabic, never in its place.
// Only the four explanation types reach it (never an ayah or a hadith's own words). Nothing is sent to our server.
import { useEffect, useState } from 'react'
import { useI18n } from '../../i18n'
import { cacheStorage, type KeyValue } from '../../storage/device'
import { knownPair, pairStatus, translateLines, type PairStatus } from '../../native/ondevice-translate'
import { instantKey, readInstant, writeInstant } from './instant-cache'
import { instantState, setInstantState } from './instant-state'
import { instantTarget, resultId, useInstantStates } from './InstantResult'
import type { InstantSlotProps } from './instant-slot'
import { PENDING_TR } from './strings'


/** The pair's status for this open of the app; null until known (nothing drawn meanwhile, so nothing flickers). */
function usePair(target: string): PairStatus | null {
  const [got, setGot] = useState<{ target: string; s: PairStatus } | null>(() => {
    const s = knownPair(target)
    return s ? { target, s } : null
  })
  useEffect(() => {
    let alive = true
    void pairStatus(target).then((s) => alive && setGot({ target, s }))
    return () => {
      alive = false
    }
  }, [target])
  return got?.target === target ? got.s : null
}

/** What a press does: the kept translation if any, else the device's. Exported for the tests. */
export async function pressInstant(key: string, text: string, target: string, kv: KeyValue = cacheStorage) {
  const now = instantState(key)
  if (now?.status === 'busy') return
  if (now?.status === 'done') return setInstantState(key, { ...now, open: true })
  const kept = readInstant(kv, key, text)
  if (kept) return setInstantState(key, { status: 'done', lines: kept, open: true })
  setInstantState(key, { status: 'busy', lines: [], open: false })
  try {
    const lines = await translateLines(text.split('\n'), target)
    writeInstant(kv, key, text, lines)
    setInstantState(key, { status: 'done', lines, open: true })
  } catch (e) {
    // The person closed the system's download sheet: back to the button, quietly. Anything else: one quiet line.
    const code = (e as { code?: string } | null)?.code
    setInstantState(key, code === 'cancelled' ? null : { status: 'failed', lines: [], open: false })
  }
}

export function InstantButton({ type, id, text, lang }: InstantSlotProps) {
  const { world } = useI18n()
  const target = instantTarget(lang, world)
  const s = PENDING_TR[lang as keyof typeof PENDING_TR] ?? PENDING_TR.en
  const pair = usePair(target)
  useInstantStates()
  if (lang === 'ar' || !text.trim() || (pair !== 'installed' && pair !== 'supported')) return null
  const key = instantKey(type, id, target)
  const st = instantState(key)
  const busy = st?.status === 'busy'
  return (
    <button
      type="button"
      className="pt-instant"
      onClick={() => void pressInstant(key, text, target)}
      aria-label={busy ? s.instantBusy : s.instantLabel}
      aria-busy={busy || undefined}
      aria-expanded={st?.status === 'done' ? st.open : false}
      aria-controls={resultId(key)}
      disabled={busy}
      data-testid="pending-instant"
    >
      {busy ? s.instantBusy : s.instant}
    </button>
  )
}
