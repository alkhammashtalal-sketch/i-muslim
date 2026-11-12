import { status } from '../../../../../data/mawaqif.json'

// From mawaqif-model.ts (which re-exports it): the home page's card asks whether «أذكار المواقف» shows with the
// table's status alone, so the situations' texts load with their page (add-on 0072-add160 §ب12).
const preview = () => !!(globalThis as { __mawaqifPreview?: boolean }).__mawaqifPreview
/** Shown once reviewed (or in a test's preview). */
export const mawaqifShown = () => status === 'reviewed' || preview()
