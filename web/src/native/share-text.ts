// What the iOS/Android app puts in the share sheet (reply 0037 §3.3), the pure part (no Capacitor: tested in
// worker/test/native-app-0037.test.ts). Inside the app nothing shared points at our server (its workers.dev address
// carries a personal name): the shared text is the text with its reference, as the caller writes it, then one line
// naming the app, then its store's link (or the one the server gives, shareLinkOf). No URL is handed to the sheet. The web build keeps its own sharing (the
// text and the link to the page), unchanged; the ayah's image is shared as it is (web/src/native/share.ts shareImage).
import type { Lang } from '../../../shared/api'
import { withPacks } from '../i18n/pack-core'
import type { BaseLang } from '../../../shared/langs'

/** The app's page on the App Store (reply 0037 §3.3). */
export const APP_STORE_URL = 'https://apps.apple.com/app/id6822315551'

/** The Android app's page on the Play Store (add-on 0072-add26 §3; Talal, 20 Dec 17:07), with no `hl`, so it opens in the
 *  device's language. Written before the page is public, since 1.4.0 lives months with no update after it (27 Dec 01:10): whoever has
 *  1.4.0 for Android from the store has that page. The Android app's share images and texts carry «بلاي ستور»; iOS never does. */
export const PLAY_STORE_URL: string | null = 'https://play.google.com/store/apps/details?id=com.alkhammashtalal.imuslim'

/** The store a share image points to: the App Store, and in the Android app (isAndroid(), store-mark.ts) the Play Store
 *  once PLAY_STORE_URL exists; until then the App Store on both. `store` names which; the name shown is storeName's. */
export type StoreLink = { url: string; store: 'App Store' | 'Play Store' }
export const storeLink = (android: boolean, play: string | null = PLAY_STORE_URL): StoreLink =>
  android && play ? { url: play, store: 'Play Store' } : { url: APP_STORE_URL, store: 'App Store' }

/** The link a shared text ends with: the one the server gives (GET /api/app-version `share`: Talal's own domain, once there is one,
 *  reaches the apps with no update), else the store's. Never the site's present address in a text people read: it carries a
 *  personal name (reply 0037 §3.3); a code nobody reads may (store-mark.ts qrTarget). */
export const shareLinkOf = (android: boolean, served: string | null = null, play: string | null = PLAY_STORE_URL): string => served ?? storeLink(android, play).url

/** Google's store by the name its readers know it (add-on 0072-add179 §3, Talal 17 November 10:42): «بلاي ستور» in
 *  Arabic and «Play Store» in English, and in each language its own established name, in its own script where it is
 *  not written in Latin letters (Google's own label where it gives one: «Gedung Play», «Cửa hàng Play»). Never
 *  «Google Play» or «جوجل بلاي» on a screen, a share image or the site (worker/test/play-store-0072-add179.test.ts). */
const PLAY_STORE_NAME_BASE: Record<BaseLang, string> = {
  ar: 'بلاي ستور',
  en: 'Play Store',
  ur: 'پلے اسٹور',
  id: 'Play Store',
  ms: 'Gedung Play',
  tr: 'Play Store',
  fr: 'Play Store',
  es: 'Play Store',
  bn: 'প্লে স্টোর',
  hi: 'प्ले स्टोर',
}
export const PLAY_STORE_NAME: Record<Lang, string> = withPacks<string>('web/src/native/share-text.ts#PLAY_STORE_NAME', PLAY_STORE_NAME_BASE)

/** A store's name as a reader of `lang` sees it: «App Store» as Apple writes it in every language (as the share images
 *  carried it before), the Play Store by PLAY_STORE_NAME. */
export const storeName = (store: StoreLink['store'], lang: string): string =>
  store === 'App Store' ? 'App Store' : (PLAY_STORE_NAME[lang as Lang] ?? PLAY_STORE_NAME.ar)

/**
 * The line before the App Store link, one per interface language: the app's name as the interface writes it, without
 * the letter i. Decided in reply 0039: «من تطبيق مسلم» stays, as CLAUDE.md §8 keeps the letter i out of the share text
 * («نص المشاركة») and allows it only in the logo at the foot of the welcome page; the App Store link takes the reader
 * to the app.
 */
const SHARE_STRINGS_BASE: Record<BaseLang, { fromApp: string }> = {
  ar: { fromApp: 'من تطبيق مسلم' },
  en: { fromApp: 'From the Muslim app' },
  ur: { fromApp: 'مسلم ایپ سے' },
  id: { fromApp: 'Dari aplikasi Muslim' },
  ms: { fromApp: 'Daripada aplikasi Muslim' },
  tr: { fromApp: 'Muslim uygulamasından' },
  fr: { fromApp: 'Depuis l’application Muslim' },
  es: { fromApp: 'Desde la aplicación Muslim' },
  bn: { fromApp: 'মুসলিম অ্যাপ থেকে' },
  hi: { fromApp: 'मुस्लिम ऐप से' },
}
export const SHARE_STRINGS: Record<Lang, { fromApp: string }> = withPacks<{ fromApp: string }>('web/src/native/share-text.ts#SHARE_STRINGS', SHARE_STRINGS_BASE)

export type ShareData = { title?: string; text?: string; url?: string }
/** What the app shares instead of the web's text and link: the text with its reference, in the interface language. */
export type AppShare = { text: string; lang: string }

/** The shared text in the app: the text with its reference, the app's line, the link (shareLinkOf), one per line. */
export function appShareText(text: string, lang: string, link: string = APP_STORE_URL): string {
  const s = SHARE_STRINGS[lang as Lang] ?? SHARE_STRINGS.ar
  return [text.trim(), s.fromApp, link].filter(Boolean).join('\n')
}

/** The share sheet's content in the app: the title (the sheet's heading) and that text; never a URL of ours. */
export const appShareData = (title: string | undefined, app: AppShare, link: string = APP_STORE_URL): ShareData => ({
  ...(title ? { title } : {}),
  text: appShareText(app.text, app.lang, link),
})

/** «شارك تطبيق مسلم» (add-on 0072-add179 §2): the invitation in the interface language (HOME_CARDS.shareInvite), then
 *  the link (shareLinkOf), one per line. */
export const appInviteText = (invite: string, link: string = APP_STORE_URL): string => [invite.trim(), link].filter(Boolean).join('\n')
