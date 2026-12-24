// «نحو ٤ صفحات بعد كل صلاة»: the pages after each of the five prayers, under today's portion, in both looks (reading/Ward.tsx,
// theme/ward/WardInk.tsx). In Arabic the noun follows its number (صفحة، صفحتين، ٣ إلى ١٠ صفحات، ١١ فأكثر صفحة: Intl.PluralRules), so
// its forms stand here, the table's own line being the form of 3 to 10; the other languages keep their one line.
import type { Lang } from '../../../../shared/api'
import { plural } from '../daily/format'
import type { Plural } from '../daily/strings-today'
import { WIRD } from './strings'

const AR: Plural = {
  one: 'نحو صفحة بعد كل صلاة',
  two: 'نحو صفحتين بعد كل صلاة',
  few: WIRD.ar.perPrayer,
  other: 'نحو {n} صفحة بعد كل صلاة',
}

export const pagesPerPrayer = (n: number, lang: Lang) => plural(lang === 'ar' ? AR : { other: WIRD[lang].perPrayer }, n, lang)
