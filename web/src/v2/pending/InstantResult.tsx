// «ترجمة فورية»'s result (add-ons 0072-add242 §2.4, add243 §5.2): under the Arabic, never in its place, the fixed label
// «ترجمة آلية فورية، غير مراجعة» in the reader's language, the device's translation, and «إخفاء». Each screen places it
// right after the Arabic it translates (the row with the button is above the Arabic). It draws nothing until the button
// (InstantTranslate.tsx, the iPhone app only) has made or found a translation, so on the web and on Android it is never
// seen. Light on purpose: no plugin here, only the shared state (instant-state.ts).
import { useSyncExternalStore } from 'react'
import { useI18n } from '../../i18n'
import { contentDir } from '../lang/served'
import { instantKey } from './instant-cache'
import { instantState, instantVersion, onInstantState, setInstantState } from './instant-state'
import type { PendingType } from './pending-model'
import { PENDING_TR } from './strings'

/** The language the text is translated into: the reader's interface language (a world language's own when chosen). */
export const instantTarget = (lang: string, world?: string | null) => world || lang

/** The result's element id (the button's aria-controls). */
export const resultId = (key: string) => `pt-instant-${key.replace(/[^A-Za-z0-9_-]/g, '-')}`

export const useInstantStates = () => useSyncExternalStore(onInstantState, instantVersion, instantVersion)

/** Under the Arabic: the instant translation with its label and «إخفاء», or the quiet line if it failed. */
export function InstantResult({ type, id }: { type: PendingType; id: string }) {
  const { lang, world } = useI18n()
  useInstantStates()
  const target = instantTarget(lang, world)
  const key = instantKey(type, id, target)
  const st = instantState(key)
  if (!st || lang === 'ar') return null
  const s = PENDING_TR[lang] ?? PENDING_TR.en
  if (st.status === 'failed')
    return (
      <p className="pt-instant-failed" role="status" data-testid="pending-instant-failed">
        {s.instantFailed}
      </p>
    )
  if (st.status !== 'done' || !st.open) return null
  return (
    <div className="pt-instant-result" id={resultId(key)} role="region" aria-label={s.instantNote} data-testid="pending-instant-result" data-type={type}>
      <p className="pt-instant-note">{s.instantNote}</p>
      <div className="pt-instant-text" lang={target} dir={contentDir(target)}>
        {st.lines.map((l, i) => (l.trim() ? <p key={i}>{l}</p> : null))}
      </div>
      <button type="button" className="pt-instant-hide" onClick={() => setInstantState(key, { ...st, open: false })} aria-label={s.instantHideLabel} data-testid="pending-instant-hide">
        {s.instantHide}
      </button>
    </div>
  )
}
