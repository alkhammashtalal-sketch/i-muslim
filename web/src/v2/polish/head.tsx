// One header row for the daily tools (design-audit-1.md G1 #6, behind VITE_POLISH_G1): «الأذكار», «التسبيح», «أسماء الله»
// and «كلمة كلمة» showed the app's bar («مسلم», the language, the settings) and under it their own (back and title), two
// headers one over the other. With the switch on the app's bar is not drawn on these pages (App.tsx), and this row holds
// both: the back button and the title at the start, the language and the settings at the end, 52 px over the status bar
// (polish-g1.css .polish-head). The language and the settings are the app's own (App.tsx mhHeader, the header the home's
// hero already takes), given through ShellHeadContext, so nothing of their behaviour is copied here. Both App.tsx and
// ToolParts.tsx read this file lazily, and only in a build with VITE_POLISH_G1=on.
import { createContext, useContext, type ReactNode } from 'react'
import { IconChevronBack, IconSliders } from '../../components/Icons'
import { useI18n } from '../../i18n'
import { useOwnOfflineLine } from '../../offline-line/own'
import { useOnline } from '../../quran/recitation'
import { navigate } from '../../quran/route'
import { IcGlobeSmall } from '../lang/icons'

export type ShellHead = { onLang: () => void; onSettings: () => void; langLabel: ReactNode; langAria: string; settingsAria: string }

/** The app's language and settings buttons for a page that draws its own header row (App.tsx provides it). */
export const ShellHeadContext = /* @__PURE__ */ createContext<ShellHead | null>(null)

/** The provider, read lazily by App.tsx with this file (so the context is one and the same with PolishToolHead's). */
export const ShellHeadProvider = ({ value, children }: { value: ShellHead; children: ReactNode }) => <ShellHeadContext.Provider value={value}>{children}</ShellHeadContext.Provider>

export function PolishToolHead({ title, sub }: { title: string; sub?: string }) {
  const head = useContext(ShellHeadContext)
  const { t } = useI18n()
  // the app's strip «no connection», under this row: it is drawn from the screen's top edge and lay over the strip
  const online = useOnline()
  useOwnOfflineLine()
  return (
    <>
      <header className="polish-head" data-testid="polish-head">
        <div className="ph-start">
          <button type="button" className="v2-icon-btn ph-back" aria-label={t.back} onClick={() => (history.length > 1 ? history.back() : navigate('/'))}>
            <IconChevronBack />
          </button>
          <h1 className="ph-title">{title}</h1>
        </div>
        {head && (
          // `v2-actions`: the settings button where the tests and the audit look for the app bar's (e2e/helpers/look.ts)
          <div className="ph-end v2-actions">
            <button type="button" className="v2-lang-pill" onClick={head.onLang} aria-label={head.langAria}>
              <IcGlobeSmall />
              {/* hidden (the globe alone, its name kept for the screen reader) when the title needs the room: start.ts */}
              <span className="ph-lang-label">{head.langLabel}</span>
            </button>
            <button type="button" className="v2-icon-btn" onClick={head.onSettings} aria-label={head.settingsAria} aria-haspopup="dialog">
              <IconSliders />
            </button>
          </div>
        )}
      </header>
      {!online && (
        <div className="banner banner-offline" role="status">
          {t.offline}
        </div>
      )}
      {/* 8 from the strip */}
      {sub && (
        <p className="tool-head-sub polish-sub" style={online ? undefined : { marginTop: 8 }}>
          {sub}
        </p>
      )}
    </>
  )
}
