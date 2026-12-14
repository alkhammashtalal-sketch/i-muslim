// «القبلة» in the premium design (relay/w1/topics/qibla-premium.md B20 and its addendum 15 Dec 01:10), behind
// VITE_POLISH_QIBLA: its new interface words, labels only. Arabic as the boards write them (models_qb.py, models_qb3.py), English
// written for them, short and calm (CLAUDE.md §11: no exclamation, no reproach); the other eight here and the later
// languages in their packs (web/src/i18n/packs/<code>.json, their own block after «المساجد»'s), machine-translated like
// the rest of the interface, in the same work (CLAUDE.md §4). No ayah or hadith is here. Every other word of the screen
// is its own as before (strings-today.ts TODAY: «القبلة», «أدِر جوالك…», «أنت مستقبل القبلة», «جوالك يتجه الآن…», «ضع
// الجوال مسطحًا», the calibration line, «شغّل البوصلة», «لدقة أكثر» and its text, the privacy line, «تلقائي», «استخدم
// موقعي», «ابحث عن مدينة» …).
// {d} a number of degrees in the language's digits, {time} a time as the app writes it.
import type { Lang } from '../../../../../shared/api'
import { withPacks } from '../../../i18n/pack-core'

const en = {
  /** the place row's end: opens the place sheet */
  changePlace: 'Change place',
  /** the distance tile, under «٧٩٠ كم» */
  distanceSub: 'Between you and Makkah',
  /** the declination tile: {d} whole degrees */
  decEast: '{d}° east',
  decWest: '{d}° west',
  decZero: 'Under a degree',
  decSub: 'Compass difference, corrected automatically',
  /** «بلا بوصلة: الشمس فوق الكعبة» */
  sunKicker: 'Without a compass',
  sunTitle: 'The Sun over the Kaaba',
  sunBody: 'Twice a year the Sun passes exactly over the Kaaba. At that moment, face the Sun and you face the qibla, and the shadow of any upright stick points the other way.',
  sunNext: 'Next',
  sunThen: 'Then',
  /** under a moment when the Sun is under 10° at the reader's place then */
  sunUnseen: 'The Sun cannot be seen where you are at that time',
  /** after the time, on the card without a place */
  makkahTime: 'Makkah time',
  remind: 'Remind me before',
  remindSub: 'A day before, and ten minutes before',
  /** the card without a place */
  noPlaceTitle: 'Set your place to work out the qibla',
  noPlaceSub: 'The direction is worked out on your phone; your location does not reach us.',
  /** the alerts: the title is sunTitle */
  notifyEve: 'Tomorrow at {time} the Sun passes over the Kaaba. Face it then and you face the qibla.',
  notifyTen: 'In ten minutes the Sun passes over the Kaaba. Face it then and you face the qibla.',
}
export type QiblaPremiumStrings = typeof en

const ar: QiblaPremiumStrings = {
  changePlace: 'غيّر المكان',
  distanceSub: 'بينك وبين مكة',
  decEast: '{d}° شرقًا',
  decWest: '{d}° غربًا',
  decZero: 'أقل من درجة',
  decSub: 'فرق البوصلة، مصحَّح تلقائيًا',
  sunKicker: 'بلا بوصلة',
  sunTitle: 'الشمس فوق الكعبة',
  sunBody: 'مرتين في السنة تمرّ الشمس فوق الكعبة تمامًا. في تلك اللحظة استقبل الشمس فأنت مستقبل القبلة، وظل أي عود قائم يشير إلى عكسها.',
  sunNext: 'القادم',
  sunThen: 'وبعدها',
  sunUnseen: 'لا تُرى الشمس عندك في هذا الوقت',
  makkahTime: 'بتوقيت مكة',
  remind: 'ذكّرني قبلها',
  remindSub: 'قبلها بيوم، وقبلها بعشر دقائق',
  noPlaceTitle: 'حدّد مكانك لنحسب القبلة',
  noPlaceSub: 'يُحسب الاتجاه على جوالك، ولا يصلنا موقعك.',
  notifyEve: 'غدًا الساعة {time} تمرّ الشمس فوق الكعبة. استقبلها حينها فأنت مستقبل القبلة.',
  notifyTen: 'بعد عشر دقائق تمرّ الشمس فوق الكعبة. استقبلها حينها فأنت مستقبل القبلة.',
}

const ur: QiblaPremiumStrings = {
  changePlace: 'جگہ بدلیں',
  distanceSub: 'آپ اور مکہ کے درمیان',
  decEast: '{d}° مشرق',
  decWest: '{d}° مغرب',
  decZero: 'ایک درجے سے کم',
  decSub: 'قطب نما کا فرق، خود بخود درست کیا جاتا ہے',
  sunKicker: 'قطب نما کے بغیر',
  sunTitle: 'کعبہ کے اوپر سورج',
  sunBody: 'سال میں دو بار سورج ٹھیک کعبہ کے اوپر سے گزرتا ہے۔ اس لمحے سورج کی طرف رخ کریں تو آپ کا رخ قبلہ کی طرف ہے، اور کسی سیدھی کھڑی لکڑی کا سایہ اس کی الٹی سمت اشارہ کرتا ہے۔',
  sunNext: 'اگلا',
  sunThen: 'پھر',
  sunUnseen: 'اس وقت آپ کے ہاں سورج نظر نہیں آتا',
  makkahTime: 'مکہ کے وقت سے',
  remind: 'پہلے یاد دلائیں',
  remindSub: 'ایک دن پہلے، اور دس منٹ پہلے',
  noPlaceTitle: 'قبلہ معلوم کرنے کے لیے اپنی جگہ بتائیں',
  noPlaceSub: 'سمت آپ کے فون پر نکالی جاتی ہے، اور آپ کا مقام ہم تک نہیں پہنچتا۔',
  notifyEve: 'کل {time} بجے سورج کعبہ کے اوپر سے گزرے گا۔ اس وقت اس کی طرف رخ کریں تو آپ کا رخ قبلہ کی طرف ہوگا۔',
  notifyTen: 'دس منٹ بعد سورج کعبہ کے اوپر سے گزرے گا۔ اس وقت اس کی طرف رخ کریں تو آپ کا رخ قبلہ کی طرف ہوگا۔',
}

const id: QiblaPremiumStrings = {
  changePlace: 'Ubah tempat',
  distanceSub: 'Jarak Anda ke Makkah',
  decEast: '{d}° timur',
  decWest: '{d}° barat',
  decZero: 'Kurang dari satu derajat',
  decSub: 'Selisih kompas, dikoreksi otomatis',
  sunKicker: 'Tanpa kompas',
  sunTitle: 'Matahari di atas Ka’bah',
  sunBody: 'Dua kali setahun matahari melintas tepat di atas Ka’bah. Pada saat itu, hadaplah matahari maka Anda menghadap kiblat, dan bayangan tongkat yang berdiri tegak menunjuk ke arah sebaliknya.',
  sunNext: 'Berikutnya',
  sunThen: 'Lalu',
  sunUnseen: 'Matahari tidak terlihat di tempat Anda pada waktu itu',
  makkahTime: 'waktu Makkah',
  remind: 'Ingatkan saya sebelumnya',
  remindSub: 'Sehari sebelumnya, dan sepuluh menit sebelumnya',
  noPlaceTitle: 'Tentukan tempat Anda untuk menghitung kiblat',
  noPlaceSub: 'Arah dihitung di ponsel Anda; lokasi Anda tidak sampai kepada kami.',
  notifyEve: 'Besok pukul {time} matahari melintas di atas Ka’bah. Hadaplah saat itu, maka Anda menghadap kiblat.',
  notifyTen: 'Sepuluh menit lagi matahari melintas di atas Ka’bah. Hadaplah saat itu, maka Anda menghadap kiblat.',
}

const ms: QiblaPremiumStrings = {
  changePlace: 'Tukar tempat',
  distanceSub: 'Jarak anda ke Makkah',
  decEast: '{d}° timur',
  decWest: '{d}° barat',
  decZero: 'Kurang daripada satu darjah',
  decSub: 'Beza kompas, dibetulkan secara automatik',
  sunKicker: 'Tanpa kompas',
  sunTitle: 'Matahari di atas Kaabah',
  sunBody: 'Dua kali setahun matahari melintas tepat di atas Kaabah. Pada saat itu, hadaplah matahari maka anda menghadap kiblat, dan bayang-bayang kayu yang tegak menunjuk ke arah sebaliknya.',
  sunNext: 'Seterusnya',
  sunThen: 'Kemudian',
  sunUnseen: 'Matahari tidak kelihatan di tempat anda pada waktu itu',
  makkahTime: 'waktu Makkah',
  remind: 'Ingatkan saya sebelumnya',
  remindSub: 'Sehari sebelumnya, dan sepuluh minit sebelumnya',
  noPlaceTitle: 'Tetapkan tempat anda untuk mengira kiblat',
  noPlaceSub: 'Arah dikira pada telefon anda; lokasi anda tidak sampai kepada kami.',
  notifyEve: 'Esok pukul {time} matahari melintas di atas Kaabah. Hadaplah ketika itu, maka anda menghadap kiblat.',
  notifyTen: 'Sepuluh minit lagi matahari melintas di atas Kaabah. Hadaplah ketika itu, maka anda menghadap kiblat.',
}

const tr: QiblaPremiumStrings = {
  changePlace: 'Yeri değiştir',
  distanceSub: 'Sizinle Mekke arası',
  decEast: '{d}° doğu',
  decWest: '{d}° batı',
  decZero: 'Bir dereceden az',
  decSub: 'Pusula farkı, otomatik düzeltilir',
  sunKicker: 'Pusulasız',
  sunTitle: 'Kâbe’nin üzerinde güneş',
  sunBody: 'Yılda iki kez güneş tam Kâbe’nin üzerinden geçer. O anda güneşe yönelirseniz kıbleye yönelmiş olursunuz; dik duran herhangi bir çubuğun gölgesi de onun tersini gösterir.',
  sunNext: 'Sıradaki',
  sunThen: 'Sonra',
  sunUnseen: 'O saatte bulunduğunuz yerde güneş görünmez',
  makkahTime: 'Mekke saatiyle',
  remind: 'Öncesinde hatırlat',
  remindSub: 'Bir gün önce ve on dakika önce',
  noPlaceTitle: 'Kıbleyi hesaplamak için yerinizi belirleyin',
  noPlaceSub: 'Yön telefonunuzda hesaplanır; konumunuz bize ulaşmaz.',
  notifyEve: 'Yarın saat {time}’da güneş Kâbe’nin üzerinden geçecek. O anda ona yönelirseniz kıbleye yönelmiş olursunuz.',
  notifyTen: 'On dakika sonra güneş Kâbe’nin üzerinden geçecek. O anda ona yönelirseniz kıbleye yönelmiş olursunuz.',
}

const fr: QiblaPremiumStrings = {
  changePlace: 'Changer de lieu',
  distanceSub: 'Entre vous et La Mecque',
  decEast: '{d}° est',
  decWest: '{d}° ouest',
  decZero: 'Moins d’un degré',
  decSub: 'Écart de la boussole, corrigé automatiquement',
  sunKicker: 'Sans boussole',
  sunTitle: 'Le Soleil au-dessus de la Kaaba',
  sunBody: 'Deux fois par an, le Soleil passe exactement au-dessus de la Kaaba. À cet instant, faites face au Soleil et vous faites face à la qibla ; l’ombre de tout bâton planté droit indique la direction opposée.',
  sunNext: 'Prochain',
  sunThen: 'Puis',
  sunUnseen: 'Le Soleil n’est pas visible chez vous à ce moment-là',
  makkahTime: 'heure de La Mecque',
  remind: 'Me le rappeler avant',
  remindSub: 'La veille, et dix minutes avant',
  noPlaceTitle: 'Indiquez votre lieu pour calculer la qibla',
  noPlaceSub: 'La direction est calculée sur votre téléphone ; votre position ne nous parvient pas.',
  notifyEve: 'Demain à {time}, le Soleil passe au-dessus de la Kaaba. Faites-lui face à ce moment et vous faites face à la qibla.',
  notifyTen: 'Dans dix minutes, le Soleil passe au-dessus de la Kaaba. Faites-lui face à ce moment et vous faites face à la qibla.',
}

const es: QiblaPremiumStrings = {
  changePlace: 'Cambiar lugar',
  distanceSub: 'Entre usted y La Meca',
  decEast: '{d}° este',
  decWest: '{d}° oeste',
  decZero: 'Menos de un grado',
  decSub: 'Diferencia de la brújula, corregida automáticamente',
  sunKicker: 'Sin brújula',
  sunTitle: 'El Sol sobre la Kaaba',
  sunBody: 'Dos veces al año el Sol pasa justo por encima de la Kaaba. En ese momento, oriéntese hacia el Sol y estará orientado hacia la qibla; la sombra de cualquier palo vertical señala el sentido contrario.',
  sunNext: 'Próximo',
  sunThen: 'Después',
  sunUnseen: 'El Sol no se ve donde usted está a esa hora',
  makkahTime: 'hora de La Meca',
  remind: 'Recordármelo antes',
  remindSub: 'Un día antes y diez minutos antes',
  noPlaceTitle: 'Indique su lugar para calcular la qibla',
  noPlaceSub: 'La dirección se calcula en su teléfono; su ubicación no nos llega.',
  notifyEve: 'Mañana a las {time} el Sol pasa sobre la Kaaba. Oriéntese hacia él en ese momento y estará orientado hacia la qibla.',
  notifyTen: 'Dentro de diez minutos el Sol pasa sobre la Kaaba. Oriéntese hacia él en ese momento y estará orientado hacia la qibla.',
}

const bn: QiblaPremiumStrings = {
  changePlace: 'স্থান বদলান',
  distanceSub: 'আপনার ও মক্কার মাঝে',
  decEast: '{d}° পূর্বে',
  decWest: '{d}° পশ্চিমে',
  decZero: 'এক ডিগ্রির কম',
  decSub: 'কম্পাসের পার্থক্য, স্বয়ংক্রিয়ভাবে ঠিক করা হয়',
  sunKicker: 'কম্পাস ছাড়া',
  sunTitle: 'কাবার ওপর সূর্য',
  sunBody: 'বছরে দুবার সূর্য ঠিক কাবার ওপর দিয়ে যায়। সেই মুহূর্তে সূর্যের দিকে মুখ করলে আপনি কিবলার দিকে মুখ করেছেন, আর সোজা দাঁড়ানো যেকোনো লাঠির ছায়া তার উল্টো দিক দেখায়।',
  sunNext: 'পরবর্তী',
  sunThen: 'তারপর',
  sunUnseen: 'সে সময় আপনার এখানে সূর্য দেখা যায় না',
  makkahTime: 'মক্কার সময়ে',
  remind: 'আগে মনে করিয়ে দিন',
  remindSub: 'এক দিন আগে, এবং দশ মিনিট আগে',
  noPlaceTitle: 'কিবলা নির্ণয়ের জন্য আপনার স্থান দিন',
  noPlaceSub: 'দিক আপনার ফোনেই নির্ণয় করা হয়; আপনার অবস্থান আমাদের কাছে আসে না।',
  notifyEve: 'আগামীকাল {time}-এ সূর্য কাবার ওপর দিয়ে যাবে। তখন সূর্যের দিকে মুখ করলে আপনি কিবলার দিকে মুখ করবেন।',
  notifyTen: 'দশ মিনিট পর সূর্য কাবার ওপর দিয়ে যাবে। তখন সূর্যের দিকে মুখ করলে আপনি কিবলার দিকে মুখ করবেন।',
}

const hi: QiblaPremiumStrings = {
  changePlace: 'जगह बदलें',
  distanceSub: 'आपके और मक्का के बीच',
  decEast: '{d}° पूर्व',
  decWest: '{d}° पश्चिम',
  decZero: 'एक डिग्री से कम',
  decSub: 'कंपास का अंतर, अपने आप ठीक किया जाता है',
  sunKicker: 'कंपास के बिना',
  sunTitle: 'काबा के ऊपर सूरज',
  sunBody: 'साल में दो बार सूरज ठीक काबा के ऊपर से गुज़रता है। उस पल सूरज की ओर मुँह करें तो आपका मुँह क़िबला की ओर है, और सीधी खड़ी किसी भी लकड़ी की छाया उसकी उलटी दिशा दिखाती है।',
  sunNext: 'अगला',
  sunThen: 'फिर',
  sunUnseen: 'उस समय आपके यहाँ सूरज दिखाई नहीं देता',
  makkahTime: 'मक्का के समय से',
  remind: 'पहले याद दिलाएँ',
  remindSub: 'एक दिन पहले, और दस मिनट पहले',
  noPlaceTitle: 'क़िबला निकालने के लिए अपनी जगह बताएँ',
  noPlaceSub: 'दिशा आपके फ़ोन पर ही निकाली जाती है; आपकी लोकेशन हम तक नहीं पहुँचती।',
  notifyEve: 'कल {time} बजे सूरज काबा के ऊपर से गुज़रेगा। उस समय उसकी ओर मुँह करें तो आपका मुँह क़िबला की ओर होगा।',
  notifyTen: 'दस मिनट बाद सूरज काबा के ऊपर से गुज़रेगा। उस समय उसकी ओर मुँह करें तो आपका मुँह क़िबला की ओर होगा।',
}

export const QIBLA_PREMIUM_TEXT: Record<Lang, QiblaPremiumStrings> = withPacks<QiblaPremiumStrings>('web/src/v2/polish/qibla/strings-qibla-premium.ts#QIBLA_PREMIUM_TEXT', {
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
