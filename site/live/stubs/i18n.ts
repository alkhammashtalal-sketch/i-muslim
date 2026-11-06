// The one thing the live card's modules take from web/src/i18n (format.ts → plural's digits): numberLocale, the same
// function as there (web/src/i18n/digits.ts, which imports nothing; worker/test/site-live-0072.test.ts compares them),
// without the app's ten interface languages.
export { numberLocale } from '../../../web/src/i18n/digits'
