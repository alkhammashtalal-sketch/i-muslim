// From mawaqif-model.ts (which re-exports it): the home page's card asks whether «أذكار المواقف» shows with the
// table's status alone, so the situations' texts load with their page (add-on 0072-add160 §ب12). The status is
// data/mawaqif.json's own, written by vite.config.ts as the literal __MAWAQIF_STATUS__: importing it from the JSON put
// the whole table before the first screen (a module is never split between chunks). Outside a vite build (the unit
// tests) the constant is not defined, and the table reads as reviewed, as it is (worker/test/mawaqif-status-flag.test.ts).
declare const __MAWAQIF_STATUS__: string | undefined
const status: string = typeof __MAWAQIF_STATUS__ !== 'undefined' ? __MAWAQIF_STATUS__ : 'reviewed'
const preview = () => !!(globalThis as { __mawaqifPreview?: boolean }).__mawaqifPreview
/** Shown once reviewed (or in a test's preview). */
export const mawaqifShown = () => status === 'reviewed' || preview()
