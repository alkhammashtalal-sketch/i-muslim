// The one thing the live card's modules take from web/src/i18n (format.ts → plural's digits): numberLocale, the same
// function as there (worker/test/site-live-0072.test.ts compares them), without the app's ten interface languages.
import type { Lang } from '../../../shared/api'
export const numberLocale = (lang: Lang) => (lang === 'ar' ? 'ar-u-nu-arab' : lang)
