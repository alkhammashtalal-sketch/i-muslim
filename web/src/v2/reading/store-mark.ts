// The app's line and its store link at the foot of every share image (add-on 0072-add26 §3): ««مسلم» · App Store» in
// Arabic, «Muslim · App Store» and its like in the other interfaces (the app's name as CLAUDE.md §8 writes it, without
// the letter i; «App Store» is Apple's own name and stays as it is; Google's store is «بلاي ستور», «Play Store» and its
// name in each language, add-on 0072-add179 §3, share-text.ts storeName), and the QR code of the app's link (qrTarget) beside it
// (share-image.ts drawStoreMark). The rest of the image stays Arabic, whatever the interface.
import type { Lang } from '../../../../shared/api'
import { isAndroid } from '../../native/platform'
import { servedShare } from '../../native/share-served'
import { storeLink, storeName } from '../../native/share-text'
import { withPacks } from '../../i18n/pack-core'
import type { BaseLang } from '../../../../shared/langs'
import { SITE_ORIGIN } from '../site/links'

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

/** Where every QR code of the app points (add-on 0072-add40; Talal's rule of 1 November): the site's stable link /get, which sends
 *  each phone to its own store and any other device to the site, or the link the server gives in its place (share-served.ts). The
 *  share images and the cards' closing card (../cards/closing.ts) follow it. */
export const qrTarget = (served: string | null = servedShare()): string => served ?? `${SITE_ORIGIN}/get`

export type StoreMark = { line: string; rtl: boolean; url: string }

/** The foot's line and link for an interface language («·» between the two names, as between any two words of a line:
 *  arabic-marks.ts). */
export function storeMark(lang: string, android = isAndroid(), play?: string | null): StoreMark {
  const l = (lang in APP_NAME_ON_IMAGE ? lang : 'ar') as Lang
  const s = play === undefined ? storeLink(android) : storeLink(android, play)
  return { line: `${APP_NAME_ON_IMAGE[l]} · ${storeName(s.store, l)}`, rtl: l === 'ar' || l === 'ur', url: qrTarget() }
}
