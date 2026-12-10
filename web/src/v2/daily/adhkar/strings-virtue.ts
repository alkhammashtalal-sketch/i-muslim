// The adhkar page's «فضله» and «متى تقال» (add-on 0072-add279 §2, §4; Virtue.tsx), apart from the daily tools' table so
// they are read with the page's chunk only (the widgets' writer reads strings-tools.ts before the first screen). Arabic
// and English reviewed; the others machine translations of the interface (CLAUDE.md §4), the later languages in their
// packs. No sacred text here: the virtues and the times are the sources' own words (data/adhkar-virtues.json,
// data/adhkar-times.json).
import type { Lang } from '../../../../../shared/api'
import { withPacks } from '../../../i18n/pack-core'

export type VirtueStrings = {
  /** «فضله»: the label; the agreed line where the hadith names no reward, before the general proof; the line over
   *  another hadith's words; the conditions ({times}, {when}); the encyclopedia's explanation, and the link to it in the
   *  reader's language where it has no row here. */
  virtueLabel: string
  virtueNone: string
  virtueOther: string
  virtueCount: string
  virtueWhen: string
  explainLabel: string
  explainInLang: string
  /** «متى تقال»: the label; the line where the sources differ (CLAUDE.md §3 rule 11); the two sources' lines ({n} the
   *  fatwa's or the hadith's number); the time's name in «الوقت: …». */
  timesLabel: string
  timesDiffer: string
  timesBinbaz: string
  /** review-1: the fatwa's section on binbaz.org.sa, as its page names it (kind/2, kind/3), {series} in timesBinbaz */
  binbazSeries: { noor: string; duroos: string }
  timesHde: string
  /** batch 2: Sheikh Ibn Uthaymeen's answer, by its number on binothaimeen.net */
  timesUthaymeen: string
  timeName: Record<'morning' | 'evening' | 'night' | 'sleep' | 'waking', string>
  /** Under a source's text with no approved translation in the reader's language. */
  noApprovedText: string
  /** review-2: HadeethEnc's release, in the reader's words, digits only ({v}: «1.7.0») */
  versionLabel: string
}

const ar: VirtueStrings = {
  virtueLabel: 'فضله',
  virtueNone: 'لم يُذكر له في هذا الحديث فضلٌ خاص، وفضل الذكر عمومًا:',
  virtueOther: 'من حديث آخر:',
  virtueCount: 'العدد: {times}',
  virtueWhen: 'الوقت: {when}',
  explainLabel: 'شرح الموسوعة',
  explainInLang: 'شرحه بلغتك في الموسوعة',
  timesLabel: 'متى تقال',
  timesDiffer: 'في وقتها أكثر من قول عند أهل العلم، وهذه أقوالهم بمراجعها:',
  timesBinbaz: 'ابن باز، {series}، الفتوى {n}',
  binbazSeries: { noor: 'نور على الدرب', duroos: 'فتاوى الدروس' },
  timesHde: 'الموسوعة، شرح الحديث {n}',
  timesUthaymeen: 'ابن عثيمين، الفتوى {n}',
  timeName: { morning: 'الصباح', evening: 'المساء', night: 'الليل', sleep: 'عند النوم', waking: 'عند الاستيقاظ' },
  noApprovedText: 'لا ترجمة معتمدة لهذا النص بلغتك بعد',
  versionLabel: 'الإصدار {v}',
}

const en: VirtueStrings = {
  virtueLabel: 'Its virtue',
  virtueNone: 'This hadith names no particular virtue for it; the virtue of remembering Allah in general:',
  virtueOther: 'From another hadith:',
  virtueCount: 'Count: {times}',
  virtueWhen: 'Time: {when}',
  explainLabel: 'The encyclopedia’s explanation',
  explainInLang: 'Its explanation in your language in the encyclopedia',
  timesLabel: 'When to say them',
  timesDiffer: 'Scholars hold more than one view on their time; here are their words with their references:',
  timesBinbaz: 'Ibn Baz, {series}, fatwa {n}',
  binbazSeries: { noor: 'Noor ala al-Darb', duroos: 'Fatwas in lessons' },
  timesHde: 'The encyclopedia, explanation of hadith {n}',
  timesUthaymeen: 'Ibn Uthaymeen, fatwa {n}',
  timeName: { morning: 'Morning', evening: 'Evening', night: 'Night', sleep: 'At bedtime', waking: 'On waking' },
  noApprovedText: 'No approved translation of this text in your language yet',
  versionLabel: 'Version {v}',
}

const ur: VirtueStrings = {
  virtueLabel: 'اس کی فضیلت',
  virtueNone: 'اس حدیث میں اس کی کوئی خاص فضیلت مذکور نہیں، اور عمومی طور پر ذکر کی فضیلت:',
  virtueOther: 'ایک دوسری حدیث سے:',
  virtueCount: 'تعداد: {times}',
  virtueWhen: 'وقت: {when}',
  explainLabel: 'انسائیکلوپیڈیا کی شرح',
  explainInLang: 'انسائیکلوپیڈیا میں آپ کی زبان میں اس کی شرح',
  timesLabel: 'کب پڑھے جائیں',
  timesDiffer: 'ان کے وقت کے بارے میں اہلِ علم کے ایک سے زیادہ اقوال ہیں، یہ ان کے اقوال حوالوں کے ساتھ ہیں:',
  timesBinbaz: 'ابن باز، {series}، فتویٰ {n}',
  binbazSeries: { noor: 'نور علی الدرب', duroos: 'دروس کے فتاویٰ' },
  timesHde: 'انسائیکلوپیڈیا، حدیث {n} کی شرح',
  timesUthaymeen: 'ابن عثیمین، فتویٰ {n}',
  timeName: { morning: 'صبح', evening: 'شام', night: 'رات', sleep: 'سوتے وقت', waking: 'جاگتے وقت' },
  noApprovedText: 'اس متن کا آپ کی زبان میں ابھی کوئی معتمد ترجمہ نہیں',
  versionLabel: 'ورژن {v}',
}

const id: VirtueStrings = {
  virtueLabel: 'Keutamaannya',
  virtueNone: 'Hadis ini tidak menyebutkan keutamaan khusus baginya; keutamaan zikir secara umum:',
  virtueOther: 'Dari hadis lain:',
  virtueCount: 'Jumlah: {times}',
  virtueWhen: 'Waktu: {when}',
  explainLabel: 'Penjelasan ensiklopedia',
  explainInLang: 'Penjelasannya dalam bahasa Anda di ensiklopedia',
  timesLabel: 'Kapan dibaca',
  timesDiffer: 'Para ulama memiliki lebih dari satu pendapat tentang waktunya; inilah perkataan mereka beserta rujukannya:',
  timesBinbaz: 'Ibnu Baz, {series}, fatwa {n}',
  binbazSeries: { noor: 'Nur \'ala ad-Darb', duroos: 'Fatwa dalam pelajaran' },
  timesHde: 'Ensiklopedia, penjelasan hadis {n}',
  timesUthaymeen: 'Ibnu Utsaimin, fatwa {n}',
  timeName: { morning: 'Pagi', evening: 'Petang', night: 'Malam', sleep: 'Menjelang tidur', waking: 'Saat bangun tidur' },
  noApprovedText: 'Belum ada terjemahan yang diakui untuk teks ini dalam bahasa Anda',
  versionLabel: 'Versi {v}',
}

const ms: VirtueStrings = {
  virtueLabel: 'Kelebihannya',
  virtueNone: 'Hadis ini tidak menyebut kelebihan khusus baginya; kelebihan zikir secara umum:',
  virtueOther: 'Daripada hadis lain:',
  virtueCount: 'Bilangan: {times}',
  virtueWhen: 'Waktu: {when}',
  explainLabel: 'Penjelasan ensiklopedia',
  explainInLang: 'Penjelasannya dalam bahasa anda di ensiklopedia',
  timesLabel: 'Bila dibaca',
  timesDiffer: 'Para ulama mempunyai lebih daripada satu pendapat tentang waktunya; inilah kata-kata mereka berserta rujukannya:',
  timesBinbaz: 'Ibnu Baz, {series}, fatwa {n}',
  binbazSeries: { noor: 'Nur \'ala ad-Darb', duroos: 'Fatwa dalam kuliah' },
  timesHde: 'Ensiklopedia, penjelasan hadis {n}',
  timesUthaymeen: 'Ibnu Uthaimin, fatwa {n}',
  timeName: { morning: 'Pagi', evening: 'Petang', night: 'Malam', sleep: 'Sebelum tidur', waking: 'Ketika bangun tidur' },
  noApprovedText: 'Belum ada terjemahan yang diiktiraf bagi teks ini dalam bahasa anda',
  versionLabel: 'Versi {v}',
}

const tr: VirtueStrings = {
  virtueLabel: 'Fazileti',
  virtueNone: 'Bu hadis ona özel bir fazilet zikretmez; genel olarak zikrin fazileti:',
  virtueOther: 'Başka bir hadisten:',
  virtueCount: 'Sayı: {times}',
  virtueWhen: 'Vakit: {when}',
  explainLabel: 'Ansiklopedinin açıklaması',
  explainInLang: 'Ansiklopedide dilinizdeki açıklaması',
  timesLabel: 'Ne zaman okunur',
  timesDiffer: 'Vakti hakkında âlimlerin birden fazla görüşü vardır; işte kaynaklarıyla sözleri:',
  timesBinbaz: 'İbn Baz, {series}, fetva {n}',
  binbazSeries: { noor: 'Nûr ala\'d-Derb', duroos: 'Derslerdeki fetvalar' },
  timesHde: 'Ansiklopedi, {n} numaralı hadisin açıklaması',
  timesUthaymeen: 'İbn Useymîn, fetva {n}',
  timeName: { morning: 'Sabah', evening: 'Akşam', night: 'Gece', sleep: 'Uyurken', waking: 'Uyanınca' },
  noApprovedText: 'Bu metnin dilinizde henüz onaylı bir tercümesi yok',
  versionLabel: 'Sürüm {v}',
}

const fr: VirtueStrings = {
  virtueLabel: 'Son mérite',
  virtueNone: 'Ce hadith ne mentionne pour lui aucun mérite particulier ; le mérite du rappel d’Allah en général :',
  virtueOther: 'D’un autre hadith :',
  virtueCount: 'Nombre : {times}',
  virtueWhen: 'Moment : {when}',
  explainLabel: 'Explication de l’encyclopédie',
  explainInLang: 'Son explication dans votre langue dans l’encyclopédie',
  timesLabel: 'Quand les dire',
  timesDiffer: 'Les savants ont plus d’un avis sur leur moment ; voici leurs paroles avec leurs références :',
  timesBinbaz: 'Ibn Baz, {series}, fatwa {n}',
  binbazSeries: { noor: 'Nour ‘ala ad-Darb', duroos: 'Fatwas des leçons' },
  timesHde: 'L’encyclopédie, explication du hadith {n}',
  timesUthaymeen: 'Ibn ‘Uthaymîn, fatwa {n}',
  timeName: { morning: 'Matin', evening: 'Soir', night: 'Nuit', sleep: 'Au coucher', waking: 'Au réveil' },
  noApprovedText: 'Pas encore de traduction reconnue de ce texte dans votre langue',
  versionLabel: 'Version {v}',
}

const es: VirtueStrings = {
  virtueLabel: 'Su mérito',
  virtueNone: 'Este hadiz no menciona para él un mérito particular; el mérito del recuerdo de Allah en general:',
  virtueOther: 'De otro hadiz:',
  virtueCount: 'Número: {times}',
  virtueWhen: 'Momento: {when}',
  explainLabel: 'Explicación de la enciclopedia',
  explainInLang: 'Su explicación en tu idioma en la enciclopedia',
  timesLabel: 'Cuándo decirlos',
  timesDiffer: 'Los sabios tienen más de una opinión sobre su momento; estas son sus palabras con sus referencias:',
  timesBinbaz: 'Ibn Baz, {series}, fatua {n}',
  binbazSeries: { noor: 'Nur ‘ala ad-Darb', duroos: 'Fatuas de las lecciones' },
  timesHde: 'La enciclopedia, explicación del hadiz {n}',
  timesUthaymeen: 'Ibn Uzaimín, fatua {n}',
  timeName: { morning: 'Mañana', evening: 'Tarde', night: 'Noche', sleep: 'Al acostarse', waking: 'Al despertar' },
  noApprovedText: 'Aún no hay una traducción reconocida de este texto en tu idioma',
  versionLabel: 'Versión {v}',
}

const bn: VirtueStrings = {
  virtueLabel: 'এর ফযীলত',
  virtueNone: 'এই হাদীসে এর বিশেষ কোনো ফযীলত উল্লেখ করা হয়নি; সাধারণভাবে যিকিরের ফযীলত:',
  virtueOther: 'অন্য একটি হাদীস থেকে:',
  virtueCount: 'সংখ্যা: {times}',
  virtueWhen: 'সময়: {when}',
  explainLabel: 'বিশ্বকোষের ব্যাখ্যা',
  explainInLang: 'বিশ্বকোষে আপনার ভাষায় এর ব্যাখ্যা',
  timesLabel: 'কখন পড়বেন',
  timesDiffer: 'এর সময় নিয়ে আলেমদের একাধিক মত আছে; এগুলো তাঁদের কথা, সূত্রসহ:',
  timesBinbaz: 'ইবনে বায, {series}, ফতোয়া {n}',
  binbazSeries: { noor: 'নূরুন আলাদ দারব', duroos: 'দরসের ফতোয়া' },
  timesHde: 'বিশ্বকোষ, হাদীস {n}-এর ব্যাখ্যা',
  timesUthaymeen: 'ইবনে উসাইমীন, ফতোয়া {n}',
  timeName: { morning: 'সকাল', evening: 'সন্ধ্যা', night: 'রাত', sleep: 'ঘুমানোর সময়', waking: 'ঘুম থেকে জাগার সময়' },
  noApprovedText: 'এই লেখার এখনো আপনার ভাষায় কোনো স্বীকৃত অনুবাদ নেই',
  versionLabel: 'সংস্করণ {v}',
}

const hi: VirtueStrings = {
  virtueLabel: 'इसकी फ़ज़ीलत',
  virtueNone: 'इस हदीस में इसकी कोई ख़ास फ़ज़ीलत बयान नहीं हुई; आम तौर पर ज़िक्र की फ़ज़ीलत:',
  virtueOther: 'एक दूसरी हदीस से:',
  virtueCount: 'संख्या: {times}',
  virtueWhen: 'समय: {when}',
  explainLabel: 'विश्वकोश की व्याख्या',
  explainInLang: 'विश्वकोश में आपकी भाषा में इसकी व्याख्या',
  timesLabel: 'कब पढ़ें',
  timesDiffer: 'इनके समय के बारे में विद्वानों के एक से अधिक मत हैं; ये उनकी बातें हवालों के साथ हैं:',
  timesBinbaz: 'इब्ने बाज़, {series}, फ़तवा {n}',
  binbazSeries: { noor: 'नूरुन अलद-दर्ब', duroos: 'दरसों के फ़तवे' },
  timesHde: 'विश्वकोश, हदीस {n} की व्याख्या',
  timesUthaymeen: 'इब्ने उसैमीन, फ़तवा {n}',
  timeName: { morning: 'सुबह', evening: 'शाम', night: 'रात', sleep: 'सोते समय', waking: 'जागते समय' },
  noApprovedText: 'इस पाठ का अभी आपकी भाषा में कोई मान्य अनुवाद नहीं है',
  versionLabel: 'संस्करण {v}',
}

export const VIRTUE_TABLE_ID = 'web/src/v2/daily/adhkar/strings-virtue.ts#VIRTUE_TEXT'
/** Through `withPacks`: the ten here, the later languages in their packs. */
export const VIRTUE_TEXT: Record<Lang, VirtueStrings> = withPacks<VirtueStrings>(VIRTUE_TABLE_ID, { ar, en, ur, id, ms, tr, fr, es, bn, hi })
