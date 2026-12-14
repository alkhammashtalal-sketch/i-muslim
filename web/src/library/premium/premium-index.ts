// «المكتبة» in the premium design (B13): whether the Quran's index and «دروس التجويد» are drawn inside the premium page.
// LibraryPremium.tsx provides true; QuranIndex.tsx and TajweedLessonsLink.tsx read it only behind
// `import.meta.env.VITE_POLISH_LIBRARY === 'on'`, so with the switch off the read is the literal false, this module is
// never reached, and (its one call marked pure) the build drops it: the two components compile exactly as before.
import { createContext } from 'react'

export const PremiumIndex = /* @__PURE__ */ createContext(false)
