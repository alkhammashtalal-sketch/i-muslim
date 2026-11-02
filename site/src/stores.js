// The two stores' links for the site (add-on 0072-add81 §2), read by the /get Worker (get.js) and checked against the
// pages by worker/test/site-get-0072.test.ts.
//
// THE ONE LINE TO FLIP when the Android app is published on Google Play: set PLAY_STORE_URL to the app's store link
// (https://play.google.com/store/apps/details?id=…). Then /get sends Android to it with a 302, as it sends iPhone to the
// App Store, and run `node site/scripts/stores.mjs` once: it writes the enabled Google Play button into the four pages
// (index.html, en/index.html, get.html, en/get.html) in place of the disabled «جوجل بلاي: قيد الاختبار». The test fails
// until the pages agree with this line.
export const PLAY_STORE_URL = null

/** The App Store page of the app (id6822315551), as web/src/native/share-text.ts APP_STORE_URL. */
export const APP_STORE_URL = 'https://apps.apple.com/app/id6822315551'

/** The Google Play button of a page in `lang` ('ar' | 'en'), for `play` (PLAY_STORE_URL by default): a link once the
 *  app is on the store; until then the same pill with no link (a span, role link, aria-disabled) whose label says why:
 *  «قيد الاختبار», the app waits for Google's closed test (add-on 0072-add81 §2.2). */
export function playButton(lang, play = PLAY_STORE_URL) {
  if (play) return `<a class="btn" data-store="google-play" href="${play}" rel="noopener noreferrer">${lang === 'ar' ? 'حمّله من جوجل بلاي' : 'Get it on Google Play'}</a>`
  return `<span class="btn" data-store="google-play" role="link" aria-disabled="true">${lang === 'ar' ? 'جوجل بلاي: قيد الاختبار' : 'Google Play: in testing'}</span>`
}
