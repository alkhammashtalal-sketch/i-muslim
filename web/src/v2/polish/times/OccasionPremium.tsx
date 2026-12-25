// A season's page, and an Eid's (/today/reminder/<id>, daily/reminders/OccasionPage.tsx), in the premium design (24 December): in the
// Ramadan premium page's own parts and nothing new: the painted head and the parchment (PremiumPage), one card with its frame for
// each hadith (.tp-card), the text in the card itself with no second box, its grade, takhrij and source quiet under it, and
// «شارك كبطاقة» a line to tap. An Eid's two stars hang at its title's sides, as the lanterns in the Ramadan card
// (occasions-art/PremiumStars.tsx). The words, the grades and the takhrij are the page's own components, whole.
import { lazy, Suspense } from 'react'
import { useI18n } from '../../../i18n'
import { orNothing } from '../../../lazy-screens'
import type { EidPage, OccasionId } from '../../../native/occasions'
import { OneHadith, useOccasionPage } from '../../daily/reminders/OccasionPage'
import { openToday } from '../../daily/Screen'
import { FAST } from '../../daily/strings-fasting'
import { PremiumPage } from '../empty/PremiumPage'
import { useTpInk } from './use-tp-ink'
import './times-premium.css'

const Stars = import.meta.env.VITE_OCC_LANTERNS === 'on' ? lazy(orNothing(() => import('../../occasions-art/PremiumStars'))) : null

export default function OccasionPremium({ id }: { id: OccasionId | EidPage }) {
  const { lang } = useI18n()
  const { eid, o, title, rt } = useOccasionPage(id)
  const ink = useTpInk()
  return (
    <PremiumPage title={title} testId="occasion-premium">
      <div ref={ink} className="tp op" role="region" aria-label={title} data-testid="occasion-page">
        {!eid && <p className="tp-court op-by">{FAST[lang].sighting}</p>}
        {o.hadiths.map((x) => (
          <section key={x.id} className="tp-card op-card">
            <OneHadith o={o} id={x.id} title={title} />
          </section>
        ))}
        <p className="tp-rsend">
          <button type="button" className="tp-btn" onClick={() => openToday('/today/calendar')}>
            {rt.openCalendar}
          </button>
        </p>
        {import.meta.env.VITE_OCC_LANTERNS === 'on' && eid && Stars && (
          <Suspense fallback={null}>
            <Stars eid={eid} />
          </Suspense>
        )}
      </div>
    </PremiumPage>
  )
}
