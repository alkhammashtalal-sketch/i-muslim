// The Indo-Pak mushaf's switch (add-on 0072-add149 §1: «ولا يدخل الهندي التكامل قبله», the 42 ayat checked against a
// printed Indo-Pak mushaf first). For now off unless the build sets VITE_INDOPAK=1. vite.config.ts writes the result
// as the literal __INDOPAK__, the pattern of the tajweed lessons (src/lessons/tajweed-flag.ts): with it off, «المصاحف»
// has no Indo-Pak card, and a choice of it saved before (editions.ts) reads as «نص المصحف بلا صفحات».
// Outside a vite build (the unit tests) the constant is not defined and the default holds.
declare const __INDOPAK__: boolean | undefined

/** The switch from the build's setting (vite.config.ts uses the same rule). */
export const indopakOn = (setting: string | undefined) => setting === '1'

export const INDOPAK_ON: boolean = typeof __INDOPAK__ !== 'undefined' ? __INDOPAK__ : indopakOn(undefined)
