// The home's states around the sky (add-on 0072-add220 §5.3, add223 «States»): offline, loading, and the still frame.
// - Offline: the chip «أنت بلا اتصال، والمعروض محفوظ على جهازك» in the sky; for the cards that need the network, a quiet
//   line «يظهر وحده حين يعود الاتصال بالإنترنت.» (OfflineNote, for the cards' own files to use), and they refresh
//   themselves when the connection returns (useOnline changes, their data is asked again).
// - Loading: skeletons with a light shimmer, still under reduced motion (sky-full.css).
// - The still frame (add220 §4 «Fallbacks»): reduced motion, the reader's data saver, or a battery low and not charging
//   (where the web view tells it). No WebGL2 is the glass's own (glass.ts).
import { useEffect, useState } from 'react'
import type { Lang } from '../../../../../../shared/api'
import { SKY_TEXT } from '../strings'
import { lowPower } from './model'

export const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

export function useOnline() {
  const [online, setOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine !== false)
  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])
  return online
}

type Battery = { level: number; charging: boolean; addEventListener(t: string, f: () => void): void; removeEventListener(t: string, f: () => void): void }

/** Whether the sky stays a still frame now (reduced motion or low power); follows their changes. */
export function useStill() {
  const [reduced, setReduced] = useState(reducedMotion)
  const [low, setLow] = useState(false)
  useEffect(() => {
    if (typeof matchMedia !== 'function') return
    const m = matchMedia('(prefers-reduced-motion: reduce)')
    const f = () => setReduced(m.matches)
    m.addEventListener?.('change', f)
    return () => m.removeEventListener?.('change', f)
  }, [])
  useEffect(() => {
    const nav = navigator as Navigator & { getBattery?: () => Promise<Battery>; connection?: { saveData?: boolean } }
    const save = !!nav.connection?.saveData
    setLow(lowPower(null, save))
    if (typeof nav.getBattery !== 'function') return
    let bat: Battery | null = null
    const f = () => setLow(lowPower(bat, save))
    nav.getBattery().then((b) => {
      bat = b
      f()
      b.addEventListener('levelchange', f)
      b.addEventListener('chargingchange', f)
    }, () => {})
    return () => {
      bat?.removeEventListener('levelchange', f)
      bat?.removeEventListener('chargingchange', f)
    }
  }, [])
  return reduced || low
}

/** The quiet line of a card that needs the network, while offline (add223 «States»): its title and this line, with
 *  the cloud crossed out. The card shows its content again by itself when the connection returns. */
export function OfflineNote({ lang, title }: { lang: Lang; title: string }) {
  const t = SKY_TEXT[lang] ?? SKY_TEXT.ar
  return (
    <div className="sf-offnote" data-testid="offline-note">
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
        <path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.2 9.1 4.5 4.5 0 0 0 7 18Z" />
        <path d="M4 4l16 16" />
      </svg>
      <div>
        <p className="sf-offnote-title">{title}</p>
        <p className="sf-offnote-line">{t.waitNet}</p>
      </div>
    </div>
  )
}

/** A card's skeleton while its data loads (add223 «States»): a sky top for the name card, or lines on paper. */
export function CardSkeleton({ sky = false }: { sky?: boolean }) {
  return (
    <div className={`sf-skel-card${sky ? ' has-sky' : ''}`} aria-hidden="true" data-testid="card-skeleton">
      {sky && <div className="sf-skel-sky" />}
      <span className="sf-skel-bar w60" />
      <span className="sf-skel-bar w90" />
      {!sky && <span className="sf-skel-bar w75" />}
    </div>
  )
}
