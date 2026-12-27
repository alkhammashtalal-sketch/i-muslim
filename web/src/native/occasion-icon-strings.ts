// «أيقونة المناسبات» (occasion-icon.ts): its row in the settings and its one question. Arabic and English written for it; the other eight
// here and the later languages in their packs (web/src/i18n/packs/<code>.json), machine-translated like the rest of the interface.
import type { Lang } from '../../../shared/api'
import type { BaseLang } from '../../../shared/langs'
import { withPacks } from '../i18n/pack-core'

export type OccIconText = {
  row: string
  hint: string
  /** Android: it changes after the app is left, and some launchers put it in another place. */
  hintAndroid: string
  /** The question's title: the icon it is about. */
  ramadan: string
  eid: string
  text: string
  noteAndroid: string
  yes: string
  no: string
}

const OCC_ICON_TEXT_BASE: Record<BaseLang, OccIconText> = {
  ar: {
    row: 'أيقونة المناسبات',
    hint: 'في رمضان والعيدين تتبدّل أيقونة التطبيق عند أول فتح له، ثم ترجع أيقونتك كما كانت. ويُظهر جهازك تنبيهًا عند كل تبديل.',
    hintAndroid: 'في رمضان والعيدين تتبدّل أيقونة التطبيق بعد أن تفتحه وتخرج منه، ثم ترجع كما كانت. وقد تنتقل الأيقونة من مكانها على شاشة بعض الأجهزة.',
    ramadan: 'أيقونة رمضان',
    eid: 'أيقونة العيد',
    text: 'هل نبدّل أيقونة التطبيق في رمضان والعيدين؟ تتبدّل وحدها، ثم ترجع أيقونتك كما كانت.',
    noteAndroid: 'قد تنتقل الأيقونة من مكانها على شاشة بعض الأجهزة.',
    yes: 'نعم، بدّلها',
    no: 'أبقِ أيقونتي',
  },
  en: {
    row: 'Occasion icon',
    hint: 'In Ramadan and on the two Eids, the app’s icon changes the first time you open it, then your own icon returns. Your iPhone shows a notice at each change.',
    hintAndroid: 'In Ramadan and on the two Eids, the app’s icon changes after you open the app and leave it, then returns as it was. On some devices the icon may move from its place on the home screen.',
    ramadan: 'Ramadan icon',
    eid: 'Eid icon',
    text: 'Shall we change the app’s icon in Ramadan and on the two Eids? It changes by itself, then your own icon returns.',
    noteAndroid: 'On some devices the icon may move from its place on the home screen.',
    yes: 'Yes, change it',
    no: 'Keep my icon',
  },
  ur: {
    row: 'مواقع کا آئیکن',
    hint: 'رمضان اور دونوں عیدوں پر ایپ پہلی بار کھولتے ہی اس کا آئیکن بدل جاتا ہے، پھر آپ کا اپنا آئیکن واپس آ جاتا ہے۔ ہر تبدیلی پر آپ کا آئی فون ایک اطلاع دکھاتا ہے۔',
    hintAndroid: 'رمضان اور دونوں عیدوں پر ایپ کھول کر اس سے نکلنے کے بعد اس کا آئیکن بدل جاتا ہے، پھر پہلے جیسا ہو جاتا ہے۔ بعض آلات پر آئیکن ہوم اسکرین پر اپنی جگہ سے ہٹ سکتا ہے۔',
    ramadan: 'رمضان کا آئیکن',
    eid: 'عید کا آئیکن',
    text: 'کیا ہم رمضان اور دونوں عیدوں پر ایپ کا آئیکن بدل دیں؟ یہ خود بدلتا ہے، پھر آپ کا اپنا آئیکن واپس آ جاتا ہے۔',
    noteAndroid: 'بعض آلات پر آئیکن ہوم اسکرین پر اپنی جگہ سے ہٹ سکتا ہے۔',
    yes: 'جی ہاں، بدل دیں',
    no: 'میرا آئیکن رہنے دیں',
  },
  id: {
    row: 'Ikon hari istimewa',
    hint: 'Pada bulan Ramadan dan dua hari raya, ikon aplikasi berganti saat pertama kali dibuka, lalu ikon Anda sendiri kembali. iPhone Anda menampilkan pemberitahuan setiap kali berganti.',
    hintAndroid: 'Pada bulan Ramadan dan dua hari raya, ikon aplikasi berganti setelah Anda membuka lalu keluar dari aplikasi, kemudian kembali seperti semula. Di beberapa perangkat, ikon bisa berpindah dari tempatnya di layar utama.',
    ramadan: 'Ikon Ramadan',
    eid: 'Ikon hari raya',
    text: 'Bolehkah ikon aplikasi diganti pada bulan Ramadan dan dua hari raya? Ikon berganti sendiri, lalu ikon Anda kembali.',
    noteAndroid: 'Di beberapa perangkat, ikon bisa berpindah dari tempatnya di layar utama.',
    yes: 'Ya, ganti',
    no: 'Biarkan ikon saya',
  },
  ms: {
    row: 'Ikon hari istimewa',
    hint: 'Pada bulan Ramadan dan dua hari raya, ikon aplikasi bertukar kali pertama anda membukanya, kemudian ikon anda sendiri kembali. iPhone anda memaparkan makluman pada setiap pertukaran.',
    hintAndroid: 'Pada bulan Ramadan dan dua hari raya, ikon aplikasi bertukar selepas anda membuka aplikasi dan keluar, kemudian kembali seperti biasa. Pada sesetengah peranti, ikon mungkin beralih daripada tempatnya di skrin utama.',
    ramadan: 'Ikon Ramadan',
    eid: 'Ikon hari raya',
    text: 'Bolehkah ikon aplikasi ditukar pada bulan Ramadan dan dua hari raya? Ikon bertukar sendiri, kemudian ikon anda kembali.',
    noteAndroid: 'Pada sesetengah peranti, ikon mungkin beralih daripada tempatnya di skrin utama.',
    yes: 'Ya, tukar',
    no: 'Kekalkan ikon saya',
  },
  tr: {
    row: 'Özel gün simgesi',
    hint: 'Ramazan’da ve iki bayramda uygulamayı ilk açtığınızda simgesi değişir, sonra kendi simgeniz geri gelir. iPhone’unuz her değişiklikte bir bildirim gösterir.',
    hintAndroid: 'Ramazan’da ve iki bayramda uygulamayı açıp çıktıktan sonra simgesi değişir, sonra eski hâline döner. Bazı cihazlarda simge ana ekrandaki yerinden kayabilir.',
    ramadan: 'Ramazan simgesi',
    eid: 'Bayram simgesi',
    text: 'Ramazan’da ve iki bayramda uygulamanın simgesini değiştirelim mi? Kendiliğinden değişir, sonra kendi simgeniz geri gelir.',
    noteAndroid: 'Bazı cihazlarda simge ana ekrandaki yerinden kayabilir.',
    yes: 'Evet, değiştir',
    no: 'Simgem kalsın',
  },
  fr: {
    row: 'Icône des occasions',
    hint: 'Pendant le Ramadan et les deux Aïds, l’icône de l’app change à la première ouverture, puis la vôtre revient. Votre iPhone affiche un message à chaque changement.',
    hintAndroid: 'Pendant le Ramadan et les deux Aïds, l’icône de l’app change après que vous l’avez ouverte puis quittée, et redevient ensuite comme avant. Sur certains appareils, l’icône peut changer de place sur l’écran d’accueil.',
    ramadan: 'Icône du Ramadan',
    eid: 'Icône de l’Aïd',
    text: 'Changer l’icône de l’app pendant le Ramadan et les deux Aïds ? Elle change d’elle-même, puis la vôtre revient.',
    noteAndroid: 'Sur certains appareils, l’icône peut changer de place sur l’écran d’accueil.',
    yes: 'Oui, la changer',
    no: 'Garder mon icône',
  },
  es: {
    row: 'Icono de las ocasiones',
    hint: 'En Ramadán y en los dos Eid, el icono de la app cambia la primera vez que la abres y luego vuelve el tuyo. Tu iPhone muestra un aviso en cada cambio.',
    hintAndroid: 'En Ramadán y en los dos Eid, el icono de la app cambia después de abrirla y salir de ella, y luego vuelve a ser como antes. En algunos dispositivos, el icono puede moverse de su lugar en la pantalla de inicio.',
    ramadan: 'Icono de Ramadán',
    eid: 'Icono del Eid',
    text: '¿Cambiamos el icono de la app en Ramadán y en los dos Eid? Cambia solo y luego vuelve el tuyo.',
    noteAndroid: 'En algunos dispositivos, el icono puede moverse de su lugar en la pantalla de inicio.',
    yes: 'Sí, cambiarlo',
    no: 'Dejar mi icono',
  },
  bn: {
    row: 'বিশেষ দিনের আইকন',
    hint: 'রমজানে ও দুই ঈদে অ্যাপ প্রথমবার খুললেই এর আইকন বদলায়, তারপর আপনার নিজের আইকন ফিরে আসে। প্রতিবার বদলালে আপনার আইফোন একটি বার্তা দেখায়।',
    hintAndroid: 'রমজানে ও দুই ঈদে অ্যাপ খুলে বেরিয়ে আসার পর এর আইকন বদলায়, তারপর আগের মতো হয়ে যায়। কিছু ডিভাইসে আইকনটি হোম স্ক্রিনে নিজের জায়গা থেকে সরে যেতে পারে।',
    ramadan: 'রমজানের আইকন',
    eid: 'ঈদের আইকন',
    text: 'রমজানে ও দুই ঈদে কি অ্যাপের আইকন বদলে দেব? এটি নিজে থেকেই বদলায়, তারপর আপনার নিজের আইকন ফিরে আসে।',
    noteAndroid: 'কিছু ডিভাইসে আইকনটি হোম স্ক্রিনে নিজের জায়গা থেকে সরে যেতে পারে।',
    yes: 'হ্যাঁ, বদলান',
    no: 'আমার আইকন থাকুক',
  },
  hi: {
    row: 'ख़ास दिनों का आइकन',
    hint: 'रमज़ान और दोनों ईदों पर ऐप पहली बार खोलते ही उसका आइकन बदल जाता है, फिर आपका अपना आइकन लौट आता है। हर बदलाव पर आपका iPhone एक सूचना दिखाता है।',
    hintAndroid: 'रमज़ान और दोनों ईदों पर ऐप खोलकर उससे बाहर आने के बाद उसका आइकन बदल जाता है, फिर पहले जैसा हो जाता है। कुछ डिवाइसों पर आइकन होम स्क्रीन पर अपनी जगह से हट सकता है।',
    ramadan: 'रमज़ान का आइकन',
    eid: 'ईद का आइकन',
    text: 'क्या रमज़ान और दोनों ईदों पर ऐप का आइकन बदल दें? यह अपने आप बदलता है, फिर आपका अपना आइकन लौट आता है।',
    noteAndroid: 'कुछ डिवाइसों पर आइकन होम स्क्रीन पर अपनी जगह से हट सकता है।',
    yes: 'हाँ, बदलें',
    no: 'मेरा आइकन रहने दें',
  },
}

export const OCC_ICON_TEXT: Record<Lang, OccIconText> = withPacks<OccIconText>('web/src/native/occasion-icon-strings.ts#OCC_ICON_TEXT', OCC_ICON_TEXT_BASE)
