// The words of «قصة وفائدة» (add-on 0072-add246 §4, story-notif.ts): its group in «التنبيهات», and the notification's
// title and fixed question templates. Arabic and English are written here; the other languages are translated later
// from relay/w1/0072-review-queue/add246-notif-strings.json (add-on 0072-add237 §3) and added to STORY_TEXT_MORE. Until
// a language has its own, it reads the English (never the Arabic in a non-Arabic interface). Calm and short: no alarm,
// no exclamation, no word of advertising (CLAUDE.md §11; add-on 0072-add246 §4.6).
export type StoryNotifText = {
  /** The group's title and its switch. */
  section: string
  /** Under the switch. */
  hint: string
  /** The time's label. */
  time: string
  /** «كم مرة», and its three choices (once a day or less). */
  every: string
  daily: string
  every2: string
  weekly: string
  /** The types' label, and each type (also the notification's title). */
  types: string
  asbab: string
  qudsi: string
  name: string
  salaf: string
  /** The quiet rules, under the choices ({from} and {to}: 11 pm and 6 am in the interface's own form). */
  quiet: string
  /** A time picked inside the quiet hours. */
  timeQuiet: string
  /** Every type switched off. */
  noneType: string
  /** The fixed question of «سبب النزول»: {sura} the sura's name (or its number), {s} its number, {a} the ayah's. */
  asbabQ: string
  /** The fixed question of the Name of the day: {name} the name (its reading in the reader's script outside Arabic). */
  nameQ: string
}

export const STORY_TEXT_AR: StoryNotifText = {
  section: 'قصة وفائدة',
  hint: 'تنبيه هادئ اختياري بنص من مصادر التطبيق، يفتح النص كاملًا بمصدره، ويعمل بلا إنترنت.',
  time: 'الوقت',
  every: 'كم مرة',
  daily: 'كل يوم',
  every2: 'كل يومين',
  weekly: 'كل أسبوع',
  types: 'الأنواع',
  asbab: 'سبب النزول',
  qudsi: 'الحديث القدسي لليوم',
  name: 'اسم الله لليوم',
  salaf: 'من أقوال السلف',
  quiet: 'لا يأتي في وقت صلاة، ولا بين {from} و{to}، ولا أكثر مما اخترت.',
  timeQuiet: 'اختر وقتًا بين {to} و{from}.',
  noneType: 'اختر نوعًا واحدًا على الأقل.',
  asbabQ: 'ما سبب نزول الآية {a} من سورة {sura}؟',
  nameQ: 'ما معنى اسم الله «{name}»؟',
}

export const STORY_TEXT_EN: StoryNotifText = {
  section: 'A story and a benefit',
  hint: 'An optional quiet notification with a text from the app’s sources. It opens the full text with its source, and works offline.',
  time: 'Time',
  every: 'How often',
  daily: 'Every day',
  every2: 'Every two days',
  weekly: 'Once a week',
  types: 'Types',
  asbab: 'Occasion of revelation',
  qudsi: 'Qudsi hadith of the day',
  name: 'The Name of Allah for today',
  salaf: 'Sayings of the Salaf',
  quiet: 'Never at a prayer time, never between {from} and {to}, and never more often than you chose.',
  timeQuiet: 'Choose a time between {to} and {from}.',
  noneType: 'Choose at least one type.',
  asbabQ: 'What was the occasion for the revelation of Quran {s}:{a}?',
  nameQ: 'What does the Name of Allah “{name}” mean?',
}

/** The other languages once translated (add-on 0072-add237 §3), each a whole table. */
export const STORY_TEXT_MORE: Partial<Record<string, StoryNotifText>> = {}

/** The interface language's words: Arabic, English, a translated language, else English. */
export const storyText = (lang: string): StoryNotifText => (lang === 'ar' ? STORY_TEXT_AR : lang === 'en' ? STORY_TEXT_EN : (STORY_TEXT_MORE[lang] ?? STORY_TEXT_EN))

/** Whether the words are the interface language's own (false: the English stands in). */
export const storyTextOwn = (lang: string) => lang === 'ar' || lang === 'en' || !!STORY_TEXT_MORE[lang]
