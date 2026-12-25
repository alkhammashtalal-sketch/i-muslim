// The stable links /get and /app send a phone to its own store (Talal, 20 Dec 17:07; relay/w1/QUEUE.md 20 Dec 17:10).
// The site is static files with no Worker code (site/wrangler.jsonc), so the choice is made here, in the browser, by the
// device's own User-Agent, and nothing is sent or kept: an Android phone goes to the Play Store, an iPhone or iPad to
// the App Store, and anything else to a page with both buttons: the home in the visitor's own language, as /get did before
// (these pages are written in Arabic and English alone), and this page itself where the device reads Arabic. Without a
// script the page and its buttons are the same, so a link preview or a crawler reads them as they are.
(function (root) {
  var APP_STORE = 'https://apps.apple.com/app/id6822315551';
  var PLAY_STORE = 'https://play.google.com/store/apps/details?id=com.alkhammashtalal.imuslim';
  var CRAWLER = /bot|crawl|spider|slurp|preview/i;

  /** 'app-store' | 'play-store' | null, from the User-Agent. An iPad on iPadOS 13 or later that asks for the desktop
   *  site says «Macintosh» but has a touch screen (touchPoints > 1): it is an iPad. */
  function storeFor(ua, touchPoints) {
    var s = ua || '';
    if (CRAWLER.test(s)) return null; // a crawler (Googlebot's phone says Android) reads the page as it is
    if (/\b(iPhone|iPad|iPod)\b/i.test(s)) return 'app-store';
    if (/\bAndroid\b/i.test(s)) return 'play-store';
    if (/\bMacintosh\b/.test(s) && touchPoints > 1) return 'app-store';
    return null;
  }
  function urlFor(store) {
    return store === 'app-store' ? APP_STORE : store === 'play-store' ? PLAY_STORE : null;
  }
  /** Where to go from the page at `path`, or null to stay. */
  function goTo(ua, touchPoints, path, lang) {
    var store = urlFor(storeFor(ua, touchPoints));
    if (store || CRAWLER.test(ua || '')) return store;
    return /^\/(get|app)$/.test(path || '') && lang && !/^ar\b/i.test(lang) ? '/' : null;
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { storeFor: storeFor, urlFor: urlFor, goTo: goTo, APP_STORE: APP_STORE, PLAY_STORE: PLAY_STORE };
  if (root && root.location && root.navigator) {
    var to = goTo(root.navigator.userAgent, root.navigator.maxTouchPoints, root.location.pathname, root.navigator.language);
    if (to) root.location.replace(to);
  }
})(typeof window !== 'undefined' ? window : null);
