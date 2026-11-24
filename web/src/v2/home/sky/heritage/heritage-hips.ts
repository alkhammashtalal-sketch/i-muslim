// The stars whose heritage the book gives (heritage/stars-heritage.json's keys), kept apart so the star card knows
// whether to carry it without reading the data: the heritage, its strings and its style load only when a card shows it
// (SkyCard's lazy StarHeritage), never before the first screen. worker/test/stars-heritage-0072-add247.test.ts holds
// this list equal to the data's.
export const HERITAGE_HIPS: ReadonlySet<number> = new Set([11767, 21421, 97649, 91262, 102098, 24608, 49669, 57632, 65474, 69673, 80763, 24436, 27989, 32349, 37279, 30438, 113368, 65378, 65477, 71683])
