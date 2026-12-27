// «يتوفر إصدار جديد» (Talal 10 Dec 14:36; relay/w1/topics/update-prompt.md §(ب); the boards approved by the
// coordinator on 10 Dec at night: relay/w1/0072-review-queue/update-prompt/boards/). A whole page in the app's own
// identity: the medallion (art/medallion.png) whole across the top with the app's icon in its paper disc, a gold double
// rule, and the reading page under it in the light of its time (CLAUDE.md §8: paper warmed by the hour by day,
// paper-light.ts; lapis and stars by night). The title, the version in the language's digits, «ما الجديد» from the
// server in the reader's language alone (none in it: the title and the buttons only), one filled «حدّث الآن» that opens
// the store's page, and «لاحقًا» as words under it; the mandatory kind has no «لاحقًا» and one calm line instead. The
// framed words centred by their ink (use-ink.ts). Mounted by App.tsx in the apps only; it asks the server only once the
// home page is at rest, and never before the first screen (update-check.ts decides; the rules in update-rules.ts).
import { useCallback, useEffect, useRef, useState } from 'react'
import { langDir } from '../../../../shared/langs'
import { lightOf, type Light } from '../home/wcard/wcard-model'
import { useDaySky } from '../daily/day-clock'
import { paperLightLayers } from '../daily/names/paper-light'
import { useInk } from '../use-ink'
import { OVER, useClockOver } from '../../native/status-bar'
import { checkUpdate, markLater, markShown, openStore } from '../../native/update-check'
import { notesFor, type AppVersionReply } from '../../native/update-rules'
import { UPDATE_TEXT } from './update-strings'
import { versionText } from './version-text'
import './update.css'

export type Shown = { kind: 'normal' | 'mandatory'; version: string; store: string; notes: string[] }

const ASK_EVERY_MS = 6 * 3_600_000
const INK_FRAMES = { '.up-btn': 'both', '.up-later': 'both' } as const

/** The night's stars, in the first and the last 5 % of the width alone: the notes' text scrolls, and no star stands
 *  behind a letter (the council of 24 Dec 2026, item 1; the board had three of them across the gap above the button). */
const STARS: [number, number, number, number][] = [
  [4, 22, 1.6, 0.7],
  [95, 30, 1.2, 0.55],
  [3, 58, 2.2, 0.9],
  [96, 64, 1.6, 0.7],
  [4, 76, 1.2, 0.55],
  [96, 47, 1.6, 0.9],
  [3, 41, 1.2, 0.7],
  [96, 86, 2.2, 0.7],
]

/** `light`: the hour's light for the approval shots only (update-shot.tsx, TEST builds); the app passes none, and the
 *  screen takes the light of its time. */
export function UpdateScreen({ shown, lang, light: shotLight, onLater, onUpdate }: { shown: Shown; lang: string; light?: Light; onLater: () => void; onUpdate: () => void }) {
  const t = UPDATE_TEXT[lang as keyof typeof UPDATE_TEXT] ?? UPDATE_TEXT.en
  const dir = langDir(lang)
  const sky = useDaySky()
  const light = shotLight ?? lightOf(sky.state)
  const night = light === 'night'
  // the phone's clock over the medallion's lapis; by day dark once the page has moved past it to the paper
  const [past, setPast] = useState(false)
  useClockOver(past && !night ? 'paper' : 'night', OVER.layer, night ? 'night' : 'paper')
  const ink = useInk(false, INK_FRAMES as never)
  // the dialog itself takes the focus (VoiceOver starts at its title), not the button, so no ring is drawn on it
  const page = useRef<HTMLDivElement | null>(null)
  useEffect(() => page.current?.focus(), [])
  const root = useCallback(
    (el: HTMLDivElement | null) => {
      page.current = el
      ink(el)
    },
    [ink],
  )
  const k = (typeof window !== 'undefined' ? Math.min(window.innerWidth, 600) : 390) / 328
  const layers = night ? [] : paperLightLayers(light, k, dir === 'rtl')
  return (
    <div
      className={`up-page${night ? ' is-night' : ''}${shown.kind === 'mandatory' ? ' is-must' : ''}`}
      // (Android's back button asks for this page before all else, and is its «لاحقًا»: native/android/back.ts)
      role="dialog"
      aria-modal="true"
      aria-labelledby="up-title"
      lang={lang}
      dir={dir}
      data-light={light}
      data-testid="update-prompt"
      data-kind={shown.kind}
      tabIndex={-1}
      ref={root}
      onScroll={(e) => {
        const page = e.currentTarget
        setPast(page.scrollTop > (page.firstElementChild as HTMLElement).offsetHeight - 34)
      }}
    >
      <div className="up-medal" aria-hidden="true">
        <img className="up-medal-art" src="/art/medallion.png" alt="" />
        <img className="up-icon" src="/art/app-icon-320.png" alt="" />
      </div>
      <div className="up-rule" aria-hidden="true" />
      <div className="up-body">
        {layers.map((l, i) => (
          <i key={i} className="up-light" style={{ background: l.background, mixBlendMode: l.blend }} aria-hidden="true" />
        ))}
        {night &&
          STARS.map(([x, y, r, o], i) => (
            <svg key={i} className="up-star" style={{ left: `${x}%`, top: `${y}%`, width: r * 4, height: r * 4, opacity: o }} viewBox="-4 -4 8 8" aria-hidden="true">
              <path d="M0-4L.9-.9 4 0 .9.9 0 4-.9.9-4 0-.9-.9Z" />
            </svg>
          ))}
        <main className="up-main">
          <h1 id="up-title" className="up-title">
            {t.title}
          </h1>
          <p className="up-version">{t.version.replace('{v}', versionText(shown.version, lang))}</p>
          {shown.notes.length > 0 && (
            <ul className="up-notes">
              {shown.notes.map((n, i) => (
                <li key={i}>{n}</li>
              ))}
            </ul>
          )}
          {shown.kind === 'mandatory' && <p className="up-must">{t.must}</p>}
          <div className="up-acts">
            <button type="button" className="up-btn" onClick={onUpdate} data-testid="update-now">
              <span>{t.update}</span>
            </button>
            {shown.kind === 'normal' && (
              <button type="button" className="up-later" onClick={onLater} data-testid="update-later">
                <span>{t.later}</span>
              </button>
            )}
          </div>
        </main>
      </div>
    </div>
  )
}

/** The screen in the app: asked once the home page has been at rest a moment (and again when the app comes back to the
 *  foreground), shown when update-check.ts says so. «لاحقًا» and «حدّث الآن» both close a normal one; a mandatory one
 *  stays until the app is updated. */
export default function UpdatePrompt({ lang, atRest, online }: { lang: string; atRest: boolean; online: boolean }) {
  const [shown, setShown] = useState<Shown | null>(null)
  const rest = useRef(atRest)
  const net = useRef(online)
  // asked at most once in six hours of a session (a return home does not ask the server again)
  const asked = useRef(0)
  useEffect(() => {
    rest.current = atRest
    net.current = online
  }, [atRest, online])
  useEffect(() => {
    if (!atRest || !online || shown || Date.now() - asked.current < ASK_EVERY_MS) return
    let alive = true
    // a moment after the home page settles: nothing at launch waits for it, and a page opened right away wins
    const timer = setTimeout(() => {
      asked.current = Date.now()
      void checkUpdate(
        () => rest.current,
        () => net.current,
      ).then((d) => {
        if (!alive || !d.show || !rest.current) return
        // another page came over the home meanwhile (the occasion's icon, a permission): a normal one waits until the home page is at
        // rest again
        if (d.show === 'normal' && document.querySelector('[aria-modal="true"]')) {
          asked.current = 0
          return
        }
        const reply = d.reply as AppVersionReply
        if (d.show === 'normal') markShown(d.version)
        setShown({ kind: d.show, version: d.version, store: d.store, notes: notesFor(reply, d.version, lang) })
      })
    }, 2_500)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [atRest, online, shown, lang])
  if (!shown) return null
  return (
    <UpdateScreen
      shown={shown}
      lang={lang}
      onLater={() => {
        markLater()
        setShown(null)
      }}
      onUpdate={() => {
        void openStore(shown.store)
        if (shown.kind === 'normal') setShown(null)
      }}
    />
  )
}
