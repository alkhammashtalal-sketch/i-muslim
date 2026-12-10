import type { ReactNode } from 'react'
import { BrandMarks } from '../../components/BrandMarks'
import { useI18n } from '../../i18n'
import { DraftMtNote } from '../../anylang/DraftMtNote'
import { navigate } from '../../quran/route'
import { ShortcutsSlot } from '../daily/shortcuts/Shortcuts'
import { DayCards } from './DayCard'
import { YourDay, YourDayFoot } from './yourday/YourDay'
import { HOME } from './strings'
import './home.css'
import { numFmt } from '../../quran/format'
import { SHAMSA_SRC } from '../daily/names/NameCard'
import { ChevronNext, WSky } from './wcard/WCard'
function IconQuran() {
  return (
    <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M12 6.5C10 5 7 4.6 4 5v13c3-.4 6 0 8 1.5 2-1.5 5-1.9 8-1.5V5c-3-.4-6 0-8 1.5Z" />
      <path d="M12 6.5V19" />
    </svg>
  )
}
function IconBooks() {
  return (
    <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M5 4.5h3.2v15H5z" />
      <path d="M10.4 4.5h3.2v15h-3.2z" />
      <path d="m15.6 5.6 3.1-.8 3 14.5-3.1.8z" transform="translate(-1.6 .2)" />
    </svg>
  )
}

const lines = (s: string) =>
  s.split('\n').flatMap((x, k) => (k ? [<br key={k} />, x] : [x]))

/** (Add-on 0072-add161 §2: the sections under the date card are «يومك»'s cards, yourday/YourDay.tsx.)
 *  The second version's home page under «اسأل» (V2 §1, c01): the day's three cards (the date, «آية اليوم»,
 *  «حديث اليوم»; reply 0071 §3, a prototype), then the section cards. The question
 *  box (AskCard) and the next-prayer line above it are placed by App.tsx, at a fixed place in the scroll area, so the
 *  box's voice session survives the step into a conversation. The daily grid (part D) follows the card. Talal's marks
 *  stay at the foot (CLAUDE.md §8). */
export function Home({ onStarter, children }: { onStarter: () => void; children?: ReactNode }) {
  const { t, lang, world } = useI18n()
  const s = HOME[lang]
  // «جديد على الإسلام؟» and «ابدأ من هنا»: the string's own two lines
  const starter = s.starterTitle.split('\n')
  return (
    <div className="v2-home">
      <DraftMtNote code={world} />
      <ShortcutsSlot at="cards" />
      <DayCards />
      {/* «يومك» as cards in the reader's order (add-on 0072-add161 §2): by default the page as it was. */}
      <YourDay />
      <div className="home-sections">
        {/* «مسار البداية» (add-on 0072-add220 §3): one composition on the lapis, the stars of seed 41 off the text and
            the shamsa; the text at the reading's start, the shamsa with «١٠» at its end, nothing over another. */}
        <button type="button" className="wc wc-starter" onClick={onStarter} aria-haspopup="dialog" data-testid="home-starter">
          <WSky
            as="span"
            seed={41}
            clear={[
              { x: 0, y: 0, w: 0.62, h: 1 },
              { x: 0.6, y: 0, w: 0.4, h: 1, oval: true },
            ]}
            className="wc-startersky"
          >
            <span className="wc-starter-in">
              <span className="wc-starter-tx">
                <span className="wc-skyline">{s.starterSub}</span>
                <span className="wc-skytitle wc-starter-title">{starter[0]}</span>
                {starter[1] && (
                  <span className="wc-starter-go">
                    {starter[1]}
                    <ChevronNext />
                  </span>
                )}
              </span>
              <span className="wc-starter-shamsa" aria-hidden="true">
                <img src={SHAMSA_SRC} alt="" width={660} height={660} decoding="async" draggable={false} />
                <span>{numFmt(lang)(10)}</span>
              </span>
            </span>
          </WSky>
        </button>
        <a className="home-tile" href="/quran" onClick={(e) => (e.preventDefault(), navigate('/quran'))}>
          <span className="tile-glow tint-blue" aria-hidden="true" />
          <span className="tile-in is-row">
            <span className="tile-title">{lines(s.quran)}</span>
            <span className="tile-icon">
              <IconQuran />
            </span>
          </span>
        </a>
        <a className="home-tile" href="/books" onClick={(e) => (e.preventDefault(), navigate('/books'))}>
          <span className="tile-glow tint-green" aria-hidden="true" />
          <span className="tile-in is-row">
            {/* «المكتبة»: the tile opens every book the app quotes since library-34 (fixes-34, fix 3), named by the app's own
                32-language word for it (t.navLibrary), so no new translation */}
            <span className="tile-title">{t.navLibrary}</span>
            <span className="tile-icon">
              <IconBooks />
            </span>
          </span>
        </a>
      </div>
      {children}
      {/* «+ أضف كرتًا» (add-on 0072-add163 §1.2): the one thing added for a reader who never arranges. */}
      <YourDayFoot />
      {/* The disclosure the composer carried on the first version's welcome page (not a mufti; AI-assisted). */}
      <p className="footer-line home-footer">{t.footer}</p>
      <BrandMarks place="welcome" />
    </div>
  )
}
