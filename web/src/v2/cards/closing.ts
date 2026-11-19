// The closing card's lines and its code (add-on 0072-add180 §٣ 7, for every design): «حمّل «مسلم»» over the code,
// with no Latin in the Arabic line, «امسح الرمز لتحميل التطبيق» under it, and the code opening the site's page /get
// (Talal's rule of 1 November: every code of the app opens the site's download page, which picks the store; site/src/
// get.js), not a store directly. The builder (./CardsSheet.tsx) and the checks give the cards these.
import { SITE_ORIGIN } from '../site/links'
import { fanStrings } from './strings-fan'

/** The site's stable download link (scripts/qr/make-site-qr.mjs QR_URL, the same link). */
export const CARDS_QR_URL = `${SITE_ORIGIN}/get`

/** The closing card's two lines in a language, and the code's link. */
export function closingLines(lang: string): { storeLine: string; scanHint: string; storeUrl: string } {
  const f = fanStrings(lang)
  return { storeLine: f.getApp, scanHint: f.scanHint, storeUrl: CARDS_QR_URL }
}
