// The tajweed lessons' switch (add-ons 0072-add147 §4 and 0072-add148: in release 1.2, on by default, with a kill
// switch). On unless the build sets VITE_TAJWEED_LESSONS=0, and only in a build that carries the lessons' data
// (public/tajweed/tuhfa.json, built from data/raw/tajweed by scripts/ingest/tajweed-build.mjs; __TAJWEED_DATA__ in
// vite.config.ts): a build without the data shows no route and no link rather than an empty lesson. Off, the app is
// as it was: no route, no link, no lesson chunk (the constant is replaced at build time and the code behind it left out).

/** The switch from the build's setting and whether it carries the data. */
export const tajweedOn = (setting: string | undefined, hasData: boolean) => setting !== '0' && hasData

export const TAJWEED_LESSONS: boolean = tajweedOn(import.meta.env.VITE_TAJWEED_LESSONS, typeof __TAJWEED_DATA__ === 'undefined' ? true : __TAJWEED_DATA__)
