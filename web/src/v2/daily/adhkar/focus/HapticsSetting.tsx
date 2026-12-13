// «الاهتزاز» in the settings (relay/w1/topics/adhkar-focus.md G4.4): the switch that stops the adhkar's vibration (a
// tap with each count, the count complete, the end of the list; haptics.ts). The settings' own row and switch (as
// «قصة وفائدة», native/StorySettings.tsx), read lazily behind VITE_ADHKAR_FOCUS (components/Sheets.tsx), and shown only
// where the device can vibrate.
import { useState } from 'react'
import type { Lang } from '../../../../../../shared/api'
import { canBuzz } from '../../../../native/haptics'
import { adhkarHaptics, setAdhkarHaptics } from './haptics'
import { FOCUS_TEXT } from './strings-focus'

export default function HapticsSetting({ lang }: { lang: Lang }) {
  const f = FOCUS_TEXT[lang] ?? FOCUS_TEXT.ar
  const [on, setOn] = useState(adhkarHaptics)
  if (!canBuzz()) return null
  const toggle = () => {
    setAdhkarHaptics(!on)
    setOn(!on)
  }
  return (
    <section className="v2-set-section" aria-labelledby="set-haptics" data-testid="set-haptics">
      <h3 id="set-haptics">{f.hapticsTitle}</h3>
      <div className="v2-set-group">
        <div className="row">
          <span className="row-label" id="haptics-adhkar">
            {f.haptics}
          </span>
          <span className="switch-wrap">
            <button type="button" role="switch" className="switch" aria-checked={on} aria-labelledby="haptics-adhkar" aria-describedby="haptics-adhkar-hint" data-testid="haptics-adhkar" onClick={toggle} />
          </span>
        </div>
        <p className="v2-set-hint" id="haptics-adhkar-hint">
          {f.hapticsHint}
        </p>
      </div>
    </section>
  )
}
