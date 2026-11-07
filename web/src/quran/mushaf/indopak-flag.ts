// The Indo-Pak mushaf's switch (add-on 0072-add149 §1: «ولا يدخل الهندي التكامل قبله»). The 42 ayat are checked
// against the Complex's printed «مصحف نستعليق» (relay/w1/0072-review-queue/indopak-147/indopak-42-verified-ar.md, the
// corrections in scripts/ingest/indopak-build.mjs), so it is on by default, with a kill switch: VITE_INDOPAK=0 at build
// time turns it off. vite.config.ts writes the result as the literal __INDOPAK__, the pattern of the tajweed lessons
// (src/lessons/tajweed-flag.ts): with it off, «المصاحف» has no Indo-Pak card, and a choice of it saved before
// (editions.ts) reads as «نص المصحف بلا صفحات».
// Outside a vite build (the unit tests) the constant is not defined and the default holds.
declare const __INDOPAK__: boolean | undefined

/** The switch from the build's setting (vite.config.ts uses the same rule). */
export const indopakOn = (setting: string | undefined) => setting !== '0'

export const INDOPAK_ON: boolean = typeof __INDOPAK__ !== 'undefined' ? __INDOPAK__ : indopakOn(undefined)
