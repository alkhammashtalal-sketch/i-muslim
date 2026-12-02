import ActivityKit
import AppIntents
import Foundation

// «عدّاد الصلاة القادمة» (add-on 0072-add34 §ب7): a Live Activity on the Lock Screen and in the Dynamic Island that
// counts down to the next of the five prayers and, at its time, says «حان وقت …» by itself (its staleDate), with no
// server and no push. It starts from the app's times page (PrayerCountdownPlugin.swift), from the «عدّاد الصلاة» control
// (iOS 18), and from Siri and the Shortcuts app (StartPrayerCountdownIntent, a LiveActivityIntent: «When the system
// performs the intent, the system launches your app process without opening the app, performs the intent, and starts
// the Live Activity», developer.apple.com/documentation/appintents/liveactivityintent). The prayer, its time and every
// word but «حان وقت {p}» come from the app's widgets.json (PrayerPlan.swift); the countdown is the system's own timer
// (Text(timerInterval:)), so nothing updates it while it runs. Compiled into the app and the widget extension both:
// the extension draws it (CountdownWidgets.swift), the app starts and ends it.
// Apple's limits (Displaying live data with Live Activities): active for up to eight hours, then on the Lock Screen up
// to four more; at most 4 KB of data (this is under half a kilobyte). Without a push server the activity cannot be
// ended at a set time by anyone but the app: at the time its card shows «حان وقت …», and the app ends it the next
// time it runs (opening, a background refresh, any of its intents), or the system at its eight hours.

@available(iOS 16.1, *)
struct PrayerCountdownAttributes: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        var key: String         // fajr … isha
        var name: String        // «العصر», in the app's language
        var at: Date
        var text: String        // «٣:٢٥ م»
        var start: Date         // when the countdown began (the ring's start)
        /// The prayer whose time is current at the start, or the wait (add-on 0072-add271 §4), from the app's file;
        /// absent in a file written before 1.3.2.
        var line: String? = nil
    }

    var title: String           // «الصلاة القادمة» (the widgets' own label)
    var place: String           // «الرياض»
    var nowFormat: String       // «حان وقت {p}»
    var digits: String          // the ten digits of the app's language
    var lang: String
    var rtl: Bool
}

/// The few words of the countdown that the widgets' data does not carry, in every language of the app: the ten written
/// here (Arabic and English reviewed, the other eight machine translation as the rest of the interface), the later ones
/// from scripts/i18n/native-later.json by scripts/i18n/native-swift.ts (add-on 0072-add160 §ج3). No sacred text.
enum CountdownText {
    struct Words {
        var now: String         // «حان وقت {p}»
        var control: String     // the control's name
        var controlDesc: String
        var on: String          // Siri's reply once it shows: «{p}» the prayer, «{t}» its time
        var off: String         // Live Activities are off for the app
        var noData: String
        var tooFar: String
        var failed: String
    }

    static let table: [String: Words] = [
        "ar": Words(now: "حان وقت {p}", control: "عدّاد الصلاة", controlDesc: "العدّ إلى الصلاة القادمة على شاشة القفل",
                    on: "العدّ إلى {p} على شاشة القفل الآن، {t}", off: "الأنشطة الحية مطفأة لهذا التطبيق في إعدادات الجوال",
                    noData: "افتح التطبيق لتحديث المواقيت", tooFar: "الصلاة القادمة بعد أكثر من اثنتي عشرة ساعة، فيبدأ العدّ لاحقًا",
                    failed: "تعذّر بدء العدّ الآن"),
        "en": Words(now: "It’s time for {p}", control: "Prayer countdown", controlDesc: "The countdown to the next prayer on the Lock Screen",
                    on: "The countdown to {p} is on the Lock Screen, {t}", off: "Live Activities are off for this app in Settings",
                    noData: "Open the app to update the prayer times", tooFar: "The next prayer is more than twelve hours away, so the countdown can start later",
                    failed: "The countdown could not start now"),
        "ur": Words(now: "{p} کا وقت ہو گیا", control: "نماز کی الٹی گنتی", controlDesc: "لاک اسکرین پر اگلی نماز تک الٹی گنتی",
                    on: "{p} تک الٹی گنتی اب لاک اسکرین پر ہے، {t}", off: "فون کی ترتیبات میں اس ایپ کے لیے لائیو ایکٹیویٹیز بند ہیں",
                    noData: "اوقات تازہ کرنے کے لیے ایپ کھولیں", tooFar: "اگلی نماز بارہ گھنٹے سے زیادہ دور ہے، اس لیے گنتی بعد میں شروع ہو سکتی ہے",
                    failed: "گنتی ابھی شروع نہ ہو سکی"),
        "id": Words(now: "Waktu {p} telah tiba", control: "Hitung mundur salat", controlDesc: "Hitung mundur ke salat berikutnya di Layar Terkunci",
                    on: "Hitung mundur ke {p} kini di Layar Terkunci, {t}", off: "Aktivitas Langsung untuk aplikasi ini mati di Pengaturan",
                    noData: "Buka aplikasi untuk memperbarui waktu salat", tooFar: "Salat berikutnya lebih dari dua belas jam lagi, jadi hitung mundur bisa dimulai nanti",
                    failed: "Hitung mundur tidak dapat dimulai sekarang"),
        "ms": Words(now: "Telah masuk waktu {p}", control: "Kira detik solat", controlDesc: "Kira detik ke solat seterusnya di Skrin Kunci",
                    on: "Kira detik ke {p} kini di Skrin Kunci, {t}", off: "Aktiviti Langsung untuk aplikasi ini dimatikan dalam Tetapan",
                    noData: "Buka aplikasi untuk mengemas kini waktu solat", tooFar: "Solat seterusnya lebih dua belas jam lagi, jadi kira detik boleh bermula kemudian",
                    failed: "Kira detik tidak dapat bermula sekarang"),
        "tr": Words(now: "{p} vakti girdi", control: "Namaz geri sayımı", controlDesc: "Kilit Ekranında bir sonraki namaza geri sayım",
                    on: "{p} için geri sayım şimdi Kilit Ekranında, {t}", off: "Ayarlar’da bu uygulama için Canlı Etkinlikler kapalı",
                    noData: "Vakitleri güncellemek için uygulamayı açın", tooFar: "Bir sonraki namaza on iki saatten fazla var, geri sayım daha sonra başlayabilir",
                    failed: "Geri sayım şu an başlatılamadı"),
        "fr": Words(now: "L’heure de {p} est arrivée", control: "Compte à rebours de la prière", controlDesc: "Le compte à rebours jusqu’à la prochaine prière sur l’écran verrouillé",
                    on: "Le compte à rebours jusqu’à {p} est sur l’écran verrouillé, {t}", off: "Les Activités en direct sont désactivées pour cette app dans Réglages",
                    noData: "Ouvrez l’app pour mettre à jour les horaires", tooFar: "La prochaine prière est dans plus de douze heures, le compte à rebours pourra commencer plus tard",
                    failed: "Le compte à rebours n’a pas pu démarrer"),
        "es": Words(now: "Es la hora de {p}", control: "Cuenta atrás de la oración", controlDesc: "La cuenta atrás hasta la próxima oración en la pantalla bloqueada",
                    on: "La cuenta atrás hasta {p} está en la pantalla bloqueada, {t}", off: "Las Actividades en vivo están desactivadas para esta app en Ajustes",
                    noData: "Abre la app para actualizar los horarios", tooFar: "La próxima oración es en más de doce horas, la cuenta atrás podrá empezar más tarde",
                    failed: "La cuenta atrás no pudo empezar ahora"),
        "bn": Words(now: "{p}-এর সময় হয়েছে", control: "নামাজের কাউন্টডাউন", controlDesc: "লক স্ক্রিনে পরবর্তী নামাজ পর্যন্ত কাউন্টডাউন",
                    on: "{p} পর্যন্ত কাউন্টডাউন এখন লক স্ক্রিনে, {t}", off: "সেটিংসে এই অ্যাপের জন্য লাইভ অ্যাক্টিভিটি বন্ধ",
                    noData: "সময় হালনাগাদ করতে অ্যাপটি খুলুন", tooFar: "পরবর্তী নামাজ বারো ঘণ্টার বেশি দূরে, তাই কাউন্টডাউন পরে শুরু হতে পারে",
                    failed: "কাউন্টডাউন এখন শুরু করা গেল না"),
        "hi": Words(now: "{p} का समय हो गया", control: "नमाज़ की उलटी गिनती", controlDesc: "लॉक स्क्रीन पर अगली नमाज़ तक उलटी गिनती",
                    on: "{p} तक उलटी गिनती अब लॉक स्क्रीन पर है, {t}", off: "सेटिंग्स में इस ऐप के लिए लाइव एक्टिविटी बंद हैं",
                    noData: "समय अपडेट करने के लिए ऐप खोलें", tooFar: "अगली नमाज़ बारह घंटे से ज़्यादा दूर है, इसलिए गिनती बाद में शुरू हो सकती है",
                    failed: "गिनती अभी शुरू नहीं हो सकी"),
        // generated by scripts/i18n/native-swift.ts: begin (scripts/i18n/native-later.json, machine translation)
        "fa": Words(now: "وقت {p} رسید", control: "شمارش معکوس نماز", controlDesc: "شمارش معکوس تا نماز بعدی روی صفحهٔ قفل",
                    on: "شمارش معکوس تا {p} اکنون روی صفحهٔ قفل است، {t}", off: "فعالیت‌های زنده برای این برنامه در تنظیمات خاموش است",
                    noData: "برای به‌روزرسانی اوقات، برنامه را باز کنید", tooFar: "نماز بعدی بیش از دوازده ساعت دیگر است، پس شمارش معکوس می‌تواند بعداً آغاز شود",
                    failed: "اکنون نتوانستیم شمارش معکوس را آغاز کنیم"),
        "ru": Words(now: "Наступило время молитвы: {p}", control: "Отсчёт до молитвы", controlDesc: "Обратный отсчёт до следующей молитвы на экране блокировки",
                    on: "Отсчёт до молитвы {p} теперь на экране блокировки, {t}", off: "Live Activities для этого приложения выключены в настройках",
                    noData: "Откройте приложение, чтобы обновить время", tooFar: "До следующей молитвы больше двенадцати часов, поэтому отсчёт можно начать позже",
                    failed: "Сейчас не удалось запустить обратный отсчёт"),
        "zh": Words(now: "{p}的时间到了", control: "礼拜倒计时", controlDesc: "在锁定屏幕上显示到下一番礼拜的倒计时",
                    on: "到{p}的倒计时现已显示在锁定屏幕上，{t}", off: "此应用的实时活动已在设置中关闭",
                    noData: "打开应用以更新时间", tooFar: "距下一番礼拜还有十二小时以上，倒计时可稍后开始",
                    failed: "目前无法开始倒计时"),
        "sw": Words(now: "Wakati wa {p} umefika", control: "Muda unaohesabiwa hadi swala", controlDesc: "Muda unaohesabiwa hadi swala inayofuata kwenye Skrini iliyofungwa",
                    on: "Muda unaohesabiwa hadi {p} sasa uko kwenye Skrini iliyofungwa, {t}", off: "Shughuli za Moja kwa Moja zimezimwa kwa programu hii katika Mipangilio",
                    noData: "Fungua programu kusasisha nyakati", tooFar: "Swala inayofuata ni zaidi ya saa kumi na mbili kutoka sasa, kwa hiyo kuhesabu kunaweza kuanza baadaye",
                    failed: "Muda unaohesabiwa haukuweza kuanza sasa"),
        "ha": Words(now: "Lokacin {p} ya yi", control: "Ƙirgar lokacin sallah", controlDesc: "Ƙirgar lokaci zuwa sallah ta gaba a Allon Kulle",
                    on: "Ƙirgar lokaci zuwa {p} tana kan Allon Kulle yanzu, {t}", off: "Live Activities a kashe suke ga wannan manhaja a Saituna",
                    noData: "Buɗe manhajar don sabunta lokuta", tooFar: "Sallah ta gaba ta wuce awa goma sha biyu, don haka ƙirgar za ta iya farawa daga baya",
                    failed: "Ƙirgar lokaci ba ta iya farawa yanzu ba"),
        "de": Words(now: "Es ist Zeit für {p}", control: "Gebets-Countdown", controlDesc: "Der Countdown zum nächsten Gebet auf dem Sperrbildschirm",
                    on: "Der Countdown bis {p} ist jetzt auf dem Sperrbildschirm, {t}", off: "Live-Aktivitäten sind für diese App in den Einstellungen ausgeschaltet",
                    noData: "Öffnen Sie die App, um die Zeiten zu aktualisieren", tooFar: "Das nächste Gebet ist mehr als zwölf Stunden entfernt, der Countdown kann später beginnen",
                    failed: "Der Countdown konnte jetzt nicht starten"),
        "ps": Words(now: "د {p} وخت راورسېد", control: "د لمانځه شمېرنه", controlDesc: "د قفل په پرده د راتلونکي لمانځه تر وخته شمېرنه",
                    on: "تر {p} پورې شمېرنه اوس د قفل په پرده ده، {t}", off: "د دې اپلیکېشن لپاره Live Activities په ترتیباتو کې بند دي",
                    noData: "د وختونو د تازه کولو لپاره اپلیکېشن پرانیزئ", tooFar: "راتلونکی لمونځ له دولسو ساعتونو ډېر لرې دی، نو شمېرنه وروسته پیلېدای شي",
                    failed: "شمېرنه اوس پیل نه شوه"),
        "uz": Words(now: "{p} вақти кирди", control: "Намоз тескари ҳисоби", controlDesc: "Қулф экранида навбатдаги намозгача тескари ҳисоб",
                    on: "{p} намозигача тескари ҳисоб энди қулф экранида, {t}", off: "Бу илова учун жонли фаолиятлар созламаларда ўчирилган",
                    noData: "Вақтларни янгилаш учун иловани очинг", tooFar: "Навбатдаги намозгача ўн икки соатдан кўп вақт бор, шунинг учун ҳисоб кейинроқ бошланиши мумкин",
                    failed: "Ҳозир тескари ҳисобни бошлаб бўлмади"),
        "bs": Words(now: "Nastupilo je vrijeme za {p}", control: "Odbrojavanje do namaza", controlDesc: "Odbrojavanje do sljedećeg namaza na zaključanom ekranu",
                    on: "Odbrojavanje do {p} je sada na zaključanom ekranu, {t}", off: "Aktivnosti uživo su za ovu aplikaciju isključene u postavkama",
                    noData: "Otvorite aplikaciju da ažurirate vremena", tooFar: "Do sljedećeg namaza ima više od dvanaest sati, pa odbrojavanje može početi kasnije",
                    failed: "Odbrojavanje se sada nije moglo pokrenuti"),
        "so": Words(now: "Waqtigii {p} waa la gaadhay", control: "Tirinta salaadda", controlDesc: "Tirinta ilaa salaadda xigta ee Shaashadda Quful",
                    on: "Tirinta ilaa {p} hadda waxay ku jirtaa Shaashadda Quful, {t}", off: "Live Activities waa ka dansan yihiin barnaamijkan Dejinta",
                    noData: "Fur barnaamijka si aad u cusboonaysiiso waqtiyada", tooFar: "Salaadda xigta waxaa ka hadhay in ka badan laba iyo toban saacadood, sidaa darteed tirintu way bilaabmi kartaa goor dambe",
                    failed: "Tirinta hadda ma bilaaban karto"),
        "am": Words(now: "የ{p} ሰዓት ደርሷል", control: "የሶላት ቆጠራ", controlDesc: "በቁልፍ ማያ ገጹ ላይ እስከሚቀጥለው ሶላት ያለው ቆጠራ",
                    on: "እስከ {p} ያለው ቆጠራ አሁን በቁልፍ ማያ ገጹ ላይ ነው፣ {t}", off: "በቅንብሮች ውስጥ ለዚህ መተግበሪያ የቀጥታ እንቅስቃሴዎች ጠፍተዋል",
                    noData: "ሰዓታቱን ለማዘመን መተግበሪያውን ይክፈቱ", tooFar: "የሚቀጥለው ሶላት ከአሥራ ሁለት ሰዓት በላይ ይቀረዋል፣ ስለዚህ ቆጠራው በኋላ ሊጀምር ይችላል",
                    failed: "ቆጠራው አሁን ሊጀምር አልቻለም"),
        "yo": Words(now: "Asiko {p} ti to", control: "Kika iṣẹju si irun", controlDesc: "Kika iṣẹju to ku si irun to kan lori Iboju Titiipa",
                    on: "Kika iṣẹju si {p} wa lori Iboju Titiipa bayii, {t}", off: "Live Activities ti wa ni pipa fun ohun elo yii ninu Eto",
                    noData: "Ẹ ṣi ohun elo naa lati ṣe imudojuiwọn awọn akoko", tooFar: "Irun to kan ku ju wakati mejila lọ, nitorina kika le bẹrẹ nigbamii",
                    failed: "A ko le bẹrẹ kika naa nisinsinyi"),
        "tl": Words(now: "Oras na ng {p}", control: "Countdown sa ṣalāh", controlDesc: "Ang countdown hanggang sa susunod na ṣalāh sa Lock Screen",
                    on: "Nasa Lock Screen na ang countdown hanggang {p}, {t}", off: "Naka-off ang Live Activities para sa app na ito sa Settings",
                    noData: "Buksan ang app para i-update ang mga oras", tooFar: "Mahigit labindalawang oras pa bago ang susunod na ṣalāh, kaya maaaring magsimula ang countdown mamaya",
                    failed: "Hindi masimulan ang countdown ngayon"),
        "ta": Words(now: "{p} நேரம் வந்துவிட்டது", control: "தொழுகை கவுண்ட்டவுன்", controlDesc: "பூட்டுத் திரையில் அடுத்த தொழுகை வரையிலான கவுண்ட்டவுன்",
                    on: "{p} வரையிலான கவுண்ட்டவுன் இப்போது பூட்டுத் திரையில் உள்ளது, {t}", off: "அமைப்புகளில் இந்தச் செயலிக்கு நேரலைச் செயல்பாடுகள் முடக்கப்பட்டுள்ளன",
                    noData: "நேரங்களைப் புதுப்பிக்கச் செயலியைத் திறங்கள்", tooFar: "அடுத்த தொழுகைக்கு இன்னும் பன்னிரண்டு மணி நேரத்திற்கு மேல் உள்ளது, எனவே கவுண்ட்டவுன் பின்னர் தொடங்கலாம்",
                    failed: "இப்போது கவுண்ட்டவுனைத் தொடங்க முடியவில்லை"),
        "ml": Words(now: "{p} സമയമായി", control: "നമസ്കാര കൗണ്ട്ഡൗൺ", controlDesc: "ലോക്ക് സ്ക്രീനിൽ അടുത്ത നമസ്കാരം വരെയുള്ള കൗണ്ട്ഡൗൺ",
                    on: "{p} വരെയുള്ള കൗണ്ട്ഡൗൺ ഇപ്പോൾ ലോക്ക് സ്ക്രീനിലുണ്ട്, {t}", off: "ക്രമീകരണങ്ങളിൽ ഈ ആപ്പിന് തത്സമയ പ്രവർത്തനങ്ങൾ ഓഫാണ്",
                    noData: "സമയങ്ങൾ പുതുക്കാൻ ആപ്പ് തുറക്കുക", tooFar: "അടുത്ത നമസ്കാരത്തിന് ഇനിയും പന്ത്രണ്ട് മണിക്കൂറിലധികമുണ്ട്, അതിനാൽ കൗണ്ട്ഡൗൺ പിന്നീട് തുടങ്ങാം",
                    failed: "ഇപ്പോൾ കൗണ്ട്ഡൗൺ ആരംഭിക്കാനായില്ല"),
        "ku": Words(now: "کاتی {p} هات", control: "ژمارەی پێچەوانەی نوێژ", controlDesc: "ژمارەی پێچەوانە تا نوێژی داهاتوو لەسەر شاشەی قوفڵ",
                    on: "ژمارەی پێچەوانە تا {p} ئێستا لەسەر شاشەی قوفڵە، {t}", off: "چالاکییە زیندووەکان بۆ ئەم ئەپە لە ڕێکخستنەکاندا کوژاونەتەوە",
                    noData: "بۆ نوێکردنەوەی کاتەکان ئەپەکە بکەنەوە", tooFar: "نوێژی داهاتوو زیاتر لە دوازدە کاتژمێری ماوە، بۆیە ژمارەکە دەتوانێت دواتر دەست پێ بکات",
                    failed: "ئێستا ژمارەی پێچەوانە دەست پێ نەکرا"),
        "th": Words(now: "ถึงเวลา{p}แล้ว", control: "นับถอยหลังละหมาด", controlDesc: "การนับถอยหลังสู่ละหมาดเวลาถัดไปบนหน้าจอล็อก",
                    on: "การนับถอยหลังสู่{p}อยู่บนหน้าจอล็อกแล้ว {t}", off: "กิจกรรมสดของแอปนี้ปิดอยู่ในการตั้งค่า",
                    noData: "เปิดแอปเพื่ออัปเดตเวลาละหมาด", tooFar: "ละหมาดเวลาถัดไปยังอีกมากกว่าสิบสองชั่วโมง จึงเริ่มนับถอยหลังภายหลังได้",
                    failed: "เริ่มการนับถอยหลังไม่ได้ในตอนนี้"),
        "vi": Words(now: "Đã đến giờ {p}", control: "Đếm ngược Salah", controlDesc: "Đếm ngược đến lễ nguyện Salah tiếp theo trên Màn hình khóa",
                    on: "Đếm ngược đến {p} hiện đang ở trên Màn hình khóa, {t}", off: "Hoạt động trực tiếp đang tắt cho ứng dụng này trong Cài đặt",
                    noData: "Mở ứng dụng để cập nhật giờ lễ nguyện", tooFar: "Lễ nguyện Salah tiếp theo còn hơn mười hai giờ nữa, nên việc đếm ngược có thể bắt đầu sau",
                    failed: "Hiện không thể bắt đầu đếm ngược"),
        "ja": Words(now: "{p}の時間になりました", control: "礼拝カウントダウン", controlDesc: "ロック画面に次の礼拝までのカウントダウンを表示",
                    on: "{p}までのカウントダウンをロック画面に表示しています、{t}", off: "このアプリのライブアクティビティは設定でオフになっています",
                    noData: "時刻を更新するにはアプリを開いてください", tooFar: "次の礼拝まで十二時間以上あるため、カウントダウンは後で開始できます",
                    failed: "いまはカウントダウンを開始できませんでした"),
        "pt": Words(now: "Chegou a hora de {p}", control: "Contagem regressiva da oração", controlDesc: "A contagem regressiva até a próxima oração na Tela Bloqueada",
                    on: "A contagem regressiva até {p} está na Tela Bloqueada, {t}", off: "As Atividades ao Vivo estão desativadas para este app nos Ajustes",
                    noData: "Abra o app para atualizar os horários", tooFar: "A próxima oração é daqui a mais de doze horas, então a contagem pode começar mais tarde",
                    failed: "Não foi possível iniciar a contagem regressiva agora"),
        "it": Words(now: "È l’ora di {p}", control: "Conto alla rovescia della preghiera", controlDesc: "Il conto alla rovescia alla prossima preghiera nella schermata di blocco",
                    on: "Il conto alla rovescia a {p} è nella schermata di blocco, {t}", off: "Le Attività in tempo reale sono disattivate per questa app nelle Impostazioni",
                    noData: "Apri l’app per aggiornare gli orari", tooFar: "La prossima preghiera è tra più di dodici ore, quindi il conto alla rovescia può iniziare più tardi",
                    failed: "Non è stato possibile avviare il conto alla rovescia ora"),
        "az": Words(now: "{p} vaxtı girdi", control: "Namaz geri sayımı", controlDesc: "Kilid ekranında növbəti namaza qədər geri sayım",
                    on: "{p} namazına qədər geri sayım indi Kilid ekranındadır, {t}", off: "Bu tətbiq üçün Canlı Fəaliyyətlər Ayarlarda söndürülüb",
                    noData: "Vaxtları yeniləmək üçün tətbiqi açın", tooFar: "Növbəti namaza on iki saatdan çox qalıb, ona görə geri sayım sonra başlaya bilər",
                    failed: "Geri sayımı indi başlatmaq mümkün olmadı"),
        // generated by scripts/i18n/native-swift.ts: end
    ]

    /// The app's language from its data, else the phone's first that the app has (an app never opened has no data),
    /// by the app's codes (zh-Hans-CN → zh, ckb → ku, fil → tl), as MWFallback.code in the widgets.
    static func of(_ lang: String?) -> Words {
        if let l = lang, let w = table[l] { return w }
        for pref in Locale.preferredLanguages {
            if let w = table[code(pref)] { return w }
        }
        return table["ar"]!
    }

    static func code(_ preferred: String) -> String {
        let first = preferred.lowercased().split(whereSeparator: { $0 == "-" || $0 == "_" }).first.map(String.init) ?? ""
        switch first {
        case "ckb", "ku": return "ku"
        case "fil", "tl": return "tl"
        case "in": return "id"
        default: return first
        }
    }
}

@available(iOS 16.2, *)
enum PrayerCountdownRunner {
    enum Outcome: String { case ok, disabled, noData, tooFar, failed }

    static func current() -> [Activity<PrayerCountdownAttributes>] { Activity<PrayerCountdownAttributes>.activities }

    /// The app sets this (MuslimBackground.swift): ask for a background refresh at the prayer's time, to end the card.
    static var afterStart: ((Date) -> Void)?

    /// Start the countdown to the next prayer, ending any earlier one first. Returns what happened and the prayer.
    static func start(now: Date = Date()) async -> (Outcome, PrayerPlan.Next?) {
        guard ActivityAuthorizationInfo().areActivitiesEnabled else { return (.disabled, nil) }
        let file = PrayerPlan.load()
        let next: PrayerPlan.Next
        switch PrayerPlan.countdown(file, now: now.timeIntervalSince1970 * 1000) {
        case .noData: return (.noData, nil)
        case .tooFar(let n): return (.tooFar, n)
        case .start(let n): next = n
        }
        guard let f = file else { return (.noData, nil) }
        let attrs = PrayerCountdownAttributes(title: f.labels.nextPrayer, place: f.place?.name ?? "",
                                              nowFormat: CountdownText.of(f.lang).now, digits: f.digits, lang: f.lang, rtl: f.rtl)
        let at = Date(timeIntervalSince1970: next.at / 1000)
        let state = PrayerCountdownAttributes.ContentState(key: next.key, name: next.name, at: at, text: next.text, start: now,
                                                           line: PrayerPlan.line(f, now: now.timeIntervalSince1970 * 1000))
        // At the prayer's time the card becomes stale: «At the specified date, the activityState changes to stale and
        // isStale changes to true», and the view says «حان وقت …».
        let content = ActivityContent(state: state, staleDate: at)
        let started: Activity<PrayerCountdownAttributes>
        do {
            started = try Activity.request(attributes: attrs, content: content, pushType: nil)
        } catch {
            return (.failed, next)     // a start that did not happen ends nothing (PrayerPlan.endAfterStart)
        }
        // On the Lock Screen now: the earlier countdown, this one's or Ramadan's, leaves.
        await LockCountdowns.end(PrayerPlan.endAfterStart(started.id, running: LockCountdowns.running()))
        afterStart?(at)
        return (.ok, next)
    }

    /// End every countdown whose prayer has come (the app's next run after the time).
    static func endPast(now: Date = Date()) async {
        for a in current() where a.content.state.at <= now {
            await a.end(a.content, dismissalPolicy: .immediate)
        }
    }

    /// «أخفِ العدّ»: this countdown alone; Ramadan's, if it is the one shown, stays.
    static func end() async {
        await LockCountdowns.end(PrayerPlan.endOnStop(.prayer, running: LockCountdowns.running()))
    }

    /// Siri's reply, in the app's language: no ayah or hadith, only the prayer's name and time from the app's data.
    static func reply(_ o: Outcome, _ n: PrayerPlan.Next?, lang: String?) -> String {
        let w = CountdownText.of(lang)
        switch o {
        case .ok: return w.on.replacingOccurrences(of: "{p}", with: n?.name ?? "").replacingOccurrences(of: "{t}", with: n?.text ?? "")
        case .disabled: return w.off
        case .noData: return w.noData
        case .tooFar: return w.tooFar
        case .failed: return w.failed
        }
    }
}

/// The two countdowns of the app on the Lock Screen, one at a time (PrayerPlan.LockCountdown has the rule): the prayer's
/// and Ramadan's (FastingCountdown.swift) are separate activities, each started and stopped by its own code, and both
/// end the other through here alone.
@available(iOS 16.2, *)
enum LockCountdowns {
    static func running() -> [PrayerPlan.Running] {
        Activity<PrayerCountdownAttributes>.activities.map { PrayerPlan.Running(id: $0.id, kind: .prayer) }
            + Activity<FastingCountdownAttributes>.activities.map { PrayerPlan.Running(id: $0.id, kind: .fasting) }
    }

    /// Ramadan's countdown is on the Lock Screen now (the times page says the prayer's would take its place).
    static var fastingShown: Bool { Activity<FastingCountdownAttributes>.activities.contains { $0.activityState == .active } }

    static func end(_ ids: [String]) async {
        guard !ids.isEmpty else { return }
        for a in Activity<PrayerCountdownAttributes>.activities where ids.contains(a.id) { await a.end(nil, dismissalPolicy: .immediate) }
        for a in Activity<FastingCountdownAttributes>.activities where ids.contains(a.id) { await a.end(nil, dismissalPolicy: .immediate) }
    }
}

/// «اعرض عدّاد الصلاة القادمة»: from Siri, the Shortcuts app, and the «عدّاد الصلاة» control. Runs in the app's process
/// without opening the app (LiveActivityIntent, iOS 17).
@available(iOS 17.0, *)
struct StartPrayerCountdownIntent: LiveActivityIntent {
    static let title: LocalizedStringResource = LocalizedStringResource("countdown.start.title", table: "Countdown")
    static let description = IntentDescription(LocalizedStringResource("countdown.start.description", table: "Countdown"))
    static let openAppWhenRun: Bool = false
    static let isDiscoverable: Bool = true
    /// A prayer's time is no secret: from the Lock Screen too, Apple's default written out.
    static let authenticationPolicy: IntentAuthenticationPolicy = .alwaysAllowed

    init() {}

    func perform() async throws -> some IntentResult & ProvidesDialog {
        let (o, n) = await PrayerCountdownRunner.start()
        let text = PrayerCountdownRunner.reply(o, n, lang: PrayerPlan.load()?.lang)
        return .result(dialog: IntentDialog(stringLiteral: text))
    }
}
