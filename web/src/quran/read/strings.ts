// The words the reading screen adds (approved by Talal 24 December 11:36; relay brief-reader-1224.md), in every language
// at once: the ten here, the later ones in web/src/i18n/packs. Everything else on the screen is a word the app already
// had. Arabic as on the approved board, English reviewed, the others machine translations of the interface (CLAUDE.md
// §4). No Quranic text and no ruling here.
import type { Lang } from '../../../../shared/api'
import type { BaseLang } from '../../../../shared/langs'
import { withPacks } from '../../i18n/pack-core'

export type ReadStrings = {
  /** The player: the ayah a press on «استمع» begins from. */
  fromAyah: string
  repeatAyat: string
  downloadSura: string
  downloadSub: string
  fromStart: string
  about: string
}

const READ_BASE: Record<BaseLang, ReadStrings> = {
  ar: { fromAyah: 'من الآية {n}', repeatAyat: 'تكرار الآيات', downloadSura: 'السورة على جهازك', downloadSub: 'للاستماع بلا إنترنت', fromStart: 'من أول السورة', about: 'عن هذه الطبعة والتلاوة' },
  en: { fromAyah: 'From verse {n}', repeatAyat: 'Repeat verses', downloadSura: 'Download the sura', downloadSub: 'To listen offline', fromStart: 'From the start of the sura', about: 'About this edition and recitation' },
  ur: { fromAyah: 'آیت {n} سے', repeatAyat: 'آیات دہرائیں', downloadSura: 'سورت ڈاؤن لوڈ کریں', downloadSub: 'انٹرنیٹ کے بغیر سننے کے لیے', fromStart: 'سورت کے شروع سے', about: 'اس طباعت اور تلاوت کے بارے میں' },
  id: { fromAyah: 'Dari ayat {n}', repeatAyat: 'Ulangi ayat-ayat', downloadSura: 'Unduh surah', downloadSub: 'Untuk didengarkan tanpa internet', fromStart: 'Dari awal surah', about: 'Tentang edisi dan tilawah ini' },
  ms: { fromAyah: 'Dari ayat {n}', repeatAyat: 'Ulang ayat-ayat', downloadSura: 'Muat turun surah', downloadSub: 'Untuk didengar tanpa internet', fromStart: 'Dari awal surah', about: 'Tentang edisi dan bacaan ini' },
  tr: { fromAyah: '{n}. ayetten itibaren', repeatAyat: 'Ayetleri tekrarla', downloadSura: 'Sureyi indir', downloadSub: 'İnternetsiz dinlemek için', fromStart: 'Surenin başından', about: 'Bu baskı ve tilavet hakkında' },
  fr: { fromAyah: 'À partir du verset {n}', repeatAyat: 'Répéter des versets', downloadSura: 'Télécharger la sourate', downloadSub: 'Pour l’écouter hors connexion', fromStart: 'Depuis le début de la sourate', about: 'À propos de cette édition et de la récitation' },
  es: { fromAyah: 'Desde la aleya {n}', repeatAyat: 'Repetir aleyas', downloadSura: 'Descargar la sura', downloadSub: 'Para escucharla sin conexión', fromStart: 'Desde el principio de la sura', about: 'Sobre esta edición y la recitación' },
  bn: { fromAyah: 'আয়াত {n} থেকে', repeatAyat: 'আয়াতগুলোর পুনরাবৃত্তি', downloadSura: 'সূরা ডাউনলোড', downloadSub: 'ইন্টারনেট ছাড়া শোনার জন্য', fromStart: 'সূরার শুরু থেকে', about: 'এই সংস্করণ ও তিলাওয়াত সম্পর্কে' },
  hi: { fromAyah: 'आयत {n} से', repeatAyat: 'आयतें दोहराएँ', downloadSura: 'सूरह डाउनलोड करें', downloadSub: 'बिना इंटरनेट सुनने के लिए', fromStart: 'सूरह की शुरुआत से', about: 'इस संस्करण और तिलावत के बारे में' },
}
export const READ: Record<Lang, ReadStrings> = withPacks<ReadStrings>('web/src/quran/read/strings.ts#READ', READ_BASE)
