// «المكتبة» in the premium design (relay/w1/topics/library-premium.md B13), behind VITE_POLISH_LIBRARY: its new interface
// words, labels only. Arabic and English written for it, short and calm (CLAUDE.md §11); the other eight here and the
// later languages in their packs (web/src/i18n/packs/<code>.json) machine-translated like the rest of the interface, in
// the same work (CLAUDE.md §4). No book's title, author or publisher is here: those are data/library.json's alone, and
// the screen's other words are «الكتب»'s own (strings-library.ts).
import type { Lang } from '../../../../shared/api'
import { withPacks } from '../../i18n/pack-core'

const ar = {
  /** the one line above the shelves that says what the red ribbon means (23:00) */
  legend: 'الكتاب الذي فيه شريط يُقرأ داخل التطبيق، وغيره يُفتح في موقعه.',
  /** a spine's state for the screen reader, after its title */
  readsHere: 'يُقرأ هنا',
  opensOnSite: 'يُفتح في موقعه',
}
export type LbpStrings = typeof ar

const en: LbpStrings = {
  legend: 'A book with a ribbon is read in the app; the others open on their own sites.',
  readsHere: 'Read here',
  opensOnSite: 'Opens on its site',
}

const ur: LbpStrings = {
  legend: 'جس کتاب میں ربن ہے وہ ایپ کے اندر پڑھی جاتی ہے، اور باقی اپنی ویب سائٹ پر کھلتی ہیں۔',
  readsHere: 'یہیں پڑھیں',
  opensOnSite: 'اپنی ویب سائٹ پر کھلتی ہے',
}

const id: LbpStrings = {
  legend: 'Buku yang berpita dibaca di dalam aplikasi; yang lain dibuka di situsnya sendiri.',
  readsHere: 'Dibaca di sini',
  opensOnSite: 'Dibuka di situsnya',
}

const ms: LbpStrings = {
  legend: 'Buku yang berreben dibaca dalam aplikasi; yang lain dibuka di laman webnya sendiri.',
  readsHere: 'Dibaca di sini',
  opensOnSite: 'Dibuka di laman webnya',
}

const tr: LbpStrings = {
  legend: 'Kurdeleli kitap uygulamanın içinde okunur; diğerleri kendi sitelerinde açılır.',
  readsHere: 'Burada okunur',
  opensOnSite: 'Kendi sitesinde açılır',
}

const fr: LbpStrings = {
  legend: 'Un livre avec un signet se lit dans l’application ; les autres s’ouvrent sur leur propre site.',
  readsHere: 'Se lit ici',
  opensOnSite: 'S’ouvre sur son site',
}

const es: LbpStrings = {
  legend: 'El libro con cinta se lee dentro de la aplicación; los demás se abren en su propio sitio.',
  readsHere: 'Se lee aquí',
  opensOnSite: 'Se abre en su sitio',
}

const bn: LbpStrings = {
  legend: 'যে বইয়ে ফিতা আছে তা অ্যাপের ভেতরেই পড়া যায়; বাকিগুলো নিজ নিজ সাইটে খোলে।',
  readsHere: 'এখানেই পড়ুন',
  opensOnSite: 'নিজের সাইটে খোলে',
}

const hi: LbpStrings = {
  legend: 'जिस किताब में रिबन है वह ऐप के अंदर पढ़ी जाती है; बाक़ी अपनी वेबसाइट पर खुलती हैं।',
  readsHere: 'यहीं पढ़ें',
  opensOnSite: 'अपनी वेबसाइट पर खुलती है',
}

export const LBP_TEXT: Record<Lang, LbpStrings> = withPacks<LbpStrings>('web/src/library/premium/strings-library-premium.ts#LBP_TEXT', {
  ar,
  en,
  ur,
  id,
  ms,
  tr,
  fr,
  es,
  bn,
  hi,
})
