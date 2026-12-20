// Add-on 0072-add209 replaced the /get Worker code that read this file by public/_redirects; kept for get.html, en/get.html and the tests.
// The two stores' links for the site (add-on 0072-add81 §2), read by the /get Worker (get.js) and checked against the
// pages by worker/test/site-get-0072.test.ts.
//
// THE ONE LINE TO FLIP when the Android app is published on the Play Store: set PLAY_STORE_URL to the app's store link
// (https://play.google.com/store/apps/details?id=…), and run `node site/scripts/stores.mjs` once: it writes the enabled
// «حمّله من بلاي ستور» button into the two old pages (get.html, en/get.html) in place of the disabled «بلاي ستور: قيد
// الاختبار». The test fails until the pages agree with this line. add209's home page has its own pill, changed by hand.
//
// The store is named «بلاي ستور» / «Play Store», never «Google Play» or «جوجل بلاي», and its button is the site's own
// pill, as the App Store's, never Google's badge (add-on 0072-add179 §3; worker/test/play-store-0072-add179.test.ts).
export const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.alkhammashtalal.imuslim'

/** The App Store page of the app (id6822315551), as web/src/native/share-text.ts APP_STORE_URL. */
export const APP_STORE_URL = 'https://apps.apple.com/app/id6822315551'

/** The Play Store button of a page in `lang` ('ar' | 'en'), for `play` (PLAY_STORE_URL by default): a link once the
 *  app is on the store, «حمّله من بلاي ستور» / «Download on the Play Store» as the App Store's «حمّله من آب ستور» /
 *  «Download on the App Store»; until then the same pill with no link (a span, role link, aria-disabled) whose label
 *  says why: «قيد الاختبار», the app waits for Google's closed test (add-on 0072-add81 §2.2). `data-store="google-play"` is the pages' and tests' identifier, never shown. */
export function playButton(lang, play = PLAY_STORE_URL) {
  if (play) return `<a class="btn" data-store="google-play" href="${play}" rel="noopener noreferrer">${lang === 'ar' ? 'حمّله من بلاي ستور' : 'Download on the Play Store'}</a>`
  return `<span class="btn" data-store="google-play" role="link" aria-disabled="true">${lang === 'ar' ? 'بلاي ستور: قيد الاختبار' : 'Play Store: in testing'}</span>`
}
