// The texts of the bells (reply 0032 part E), in the ten interface languages; the prayer names as the interface writes
// them. No sacred text: a call to prayer is not recited or quoted, only its time announced. One copy for both senders:
// the Worker's Web Push (worker/src/push/strings.ts re-exports it, as the Worker already takes the prayer engine from
// web/src/daily/prayer.ts) and the app's local notifications (web/src/native/bells.ts, reply 0033 §ب3).
// `before`: the alert before a prayer (add-on 0072-add68 §3), «{p}» the prayer's name and «{n}» the minutes in the
// language's digits: it says which prayer and when, nothing more.
import { numberLocale } from '../i18n/digits'

export const PUSH_TEXT: Record<string, { title: string; prayer: Record<string, string>; now: string; sunrise: string; ward: string; before: string }> = {
  ar: { title: 'مسلم', prayer: { fajr: 'الفجر', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' }, now: 'حان وقت صلاة {p}', sunrise: 'وقت الشروق', ward: 'وِردك اليوم: نكمل من حيث وقفت', before: 'صلاة {p} بعد {min}' },
  en: { title: 'Muslim', prayer: { fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' }, now: 'It is time for {p} prayer', sunrise: 'Sunrise', ward: 'Your daily portion: continue where you stopped', before: '{p} prayer in {n} minutes' },
  ur: { title: 'مسلم', prayer: { fajr: 'فجر', dhuhr: 'ظہر', asr: 'عصر', maghrib: 'مغرب', isha: 'عشاء' }, now: '{p} کی نماز کا وقت ہو گیا', sunrise: 'طلوعِ آفتاب', ward: 'آج کا ورد: جہاں رکے تھے وہیں سے جاری رکھیں', before: '{p} کی نماز میں {n} منٹ باقی ہیں' },
  id: { title: 'Muslim', prayer: { fajr: 'Subuh', dhuhr: 'Zuhur', asr: 'Asar', maghrib: 'Magrib', isha: 'Isya' }, now: 'Waktu salat {p} telah tiba', sunrise: 'Matahari terbit', ward: 'Wirid harian Anda: lanjutkan dari bagian terakhir', before: 'Salat {p} {n} menit lagi' },
  ms: { title: 'Muslim', prayer: { fajr: 'Subuh', dhuhr: 'Zohor', asr: 'Asar', maghrib: 'Maghrib', isha: 'Isyak' }, now: 'Telah masuk waktu solat {p}', sunrise: 'Matahari terbit', ward: 'Wirid harian anda: sambung dari tempat terakhir', before: 'Solat {p} dalam {n} minit lagi' },
  tr: { title: 'Muslim', prayer: { fajr: 'Sabah', dhuhr: 'Öğle', asr: 'İkindi', maghrib: 'Akşam', isha: 'Yatsı' }, now: '{p} namazı vakti girdi', sunrise: 'Güneş doğuşu', ward: 'Günlük virdiniz: kaldığınız yerden devam edin', before: '{p} namazına {n} dakika var' },
  fr: { title: 'Muslim', prayer: { fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' }, now: "C'est l'heure de la prière de {p}", sunrise: 'Lever du soleil', ward: 'Votre lecture du jour : reprenez là où vous vous êtes arrêté', before: 'Prière de {p} dans {n} minutes' },
  es: { title: 'Muslim', prayer: { fajr: 'Fajr', dhuhr: 'Duhr', asr: 'Asr', maghrib: 'Magrib', isha: 'Isha' }, now: 'Es la hora de la oración de {p}', sunrise: 'Salida del sol', ward: 'Tu lectura del día: sigue donde lo dejaste', before: 'Oración de {p} en {n} minutos' },
  bn: { title: 'মুসলিম', prayer: { fajr: 'ফজর', dhuhr: 'যোহর', asr: 'আসর', maghrib: 'মাগরিব', isha: 'ইশা' }, now: '{p}-এর নামাজের সময় হয়েছে', sunrise: 'সূর্যোদয়', ward: 'আজকের অংশ: যেখানে থেমেছিলেন সেখান থেকে', before: '{p}-এর নামাজের আর {n} মিনিট বাকি' },
  hi: { title: 'मुस्लिम', prayer: { fajr: 'फ़ज्र', dhuhr: 'ज़ुहर', asr: 'अस्र', maghrib: 'मग़रिब', isha: 'इशा' }, now: '{p} की नमाज़ का समय हो गया', sunrise: 'सूर्योदय', ward: 'आज का विर्द: जहाँ रुके थे वहीं से', before: '{p} की नमाज़ में {n} मिनट बाकी हैं' },
  // wave 1 (shared/langs.ts): machine translations like the eight. Here and not in the packs: the Worker's Web Push
  // reads this file, and it loads no pack.
  fa: { title: 'مسلم', prayer: { fajr: 'فجر', dhuhr: 'ظهر', asr: 'عصر', maghrib: 'مغرب', isha: 'عشاء' }, now: 'وقت نماز {p} فرا رسید', sunrise: 'طلوع آفتاب', ward: 'وِرد امروز شما: از همان جا که ماندید ادامه دهید', before: 'نماز {p} تا {n} دقیقهٔ دیگر' },
  ru: { title: 'Муслим', prayer: { fajr: 'Фаджр', dhuhr: 'Зухр', asr: 'Аср', maghrib: 'Магриб', isha: 'Иша' }, now: 'Наступило время молитвы {p}', sunrise: 'Восход солнца', ward: 'Ваш вирд на сегодня: продолжите с того места, где остановились', before: 'Молитва {p} через {n} мин.' },
  zh: { title: '穆斯林', prayer: { fajr: '晨礼', dhuhr: '晌礼', asr: '晡礼', maghrib: '昏礼', isha: '宵礼' }, now: '{p}的时间到了', sunrise: '日出', ward: '今日诵读：从上次停下的地方继续', before: '距{p}还有{n}分钟' },
  sw: { title: 'Muslim', prayer: { fajr: 'Alfajiri', dhuhr: 'Adhuhuri', asr: 'Alasiri', maghrib: 'Magharibi', isha: 'Isha' }, now: 'Wakati wa Swala ya {p} umefika', sunrise: 'Macheo', ward: 'Sehemu yako ya leo: endelea ulipoishia', before: 'Swala ya {p} baada ya dakika {n}' },
  ha: { title: 'Muslim', prayer: { fajr: 'Asuba', dhuhr: 'Azahar', asr: "La'asar", maghrib: 'Magariba', isha: 'Isha' }, now: 'Lokacin sallar {p} ya yi', sunrise: 'Fitowar rana', ward: 'Wirdinka na yau: ci gaba daga inda ka tsaya', before: 'Sallar {p} saura minti {n}' },
  de: { title: 'Muslim', prayer: { fajr: 'Fadschr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Ischa' }, now: 'Es ist Zeit für das {p}-Gebet', sunrise: 'Sonnenaufgang', ward: 'Ihr Abschnitt für heute: machen Sie dort weiter, wo Sie aufgehört haben', before: '{p}-Gebet in {n} Minuten' },
  ps: { title: 'مسلم', prayer: { fajr: 'سهار', dhuhr: 'ماسپښین', asr: 'مازدیګر', maghrib: 'ماښام', isha: 'ماسخوتن' }, now: 'د {p} د لمانځه وخت راورسېد', sunrise: 'لمر ختل', ward: 'ستاسو د نن ورځې ورد: له هماغه ځایه یې پیل کړئ چې پاتې شوي وئ', before: 'د {p} لمونځ {n} دقیقې وروسته' },
  uz: { title: 'Муслим', prayer: { fajr: 'Бомдод', dhuhr: 'Пешин', asr: 'Аср', maghrib: 'Шом', isha: 'Хуфтон' }, now: '{p} намози вақти кирди', sunrise: 'Қуёш чиқиши', ward: 'Бугунги вирдингиз: тўхтаган жойингиздан давом этинг', before: '{p} намозига {n} дақиқа қолди' },
  bs: { title: 'Muslim', prayer: { fajr: 'Sabah', dhuhr: 'Podne', asr: 'Ikindija', maghrib: 'Akšam', isha: 'Jacija' }, now: 'Nastupilo je vrijeme namaza: {p}', sunrise: 'Izlazak sunca', ward: 'Vaš vird za danas: nastavite gdje ste stali', before: 'Namaz {p} za {n} min.' },
  so: { title: 'Muslim', prayer: { fajr: 'Subax', dhuhr: 'Duhur', asr: 'Casar', maghrib: 'Maqrib', isha: 'Cishe' }, now: 'Waxaa la gaaray waqtiga salaadda {p}', sunrise: 'Qorrax soo bax', ward: 'Wirdigaaga maanta: ka sii wad meeshii aad joogsatay', before: 'Salaadda {p} waxaa ka harsan {n} daqiiqo' },
  // wave 2 (shared/langs.ts): the same, the prayers named as each language's Muslims write them
  am: { title: 'ሙስሊም', prayer: { fajr: 'ፈጅር', dhuhr: 'ዙህር', asr: 'ዐስር', maghrib: 'መግሪብ', isha: 'ዒሻእ' }, now: 'የ{p} ሶላት ወቅት ደርሷል', sunrise: 'የፀሐይ መውጫ', ward: 'የዛሬው ዊርድዎ፦ ካቆሙበት ይቀጥሉ', before: 'የ{p} ሶላት በ{n} ደቂቃ ውስጥ' },
  yo: { title: 'Muslim', prayer: { fajr: 'Subhi', dhuhr: 'Zuhri', asr: 'Asri', maghrib: 'Magrib', isha: 'Ishai' }, now: 'Akoko irun {p} ti to', sunrise: 'Ila-orun', ward: 'Wiridi rẹ ti oni: tẹsiwaju lati ibi ti o duro si', before: 'Irun {p} ku iṣẹju {n}' },
  tl: { title: 'Muslim', prayer: { fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' }, now: 'Oras na ng ṣalāh sa {p}', sunrise: 'Pagsikat ng araw', ward: 'Ang wird mo ngayong araw: ituloy kung saan ka huminto', before: 'Ṣalāh sa {p} sa loob ng {n} minuto' },
  ta: { title: 'முஸ்லிம்', prayer: { fajr: 'ஃபஜ்ர்', dhuhr: 'ளுஹர்', asr: 'அஸர்', maghrib: 'மஃரிப்', isha: 'இஷா' }, now: '{p} தொழுகையின் நேரம் வந்துவிட்டது', sunrise: 'சூரிய உதயம்', ward: 'இன்றைய உங்கள் வழக்கமான ஓதல்: விட்ட இடத்திலிருந்து தொடருங்கள்', before: '{p} தொழுகைக்கு இன்னும் {n} நிமிடங்கள்' },
  ml: { title: 'മുസ്‌ലിം', prayer: { fajr: 'സുബ്ഹ്', dhuhr: 'ളുഹ്ർ', asr: 'അസ്ർ', maghrib: 'മഗ്‌രിബ്', isha: 'ഇശാ' }, now: '{p} നമസ്കാരത്തിന്റെ സമയമായി', sunrise: 'സൂര്യോദയം', ward: 'ഇന്നത്തെ നിങ്ങളുടെ പതിവ് പാരായണം: നിർത്തിയിടത്തുനിന്ന് തുടരുക', before: '{p} നമസ്കാരത്തിന് ഇനി {n} മിനിറ്റ്' },
  ku: { title: 'مسلم', prayer: { fajr: 'بەیانی', dhuhr: 'نیوەڕۆ', asr: 'عەسر', maghrib: 'ئێوارە', isha: 'خەوتنان' }, now: 'کاتی نوێژی {p} هات', sunrise: 'خۆرهەڵاتن', ward: 'ویردی ئەمڕۆتان: لەو شوێنەوە بەردەوام بن کە لێی وەستان', before: 'نوێژی {p} دوای {n} خولەک' },
  th: { title: 'มุสลิม', prayer: { fajr: 'ศุบฮิ', dhuhr: 'ซุฮ์ริ', asr: 'อัศริ', maghrib: 'มัฆริบ', isha: 'อิชาอ์' }, now: 'ถึงเวลาละหมาด{p}แล้ว', sunrise: 'ดวงอาทิตย์ขึ้น', ward: 'วิรด์ประจำวันของคุณ: อ่านต่อจากที่ค้างไว้', before: 'ละหมาด{p}ในอีก {n} นาที' },
  vi: { title: 'Muslim', prayer: { fajr: 'Fajr', dhuhr: 'Zuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' }, now: 'Đã đến giờ lễ nguyện Salah {p}', sunrise: 'Mặt trời mọc', ward: 'Phần đọc hôm nay của bạn: tiếp tục từ chỗ bạn đã dừng', before: 'Lễ nguyện Salah {p} sau {n} phút nữa' },
  ja: { title: 'ムスリム', prayer: { fajr: 'ファジュル', dhuhr: 'ズフル', asr: 'アスル', maghrib: 'マグリブ', isha: 'イシャー' }, now: '{p}の礼拝の時間になりました', sunrise: '日の出', ward: '今日の日課の読誦：前回の続きから', before: '{p}の礼拝まであと{n}分' },
  pt: { title: 'Muslim', prayer: { fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' }, now: 'Chegou a hora da oração de {p}', sunrise: 'Nascer do sol', ward: 'A sua leitura de hoje: continue de onde parou', before: 'Oração de {p} em {n} minutos' },
  it: { title: 'Muslim', prayer: { fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' }, now: 'È l’ora della preghiera di {p}', sunrise: 'Sorgere del sole', ward: 'La tua lettura di oggi: riprendi da dove ti eri fermato', before: 'Preghiera di {p} tra {n} minuti' },
  az: { title: 'Muslim', prayer: { fajr: 'Sübh', dhuhr: 'Zöhr', asr: 'Əsr', maghrib: 'Məğrib', isha: 'İşa' }, now: '{p} namazının vaxtı girdi', sunrise: 'Günəşin doğuşu', ward: 'Bugünkü virdiniz: dayandığınız yerdən davam edin', before: '{p} namazına {n} dəqiqə qalıb' },
}

export function pushMessage(lang: string, kind: string): { title: string; body: string; tag: string; url: string } {
  const s = PUSH_TEXT[lang] ?? PUSH_TEXT.ar
  // The portion's reminder opens the portion's own page (reply 0037 §3.7), web/src/quran/route.ts ReaderPage 'ward'.
  if (kind === 'ward') return { title: s.title, body: s.ward, tag: 'ward', url: '/quran/ward' }
  if (kind === 'sunrise') return { title: s.title, body: s.sunrise, tag: 'sunrise', url: '/today/times' }
  return { title: s.title, body: s.now.replace('{p}', s.prayer[kind] ?? kind), tag: kind, url: '/today/times' }
}

/** The language's digits, as the interface writes numbers (src/i18n/digits.ts, which has no imports, so the Worker's
 *  copy of this file needs no interface code; worker/test/pre-prayer-0072.test.ts compares them). */
export const digitsLocale = (lang: string) => numberLocale(lang)

/** «دقيقة» / «دقيقتين» / «٥ دقائق» / «١٥ دقيقة»: the Arabic noun agrees with the number (decision 105; web/src/v2/daily/format.ts arMinutes is
 *  the same with «بـ»; kept here because this file takes no imports for the Worker). `n` is the number in the digits already. */
const arabicMinutes = (min: number, n: string) => (min === 1 ? 'دقيقة' : min === 2 ? 'دقيقتين' : `${n} ${min >= 3 && min <= 10 ? 'دقائق' : 'دقيقة'}`)

/** The alert `min` minutes before a prayer (add-on 0072-add68 §3): its name and the minutes, opening the times page. */
export function preMessage(lang: string, prayer: string, min: number): { title: string; body: string; url: string } {
  const key = PUSH_TEXT[lang] ? lang : 'ar'
  const s = PUSH_TEXT[key]
  const n = new Intl.NumberFormat(digitsLocale(key)).format(min)
  return { title: s.title, body: s.before.replace('{p}', s.prayer[prayer] ?? prayer).replace('{min}', arabicMinutes(min, n)).replace('{n}', n), url: '/today/times' }
}
