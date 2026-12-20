// The stable links /get and /app send a phone to its own store (Talal, 20 Dec 17:07; relay/w1/QUEUE.md 20 Dec 17:10).
// The site is static files with no Worker code (site/wrangler.jsonc), so the choice is made here, in the browser, by the
// device's own User-Agent, and nothing is sent or kept: an Android phone goes to the Play Store, an iPhone or iPad to
// the App Store, and anything else stays on the page, which shows both buttons. Without a script the page and its
// buttons are the same, so a link preview or a crawler reads them as they are.
(function (root) {
  var APP_STORE = 'https://apps.apple.com/app/id6822315551';
  var PLAY_STORE = 'https://play.google.com/store/apps/details?id=com.alkhammashtalal.imuslim';

  /** 'app-store' | 'play-store' | null, from the User-Agent. An iPad on iPadOS 13 or later that asks for the desktop
   *  site says «Macintosh» but has a touch screen (touchPoints > 1): it is an iPad. */
  function storeFor(ua, touchPoints) {
    var s = ua || '';
    if (/bot|crawl|spider|slurp|preview/i.test(s)) return null; // a crawler (Googlebot's phone says Android) reads the page as it is
    if (/\b(iPhone|iPad|iPod)\b/i.test(s)) return 'app-store';
    if (/\bAndroid\b/i.test(s)) return 'play-store';
    if (/\bMacintosh\b/.test(s) && touchPoints > 1) return 'app-store';
    return null;
  }
  function urlFor(store) {
    return store === 'app-store' ? APP_STORE : store === 'play-store' ? PLAY_STORE : null;
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { storeFor: storeFor, urlFor: urlFor, APP_STORE: APP_STORE, PLAY_STORE: PLAY_STORE };
  if (root && root.location && root.navigator) {
    var to = urlFor(storeFor(root.navigator.userAgent, root.navigator.maxTouchPoints));
    if (to) root.location.replace(to);
  }
})(typeof window !== 'undefined' ? window : null);
