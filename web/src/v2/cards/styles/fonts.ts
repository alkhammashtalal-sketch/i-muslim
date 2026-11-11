// The kits' faces (add-ons 0072-add162 §٣ and 0072-add163 §٤ الخطوط): each approved font cut to the glyphs the cards
// draw (scripts/cards/kit-fonts.py), self-hosted beside this module (../fonts/kit/, each with its OFL.txt; a font whose
// licence reserves a name renamed «Cards …» inside the file, as the OFL allows a Modified Version), registered as a
// FontFace only when a design that uses it is drawn: nothing here is fetched at the app's start, and nothing from the
// network but the app's own files. Their sizes: ../fonts/kit/fonts.json (docs/COMPONENTS.csv).
//
// ﷺ (U+FDFA): seven of the faces lack it (Markazi, Aref Ruqaa, Reem Kufi, Kufam, El Messiri, Alexandria …), and the
// hadiths' texts carry it often: «Cards Salawat», Amiri's own glyph of it alone (unicode-range U+FDFA), opens every
// stack, so it is always Amiri's (add-on 0072-add163 §٤ الخطوط 2).
import salawat400 from '../fonts/kit/Salawat-400.woff2?url'
import salawat700 from '../fonts/kit/Salawat-700.woff2?url'
import naskh400 from '../fonts/kit/Naskh-400.woff2?url'
import naskh700 from '../fonts/kit/Naskh-700.woff2?url'
import kufam400 from '../fonts/kit/Kufam-400.woff2?url'
import kufam700 from '../fonts/kit/Kufam-700.woff2?url'
import kufiTitle700 from '../fonts/kit/KufiTitle-700.woff2?url'
import ruqaa700 from '../fonts/kit/Ruqaa-700.woff2?url'
import naskhWide400 from '../fonts/kit/NaskhWide-400.woff2?url'
import naskhWide700 from '../fonts/kit/NaskhWide-700.woff2?url'
import markazi700 from '../fonts/kit/Markazi-700.woff2?url'
import messiri700 from '../fonts/kit/Messiri-700.woff2?url'
import alexandria400 from '../fonts/kit/Alexandria-400.woff2?url'
import alexandria700 from '../fonts/kit/Alexandria-700.woff2?url'
import nastaliq400 from '../fonts/kit/Nastaliq-400.woff2?url'
import nastaliq700 from '../fonts/kit/Nastaliq-700.woff2?url'
import notoSerif400 from '../fonts/kit/NotoSerif-400.woff2?url'
import notoSerif700 from '../fonts/kit/NotoSerif-700.woff2?url'
import notoSans400 from '../fonts/kit/NotoSans-400.woff2?url'
import notoSans700 from '../fonts/kit/NotoSans-700.woff2?url'
import cormorant600 from '../fonts/kit/Cormorant-600.woff2?url'
import cormorant700 from '../fonts/kit/Cormorant-700.woff2?url'
import displaySerif400 from '../fonts/kit/DisplaySerif-400.woff2?url'
import displaySerif700 from '../fonts/kit/DisplaySerif-700.woff2?url'
import montserrat500 from '../fonts/kit/Montserrat-500.woff2?url'
import montserrat700 from '../fonts/kit/Montserrat-700.woff2?url'
import textSerif400 from '../fonts/kit/TextSerif-400.woff2?url'
import textSerif700 from '../fonts/kit/TextSerif-700.woff2?url'

/** A registered family's files: each its weight and URL (and its code points, for ﷺ's). */
type FaceFile = { weight: string; url: string; unicodeRange?: string }
export const FACE_FILES: Record<string, FaceFile[]> = {
  'Cards Salawat': [
    { weight: '400', url: salawat400, unicodeRange: 'U+FDFA' },
    { weight: '700', url: salawat700, unicodeRange: 'U+FDFA' },
  ],
  'Cards Naskh': [
    { weight: '400', url: naskh400 },
    { weight: '700', url: naskh700 },
  ],
  'Cards Kufam': [
    { weight: '400', url: kufam400 },
    { weight: '700', url: kufam700 },
  ],
  'Cards Kufi Title': [{ weight: '700', url: kufiTitle700 }],
  'Cards Ruqaa': [{ weight: '700', url: ruqaa700 }],
  'Cards Naskh Wide': [
    { weight: '400', url: naskhWide400 },
    { weight: '700', url: naskhWide700 },
  ],
  'Cards Markazi': [{ weight: '700', url: markazi700 }],
  'Cards Messiri': [{ weight: '700', url: messiri700 }],
  'Cards Alexandria': [
    { weight: '400', url: alexandria400 },
    { weight: '700', url: alexandria700 },
  ],
  'Cards Nastaliq': [
    { weight: '400', url: nastaliq400 },
    { weight: '700', url: nastaliq700 },
  ],
  'Cards Noto Serif': [
    { weight: '400', url: notoSerif400 },
    { weight: '700', url: notoSerif700 },
  ],
  'Cards Noto Sans': [
    { weight: '400', url: notoSans400 },
    { weight: '700', url: notoSans700 },
  ],
  'Cards Cormorant': [
    { weight: '600', url: cormorant600 },
    { weight: '700', url: cormorant700 },
  ],
  'Cards Display Serif': [
    { weight: '400', url: displaySerif400 },
    { weight: '700', url: displaySerif700 },
  ],
  'Cards Montserrat': [
    { weight: '500', url: montserrat500 },
    { weight: '700', url: montserrat700 },
  ],
  'Cards Text Serif': [
    { weight: '400', url: textSerif400 },
    { weight: '700', url: textSerif700 },
  ],
}

/** The faces of the app itself after a kit's own, for what a kit's face has no glyph of: Amiri (self-hosted for the
 *  app), the two Noto faces of Bengali and Hindi limited to their scripts (styles/fonts-bnhi.css), the interface's face,
 *  then the system's (Chinese, Japanese, Thai, Amharic, Tamil, Malayalam: as the cards drew them before 1.3). */
export const AFTER_AR = '"Amiri Arabic", "Amiri", "Noto Sans Bengali", "Noto Sans Devanagari", "IBM Plex Sans Arabic", system-ui, serif'
export const AFTER_LATIN = '"Noto Sans Bengali", "Noto Sans Devanagari", "IBM Plex Sans Arabic", system-ui, sans-serif'

/** A family's CSS stack: ﷺ from Amiri first, the family, then the app's faces. */
export const stackOf = (family: string, latin = false) => `"Cards Salawat", "${family}", ${latin ? AFTER_LATIN : AFTER_AR}`

/** The families registered by this module (the others in a stack are the app's or r7's, registered elsewhere). */
export const isKitFamily = (family: string) => family in FACE_FILES

const registered = new Map<string, Promise<void>>()
/** Each family's files added to the document once, then loaded (a family not in this module is left to its owner). */
export function loadFamilies(families: string[]): Promise<void> {
  if (typeof FontFace === 'undefined' || typeof document === 'undefined') return Promise.resolve()
  return Promise.all(
    [...new Set(['Cards Salawat', ...families])].filter(isKitFamily).map((fam) => {
      let p = registered.get(fam)
      if (!p) {
        p = Promise.all(
          FACE_FILES[fam].map(async (f) => {
            try {
              const face = new FontFace(fam, `url(${f.url}) format("woff2")`, { weight: f.weight, ...(f.unicodeRange ? { unicodeRange: f.unicodeRange } : {}) })
              document.fonts.add(await face.load())
            } catch {
              // the face did not load: the canvas draws the next face of the stack
            }
          }),
        ).then(() => undefined)
        registered.set(fam, p)
      }
      return p
    }),
  ).then(() => undefined)
}
