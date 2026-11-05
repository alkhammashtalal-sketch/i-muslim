// The tajweed lessons' switch (add-ons 0072-add147 §4 and 0072-add148: in release 1.2, on by default, with a kill
// switch). On unless the build sets VITE_TAJWEED_LESSONS=0, and only in a build that carries the lessons' data
// (public/tajweed/tuhfa.json, built from data/raw/tajweed by scripts/ingest/tajweed-build.mjs, which removes it when
// the switch is off). vite.config.ts writes the result as the literal __TAJWEED_LESSONS__, so a build with the lessons
// off has no route, no link and no lesson chunk: the code behind the false constant is left out of the bundle.
// Outside a vite build (the unit tests) the constant is not defined and the default holds.
declare const __TAJWEED_LESSONS__: boolean | undefined

/** The switch from the build's setting and whether it carries the data (vite.config.ts uses the same rule). */
export const tajweedOn = (setting: string | undefined, hasData: boolean) => setting !== '0' && hasData

export const TAJWEED_LESSONS: boolean = typeof __TAJWEED_LESSONS__ !== 'undefined' ? __TAJWEED_LESSONS__ : tajweedOn(undefined, true)
