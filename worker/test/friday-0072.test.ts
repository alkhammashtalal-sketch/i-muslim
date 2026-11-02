// Friday's evidence in batch 1.2 (add-on 0072-add99 §3, closing add-ons 0072-add80 §1 and 0072-add87): Abu Dawud 1047
// from sunnah.com (source ي), its text as the coordinator copied it from the page, the quote under the reminder, the
// grade with who graded it, the link; and Surat al-Kahf with the Dorar's link alone, no grade and no text stored.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import friday from '../../data/reminder-friday.json'
import { FRIDAY_EVIDENCE, fridaySource, hadithLines, remindersOfDay, EXTRA_DEFAULTS } from '../../web/src/native/reminders'
import { REMINDER_TEXT } from '../../web/src/native/reminder-strings'

const ROOT = path.resolve(import.meta.dirname, '../..')
const TEXT = 'عَنْ أَوْسِ بْنِ أَوْسٍ، قَالَ قَالَ رَسُولُ اللَّهِ صلى الله عليه وسلم: «إِنَّ مِنْ أَفْضَلِ أَيَّامِكُمْ يَوْمَ الْجُمُعَةِ فِيهِ خُلِقَ آدَمُ وَفِيهِ قُبِضَ وَفِيهِ النَّفْخَةُ وَفِيهِ الصَّعْقَةُ فَأَكْثِرُوا عَلَىَّ مِنَ الصَّلاَةِ فِيهِ فَإِنَّ صَلاَتَكُمْ مَعْرُوضَةٌ عَلَىَّ».'

describe('the data (data/reminder-friday.json)', () => {
  it('Abu Dawud 1047 as the coordinator copied it from sunnah.com, the quote a verbatim part of it', () => {
    expect(friday.friday).toMatchObject({ source: 'sunnah.com', ref: 'abudawud:1047', url: 'https://sunnah.com/abudawud:1047', bookAr: 'سنن أبي داود', number: 1047, gradeAr: 'صحيح (الألباني)' })
    expect(friday.friday.text).toBe(TEXT)
    expect(friday.friday.quote).toBe('فَأَكْثِرُوا عَلَىَّ مِنَ الصَّلاَةِ فِيهِ')
    expect(TEXT.includes(friday.friday.quote)).toBe(true)
    // The quote's «فيه» is the day the hadith names at its head (add80 §3: the text names its subject).
    expect(TEXT.slice(0, TEXT.indexOf(friday.friday.quote))).toContain('يَوْمَ الْجُمُعَةِ')
  })

  it('al-Kahf: the Dorar’s link and its name, nothing else (CLAUDE.md §2: no grade from its pages is kept)', () => {
    expect(friday.kahf).toEqual({ source: 'dorar.net', url: 'https://dorar.net/hadith/sharh/146478', labelAr: 'الدرر السنية' })
    expect(Object.keys(friday.kahf).sort()).toEqual(['labelAr', 'source', 'url'])
  })
})

describe('the reminder', () => {
  it('its lines: the quote in Arabic in every language, then the grade and the book with its number', () => {
    expect(FRIDAY_EVIDENCE).not.toBeNull()
    expect(fridaySource(friday.friday)).toBe('سنن أبي داود ١٠٤٧')
    expect(hadithLines('friday', 'ar')).toEqual(['«فَأَكْثِرُوا عَلَىَّ مِنَ الصَّلاَةِ فِيهِ»', 'صحيح (الألباني) · سنن أبي داود ١٠٤٧'])
    expect(hadithLines('friday', 'en')).toEqual(['«فَأَكْثِرُوا عَلَىَّ مِنَ الصَّلاَةِ فِيهِ»', 'صحيح (الألباني) · سنن أبي داود ١٠٤٧'])
    expect(hadithLines('friday', 'ar', {}, null)).toEqual([])
  })

  it('on a Friday the notification carries the line and the evidence', () => {
    const fri = { y: 2026, m: 11, d: 6 }
    const t = { sunrise: new Date('2026-11-06T03:10:00Z'), maghrib: new Date('2026-11-06T14:40:00Z') }
    const [a] = remindersOfDay(fri, t, { ...EXTRA_DEFAULTS, friday: true }, 'ar', 0)
    expect(a.kind).toBe('friday')
    expect(a.body.split('\n')).toEqual([REMINDER_TEXT.ar.fridayLine, '«فَأَكْثِرُوا عَلَىَّ مِنَ الصَّلاَةِ فِيهِ»', 'صحيح (الألباني) · سنن أبي داود ١٠٤٧'])
  })

  it('the page: the quote, the grade, the link, the whole hadith on a tap, and the Dorar beside «سورة الكهف»', () => {
    const src = fs.readFileSync(path.join(ROOT, 'web/src/v2/daily/reminders/ReminderPage.tsx'), 'utf8')
    for (const id of ['reminder-friday', 'reminder-friday-link', 'reminder-friday-whole', 'reminder-kahf-dorar']) expect(src).toContain(`data-testid="${id}"`)
    for (const l of Object.keys(REMINDER_TEXT)) expect(REMINDER_TEXT[l as keyof typeof REMINDER_TEXT].wholeHadith.length, l).toBeGreaterThan(0)
  })
})
