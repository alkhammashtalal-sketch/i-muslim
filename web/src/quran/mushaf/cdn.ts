// Quran Foundation's documented font URLs (their Font Rendering guide, «Font Files & CDN»,
// https://api-docs.quran.foundation/docs/tutorials/fonts/font-rendering/, read 5 Nov 2026), keyless:
//   QCF V1  https://verses.quran.foundation/fonts/quran/hafs/v1/woff2/p{PAGE}.woff2
//   QCF V2  https://verses.quran.foundation/fonts/quran/hafs/v2/woff2/p{PAGE}.woff2
//   V4      https://verses.quran.foundation/fonts/quran/hafs/v4/colrv1/woff2/p{PAGE}.woff2
//   names   https://verses.quran.foundation/fonts/quran/surah-names/v1/sura_names.woff2
// The one origin the CSP's connect-src adds for them (web/public/_headers, worker/src/security.ts). Each answer is
// checked by its SHA-256 against the app's manifest (font-sha256/) before it is used or kept: a file corrected at QF
// after this build fails the check and is not shown (the Complex's text is), until a new build carries its new hash.
export const QF_FONT_ORIGIN = 'https://verses.quran.foundation'
const BASE = `${QF_FONT_ORIGIN}/fonts/quran`
export const cdnFontUrl = (font: 'v1' | 'v2' | 'v4', page: number) => (font === 'v4' ? `${BASE}/hafs/v4/colrv1/woff2/p${page}.woff2` : `${BASE}/hafs/${font}/woff2/p${page}.woff2`)
export const CDN_NAMES = `${BASE}/surah-names/v1/sura_names.woff2`
