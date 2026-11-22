// Al-Fatiha's recitation in «علّمني الصلاة», bundled in the app (go.md 18:02, add-on 0072-add236 §2, «صوت الفاتحة داخل
// التطبيق»): mp3quran's own file, byte for byte, in web/public/lessons/fatiha/ (mp3quran.net, source و: «جميع الحقوق
// متاحة للجميع و يحق لأي زائر أو مطور استخدام اي مادة أو رابط من الموقع», its privacy page, docs/sources-quran-reader.md; read
// 22 Nov 2026), so the lesson plays it with no internet. Only for the file it was copied from: if the data
// (prayer-data.json recitation) names another recording, its own URL, since the ayah timings belong to it.
// mp3quran's URL stays the fallback when the bundled file cannot play (lesson.js listenBlock).
export const FATIHA_FROM = 'https://cdn.mp3quran.net/audio/abdulrahman-sudais/r1/001.mp3'
export const FATIHA_LOCAL = '/lessons/fatiha/abdulrahman-sudais-r1-001.mp3'

/** The sources to try, in order: the bundled file first, then the network URL. */
export function fatihaSources(R) {
  if (!R || !R.audio) return []
  return R.audio === FATIHA_FROM ? [FATIHA_LOCAL, R.audio] : [R.audio]
}
