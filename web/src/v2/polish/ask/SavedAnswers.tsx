// «محفوظاتي»'s third tab «الإجابات» (relay/w1/topics/ask-premium.md B19 item أ; and the offline card's «إجاباتك المحفوظة»,
// item د: ب + أ), read only in a build with VITE_POLISH_ASK=on (v2/reading/Saved.tsx loads it lazily behind the switch):
// the answers kept with «احفظ», each opened in «اسأل» with no connection as it was received, with a delete for each; then
// the recent questions whose answers the device keeps. Nothing here is sent anywhere (ask-store.ts).
import { useEffect, useState } from 'react'
import { useI18n } from '../../../i18n'
import { fmt, numFmt } from '../../../quran/format'
import { navigate } from '../../../quran/route'
import * as S from './ask-store'
import { ASK_PREMIUM_TEXT } from './strings-ask-premium'
import { whenOf } from './when'

function useLists() {
  const read = () => ({ saved: S.loadSaved(), recent: S.loadRecent().filter((k) => k.raw) })
  const [v, setV] = useState(read)
  useEffect(() => {
    const on = () => setV(read())
    window.addEventListener(S.ASK_STORE_EVENT, on)
    return () => window.removeEventListener(S.ASK_STORE_EVENT, on)
  }, [])
  return v
}

/** The tab's label with its count, for Saved.tsx's tabs. */
export function useAnswersLabel(): string {
  const { lang } = useI18n()
  const { saved } = useLists()
  return fmt(ASK_PREMIUM_TEXT[lang].tabAnswers, { n: numFmt(lang)(saved.length) })
}

export default function SavedAnswers() {
  const { lang } = useI18n()
  const s = ASK_PREMIUM_TEXT[lang]
  const { saved, recent } = useLists()
  const now = Date.now()
  const row = (k: S.Kept, remove: boolean) => (
    <div key={k.id} className="rd-saved-row ak-sa-row">
      <button type="button" className="ak-sa-open" onClick={() => S.openInAsk(k, navigate)} data-testid="ak-saved-open">
        <span className="rd-row-title" dir="auto">
          {k.q}
        </span>
        <span className="rd-first">{whenOf(k.at, now, lang, s)}</span>
      </button>
      {remove && (
        <button type="button" className="rd-star" aria-label={`${s.removeAnswer}: ${k.q}`} onClick={() => S.removeSaved(k.id)} data-testid="ak-saved-remove">
          ✕
        </button>
      )}
    </div>
  )
  return (
    <>
      <section className="rd-card rd-saved" aria-label={s.savedLink} data-testid="ak-saved-tab">
        {saved.length === 0 && <p className="rd-empty">{s.emptyAnswers}</p>}
        {saved.map((k) => row(k, true))}
      </section>
      {recent.length > 0 && (
        <section className="rd-card rd-saved" aria-label={s.recentTitle} data-testid="ak-saved-recent">
          <h3 className="ak-sa-h">{s.recentTitle}</h3>
          {recent.map((k) => row(k, false))}
        </section>
      )}
      <p className="rd-privacy">{s.answersNote}</p>
    </>
  )
}
