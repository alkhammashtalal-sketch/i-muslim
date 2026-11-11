import config from '../../src/config/recitation.json' with { type: 'json' }
import more from '../../src/config/recitation-more.json' with { type: 'json' }

/** Every mp3quran reciter the lists show: recitation.json's, then those added in 1.3 (add-on 0072-add160 §ب3). */
export const ALL_RECITERS: { read: number; name: { ar: string; en: string | null }; server: string; suras: number[]; whole?: number[]; like?: number }[] = [...config.reciters, ...more.reciters]
