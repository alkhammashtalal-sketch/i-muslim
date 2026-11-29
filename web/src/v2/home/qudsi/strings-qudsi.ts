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
  /** The qudsi page's one line where the reader's language has no approved translation or explanation of the hadith
   *  yet, so the language rule (CLAUDE.md §1) does not show it there (QudsiOfDay `why`). */
  none: string
}

const QUDSI_BASE: Record<BaseLang, QudsiStrings> = {
  ar: { title: 'الحديث القدسي لليوم', of: '{n} من {m}', count: 'حديث {n} من {m}', none: 'ليس لهذا الحديث ترجمة ولا شرح معتمد بلغتك بعد، فلا يُعرض هنا.' },
  en: { title: 'Qudsi hadith of the day', of: '{n} of {m}', count: 'Hadith {n} of {m}', none: 'This hadith has no approved translation or explanation in your language yet, so it is not shown here.' },
  ur: { title: 'آج کی حدیثِ قدسی', of: '{m} میں سے {n}', count: '{m} میں سے حدیث {n}', none: 'اس حدیث کا آپ کی زبان میں ابھی کوئی معتمد ترجمہ یا شرح نہیں، اس لیے یہ یہاں نہیں دکھائی گئی۔' },
  id: { title: 'Hadis qudsi hari ini', of: '{n} dari {m}', count: 'Hadis {n} dari {m}', none: 'Hadis ini belum memiliki terjemahan atau penjelasan yang diakui dalam bahasa Anda, jadi tidak ditampilkan di sini.' },
  ms: { title: 'Hadis qudsi hari ini', of: '{n} daripada {m}', count: 'Hadis {n} daripada {m}', none: 'Hadis ini belum mempunyai terjemahan atau penjelasan yang diiktiraf dalam bahasa anda, jadi ia tidak dipaparkan di sini.' },
  tr: { title: 'Günün kutsî hadisi', of: '{n} / {m}', count: 'Hadis {n} / {m}', none: 'Bu hadisin dilinizde henüz onaylı bir tercümesi veya şerhi yok, bu yüzden burada gösterilmiyor.' },
  fr: { title: 'Hadith qudsi du jour', of: '{n} sur {m}', count: 'Hadith {n} sur {m}', none: 'Ce hadith n’a pas encore de traduction ni d’explication reconnue dans votre langue ; il n’est donc pas affiché ici.' },
  es: { title: 'Hadiz qudsi del día', of: '{n} de {m}', count: 'Hadiz {n} de {m}', none: 'Este hadiz aún no tiene una traducción ni una explicación reconocida en tu idioma, así que no se muestra aquí.' },
  bn: { title: 'আজকের হাদীসে কুদসী', of: '{m}টির মধ্যে {n}', count: '{m}টির মধ্যে হাদীস {n}', none: 'এই হাদীসের এখনো আপনার ভাষায় কোনো স্বীকৃত অনুবাদ বা ব্যাখ্যা নেই, তাই এটি এখানে দেখানো হচ্ছে না।' },
  hi: { title: 'आज की हदीस-ए-क़ुदसी', of: '{m} में से {n}', count: '{m} में से हदीस {n}', none: 'इस हदीस का अभी आपकी भाषा में कोई मान्य अनुवाद या व्याख्या नहीं है, इसलिए यह यहाँ नहीं दिखाई गई है।' },
}

export const QUDSI: Record<Lang, QudsiStrings> = withPacks<QudsiStrings>('web/src/v2/home/qudsi/strings-qudsi.ts#QUDSI', QUDSI_BASE)
