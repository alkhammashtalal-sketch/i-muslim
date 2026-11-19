// The app's line and its store link at the foot of every share image (add-on 0072-add26 §3): ««مسلم» ✦ App Store» in
// Arabic, «Muslim · App Store» and its like in the other interfaces (the app's name as CLAUDE.md §8 writes it, without
// the letter i; «App Store» is Apple's own name and stays as it is; Google's store is «بلاي ستور», «Play Store» and its
// name in each language, add-on 0072-add179 §3, share-text.ts storeName), and the QR code of the same link beside it
// (share-image.ts drawStoreMark). The rest of the image stays Arabic, whatever the interface.
import type { Lang } from '../../../../shared/api'
import { isAndroid } from '../../native/platform'
import { storeLink, storeName } from '../../native/share-text'
import { sepOf } from '../daily/arabic-marks'
import { withPacks } from '../../i18n/pack-core'
import type { BaseLang } from '../../../../shared/langs'

/** The app's name on the image's foot, per interface language (as i18n's appName; «مسلم» in quotes in Arabic, as the
 *  images carried it before). */
const APP_NAME_ON_IMAGE_BASE: Record<BaseLang, string> = {
  ar: '«مسلم»',
  en: 'Muslim',
  ur: 'مسلم',
  id: 'Muslim',
  ms: 'Muslim',
  tr: 'Muslim',
  fr: 'Muslim',
  es: 'Muslim',
  bn: 'মুসলিম',
  hi: 'मुस्लिम',
}
export const APP_NAME_ON_IMAGE: Record<Lang, string> = withPacks<string>('web/src/v2/reading/store-mark.ts#APP_NAME_ON_IMAGE', APP_NAME_ON_IMAGE_BASE)

/** Where every QR code of the app points (add-on 0072-add40): null keeps the store's own link (App Store, or Play Store
 *  in the Android app once it has one); once the site's stable link (…/get) is deployed, that URL here, in one line, and
 *  the share images and the cards' closing card follow it. */
export const QR_TARGET: string | null = null

export type StoreMark = { line: string; rtl: boolean; url: string }

/** The foot's line and link for an interface language («✦» beside Arabic, «·» elsewhere: the line has no number, so
 *  Urdu keeps its approved «·», though arabic-marks.ts sepOf gives Urdu the star beside its digits). */
export function storeMark(lang: string, android = isAndroid(), play?: string | null): StoreMark {
  const l = (lang in APP_NAME_ON_IMAGE ? lang : 'ar') as Lang
  const s = play === undefined ? storeLink(android) : storeLink(android, play)
  return { line: `${APP_NAME_ON_IMAGE[l]}${sepOf(l === 'ar' ? 'ar' : 'en')}${storeName(s.store, l)}`, rtl: l === 'ar' || l === 'ur', url: QR_TARGET ?? s.url }
}
