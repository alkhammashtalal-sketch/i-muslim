// The words of the seasons' fasting reminders (B16, relay/w1/topics/calendar-premium.md, add-on 19:10 §2): the switches
// in the settings and in the calendar's «ذكّرني بالصيام», what each says of its evening ({min} the Arabic minutes, {n}
// the number), and each notification's title, in the ten languages; the other 22 in the packs. Arabic and English
// reviewed, the others machine translation like the rest of the interface. No sacred text here: the notification's
// line is the calendar's own «غدًا…» words (strings-fasting.ts) and its evidence the row of data/fasting-days.json.
import { withPacks } from '../i18n/pack-core'
import type { BaseLang } from '../../../shared/langs'
import type { SeasonId } from './reminders'

export type SeasonReminderText = {
  /** The mark beside a switch added in B16. */
  fresh: string
  /** The calendar's tile and sheet. */
  sheet: string
  /** The tile when no fasting reminder is on. */
  off: string
  label: Record<SeasonId, string>
  when: Record<SeasonId, string>
  title: Record<SeasonId, string>
  /** The evening before a day intended («نويتُ صيامه»): the notification's title, and its line when the calendar has none. */
  intendTitle: string
  intendLine: string
}

const SEASON_REMINDER_TEXT_BASE: Record<BaseLang, SeasonReminderText> = {
  ar: {
    fresh: 'جديد',
    sheet: 'ذكّرني بالصيام',
    off: 'لا تذكير مفعّل',
    label: { fastArafah: 'تذكير صيام يوم عرفة', fastAshura: 'تذكير صيام تاسوعاء وعاشوراء', fastShawwal: 'تذكير صيام ست من شوال', fastDhulHijjah: 'تذكير عشر ذي الحجة' },
    when: {
      fastArafah: 'مساء الثامن من ذي الحجة، بعد المغرب {min}',
      fastAshura: 'مساء الثامن والتاسع من محرم، بعد المغرب {min}',
      fastShawwal: 'مساء يوم عيد الفطر أو اليوم الذي بعده، بعد المغرب {min}، تذكير واحد',
      fastDhulHijjah: 'مساء آخر يوم من ذي القعدة، بعد المغرب {min}',
    },
    title: { fastArafah: 'صيام يوم عرفة', fastAshura: 'صيام تاسوعاء وعاشوراء', fastShawwal: 'صيام ست من شوال', fastDhulHijjah: 'عشر ذي الحجة' },
    intendTitle: 'صيام نويتَه',
    intendLine: 'غدًا يوم نويتَ صيامه',
  },
  en: {
    fresh: 'New',
    sheet: 'Remind me to fast',
    off: 'No reminder on',
    label: { fastArafah: 'Reminder to fast the Day of Arafah', fastAshura: 'Reminder to fast Tasu’a and Ashura', fastShawwal: 'Reminder to fast six days of Shawwal', fastDhulHijjah: 'Reminder of the ten days of Dhul-Hijjah' },
    when: {
      fastArafah: 'The evening of 8 Dhul-Hijjah, {n} minutes after Maghrib',
      fastAshura: 'The evenings of 8 and 9 Muharram, {n} minutes after Maghrib',
      fastShawwal: 'The evening of Eid al-Fitr or of the day after it, {n} minutes after Maghrib, one reminder',
      fastDhulHijjah: 'The evening of the last day of Dhul-Qa’dah, {n} minutes after Maghrib',
    },
    title: { fastArafah: 'Fasting the Day of Arafah', fastAshura: 'Fasting Tasu’a and Ashura', fastShawwal: 'Fasting six days of Shawwal', fastDhulHijjah: 'The ten days of Dhul-Hijjah' },
    intendTitle: 'A fast you intended',
    intendLine: 'Tomorrow is a day you intended to fast',
  },
  ur: {
    fresh: 'نیا',
    sheet: 'روزے کی یاد دلائیں',
    off: 'کوئی یاد دہانی آن نہیں',
    label: { fastArafah: 'یومِ عرفہ کے روزے کی یاد دہانی', fastAshura: 'تاسوعا اور عاشورا کے روزوں کی یاد دہانی', fastShawwal: 'شوال کے چھ روزوں کی یاد دہانی', fastDhulHijjah: 'ذو الحجہ کے دس دنوں کی یاد دہانی' },
    when: {
      fastArafah: 'آٹھ ذو الحجہ کی شام، مغرب کے {n} منٹ بعد',
      fastAshura: 'آٹھ اور نو محرم کی شام، مغرب کے {n} منٹ بعد',
      fastShawwal: 'عید الفطر یا اس کے اگلے دن کی شام، مغرب کے {n} منٹ بعد، ایک ہی یاد دہانی',
      fastDhulHijjah: 'ذو القعدہ کے آخری دن کی شام، مغرب کے {n} منٹ بعد',
    },
    title: { fastArafah: 'یومِ عرفہ کا روزہ', fastAshura: 'تاسوعا اور عاشورا کے روزے', fastShawwal: 'شوال کے چھ روزے', fastDhulHijjah: 'ذو الحجہ کے دس دن' },
    intendTitle: 'آپ کی نیت کا روزہ',
    intendLine: 'کل وہ دن ہے جس کے روزے کی آپ نے نیت کی',
  },
  id: {
    fresh: 'Baru',
    sheet: 'Ingatkan saya berpuasa',
    off: 'Tidak ada pengingat aktif',
    label: { fastArafah: 'Pengingat puasa hari Arafah', fastAshura: 'Pengingat puasa Tasu’a dan Asyura', fastShawwal: 'Pengingat puasa enam hari Syawal', fastDhulHijjah: 'Pengingat sepuluh hari Zulhijah' },
    when: {
      fastArafah: 'Malam sebelum hari Arafah, {n} menit setelah Magrib',
      fastAshura: 'Malam sebelum Tasu’a dan malam sebelum Asyura, {n} menit setelah Magrib',
      fastShawwal: 'Malam sebelum 2 atau 3 Syawal, {n} menit setelah Magrib, satu pengingat',
      fastDhulHijjah: 'Malam sebelum 1 Zulhijah, {n} menit setelah Magrib',
    },
    title: { fastArafah: 'Puasa hari Arafah', fastAshura: 'Puasa Tasu’a dan Asyura', fastShawwal: 'Puasa enam hari Syawal', fastDhulHijjah: 'Sepuluh hari Zulhijah' },
    intendTitle: 'Puasa yang Anda niatkan',
    intendLine: 'Besok hari yang Anda niatkan untuk berpuasa',
  },
  ms: {
    fresh: 'Baharu',
    sheet: 'Ingatkan saya berpuasa',
    off: 'Tiada peringatan aktif',
    label: { fastArafah: 'Peringatan puasa hari Arafah', fastAshura: 'Peringatan puasa Tasu’a dan Asyura', fastShawwal: 'Peringatan puasa enam hari Syawal', fastDhulHijjah: 'Peringatan sepuluh hari Zulhijjah' },
    when: {
      fastArafah: 'Petang 8 Zulhijjah, {n} minit selepas Maghrib',
      fastAshura: 'Petang 8 dan 9 Muharam, {n} minit selepas Maghrib',
      fastShawwal: 'Petang hari Aidilfitri atau sehari selepasnya, {n} minit selepas Maghrib, satu peringatan',
      fastDhulHijjah: 'Petang hari terakhir Zulkaedah, {n} minit selepas Maghrib',
    },
    title: { fastArafah: 'Puasa hari Arafah', fastAshura: 'Puasa Tasu’a dan Asyura', fastShawwal: 'Puasa enam hari Syawal', fastDhulHijjah: 'Sepuluh hari Zulhijjah' },
    intendTitle: 'Puasa yang anda niatkan',
    intendLine: 'Esok hari yang anda niat untuk berpuasa',
  },
  tr: {
    fresh: 'Yeni',
    sheet: 'Oruç için hatırlat',
    off: 'Açık hatırlatma yok',
    label: { fastArafah: 'Arefe günü orucu hatırlatması', fastAshura: 'Tasua ve Aşure orucu hatırlatması', fastShawwal: 'Şevval’in altı günü orucu hatırlatması', fastDhulHijjah: 'Zilhicce’nin on günü hatırlatması' },
    when: {
      fastArafah: '8 Zilhicce akşamı, akşam namazından {n} dakika sonra',
      fastAshura: '8 ve 9 Muharrem akşamları, akşam namazından {n} dakika sonra',
      fastShawwal: 'Ramazan Bayramı’nın veya ertesi günün akşamı, akşam namazından {n} dakika sonra, bir hatırlatma',
      fastDhulHijjah: 'Zilkade’nin son günü akşamı, akşam namazından {n} dakika sonra',
    },
    title: { fastArafah: 'Arefe günü orucu', fastAshura: 'Tasua ve Aşure orucu', fastShawwal: 'Şevval’in altı günü orucu', fastDhulHijjah: 'Zilhicce’nin on günü' },
    intendTitle: 'Niyet ettiğiniz oruç',
    intendLine: 'Yarın oruç tutmaya niyet ettiğiniz gün',
  },
  fr: {
    fresh: 'Nouveau',
    sheet: 'Me rappeler de jeûner',
    off: 'Aucun rappel activé',
    label: { fastArafah: 'Rappel du jeûne du jour de ʿArafa', fastAshura: 'Rappel du jeûne de Tasouʿa et ʿAchoura', fastShawwal: 'Rappel du jeûne de six jours de Chawwal', fastDhulHijjah: 'Rappel des dix jours de Dhou al-Hijja' },
    when: {
      fastArafah: 'Le soir du 8 Dhou al-Hijja, {n} minutes après le Maghrib',
      fastAshura: 'Les soirs du 8 et du 9 Mouharram, {n} minutes après le Maghrib',
      fastShawwal: 'Le soir de l’Aïd al-Fitr ou du lendemain, {n} minutes après le Maghrib, un seul rappel',
      fastDhulHijjah: 'Le soir du dernier jour de Dhou al-Qiʿda, {n} minutes après le Maghrib',
    },
    title: { fastArafah: 'Le jeûne du jour de ʿArafa', fastAshura: 'Le jeûne de Tasouʿa et ʿAchoura', fastShawwal: 'Le jeûne de six jours de Chawwal', fastDhulHijjah: 'Les dix jours de Dhou al-Hijja' },
    intendTitle: 'Un jeûne que vous avez prévu',
    intendLine: 'Demain, le jour que vous avez prévu de jeûner',
  },
  es: {
    fresh: 'Nuevo',
    sheet: 'Recuérdame ayunar',
    off: 'Ningún recordatorio activado',
    label: { fastArafah: 'Recordatorio del ayuno del día de Arafah', fastAshura: 'Recordatorio del ayuno de Tasu’a y Ashura', fastShawwal: 'Recordatorio del ayuno de seis días de Shawwal', fastDhulHijjah: 'Recordatorio de los diez días de Dhul Hiyya' },
    when: {
      fastArafah: 'La tarde del 8 de Dhul Hiyya, {n} minutos después del Magrib',
      fastAshura: 'Las tardes del 8 y el 9 de Muharram, {n} minutos después del Magrib',
      fastShawwal: 'La tarde del Eid al-Fitr o del día siguiente, {n} minutos después del Magrib, un solo recordatorio',
      fastDhulHijjah: 'La tarde del último día de Dhul Qa’da, {n} minutos después del Magrib',
    },
    title: { fastArafah: 'El ayuno del día de Arafah', fastAshura: 'El ayuno de Tasu’a y Ashura', fastShawwal: 'El ayuno de seis días de Shawwal', fastDhulHijjah: 'Los diez días de Dhul Hiyya' },
    intendTitle: 'Un ayuno que te propusiste',
    intendLine: 'Mañana es el día que te propusiste ayunar',
  },
  bn: {
    fresh: 'নতুন',
    sheet: 'রোজার কথা মনে করিয়ে দিন',
    off: 'কোনো রিমাইন্ডার চালু নেই',
    label: { fastArafah: 'আরাফার দিনের রোজার রিমাইন্ডার', fastAshura: 'তাসুআ ও আশুরার রোজার রিমাইন্ডার', fastShawwal: 'শাওয়ালের ছয় রোজার রিমাইন্ডার', fastDhulHijjah: 'যিলহজের দশ দিনের রিমাইন্ডার' },
    when: {
      fastArafah: '৮ যিলহজের সন্ধ্যায়, মাগরিবের {n} মিনিট পরে',
      fastAshura: '৮ ও ৯ মুহাররমের সন্ধ্যায়, মাগরিবের {n} মিনিট পরে',
      fastShawwal: 'ঈদুল ফিতরের বা তার পরের দিনের সন্ধ্যায়, মাগরিবের {n} মিনিট পরে, একটি রিমাইন্ডার',
      fastDhulHijjah: 'যিলকদের শেষ দিনের সন্ধ্যায়, মাগরিবের {n} মিনিট পরে',
    },
    title: { fastArafah: 'আরাফার দিনের রোজা', fastAshura: 'তাসুআ ও আশুরার রোজা', fastShawwal: 'শাওয়ালের ছয় রোজা', fastDhulHijjah: 'যিলহজের দশ দিন' },
    intendTitle: 'আপনার নিয়তের রোজা',
    intendLine: 'আগামীকাল সেই দিন, যেদিন রোজার নিয়ত করেছেন',
  },
  hi: {
    fresh: 'नया',
    sheet: 'रोज़े की याद दिलाएँ',
    off: 'कोई रिमाइंडर चालू नहीं',
    label: { fastArafah: 'अरफ़ा के दिन के रोज़े का रिमाइंडर', fastAshura: 'तासूआ और आशूरा के रोज़ों का रिमाइंडर', fastShawwal: 'शव्वाल के छह रोज़ों का रिमाइंडर', fastDhulHijjah: 'ज़ुल-हिज्जा के दस दिनों का रिमाइंडर' },
    when: {
      fastArafah: '8 ज़ुल-हिज्जा की शाम, मग़रिब के {n} मिनट बाद',
      fastAshura: '8 और 9 मुहर्रम की शाम, मग़रिब के {n} मिनट बाद',
      fastShawwal: 'ईद-उल-फ़ित्र या उसके अगले दिन की शाम, मग़रिब के {n} मिनट बाद, एक ही रिमाइंडर',
      fastDhulHijjah: 'ज़ुल-क़ादा के आख़िरी दिन की शाम, मग़रिब के {n} मिनट बाद',
    },
    title: { fastArafah: 'अरफ़ा के दिन का रोज़ा', fastAshura: 'तासूआ और आशूरा के रोज़े', fastShawwal: 'शव्वाल के छह रोज़े', fastDhulHijjah: 'ज़ुल-हिज्जा के दस दिन' },
    intendTitle: 'आपकी नीयत का रोज़ा',
    intendLine: 'कल वह दिन है जिसके रोज़े की आपने नीयत की',
  },
}

export const SEASON_REMINDER_TEXT = withPacks('web/src/native/season-reminder-strings.ts#SEASON_REMINDER_TEXT', SEASON_REMINDER_TEXT_BASE)
