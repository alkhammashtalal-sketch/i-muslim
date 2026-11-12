// The words of the gentle calendar reminders (add-on 0072-add160 §ب10, occasions.ts): the switch in «التنبيهات», what it
// says of its time, and each season's one calm line («غدًا يوم عرفة بحسب التقويم»), naming it and nothing more: no
// exclamation, no urging, no blame (CLAUDE.md §11). Arabic and English reviewed; every other language machine
// translation like the rest of the interface (the later ones in their packs, web/src/i18n/packs/<code>.json). The
// seasons' names are the calendar's own (TODAY.events), and no sacred text is here: each season's hadith is read by its
// id from HadeethEnc on its page.
import { withPacks } from '../i18n/pack-core'
import type { BaseLang } from '../../../shared/langs'
import type { OccasionId } from './occasions'

export type OccasionText = {
  /** The switch. */
  title: string
  /** Under it: when ({t} the hour, as the interface writes times). */
  hint: string
  /** Under the seasons: the fasting days that have their own reminders (reminders.ts). */
  others: string
  /** The notification's line, the evening before. */
  line: Record<OccasionId, string>
}

const OCCASION_TEXT_BASE: Record<BaseLang, OccasionText> = {
  ar: {
    title: 'تذكير بمواسم التقويم',
    hint: 'مساء اليوم الذي قبل كل موسم، الساعة {t}، بتاريخ التقويم في التطبيق',
    others: 'وللأيام البيض والاثنين والخميس تذكيرهما أعلاه',
    line: {
      ramadan: 'غدًا أول رمضان بحسب التقويم',
      lastTen: 'الليلة أول ليالي العشر الأواخر من رمضان بحسب التقويم',
      shawwal: 'من غد يبدأ وقت صيام الست من شوال بحسب التقويم',
      dhulHijjah: 'غدًا أول عشر ذي الحجة بحسب التقويم',
      arafah: 'غدًا يوم عرفة بحسب التقويم',
      tasua: 'غدًا تاسوعاء، التاسع من المحرم، بحسب التقويم',
      ashura: 'غدًا عاشوراء، العاشر من المحرم، بحسب التقويم',
    },
  },
  en: {
    title: 'Reminders of the calendar’s seasons',
    hint: 'The evening before each season, at {t}, by the app’s calendar date',
    others: 'The white days and Monday and Thursday have their own reminders above',
    line: {
      ramadan: 'Tomorrow is the first day of Ramadan, by the calendar',
      lastTen: 'Tonight is the first of the last ten nights of Ramadan, by the calendar',
      shawwal: 'From tomorrow, the time of the six days of Shawwal begins, by the calendar',
      dhulHijjah: 'Tomorrow is the first of the ten days of Dhul-Hijjah, by the calendar',
      arafah: 'Tomorrow is the day of Arafah, by the calendar',
      tasua: 'Tomorrow is Tasu‘a, the ninth of Muharram, by the calendar',
      ashura: 'Tomorrow is ‘Ashura, the tenth of Muharram, by the calendar',
    },
  },
  ur: {
    title: 'تقویم کے موسموں کی یاد دہانی',
    hint: 'ہر موسم سے پہلے والی شام، {t}، ایپ کے کیلنڈر کی تاریخ کے مطابق',
    others: 'ایامِ بیض اور پیر و جمعرات کی یاد دہانیاں اوپر الگ ہیں',
    line: {
      ramadan: 'کل کیلنڈر کے مطابق رمضان کا پہلا دن ہے',
      lastTen: 'آج رات کیلنڈر کے مطابق رمضان کی آخری دس راتوں کی پہلی رات ہے',
      shawwal: 'کل سے کیلنڈر کے مطابق شوال کے چھ روزوں کا وقت شروع ہوتا ہے',
      dhulHijjah: 'کل کیلنڈر کے مطابق ذو الحجہ کے دس دنوں کا پہلا دن ہے',
      arafah: 'کل کیلنڈر کے مطابق یومِ عرفہ ہے',
      tasua: 'کل کیلنڈر کے مطابق تاسوعا، محرم کی نویں تاریخ ہے',
      ashura: 'کل کیلنڈر کے مطابق عاشورا، محرم کی دسویں تاریخ ہے',
    },
  },
  id: {
    title: 'Pengingat musim-musim kalender',
    hint: 'Malam sebelum setiap musim, pukul {t}, menurut tanggal kalender aplikasi',
    others: 'Hari-hari putih serta Senin dan Kamis punya pengingatnya sendiri di atas',
    line: {
      ramadan: 'Besok hari pertama Ramadan, menurut kalender',
      lastTen: 'Malam ini malam pertama dari sepuluh malam terakhir Ramadan, menurut kalender',
      shawwal: 'Mulai besok waktu puasa enam hari Syawal, menurut kalender',
      dhulHijjah: 'Besok hari pertama dari sepuluh hari Zulhijah, menurut kalender',
      arafah: 'Besok hari Arafah, menurut kalender',
      tasua: 'Besok hari Tasu’a, tanggal sembilan Muharam, menurut kalender',
      ashura: 'Besok hari Asyura, tanggal sepuluh Muharam, menurut kalender',
    },
  },
  ms: {
    title: 'Peringatan musim-musim kalendar',
    hint: 'Petang sebelum setiap musim, pukul {t}, mengikut tarikh kalendar aplikasi',
    others: 'Hari-hari putih serta Isnin dan Khamis ada peringatan tersendiri di atas',
    line: {
      ramadan: 'Esok hari pertama Ramadan, mengikut kalendar',
      lastTen: 'Malam ini malam pertama sepuluh malam terakhir Ramadan, mengikut kalendar',
      shawwal: 'Mulai esok waktu puasa enam hari Syawal, mengikut kalendar',
      dhulHijjah: 'Esok hari pertama sepuluh hari Zulhijjah, mengikut kalendar',
      arafah: 'Esok hari Arafah, mengikut kalendar',
      tasua: 'Esok hari Tasu’a, sembilan Muharam, mengikut kalendar',
      ashura: 'Esok hari Asyura, sepuluh Muharam, mengikut kalendar',
    },
  },
  tr: {
    title: 'Takvimdeki faziletli günlerin hatırlatıcısı',
    hint: 'Her birinden önceki akşam saat {t}, uygulamanın takvim tarihine göre',
    others: 'Beyaz günlerin ve Pazartesi ile Perşembe’nin kendi hatırlatıcıları yukarıdadır',
    line: {
      ramadan: 'Takvime göre yarın Ramazan’ın ilk günü',
      lastTen: 'Takvime göre bu gece Ramazan’ın son on gecesinin ilki',
      shawwal: 'Takvime göre yarından itibaren Şevval’in altı gün orucunun vakti başlıyor',
      dhulHijjah: 'Takvime göre yarın Zilhicce’nin on gününün ilki',
      arafah: 'Takvime göre yarın Arefe günü',
      tasua: 'Takvime göre yarın Tasua, Muharrem’in dokuzu',
      ashura: 'Takvime göre yarın Aşure, Muharrem’in onu',
    },
  },
  fr: {
    title: 'Rappels des saisons du calendrier',
    hint: 'La veille au soir de chacune, à {t}, selon la date du calendrier de l’application',
    others: 'Les jours blancs ainsi que le lundi et le jeudi ont leurs propres rappels ci-dessus',
    line: {
      ramadan: 'Demain est le premier jour du Ramadan, selon le calendrier',
      lastTen: 'Cette nuit est la première des dix dernières nuits du Ramadan, selon le calendrier',
      shawwal: 'À partir de demain commence le temps des six jours de Chawwal, selon le calendrier',
      dhulHijjah: 'Demain est le premier des dix jours de Dhou al-Hijja, selon le calendrier',
      arafah: 'Demain est le jour de ‘Arafa, selon le calendrier',
      tasua: 'Demain est Tasu‘a, le neuf de Muharram, selon le calendrier',
      ashura: 'Demain est ‘Achoura, le dix de Muharram, selon le calendrier',
    },
  },
  es: {
    title: 'Recordatorios de las temporadas del calendario',
    hint: 'La tarde anterior a cada una, a las {t}, según la fecha del calendario de la aplicación',
    others: 'Los días blancos y el lunes y el jueves tienen sus propios recordatorios arriba',
    line: {
      ramadan: 'Mañana es el primer día de Ramadán, según el calendario',
      lastTen: 'Esta noche es la primera de las diez últimas noches de Ramadán, según el calendario',
      shawwal: 'Desde mañana comienza el tiempo de los seis días de Shawwal, según el calendario',
      dhulHijjah: 'Mañana es el primero de los diez días de Dhul-Hiyyah, según el calendario',
      arafah: 'Mañana es el día de Arafah, según el calendario',
      tasua: 'Mañana es Tasu‘a, el nueve de Muharram, según el calendario',
      ashura: 'Mañana es ‘Ashura, el diez de Muharram, según el calendario',
    },
  },
  bn: {
    title: 'ক্যালেন্ডারের বরকতময় দিনগুলোর রিমাইন্ডার',
    hint: 'প্রতিটির আগের সন্ধ্যায়, {t}, অ্যাপের ক্যালেন্ডারের তারিখ অনুযায়ী',
    others: 'আইয়ামে বীয এবং সোম ও বৃহস্পতিবারের নিজস্ব রিমাইন্ডার উপরে আছে',
    line: {
      ramadan: 'ক্যালেন্ডার অনুযায়ী আগামীকাল রমযানের প্রথম দিন',
      lastTen: 'ক্যালেন্ডার অনুযায়ী আজ রাত রমযানের শেষ দশ রাতের প্রথম রাত',
      shawwal: 'ক্যালেন্ডার অনুযায়ী আগামীকাল থেকে শাওয়ালের ছয় রোযার সময় শুরু',
      dhulHijjah: 'ক্যালেন্ডার অনুযায়ী আগামীকাল যিলহজ্জের দশ দিনের প্রথম দিন',
      arafah: 'ক্যালেন্ডার অনুযায়ী আগামীকাল আরাফার দিন',
      tasua: 'ক্যালেন্ডার অনুযায়ী আগামীকাল তাসূআ, মুহাররমের নবম দিন',
      ashura: 'ক্যালেন্ডার অনুযায়ী আগামীকাল আশূরা, মুহাররমের দশম দিন',
    },
  },
  hi: {
    title: 'कैलेंडर के बरकत वाले दिनों की याद-दिहानी',
    hint: 'हर एक से पहले की शाम, {t}, ऐप के कैलेंडर की तारीख़ के मुताबिक़',
    others: 'अय्यामे बीज़ और सोमवार व गुरुवार की अपनी याद-दिहानियाँ ऊपर हैं',
    line: {
      ramadan: 'कैलेंडर के मुताबिक़ कल रमज़ान का पहला दिन है',
      lastTen: 'कैलेंडर के मुताबिक़ आज रात रमज़ान की आख़िरी दस रातों की पहली रात है',
      shawwal: 'कैलेंडर के मुताबिक़ कल से शव्वाल के छह रोज़ों का वक़्त शुरू होता है',
      dhulHijjah: 'कैलेंडर के मुताबिक़ कल ज़ुल-हिज्जा के दस दिनों का पहला दिन है',
      arafah: 'कैलेंडर के मुताबिक़ कल अरफ़ा का दिन है',
      tasua: 'कैलेंडर के मुताबिक़ कल तासूआ, मुहर्रम की नौवीं तारीख़ है',
      ashura: 'कैलेंडर के मुताबिक़ कल आशूरा, मुहर्रम की दसवीं तारीख़ है',
    },
  },
}
export const OCCASION_TEXT = withPacks<OccasionText>('web/src/native/occasion-strings.ts#OCCASION_TEXT', OCCASION_TEXT_BASE)
