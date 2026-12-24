// The frame of a daily screen (boards PrayerTimes, Qibla, Calendar, Goals, Mosques): a back button and the title,
// then the cards; and the privacy line that ends each screen.
import type { ReactNode } from 'react'
import { IconChevronBack } from '../../components/Icons'
import { navigate } from '../../quran/route'
import { useI18n } from '../../i18n'
import { ArtDivider } from '../ornament/ArtKit'
import { IcLock } from './icons'
import { TODAY } from './strings-today'
import './today.css'

/** Back to where the user came from inside the app, else home. */
export function goBack() {
  if (history.state?.muslimToday) history.back()
  else navigate('/')
}

/** `list`: a list page, the illuminated divider under its title in a build with VITE_ART_KIT=on (ornament/ArtKit.tsx). */
export function Screen({ title, list = false, children }: { title: string; list?: boolean; children: ReactNode }) {
  const { lang } = useI18n()
  return (
    <div className="dt-screen">
      <header className="dt-head">
        <button type="button" className="v2-icon-btn" onClick={goBack} aria-label={TODAY[lang].back}>
          <IconChevronBack />
        </button>
        <h1>{title}</h1>
      </header>
      {import.meta.env.VITE_ART_KIT === 'on' && list && <ArtDivider />}
      <main id="main" className="dt-main">
        {children}
      </main>
    </div>
  )
}

export const Privacy = ({ children }: { children: ReactNode }) => (
  <div className="dt-privacy">
    <span aria-hidden="true">
      <IcLock />
    </span>
    <p>{children}</p>
  </div>
)

/** Open a daily screen and mark the history entry, so «back» returns here rather than leaving the app. */
export function openToday(path: string) {
  navigate(path)
  history.replaceState({ ...(history.state ?? {}), muslimToday: true }, '', location.href)
}
