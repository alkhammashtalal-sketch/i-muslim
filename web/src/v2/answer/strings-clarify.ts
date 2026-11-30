// The unclear question's card (add-ons 0072-add262 and 0072-add265; Talal approved the three shapes on the page
// «السؤال غير الواضح»). Interface lines only: the aspects, questions and near texts are the engine's stored text, shown
// as they come. Arabic written for the card (the badge is Talal's own wording on the vote page); English reviewed; the
// other eight here and the later languages' packs are machine translations of the interface, to be reviewed by another
// model before the release as every interface batch is (CLAUDE.md §4; translation search first:
// relay/w1/0072-review-queue/translation-search-all-clarify-ui.md).
import type { BaseLang, Lang } from '../../../../shared/langs'
import { withPacks } from '../../i18n/pack-core'

export type ClarifyStrings = {
  /** The badge over the part that asks to understand (the vote page's shape 3). */
  understand: string
  /** Over the aspect chips (the chosen fatwas' own subtopics). */
  aspects: string
  /** Under the aspect chips: where they come from. */
  aspectsSrc: string
  /** The free-text box's label with no aspect over it. */
  write: string
  /** The free-text box's label under the aspects. */
  writeOr: string
  /** {q}: the reader's first question, kept and searched with the clarification. */
  keep: string
  /** Over the stored questions (the vote page's shape 1). */
  didYouMean: string
  fromFatwas: string
  fromHadiths: string
  fromApp: string
  /** The near texts' badge (the vote page's shape 2), Talal's own wording. */
  nearBadge: string
  /** A chip's name for the screen reader: {q} is the chip's text, sent as a question. */
  askThis: string
}

const CLARIFY_BASE: Record<BaseLang, ClarifyStrings> = {
  ar: {
    understand: 'ساعدني أفهم سؤالك',
    aspects: 'عن أي جانب تسأل؟',
    aspectsSrc: 'الجوانب من أبواب الفتاوى المنشورة في المصادر المعتمدة',
    write: 'اكتب توضيحك',
    writeOr: 'أو اكتب توضيحك',
    keep: 'سأبحث في سؤالك الأول «{q}» مع توضيحك معًا.',
    didYouMean: 'هل تقصد أحد هذه الأسئلة؟',
    fromFatwas: 'من أسئلة الفتاوى المنشورة',
    fromHadiths: 'من عناوين موسوعة الأحاديث النبوية',
    fromApp: 'من الأسئلة المقترحة في التطبيق',
    nearBadge: 'قريبة من سؤالك وليست جوابًا مباشرًا',
    askThis: 'اسأل: {q}',
  },
  en: {
    understand: 'Help me understand your question',
    aspects: 'Which aspect are you asking about?',
    aspectsSrc: 'These aspects are chapter titles of fatwas published in the approved sources',
    write: 'Write what you mean',
    writeOr: 'Or write what you mean',
    keep: 'I will search your first question “{q}” together with what you write.',
    didYouMean: 'Did you mean one of these?',
    fromFatwas: 'From the questions of published fatwas',
    fromHadiths: 'From the titles of the Encyclopedia of Translated Prophetic Hadiths',
    fromApp: 'From the app’s suggested questions',
    nearBadge: 'Near your question, not a direct answer',
    askThis: 'Ask: {q}',
  },
  ur: {
    understand: 'سوال سمجھنے میں میری مدد کیجیے',
    aspects: 'آپ اس کے کس پہلو کے بارے میں پوچھ رہے ہیں؟',
    aspectsSrc: 'یہ پہلو معتمد مصادر میں شائع شدہ فتاویٰ کے ابواب کے عنوانات ہیں',
    write: 'اپنی وضاحت لکھیں',
    writeOr: 'یا اپنی وضاحت لکھیں',
    keep: 'میں آپ کے پہلے سوال «{q}» کو آپ کی وضاحت کے ساتھ ملا کر تلاش کروں گا۔',
    didYouMean: 'کیا آپ کی مراد ان میں سے کوئی سوال ہے؟',
    fromFatwas: 'شائع شدہ فتاویٰ کے سوالات سے',
    fromHadiths: 'مترجم احادیثِ نبویہ کے انسائیکلوپیڈیا کے عنوانات سے',
    fromApp: 'ایپ کے تجویز کردہ سوالات سے',
    nearBadge: 'آپ کے سوال کے قریب، براہِ راست جواب نہیں',
    askThis: 'پوچھیں: {q}',
  },
  id: {
    understand: 'Bantu saya memahami pertanyaan Anda',
    aspects: 'Aspek mana yang Anda tanyakan?',
    aspectsSrc: 'Aspek-aspek ini adalah judul bab fatwa yang diterbitkan dalam sumber-sumber yang diakui',
    write: 'Tulis maksud Anda',
    writeOr: 'Atau tulis maksud Anda',
    keep: 'Saya akan mencari pertanyaan pertama Anda “{q}” bersama penjelasan Anda.',
    didYouMean: 'Apakah maksud Anda salah satu dari ini?',
    fromFatwas: 'Dari pertanyaan fatwa yang diterbitkan',
    fromHadiths: 'Dari judul-judul Ensiklopedia Hadis Nabi Terjemahan',
    fromApp: 'Dari pertanyaan yang disarankan aplikasi',
    nearBadge: 'Dekat dengan pertanyaan Anda, bukan jawaban langsung',
    askThis: 'Tanyakan: {q}',
  },
  ms: {
    understand: 'Bantu saya memahami soalan anda',
    aspects: 'Aspek mana yang anda tanyakan?',
    aspectsSrc: 'Aspek-aspek ini ialah tajuk bab fatwa yang diterbitkan dalam sumber-sumber yang diiktiraf',
    write: 'Tulis maksud anda',
    writeOr: 'Atau tulis maksud anda',
    keep: 'Saya akan mencari soalan pertama anda “{q}” bersama penjelasan anda.',
    didYouMean: 'Adakah maksud anda salah satu daripada ini?',
    fromFatwas: 'Daripada soalan fatwa yang diterbitkan',
    fromHadiths: 'Daripada tajuk-tajuk Ensiklopedia Hadis Nabi Terjemahan',
    fromApp: 'Daripada soalan yang dicadangkan aplikasi',
    nearBadge: 'Hampir dengan soalan anda, bukan jawapan langsung',
    askThis: 'Tanya: {q}',
  },
  tr: {
    understand: 'Sorunuzu anlamama yardım edin',
    aspects: 'Hangi yönünü soruyorsunuz?',
    aspectsSrc: 'Bu yönler, onaylı kaynaklarda yayımlanmış fetvaların bölüm başlıklarıdır',
    write: 'Ne demek istediğinizi yazın',
    writeOr: 'Ya da ne demek istediğinizi yazın',
    keep: 'İlk sorunuz “{q}” ile yazdığınızı birlikte arayacağım.',
    didYouMean: 'Bunlardan birini mi kastettiniz?',
    fromFatwas: 'Yayımlanmış fetvaların sorularından',
    fromHadiths: 'Tercümeli Nebevî Hadisler Ansiklopedisi başlıklarından',
    fromApp: 'Uygulamanın önerdiği sorulardan',
    nearBadge: 'Sorunuza yakın, doğrudan bir cevap değil',
    askThis: 'Sor: {q}',
  },
  fr: {
    understand: 'Aidez-moi à comprendre votre question',
    aspects: 'Sur quel aspect porte votre question ?',
    aspectsSrc: 'Ces aspects sont des titres de chapitres de fatwas publiées dans les sources reconnues',
    write: 'Écrivez ce que vous voulez dire',
    writeOr: 'Ou écrivez ce que vous voulez dire',
    keep: 'Je chercherai votre première question « {q} » avec ce que vous écrivez.',
    didYouMean: 'Vouliez-vous dire l’une de ces questions ?',
    fromFatwas: 'Questions de fatwas publiées',
    fromHadiths: 'Titres de l’Encyclopédie des hadiths prophétiques traduits',
    fromApp: 'Questions suggérées par l’application',
    nearBadge: 'Proche de votre question, pas une réponse directe',
    askThis: 'Demander : {q}',
  },
  es: {
    understand: 'Ayúdame a entender tu pregunta',
    aspects: '¿Sobre qué aspecto preguntas?',
    aspectsSrc: 'Estos aspectos son títulos de capítulos de fetuas publicadas en las fuentes reconocidas',
    write: 'Escribe lo que quieres decir',
    writeOr: 'O escribe lo que quieres decir',
    keep: 'Buscaré tu primera pregunta «{q}» junto con lo que escribas.',
    didYouMean: '¿Quisiste decir alguna de estas?',
    fromFatwas: 'De las preguntas de fetuas publicadas',
    fromHadiths: 'De los títulos de la Enciclopedia de hadices proféticos traducidos',
    fromApp: 'De las preguntas sugeridas por la aplicación',
    nearBadge: 'Cerca de tu pregunta, no es una respuesta directa',
    askThis: 'Preguntar: {q}',
  },
  bn: {
    understand: 'আপনার প্রশ্নটি বুঝতে আমাকে সাহায্য করুন',
    aspects: 'আপনি এর কোন দিক সম্পর্কে জানতে চাইছেন?',
    aspectsSrc: 'এই দিকগুলো স্বীকৃত উৎসে প্রকাশিত ফতোয়ার অধ্যায়ের শিরোনাম',
    write: 'আপনি কী বোঝাতে চান লিখুন',
    writeOr: 'অথবা আপনি কী বোঝাতে চান লিখুন',
    keep: 'আপনার প্রথম প্রশ্ন “{q}” আর আপনার লেখা একসাথে খুঁজব।',
    didYouMean: 'আপনি কি এগুলোর কোনোটি বোঝাতে চেয়েছেন?',
    fromFatwas: 'প্রকাশিত ফতোয়ার প্রশ্ন থেকে',
    fromHadiths: 'অনূদিত নববী হাদীস বিশ্বকোষের শিরোনাম থেকে',
    fromApp: 'অ্যাপের প্রস্তাবিত প্রশ্ন থেকে',
    nearBadge: 'আপনার প্রশ্নের কাছাকাছি, সরাসরি উত্তর নয়',
    askThis: 'জিজ্ঞাসা করুন: {q}',
  },
  hi: {
    understand: 'अपना सवाल समझने में मेरी मदद करें',
    aspects: 'आप इसके किस पहलू के बारे में पूछ रहे हैं?',
    aspectsSrc: 'ये पहलू मान्य स्रोतों में प्रकाशित फ़तवों के अध्यायों के शीर्षक हैं',
    write: 'आप क्या कहना चाहते हैं, लिखें',
    writeOr: 'या आप क्या कहना चाहते हैं, लिखें',
    keep: 'मैं आपके पहले सवाल “{q}” को आपके लिखे के साथ मिलाकर खोजूँगा।',
    didYouMean: 'क्या आपका मतलब इनमें से कोई सवाल है?',
    fromFatwas: 'प्रकाशित फ़तवों के सवालों से',
    fromHadiths: 'अनूदित नबवी हदीस विश्वकोश के शीर्षकों से',
    fromApp: 'ऐप के सुझाए गए सवालों से',
    nearBadge: 'आपके सवाल के क़रीब, सीधा जवाब नहीं',
    askThis: 'पूछें: {q}',
  },
}

export const CLARIFY: Record<Lang, ClarifyStrings> = withPacks<ClarifyStrings>('web/src/v2/answer/strings-clarify.ts#CLARIFY', CLARIFY_BASE)
