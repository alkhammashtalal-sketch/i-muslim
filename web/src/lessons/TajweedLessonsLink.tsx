// The way into «دروس التجويد» (add-on 0072-add147 §4): a row in the Quran index, under «my reading», in the look of
// its «continue» card. Nothing when the lessons are off (tajweed-flag.ts). Opened as a daily screen (openToday), so the
// lesson's back button returns to the index.
import type { Lang } from '../../../shared/api'
import { IcBook, IcChevron } from '../v2/reading/icons'
import { openToday } from '../v2/daily/Screen'
import { lessonPath } from './registry'
import { TAJWEED_META } from './tajweed/info'
import { TAJWEED_LESSONS } from './tajweed-flag'

export function TajweedLessonsLink({ lang }: { lang: Lang }) {
  if (!TAJWEED_LESSONS) return null
  const href = lessonPath('tajweed')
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
