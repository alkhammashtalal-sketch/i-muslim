// The button «تم» under a goal's reminder (add-on 0072-add280 §3), beside «ذكّرني بعد ١٠ دقائق» (the prayers' own words,
// prayer-actions-strings.ts), and Android's two channels for the goals' reminders. All 32 here, not in the packs, as the
// prayers' buttons are: the buttons are registered with the system at launch, before any pack may have loaded. Arabic as
// written and English reviewed; the thirty others our machine translation (method 2), marked «ترجمة آلية» like every
// interface string. A word or a short line, no exhortation, no exclamation (CLAUDE.md §11).
import { prayerActionWords } from './prayer-actions-strings'

/** `snoozeAlarm`: the second button of a goal's AlarmKit alarm («غفوة», ten minutes; add-on 0072-add280, Talal 4 Dec 18:11). */
export type GoalActionText = { done: string; channel: string; channelAlarm: string; snoozeAlarm: string }

export const GOAL_ACTION_TEXT: Record<string, GoalActionText> = {
  ar: { done: 'تم', channel: 'تذكيرات الأهداف', channelAlarm: 'منبّهات الأهداف', snoozeAlarm: 'غفوة' },
  en: { done: 'Done', channel: 'Goal reminders', channelAlarm: 'Goal alarms', snoozeAlarm: 'Snooze' },
  ur: { done: 'ہو گیا', channel: 'اہداف کی یاد دہانیاں', channelAlarm: 'اہداف کے الارم', snoozeAlarm: 'اسنوز' },
  id: { done: 'Selesai', channel: 'Pengingat target', channelAlarm: 'Alarm target', snoozeAlarm: 'Tunda' },
  ms: { done: 'Selesai', channel: 'Peringatan matlamat', channelAlarm: 'Penggera matlamat', snoozeAlarm: 'Tunda' },
  tr: { done: 'Tamam', channel: 'Hedef hatırlatmaları', channelAlarm: 'Hedef alarmları', snoozeAlarm: 'Ertele' },
  fr: { done: 'Fait', channel: 'Rappels des objectifs', channelAlarm: 'Alarmes des objectifs', snoozeAlarm: 'Répéter' },
  es: { done: 'Hecho', channel: 'Recordatorios de metas', channelAlarm: 'Alarmas de metas', snoozeAlarm: 'Posponer' },
  bn: { done: 'সম্পন্ন', channel: 'লক্ষ্যের স্মরণ', channelAlarm: 'লক্ষ্যের অ্যালার্ম', snoozeAlarm: 'স্নুজ' },
  hi: { done: 'हो गया', channel: 'लक्ष्यों की याद', channelAlarm: 'लक्ष्यों के अलार्म', snoozeAlarm: 'स्नूज़' },
  // wave 1 (shared/langs.ts)
  fa: { done: 'انجام شد', channel: 'یادآوری‌های اهداف', channelAlarm: 'زنگ‌های اهداف', snoozeAlarm: 'چرت' },
  ru: { done: 'Готово', channel: 'Напоминания о целях', channelAlarm: 'Будильники целей', snoozeAlarm: 'Отложить' },
  zh: { done: '已完成', channel: '目标提醒', channelAlarm: '目标闹钟', snoozeAlarm: '稍后提醒' },
  sw: { done: 'Nimemaliza', channel: 'Vikumbusho vya malengo', channelAlarm: 'Kengele za malengo', snoozeAlarm: 'Ahirisha' },
  ha: { done: 'An gama', channel: 'Tunatarwar buri', channelAlarm: 'Ƙararrawar buri', snoozeAlarm: 'Jinkirta' },
  de: { done: 'Erledigt', channel: 'Erinnerungen an Ziele', channelAlarm: 'Wecker für Ziele', snoozeAlarm: 'Schlummern' },
  ps: { done: 'بشپړ شو', channel: 'د موخو یادونې', channelAlarm: 'د موخو زنګونه', snoozeAlarm: 'ځنډول' },
  uz: { done: 'Бажарилди', channel: 'Мақсад эслатмалари', channelAlarm: 'Мақсад будильниклари', snoozeAlarm: 'Кечиктириш' },
  bs: { done: 'Gotovo', channel: 'Podsjetnici za ciljeve', channelAlarm: 'Alarmi za ciljeve', snoozeAlarm: 'Odgodi' },
  so: { done: 'Waa la dhammeeyay', channel: 'Xasuusinta yoolalka', channelAlarm: 'Saacad-toosiyeyaasha yoolalka', snoozeAlarm: 'Dib u dhig' },
  // wave 2
  am: { done: 'ተጠናቋል', channel: 'የግቦች ማስታወሻዎች', channelAlarm: 'የግቦች ደወሎች', snoozeAlarm: 'አሸልብ' },
  yo: { done: 'Ó ti parí', channel: 'Ìrántí àfojúsùn', channelAlarm: 'Aago ìjí àfojúsùn', snoozeAlarm: 'Sún síwájú' },
  tl: { done: 'Tapos na', channel: 'Mga paalala ng layunin', channelAlarm: 'Mga alarm ng layunin', snoozeAlarm: 'I-snooze' },
  ta: { done: 'முடிந்தது', channel: 'இலக்கு நினைவூட்டல்கள்', channelAlarm: 'இலக்கு அலாரங்கள்', snoozeAlarm: 'உறக்கநிலை' },
  ml: { done: 'പൂർത്തിയായി', channel: 'ലക്ഷ്യ ഓർമ്മപ്പെടുത്തലുകൾ', channelAlarm: 'ലക്ഷ്യ അലാറങ്ങൾ', snoozeAlarm: 'സ്നൂസ്' },
  ku: { done: 'تەواو بوو', channel: 'بیرخستنەوەی ئامانجەکان', channelAlarm: 'زەنگی ئامانجەکان', snoozeAlarm: 'دواخستن' },
  th: { done: 'เสร็จแล้ว', channel: 'การเตือนเป้าหมาย', channelAlarm: 'นาฬิกาปลุกเป้าหมาย', snoozeAlarm: 'เลื่อนปลุก' },
  vi: { done: 'Đã xong', channel: 'Nhắc nhở mục tiêu', channelAlarm: 'Báo thức mục tiêu', snoozeAlarm: 'Báo lại' },
  ja: { done: '完了', channel: '目標のリマインダー', channelAlarm: '目標のアラーム', snoozeAlarm: 'スヌーズ' },
  pt: { done: 'Feito', channel: 'Lembretes de metas', channelAlarm: 'Alarmes de metas', snoozeAlarm: 'Adiar' },
  it: { done: 'Fatto', channel: 'Promemoria degli obiettivi', channelAlarm: 'Sveglie degli obiettivi', snoozeAlarm: 'Posponi' },
  az: { done: 'Edildi', channel: 'Hədəf xatırlatmaları', channelAlarm: 'Hədəf zəngli saatları', snoozeAlarm: 'Təxirə sal' },
}

export type GoalActionWords = { done: string; snooze: string; channel: string; channelAlarm: string; snoozeAlarm: string }

/** The words in the language (Arabic for one the app does not have), «ذكّرني» with its minutes in the language's digits. */
export function goalActionWords(lang: string): GoalActionWords {
  const t = GOAL_ACTION_TEXT[GOAL_ACTION_TEXT[lang] ? lang : 'ar']
  return { ...t, snooze: prayerActionWords(lang).snooze }
}
