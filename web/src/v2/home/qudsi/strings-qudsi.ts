// «الحديث القدسي لليوم» (add-ons 0072-add217, 0072-add218): the card's title, the number line «١٢ من ١٦٤» (also under
// «حديث اليوم», «N من M2») and the book's line «الصحيح المسند من الأحاديث القدسية، للعدوي», which links to the hadith's
// page on shamela.ws. Interface texts only: the hadith, its grade and takhrij come from the book as stored, and the
// translation and explanation from HadeethEnc. Arabic and English written for the card; the other eight here and the
// later languages' packs are machine translations of the interface, reviewed (CLAUDE.md §4).
import type { BaseLang, Lang } from '../../../../../shared/langs'
import { withPacks } from '../../../i18n/pack-core'

export type QudsiStrings = {
  title: string
  /** {n}: the day's number, {m}: the size of the set, each in the language's digits. */
  of: string
  /** The book and its compiler (add-on 0072-add218 §2). */
  source: string
}

const QUDSI_BASE: Record<BaseLang, QudsiStrings> = {
  ar: { title: 'الحديث القدسي لليوم', of: '{n} من {m}', source: 'الصحيح المسند من الأحاديث القدسية، للعدوي' },
  en: { title: 'Qudsi hadith of the day', of: '{n} of {m}', source: 'Al-Sahih al-Musnad: the authentic qudsi hadiths, by al-Adawi' },
  ur: { title: 'آج کی حدیثِ قدسی', of: '{m} میں سے {n}', source: 'الصحیح المسند من الاحادیث القدسیہ (صحیح مسند احادیثِ قدسیہ)، از العدوی' },
  id: { title: 'Hadis qudsi hari ini', of: '{n} dari {m}', source: 'Al-Shahih al-Musnad: hadis-hadis qudsi yang sahih, karya al-Adawi' },
  ms: { title: 'Hadis qudsi hari ini', of: '{n} daripada {m}', source: 'Al-Sahih al-Musnad: hadis-hadis qudsi yang sahih, karya al-Adawi' },
  tr: { title: 'Günün kutsî hadisi', of: '{n} / {m}', source: 'es-Sahîhu’l-Müsned: sahih kutsî hadisler, el-Adevî' },
  fr: { title: 'Hadith qudsi du jour', of: '{n} sur {m}', source: 'Al-Sahih al-Musnad : les hadiths qudsi authentiques, d’al-Adawi' },
  es: { title: 'Hadiz qudsi del día', of: '{n} de {m}', source: 'Al-Sahih al-Musnad: los hadices qudsíes auténticos, de al-Adawi' },
  bn: { title: 'আজকের হাদীসে কুদসী', of: '{m}টির মধ্যে {n}', source: 'আস-সহীহুল মুসনাদ: বিশুদ্ধ হাদীসে কুদসী, আল-আদাভী' },
  hi: { title: 'आज की हदीस-ए-क़ुदसी', of: '{m} में से {n}', source: 'अस-सहीह अल-मुसनद: सहीह क़ुदसी हदीसें, अल-अदवी' },
}

export const QUDSI: Record<Lang, QudsiStrings> = withPacks<QudsiStrings>('web/src/v2/home/qudsi/strings-qudsi.ts#QUDSI', QUDSI_BASE)
