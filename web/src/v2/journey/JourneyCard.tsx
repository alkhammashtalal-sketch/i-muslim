// The gentle card «فعّل من الإعدادات» (the board card-off; permission-journey.ts nextCard): on the prayer times page, not
// on the locked first screen of «يومك». From the day after the journey, at most one card a day, for a permission what
// is on needs: refused (its button opens the system's page), or with no answer on this phone, the journey left with
// «لاحقًا» or done on the phone before (its button shows the system's own prompt). «ليس الآن» hides it for good. Nothing
// where DEFAULTS_LIVE is off (cardNow returns nothing), and nothing on the web.
import { useEffect, useState } from 'react'
import { backgroundText } from '../../native/background-strings'
import { JOURNEY_TEXT } from '../../native/journey-strings'
import { cardNow, closeCard, openCard } from '../../native/permission-journey-device'
import type { Perm } from '../../native/permission-journey'
import { Alarm, Bell, Moon, Pin } from './icons'
import './journey-card.css'

type Card = { perm: Perm; action: 'ask' | 'settings' }

export default function JourneyCard({ lang, onCity }: { lang: string; onCity: () => void }) {
  const t = JOURNEY_TEXT[lang] ?? JOURNEY_TEXT.ar
  const [card, setCard] = useState<Card | null>(null)
  useEffect(() => {
    let live = true
    void cardNow()
      .then((c) => live && setCard(c))
      .catch(() => undefined)
    return () => {
      live = false
    }
  }, [])
  if (!card) return null
  const { perm, action } = card
  const text = perm === 'notifications' ? t.cardNotifications : perm === 'location' ? t.cardLocation : perm === 'alarms' ? t.cardAlarms : perm === 'exactAlarm' ? t.cardExact : perm === 'background' ? backgroundText(lang).why : t.cardDnd
  const icon = perm === 'location' ? <Pin /> : perm === 'dnd' ? <Moon /> : perm === 'notifications' ? <Bell /> : <Alarm />
  const go = async () => {
    const r = await openCard(perm, action, lang).catch(() => null)
    // (the maker's card stays with its words until the page is left: its settings opened, the person comes back to read what to look for)
    if (action === 'ask' || (r === 'granted' && perm !== 'background')) setCard(null)
  }
  return (
    <section className="dt-card dt-pad jc" data-testid="journey-card" data-perm={perm} data-action={action} aria-live="polite">
      <div className="jc-row">
        <span className="jc-pic" aria-hidden="true">
          {icon}
        </span>
        <p className="jc-text">{text}</p>
      </div>
      <div className="jc-btns">
        <button type="button" className="dt-btn dt-btn-primary" data-testid="journey-card-open" onClick={() => void go()}>
          {action === 'ask' ? t.cardAllow : t.cardOpen}
        </button>
        {perm === 'location' && (
          <button type="button" className="dt-btn" data-testid="journey-card-city" onClick={onCity}>
            {t.cardCity}
          </button>
        )}
        <button
          type="button"
          className="dt-btn"
          data-testid="journey-card-later"
          onClick={() => {
            closeCard(perm)
            setCard(null)
          }}
        >
          {t.cardLater}
        </button>
      </div>
    </section>
  )
}
