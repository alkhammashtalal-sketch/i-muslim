// «الترجمة قيد التنفيذ» and «اسأل عن معناه» (add-on 0072-add241 §1; Talal 22 November 22:33 and 22:41): where the reader's
// language has no translation of an explanation and the Arabic stands in its place, one quiet line saying its translation
// is on the way, and a button that opens the device's mail app to the support address. Every string is in the reader's
// interface language, never Arabic unless the interface is Arabic; «اسأل عن معناه» is the button's meaning, not its text
// in every language.
// Add-ons 0072-add242 §2 and add243 §1, §5: the «ترجمة فورية» keys (instant…), Arabic and English here, the rest pending
// with add241's keys under the same rules (relay/w1/0072-review-queue/add241-strings.json, appended).
// Add-on 0072-add243 §1 (over add241 where it touches): the line, then one quiet row: [«ترجمة فورية», another agent's slot,
// instant-slot.ts] [«ما فهمت؟», which drafts the question in «اسأل»] [«راسلنا», a small text link to the mail].
//
// Arabic and English are written here. PENDING TRANSLATION: the eight beside them (ur … hi) hold English's text until
// the translators of add-on 0072-add241 §1.3 (add237 §3: Haiku translates, Sonnet reviews, the gate) write their own;
// the later languages read English's from their packs until then (web/src/i18n/pack-core.ts), the 16 world languages
// the same (their packs, else English), and the nine whose interface is still English keep English like the rest of it.
// The list of keys, their context and the files to fill: relay/w1/0072-review-queue/add241-strings.json. The languages
// still to be written are ADD241_PENDING below; worker/test/pending-translation-0072-add241.test.ts holds it exact, so
// it only shrinks as each language arrives.
import type { Lang } from '../../../../shared/api'
import { withPacks } from '../../i18n/pack-core'
import type { BaseLang } from '../../../../shared/langs'

export type PendingStrings = {
  /** The quiet line above the Arabic. */
  note: string
  /** «ما فهمت؟»: the row's secondary button (add-on 0072-add243 §1), which opens «اسأل» with the question drafted. */
  unclear: string
  /** Its name for a screen reader: its visible words first (WCAG 2.5.3), then what it does. */
  unclearLabel: string
  /** «راسلنا»: the row's small text link that opens the device's mail app (add-on 0072-add241 §1.2). */
  mail: string
  /** Its name for a screen reader: its visible word first, then that it opens the mail app. */
  mailLabel: string
  /** The one line the mail's body starts with; the reader writes the question under it. */
  mailBody: string
  /** The short line shown when no mail app opened and the address was copied instead. */
  copied: string
  /** The question «ما فهمت؟» drafts in the question box, by what stands in Arabic; {ref} is the verse (2:255), the
   *  hadith's number, or the Name as written. The reader reads it and sends it, under «اسأل»'s own rules. */
  draftTafsir: string
  draftHadithSharh: string
  draftHadithBenefits: string
  draftNamesSharh: string
  /** «ترجمة فورية» (add-ons 0072-add242 §2, add243 §1): the row's main button, shown only where the iPhone can translate
   *  the pair on the device. */
  instant: string
  /** Its name for a screen reader: its visible words first, then that the device translates the text. */
  instantLabel: string
  /** The button's words while the device translates. */
  instantBusy: string
  /** The fixed label above the instant translation, under the Arabic (add242 §2.4). */
  instantNote: string
  /** «إخفاء»: the small link that hides the instant translation (add243 §5.2). */
  instantHide: string
  /** Its name for a screen reader: its visible word first, then what it hides. */
  instantHideLabel: string
  /** The quiet line when the device could not translate now (the Arabic stays as it is). */
  instantFailed: string
}

const AR: PendingStrings = {
  note: 'ترجمة هذا النص إلى لغتك قيد التنفيذ',
  unclear: 'ما فهمت؟',
  unclearLabel: 'ما فهمت؟ اسأل عن معنى هذا النص',
  mail: 'راسلنا',
  mailLabel: 'راسلنا، يفتح تطبيق البريد',
  mailBody: 'اكتب هنا سؤالك عن معنى هذا النص.',
  copied: 'نُسخ البريد',
  draftTafsir: 'ما معنى تفسير الآية {ref}؟',
  draftHadithSharh: 'ما معنى شرح الحديث رقم {ref}؟',
  draftHadithBenefits: 'ما فوائد الحديث رقم {ref}؟',
  draftNamesSharh: 'ما معنى اسم الله {ref}؟',
  instant: 'ترجمة فورية',
  instantLabel: 'ترجمة فورية، يترجم جهازك هذا النص',
  instantBusy: 'جارٍ الترجمة…',
  instantNote: 'ترجمة آلية فورية، غير مراجعة',
  instantHide: 'إخفاء',
  instantHideLabel: 'إخفاء الترجمة الفورية',
  instantFailed: 'تعذّرت الترجمة الآن، والنص العربي كما هو',
}
const EN: PendingStrings = {
  note: 'The translation of this text into your language is in progress',
  unclear: 'Not clear?',
  unclearLabel: 'Not clear? Ask about the meaning of this text',
  mail: 'Write to us',
  mailLabel: 'Write to us, opens your mail app',
  mailBody: 'Please write your question about the meaning of this text here.',
  copied: 'Email address copied',
  draftTafsir: 'What does the tafsir of ayah {ref} mean?',
  draftHadithSharh: 'What does the explanation of hadith number {ref} mean?',
  draftHadithBenefits: 'What are the benefits of hadith number {ref}?',
  draftNamesSharh: 'What does the name of Allah {ref} mean?',
  instant: 'Instant translation',
  instantLabel: 'Instant translation, your device translates this text',
  instantBusy: 'Translating…',
  instantNote: 'Instant machine translation, not reviewed',
  instantHide: 'Hide',
  instantHideLabel: 'Hide the instant translation',
  instantFailed: 'The translation could not be made now; the Arabic text stays as it is',
}

const UR: PendingStrings = {
  note: 'اس متن کا آپ کی زبان میں ترجمہ جاری ہے',
  unclear: 'سمجھ نہیں آیا؟',
  unclearLabel: 'سمجھ نہیں آیا؟ اس متن کے معنی کے بارے میں پوچھیں',
  mail: 'ہمیں لکھیں',
  mailLabel: 'ہمیں لکھیں، ای میل ایپ کھلے گی',
  mailBody: 'براہ کرم اس متن کے معنی کے بارے میں اپنا سوال یہاں لکھیں۔',
  copied: 'ای میل کاپی ہو گیا',
  draftTafsir: 'آیت {ref} کی تفسیر کا کیا مطلب ہے؟',
  draftHadithSharh: 'حدیث نمبر {ref} کی شرح کا کیا مطلب ہے؟',
  draftHadithBenefits: 'حدیث نمبر {ref} کے فوائد کیا ہیں؟',
  draftNamesSharh: 'اللہ کے نام {ref} کا کیا مطلب ہے؟',
  instant: 'فوری ترجمہ',
  instantLabel: 'فوری ترجمہ، آپ کا آلہ یہ متن ترجمہ کرتا ہے',
  instantBusy: 'ترجمہ ہو رہا ہے…',
  instantNote: 'فوری مشینی ترجمہ، غیر مراجعہ شدہ',
  instantHide: 'چھپائیں',
  instantHideLabel: 'چھپائیں: فوری ترجمہ',
  instantFailed: 'ابھی ترجمہ نہیں ہو سکا، عربی متن جوں کا توں ہے',
}
const ID: PendingStrings = {
  note: 'Terjemahan teks ini ke dalam bahasa Anda sedang dikerjakan',
  unclear: 'Belum jelas?',
  unclearLabel: 'Belum jelas? Tanyakan tentang makna teks ini',
  mail: 'Tulis kepada kami',
  mailLabel: 'Tulis kepada kami, membuka aplikasi surel',
  mailBody: 'Silakan tulis pertanyaan Anda tentang makna teks ini di sini.',
  copied: 'Alamat surel disalin',
  draftTafsir: 'Apa makna tafsir ayat {ref}?',
  draftHadithSharh: 'Apa makna syarah hadis nomor {ref}?',
  draftHadithBenefits: 'Apa manfaat hadis nomor {ref}?',
  draftNamesSharh: 'Apa makna nama Allah {ref}?',
  instant: 'Terjemahan instan',
  instantLabel: 'Terjemahan instan, perangkat Anda menerjemahkan teks ini',
  instantBusy: 'Sedang menerjemahkan…',
  instantNote: 'Terjemahan mesin instan, belum ditinjau',
  instantHide: 'Sembunyikan',
  instantHideLabel: 'Sembunyikan terjemahan instan',
  instantFailed: 'Terjemahan belum dapat dibuat sekarang; teks Arab tetap seperti semula',
}
const MS: PendingStrings = {
  note: 'Terjemahan teks ini ke dalam bahasa anda sedang dalam proses',
  unclear: 'Belum faham?',
  unclearLabel: 'Belum faham? Tanya tentang maksud teks ini',
  mail: 'Tulis kepada kami',
  mailLabel: 'Tulis kepada kami, membuka aplikasi e-mel',
  mailBody: 'Sila tulis soalan anda tentang maksud teks ini di sini.',
  copied: 'Alamat e-mel telah disalin',
  draftTafsir: 'Apakah maksud tafsir ayat {ref}?',
  draftHadithSharh: 'Apakah maksud syarah hadis nombor {ref}?',
  draftHadithBenefits: 'Apakah faedah hadis nombor {ref}?',
  draftNamesSharh: 'Apakah maksud nama Allah {ref}?',
  instant: 'Terjemahan segera',
  instantLabel: 'Terjemahan segera, peranti anda menterjemah teks ini',
  instantBusy: 'Sedang menterjemah…',
  instantNote: 'Terjemahan mesin segera, belum disemak',
  instantHide: 'Sembunyikan',
  instantHideLabel: 'Sembunyikan terjemahan segera',
  instantFailed: 'Terjemahan tidak dapat dibuat sekarang; teks Arab kekal seperti asal',
}
const TR: PendingStrings = {
  note: 'Bu metnin dilinize çevirisi devam ediyor',
  unclear: 'Anlamadınız mı?',
  unclearLabel: 'Anlamadınız mı? Bu metnin anlamını sorun',
  mail: 'Bize yazın',
  mailLabel: 'Bize yazın, e-posta uygulaması açılır',
  mailBody: 'Lütfen bu metnin anlamıyla ilgili sorunuzu buraya yazın.',
  copied: 'E-posta adresi kopyalandı',
  draftTafsir: '{ref} ayetinin tefsiri ne anlama geliyor?',
  draftHadithSharh: '{ref} numaralı hadisin şerhi ne anlama geliyor?',
  draftHadithBenefits: '{ref} numaralı hadisin faydaları nelerdir?',
  draftNamesSharh: 'Allah\'ın {ref} ismi ne anlama geliyor?',
  instant: 'Anlık çeviri',
  instantLabel: 'Anlık çeviri, cihazınız bu metni çevirir',
  instantBusy: 'Çevriliyor…',
  instantNote: 'Anlık makine çevirisi, gözden geçirilmedi',
  instantHide: 'Gizle',
  instantHideLabel: 'Gizle: anlık çeviri',
  instantFailed: 'Çeviri şimdi yapılamadı; Arapça metin olduğu gibi kalıyor',
}
const FR: PendingStrings = {
  note: 'La traduction de ce texte dans votre langue est en cours',
  unclear: 'Pas clair ?',
  unclearLabel: 'Pas clair ? Demander le sens de ce texte',
  mail: 'Écrivez-nous',
  mailLabel: 'Écrivez-nous, ouvre votre application de messagerie',
  mailBody: 'Veuillez écrire ici votre question sur le sens de ce texte.',
  copied: 'Adresse e-mail copiée',
  draftTafsir: 'Que signifie le tafsir du verset {ref} ?',
  draftHadithSharh: 'Que signifie le commentaire du hadith numéro {ref} ?',
  draftHadithBenefits: 'Quels sont les enseignements du hadith numéro {ref} ?',
  draftNamesSharh: 'Que signifie le nom d\'Allah {ref} ?',
  instant: 'Traduction instantanée',
  instantLabel: 'Traduction instantanée, votre appareil traduit ce texte',
  instantBusy: 'Traduction en cours…',
  instantNote: 'Traduction automatique instantanée, non relue',
  instantHide: 'Masquer',
  instantHideLabel: 'Masquer la traduction instantanée',
  instantFailed: 'La traduction n’a pas pu être faite maintenant ; le texte arabe reste tel quel',
}
const ES: PendingStrings = {
  note: 'La traducción de este texto a tu idioma está en curso',
  unclear: '¿No lo entendiste?',
  unclearLabel: '¿No lo entendiste? Pregunta por el significado de este texto',
  mail: 'Escríbenos',
  mailLabel: 'Escríbenos, abre tu aplicación de correo',
  mailBody: 'Escribe aquí tu pregunta sobre el significado de este texto.',
  copied: 'Dirección de correo copiada',
  draftTafsir: '¿Qué significa el tafsir del versículo {ref}?',
  draftHadithSharh: '¿Qué significa la explicación del hadiz número {ref}?',
  draftHadithBenefits: '¿Cuáles son las enseñanzas del hadiz número {ref}?',
  draftNamesSharh: '¿Qué significa el nombre de Allah {ref}?',
  instant: 'Traducción instantánea',
  instantLabel: 'Traducción instantánea, tu dispositivo traduce este texto',
  instantBusy: 'Traduciendo…',
  instantNote: 'Traducción automática instantánea, sin revisar',
  instantHide: 'Ocultar',
  instantHideLabel: 'Ocultar la traducción instantánea',
  instantFailed: 'No se pudo traducir ahora; el texto árabe se mantiene como está',
}
const BN: PendingStrings = {
  note: 'এই লেখার আপনার ভাষায় অনুবাদ চলছে',
  unclear: 'বুঝতে পারেননি?',
  unclearLabel: 'বুঝতে পারেননি? এই লেখার অর্থ সম্পর্কে জিজ্ঞাসা করুন',
  mail: 'আমাদের লিখুন',
  mailLabel: 'আমাদের লিখুন, মেইল অ্যাপ খুলবে',
  mailBody: 'অনুগ্রহ করে এই লেখার অর্থ সম্পর্কে আপনার প্রশ্নটি এখানে লিখুন।',
  copied: 'মেইল ঠিকানা কপি করা হয়েছে',
  draftTafsir: 'আয়াত {ref}-এর তাফসির বলতে কী বোঝায়?',
  draftHadithSharh: 'হাদিস নম্বর {ref}-এর ব্যাখ্যা বলতে কী বোঝায়?',
  draftHadithBenefits: 'হাদিস নম্বর {ref}-এর শিক্ষাগুলো কী?',
  draftNamesSharh: 'আল্লাহর নাম {ref}-এর অর্থ কী?',
  instant: 'তাৎক্ষণিক অনুবাদ',
  instantLabel: 'তাৎক্ষণিক অনুবাদ, আপনার ডিভাইস এই লেখা অনুবাদ করে',
  instantBusy: 'অনুবাদ হচ্ছে…',
  instantNote: 'তাৎক্ষণিক যান্ত্রিক অনুবাদ, পর্যালোচনা করা হয়নি',
  instantHide: 'লুকান',
  instantHideLabel: 'লুকান: তাৎক্ষণিক অনুবাদ',
  instantFailed: 'এখন অনুবাদ করা যায়নি; আরবি লেখা যেমন আছে তেমনই থাকবে',
}
const HI: PendingStrings = {
  note: 'इस पाठ का आपकी भाषा में अनुवाद जारी है',
  unclear: 'समझ नहीं आया?',
  unclearLabel: 'समझ नहीं आया? इस पाठ के अर्थ के बारे में पूछें',
  mail: 'हमें लिखें',
  mailLabel: 'हमें लिखें, मेल ऐप खुलेगा',
  mailBody: 'कृपया इस पाठ के अर्थ के बारे में अपना प्रश्न यहाँ लिखें।',
  copied: 'ईमेल पता कॉपी किया गया',
  draftTafsir: 'आयत {ref} की तफ़सीर का क्या अर्थ है?',
  draftHadithSharh: 'हदीस नंबर {ref} की शरह का क्या अर्थ है?',
  draftHadithBenefits: 'हदीस नंबर {ref} के फ़ायदे क्या हैं?',
  draftNamesSharh: 'अल्लाह के नाम {ref} का क्या अर्थ है?',
  instant: 'तत्काल अनुवाद',
  instantLabel: 'तत्काल अनुवाद, आपका उपकरण यह पाठ अनुवाद करता है',
  instantBusy: 'अनुवाद हो रहा है…',
  instantNote: 'तत्काल मशीनी अनुवाद, समीक्षा नहीं की गई',
  instantHide: 'छिपाएँ',
  instantHideLabel: 'छिपाएँ: तत्काल अनुवाद',
  instantFailed: 'अभी अनुवाद नहीं हो सका; अरबी पाठ जैसा है वैसा रहेगा',
}

// The eight languages beside Arabic and English hold their own text (add241 §1.3, add242; reviewed add237 §3).
const PENDING_TR_BASE: Record<BaseLang, PendingStrings> = {
  ar: AR,
  en: EN,
  ur: UR,
  id: ID,
  ms: MS,
  tr: TR,
  fr: FR,
  es: ES,
  bn: BN,
  hi: HI,
}

export const PENDING_TR_TABLE_ID = 'web/src/v2/pending/strings.ts#PENDING_TR'
export const PENDING_TR: Record<Lang, PendingStrings> = withPacks<PendingStrings>(PENDING_TR_TABLE_ID, PENDING_TR_BASE)

/** The interface languages that still read English's text for these strings: Fulfulde (ff) only, by Talal's ruling (no
 *  native reader has seen a Fulfulde version; English until one does). Every other served language has its own: the eight
 *  of this file, the 22 packs, ko and the world languages with their own interface (om lg ln rn ak). Not listed, by design:
 *  Arabic and English (written here) and the nine world languages whose whole interface is still English (aa dag kbd nqo
 *  yao mos luy ilp mdh). */
export const ADD241_PENDING: readonly string[] = ['ff']
