// The words of «كيف تُحسب المواقيت» and of the question after a journey (add-on 0072-add174 §2, idea #3 of
// research-1.3; web/src/daily/method-explain.ts, web/src/daily/location.ts). The numbers ({a} an angle as «18.5°», {n}
// minutes) and the method's name ({m}, TODAY.methods) come from the calculation, never from these words. The Arabic as
// written here; English reviewed like the rest; the other eight beside them and the later languages in their packs
// (web/src/i18n/packs/<code>.json) are our machine translation (method 2), marked «ترجمة آلية». Plain and calm, no
// exclamation, no ruling: the Asr line says how its time is measured, and which school the choice follows, as the
// method sheet's own choice already does (CLAUDE.md §3, §11). The line on the mosque's timetable leads to the existing
// «قد يختلف جدول مسجدك بدقائق؛ عدّل كل صلاة من هنا» (TODAY.adjustHint, add-on 0072-add69 §3).
import { withPacks } from '../../i18n/pack-core'
import type { BaseLang } from '../../../../shared/langs'

export type TimesExplainText = {
  title: string
  intro: string
  method: string
  fajr: string
  ishaAngle: string
  ishaInterval: string
  maghribSunset: string
  maghribAngle: string
  /** Asr at one shadow's length (the majority's), and at two (the Hanafi). */
  asrOne: string
  asrTwo: string
  /** The minutes the method itself adds ({list}: «الظهر +١، المغرب +٣», joined with listSep). */
  adds: string
  listSep: string
  seasonal: string
  highLat: string
  whyTitle: string
  whyBody: string
  /** After a journey (location.ts pendingPlace): the question and its two answers. */
  cityAsk: string
  cityYes: string
  cityNo: string
}

const TIMES_EXPLAIN_BASE: Record<BaseLang, TimesExplainText> = {
  ar: {
    title: 'كيف تُحسب المواقيت',
    intro: 'تُحسب المواقيت على جهازك من موقعك ومن موضع الشمس كل يوم، بالطريقة المختارة.',
    method: 'الطريقة: {m}',
    fajr: 'الفجر: حين تكون الشمس تحت الأفق بـ{a}',
    ishaAngle: 'العشاء: حين تكون الشمس تحت الأفق بـ{a}',
    ishaInterval: 'العشاء: بعد المغرب بـ{n} دقيقة',
    maghribSunset: 'المغرب: عند غروب الشمس',
    maghribAngle: 'المغرب: حين تكون الشمس تحت الأفق بـ{a}',
    asrOne: 'العصر على قول الجمهور: حين يزيد ظل الشيء على ظله عند الزوال بمثل طوله',
    asrTwo: 'العصر على قول الحنفية: حين يزيد ظل الشيء على ظله عند الزوال بمثلَي طوله',
    adds: 'وتضيف الطريقة دقائق ثابتة: {list}',
    listSep: '، ',
    seasonal: 'وتجعل هذه الطريقة الفجر والعشاء تابعين لفصول السنة',
    highLat: 'وفي البلاد البعيدة عن خط الاستواء قد لا تبلغ الشمس هذه الزاوية في الصيف، فيُقدَّر الفجر والعشاء بجزء من الليل',
    whyTitle: 'لماذا قد يختلف عن جدول مسجدك؟',
    whyBody: 'قد يأخذ المسجد بطريقة أو زاوية أخرى، أو يضيف دقائق احتياطًا، أو يكتب في جدوله وقت الإقامة لا وقت الأذان.',
    cityAsk: 'يبدو أنك في مدينة أخرى، هل نحدّث المواقيت؟',
    cityYes: 'نعم، حدّثها',
    cityNo: 'ليس الآن',
  },
  en: {
    title: 'How the times are calculated',
    intro: 'The times are calculated on your phone from your location and the sun’s position each day, by the chosen method.',
    method: 'Method: {m}',
    fajr: 'Fajr: when the sun is {a} below the horizon',
    ishaAngle: 'Isha: when the sun is {a} below the horizon',
    ishaInterval: 'Isha: {n} minutes after Maghrib',
    maghribSunset: 'Maghrib: at sunset',
    maghribAngle: 'Maghrib: when the sun is {a} below the horizon',
    asrOne: 'Asr, by the majority: when an object’s shadow exceeds its midday shadow by its own length',
    asrTwo: 'Asr, by the Hanafi school: when an object’s shadow exceeds its midday shadow by twice its length',
    adds: 'The method adds fixed minutes: {list}',
    listSep: ', ',
    seasonal: 'This method lets Fajr and Isha follow the seasons of the year',
    highLat: 'Far from the equator the sun may not reach this angle in summer, so Fajr and Isha are estimated from a part of the night',
    whyTitle: 'Why might your mosque’s timetable differ?',
    whyBody: 'A mosque may follow another method or angle, add minutes as a precaution, or print the time of the iqama rather than the adhan.',
    cityAsk: 'It looks like you are in another city. Update the prayer times?',
    cityYes: 'Yes, update them',
    cityNo: 'Not now',
  },
  ur: {
    title: 'اوقات کا حساب کیسے ہوتا ہے',
    intro: 'اوقات آپ کے فون پر، آپ کے مقام اور ہر دن سورج کی جگہ سے، منتخب طریقے کے مطابق نکالے جاتے ہیں۔',
    method: 'طریقہ: {m}',
    fajr: 'فجر: جب سورج افق سے {a} نیچے ہو',
    ishaAngle: 'عشاء: جب سورج افق سے {a} نیچے ہو',
    ishaInterval: 'عشاء: مغرب کے {n} منٹ بعد',
    maghribSunset: 'مغرب: غروبِ آفتاب کے وقت',
    maghribAngle: 'مغرب: جب سورج افق سے {a} نیچے ہو',
    asrOne: 'عصر، جمہور کے قول پر: جب کسی چیز کا سایہ زوال کے سائے سے اس کی لمبائی کے برابر بڑھ جائے',
    asrTwo: 'عصر، حنفی مسلک پر: جب کسی چیز کا سایہ زوال کے سائے سے اس کی دگنی لمبائی کے برابر بڑھ جائے',
    adds: 'یہ طریقہ مقررہ منٹ بڑھاتا ہے: {list}',
    listSep: '، ',
    seasonal: 'یہ طریقہ فجر اور عشاء کو سال کے موسموں کے مطابق رکھتا ہے',
    highLat: 'خطِ استوا سے بہت دور کے علاقوں میں گرمیوں میں سورج شاید اس زاویے تک نہ پہنچے، اس لیے فجر اور عشاء کا اندازہ رات کے ایک حصے سے لگایا جاتا ہے',
    whyTitle: 'آپ کی مسجد کا نظام الاوقات کیوں مختلف ہو سکتا ہے؟',
    whyBody: 'مسجد کوئی دوسرا طریقہ یا زاویہ اپنا سکتی ہے، احتیاطاً چند منٹ بڑھا سکتی ہے، یا اذان کی جگہ اقامت کا وقت لکھ سکتی ہے۔',
    cityAsk: 'لگتا ہے آپ کسی اور شہر میں ہیں۔ کیا اوقات تازہ کر دوں؟',
    cityYes: 'جی ہاں، تازہ کریں',
    cityNo: 'ابھی نہیں',
  },
  id: {
    title: 'Cara waktu salat dihitung',
    intro: 'Waktu salat dihitung di ponsel Anda dari lokasi Anda dan posisi matahari setiap hari, dengan metode yang dipilih.',
    method: 'Metode: {m}',
    fajr: 'Subuh: saat matahari {a} di bawah ufuk',
    ishaAngle: 'Isya: saat matahari {a} di bawah ufuk',
    ishaInterval: 'Isya: {n} menit setelah Magrib',
    maghribSunset: 'Magrib: saat matahari terbenam',
    maghribAngle: 'Magrib: saat matahari {a} di bawah ufuk',
    asrOne: 'Asar menurut jumhur: saat bayangan benda melebihi bayangannya di tengah hari sepanjang benda itu',
    asrTwo: 'Asar menurut mazhab Hanafi: saat bayangan benda melebihi bayangannya di tengah hari dua kali panjang benda itu',
    adds: 'Metode ini menambahkan menit tetap: {list}',
    listSep: ', ',
    seasonal: 'Metode ini menyesuaikan Subuh dan Isya dengan musim dalam setahun',
    highLat: 'Di wilayah yang jauh dari khatulistiwa, matahari mungkin tidak mencapai sudut ini pada musim panas, sehingga Subuh dan Isya diperkirakan dari sebagian malam',
    whyTitle: 'Mengapa jadwal masjid Anda bisa berbeda?',
    whyBody: 'Masjid bisa memakai metode atau sudut lain, menambah beberapa menit sebagai kehati-hatian, atau mencetak waktu iqamah, bukan azan.',
    cityAsk: 'Sepertinya Anda berada di kota lain. Perbarui waktu salat?',
    cityYes: 'Ya, perbarui',
    cityNo: 'Nanti saja',
  },
  ms: {
    title: 'Cara waktu solat dikira',
    intro: 'Waktu solat dikira dalam telefon anda daripada lokasi anda dan kedudukan matahari setiap hari, mengikut kaedah yang dipilih.',
    method: 'Kaedah: {m}',
    fajr: 'Subuh: apabila matahari {a} di bawah ufuk',
    ishaAngle: 'Isyak: apabila matahari {a} di bawah ufuk',
    ishaInterval: 'Isyak: {n} minit selepas Maghrib',
    maghribSunset: 'Maghrib: ketika matahari terbenam',
    maghribAngle: 'Maghrib: apabila matahari {a} di bawah ufuk',
    asrOne: 'Asar mengikut jumhur: apabila bayang objek melebihi bayangnya ketika tengah hari sepanjang objek itu',
    asrTwo: 'Asar mengikut mazhab Hanafi: apabila bayang objek melebihi bayangnya ketika tengah hari dua kali panjang objek itu',
    adds: 'Kaedah ini menambah minit tetap: {list}',
    listSep: ', ',
    seasonal: 'Kaedah ini menjadikan Subuh dan Isyak mengikut musim dalam setahun',
    highLat: 'Di kawasan yang jauh dari khatulistiwa, matahari mungkin tidak sampai ke sudut ini pada musim panas, maka Subuh dan Isyak dianggarkan daripada sebahagian malam',
    whyTitle: 'Mengapa jadual masjid anda mungkin berbeza?',
    whyBody: 'Masjid mungkin mengikut kaedah atau sudut lain, menambah beberapa minit sebagai langkah berhati-hati, atau mencetak waktu iqamah, bukan azan.',
    cityAsk: 'Nampaknya anda berada di bandar lain. Kemas kini waktu solat?',
    cityYes: 'Ya, kemas kini',
    cityNo: 'Bukan sekarang',
  },
  tr: {
    title: 'Vakitler nasıl hesaplanır',
    intro: 'Vakitler, telefonunuzda konumunuza ve her gün güneşin konumuna göre, seçilen yöntemle hesaplanır.',
    method: 'Yöntem: {m}',
    fajr: 'İmsak: güneş ufkun {a} altındayken',
    ishaAngle: 'Yatsı: güneş ufkun {a} altındayken',
    ishaInterval: 'Yatsı: akşamdan {n} dakika sonra',
    maghribSunset: 'Akşam: güneş batarken',
    maghribAngle: 'Akşam: güneş ufkun {a} altındayken',
    asrOne: 'İkindi, cumhura göre: bir cismin gölgesi, öğle vaktindeki gölgesini kendi boyu kadar aştığında',
    asrTwo: 'İkindi, Hanefî mezhebine göre: bir cismin gölgesi, öğle vaktindeki gölgesini kendi boyunun iki katı kadar aştığında',
    adds: 'Bu yöntem sabit dakikalar ekler: {list}',
    listSep: ', ',
    seasonal: 'Bu yöntem imsak ve yatsıyı yılın mevsimlerine göre ayarlar',
    highLat: 'Ekvatordan çok uzakta güneş yazın bu açıya ulaşmayabilir; bu yüzden imsak ve yatsı gecenin bir bölümünden tahmin edilir',
    whyTitle: 'Caminizin vakit cetveli neden farklı olabilir?',
    whyBody: 'Cami başka bir yöntem veya açı kullanabilir, ihtiyaten birkaç dakika ekleyebilir ya da ezan yerine kamet vaktini yazabilir.',
    cityAsk: 'Başka bir şehirde gibi görünüyorsunuz. Vakitleri güncelleyeyim mi?',
    cityYes: 'Evet, güncelle',
    cityNo: 'Şimdi değil',
  },
  fr: {
    title: 'Comment les horaires sont calculés',
    intro: 'Les horaires sont calculés sur votre téléphone, à partir de votre position et de la position du soleil chaque jour, selon la méthode choisie.',
    method: 'Méthode : {m}',
    fajr: 'Fajr : quand le soleil est à {a} sous l’horizon',
    ishaAngle: 'Isha : quand le soleil est à {a} sous l’horizon',
    ishaInterval: 'Isha : {n} minutes après Maghrib',
    maghribSunset: 'Maghrib : au coucher du soleil',
    maghribAngle: 'Maghrib : quand le soleil est à {a} sous l’horizon',
    asrOne: 'Asr, selon la majorité : quand l’ombre d’un objet dépasse son ombre de midi de sa propre longueur',
    asrTwo: 'Asr, selon l’école hanafite : quand l’ombre d’un objet dépasse son ombre de midi de deux fois sa longueur',
    adds: 'La méthode ajoute des minutes fixes : {list}',
    listSep: ', ',
    seasonal: 'Cette méthode fait suivre au Fajr et à l’Isha les saisons de l’année',
    highLat: 'Très loin de l’équateur, le soleil peut ne pas atteindre cet angle en été ; le Fajr et l’Isha sont alors estimés à partir d’une partie de la nuit',
    whyTitle: 'Pourquoi l’horaire de votre mosquée peut-il différer ?',
    whyBody: 'Une mosquée peut suivre une autre méthode ou un autre angle, ajouter quelques minutes par précaution, ou indiquer l’heure de l’iqama plutôt que celle de l’adhan.',
    cityAsk: 'Il semble que vous soyez dans une autre ville. Mettre à jour les horaires ?',
    cityYes: 'Oui, les mettre à jour',
    cityNo: 'Pas maintenant',
  },
  es: {
    title: 'Cómo se calculan los horarios',
    intro: 'Los horarios se calculan en tu teléfono a partir de tu ubicación y de la posición del sol cada día, con el método elegido.',
    method: 'Método: {m}',
    fajr: 'Fayr: cuando el sol está {a} bajo el horizonte',
    ishaAngle: 'Isha: cuando el sol está {a} bajo el horizonte',
    ishaInterval: 'Isha: {n} minutos después del Magrib',
    maghribSunset: 'Magrib: a la puesta del sol',
    maghribAngle: 'Magrib: cuando el sol está {a} bajo el horizonte',
    asrOne: 'Asr, según la mayoría: cuando la sombra de un objeto supera su sombra del mediodía en su propia longitud',
    asrTwo: 'Asr, según la escuela hanafí: cuando la sombra de un objeto supera su sombra del mediodía en el doble de su longitud',
    adds: 'El método añade minutos fijos: {list}',
    listSep: ', ',
    seasonal: 'Este método hace que el Fayr y el Isha sigan las estaciones del año',
    highLat: 'Muy lejos del ecuador, el sol puede no llegar a este ángulo en verano, así que el Fayr y el Isha se estiman a partir de una parte de la noche',
    whyTitle: '¿Por qué puede diferir el horario de tu mezquita?',
    whyBody: 'Una mezquita puede seguir otro método u otro ángulo, añadir unos minutos por precaución o indicar la hora de la iqama en lugar de la del adhan.',
    cityAsk: 'Parece que estás en otra ciudad. ¿Actualizo los horarios?',
    cityYes: 'Sí, actualizarlos',
    cityNo: 'Ahora no',
  },
  bn: {
    title: 'ওয়াক্ত কীভাবে হিসাব করা হয়',
    intro: 'আপনার ফোনেই আপনার অবস্থান ও প্রতিদিনের সূর্যের অবস্থান থেকে, বেছে নেওয়া পদ্ধতিতে ওয়াক্ত হিসাব করা হয়।',
    method: 'পদ্ধতি: {m}',
    fajr: 'ফজর: যখন সূর্য দিগন্তের {a} নিচে থাকে',
    ishaAngle: 'ইশা: যখন সূর্য দিগন্তের {a} নিচে থাকে',
    ishaInterval: 'ইশা: মাগরিবের {n} মিনিট পরে',
    maghribSunset: 'মাগরিব: সূর্যাস্তের সময়',
    maghribAngle: 'মাগরিব: যখন সূর্য দিগন্তের {a} নিচে থাকে',
    asrOne: 'আসর, অধিকাংশ আলেমের মতে: যখন কোনো বস্তুর ছায়া দুপুরের ছায়ার চেয়ে তার নিজের দৈর্ঘ্যের সমান বেড়ে যায়',
    asrTwo: 'আসর, হানাফি মাযহাব অনুযায়ী: যখন কোনো বস্তুর ছায়া দুপুরের ছায়ার চেয়ে তার দ্বিগুণ দৈর্ঘ্য বেড়ে যায়',
    adds: 'এই পদ্ধতি নির্দিষ্ট কয়েক মিনিট যোগ করে: {list}',
    listSep: ', ',
    seasonal: 'এই পদ্ধতিতে ফজর ও ইশা বছরের ঋতু অনুযায়ী বদলায়',
    highLat: 'বিষুবরেখা থেকে অনেক দূরে গ্রীষ্মকালে সূর্য হয়তো এই কোণে পৌঁছায় না, তাই ফজর ও ইশা রাতের একটি অংশ থেকে অনুমান করা হয়',
    whyTitle: 'আপনার মসজিদের সময়সূচি কেন আলাদা হতে পারে?',
    whyBody: 'মসজিদ অন্য পদ্ধতি বা কোণ অনুসরণ করতে পারে, সতর্কতা হিসেবে কয়েক মিনিট যোগ করতে পারে, অথবা আজানের বদলে ইকামতের সময় লিখতে পারে।',
    cityAsk: 'মনে হচ্ছে আপনি অন্য শহরে আছেন। ওয়াক্ত হালনাগাদ করব?',
    cityYes: 'হ্যাঁ, হালনাগাদ করুন',
    cityNo: 'এখন নয়',
  },
  hi: {
    title: 'नमाज़ के वक़्त कैसे निकाले जाते हैं',
    intro: 'वक़्त आपके फ़ोन पर ही, आपकी जगह और हर दिन सूरज की स्थिति से, चुने गए तरीक़े के मुताबिक़ निकाले जाते हैं।',
    method: 'तरीक़ा: {m}',
    fajr: 'फ़ज्र: जब सूरज क्षितिज से {a} नीचे हो',
    ishaAngle: 'इशा: जब सूरज क्षितिज से {a} नीचे हो',
    ishaInterval: 'इशा: मग़रिब के {n} मिनट बाद',
    maghribSunset: 'मग़रिब: सूरज डूबने पर',
    maghribAngle: 'मग़रिब: जब सूरज क्षितिज से {a} नीचे हो',
    asrOne: 'अस्र, जमहूर के क़ौल पर: जब किसी चीज़ का साया दोपहर के साये से उसकी अपनी लंबाई जितना बढ़ जाए',
    asrTwo: 'अस्र, हनफ़ी मसलक पर: जब किसी चीज़ का साया दोपहर के साये से उसकी दोगुनी लंबाई जितना बढ़ जाए',
    adds: 'यह तरीक़ा तय मिनट जोड़ता है: {list}',
    listSep: ', ',
    seasonal: 'यह तरीक़ा फ़ज्र और इशा को साल के मौसमों के हिसाब से रखता है',
    highLat: 'भूमध्य रेखा से बहुत दूर गर्मियों में सूरज शायद इस कोण तक न पहुँचे, इसलिए फ़ज्र और इशा का अंदाज़ा रात के एक हिस्से से लगाया जाता है',
    whyTitle: 'आपकी मस्जिद की समय-सारणी अलग क्यों हो सकती है?',
    whyBody: 'मस्जिद कोई दूसरा तरीक़ा या कोण अपना सकती है, एहतियातन कुछ मिनट जोड़ सकती है, या अज़ान की जगह इक़ामत का वक़्त लिख सकती है।',
    cityAsk: 'लगता है आप किसी दूसरे शहर में हैं। क्या वक़्त अपडेट कर दूँ?',
    cityYes: 'हाँ, अपडेट करें',
    cityNo: 'अभी नहीं',
  },
}

export const TIMES_EXPLAIN: Record<string, TimesExplainText> = withPacks<TimesExplainText>('web/src/v2/daily/strings-times-explain.ts#TIMES_EXPLAIN', TIMES_EXPLAIN_BASE)
