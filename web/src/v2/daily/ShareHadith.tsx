// «شارك كبطاقة» under a hadith the tools' pages show whole (ToolParts HadithBlock): the occasions' and the reminders'
// pages and the adhkar's categories (all-pages-1224 §3). The page's own text, grade, takhrij, translation and source
// line; nothing where the grade is not shared (../cards/shareable.ts).
import { useI18n } from '../../i18n'
import { ShareAsCard } from '../cards/ShareAsCard'
import { shareable } from '../cards/shareable'
import { useMethod2 } from '../method2/m2-load'
import type { ToolHadith } from './api'
import { trSource, withMethod2 } from './tr-source'

/** `title`: the cover's, the page's own (the occasion's name); without it, the hadith's title as HadithTitle shows it.
 *  `trGrade`: the page shows the language row's grade and takhrij beside the Arabic. `which`: a screen reader hears the hadith's title
 *  with the button's words, on a page that shows more than one hadith and not their titles. */
export function ShareHadith({ h, title, kicker, trGrade = false, which = false }: { h: ToolHadith; title?: string; kicker?: string; trGrade?: boolean; which?: boolean }) {
  const { lang, content, t } = useI18n()
  const m2 = useMethod2(trGrade && lang !== 'ar' ? content : 'ar')
  if (!shareable(h)) return null
  const make = async () => {
    const { toolHadithDeck } = await import('../cards/decks')
    const beside = trGrade && lang !== 'ar' ? withMethod2(h, trSource(h, h.translation), m2, content) : null
    return toolHadithDeck(h, lang, { title: title ?? ((lang !== 'ar' && h.translation?.title) || h.title || ''), kicker, beside, mark: t.badgeMT })
  }
  const name = (lang !== 'ar' && h.translation?.title) || h.title
  return <ShareAsCard make={make} testId={`hadith-cards-${h.id}`} {...(which && name ? { of: name } : {})} />
}
