// «الحديث القدسي لليوم» (add-ons 0072-add217, 0072-add218, 0072-add225): the card's title, its count line «حديث ١٢ من
// ١٦٤» and the bare «N من M» line under «حديث اليوم» («N من M2»), each in the language's digits. No book, author or
// link (add-on 0072-add225 §1, decision 251(أ): the line «الصحيح المسند من الأحاديث القدسية، للعدوي» is gone in every
// language). Interface texts only: the hadith, its grade and takhrij come from the stored row, and the translation
// and explanation from HadeethEnc. Arabic and English written for the card; the other eight here and the later
// languages' packs are machine translations of the interface, to be reviewed by another model before the release as
// the 30 lines were (decision 236(د); CLAUDE.md §4).
import type { BaseLang, Lang } from '../../../../../shared/langs'
import { withPacks } from '../../../i18n/pack-core'

export type QudsiStrings = {
  title: string
  /** {n}: the day's number, {m}: the size of the set, each in the language's digits («حديث اليوم»'s «N من M2»). */
  of: string
  /** The qudsi card's count line (add-on 0072-add225 §1): «حديث {n} من {m}». */
  count: string
}

const QUDSI_BASE: Record<BaseLang, QudsiStrings> = {
  ar: { title: 'الحديث القدسي لليوم', of: '{n} من {m}', count: 'حديث {n} من {m}' },
  en: { title: 'Qudsi hadith of the day', of: '{n} of {m}', count: 'Hadith {n} of {m}' },
  ur: { title: 'آج کی حدیثِ قدسی', of: '{m} میں سے {n}', count: '{m} میں سے حدیث {n}' },
  id: { title: 'Hadis qudsi hari ini', of: '{n} dari {m}', count: 'Hadis {n} dari {m}' },
  ms: { title: 'Hadis qudsi hari ini', of: '{n} daripada {m}', count: 'Hadis {n} daripada {m}' },
  tr: { title: 'Günün kutsî hadisi', of: '{n} / {m}', count: 'Hadis {n} / {m}' },
  fr: { title: 'Hadith qudsi du jour', of: '{n} sur {m}', count: 'Hadith {n} sur {m}' },
  es: { title: 'Hadiz qudsi del día', of: '{n} de {m}', count: 'Hadiz {n} de {m}' },
  bn: { title: 'আজকের হাদীসে কুদসী', of: '{m}টির মধ্যে {n}', count: '{m}টির মধ্যে হাদীস {n}' },
  hi: { title: 'आज की हदीस-ए-क़ुदसी', of: '{m} में से {n}', count: '{m} में से हदीस {n}' },
}

export const QUDSI: Record<Lang, QudsiStrings> = withPacks<QudsiStrings>('web/src/v2/home/qudsi/strings-qudsi.ts#QUDSI', QUDSI_BASE)
