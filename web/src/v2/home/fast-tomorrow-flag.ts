// The «غدًا» line under the date card on «يومك» (add-on 0072-add156 §2: «غدًا الاثنين: يُستحب صيامه»). The date card is
// in the first screen Talal locked (CLAUDE.md §8; e2e/v2-0072-first-screen-lock.spec.ts, e2e/first-screen-lock.json),
// so the line ships off until the coordinator's approval line is written there: on only when the build sets
// VITE_FAST_TOMORROW_CARD=1. vite.config.ts writes the result as the literal __FAST_TOMORROW_CARD__, as it writes
// __TAJWEED_LESSONS__ (src/lessons/tajweed-flag.ts). Outside a vite build (the unit tests) the constant is not defined
// and the default (off) holds. The calendar's marks and sheet and the evening reminder do not wait for it.
declare const __FAST_TOMORROW_CARD__: boolean | undefined

/** The switch from the build's setting (vite.config.ts uses the same rule). */
export const fastTomorrowOn = (setting: string | undefined) => setting === '1'

export const FAST_TOMORROW_CARD: boolean = typeof __FAST_TOMORROW_CARD__ !== 'undefined' ? __FAST_TOMORROW_CARD__ : fastTomorrowOn(undefined)
