// The settings' rows of «اسأل» (relay/w1/topics/ask-premium.md B19 items ب and د; components/Sheets.tsx loads this lazily in
// a build with VITE_POLISH_ASK=on only): «احفظ أسئلتي الأخيرة على جهازي» (on by default; turning it off erases the list and
// stops it) and «أعد السؤال تلقائيًا» (on by default; a question left without a reply asked again once, when the
// connection is back, while the app is open). The settings' own switch (`.switch`), nothing sent anywhere.
import { useEffect, useId, useState } from 'react'
import { useI18n } from '../../../i18n'
import * as S from './ask-store'
import { ASK_PREMIUM_TEXT } from './strings-ask-premium'

export default function AskSettings() {
  const { lang } = useI18n()
  const s = ASK_PREMIUM_TEXT[lang]
  const id = useId()
  const [prefs, setPrefs] = useState(() => S.loadAskPrefs())
  useEffect(() => {
    const on = () => setPrefs(S.loadAskPrefs())
    window.addEventListener(S.ASK_STORE_EVENT, on)
    return () => window.removeEventListener(S.ASK_STORE_EVENT, on)
  }, [])
  const set = (p: S.AskPrefs) => {
    S.saveAskPrefs(p)
    setPrefs(p)
  }
  return (
    <div className="section" data-testid="ak-settings-rows">
      <div className="row">
        <span className="row-label" id={`${id}-k`}>
          {s.setKeep}
        </span>
        <span className="switch-wrap">
          <button type="button" role="switch" className="switch" aria-checked={prefs.keepRecent} aria-labelledby={`${id}-k`} aria-describedby={`${id}-kh`} onClick={() => set({ ...prefs, keepRecent: !prefs.keepRecent })} data-testid="ak-set-keep" />
        </span>
      </div>
      <p className="small" id={`${id}-kh`}>
        {s.setKeepHint}
      </p>
      <div className="row">
        <span className="row-label" id={`${id}-r`}>
          {s.autoRetry}
        </span>
        <span className="switch-wrap">
          <button type="button" role="switch" className="switch" aria-checked={prefs.autoRetry} aria-labelledby={`${id}-r`} aria-describedby={`${id}-rh`} onClick={() => set({ ...prefs, autoRetry: !prefs.autoRetry })} data-testid="ak-set-retry" />
        </span>
      </div>
      <p className="small" id={`${id}-rh`}>
        {s.autoRetryNote}
      </p>
    </div>
  )
}
