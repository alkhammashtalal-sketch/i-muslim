// «يتوفر إصدار جديد» (relay/w1/topics/update-prompt.md §(ب)4; boards approved by the coordinator 10 Dec, night): the
// screen's own words in the app's languages. Arabic and English reviewed; the other eight here and the 22 packs
// (web/src/i18n/packs/<code>.json, this table's id) machine translation, like the rest of the interface (CLAUDE.md §4:
// every new interface text in every finished language within the same work). «ما الجديد» is not here: it comes from
// /api/app-version in the reader's language alone, and a language with no line there shows none.
import type { Lang } from '../../../../shared/api'
import type { BaseLang } from '../../../../shared/langs'
import { withPacks } from '../../i18n/pack-core'

export type UpdateText = {
  title: string
  /** «{v}» the version, in the language's digits. */
  version: string
  update: string
  later: string
  /** The mandatory kind's line (used only on Talal's word). */
  must: string
}

const UPDATE_TEXT_BASE: Record<BaseLang, UpdateText> = {
  ar: { title: 'يتوفر إصدار جديد', version: 'الإصدار {v}', update: 'حدّث الآن', later: 'لاحقًا', must: 'فيه إصلاح مهم، فيلزم التحديث للمتابعة.' },
  en: {
    title: 'A new version is available',
    version: 'Version {v}',
    update: 'Update now',
    later: 'Later',
    must: 'It carries an important fix, so an update is needed to keep using the app.',
  },
  ur: {
    title: 'نیا ورژن دستیاب ہے',
    version: 'ورژن {v}',
    update: 'ابھی اپ ڈیٹ کریں',
    later: 'بعد میں',
    must: 'اس میں ایک اہم اصلاح ہے، اس لیے ایپ استعمال کرتے رہنے کے لیے اپ ڈیٹ ضروری ہے۔',
  },
  id: {
    title: 'Versi baru tersedia',
    version: 'Versi {v}',
    update: 'Perbarui sekarang',
    later: 'Nanti',
    must: 'Versi ini membawa perbaikan penting, jadi pembaruan diperlukan untuk terus memakai aplikasi.',
  },
  ms: {
    title: 'Versi baharu tersedia',
    version: 'Versi {v}',
    update: 'Kemas kini sekarang',
    later: 'Nanti',
    must: 'Versi ini membawa pembetulan penting, jadi kemas kini diperlukan untuk terus menggunakan aplikasi.',
  },
  tr: {
    title: 'Yeni bir sürüm var',
    version: 'Sürüm {v}',
    update: 'Şimdi güncelle',
    later: 'Daha sonra',
    must: 'Önemli bir düzeltme içeriyor; uygulamayı kullanmaya devam etmek için güncelleme gerekiyor.',
  },
  fr: {
    title: 'Une nouvelle version est disponible',
    version: 'Version {v}',
    update: 'Mettre à jour',
    later: 'Plus tard',
    must: 'Elle apporte une correction importante : la mise à jour est nécessaire pour continuer à utiliser l’app.',
  },
  es: {
    title: 'Hay una nueva versión',
    version: 'Versión {v}',
    update: 'Actualizar ahora',
    later: 'Más tarde',
    must: 'Incluye una corrección importante, así que hace falta actualizar para seguir usando la app.',
  },
  bn: {
    title: 'নতুন সংস্করণ এসেছে',
    version: 'সংস্করণ {v}',
    update: 'এখনই আপডেট করুন',
    later: 'পরে',
    must: 'এতে একটি গুরুত্বপূর্ণ সংশোধন আছে, তাই অ্যাপটি ব্যবহার চালিয়ে যেতে আপডেট প্রয়োজন।',
  },
  hi: {
    title: 'नया संस्करण उपलब्ध है',
    version: 'संस्करण {v}',
    update: 'अभी अपडेट करें',
    later: 'बाद में',
    must: 'इसमें एक ज़रूरी सुधार है, इसलिए ऐप इस्तेमाल करते रहने के लिए अपडेट ज़रूरी है।',
  },
}

export const UPDATE_TEXT: Record<Lang, UpdateText> = withPacks<UpdateText>('web/src/v2/update/update-strings.ts#UPDATE_TEXT', UPDATE_TEXT_BASE)
