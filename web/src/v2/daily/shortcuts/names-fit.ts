// No name under a circle is broken inside a word («Омовение» on a phone 360 wide, «سکھائیں» at the phone's largest text): where the
// longest word is wider than its column, the names of the whole grid are that much smaller, down to 85 % of their size (the
// text-in-frame rule, home/mihrab/fit.ts); past that two circles stand to a row, at their size. A word that may be divided says
// where by itself in its translation (a soft hyphen, «Gebets|waschung»), and stays in its row of four.
import { FIT_MIN, watchFit } from '../../home/mihrab/fit'

/** `four`: the room of a column over its longest word's width, the least of all the names; `two`: the same with two to a row. Pure. */
export function namesPlan(four: number, two: () => number): { wide: boolean; fit: number } {
  const down = (k: number) => Math.floor(Math.min(1, k) * 1000) / 1000
  return four >= FIT_MIN ? { wide: false, fit: down(four) } : { wide: true, fit: down(two()) }
}

function room(grid: HTMLElement): number {
  let least = 1
  for (const el of grid.querySelectorAll<HTMLElement>('.sc-label')) {
    const tile = el.parentElement!
    const cs = getComputedStyle(tile)
    const wide = tile.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
    if (!(wide > 0)) continue
    el.style.width = 'min-content'
    el.style.maxWidth = 'none'
    el.style.overflowWrap = 'normal'
    // (whole pixels: one less of room, so a word half a pixel wider is not taken for one that fits)
    if (el.offsetWidth > wide) least = Math.min(least, (wide - 1) / el.offsetWidth)
    el.style.width = el.style.maxWidth = el.style.overflowWrap = ''
  }
  return least
}

/** Keeps the grid so, now and as its width, its text's size or the fonts change; returns the clean-up. */
export const fitNames = (grid: HTMLElement): (() => void) =>
  watchFit(grid, () => {
    grid.classList.remove('is-wide')
    grid.style.removeProperty('--sc-fit')
    const { wide, fit } = namesPlan(room(grid), () => (grid.classList.add('is-wide'), room(grid)))
    grid.classList.toggle('is-wide', wide)
    if (fit < 1) grid.style.setProperty('--sc-fit', String(fit))
  })
