import type { Lang } from '../../../shared/api'
import { withPacks } from '../i18n/pack-core'
import type { BaseLang } from '../../../shared/langs'

// Strings of Quran Foundation's extras (add-on 0072-add71). Arabic and English reviewed, the eight others machine-
// translated like the rest of the interface. The name «Quran Foundation» is a proper name, written beside each line as
// its own link (the add-on's «من Quran Foundation»), never inside the Arabic sentence itself.

/** Under the page's source line, where QCF pages are drawn: followed by the link «Quran Foundation». */
const QF_PAGES_CREDIT_BASE: Record<BaseLang, string> = {
  ar: 'خطوط صفحات المصحف من',
  en: 'Mushaf page fonts from',
  ur: 'مصحف کے صفحات کے خطوط از',
  id: 'Fon halaman mushaf dari',
  ms: 'Fon halaman mushaf daripada',
  tr: 'Mushaf sayfa yazı tipleri:',
  fr: 'Polices des pages du Mushaf :',
  es: 'Fuentes de las páginas del Mushaf:',
  bn: 'মুসহাফের পৃষ্ঠার ফন্ট:',
  hi: 'मुसहफ़ के पृष्ठों के फ़ॉन्ट:',
}
export const QF_PAGES_CREDIT: Record<Lang, string> = withPacks<string>('web/src/quran/qf-strings.ts#QF_PAGES_CREDIT', QF_PAGES_CREDIT_BASE)

/** The recitation's credit for a Quran Foundation reciter, in place of mp3quran's: followed by the link. */
const QF_RECITATION_CREDIT_BASE: Record<BaseLang, string> = {
  ar: 'التلاوة بصوت {name} من',
  en: 'Recited by {name}, from',
  ur: 'تلاوت: {name}، از',
  id: 'Tilawah oleh {name}, dari',
  ms: 'Bacaan oleh {name}, daripada',
  tr: 'Tilavet: {name}, kaynak:',
  fr: 'Récitation par {name}, source :',
  es: 'Recitación de {name}, fuente:',
  bn: 'তিলাওয়াত: {name}, উৎস:',
  hi: 'तिलावत: {name}, स्रोत:',
}
export const QF_RECITATION_CREDIT: Record<Lang, string> = withPacks<string>('web/src/quran/qf-strings.ts#QF_RECITATION_CREDIT', QF_RECITATION_CREDIT_BASE)

/** In the reciters' list, under the Quran Foundation reciters: followed by the link. */
const QF_RECITERS_NOTE_BASE: Record<BaseLang, string> = {
  ar: 'بعض هذه التلاوات من',
  en: 'Some of these recitations are from',
  ur: 'ان میں سے کچھ تلاوتیں از',
  id: 'Sebagian tilawah ini dari',
  ms: 'Sebahagian bacaan ini daripada',
  tr: 'Bu tilavetlerin bir kısmının kaynağı:',
  fr: 'Certaines de ces récitations proviennent de',
  es: 'Algunas de estas recitaciones provienen de',
  bn: 'এর কিছু তিলাওয়াতের উৎস:',
  hi: 'इनमें से कुछ तिलावतों का स्रोत:',
}
export const QF_RECITERS_NOTE: Record<Lang, string> = withPacks<string>('web/src/quran/qf-strings.ts#QF_RECITERS_NOTE', QF_RECITERS_NOTE_BASE)

/** Where a download would be, for a Quran Foundation reciter while Content Sync is not open to us (add71 §1). */
const QF_NO_OFFLINE_BASE: Record<BaseLang, string> = {
  ar: 'تلاوة هذا القارئ للاستماع بالاتصال فقط، ولا تُنزَّل للاستماع بلا إنترنت.',
  en: 'This reciter can be heard online only; his recitation does not download for offline listening.',
  ur: 'اس قاری کی تلاوت صرف انٹرنیٹ پر سنی جا سکتی ہے، آف لائن سننے کے لیے ڈاؤن لوڈ نہیں ہوتی۔',
  id: 'Tilawah qari ini hanya dapat didengar secara daring dan tidak dapat diunduh untuk didengar luring.',
  ms: 'Bacaan qari ini hanya boleh didengar dalam talian dan tidak boleh dimuat turun untuk didengar luar talian.',
  tr: 'Bu kârinin tilaveti yalnızca çevrimiçi dinlenebilir; çevrimdışı dinlemek için indirilemez.',
  fr: 'Ce récitateur s’écoute en ligne seulement ; sa récitation ne se télécharge pas pour une écoute hors ligne.',
  es: 'Este recitador solo se escucha en línea; su recitación no se descarga para escucharla sin conexión.',
  bn: 'এই ক্বারীর তিলাওয়াত শুধু অনলাইনে শোনা যায়; অফলাইনে শোনার জন্য ডাউনলোড হয় না।',
  hi: 'इस क़ारी की तिलावत केवल ऑनलाइन सुनी जा सकती है; ऑफ़लाइन सुनने के लिए डाउनलोड नहीं होती।',
}
export const QF_NO_OFFLINE: Record<Lang, string> = withPacks<string>('web/src/quran/qf-strings.ts#QF_NO_OFFLINE', QF_NO_OFFLINE_BASE)
