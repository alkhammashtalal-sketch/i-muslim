// The occasions' layer (islamic-art-1224.md), behind VITE_OCC_LANTERNS: its three new interface lines, no more. The
// countdown's words are the Ramadan page's (strings-ramadan.ts), the Eids' names the home's (home/strings.ts occ.names),
// the greeting Ibn Baz's (home-occasion.tsx). Arabic and English written for it; the other eight here and the later
// languages in their packs (web/src/i18n/packs/<code>.json), machine-translated like the rest of the interface in the
// same work (CLAUDE.md §4).
import type { Lang } from '../../../../shared/api'
import { withPacks } from '../../i18n/pack-core'

const ar = {
  /** The settings' switch. */
  look: 'مظهر المناسبات',
  lookHint: 'في رمضان والعيدين تتزين الرئيسية وصفحة رمضان بقناديل أو نجوم معلّقة، ثم ترجع كما كانت.',
  /** The home's line under the countdown or the greeting. */
  nextLine: 'الصلاة القادمة {p}، {when}',
}
export type OccArtStrings = typeof ar

const en: OccArtStrings = { look: 'Occasion look', lookHint: 'In Ramadan and on the two Eids, the home and the Ramadan page are adorned with hanging lanterns or stars, then return as they were.', nextLine: 'Next prayer: {p}, {when}' }
const ur: OccArtStrings = { look: 'مواقع کی سجاوٹ', lookHint: 'رمضان اور دونوں عیدوں پر ہوم صفحہ اور رمضان کا صفحہ لٹکتی قندیلوں یا ستاروں سے سجتا ہے، پھر پہلے جیسا ہو جاتا ہے۔', nextLine: 'اگلی نماز {p}، {when}' }
const id: OccArtStrings = { look: 'Tampilan hari istimewa', lookHint: 'Pada bulan Ramadan dan dua hari raya, beranda dan halaman Ramadan dihiasi lentera atau bintang gantung, lalu kembali seperti semula.', nextLine: 'Salat berikutnya: {p}, {when}' }
const ms: OccArtStrings = { look: 'Paparan hari istimewa', lookHint: 'Pada bulan Ramadan dan dua hari raya, laman utama dan halaman Ramadan dihiasi tanglung atau bintang gantung, kemudian kembali seperti biasa.', nextLine: 'Solat seterusnya: {p}, {when}' }
const tr: OccArtStrings = { look: 'Özel gün görünümü', lookHint: 'Ramazan’da ve iki bayramda ana sayfa ile Ramazan sayfası asılı kandiller veya yıldızlarla süslenir, sonra eski hâline döner.', nextLine: 'Sıradaki namaz: {p}, {when}' }
const fr: OccArtStrings = { look: 'Décor des occasions', lookHint: 'Pendant le Ramadan et les deux Aïds, l’accueil et la page du Ramadan se parent de lanternes ou d’étoiles suspendues, puis redeviennent comme avant.', nextLine: 'Prochaine prière : {p}, {when}' }
const es: OccArtStrings = { look: 'Aspecto de las ocasiones', lookHint: 'En Ramadán y en los dos Eid, el inicio y la página de Ramadán se adornan con faroles o estrellas colgantes, y luego vuelven a ser como antes.', nextLine: 'Próxima oración: {p}, {when}' }
const bn: OccArtStrings = { look: 'বিশেষ দিনের সাজ', lookHint: 'রমজানে ও দুই ঈদে হোম পাতা ও রমজানের পাতা ঝুলন্ত লণ্ঠন বা তারায় সাজে, তারপর আগের মতো হয়ে যায়।', nextLine: 'পরবর্তী নামাজ {p}, {when}' }
const hi: OccArtStrings = { look: 'ख़ास दिनों की सजावट', lookHint: 'रमज़ान और दोनों ईदों पर होम पेज और रमज़ान का पेज लटकती लालटेनों या सितारों से सजता है, फिर पहले जैसा हो जाता है।', nextLine: 'अगली नमाज़ {p}, {when}' }

export const OCC_ART: Record<Lang, OccArtStrings> = withPacks<OccArtStrings>('web/src/v2/occasions-art/strings.ts#OCC_ART', {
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
