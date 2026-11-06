// CSS features the oldest engines the apps run on lack (add-on 0072-add151 §2): Android 10's built-in WebView 74
// (Chrome 74, minSdk 29) and Safari 15 (the iPhone app's deployment target, iOS 15.0). `npm run lint:css` fails on a
// feature either one cannot read, unless it is handled as said below; the report and the counts:
// relay/w1/0072-review-queue/visual-audit/README.md.
export default {
  plugins: ['stylelint-no-unsupported-browser-features', './stylelint-fallback-first.mjs'],
  rules: {
    'plugin/no-unsupported-browser-features': [
      true,
      {
        browsers: ['chrome >= 74', 'ios_saf >= 15'],
        severity: 'error',
        // "Partial" in caniuse is a value or a detail the app does not use (overflow: clip, the masks' -webkit- forms
        // which the sources write beside the standard ones, …); a feature missing whole is what breaks a screen.
        ignorePartialSupport: true,
        ignore: [
          // Chrome 74 only, and lowered for it by the Android build (android-css74.ts after lightningcss at chrome74):
          // gap in a flex box (--gap74 and webview74-polyfills.js), min()/max()/clamp() (a plain value before each).
          'flexbox-gap',
          'css-math-functions',
          // A keyboard's focus ring only (Chrome 74, Safari 15.0–15.3): the rule is dropped there, no list mixes it with
          // another selector (checked by the lint's own run), so nothing else is lost.
          'css-focus-visible',
          // Checked by muslim/fallback-first instead: a plain value must come first (doiuse flags them even then).
          'viewport-unit-variants',
          'css-container-query-units',
          // The frosted glass: without the blur (Chrome 74–75) the glass colour is nearly opaque (tokens.css @supports).
          'css-backdrop-filter',
          // Hints an engine may ignore with nothing lost: scroll chaining, containment, a textarea's grip, the mouse
          // cursor, the scroll bar's width, and a system font named before the fallback stack.
          'css-overscroll-behavior',
          'css-containment',
          'css-resize',
          'css3-cursors',
          'css3-cursors-grab',
          'css-scrollbar',
          'extended-system-fonts',
        ],
      },
    ],
    'muslim/fallback-first': true,
  },
}
