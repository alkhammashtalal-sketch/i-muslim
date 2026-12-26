import config from '../../src/config/recitation.json' with { type: 'json' }
import more from '../../src/config/recitation-more.json' with { type: 'json' }

/** Every mp3quran reciter the lists show: recitation.json's, then those added in 1.3 (add-on 0072-add160 §ب3). */
export const ALL_RECITERS: { read: number; name: { ar: string; en: string | null }; server: string; suras: number[]; whole?: number[]; like?: number }[] = [...config.reciters, ...more.reciters]

/** A reciter's name as an Arabic page writes it: read 4 alone has «شيخ» before his name in the source, and is written as the others are
 *  (the council of 25 December 2026, item 19; src/quran/recitation.ts reciterLabel). */
export const shownAr = (r: { name: { ar: string } }) => r.name.ar.replace(/^شيخ /, '')
