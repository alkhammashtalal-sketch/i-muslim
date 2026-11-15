// The words of «تذكير هادئ بورد اليوم» (add-on 0072-add174 §4, wird-reminder.ts): its switch in «التنبيهات», the line
// under it, the choice of the prayer, and the notification's text. The Arabic as written here; English reviewed like
// the rest; the other eight beside them and the later languages in their packs (web/src/i18n/packs/<code>.json) are our
// machine translation (method 2), marked «ترجمة آلية» like every interface string. «وِرد» as each language writes it in
// «وِردي اليوم» (v2/wird/strings.ts WIRD.cardTitle). The same words every day: no count of days, no achievement, no
// word about a day that passed, no exclamation (CLAUDE.md §11).
import { withPacks } from '../i18n/pack-core'
import type { BaseLang } from '../../../shared/langs'

export type WirdReminderText = {
  /** The switch's label. */
  title: string
  /** Under it: when it comes ({p} the prayer's name, {n} the minutes). */
  when: string
  /** The prayer's choice, once on. */
  afterWhich: string
  /** The fixed line under the choices. */
  note: string
  /** The notification's body (its title is the app's name, as every alert's). */
  body: string
}

const WIRD_REMINDER_TEXT_BASE: Record<BaseLang, WirdReminderText> = {
  ar: {
    title: 'تذكير بوِرد اليوم',
    when: 'بعد {p} بـ{n} دقيقة',
    afterWhich: 'بعد أي صلاة',
    note: 'تذكير هادئ واحد في اليوم، يفتح وِردك',
    body: 'وِرد اليوم، متى تيسّر لك',
  },
  en: {
    title: 'A reminder for today’s portion',
    when: '{n} minutes after {p}',
    afterWhich: 'After which prayer',
    note: 'One quiet reminder a day; it opens your portion',
    body: 'Today’s portion, whenever it suits you',
  },
  ur: {
    title: 'آج کے ورد کی یاددہانی',
    when: '{p} کے {n} منٹ بعد',
    afterWhich: 'کس نماز کے بعد',
    note: 'دن میں ایک پُرسکون یاددہانی، جو آپ کا ورد کھولتی ہے',
    body: 'آج کا ورد، جب آپ کو سہولت ہو',
  },
  id: {
    title: 'Pengingat wirid hari ini',
    when: '{n} menit setelah {p}',
    afterWhich: 'Setelah salat apa',
    note: 'Satu pengingat tenang setiap hari; membuka wirid Anda',
    body: 'Wirid hari ini, kapan pun Anda sempat',
  },
  ms: {
    title: 'Peringatan wirid hari ini',
    when: '{n} minit selepas {p}',
    afterWhich: 'Selepas solat apa',
    note: 'Satu peringatan tenang sehari; ia membuka wirid anda',
    body: 'Wirid hari ini, bila-bila masa anda senang',
  },
  tr: {
    title: 'Bugünkü vird hatırlatıcısı',
    when: '{p} vaktinden {n} dakika sonra',
    afterWhich: 'Hangi namazdan sonra',
    note: 'Günde bir sakin hatırlatma; virdinizi açar',
    body: 'Bugünkü virdiniz, size uygun olduğunda',
  },
  fr: {
    title: 'Rappel du wird du jour',
    when: '{n} minutes après {p}',
    afterWhich: 'Après quelle prière',
    note: 'Un rappel discret par jour ; il ouvre votre wird',
    body: 'Le wird du jour, quand cela vous convient',
  },
  es: {
    title: 'Recordatorio del wird de hoy',
    when: '{n} minutos después de {p}',
    afterWhich: 'Después de qué oración',
    note: 'Un recordatorio tranquilo al día; abre tu wird',
    body: 'El wird de hoy, cuando te venga bien',
  },
  bn: {
    title: 'আজকের ওয়ির্দের অনুস্মারক',
    when: '{p}-এর {n} মিনিট পরে',
    afterWhich: 'কোন নামাজের পরে',
    note: 'দিনে একটি শান্ত অনুস্মারক, যা আপনার ওয়ির্দ খোলে',
    body: 'আজকের ওয়ির্দ, যখন আপনার সুবিধা হয়',
  },
  hi: {
    title: 'आज के विर्द का रिमाइंडर',
    when: '{p} के {n} मिनट बाद',
    afterWhich: 'किस नमाज़ के बाद',
    note: 'दिन में एक शांत रिमाइंडर, जो आपका विर्द खोलता है',
    body: 'आज का विर्द, जब आपको सुविधा हो',
  },
}

export const WIRD_REMINDER_TEXT: Record<string, WirdReminderText> = withPacks<WirdReminderText>('web/src/native/wird-reminder-strings.ts#WIRD_REMINDER_TEXT', WIRD_REMINDER_TEXT_BASE)
