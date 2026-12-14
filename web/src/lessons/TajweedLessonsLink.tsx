// The way into «دروس التجويد» (add-on 0072-add147 §4): a row in the Quran index, under «my reading», in the look of
// its «continue» card. Nothing when the lessons are off (tajweed-flag.ts). Opened as a daily screen (openToday), so the
// lesson's back button returns to the index.
import { useContext } from 'react'
import type { Lang } from '../../../shared/api'
import { IcBook, IcChevron } from '../v2/reading/icons'
import { openToday } from '../v2/daily/Screen'
import { lessonPath } from './registry'
import { TAJWEED_META } from './tajweed/info'
import { TAJWEED_LESSONS } from './tajweed-flag'
import { PremiumIndex } from '../library/premium/premium-index'

export function TajweedLessonsLink({ lang }: { lang: Lang }) {
  // «المكتبة» in the premium design (B13 item 2), VITE_POLISH_LIBRARY=on and inside the premium page only
  // (premium-index.ts): a lapis card with the lectern's circle (library-premium.css draws it from
  // polish/empty/art/rahl.webp) and no other words. Off, the literal false and dead code (the condition is a build-time
  // constant, so the hook is never called conditionally at run time).
  const premium = import.meta.env.VITE_POLISH_LIBRARY === 'on' ? useContext(PremiumIndex) : false
  if (!TAJWEED_LESSONS) return null
  const href = lessonPath('tajweed')
  if (premium)
    return (
      <a
        href={href}
        className="lbp-tjw"
        data-testid="tajweed-lessons-link"
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
          e.preventDefault()
          openToday(href)
        }}
      >
        <span className="lbp-tjw-art" aria-hidden="true" />
        <span className="lbp-tjw-t">{TAJWEED_META.title[lang] ?? TAJWEED_META.title.en}</span>
        <span className="lbp-tjw-chev">
          <IcChevron />
        </span>
      </a>
    )
  return (
    <section className="rd-card" data-testid="tajweed-lessons-link">
      <a
        href={href}
        className="rd-row"
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
          e.preventDefault()
          openToday(href)
        }}
      >
        <span className="rd-tile">
          <IcBook />
        </span>
        <span className="rd-row-main">
          <span className="rd-row-title">{TAJWEED_META.title[lang] ?? TAJWEED_META.title.en}</span>
        </span>
        <span className="rd-chev">
          <IcChevron />
        </span>
      </a>
    </section>
  )
}
