// The qibla gem's new words (add-on 0072-add247 §4): its notes when the compass cannot be trusted, the button to the
// Settings, and what a screen reader hears. Arabic and English are written here; the other languages are translated
// later from relay/w1/0072-review-queue/add247-qibla-strings.json (add-on 0072-add237 §3) and added to GEM_TEXT_MORE.
// Until a language has its own, it reads the English, never the Arabic. The words the qibla screen already has (the
// degrees from north, facing the qibla) come from its own translated table (TODAY, web/src/v2/daily/strings-today.ts).
// Calm and short, no exclamation (CLAUDE.md §11).
import type { GemNote } from './qibla-gem'

export type GemText = {
  /** The four notes (qibla-gem.ts noteOf): what to do, exactly. */
  notes: Record<GemNote, string>
  /** The button under the location note (opens the app's page in the phone's Settings). */
  openSettings: string
  /** The note's close button (screen readers). */
  dismiss: string
  /** The gem's label for a screen reader: {qibla} «القبلة», {deg} the degrees from north, {state} where the phone points now. */
  aria: string
  /** {state} while the compass runs: {d} the degrees to turn. */
  turnRightBy: string
  turnLeftBy: string
}

export const GEM_TEXT_AR: GemText = {
  notes: {
    location: 'لاتجاه أدق، فعّل الموقع لتطبيق «مسلم» من الإعدادات.',
    calibrate: 'البوصلة تحتاج معايرة: حرّك الجوال في الهواء على شكل 8 مرات قليلة.',
    metal: 'القراءة غير دقيقة: ابتعد عن المعادن والأجهزة، ثم حرّك الجوال على شكل 8.',
    flat: 'أمسك الجوال مسطحًا، وشاشته إلى الأعلى.',
  },
  openSettings: 'افتح الإعدادات',
  dismiss: 'إغلاق الملاحظة',
  aria: '{qibla}، {deg}. {state}يفتح بوصلة القبلة.',
  turnRightBy: 'أدِر جوالك {d}° لليمين. ',
  turnLeftBy: 'أدِر جوالك {d}° لليسار. ',
}

export const GEM_TEXT_EN: GemText = {
  notes: {
    location: 'For a more exact direction, turn on Location for the Muslim app in Settings.',
    calibrate: 'The compass needs calibrating: move the phone through the air in a figure 8 a few times.',
    metal: 'The reading is not accurate: move away from metal and electronics, then move the phone in a figure 8.',
    flat: 'Hold the phone flat, screen facing up.',
  },
  openSettings: 'Open Settings',
  dismiss: 'Close the note',
  aria: '{qibla}, {deg}. {state}Opens the qibla compass.',
  turnRightBy: 'Turn your phone {d}° to the right. ',
  turnLeftBy: 'Turn your phone {d}° to the left. ',
}

/** The languages translated later (add237 §3), each a whole table. */
export const GEM_TEXT_MORE: Partial<Record<string, GemText>> = {}

/** The interface language's words: Arabic, its own table, else the English (never the Arabic). */
export const gemText = (lang: string): GemText => (lang === 'ar' ? GEM_TEXT_AR : (GEM_TEXT_MORE[lang] ?? GEM_TEXT_EN))
