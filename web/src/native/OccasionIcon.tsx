// The one question of «أيقونة المناسبات» (occasion-icon.ts), and what follows it: mounted by App.tsx in the apps only. Asked when the home
// page is at rest, three seconds after it settles, never under a reading, a question or another page, nor round a prayer's
// time, nor on the day the app was installed; and once: both answers are kept. The page is «يتوفر إصدار جديد»'s own, approved (v2/update/update.css): the medallion with the icon in its paper disc
// (larger: it is what is asked about), the title, one text, one filled button, and the other answer as words under it (Android's back button is that answer).
import { useCallback, useEffect, useRef, useState } from 'react'
import { langDir } from '../../../shared/langs'
import { isLang } from '../i18n'
import { quietNow } from '../occasions/occasion-store'
import { useDaySky } from '../v2/daily/day-clock'
import { lightOf } from '../v2/home/wcard/wcard-model'
import { useOccasionArt } from '../v2/occasions-art/look'
import { useInk } from '../v2/use-ink'
import { OCC_ICONS, type OccIconId } from './app-icon'
import { followOccasion, wishIcon } from './occasion-icon'
import { OCC_ICON_TEXT } from './occasion-icon-strings'
import { isAndroid } from './platform'
import { OVER, useClockOver } from './status-bar'
import '../v2/update/update.css'
import './occasion-icon.css'

const SETTLE_MS = 3_000
/** Where the phone refused the change, or a prayer's time was near: a minute on, the home still at rest. Three refusals, and it waits for the next opening. */
const AGAIN_MS = 60_000
const REFUSALS = 3
const INK_FRAMES = { '.up-btn': 'both', '.up-later': 'both' } as const

export function OccasionIconPage({ icon, lang, onAnswer }: { icon: OccIconId; lang: string; onAnswer: (yes: boolean) => void }) {
  const t = OCC_ICON_TEXT[isLang(lang) ? lang : 'en']
  const night = lightOf(useDaySky().state) === 'night'
  const [past, setPast] = useState(false)
  useClockOver(past && !night ? 'paper' : 'night', OVER.layer, night ? 'night' : 'paper')
  const ink = useInk(false, INK_FRAMES as never)
  const page = useRef<HTMLDivElement | null>(null)
  useEffect(() => page.current?.focus(), [])
  const root = useCallback(
    (el: HTMLDivElement | null) => {
      page.current = el
      ink(el)
    },
    [ink],
  )
  return (
    <div
      className={`up-page oi-page${night ? ' is-night' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="oi-title"
      aria-describedby="oi-text"
      lang={lang}
      dir={langDir(lang)}
      data-testid="occasion-icon"
      data-icon={icon}
      tabIndex={-1}
      ref={root}
      onScroll={(e) => {
        const p = e.currentTarget
        setPast(p.scrollTop > (p.firstElementChild as HTMLElement).offsetHeight - 34)
      }}
    >
      <div className="up-medal" aria-hidden="true">
        <img className="up-medal-art" src="/art/medallion.png" alt="" />
        <img className="up-icon" src={OCC_ICONS.find((i) => i.id === icon)!.thumb} alt="" />
      </div>
      <div className="up-rule" aria-hidden="true" />
      <div className="up-body">
        <main className="up-main">
          <h1 id="oi-title" className="up-title">
            {t[icon]}
          </h1>
          <div id="oi-text">
            <p className="up-must">{t.text}</p>
            {isAndroid() && <p className="up-must">{t.noteAndroid}</p>}
          </div>
          <div className="up-acts">
            <button type="button" className="up-btn" onClick={() => onAnswer(true)} data-testid="occasion-icon-yes">
              <span>{t.yes}</span>
            </button>
            <button type="button" className="up-later" onClick={() => onAnswer(false)} data-testid="occasion-icon-no">
              <span>{t.no}</span>
            </button>
          </div>
        </main>
      </div>
    </div>
  )
}

export default function OccasionIcon({ lang, atRest }: { lang: string; atRest: boolean }) {
  const art = useOccasionArt()
  const occ: OccIconId | null = !art ? null : art.set === 'ramadan' ? 'ramadan' : 'eid'
  const [ask, setAsk] = useState<OccIconId | null>(null)
  const [back, setBack] = useState(0)
  useEffect(() => {
    const f = () => document.visibilityState === 'visible' && setBack((n) => n + 1)
    document.addEventListener('visibilitychange', f)
    return () => document.removeEventListener('visibilitychange', f)
  }, [])
  useEffect(() => {
    if (!atRest || ask) return
    let alive = true
    let refused = 0
    let timer = setTimeout(look, SETTLE_MS)
    function look() {
      if (!alive || document.visibilityState !== 'visible') return
      // another page over the home (a new version's, a permission's): after it
      if (document.querySelector('[aria-modal="true"]')) {
        timer = setTimeout(look, SETTLE_MS)
        return
      }
      // round a prayer's time neither the question nor the phone's own notice of a change: after it
      if (quietNow()) {
        timer = setTimeout(look, AGAIN_MS)
        return
      }
      void followOccasion(occ).then((r) => {
        if (!alive || !r) return
        if (r !== 'refused') setAsk(r)
        else if (++refused < REFUSALS) timer = setTimeout(look, AGAIN_MS)
      })
    }
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [atRest, occ, ask, back])
  if (!ask || !occ) return null
  return (
    <OccasionIconPage
      // (left open from Ramadan into the Eid: the Eid's own)
      icon={occ}
      lang={lang}
      onAnswer={(yes) => {
        setAsk(null)
        void wishIcon(yes, occ)
      }}
    />
  )
}
