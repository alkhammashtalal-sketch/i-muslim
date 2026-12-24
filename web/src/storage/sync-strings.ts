// «مزامنة آي كلاود» and Android's line under «بياناتك» in the app's settings (add-on 0072-add174 §5, idea #7;
// ./SyncSettings.tsx): what the iPhone copies to the person's own iCloud and how to turn it off, and what Android's Auto
// Backup does and does not do. Each line says only what the code does (storage/cloud.ts, android/app/src/main/res/xml/,
// relay/w1/0072-review-queue/research-1.3/README-7.md). The app's ten languages: Arabic and English reviewed, the other
// eight machine translation like the rest of the interface; the later languages from their packs (withPacks). iCloud
// in the letters of each language not written in Latin ones, as in «بياناتك» and «احذف نشاطي». No sacred text here.
import type { BaseLang, Lang } from '../../../shared/langs'
import { withPacks } from '../i18n/pack-core'

export type SyncText = {
  /** The switch, on the iPhone. */
  label: string
  /** Under it, on: what goes to iCloud, and where it comes back. */
  on: string
  /** Under it, off: nothing goes or comes; what went before stays, but what «احذف نشاطي» erases. */
  off: string
  /** Under it, when the device is not signed in to iCloud. */
  noAccount: string
  /** On Android, in its place: Auto Backup, what it does and does not. */
  android: string
}

const SYNC_TEXT_BASE: Record<BaseLang, SyncText> = {
  ar: {
    label: "مزامنة آي كلاود",
    on: "تُنسخ علاماتك وآخر موضع قرأته، والورد والختمة وخطة الحفظ ومراجعتها، وبعض إعداداتك، إلى حسابك في آي كلاود، فتجدها حين تفتح التطبيق على أجهزتك الأخرى بالحساب نفسه وعلى جوالك الجديد. ولا تُنسخ الملاحظات إليه.",
    off: "المزامنة مطفأة على هذا الجهاز: لا يُنسخ منه شيء إلى آي كلاود، ولا يؤخذ منه شيء. وما نُسخ قبلُ يبقى في حسابك، إلا ما تمسحه بـ«احذف نشاطي».",
    noAccount: "آي كلاود غير مفعّل على هذا الجهاز، فلا يُنسخ إليه شيء.",
    android: "لا مزامنة بين الأجهزة في أندرويد. وإن كان النسخ الاحتياطي من جوجل مفعّلًا في إعدادات الجهاز، حفظ النظام بياناتك في حسابك على جوجل مرة في اليوم على الأكثر، وأعادها حين تثبّت التطبيق من جديد أو على جوال جديد بالحساب نفسه. وليست مزامنة حية: ما تغيّره على جوال لا يظهر على غيره. والتلاوات والمصاحف وأصوات التنبيه المنزّلة لا تدخل فيها، فتُنزَّل من جديد.",
  },
  en: {
    label: "iCloud sync",
    on: "Your bookmarks and last reading place, your daily portion, khatma, memorisation plan and its reviews, and some of your settings are copied to your iCloud account, so you find them when you open the app on your other devices with the same account, and on a new phone. Your notes are not copied there.",
    off: "Sync is off on this device: nothing is copied from it to iCloud, and nothing is taken from there. What was copied before stays in your account, except what you erase with “Delete my activity”.",
    noAccount: "iCloud is not on for this device, so nothing is copied to it.",
    android: "There is no sync between devices on Android. If Google backup is on in your phone’s settings, the system saves your data to your Google account at most once a day, and puts it back when you install the app again, or on a new phone with the same account. It is not live sync: what you change on one phone does not appear on another. Downloaded recitations, Mushaf prints and alert sounds are not in it; they download again.",
  },
  ur: {
    label: "آئی کلاؤڈ ہم آہنگی",
    on: "آپ کے نشانات اور پڑھنے کی آخری جگہ، روزانہ ورد، ختم، حفظ کا منصوبہ اور اس کی دہرائی، اور کچھ ترتیبات آپ کے آئی کلاؤڈ اکاؤنٹ میں نقل کی جاتی ہیں، تاکہ اسی اکاؤنٹ والے اپنے دوسرے آلات پر ایپ کھولنے پر اور نئے فون پر آپ انہیں پا سکیں۔ نوٹس وہاں نقل نہیں کیے جاتے۔",
    off: "اس آلے پر ہم آہنگی بند ہے: اس سے آئی کلاؤڈ میں کچھ نقل نہیں ہوتا، اور وہاں سے کچھ نہیں لیا جاتا۔ جو پہلے نقل ہو چکا وہ آپ کے اکاؤنٹ میں رہتا ہے، سوائے اس کے جو آپ «میری سرگرمی حذف کریں» سے مٹا دیں۔",
    noAccount: "اس آلے پر آئی کلاؤڈ فعال نہیں ہے، اس لیے اس میں کچھ نقل نہیں ہوتا۔",
    android: "اینڈرائیڈ پر آلات کے درمیان ہم آہنگی نہیں ہے۔ اگر آپ کے فون کی ترتیبات میں گوگل بیک اپ فعال ہو تو سسٹم دن میں زیادہ سے زیادہ ایک بار آپ کا ڈیٹا آپ کے گوگل اکاؤنٹ میں محفوظ کرتا ہے، اور جب آپ ایپ دوبارہ انسٹال کریں یا اسی اکاؤنٹ کے ساتھ نئے فون پر، تو اسے واپس لے آتا ہے۔ یہ براہ راست ہم آہنگی نہیں: ایک فون پر کی گئی تبدیلی دوسرے پر ظاہر نہیں ہوتی۔ ڈاؤن لوڈ کی گئی تلاوتیں، مصاحف اور الرٹ کی آوازیں اس میں شامل نہیں، وہ دوبارہ ڈاؤن لوڈ ہوتی ہیں۔",
  },
  id: {
    label: "Sinkronisasi iCloud",
    on: "Penanda dan tempat baca terakhir Anda, wirid harian, khatam, rencana hafalan dan murajaahnya, serta sebagian pengaturan Anda disalin ke akun iCloud Anda, sehingga Anda menemukannya saat membuka aplikasi di perangkat lain dengan akun yang sama, dan di ponsel baru. Catatan tidak disalin ke sana.",
    off: "Sinkronisasi nonaktif di perangkat ini: tidak ada yang disalin darinya ke iCloud, dan tidak ada yang diambil dari sana. Yang sudah disalin sebelumnya tetap ada di akun Anda, kecuali yang Anda hapus dengan “Hapus aktivitas saya”.",
    noAccount: "iCloud tidak aktif di perangkat ini, jadi tidak ada yang disalin ke sana.",
    android: "Di Android tidak ada sinkronisasi antarperangkat. Jika cadangan Google aktif di pengaturan ponsel Anda, sistem menyimpan data Anda ke akun Google Anda paling banyak sekali sehari, dan mengembalikannya saat Anda memasang ulang aplikasi, atau di ponsel baru dengan akun yang sama. Ini bukan sinkronisasi langsung: yang Anda ubah di satu ponsel tidak muncul di ponsel lain. Tilawah, mushaf, dan suara pengingat yang diunduh tidak termasuk; semuanya diunduh lagi.",
  },
  ms: {
    label: "Penyegerakan iCloud",
    on: "Penanda dan tempat bacaan terakhir anda, wirid harian, khatam, pelan hafazan dan ulang kajinya, serta sebahagian tetapan anda disalin ke akaun iCloud anda, supaya anda menemuinya apabila membuka aplikasi pada peranti lain dengan akaun yang sama, dan pada telefon baharu. Nota tidak disalin ke sana.",
    off: "Penyegerakan dimatikan pada peranti ini: tiada apa yang disalin daripadanya ke iCloud, dan tiada apa yang diambil dari sana. Apa yang telah disalin sebelum ini kekal dalam akaun anda, kecuali yang anda padam dengan “Padam aktiviti saya”.",
    noAccount: "iCloud tidak aktif pada peranti ini, jadi tiada apa yang disalin ke sana.",
    android: "Tiada penyegerakan antara peranti pada Android. Jika sandaran Google aktif dalam tetapan telefon anda, sistem menyimpan data anda ke akaun Google anda paling banyak sekali sehari, dan memulangkannya apabila anda memasang semula aplikasi, atau pada telefon baharu dengan akaun yang sama. Ini bukan penyegerakan langsung: apa yang anda ubah pada satu telefon tidak muncul pada telefon lain. Bacaan, mushaf dan bunyi peringatan yang dimuat turun tidak termasuk; semuanya dimuat turun semula.",
  },
  tr: {
    label: "iCloud eşitleme",
    on: "Yer imleriniz ve son okuma yeriniz, günlük virdiniz, hatminiz, hafızlık planınız ve tekrarları ile bazı ayarlarınız iCloud hesabınıza kopyalanır; böylece aynı hesaptaki diğer cihazlarınızda uygulamayı açtığınızda ve yeni bir telefonda onları bulursunuz. Notlar oraya kopyalanmaz.",
    off: "Bu cihazda eşitleme kapalı: buradan iCloud’a hiçbir şey kopyalanmaz ve oradan hiçbir şey alınmaz. Daha önce kopyalananlar, “Etkinliğimi sil” ile sildikleriniz dışında hesabınızda kalır.",
    noAccount: "Bu cihazda iCloud açık değil, bu yüzden oraya hiçbir şey kopyalanmaz.",
    android: "Android’de cihazlar arasında eşitleme yoktur. Telefonunuzun ayarlarında Google yedeklemesi açıksa sistem verilerinizi günde en fazla bir kez Google hesabınıza kaydeder ve uygulamayı yeniden yüklediğinizde ya da aynı hesapla yeni bir telefonda geri getirir. Bu canlı eşitleme değildir: bir telefonda değiştirdiğiniz şey diğerinde görünmez. İndirilen tilavetler, mushaflar ve uyarı sesleri buna dahil değildir; yeniden indirilir.",
  },
  fr: {
    label: "Synchronisation iCloud",
    on: "Vos signets et votre dernier endroit de lecture, votre portion quotidienne, la khatma, le plan de mémorisation et ses révisions, ainsi qu’une partie de vos réglages sont copiés dans votre compte iCloud : vous les retrouvez en ouvrant l’application sur vos autres appareils du même compte, et sur un nouveau téléphone. Les notes n’y sont pas copiées.",
    off: "La synchronisation est désactivée sur cet appareil : rien n’en est copié vers iCloud, et rien n’est repris d’iCloud. Ce qui a été copié avant reste dans votre compte, sauf ce que vous effacez avec « Supprimer mon activité ».",
    noAccount: "iCloud n’est pas activé sur cet appareil, donc rien n’y est copié.",
    android: "Il n’y a pas de synchronisation entre appareils sur Android. Si la sauvegarde Google est activée dans les réglages de votre téléphone, le système enregistre vos données dans votre compte Google au plus une fois par jour, et les remet quand vous réinstallez l’application, ou sur un nouveau téléphone avec le même compte. Ce n’est pas une synchronisation en direct : ce que vous changez sur un téléphone n’apparaît pas sur l’autre. Les récitations, les mushafs et les sons d’alerte téléchargés n’en font pas partie ; ils se téléchargent de nouveau.",
  },
  es: {
    label: "Sincronización con iCloud",
    on: "Tus marcadores y tu último lugar de lectura, tu porción diaria, la jatma, el plan de memorización y sus repasos, y parte de tus ajustes se copian a tu cuenta de iCloud, así los encuentras al abrir la aplicación en tus otros dispositivos con la misma cuenta y en un teléfono nuevo. Las notas no se copian allí.",
    off: "La sincronización está desactivada en este dispositivo: no se copia nada de él a iCloud ni se toma nada de allí. Lo que se copió antes sigue en tu cuenta, salvo lo que borres con «Borrar mi actividad».",
    noAccount: "iCloud no está activado en este dispositivo, así que no se copia nada allí.",
    android: "En Android no hay sincronización entre dispositivos. Si la copia de seguridad de Google está activada en los ajustes de tu teléfono, el sistema guarda tus datos en tu cuenta de Google como máximo una vez al día y los devuelve cuando vuelves a instalar la aplicación o en un teléfono nuevo con la misma cuenta. No es una sincronización en vivo: lo que cambias en un teléfono no aparece en otro. Las recitaciones, los mushafs y los sonidos de aviso descargados no se incluyen; se descargan de nuevo.",
  },
  bn: {
    label: "আইক্লাউড সিঙ্ক",
    on: "আপনার বুকমার্ক ও শেষ পড়ার জায়গা, দৈনিক অংশ, খতম, হিফজের পরিকল্পনা ও তার পুনরাবৃত্তি এবং কিছু সেটিংস আপনার আইক্লাউড অ্যাকাউন্টে কপি হয়, ফলে একই অ্যাকাউন্টের অন্য ডিভাইসে অ্যাপ খুললে এবং নতুন ফোনে আপনি এগুলো পাবেন। নোট সেখানে কপি হয় না।",
    off: "এই ডিভাইসে সিঙ্ক বন্ধ: এখান থেকে আইক্লাউডে কিছুই কপি হয় না, আর সেখান থেকে কিছুই নেওয়া হয় না। আগে যা কপি হয়েছে তা আপনার অ্যাকাউন্টে থেকে যায়, তবে “আমার কার্যকলাপ মুছুন” দিয়ে যা মুছবেন তা ছাড়া।",
    noAccount: "এই ডিভাইসে আইক্লাউড চালু নেই, তাই সেখানে কিছুই কপি হয় না।",
    android: "অ্যান্ড্রয়েডে ডিভাইসগুলোর মধ্যে সিঙ্ক নেই। আপনার ফোনের সেটিংসে গুগল ব্যাকআপ চালু থাকলে সিস্টেম দিনে সর্বোচ্চ একবার আপনার তথ্য আপনার গুগল অ্যাকাউন্টে সংরক্ষণ করে, এবং অ্যাপটি আবার ইনস্টল করলে বা একই অ্যাকাউন্টে নতুন ফোনে তা ফিরিয়ে দেয়। এটি সরাসরি সিঙ্ক নয়: এক ফোনে যা বদলান তা অন্যটিতে দেখা যায় না। ডাউনলোড করা তিলাওয়াত, মুসহাফ ও সতর্কতার শব্দ এতে থাকে না; সেগুলো আবার ডাউনলোড হয়।",
  },
  hi: {
    label: "आईक्लाउड सिंक",
    on: "आपके बुकमार्क और पढ़ने की आख़िरी जगह, रोज़ का विर्द, ख़त्म, हिफ़्ज़ की योजना और उसका दोहराव, और कुछ सेटिंग्स आपके आईक्लाउड खाते में कॉपी होते हैं, ताकि उसी खाते वाले अपने दूसरे डिवाइस पर ऐप खोलने पर और नए फ़ोन पर आप उन्हें पाएँ। नोट्स वहाँ कॉपी नहीं होते।",
    off: "इस डिवाइस पर सिंक बंद है: इससे आईक्लाउड में कुछ कॉपी नहीं होता, और वहाँ से कुछ नहीं लिया जाता। जो पहले कॉपी हो चुका है वह आपके खाते में रहता है, सिवाय उसके जो आप “मेरी गतिविधि मिटाएँ” से मिटा दें।",
    noAccount: "इस डिवाइस पर आईक्लाउड चालू नहीं है, इसलिए उसमें कुछ कॉपी नहीं होता।",
    android: "एंड्रॉयड पर डिवाइसों के बीच सिंक नहीं है। अगर आपके फ़ोन की सेटिंग्स में गूगल बैकअप चालू है, तो सिस्टम दिन में ज़्यादा से ज़्यादा एक बार आपका डेटा आपके गूगल खाते में सहेजता है, और जब आप ऐप दोबारा इंस्टॉल करें या उसी खाते के साथ नए फ़ोन पर, तो उसे वापस लाता है। यह लाइव सिंक नहीं है: एक फ़ोन पर किया गया बदलाव दूसरे पर नहीं दिखता। डाउनलोड की गई तिलावतें, मुसहफ़ और अलर्ट की आवाज़ें इसमें शामिल नहीं; वे दोबारा डाउनलोड होती हैं।",
  },
}

export const SYNC_TEXT: Record<Lang, SyncText> = withPacks<SyncText>('web/src/storage/sync-strings.ts#SYNC_TEXT', SYNC_TEXT_BASE)
