// The tajweed lessons (add-ons 0072-add147 §4 and 0072-add148: in release 1.2): in every build that carries their data
// (public/tajweed/tuhfa.json, built from data/raw/tajweed by scripts/ingest/tajweed-build.mjs; a checkout without
// data/raw has none). vite.config.ts writes whether the build carries it as the literal __TAJWEED_LESSONS__, so a build
// without the data has no route, no link and no lesson chunk: the code behind the false constant is left out of the
// bundle. The build switch VITE_TAJWEED_LESSONS of add148 is removed (add-on 0072-add158 §2.1: approved, so always on).
// Outside a vite build (the unit tests) the constant is not defined, and the lessons are on.
declare const __TAJWEED_LESSONS__: boolean | undefined

export const TAJWEED_LESSONS: boolean = typeof __TAJWEED_LESSONS__ !== 'undefined' ? __TAJWEED_LESSONS__ : true
