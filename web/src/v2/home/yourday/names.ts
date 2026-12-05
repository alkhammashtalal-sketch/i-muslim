// The cards' names, notes and whether this build can draw them (the arrange and add lists, the long press's sheet).
import type { Lang } from '../../../../../shared/api'
import { hasLesson, LESSONS } from '../../../lessons/registry'
import { mawaqifShown } from '../../daily/mawaqif/mawaqif-shown'
import { MAWAQIF } from '../../daily/mawaqif/strings-mawaqif'
import { NAME_DAY } from '../../daily/names/strings-name-day'
import { RAMADAN } from '../../daily/ramadan/strings-ramadan'
import { salafShown } from '../../daily/salaf/salaf-model'
import { SALAF_LANGS } from '../../method2/m2-cache'
import { shortcutPlace, shortcutStyle } from '../../daily/shortcuts/model'
import { FAST } from '../../daily/strings-fasting'
import { TODAY } from '../../daily/strings-today'
import { creditText } from '../sky/weather-credit'
import { HOME } from '../strings'
import type { CardId } from './model'
import { HOME_CARDS } from './strings'
import { QUDSI } from '../qudsi/strings-qudsi'
import { hasWirdPlan } from '../../wird/stores'
import { WIRD } from '../../wird/strings'
import { platform } from '../../../native/platform'

const SALAF_TITLE = 'من أقوال السلف'
const shortcutsLook = () => shortcutStyle(location.search)

export function cardName(id: CardId, lang: Lang): string {
  const H = HOME_CARDS[lang]
  switch (id) {
    case 'wird':
      return WIRD[lang].cardTitle
    case 'shortcuts':
      return H.shortcuts
    case 'ayah':
      return HOME[lang].ayahDayTitle
    case 'hadith':
      return HOME[lang].hadithDayTitle
    case 'qudsi':
      return QUDSI[lang].title
    case 'mawaqif':
      return MAWAQIF[lang].title
    case 'ramadan':
      return RAMADAN[lang].title
    case 'name':
      return NAME_DAY[lang].title
    case 'salaf':
      return SALAF_TITLE
    case 'shareAjr':
      return H.shareTitle
    case 'nextPrayer':
      return H.nextPrayer
    case 'prayerLesson':
      return LESSONS.prayer?.title[lang] ?? ''
    case 'wuduLesson':
      return LESSONS.wudu?.title[lang] ?? ''
    case 'fasting':
      return FAST[lang].noticeTitle
    case 'qibla':
      return TODAY[lang].tools.qibla
    case 'weather':
      return creditText(lang).title
    case 'goals':
      return TODAY[lang].tools.goals
  }
}

/** Whether this build, in this language and look, can draw the card at all (the arrange and add lists name only these).
 *  «وِردي اليوم» (add-on 0072-add154 §5) only when the reader has a memorisation plan (../../wird/WirdCard.tsx).
 *  «من أقوال السلف»: the Arabic interface, and since add-on 0072-add163 §ب each language whose method 2 rows are
 *  reviewed, by the sources' language (`content`), as ../../daily/salaf/SalafCard.tsx decides. */
export function cardAvailable(id: CardId, lang: Lang, content: string = lang): boolean {
  const look = shortcutsLook()
  switch (id) {
    case 'wird':
      return hasWirdPlan()
    case 'shortcuts':
      return look === 'off' || shortcutPlace(location.search) === 'date'
    case 'mawaqif':
      return look !== 'off' && mawaqifShown()
    case 'salaf':
      return salafShown(lang) || (lang !== 'ar' && SALAF_LANGS.has(content))
    case 'prayerLesson':
      return hasLesson('prayer')
    case 'wuduLesson':
      return hasLesson('wudu')
    // its reminders are the phone's (add-on 0072-add286 §5)
    case 'goals':
      return platform() !== 'web'
    default:
      return true
  }
}

/** A note under the card's name in the lists. */
export const cardNote = (id: CardId, lang: Lang): string | undefined => (id === 'ramadan' ? HOME_CARDS[lang].season : undefined)

